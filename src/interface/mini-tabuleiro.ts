import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import type { Cor } from '../regras/jogo.ts';
import { el } from './dom.ts';

/** Os nomes que as peças têm no estilo do chessground. */
const PECAS: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** Um desenho parado de uma posição. É muito mais leve do que um tabuleiro a sério. */
export function miniTabuleiro(posicao: string, cor: Cor): HTMLElement {
  const tabuleiro = el('span', { className: 'mini cg-wrap' });
  // As jogadas estão escritas ao lado: quem ouve o ecrã não perde nada.
  tabuleiro.setAttribute('aria-hidden', 'true');
  const [filas = ''] = posicao.split(' ');
  filas.split('/').forEach((fila, y) => {
    let x = 0;
    for (const letra of fila) {
      if (/\d/.test(letra)) {
        x += Number(letra);
        continue;
      }
      const peca = document.createElement('piece');
      peca.className = `${PECAS[letra.toLowerCase()]} ${letra === letra.toLowerCase() ? 'black' : 'white'}`;
      const [coluna, linha] = cor === 'brancas' ? [x, y] : [7 - x, 7 - y];
      peca.style.left = `${coluna * 12.5}%`;
      peca.style.top = `${linha * 12.5}%`;
      tabuleiro.append(peca);
      x++;
    }
  });
  return tabuleiro;
}
