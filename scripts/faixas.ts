/** O nível da app e os Elos do Lichess que lhe correspondem (docs/NIVEIS.md). O que fica entre faixas não conta. */
export const FAIXAS_DO_LICHESS = [
  ['400', 0, 1000],
  ['700', 1000, 1250],
  ['1000', 1250, 1500],
  ['1500', 1550, 1850],
  ['2000', 2000, 4000],
] as const;
