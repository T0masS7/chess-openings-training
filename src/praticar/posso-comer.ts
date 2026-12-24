import type { Aleatorio } from '../bot/bot-repertorio.ts';
import { carregarPuzzles, type Puzzle } from '../puzzles/base.ts';
import { PERTO } from '../puzzles/escolha.ts';
import { Jogo, type Cor, type LancePossivel } from '../regras/jogo.ts';
import { chamarPeca } from '../regras/nomes-das-pecas.ts';
import { ganhoAoComer, VALOR, vigiarCasa } from '../regras/perigo.ts';

/** "Posso comer?": dez capturas, para veres antes de jogar se a troca compensa. */
export const POSICOES_POR_RONDA = 10;
/** Comer uma peça sem defesa é fácil de ver: só uma em cada tantas. */
const UMA_FACIL_EM = 4;
const SEM_REPETIR = 200;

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

/** O que dá esta captura, só a contar as trocas na casa. Null se for empate, ou se houver outra coisa a decidir. */
export function verCaptura(fen: string, lance: LancePossivel): Captura | null {
  if (!lance.captura || lance.promocao || lance.peca === 'k' || lance.captura === 'k') return null;
  const jogo = new Jogo(fen);
  const cor = jogo.vez;
  const casa = lance.para;
  // A captura en passant não deixa contar quem ataca a casa: ela está vazia.
  const antes = vigiarCasa(fen, casa);
  if (!antes) return null;
  jogo.jogarUci(lance.uci);
  if (jogo.fim) return null;
  // Se ele tiver mate, ou uma peça tua para comer noutro sítio, já não é só esta troca que conta.
  const respostas = jogo.possiveis;
  if (respostas.some((l) => l.san.endsWith('#'))) return null;
  const ganho = VALOR[lance.captura] - Math.max(0, ganhoAoComer(jogo.fen, casa));
  if (ganho === 0) return null;
  const noutraCasa = new Set(respostas.filter((l) => l.captura && l.para !== casa).map((l) => l.para));
  if (ganho > 0 && [...noutraCasa].some((outra) => ganhoAoComer(jogo.fen, outra) >= ganho)) return null;
  const defendem = respostas.filter((l) => l.para === casa).length;
  const troca = [lance.uci];
  while (!jogo.fim && ganhoAoComer(jogo.fen, casa) > 0) {
    const menor = jogo.possiveis.filter((l) => l.para === casa && l.captura).sort((a, b) => VALOR[a.peca] - VALOR[b.peca])[0]!;
    jogo.jogarUci(menor.uci);
    troca.push(menor.uci);
  }
  return { fen, cor, uci: lance.uci, compensa: ganho > 0, ganho, troca, atacam: antes.atacantes.length, defendem };
}

/** As capturas de um puzzle que servem para perguntar. A solução fica de fora: pode ser um sacrifício. */
export function capturasDe({ fen, lances }: Pick<Puzzle, 'fen' | 'lances'>): Captura[] {
  const jogo = new Jogo(fen);
  jogo.jogarUci(lances[0]!);
  if (jogo.emXeque) return [];
  return jogo.possiveis.flatMap((lance) => {
    const captura = lance.uci === lances[1] && VALOR[lance.peca] > VALOR[lance.captura ?? 'k'] ? null : verCaptura(jogo.fen, lance);
    return captura ? [captura] : [];
  });
}

/** Vai buscar capturas a puzzles perto do teu nível, metade boas e metade más. */
export class CapturasAoCalhas {
  #vistas: string[] = [];

  async proxima(nivel: number, aleatorio: Aleatorio = Math.random): Promise<Captura> {
    const puzzles = await carregarPuzzles(nivel - PERTO, nivel + PERTO);
    const boa = aleatorio() < 0.5;
    const facil = aleatorio() * UMA_FACIL_EM < 1;
    for (;;) {
      const puzzle = puzzles[Math.floor(aleatorio() * puzzles.length)]!;
      if (this.#vistas.includes(puzzle.id)) continue;
      const servem = capturasDe(puzzle).filter((c) => c.compensa === boa && (!boa || facil === (c.defendem === 0)));
      if (servem.length === 0) continue;
      this.#vistas = [...this.#vistas, puzzle.id].slice(-Math.min(SEM_REPETIR, puzzles.length / 4));
      return servem[Math.floor(aleatorio() * servem.length)]!;
    }
  }
}

const peoes = (n: number): string => (Math.abs(n) === 1 ? '1 ponto' : `${Math.abs(n)} pontos`);
const lugar = (uci: string) => ({ de: uci.slice(0, 2), para: uci.slice(2, 4) });

/** As duas peças da pergunta: a tua e a dele. */
export function pecasDaCaptura({ fen, uci }: Captura): { tua: string; dele: string } {
  const { de, para } = lugar(uci);
  const lance = new Jogo(fen).possiveis.find((l) => l.uci === uci)!;
  return { tua: chamarPeca({ peca: lance.peca, casa: de }), dele: chamarPeca({ peca: lance.captura!, casa: para }) };
}

/** Porque é que compensa, ou não. */
export function explicarCaptura({ fen, uci, compensa, ganho, troca, atacam, defendem }: Captura): string {
  const lance = new Jogo(fen).possiveis.find((l) => l.uci === uci)!;
  const [tua, dele] = [VALOR[lance.peca], VALOR[lance.captura!]];
  const quantas = `Tu atacas essa casa ${atacam === 1 ? '1 vez' : `${atacam} vezes`} e ele defende-a ${defendem === 1 ? '1 vez' : `${defendem} vezes`}.`;
  if (defendem === 0) return `Ninguém a defende: ganhas ${peoes(ganho)}.`;
  if (!compensa) return `${quantas} Comes ${peoes(dele)}, mas ele come-te uma peça que vale ${tua}. No fim, perdes ${peoes(ganho)}.`;
  if (troca.length === 1) return `${quantas} Se ele comer de volta, perde ainda mais. Ganhas ${peoes(ganho)}.`;
  return `${quantas} Comes ${peoes(dele)} e ele come-te uma peça que vale ${tua}. No fim, ganhas ${peoes(ganho)}.`;
}

/** Quanto vale cada peça, para quem ainda não decorou. */
export const QUANTO_VALEM = `Peão ${VALOR.p}, cavalo ${VALOR.n}, bispo ${VALOR.b}, torre ${VALOR.r}, dama ${VALOR.q}.`;
