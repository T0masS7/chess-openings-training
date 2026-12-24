import type { Fase } from '../partidas/fases.ts';

/**
 * Como erram os jogadores de uma faixa, contado em partidas do Lichess: para cada situação, quanto perdem por jogada,
 * em pontos de probabilidade de vitória, da melhor para a pior das vezes.
 */
export type Perfil = Readonly<Record<string, readonly number[]>>;

/** Quantos números se guardam de cada situação: de 0% a 100% das vezes, de 2 em 2. */
export const QUANTIS = 51;

const ESTADOS = ['perdida', 'pior', 'igual', 'melhor', 'ganha'] as const;
type Estado = (typeof ESTADOS)[number];

/** Quem está a ganhar por muito quase não perde pontos, e quem está perdido também não. */
export const estadoDaPartida = (probabilidade: number): Estado =>
  ESTADOS[[10, 30, 70, 90].findIndex((ate) => probabilidade < ate)] ?? 'ganha';

export interface Situacao {
  fase: Fase;
  /** A probabilidade de ganhar de quem vai jogar. */
  probabilidade: number;
  /** O outro acabou de errar. Os mais fracos muitas vezes não reparam. */
  depoisDeErro: boolean;
}

/** Quanto vai perder esta jogada, tirado à sorte entre o que perderam os outros na mesma situação. */
export function perdaAoCalhas(perfil: Perfil, { fase, probabilidade, depoisDeErro }: Situacao, sorte: number): number {
  const estado = estadoDaPartida(probabilidade);
  const contas = (depoisDeErro && perfil[`depois-de-erro:${estado}`]) || (perfil[`${fase}:${estado}`] ?? perfil[`meio-jogo:${estado}`] ?? perfil['meio-jogo:igual']);
  if (!contas) return 0;
  const onde = sorte * (contas.length - 1);
  const abaixo = Math.floor(onde);
  const [a, b] = [contas[abaixo]!, contas[Math.min(abaixo + 1, contas.length - 1)]!];
  return a + (b - a) * (onde - abaixo);
}
