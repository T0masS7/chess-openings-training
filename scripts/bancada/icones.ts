/** Os conjuntos de ícones lado a lado, no tabuleiro e na lista, para se escolher um. */
import '../../src/interface/estilo.css';
import { Chessground } from '@lichess-org/chessground';
import type { Key } from '@lichess-org/chessground/types';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import { el } from '../../src/interface/dom.ts';
import { listaDeJogadas } from '../../src/interface/lista-jogadas.ts';
import { Jogo } from '../../src/regras/jogo.ts';
import { CLASSES, NOMES_DAS_CLASSES, type Classe } from '../../src/vantagem/classe.ts';
import { CONJUNTOS_DE_ICONES, emSvg, type Conjunto } from './conjuntos.ts';

/** Damas, reis e cavalos das duas cores, também na coluna da ponta e na fila de cima. */
const FEN = '1n2q2k/8/2N4Q/8/3k1n2/6K1/2q5/3Q3N';
const CASAS = ['b8', 'e8', 'h8', 'h6', 'c6', 'd4', 'f4', 'g3', 'c2', 'd1', 'h1'];
const FOLGA = 0;

/** No canto de cima, à direita. Sai um pouco da casa, para tapar menos a peça. Nas pontas não pode sair, e encolhe. */
function naCasa({ lado: normal, desenhos }: Conjunto, classe: Classe, casa: string): string {
  const [naPonta, emCima] = [casa[0] === 'h', casa[1] === '8'];
  const lado = normal * (naPonta && emCima ? 0.78 : naPonta || emCima ? 0.88 : 1);
  const x = 100 - lado + (naPonta ? -FOLGA : 10);
  const y = emCima ? FOLGA : -10;
  return `<g transform="translate(${x} ${y}) scale(${lado / 26}) translate(1 1)">${emSvg(desenhos[classe])}</g>`;
}

const desenho = (conjunto: Conjunto, classe: Classe): SVGSVGElement => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '-1.6 -1.6 27.2 27.2');
  s.setAttribute('class', 'sinal');
  s.innerHTML = emSvg(conjunto.desenhos[classe]);
  return s;
};

const jogo = new Jogo();
for (const san of 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6'.split(' ')) jogo.jogarSan(san);
const sinais = new Map<number, Classe>([[6, 'imprecisa'], [9, 'erro'], [10, 'erro-grave'], [11, 'oportunidade']]);

function cartao(conjunto: Conjunto, rodar: number): { elemento: HTMLElement; iniciar(): void } {
  const caixa = el('div', { className: 'tabuleiro' });
  const lista = listaDeJogadas(() => {});
  return {
    elemento: el('div', { className: 'cartao-de-icones' }, el('h2', {}, conjunto.nome), caixa, lista.lista,
      el('div', { className: 'nomes' }, ...CLASSES.map((c) => el('span', {}, desenho(conjunto, c), NOMES_DAS_CLASSES[c][0])))),
    iniciar() {
      const cg = Chessground(caixa, { fen: FEN, viewOnly: true, coordinates: false });
      cg.setAutoShapes(CASAS.map((casa, i) => ({ orig: casa as Key, customSvg: { html: naCasa(conjunto, CLASSES[(i + rodar) % CLASSES.length]!, casa) } })));
      lista.mostrar(jogo.historico, 12, false, sinais);
      const quais = [...sinais.values()];
      lista.lista.querySelectorAll('.sinal').forEach((s, i) => s.replaceWith(desenho(conjunto, quais[i]!)));
    },
  };
}

document.head.append(el('style', {}, `
  body { display: grid; grid-template-columns: repeat(3, 400px); gap: 20px; width: 1260px; padding: 20px; --margem: 0px; }
  .cartao-de-icones { padding: 12px 5px; } .cartao-de-icones h2 { margin: 0 0 8px; }
  .cartao-de-icones .tabuleiro { width: 390px; }
  .nomes { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 8px; }
  .nomes span { display: flex; align-items: center; gap: 8px; } .nomes .sinal { width: 26px; height: 26px; }
  .jogadas { display: flex !important; flex-wrap: wrap !important; height: auto !important; } .jogadas li { display: flex !important; background: none !important; }
  .cinzento .cartao-de-icones { filter: grayscale(1); }
`));
const { tema = 'escuro', cinzento, rodar = '0', tabuleiro = 'castanho' } = Object.fromEntries(new URLSearchParams(location.search)) as Record<string, string | undefined>;
document.documentElement.dataset['tema'] = tema;
document.documentElement.dataset['tabuleiro'] = tabuleiro;
document.body.classList.toggle('cinzento', cinzento !== undefined);
const cartoes = CONJUNTOS_DE_ICONES.map((c) => cartao(c, Number(rodar)));
document.body.append(...cartoes.map((c) => c.elemento));
for (const c of cartoes) c.iniciar();
