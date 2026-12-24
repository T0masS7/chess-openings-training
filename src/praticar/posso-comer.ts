import type { Aleatorio } from '../bot/bot-repertorio.ts';
import { carregarPuzzles, type Puzzle } from '../puzzles/base.ts';
import { PERTO } from '../puzzles/escolha.ts';
import { Jogo, type Cor, type LancePossivel } from '../regras/jogo.ts';
import { chamarPeca } from '../regras/nomes-das-pecas.ts';
import { capturasEm, ganhoEm, pecasDe, VALOR } from '../regras/perigo.ts';

/** "Posso comer?": dez capturas, para veres antes de jogar se a troca compensa. */
export const POSICOES_POR_RONDA = 10;
/** Comer uma peça sem defesa é fácil de ver: só uma parte das que compensam é assim. */
const PARTE_FACIL = 0.4;
const SEM_REPETIR = 200;
/** Ao fim de tantos puzzles sem achar o que se queria, serve qualquer captura. */
const TENTATIVAS = 40;

export interface Captura {
  fen: string;
  cor: Cor;
  /** A captura de que se fala, em UCI. */
  uci: string;
  compensa: boolean;
  /** Quanto se ganha na troca toda, em peões. Negativo se se perder. */
  ganho: number;
  /** A troca, com os dois lados a comer enquanto lhes convém. Em UCI, a começar na captura. */
  troca: string[];
  /** Quantas peças atacam essa casa, e quantas a defendem. */
  atacam: number;
  defendem: number;
}

/**
 * O que dá esta captura, só a contar as trocas na casa. Null se ficar igual, ou se houver outra coisa a decidir.
 * O jogo volta a ficar como estava.
 */
export function verCaptura(jogo: Jogo, lance: LancePossivel, atacam = 1): Captura | null {
  // Com o rei a comer não há troca. A en passant fica de fora: não se vê nada na casa.
  if (!lance.captura || lance.promocao || lance.peca === 'k' || (lance.peca === 'p' && vazia(jogo.fen, lance.para))) return null;
  const { fen, vez: cor } = jogo;
  const casa = lance.para;
  jogo.jogarUci(lance.uci);
  try {
    const respostas = jogo.possiveis;
    const defesas = capturasEm(respostas, casa);
    const ganho = VALOR[lance.captura] - Math.max(0, ganhoEm(jogo, casa, defesas));
    if (ganho === 0 || respostas.length === 0) return null;
    // Se ele tiver mate, ou outra peça tua para comer, já não é só esta troca que conta.
    if (respostas.some((l) => l.san.endsWith('#'))) return null;
    const outras = new Set(respostas.filter((l) => l.captura && l.para !== casa).map((l) => l.para));
    if (ganho > 0 && [...outras].some((outra) => ganhoEm(jogo, outra, capturasEm(respostas, outra)) >= ganho)) return null;
    return { fen, cor, uci: lance.uci, compensa: ganho > 0, ganho, troca: [lance.uci, ...aTroca(jogo, casa)], atacam, defendem: defesas.length };
  } finally {
    jogo.desfazer();
  }
}

const vazia = (fen: string, casa: string): boolean => !pecasDe(fen).some((p) => p.casa === casa);

/** As capturas que se seguem na mesma casa, enquanto a quem joga convier comer. */
function aTroca(jogo: Jogo, casa: string): string[] {
  const capturas = capturasEm(jogo.possiveis, casa);
  if (!capturas[0] || ganhoEm(jogo, casa, capturas) <= 0) return [];
  jogo.jogarUci(capturas[0].uci);
  const resto = aTroca(jogo, casa);
  jogo.desfazer();
  return [capturas[0].uci, ...resto];
}

