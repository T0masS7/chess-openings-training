import { el } from './dom.ts';

export interface PedidoDeFormulario {
  titulo: string;
  campos: HTMLElement[];
  /** O nome do botão que envia. */
  enviar: string;
  /** Devolve o aviso a mostrar no fim, ou null para continuar aberto. Um erro aparece no formulário. */
  aoEnviar(): Promise<string | null> | string | null;
}

/** Um formulário por cima da página. Devolve o aviso, ou null se o utilizador desistir. */
export function formulario({ titulo, campos, enviar, aoEnviar }: PedidoDeFormulario): Promise<string | null> {
  const erro = el('p', { className: 'aviso', hidden: true });
  erro.setAttribute('role', 'alert');
  let aviso: string | null = null;

  async function tentar(): Promise<void> {
    erro.hidden = true;
    try {
      aviso = await aoEnviar();
      if (aviso !== null) caixa.close();
    } catch (e) {
      erro.textContent = e instanceof Error ? e.message : String(e);
      erro.hidden = false;
      erro.scrollIntoView({ block: 'nearest' });
    }
  }

  const botao = (nome: string, className: string, onclick: () => void) =>
    el('button', { type: 'button', className, onclick }, nome);
  const caixa = el(
    'dialog',
    { className: 'formulario' },
    el('h2', {}, titulo),
    ...campos,
    erro,
    el(
      'div',
      { className: 'botoes' },
      botao('Cancelar', '', () => caixa.close()),
      botao(enviar, 'principal', () => void tentar()),
    ),
  );
  document.body.append(caixa);
  caixa.showModal();
  return new Promise((resolve) =>
    caixa.addEventListener('close', () => {
      caixa.remove();
      resolve(aviso);
    }),
  );
}
