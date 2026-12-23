import { el } from './dom.ts';
import { icone } from './icones.ts';

export function botaoVoltar(aoVoltar: () => void): HTMLElement {
  const botao = el(
    'button',
    { type: 'button', className: 'redondo', title: 'Voltar', onclick: aoVoltar },
    icone('voltar'),
  );
  botao.setAttribute('aria-label', 'Voltar');
  return botao;
}
