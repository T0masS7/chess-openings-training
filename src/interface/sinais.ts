import type { Classe } from '../vantagem/classe.ts';
import { svg } from './dom.ts';

/**
 * Os sinais de cada tipo de jogada, desenhados pela app. Cada um tem a sua forma: distinguem-se mesmo
 * sem ver as cores. Cabem todos num quadrado de 24 por 24.
 */
interface Desenho {
  /** A forma de fora, cheia. */
  forma: string;
  /** O que está lá dentro, a branco. */
  dentro: string;
  cor: string;
}

const DESENHOS: Readonly<Record<Classe, Desenho>> = {
  // Uma estrela.
  melhor: { forma: 'M12 1.2l3.2 6.9 7.5.9-5.5 5.2 1.4 7.5L12 18l-6.6 3.7 1.4-7.5L1.3 9l7.5-.9z', dentro: '', cor: '#1f8a5b' },
  // Um losango com um visto.
  otima: { forma: 'M12 .8 23.2 12 12 23.2.8 12z', dentro: 'M7.4 12.2l3.2 3.2 6-6.4', cor: '#2b8a3e' },
  // Um círculo com um visto.
  boa: { forma: 'M12 1.5a10.5 10.5 0 1 1 0 21 10.5 10.5 0 0 1 0-21z', dentro: 'M7.2 12.4l3.3 3.3 6.3-7', cor: '#5a8f3c' },
  // Um livro aberto.
  teoria: { forma: 'M1.5 4.5C5 3.2 9 3.4 12 5.6c3-2.2 7-2.4 10.5-1.1v15c-3.5-1.3-7.5-1.1-10.5 1.1-3-2.2-7-2.4-10.5-1.1z', dentro: 'M12 8v9.5', cor: '#8a6a3f' },
  // Um triângulo com um ponto de exclamação.
  imprecisa: { forma: 'M12 1.2 23.4 22H.6z', dentro: 'M12 9v5.4M12 18v.2', cor: '#a87400' },
  // Um quadrado com um ponto de interrogação.
  erro: { forma: 'M2 2h20v20H2z', dentro: 'M8.6 9.2a3.4 3.4 0 1 1 5.2 2.9c-1.2.8-1.8 1.3-1.8 2.6M12 18v.2', cor: '#c4571a' },
  // Um octógono, como o sinal de parar, com uma cruz.
  'erro-grave': { forma: 'M7.3 1h9.4L23 7.3v9.4L16.7 23H7.3L1 16.7V7.3z', dentro: 'M8 8l8 8M16 8l-8 8', cor: '#c02c2c' },
  // Um alvo.
  oportunidade: { forma: 'M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22z', dentro: 'M12 5.6a6.4 6.4 0 1 1 0 12.8 6.4 6.4 0 0 1 0-12.8zM12 11.9v.2', cor: '#2f6fb0' },
};

const emTexto = (atributos: Record<string, string | number>): string =>
  `<path ${Object.entries(atributos).map(([nome, valor]) => `${nome}="${valor}"`).join(' ')}/>`;

const desenhar = ({ forma, dentro, cor }: Desenho, contorno: number): string =>
  emTexto({ d: forma, fill: cor, stroke: '#fff', 'stroke-width': contorno, 'stroke-linejoin': 'round' }) +
  (dentro ? emTexto({ d: dentro, fill: 'none', stroke: '#fff', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) : '');

/** Para pôr ao lado de um texto. Quem diz o que é tem de ser o texto. */
export function sinal(classe: Classe): SVGSVGElement {
  const elemento = svg('svg', { class: 'sinal', viewBox: '-1 -1 26 26', 'aria-hidden': 'true' });
  elemento.innerHTML = desenhar(DESENHOS[classe], 0);
  return elemento;
}

/** O tamanho do sinal, em percentagem do lado da casa, e o que sai para fora dela. */
const LADO = 44;
const DE_FORA = 10;

/**
 * O mesmo sinal no canto de cima, à direita, de uma casa de 100 por 100. Sai um pouco da casa, para tapar menos a
 * peça. Na coluna da ponta e na fila de cima não pode sair, e por isso encolhe.
 */
export function sinalNaCasa(classe: Classe, naPonta = false, emCima = false): string {
  const lado = LADO * (naPonta && emCima ? 0.78 : naPonta || emCima ? 0.88 : 1);
  const [x, y] = [100 - lado + (naPonta ? 0 : DE_FORA), emCima ? 0 : -DE_FORA];
  const desenho = desenhar(DESENHOS[classe], 1.6);
  return `<g transform="translate(${x} ${y}) scale(${lado / 26}) translate(1 1)"><g class="sinal-na-casa">${desenho}</g></g>`;
}

/** O que se vê na ponta das setas da app: um visto na melhor, um ponto de exclamação no castigo. */
export const pontaDaSeta = (qual: 'melhor' | 'castigo', cor: string): string =>
  `<circle cx="50" cy="50" r="19" fill="${cor}" stroke="#fff" stroke-width="3"/>` +
  emTexto({
    d: qual === 'melhor' ? 'M41 51l6 6 12-13' : 'M50 40v12M50 59v.5',
    fill: 'none',
    stroke: '#fff',
    'stroke-width': 5,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
