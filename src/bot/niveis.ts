/** Como erra um bot fraco. */
export interface Descuido {
  /** Probabilidade de, numa jogada, não reparar no que o adversário pode fazer a seguir. */
  distracao: number;
  /** O máximo que uma distração pode custar, em centésimos de peão. */
  perdaMaxima: number;
  /** Quanto se engana, distraído, ao comparar jogadas: com muito, nem repara no que podia comer. */
  confusao: number;
  /** Quanto hesita entre jogadas parecidas quando está atento (0 = joga sempre a melhor). */
  hesitacao: number;
  /** Até onde calcula quando está atento. */
  profundidade: number;
}

/** O próprio Stockfish, a jogar mais fraco. */
export interface Limitado {
  uciElo: number;
  profundidade: number;
}

export type Nivel = Descuido | Limitado;

export const ELO_MINIMO = 250;
export const ELO_MAXIMO = 2000;
export const PASSO = 50;

/** O `UCI_Elo` do Stockfish só começa em 1320. */
const PRIMEIRO_DO_STOCKFISH = 1350;
/** A este nível o Stockfish escolhe a jogada ao fim de 1 a 6 lances: não vale a pena ver mais longe. */
const PROFUNDIDADE_DO_STOCKFISH = 8;

/**
 * Bots fracos com a força medida em partidas contra o Stockfish limitado e uns contra os outros
 * (`npm run ensaiar`). Entre dois deles, os valores mudam aos poucos.
 */
const MEDIDOS: readonly (Descuido & { elo: number })[] = [
  { elo: 250, distracao: 0.97, perdaMaxima: 3000, confusao: 60, hesitacao: 300, profundidade: 1 },
  { elo: 400, distracao: 0.9, perdaMaxima: 3000, confusao: 30, hesitacao: 200, profundidade: 1 },
  { elo: 650, distracao: 0.9, perdaMaxima: 3000, confusao: 6, hesitacao: 160, profundidade: 2 },
  { elo: 750, distracao: 0.85, perdaMaxima: 1000, confusao: 1.6, hesitacao: 120, profundidade: 3 },
  { elo: 950, distracao: 0.6, perdaMaxima: 700, confusao: 1.6, hesitacao: 80, profundidade: 4 },
  { elo: 1350, distracao: 0.42, perdaMaxima: 500, confusao: 1.6, hesitacao: 50, profundidade: 6 },
];

/** O Elo permitido mais próximo. */
export const acertarElo = (elo: number): number =>
  Math.max(ELO_MINIMO, Math.min(ELO_MAXIMO, Math.round(elo / PASSO) * PASSO));

export function nivelDoElo(elo: number): Nivel {
  if (elo >= PRIMEIRO_DO_STOCKFISH) return { uciElo: elo, profundidade: PROFUNDIDADE_DO_STOCKFISH };
  const acima = Math.max(1, MEDIDOS.findIndex((m) => m.elo >= elo));
  const [a, b] = [MEDIDOS[acima - 1]!, MEDIDOS[acima]!];
  const parte = (elo - a.elo) / (b.elo - a.elo);
  const entre = (campo: keyof Descuido) => a[campo] + (b[campo] - a[campo]) * parte;
  return {
    distracao: entre('distracao'),
    perdaMaxima: entre('perdaMaxima'),
    // Passa de 60 para 1,6: tem de descer por partes iguais, e não por diferenças iguais.
    confusao: a.confusao * (b.confusao / a.confusao) ** parte,
    hesitacao: entre('hesitacao'),
    profundidade: Math.round(entre('profundidade')),
  };
}

/** Força medida dos cinco níveis que havia até à versão 3, do 1 ao 5. */
const NIVEIS_ANTIGOS = [750, 950, 1350, 1800, 2000];

export const eloDoNivelAntigo = (nivel: number): number => NIVEIS_ANTIGOS[nivel - 1] ?? NIVEIS_ANTIGOS[0]!;

/** O nível antigo mais parecido, para o ficheiro exportado abrir também na versão 3. */
export function nivelAntigoDoElo(elo: number): number {
  const distancias = NIVEIS_ANTIGOS.map((antigo) => Math.abs(antigo - elo));
  return distancias.indexOf(Math.min(...distancias)) + 1;
}
