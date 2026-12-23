import { el } from './dom.ts';

export interface PedidoDeInterruptor {
  nome: string;
  nota?: string;
  /** Um desenho pequeno, à esquerda do nome. */
  desenho?: HTMLElement;
  ligado: boolean;
  /** Não se pode mudar. */
  preso?: boolean;
  aoMudar(ligado: boolean): void;
}

/** Uma linha inteira onde tocar para ligar ou desligar alguma coisa. */
export function interruptor({ nome, nota, desenho, ligado, preso, aoMudar }: PedidoDeInterruptor): HTMLElement {
  const botao = el(
    'button',
    {
      type: 'button',
      className: 'interruptor',
      disabled: preso ?? false,
      onclick: () => {
        const novo = botao.getAttribute('aria-checked') !== 'true';
        botao.setAttribute('aria-checked', String(novo));
        aoMudar(novo);
      },
    },
    desenho,
    el('span', { className: 'texto' }, el('strong', {}, nome), nota && el('small', {}, nota)),
    el('span', { className: 'manipulo' }),
  );
  botao.setAttribute('role', 'switch');
  botao.setAttribute('aria-checked', String(ligado));
  return botao;
}
