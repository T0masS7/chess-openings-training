import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Classe } from '../vantagem/classe.ts';
import type { Efeito, JogadaAvaliada } from '../vantagem/efeito.ts';
import { escreverComLado } from '../vantagem/vantagem.ts';
import { el } from './dom.ts';
import { sinal } from './sinais.ts';

export const NOMES_DOS_EFEITOS: Readonly<Record<Efeito, string>> = {
  otima: 'Ótima',
  boa: 'Boa',
  imprecisa: 'Imprecisa',
  erro: 'Erro',
  'erro-grave': 'Erro grave',
};

/** O ícone de uma classe e, ao lado, o que se diz dela. */
export const selo = (classe: Classe, texto: string): HTMLElement => el('span', { className: 'selo' }, sinal(classe), texto);

/** "Imprecisa: Cd7  +0,3 → −0,6", com o ícone à frente. */
export const etiquetaDoEfeito = ({ efeito, lance, antes, depois }: JogadaAvaliada, eAMelhor = false): HTMLElement[] => [
  selo(eAMelhor ? 'melhor' : efeito, `${eAMelhor ? 'Melhor' : NOMES_DOS_EFEITOS[efeito]}: ${notacaoPortuguesa(lance.san)}`),
  el('small', {}, `${escreverComLado(antes)} → ${escreverComLado(depois)}`),
];
