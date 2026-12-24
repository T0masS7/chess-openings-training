import { atacadasPor, cravadasPor, tabuleiroDe, type Tabuleiro } from '../regras/ataques.ts';
import { Jogo, type Lance, type LancePossivel, type Peca } from '../regras/jogo.ts';
import { ARTIGO, chamarPeca } from '../regras/nomes-das-pecas.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { ganhoAoComer, VALOR, vigiarCasa, type NoTabuleiro } from '../regras/perigo.ts';
import { explicarPerigo } from '../praticar/perigos.ts';

/**
 * Porque é que uma sequência de jogadas é boa para quem a começa. Só regras que se veem no tabuleiro.
 * Sem um motivo claro, não se inventa um: fica só a sequência.
 */

export type TipoDeMotivo = 'mate' | 'peca-solta' | 'garfo' | 'descoberta' | 'cravada' | 'material';

export const NOMES_DOS_MOTIVOS: Readonly<Record<TipoDeMotivo, string>> = {
  mate: 'Xeque-mate',
  'peca-solta': 'Peça sem defesa',
  garfo: 'Garfo',
  descoberta: 'Ataque à descoberta',
  cravada: 'Cravada',
  material: 'Material',
};

export interface Motivo {
  tipo: TipoDeMotivo;
  frase: string;
}

/** Em peões. Uma peça vale 3: com menos do que 2, pode ter sido só uma troca. */
const UMA_PECA = 2;
/** Numa cravada pede-se mais: ganhar só uma torre por um bispo falha demasiadas vezes. */
const PECA_INTEIRA = 3;
/** O rei não se come, mas um ataque a ele obriga sempre a responder. */
const valorDoAlvo = (peca: Peca): number => (peca === 'k' ? 10 : VALOR[peca]);

/** Tudo o que se sabe da primeira jogada da sequência e do que ela dá. */
interface Golpe {
  antes: Tabuleiro;
  depois: Tabuleiro;
  /** A peça que jogou, já na casa nova. */
  peca: NoTabuleiro;
  de: string;
  /** Como se escreve a jogada. */
  jogada: string;
  fenDepois: string;
  /** Quantos peões vale o que se ganha no fim, já com as trocas feitas. */
  ganho: number;
  /** As casas onde quem começou comeu, sem contar a primeira jogada. */
  comidas: ReadonlySet<string>;
}

type Candidato = Motivo & { valor: number };

export interface DeQuem {
  /** A peça que se tinha acabado de perder na jogada anterior: retomá-la não é ganhar uma peça. */
  trocada?: Peca | undefined;
  /** A sequência é a tua, e não a do adversário. */
  tua?: boolean;
}

/** `sequencia` começa com a jogada de quem está a jogar em `fen`. */
export function motivoDe(fen: string, sequencia: readonly string[], { trocada, tua = false }: DeQuem = {}): Motivo | null {
  const jogo = new Jogo(fen);
  const primeira = jogo.possiveis.find((l) => l.uci === sequencia[0]);
  if (!primeira) return null;
  const antes = tabuleiroDe(fen);
  const jogador = primeira.cor;
  let ganho = trocada ? -VALOR[trocada] : 0;
  let ultima: Lance = primeira;
  let feitas = 0;
  let fenDepois = '';
  const comidas = new Set<string>();
  for (const uci of sequencia) {
    const lance = jogo.jogarUci(uci);
    if (!lance) break;
    feitas++;
    if (feitas === 1) fenDepois = jogo.fen;
    const promocao = uci[4] as Peca | undefined;
    const vale = (lance.captura ? VALOR[lance.captura] : 0) + (promocao ? VALOR[promocao] - VALOR.p : 0);
    ganho += lance.cor === jogador ? vale : -vale;
    if (feitas > 1 && lance.cor === jogador && lance.captura) comidas.add(lance.para);
    ultima = lance;
  }
  const jogada = notacaoPortuguesa(primeira.san).replace('#', '');
  if (jogo.fim?.vencedor === jogador) return { tipo: 'mate', frase: fraseDoMate(jogada, Math.ceil(feitas / 2)) };
  // A sequência pode ter parado a meio de uma troca.
  if (ultima.captura && !jogo.fim) ganho += (ultima.cor === jogador ? -1 : 1) * Math.max(0, ganhoAoComer(jogo.fen, ultima.para));

  const depois = tabuleiroDe(fenDepois);
  const golpe: Golpe = { antes, depois, peca: depois.get(primeira.para)!, de: primeira.de, jogada, fenDepois, ganho, comidas };
  const comida = primeira.captura && vigiarCasa(fen, primeira.para);
  const achados = [
    comida && primeira.captura !== 'p' ? pecaSolta(golpe, comida, primeira) : null,
    garfo(golpe),
    descoberta(golpe),
    cravada(golpe),
  ].filter((m): m is Candidato => m !== null);
  const [melhor] = achados.sort((a, b) => b.valor - a.valor);
  if (melhor) return { tipo: melhor.tipo, frase: melhor.frase };
  return ganho >= 1 ? { tipo: 'material', frase: fraseDoMaterial(ganho, tua) } : null;
}

