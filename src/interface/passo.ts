import { el } from './dom.ts';

/** Quando um ecrã é um dos passos do treino de hoje. */
export interface Passo {
  /** Quantos passos já estão feitos, sem contar com este. */
  feitos: number;
  total: number;
  /** O que é este passo, ex.: "Linha nova". */
  nome: string;
  ultimo: boolean;
  seguinte(): void;
}

/** "Treino de hoje: 3 de 8 · Linha nova", com uma barra que vai enchendo. */
export function faixaDoPasso({ feitos, total, nome }: Passo): HTMLElement {
  const barra = el('progress', { max: total, value: feitos });
  barra.setAttribute('aria-label', `Feitos: ${feitos} de ${total}`);
  return el('div', { className: 'passo' }, el('small', {}, `Treino de hoje: ${feitos + 1} de ${total} · ${nome}`), barra);
}
