import type { Linha } from '../repertorio/tipos.ts';
import type { EstadoDaLinha, Progresso } from './progresso.ts';

type OQueSabes = Pick<Progresso, 'estado' | 'sabeAte'>;

/** Ainda há nesta linha jogadas que nunca viste: ou é nova, ou cresceu com o teu nível. */
export const porAprender = (linha: Linha, progresso: Pick<Progresso, 'sabeAte'>): boolean =>
  progresso.sabeAte(linha.id) < linha.jogadas.length;

/** Como estás numa linha. Se ela cresceu, ainda não a sabes toda. */
export function estadoDaLinha(linha: Linha, progresso: OQueSabes): EstadoDaLinha {
  if (progresso.sabeAte(linha.id) === 0) return 'nova';
  return porAprender(linha, progresso) ? 'a-treinar' : progresso.estado(linha.id);
}

/** Como estás num conjunto de linhas. */
export interface Resumo {
  total: number;
  sabidas: number;
  /** Já as treinaste, e chegou o dia de voltar a elas. */
  aRever: Linha[];
}

export function resumir(linhas: readonly Linha[], progresso: OQueSabes & Pick<Progresso, 'vence'>): Resumo {
  return {
    total: linhas.length,
    sabidas: linhas.filter((l) => estadoDaLinha(l, progresso) === 'sabida').length,
    aRever: linhas.filter((l) => progresso.vence(l.id)),
  };
}
