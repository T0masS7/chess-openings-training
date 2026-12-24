import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Efeito, JogadaAvaliada } from '../vantagem/efeito.ts';
import { escreverComLado } from '../vantagem/vantagem.ts';
import { el } from './dom.ts';

export const NOMES_DOS_EFEITOS: Readonly<Record<Efeito, string>> = {
  otima: 'Ótima',
  boa: 'Boa',
  imprecisa: 'Imprecisa',
  erro: 'Erro',
  'erro-grave': 'Erro grave',
};

/** "Imprecisa: Cd7  +0,3 → −0,6". Com uma bola de cor, mas o nome diz sempre o mesmo que ela e que o sinal na casa. */
export const etiquetaDoEfeito = ({ efeito, lance, antes, depois }: JogadaAvaliada, eAMelhor = false): HTMLElement[] => [
  el('span', { className: `selo ${efeito}` }, `${eAMelhor ? 'Melhor' : NOMES_DOS_EFEITOS[efeito]}: ${notacaoPortuguesa(lance.san)}`),
  el('small', {}, `${escreverComLado(antes)} → ${escreverComLado(depois)}`),
];
