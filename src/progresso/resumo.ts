import type { Linha } from '../repertorio/tipos.ts';
import type { Progresso } from './progresso.ts';

/** Como estás num conjunto de linhas. */
export interface Resumo {
  total: number;
  sabidas: number;
  /** Já as treinaste, e chegou o dia de voltar a elas. */
  aRever: Linha[];
}

export function resumir(linhas: readonly Linha[], progresso: Pick<Progresso, 'estado' | 'vence'>): Resumo {
  return {
    total: linhas.length,
    sabidas: linhas.filter((l) => progresso.estado(l.id) === 'sabida').length,
    aRever: linhas.filter((l) => progresso.vence(l.id)),
  };
}