/** As capturas de um puzzle que servem para perguntar. */
export function capturasDe({ fen, lances }: Pick<Puzzle, 'fen' | 'lances'>): Captura[] {
  const jogo = new Jogo(fen);
  jogo.jogarUci(lances[0]!);
  if (jogo.emXeque) return [];
  // Sem o caminho até aqui, desfazer uma captura é mais leve.
  const aqui = new Jogo(jogo.fen);
  const possiveis = aqui.possiveis;
  return possiveis.flatMap((lance) => {
    if (!lance.captura) return [];
    const captura = verCaptura(aqui, lance, capturasEm(possiveis, lance.para).length);
    // Se for a solução do puzzle, é boa: pode ser um sacrifício.
    return captura && (captura.compensa || lance.uci !== lances[1]) ? [captura] : [];
  });
}

/** Vai buscar capturas a puzzles perto do teu nível, metade boas e metade más. */
export class CapturasAoCalhas {
  #vistas: string[] = [];

  async proxima(nivel: number, aleatorio: Aleatorio = Math.random): Promise<Captura> {
    const puzzles = await carregarPuzzles(nivel - PERTO, nivel + PERTO);
    const boa = aleatorio() < 0.5;
    const facil = aleatorio() < PARTE_FACIL;
    for (let i = 0; ; i++) {
      const puzzle = puzzles[Math.floor(aleatorio() * puzzles.length)]!;
      if (this.#vistas.includes(puzzle.id)) continue;
      const servem = capturasDe(puzzle).filter((c) => c.compensa === boa && (!boa || i > TENTATIVAS || facil === (c.defendem === 0)));
      if (servem.length > 0) {
        this.#vistas = [...this.#vistas, puzzle.id].slice(-Math.min(SEM_REPETIR, puzzles.length / 4));
        return servem[Math.floor(aleatorio() * servem.length)]!;
      }
      // Dá a vez ao resto da app: num telemóvel, procurar tudo de seguida prendia o ecrã.
      await new Promise((seguir) => setTimeout(seguir));
    }
  }
}

const pontos = (n: number): string => (Math.abs(n) === 1 ? '1 ponto' : `${Math.abs(n)} pontos`);

/** As duas peças da pergunta: a tua e a dele. */
export function pecasDaCaptura({ fen, uci }: Captura): { tua: string; dele: string } {
  const { peca, captura, de, para } = new Jogo(fen).possiveis.find((l) => l.uci === uci)!;
  return { tua: chamarPeca({ peca, casa: de }), dele: chamarPeca({ peca: captura!, casa: para }) };
}

/** Porque é que compensa, ou não. */
export function explicarCaptura({ fen, ganho, troca, atacam, defendem }: Captura): string {
  const fim = ganho > 0 ? `ganhas ${pontos(ganho)}` : `perdes ${pontos(ganho)}`;
  if (defendem === 0) return `Ninguém a defende: ${fim}.`;
  const vezes = (n: number) => (n === 1 ? '1 vez' : `${n} vezes`);
  const quantas = `Tu atacas essa casa ${vezes(atacam)} e ele defende-a ${vezes(defendem)}.`;
  // Ele tem quem coma de volta, mas não lhe convém.
  const daDeTras = atacam < 2 ? ' Atrás está outra peça tua, que também entra na troca.' : '';
  if (troca.length === 1) return `${quantas}${daDeTras} Se ele comer de volta, tu comes outra vez: ${fim}.`;
  const jogo = new Jogo(fen);
  for (const uci of troca) jogo.jogarUci(uci);
  const comidas = jogo.historico.map(({ captura }) => VALOR[captura!]);
  const soma = (resto: number) => comidas.reduce((total, v, i) => total + (i % 2 === resto ? v : 0), 0);
  const [minhas, dele] = [troca.filter((_, i) => i % 2 === 0).length, troca.filter((_, i) => i % 2 === 1).length];
  const atras = minhas > atacam || dele > defendem ? ' Na troca entram também as peças que estavam atrás.' : '';
  return `${quantas}${atras} Na troca toda, comes ${pontos(soma(0))} e ele come ${soma(1)}: ${fim}.`;
}

/** Quanto vale cada peça, para quem ainda não decorou. */
export const QUANTO_VALEM = `Peão ${VALOR.p}, cavalo ${VALOR.n}, bispo ${VALOR.b}, torre ${VALOR.r}, dama ${VALOR.q}.`;
