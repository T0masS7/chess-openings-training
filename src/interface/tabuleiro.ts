import { Chessground } from '@lichess-org/chessground';
import type { Key } from '@lichess-org/chessground/types';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import type { Cor, Jogo, Peca } from '../regras/jogo.ts';
import { el } from './dom.ts';

const PROMOCOES: [Peca, string, string][] = [
  ['q', 'Dama', 'queen'],
  ['r', 'Torre', 'rook'],
  ['b', 'Bispo', 'bishop'],
  ['n', 'Cavalo', 'knight'],
];

const corDoTabuleiro = (cor: Cor) => (cor === 'brancas' ? 'white' : 'black');

/** Liga o chessground às nossas regras. Só desenha e avisa quando o utilizador move. */
export class Tabuleiro {
  #cg: ReturnType<typeof Chessground>;
  #cor: Cor;
  #elemento: HTMLElement;
  #cancelarPromocao: (() => void) | null = null;

  constructor(elemento: HTMLElement, cor: Cor, aoMover: (de: string, para: string) => void) {
    this.#cor = cor;
    this.#elemento = elemento;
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
    this.#cancelarPromocao?.();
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

  /** Mostra as quatro peças por cima do tabuleiro. Devolve null se o utilizador desistir. */
  escolherPromocao(): Promise<Peca | null> {
    return new Promise((resolve) => {
      const responder = (peca: Peca | null) => {
        this.#cancelarPromocao = null;
        fundo.remove();
        resolve(peca);
      };
      const cor = corDoTabuleiro(this.#cor);
      const fundo = el(
        'div',
        { className: 'promocao', onclick: (e) => e.target === fundo && responder(null) },
        ...PROMOCOES.map(([peca, nome, classe]) => {
          const botao = el('button', { type: 'button', title: nome, onclick: () => responder(peca) });
          botao.setAttribute('aria-label', nome);
          // O chessground desenha as peças a partir destas classes.
          const imagem = document.createElement('piece');
          imagem.className = `${classe} ${cor}`;
          botao.append(imagem);
          return botao;
        }),
      );
      this.#cancelarPromocao = () => responder(null);
      this.#elemento.append(fundo);
      fundo.querySelector('button')!.focus();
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
