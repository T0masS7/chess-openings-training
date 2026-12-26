import type { Passagem, Progresso } from '../progresso/progresso.ts';
import { cresceu, estadoDaLinha, passosDaLinha, PASSOS, type Resumo } from '../progresso/resumo.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { quandoVolta } from './datas.ts';
import { el } from './dom.ts';

/** Como estás nas linhas: a barra em duas partes, os passos de cada linha e o que mudou no fim. */

export const COMO_SE_SABE = 'Cada linha tem 3 passos: aprender, acertar no dia seguinte e acertar outra vez 3 dias depois, sem pistas.';

const SEM_PARTIR = '\u00a0';

/** Uma parte cheia para as sabidas e outra, mais clara, que cresce a cada passo das que estás a aprender. */
export function barraDeProgresso({ total, sabidas, passos }: Pick<Resumo, 'total' | 'sabidas' | 'passos'>): HTMLElement {
  const aprender = passos / PASSOS;
  const parte = (classe: string, quanto: number) => {
    const p = el('span', { className: classe });
    p.style.flexGrow = String(quanto);
    return quanto > 0 && p;
  };
  const barra = el('span', { className: 'partes' }, parte('sabida', sabidas), parte('aprender', aprender), parte('nova', total - sabidas - aprender));
  // Os números vêm sempre escritos ao lado.
  barra.setAttribute('aria-hidden', 'true');
  return barra;
}

/** "1 sabida · 2 a aprender · de 8". */
export function contaDasLinhas({ total, sabidas, aAprender }: Pick<Resumo, 'total' | 'sabidas' | 'aAprender'>): string {
  if (sabidas === total) return total === 1 ? 'sabida' : `sabes as ${total}`;
  if (sabidas + aAprender === 0) return total === 1 ? '1 linha por aprender' : `${total} linhas por aprender`;
  const partes = [sabidas > 0 && `${sabidas} ${sabidas === 1 ? 'sabida' : 'sabidas'}`, aAprender > 0 && `${aAprender} a aprender`, `de ${total}`];
  // Num cartão estreito muda de linha entre as partes, e nunca a meio de uma.
  return partes.flatMap((p) => (p ? [p.replaceAll(' ', SEM_PARTIR)] : [])).join(' · ');
}

const de3 = (passo: number): string => `${passo} de ${PASSOS}`;

/** "1 de 3 · Volta amanhã." Vazio se a linha é nova. Uma linha de um nível acima do teu está em pausa, e não volta. */
export function passoEData(linha: Linha, progresso: Progresso, agora = Date.now(), emPausa = false): string {
  if (cresceu(linha, progresso)) return 'Tem jogadas novas.';
  const estado = estadoDaLinha(linha, progresso);
  if (estado === 'nova') return '';
  const volta = quandoVolta(progresso.marcacao(linha.id, agora), emPausa, agora);
  return estado === 'sabida' ? volta : `${de3(passosDaLinha(linha, progresso))} · ${volta}`;
}

/** Como estava a linha antes de a treinares, para no fim se dizer o que mudou. */
export interface Antes {
  passo: number;
  /** Já era o dia de a rever? Uma linha nova conta sempre. */
  noDia: boolean;
}

export const comoEstava = (linha: Linha, progresso: Progresso, agora = Date.now()): Antes => ({
  passo: passosDaLinha(linha, progresso),
  noDia: progresso.marcacao(linha.id, agora) === null || progresso.vence(linha.id, agora),
});

/** O que a passagem mudou nos passos: "Passaste de 1 para 2 de 3." */
export function oQueMudou({ passo, noDia }: Antes, depois: number, { erros }: Pick<Passagem, 'erros'>): string {
  if (depois > passo) {
    if (depois === PASSOS) return `Passaste para ${de3(PASSOS)}: já sabes esta linha!`;
    return passo === 0 ? `Primeiro passo: ${de3(depois)}.` : `Passaste de ${passo} para ${de3(depois)}.`;
  }
  if (depois < passo) return `Voltaste de ${passo} para ${de3(depois)}.`;
  if (erros === 0 && !noDia) return `Não contou para ${passo === PASSOS ? 'a data' : 'o passo'}: ainda não era o dia.`;
  return depois === PASSOS ? 'Continuas a sabê-la.' : `Ficas em ${de3(depois)}.`;
}
