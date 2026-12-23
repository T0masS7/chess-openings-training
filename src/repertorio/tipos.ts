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
  jogadas: JogadaDaLinha[];
}
