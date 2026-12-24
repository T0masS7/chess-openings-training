import { COMECO_DAS_FAIXAS } from './base.ts';

/** Quanto sobe a dificuldade de um puzzle para o seguinte. */
const DEGRAU = 25;
const MAIS_DIFICIL = 2200;
/** Quão longe da dificuldade certa pode ficar cada puzzle. */
const PERTO = 50;

/** Puzzles cada vez mais difíceis, até falhares um. Começa sempre no mais fácil, para os recordes se compararem. */
export class Sequencia {
  seguidos = 0;
  /** A dificuldade do último: o seguinte não pode ser mais fácil. */
  #ultima = 0;

  /** A dificuldade do próximo puzzle, a que distância dela pode ficar e o mínimo que tem de ter. */
  get onde(): { nivel: number; perto: number; minimo: number } {
    const nivel = Math.min(MAIS_DIFICIL, COMECO_DAS_FAIXAS[0]! + this.seguidos * DEGRAU);
    // Lá em cima já não há muitos: sem esta folga, acabavam.
    return { nivel, perto: PERTO, minimo: Math.min(this.#ultima, MAIS_DIFICIL - PERTO) };
  }

  /** Resolveste um com esta dificuldade. */
  passar(rating: number): void {
    this.seguidos++;
    this.#ultima = rating;
  }
}
