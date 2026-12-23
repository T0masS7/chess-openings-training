import type { Cor } from '../regras/jogo.ts';

export interface JogadaDaLinha {
  san: string;
  uci: string;
  cor: Cor;
  /** Posição antes da jogada. */
  chave: string;
  /** Comentário do PGN nesta jogada. */
  dica?: string;
}

/** Até que ponto a teoria da linha foi confirmada. */
export type Confianca = 'fonte lida' | 'por confirmar' | 'só Stockfish';

/** Quantas vezes aparece, em cada 100 partidas, a jogada do adversário que leva a esta linha. */
export interface Frequencia {
  /** 0 quando não foi possível medir. */
  percentagem: number;
  /** A jogada medida, ex.: "2.Cf3". Vazia quando não foi possível medir. */
  jogada: string;
}

export interface Linha {
  /** Abertura + jogadas: não muda se só mudares o nome da linha. */
  id: string;
  abertura: string;
  variante: string;
  nome: string;
  /** Lado que o utilizador joga. */
  cor: Cor;
  fonte?: string;
  fonteUrl?: string;
  confianca?: Confianca;
  /** Só nas linhas que entram aos poucos (ver treino/entrada.ts). */
  frequencia?: Frequencia;
  jogadas: JogadaDaLinha[];
}
