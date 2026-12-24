/** Os níveis de Elo. Tu escolhes o teu; a app sugere subir, mas nunca bloqueia. */
export const NIVEIS = [400, 700, 1000, 1500, 2000] as const;
export type Nivel = (typeof NIVEIS)[number];
export const NIVEL_DE_ORIGEM: Nivel = 400;

/** Quantas jogadas tuas tem uma linha, no máximo, em cada nível. */
export const JOGADAS_TUAS: Readonly<Record<Nivel, number>> = { 400: 4, 700: 6, 1000: 8, 1500: 12, 2000: Infinity };

export const lerNivel = (valor: unknown): Nivel | undefined => NIVEIS.find((n) => n === Number(valor));

/** O nível a seguir, ou undefined se já estás no último. */
export const nivelSeguinte = (nivel: Nivel): Nivel | undefined => NIVEIS[NIVEIS.indexOf(nivel) + 1];
