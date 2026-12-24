import type { Cor, Jogo, Lance } from '../regras/jogo.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { CLASSES, classeDe, type Classe } from '../vantagem/classe.ts';
import { eBoa, efeitoDe, type Efeito } from '../vantagem/efeito.ts';
import { doLado, probabilidade } from '../vantagem/vantagem.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import { FASES, fasesDe, type Fase } from './fases.ts';
import { precisao } from './precisao.ts';

/** Quanto tem de se perder para ser um erro, em pontos da probabilidade de vitória (o mesmo limite de `efeito.ts`). */
export const E_UM_ERRO = 10;
/** As contas do motor mexem um pouco: menos do que isto não é ficar pior. */
const QUASE_IGUAL = 2;

export type Quem = 'tu' | 'ele';

/** Uma jogada de qualquer um dos dois, do lado de quem a fez. */
export interface JogadaDoResumo {
  /** Quantas jogadas estão feitas depois desta. */
  n: number;
  quem: Quem;
  lance: Lance;
  antes: number;
  depois: number;
  efeito: Efeito;
  classe: Classe;
  fase: Fase;
}

export interface FaseDoResumo {
  fase: Fase;
  /** Quantas jogadas tuas. */
  jogadas: number;
  precisao: Readonly<Record<Quem, number | null>>;
}

export interface Resumo {
  jogadas: readonly JogadaDoResumo[];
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
    const [a, d] = [doLado(antes.pontos, lance.cor), doLado(depois.pontos, lance.cor)];
    const doMotor = antes.melhor === lance.uci ? 'otima' : efeitoDe(a, d);
    const conhecida = doRepertorio(chaves[i]!, lance.uci);
    // As tuas linhas também guardam jogadas dele que são erros, como as armadilhas. Essas não são teoria.
    const daTeoria = conhecida && (quem === 'tu' || eBoa(doMotor));
    const efeito = daTeoria && !eBoa(doMotor) ? 'boa' : doMotor;
    const jogada = { n: i + 1, quem, lance, antes: a, depois: d, efeito, fase: fases[i]! };
    const dele = feitas.at(-1);
    const perdida = quem === 'tu' && !eBoa(efeito) && dele?.n === i && dele.quem === 'ele' && perdeuOportunidade(dele, jogada);
    feitas.push({ ...jogada, classe: perdida ? 'oportunidade' : classeDe(efeito, lance.uci, antes.melhor, daTeoria) });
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
  const entre = (de: number, ate: number): Record<Quem, number | null> => {
    const dosDois = precisao(pontos.slice(de, ate + 1), jogo.historico[de]?.cor ?? 'brancas');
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
    return [{ fase, jogadas: dela.filter((j) => j.quem === 'tu').length, precisao: entre(primeira.n - 1, ultima.n) }];
  });
  const mas = jogadas.filter((j) => j.quem === 'tu' && !eBoa(j.efeito)).sort((a, b) => custo(b) - custo(a));
  return {
    jogadas,
    precisao: jogadas.length > 0 ? entre(desde, jogo.historico.length) : { tu: null, ele: null },
    contas: { tu: contas('tu'), ele: contas('ele') },
    fases,
    aPior: mas[0] ?? null,
  };
}
