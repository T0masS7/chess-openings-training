import { el } from './dom.ts';

/** A partir daqui, o tempo fica de outra cor. */
const A_ACABAR_MS = 10_000;

/** Um relógio a andar para trás, com uma barra que vai esvaziando. Pára se saíres da app. */
export function relogio(segundos: number, aoAcabar: () => void) {
  const total = segundos * 1000;
  let sobra = total;
  /** Quando começou a contar, ou null se está parado. */
  let desde: number | null = null;
  let batida: ReturnType<typeof setInterval> | undefined;
  let parouPorSair = false;
  const barra = el('progress', { max: total, value: total });
  barra.setAttribute('aria-hidden', 'true');
  const numero = el('strong', {});
  const elemento = el('div', { className: 'relogio' }, barra, numero);

  const falta = () => Math.max(0, sobra - (desde === null ? 0 : performance.now() - desde));

  function mostrar(): void {
    barra.value = falta();
    numero.textContent = `${Math.ceil(falta() / 1000)} s`;
    elemento.classList.toggle('a-acabar', falta() <= A_ACABAR_MS);
  }

  function parar(): void {
    sobra = falta();
    desde = null;
    parouPorSair = false;
    clearInterval(batida);
    mostrar();
  }

  function contar(): void {
    if (falta() > 0) return mostrar();
    parar();
    aoAcabar();
  }

  function andar(): void {
    if (desde !== null || sobra <= 0) return;
    if (document.hidden) {
      // Começa quando voltares.
      parouPorSair = true;
      return;
    }
    desde = performance.now();
    batida = setInterval(contar, 100);
  }

  function aoEsconder(): void {
    if (document.hidden && desde !== null) {
      parar();
      parouPorSair = true;
    } else if (!document.hidden && parouPorSair) {
      parouPorSair = false;
      andar();
    }
  }
  document.addEventListener('visibilitychange', aoEsconder);
  mostrar();

  return {
    elemento,
    andar,
    parar,
    /** Volta ao princípio, parado. */
    repor(): void {
      parar();
      sobra = total;
      mostrar();
    },
    /** Um engano custa tempo. */
    tirar(quantos: number): void {
      sobra -= quantos * 1000;
      contar();
    },
    fechar(): void {
      parar();
      document.removeEventListener('visibilitychange', aoEsconder);
    },
  };
}
