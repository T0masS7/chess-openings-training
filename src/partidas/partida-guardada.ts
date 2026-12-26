import type { Cor, Jogo } from '../regras/jogo.ts';

export const RESULTADOS = ['ganhei', 'perdi', 'empatei'] as const;
export type Resultado = (typeof RESULTADOS)[number];

/** Uma partida tua, já acabada. O nome do adversário não se guarda. */
export interface PartidaGuardada {
  /** Vem das jogadas e do dia, para a mesma partida não entrar duas vezes. */
  id: string;
  /** Quando acabou, em milissegundos desde 1970. 0 se o PGN não disser. */
  quando: number;
  cor: Cor;
  resultado: Resultado;
  /** Os Elos do dia da partida, se o PGN os disser. */
  meuElo?: number;
  eloDele?: number;
  /** De onde veio, se os Elos forem de outra escala. Sem isto, são os do Chess.com. */
  site?: 'lichess';
  /** As jogadas em UCI, separadas por espaços. */
  lances: string;
  analise?: Analise;
  /** Quantos erros teus tem, e quantos já reviste. */
  erros?: number;
  vistos?: number;
  /** Que erros já reviste, pela ordem deles. Só faz falta se saltaste algum: sem isto, são os primeiros `vistos`. */
  resolvidos?: number[] | undefined;
  /** Quantas oportunidades perdidas foram para "Os meus erros". Falta nas partidas analisadas antes da 7.0. */
  oportunidades?: number;
  /** O tempo que faltava a quem jogou, depois de cada jogada, em décimos de segundo. Só se o PGN o disser. */
  relogio?: number[];
  /** O ritmo, como vem no PGN: "600" são 10 minutos, "180+2" são 3 minutos e mais 2 segundos por jogada. */
  ritmo?: string;
  /** Contra o bot: quantas jogadas já vinham feitas da linha que estavas a treinar. */
  desde?: number;
  /** Contra o bot: tiveste pistas, treinador ou voltaste atrás. Não serve para dar um rating. */
  comAjuda?: true;
}

/** O que o Stockfish achou de cada posição, a começar na inicial. */
export interface Analise {
  /** Em centésimos de peão, do ponto de vista das brancas. */
  pontos: number[];
  /** A melhor jogada em cada posição (UCI), separadas por espaços. "-" se não houver. */
  melhores: string;
  /** O que o motor via a seguir em algumas posições (UCI), a começar na melhor jogada. Só onde fez falta. */
  sequencias?: Record<number, string>;
}

/** Junta as sequências de uma jogada feita em `fen`: o que era melhor, e o que se seguia a ela. */
export function juntarSequencias(
  jogo: Jogo,
  analise: Analise,
  fen: string,
  { melhor, castigo }: { melhor: readonly string[]; castigo: readonly string[] },
): Analise {
  const n = jogo.chaves.findIndex((_, i) => jogo.vista(i).fen === fen);
  if (n < 0) return analise;
  const novas = { ...(melhor.length > 0 && { [n]: melhor.join(' ') }), ...(castigo.length > 0 && { [n + 1]: castigo.join(' ') }) };
  return { ...analise, sequencias: { ...analise.sequencias, ...novas } };
}

/** Segundos por jogador e, se houver, os que se ganham a cada jogada. As partidas de dias ficam de fora. */
export const RITMO = /^\d{1,5}(\+\d{1,3})?$/;

export const lancesDe = ({ lances }: Pick<PartidaGuardada, 'lances'>): string[] => lances.split(' ');

/** Um número curto feito a partir de um texto (FNV-1a). Chega para distinguir as partidas de uma pessoa. */
export function resumoCurto(texto: string): string {
  let n = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) n = Math.imul(n ^ texto.charCodeAt(i), 0x01000193) >>> 0;
  return n.toString(36);
}
