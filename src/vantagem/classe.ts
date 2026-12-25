import type { Efeito } from './efeito.ts';

/** O que se diz de uma jogada depois da partida: o efeito dela, e três casos especiais. */
export const CLASSES = ['melhor', 'otima', 'boa', 'teoria', 'neutra', 'imprecisa', 'erro', 'erro-grave', 'oportunidade'] as const satisfies readonly (
  | Efeito
  | 'melhor'
  | 'teoria'
  | 'oportunidade'
)[];
export type Classe = (typeof CLASSES)[number];

/** As que têm alguma coisa para aprender. As outras não se marcam na lista nem no gráfico. */
export const A_MELHORAR: readonly Classe[] = ['imprecisa', 'erro', 'erro-grave', 'oportunidade'];

export const NOMES_DAS_CLASSES: Readonly<Record<Classe, readonly [uma: string, varias: string]>> = {
  melhor: ['Melhor', 'Melhores'],
  otima: ['Ótima', 'Ótimas'],
  boa: ['Boa', 'Boas'],
  teoria: ['Da teoria', 'Da teoria'],
  neutra: ['Neutra', 'Neutras'],
  imprecisa: ['Imprecisa', 'Imprecisas'],
  erro: ['Erro', 'Erros'],
  'erro-grave': ['Erro grave', 'Erros graves'],
  oportunidade: ['Oportunidade perdida', 'Oportunidades perdidas'],
};

/** A classe de uma jogada, sem saber o que se passou antes dela. */
export const classeDe = (efeito: Efeito, uci: string, melhor: string | undefined, daTeoria: boolean): Classe =>
  daTeoria ? 'teoria' : melhor === uci ? 'melhor' : efeito;
