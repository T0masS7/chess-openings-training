import { ELO_MAXIMO, ELO_MINIMO, PASSO } from '../bot/niveis.ts';
import type { Definicoes } from './definicoes.ts';
import { el } from './dom.ts';

/** Barra que desliza com a força do bot. Vale logo a partir da próxima jogada dele. */
export function escolhaDeElo(definicoes: Definicoes): HTMLElement {
  const texto = el('strong', {});
  const barra = el('input', {
    type: 'range',
    min: String(ELO_MINIMO),
    max: String(ELO_MAXIMO),
    step: String(PASSO),
    value: String(definicoes.elo),
    oninput: mostrar,
    // Só guarda quando largas a barra, para não gravar dezenas de vezes pelo caminho.
    onchange: () => (definicoes.elo = Number(barra.value)),
  });
  barra.setAttribute('aria-label', 'Força do bot');

  function mostrar(): void {
    texto.textContent = `cerca de ${barra.value}`;
    barra.setAttribute('aria-valuetext', `cerca de ${barra.value} de Elo`);
  }

  mostrar();
  return el(
    'div',
    { className: 'nivel' },
    el('p', {}, 'Força do bot: ', texto, ' de Elo'),
    barra,
    el('small', {}, 'É uma estimativa. Pode não bater certo com o teu Elo num site.'),
  );
}
