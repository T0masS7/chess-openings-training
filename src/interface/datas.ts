import type { Marcacao } from '../progresso/calendario.ts';
import { daquiA } from '../progresso/erros.ts';

const DIA_MS = 24 * 60 * 60 * 1000;

/** Quantos dias faltam, sem contar as horas. */
export const diasAte = (quando: number, agora = Date.now()): number =>
  Math.round((quando - daquiA(0, agora)) / DIA_MS);

/** "hoje", "amanhã" ou "daqui a 7 dias". */
export const daquiADias = (dias: number): string =>
  dias <= 0 ? 'hoje' : dias === 1 ? 'amanhã' : `daqui a ${dias} dias`;

/** Para dizer no fim de uma linha: "Volta daqui a 7 dias." */
export function quandoVolta(marcacao: Marcacao | null, emPausa = false, agora = Date.now()): string {
  if (!marcacao) return '';
  if (emPausa) return 'É de um nível acima do teu: não entra no treino de hoje.';
  return `Volta ${daquiADias(diasAte(marcacao.volta, agora))}.`;
}
