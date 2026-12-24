import { el } from './dom.ts';
import type { Ecra } from './navegacao.ts';

/** O segundo toque de um toque duplo ia cair num botão do ecrã que acabou de entrar. */
const TOQUE_DUPLO_MS = 350;

/** Um lugar onde os ecrãs se seguem uns aos outros, sem mexer no histórico do navegador. */
export function palco() {
  const elemento = el('div', {});
  let ecra: Ecra | null = null;
  let aMudar = false;
  let saiu = false;

  return {
    elemento,

    /** Dois toques seguidos não podem saltar um ecrã: enquanto um sai, os outros pedidos não contam. */
    async trocar(criar: () => Ecra): Promise<void> {
      if (aMudar || saiu) return;
      aMudar = true;
      await ecra?.fechar?.();
      aMudar = false;
      if (saiu) return;
      ecra = criar();
      elemento.replaceChildren(ecra.elemento);
      window.scrollTo(0, 0);
      elemento.style.pointerEvents = 'none';
      setTimeout(() => (elemento.style.pointerEvents = ''), TOQUE_DUPLO_MS);
      ecra.iniciar?.();
    },

    async fechar(): Promise<void> {
      saiu = true;
      // A meio de uma troca, o ecrã anterior já se está a fechar sozinho.
      if (!aMudar) await ecra?.fechar?.();
    },
  };
}
