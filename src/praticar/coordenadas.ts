import type { Aleatorio } from '../bot/bot-repertorio.ts';

/** Coordenadas: encontrar no tabuleiro a casa pedida, contra o relógio. */
export const SEGUNDOS_DAS_COORDENADAS = 30;

export class RondaDeCoordenadas {
  pontos = 0;
  enganos = 0;
  /** A casa pedida, ex.: "e4". */
  pedida: string;
  #aleatorio: Aleatorio;

  constructor(aleatorio: Aleatorio = Math.random) {
    this.#aleatorio = aleatorio;
    this.pedida = this.#sortear();
  }

  /** Se acertares, pede logo outra. */
  tocar(casa: string): boolean {
    if (casa !== this.pedida) {
      this.enganos++;
      return false;
    }
    this.pontos++;
    this.pedida = this.#sortear();
    return true;
  }

  /** Nunca pede a mesma casa duas vezes seguidas. */
  #sortear(): string {
    const uma = () => Math.floor(this.#aleatorio() * 8);
    for (;;) {
      const casa = `${'abcdefgh'[uma()]}${uma() + 1}`;
      if (casa !== this.pedida) return casa;
    }
  }
}
