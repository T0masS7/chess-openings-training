import type { Linha } from '../repertorio/tipos.ts';
import { daquiA } from './erros.ts';
import type { Progresso } from './progresso.ts';

/** Quantas linhas voltam em cada um dos próximos dias. As atrasadas contam para hoje. */
export function agenda(
  linhas: readonly Linha[],
  progresso: Pick<Progresso, 'marcacao'>,
  dias: number,
  agora = Date.now(),
): number[] {
  const voltas = linhas.flatMap((l) => progresso.marcacao(l.id, agora)?.volta ?? []);
  return Array.from({ length: dias }, (_, i) => {
    const [de, ate] = [i === 0 ? -Infinity : daquiA(i, agora), daquiA(i + 1, agora)];
    return voltas.filter((volta) => volta >= de && volta < ate).length;
  });
}

const DIA_MS = 24 * 60 * 60 * 1000;
/** De quanto em quanto tempo lembrar que é bom exportar. */
export const DIAS_SEM_EXPORTAR = 14;
/** Quanto tempo dura um "Agora não". */
export const DIAS_DE_DESCANSO = 7;

/** O progresso só existe neste aparelho: ao fim de duas semanas sem cópia, vale a pena lembrar. */
export const horaDeExportar = (
  { exportado, lembrarDepois }: { exportado: number; lembrarDepois: number },
  agora = Date.now(),
): boolean => exportado > 0 && agora - exportado >= DIAS_SEM_EXPORTAR * DIA_MS && agora >= lembrarDepois;
