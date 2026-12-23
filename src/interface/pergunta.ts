import { el } from './dom.ts';

/** Pergunta de sim ou não. Sair sem responder conta como não. */
export function perguntar(texto: string, confirmar: string, desistir = 'Cancelar'): Promise<boolean> {
  const caixa = el('dialog', { className: 'pergunta' }, el('p', {}, texto));
  const botao = (nome: string, className: string, onclick: () => void) =>
    el('button', { type: 'button', className, onclick }, nome);
  caixa.append(
    el(
      'div',
      { className: 'botoes' },
      botao(desistir, '', () => caixa.close()),
      botao(confirmar, 'principal', () => caixa.close('sim')),
    ),
  );
  document.body.append(caixa);
  caixa.showModal();
  return new Promise((resolve) => {
    caixa.addEventListener('close', () => {
      caixa.remove();
      resolve(caixa.returnValue === 'sim');
    });
  });
}
