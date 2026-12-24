import { COMECO_DAS_FAIXAS } from './base.ts';

/** Quanto sobe a dificuldade de um puzzle para o seguinte. */
const DEGRAU = 25;
const MAIS_DIFICIL = 2200;
/** Sem isto, um puzzle podia ser mais fácil do que o anterior. */
const PERTO = 50;

/** Puzzles cada vez mais difíceis, até falhares um. Começa sempre no mais fácil, para os recordes se compararem. */
export class Sequencia {
  seguidos = 0;

  /** A dificuldade do próximo puzzle, e a que distância dela pode ficar. */
  get onde(): { nivel: number; perto: number } {
    return { nivel: Math.min(MAIS_DIFICIL, COMECO_DAS_FAIXAS[0]! + this.seguidos * DEGRAU), perto: PERTO };
  }
}
