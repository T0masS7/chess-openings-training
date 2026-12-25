import type { Classe } from '../vantagem/classe.ts';
import { svg } from './dom.ts';

/**
 * Os ícones de cada tipo de jogada, desenhados de raiz para a app, num quadrado de 24 por 24. O azulejo é igual para
 * todos: o que os distingue, mesmo sem ver as cores, é o desenho de dentro. Quem usa ?!, ? e ?? já os conhece do xadrez.
 */
interface Camada {
  d: string;
  cheio?: string;
  traco?: string;
  largura?: number;
}

const BRANCO = '#fff';
const ESCURO = '#14110c';
const CORES: Readonly<Record<Classe, string>> = {
  melhor: '#00875a',
  otima: '#2f9e1f',
  boa: '#6d8f00',
  teoria: '#8b5522',
  neutra: '#5f6872',
  imprecisa: '#ffc21a',
  erro: '#f0640a',
  'erro-grave': '#d6142b',
  oportunidade: '#1769d8',
};

/** Um ponto de interrogação ou de exclamação, com o centro em (x, y) e o tamanho `t`. */
const pergunta = (x: number, y: number, t: number): string =>
  `M${x - 3.2 * t} ${y - 3 * t}a${3.3 * t} ${3.3 * t} 0 1 1 ${5.1 * t} ${2.9 * t}c${-1.2 * t} ${0.8 * t} ${-1.9 * t} ${1.3 * t} ${-1.9 * t} ${2.6 * t}M${x} ${y + 6 * t}v.1`;
const exclama = (x: number, y: number, t: number): string => `M${x} ${y - 6 * t}v${7.6 * t}M${x} ${y + 6 * t}v.1`;

const risco = (d: string, largura: number, traco = BRANCO): Camada => ({ d, traco, largura });

const DESENHOS: Readonly<Record<Classe, readonly Camada[]>> = {
  // Uma coroa.
  melhor: [{ d: 'M4.6 17.8 3.4 7.6l4.8 3.6L12 4.6l3.8 6.6 4.8-3.6-1.2 10.2z', cheio: BRANCO }],
  // Um polegar para cima: só o punho e o polegar, para se perceber em pequeno.
  otima: [{ d: 'M4.3 11.2h2.9v8H4.3zM9.4 11.4 12.6 4.6c1.9 0 2.8 1.4 2.4 3.1l-.6 2.7h4.2c.9 0 1.5.8 1.3 1.7l-1.4 5.7c-.2.9-1 1.4-1.8 1.4H9.4z', cheio: BRANCO, traco: BRANCO, largura: 0.9 }],
  // Um certo.
  boa: [risco('M6 12.7l4.2 4.3 7.9-9.6', 3.4)],
  // Uma folha escrita.
  teoria: [{ d: 'M6 4h12v16H6z', cheio: BRANCO }, risco('M8.6 8.4h6.8M8.6 12h6.8M8.6 15.6h4', 1.7, CORES.teoria)],
  // Um traço: nem certo nem errado.
  neutra: [risco('M6.8 12h10.4', 3.6)],
  imprecisa: [risco(pergunta(8.2, 12, 1) + exclama(17, 12, 1), 2.9, ESCURO)],
  erro: [risco(pergunta(12.4, 12, 1.2), 3.3)],
  'erro-grave': [risco(pergunta(7.7, 12, 0.95) + pergunta(17, 12, 0.95), 2.7)],
  // Um X.
  oportunidade: [risco('M7.2 7.2l9.6 9.6M16.8 7.2l-9.6 9.6', 3.4)],
};

const emTexto = (atributos: Record<string, string | number>): string =>
  `<path ${Object.entries(atributos).map(([nome, valor]) => `${nome}="${valor}"`).join(' ')}/>`;

const AZULEJO = 'M5 1h14a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z';

/** Com um contorno branco e, por fora, um risco escuro: vê-se em casas claras e escuras. */
export const desenhar = (classe: Classe): string =>
  [
    { d: AZULEJO, cheio: ESCURO, traco: ESCURO, largura: 3 },
    { d: AZULEJO, cheio: CORES[classe], traco: BRANCO, largura: 1.5 },
    ...DESENHOS[classe],
  ]
    .map(({ d, cheio = 'none', traco = 'none', largura = 0 }: Camada) =>
      emTexto({ d, fill: cheio, stroke: traco, 'stroke-width': largura, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
    )
    .join('');

/** Para pôr ao lado de um texto. Quem diz o que é tem de ser o texto. */
export function sinal(classe: Classe): SVGSVGElement {
  const elemento = svg('svg', { class: 'sinal', viewBox: '-1.6 -1.6 27.2 27.2', 'aria-hidden': 'true' });
  elemento.innerHTML = desenhar(classe);
  return elemento;
}

/** O tamanho do sinal, em percentagem do lado da casa, e o que sai para fora dela. */
const LADO = 42;
const DE_FORA = 10;

/**
 * O mesmo sinal no canto de cima, à direita, de uma casa de 100 por 100. Sai um pouco da casa, para tapar menos a
 * peça. Na coluna da ponta e na fila de cima não pode sair, e por isso encolhe.
 */
export function sinalNaCasa(classe: Classe, naPonta = false, emCima = false): string {
  const lado = LADO * (naPonta && emCima ? 0.78 : naPonta || emCima ? 0.88 : 1);
  const [x, y] = [100 - lado + (naPonta ? 0 : DE_FORA), emCima ? 0 : -DE_FORA];
  return `<g transform="translate(${x} ${y}) scale(${lado / 26}) translate(1 1)"><g class="sinal-na-casa">${desenhar(classe)}</g></g>`;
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
