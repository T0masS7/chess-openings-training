import type { Cor } from '../regras/jogo.ts';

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
  /** As jogadas em UCI, separadas por espaços. */
  lances: string;
  analise?: Analise;
  /** Quantos erros teus tem, e quantos já reviste. */
  erros?: number;
  vistos?: number;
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

export const lancesDe = ({ lances }: Pick<PartidaGuardada, 'lances'>): string[] => lances.split(' ');

/** Um número curto feito a partir de um texto (FNV-1a). Chega para distinguir as partidas de uma pessoa. */
export function resumoCurto(texto: string): string {
  let n = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) n = Math.imul(n ^ texto.charCodeAt(i), 0x01000193) >>> 0;
  return n.toString(36);
}
