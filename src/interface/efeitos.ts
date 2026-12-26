import { notacaoPortuguesa } from '../regras/notacao.ts';
import { NOMES_DAS_CLASSES, type Classe } from '../vantagem/classe.ts';
import type { JogadaAvaliada } from '../vantagem/efeito.ts';
import { escreverComLado } from '../vantagem/vantagem.ts';
import { el } from './dom.ts';
import { sinal } from './sinais.ts';

/** O ícone de uma classe e, ao lado, o que se diz dela. */
export const selo = (classe: Classe, texto: string): HTMLElement => el('span', { className: 'selo' }, sinal(classe), texto);

/** "Imprecisa: Cd7  +0,3 → −0,6", com o mesmo ícone que está no tabuleiro. */
export const etiquetaDoEfeito = (
  { classe, lance, antes, depois }: Omit<JogadaAvaliada, 'n' | 'efeito'>,
  dele = false,
): [quem: HTMLElement, valores: HTMLElement] => [
  selo(classe, `${NOMES_DAS_CLASSES[classe][0]}: ${notacaoPortuguesa(lance.san)}`),
  el('small', {}, `${escreverComLado(antes, dele)} → ${escreverComLado(depois, dele)}`),
];
