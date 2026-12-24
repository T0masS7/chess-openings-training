/** Os jogos de um minuto que têm recorde. */
export const JOGOS_RAPIDOS = ['perigo', 'coordenadas-brancas', 'coordenadas-pretas', 'sequencia'] as const;
export type JogoRapido = (typeof JOGOS_RAPIDOS)[number];
export type Recordes = Map<string, number>;

/** É um extra: o que estiver estragado fica de fora. */
export function lerRecordes(bruto: unknown): Recordes {
  if (typeof bruto !== 'object' || bruto === null) return new Map();
  const todos = bruto as Record<string, unknown>;
  return new Map(
    JOGOS_RAPIDOS.flatMap((jogo): [string, number][] => {
      const pontos = todos[jogo];
      return Number.isInteger(pontos) && (pontos as number) > 0 && (pontos as number) < 1e5 ? [[jogo, pontos as number]] : [];
    }),
  );
}

/** De cada jogo, fica o melhor dos dois. */
export const juntarRecordes = (a: Recordes, b: Recordes): Recordes =>
  new Map(
    JOGOS_RAPIDOS.flatMap((jogo): [string, number][] => {
      const melhor = Math.max(a.get(jogo) ?? 0, b.get(jogo) ?? 0);
      return melhor > 0 ? [[jogo, melhor]] : [];
    }),
  );