const fraseDoMate = (jogada: string, jogadas: number): string =>
  jogadas === 1 ? `${jogada} é xeque-mate.` : `${jogada} leva a xeque-mate em ${jogadas} jogadas.`;

/** Sem dizer quanto: umas jogadas mais à frente, a conta certa muda muitas vezes. */
const fraseDoMaterial = (ganho: number, tua: boolean): string =>
  `Depois das trocas, ${tua ? 'ganhas' : 'perdes'} ${ganho < UMA_PECA ? 'pelo menos um peão' : 'material'}.`;

/** A primeira jogada come uma peça que ninguém defende, ou que vale mais do que quem a come. */
function pecaSolta({ ganho }: Golpe, comida: NonNullable<ReturnType<typeof vigiarCasa>>, primeira: LancePossivel): Candidato | null {
  if (!comida.emPerigo || ganho < UMA_PECA) return null;
  const frase = explicarPerigo({ ...comida, atacantes: [primeira] });
  return { tipo: comida.defesas.length === 0 ? 'peca-solta' : 'material', frase, valor: VALOR[comida.peca] };
}

/** Vale a pena atacar esta peça? O rei, uma peça que vale mais, ou uma que ninguém defende. */
function valeAtacar(golpe: Golpe, quem: NoTabuleiro, alvo: NoTabuleiro): boolean {
  if (alvo.peca === 'k') return true;
  if (alvo.peca === 'p') return false;
  return VALOR[alvo.peca] > VALOR[quem.peca] || !defendida(golpe, alvo);
}

const defendida = ({ depois }: Golpe, alvo: NoTabuleiro): boolean => {
  // Com a peça trocada de lado, quem a ataca é quem a defende.
  const semEla = new Map(depois).set(alvo.casa, { ...alvo, cor: alvo.cor === 'brancas' ? 'pretas' : 'brancas' });
  return [...depois.values()].some(
    (p) => p.cor === alvo.cor && p.casa !== alvo.casa && atacadasPor(semEla, p).some((a) => a.casa === alvo.casa),
  );
};

/** A peça que jogou ataca duas ao mesmo tempo, e uma delas acaba comida. */
function garfo(golpe: Golpe): Candidato | null {
  const { depois, peca, jogada, fenDepois, ganho, comidas } = golpe;
  const alvos = atacadasPor(depois, peca)
    .filter((alvo) => valeAtacar(golpe, peca, alvo))
    .sort((a, b) => valorDoAlvo(b.peca) - valorDoAlvo(a.peca));
  const [a, b] = alvos;
  if (!a || !b || ganho < UMA_PECA || ganhoAoComer(fenDepois, peca.casa) > 0) return null;
  if (!alvos.some((alvo) => comidas.has(alvo.casa))) return null;
  return { tipo: 'garfo', frase: `${jogada} é um garfo: ataca ${chamarPeca(a)} e ${chamarPeca(b)} ao mesmo tempo.`, valor: valorDoAlvo(b.peca) };
}

