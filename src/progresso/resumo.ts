import type { Linha } from '../repertorio/tipos.ts';
import type { EstadoDaLinha, Progresso } from './progresso.ts';

type OQueSabes = Pick<Progresso, 'estado' | 'sabeAte' | 'marcacao'>;

/** Aprender a linha, acertar no dia seguinte e acertar outra vez três dias depois. */
export const PASSOS = 3;

/** Ainda há nesta linha jogadas que nunca viste: ou é nova, ou cresceu com o teu nível. */
export const porAprender = (linha: Linha, progresso: Pick<Progresso, 'sabeAte'>): boolean =>
  progresso.sabeAte(linha.id) < linha.jogadas.length;

/** Já a tinhas aprendido, e o teu nível juntou-lhe jogadas. */
export const cresceu = (linha: Linha, progresso: Pick<Progresso, 'sabeAte'>): boolean =>
  progresso.sabeAte(linha.id) > 0 && porAprender(linha, progresso);

/** Como estás numa linha. Se ela cresceu, ainda não a sabes toda. */
export function estadoDaLinha(linha: Linha, progresso: Pick<Progresso, 'estado' | 'sabeAte'>): EstadoDaLinha {
  if (progresso.sabeAte(linha.id) === 0) return 'nova';
  return porAprender(linha, progresso) ? 'a-treinar' : progresso.estado(linha.id);
}

/** Quantos passos já deste para saber a linha, de 0 a `PASSOS`. Só lê o que está guardado: não muda datas. */
export function passosDaLinha(linha: Linha, progresso: OQueSabes): number {
  if (porAprender(linha, progresso)) return 0;
  if (progresso.estado(linha.id) === 'sabida') return PASSOS;
  // Depois de um engano, uma linha que já tinha ido longe fica à espera do último passo.
  return Math.min(PASSOS - 1, (progresso.marcacao(linha.id)?.degrau ?? 0) + 1);
}

/** Como estás num conjunto de linhas. */
export interface Resumo {
  total: number;
  sabidas: number;
  /** Já as começaste, mas ainda não as sabes. */
  aAprender: number;
  /** Os passos dados nas que estás a aprender, todos somados. */
  passos: number;
  /** Já as treinaste, e chegou o dia de voltar a elas. */
  aRever: Linha[];
}

export function resumir(linhas: readonly Linha[], progresso: OQueSabes & Pick<Progresso, 'vence'>): Resumo {
  const aAprender = linhas.filter((l) => estadoDaLinha(l, progresso) === 'a-treinar');
  return {
    total: linhas.length,
    sabidas: linhas.filter((l) => estadoDaLinha(l, progresso) === 'sabida').length,
    aAprender: aAprender.length,
    passos: aAprender.reduce((soma, l) => soma + passosDaLinha(l, progresso), 0),
    aRever: linhas.filter((l) => progresso.vence(l.id)),
  };
}
