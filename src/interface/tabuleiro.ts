import { Chessground } from '@lichess-org/chessground';
import type { Key } from '@lichess-org/chessground/types';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import type { Cor, Jogo } from '../regras/jogo.ts';

const corDoTabuleiro = (cor: Cor) => (cor === 'brancas' ? 'white' : 'black');

/** Liga o chessground às nossas regras. Só desenha e avisa quando o utilizador move. */
export class Tabuleiro {
  #cg: ReturnType<typeof Chessground>;
  #cor: Cor;

  constructor(elemento: HTMLElement, cor: Cor, aoMover: (de: string, para: string) => void) {
    this.#cor = cor;
    this.#cg = Chessground(elemento, {
      orientation: corDoTabuleiro(cor),
      coordinates: true,
      animation: { duration: 200 },
      highlight: { lastMove: true, check: true },
      movable: { free: false, showDests: true, events: { after: aoMover } },
      premovable: { enabled: false },
      drawable: { enabled: false, visible: true },
    });
  }

  /** Muda o lado do utilizador (por exemplo, no "Surpreende-me"). */
  virar(cor: Cor): void {
    this.#cor = cor;
    this.#cg.set({ orientation: corDoTabuleiro(cor) });
  }

  mostrar(jogo: Jogo, podeMover: boolean): void {
    const ultimo = jogo.historico.at(-1);
    this.#cg.set({
      fen: jogo.fen,
      turnColor: corDoTabuleiro(jogo.vez),
      check: jogo.emXeque,
      lastMove: ultimo ? [ultimo.de, ultimo.para] : undefined,
      movable: podeMover
        ? { color: corDoTabuleiro(this.#cor), dests: jogo.destinos as Map<Key, Key[]> }
        : { color: undefined, dests: new Map() },
    });
  }

  mostrarSeta(uci: string | null): void {
    this.#cg.setAutoShapes(
      uci ? [{ orig: uci.slice(0, 2) as Key, dest: uci.slice(2, 4) as Key, brush: 'green' }] : [],
    );
  }

  destruir(): void {
    this.#cg.destroy();
  }
}
