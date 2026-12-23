import type { Abertura, Variante } from '../repertorio/catalogo.ts';
import { el } from './dom.ts';

export function ecraInicial(
  aberturas: readonly Abertura[],
  aoEscolher: (abertura: Abertura, variante: Variante) => void,
): HTMLElement {
  return el(
    'main',
    { className: 'inicio' },
    el('h1', {}, 'Treino de Aberturas'),
    el('p', { className: 'subtitulo' }, 'Escolhe o que queres treinar.'),
    ...aberturas.map((abertura) =>
      el(
        'section',
        { className: 'abertura' },
        el('h2', {}, abertura.nome),
        el('p', { className: 'lado' }, `Jogas com as ${abertura.linhas[0]!.cor}`),
        ...abertura.variantes.map((variante) =>
          el(
            'button',
            { className: 'variante', type: 'button', onclick: () => aoEscolher(abertura, variante) },
            el('span', {}, variante.nome),
            el(
              'small',
              {},
              variante.linhas.length === 1 ? '1 linha' : `${variante.linhas.length} linhas`,
            ),
          ),
        ),
      ),
    ),
  );
}