/** A peça sai da frente de outra, que passa a atacar alguma coisa. */
function descoberta(golpe: Golpe): Candidato | null {
  const { antes, depois, peca, de, jogada, comidas } = golpe;
  const achados = [...depois.values()].flatMap((longe) => {
    if (longe.cor !== peca.cor || longe.casa === peca.casa || antes.get(longe.casa)?.peca !== longe.peca) return [];
    const jaAtacava = new Set(atacadasPor(antes, longe).map((p) => p.casa));
    return atacadasPor(depois, longe)
      .filter((alvo) => !jaAtacava.has(alvo.casa) && entre(longe.casa, de, alvo.casa) && valeAtacar(golpe, longe, alvo))
      // Se a jogada já come uma peça, é isso que ganha. A descoberta só conta se também servir para comer.
      .filter((alvo) => comidas.has(alvo.casa) || (!antes.has(peca.casa) && valorDoAlvo(alvo.peca) > VALOR[longe.peca]))
      .map((alvo) => ({ longe, alvo }));
  });
  const [melhor] = achados.sort((a, b) => valorDoAlvo(b.alvo.peca) - valorDoAlvo(a.alvo.peca));
  if (!melhor) return null;
  const { longe, alvo } = melhor;
  return {
    tipo: 'descoberta',
    frase: `${jogada} é um ataque à descoberta: ao sair, ${chamarPeca(longe)} passa a atacar ${chamarPeca(alvo)}.`,
    valor: valorDoAlvo(alvo.peca),
  };
}

/** `meio` está na linha reta entre `a` e `b`? */
function entre(a: string, meio: string, b: string): boolean {
  const ate = (casa: string) => ({ x: casa.charCodeAt(0) - meio.charCodeAt(0), y: Number(casa[1]) - Number(meio[1]) });
  const [p, q] = [ate(a), ate(b)];
  return p.x * q.y === p.y * q.x && p.x * q.x + p.y * q.y < 0;
}

/**
 * Uma peça presa à frente de outra mais valiosa acaba comida. A cravada pode nascer com esta jogada, ou já lá
 * estar: nesse caso, a jogada ataca a peça que não pode fugir.
 */
function cravada({ antes, depois, peca, de, jogada, ganho, comidas }: Golpe): Candidato | null {
  if (ganho < PECA_INTEIRA) return null;
  const presasPor = (quem: NoTabuleiro) =>
    cravadasPor(depois, quem).filter(
      ({ presa, atras }) =>
        presa.peca !== 'p' && presa.peca !== 'k' && comidas.has(presa.casa) &&
        valorDoAlvo(atras.peca) > Math.max(VALOR[presa.peca], VALOR[quem.peca]) &&
        // Uma torre à frente de outra torre pode comê-la: não está presa.
        !atacadasPor(depois, presa).some((a) => a.casa === quem.casa),
    );
  const jaHavia = new Set(cravadasPor(antes, { ...peca, casa: de }).map(({ presa, atras }) => presa.casa + atras.casa));
  const nova = presasPor(peca).find(({ presa, atras }) => !jaHavia.has(presa.casa + atras.casa));
  const antiga = [...depois.values()]
    .filter((p) => p.cor === peca.cor && p.casa !== peca.casa)
    .flatMap(presasPor)
    .find(({ presa, atras }) => atras.peca === 'k' && atacadasPor(depois, peca).some((a) => a.casa === presa.casa));
  const achada = nova ?? antiga;
  if (!achada) return null;
  const { presa, atras } = achada;
  const depoisDeSair = atras.peca === 'k' ? 'o rei fica em xeque' : `${chamarPeca(atras)} fica atacad${ARTIGO[atras.peca]}`;
  const comeca = nova
    ? `${jogada} crava ${chamarPeca(presa)}`
    : `${jogada} ataca ${chamarPeca(presa)}, que está cravad${ARTIGO[presa.peca]}`;
  return {
    tipo: 'cravada',
    frase: `${comeca}: se ${ARTIGO[presa.peca] === 'a' ? 'ela' : 'ele'} sair, ${depoisDeSair}.`,
    valor: VALOR[presa.peca],
  };
}
