import type { Cor, Jogo } from '../regras/jogo.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { CLASSES, type Classe } from '../vantagem/classe.ts';
import { avaliarJogada, eErro, type JogadaAvaliada } from '../vantagem/efeito.ts';
import { probabilidade } from '../vantagem/vantagem.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import { FASES, fasesDe, type Fase } from './fases.ts';
import { precisao } from './precisao.ts';

/** Quanto tem de se perder para ser um erro, em pontos da probabilidade de vitória (o mesmo limite de `efeito.ts`). */
export const E_UM_ERRO = 10;
/** As contas do motor mexem um pouco: menos do que isto não é ficar pior. */
const QUASE_IGUAL = 2;

export type Quem = 'tu' | 'ele';

/** Uma jogada de qualquer um dos dois, do lado de quem a fez. */
export interface JogadaDoResumo extends JogadaAvaliada {
  quem: Quem;
  fase: Fase;
}

export interface FaseDoResumo {
  fase: Fase;
  /** Quantas jogadas tuas. */
  jogadas: number;
  /** Com a partida por decidir. Null se já estava decidida. */
  precisao: Readonly<Record<Quem, number | null>>;
}

export interface Resumo {
  jogadas: readonly JogadaDoResumo[];
  /** Com a partida por decidir: é a que diz como jogaste. */
  porDecidir: Readonly<Record<Quem, number | null>>;
  /** Na partida toda. */
  precisao: Readonly<Record<Quem, number | null>>;
  /** As jogadas de cada classe, para lá ir ao tocar. */
  contas: Readonly<Record<Quem, Readonly<Record<Classe, readonly number[]>>>>;
  fases: readonly FaseDoResumo[];
  /** A jogada tua que mais custou, se alguma foi um erro. */
  aPior: JogadaDoResumo | null;
}

export interface PedidoDeResumo {
  jogo: Jogo;
  /** O teu lado. */
  cor: Cor;
  avaliacoes: Avaliacoes;
  doRepertorio(chave: string, uci: string): boolean;
  /** Quantas jogadas vieram dadas pela linha: não foste tu que as pensaste. */
  desde?: number | undefined;
}

/** Quantos pontos de probabilidade de vitória se perderam. */
export const custo = ({ antes, depois }: Pick<JogadaDoResumo, 'antes' | 'depois'>): number =>
  probabilidade(antes) - probabilidade(depois);

/**
 * Ele errou e tu não aproveitaste: devolveste-lhe o que ele te tinha dado, mas não ficaste pior do que estavas
 * antes. Se ficaste pior, é um erro teu como os outros.
 */
export function perdeuOportunidade(dele: Pick<JogadaDoResumo, 'antes' | 'depois'>, tua: Pick<JogadaDoResumo, 'antes' | 'depois'>): boolean {
  const antesDoErroDele = 100 - probabilidade(dele.antes);
  return custo(dele) >= E_UM_ERRO && custo(tua) >= E_UM_ERRO && probabilidade(tua.depois) >= antesDoErroDele - QUASE_IGUAL;
}

/** Todas as jogadas que já têm contas, cada uma com a sua classe. */
export function jogadasDoResumo({ jogo, cor, avaliacoes, doRepertorio, desde = 0 }: PedidoDeResumo): JogadaDoResumo[] {
  const { chaves, historico } = jogo;
  const todas = vantagens(jogo, avaliacoes);
  const fases = fasesDe(chaves);
  const feitas: JogadaDoResumo[] = [];
  historico.forEach((lance, i) => {
    const [antes, depois] = [todas[i], todas[i + 1]];
    if (i < desde || !antes || !depois) return;
    const quem: Quem = lance.cor === cor ? 'tu' : 'ele';
    const avaliar = (daTeoria: boolean) => avaliarJogada(i + 1, lance, antes, depois, daTeoria);
    // As tuas linhas também guardam jogadas dele que são erros, como as armadilhas. Essas não são teoria.
    const daTeoria = doRepertorio(chaves[i]!, lance.uci) && (quem === 'tu' || !eErro(avaliar(false).efeito));
    const jogada = { ...avaliar(daTeoria), quem, fase: fases[i]! };
    const dele = feitas.at(-1);
    const perdida = quem === 'tu' && eErro(jogada.efeito) && dele?.n === i && dele.quem === 'ele' && perdeuOportunidade(dele, jogada);
    feitas.push(perdida ? { ...jogada, classe: 'oportunidade' } : jogada);
  });
  return feitas;
}

/** O resumo de uma partida já analisada. */
export function resumoDaPartida(pedido: PedidoDeResumo): Resumo {
  const { jogo, cor, avaliacoes, desde = 0 } = pedido;
  const jogadas = jogadasDoResumo(pedido);
  const pontos = vantagens(jogo, avaliacoes).map((v) => v?.pontos ?? 0);
  const outra: Cor = cor === 'brancas' ? 'pretas' : 'brancas';
  /** Entre duas posições, a precisão de cada um. */
  const entre = (de: number, ate: number, soPorDecidir: boolean): Record<Quem, number | null> => {
    const dosDois = precisao(pontos.slice(de, ate + 1), jogo.historico[de]?.cor ?? 'brancas', { soPorDecidir });
    return { tu: dosDois[cor], ele: dosDois[outra] };
  };
  const contas = (quem: Quem) =>
    Object.fromEntries(
      CLASSES.map((classe) => [classe, jogadas.filter((j) => j.quem === quem && j.classe === classe).map(({ n }) => n)]),
    ) as Record<Classe, number[]>;
  const fases = FASES.flatMap((fase): FaseDoResumo[] => {
    const dela = jogadas.filter((j) => j.fase === fase);
    const [primeira, ultima] = [dela[0], dela.at(-1)];
    if (!primeira || !ultima) return [];
    return [{ fase, jogadas: dela.filter((j) => j.quem === 'tu').length, precisao: entre(primeira.n - 1, ultima.n, true) }];
  });
  const mas = jogadas.filter((j) => j.quem === 'tu' && eErro(j.efeito)).sort((a, b) => custo(b) - custo(a));
  const daPartida = (soPorDecidir: boolean) => (jogadas.length > 0 ? entre(desde, jogo.historico.length, soPorDecidir) : { tu: null, ele: null });
  return {
    jogadas,
    porDecidir: daPartida(true),
    precisao: daPartida(false),
    contas: { tu: contas('tu'), ele: contas('ele') },
    fases,
    aPior: mas[0] ?? null,
  };
}
