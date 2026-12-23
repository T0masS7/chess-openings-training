/** Força do bot depois de a linha acabar. */
export interface Nivel {
  numero: number;
  nome: string;
  /** Probabilidade de, numa jogada, não reparar no que o adversário pode fazer a seguir. */
  distracao: number;
  /** O máximo que uma distração pode custar, em centésimos de peão. */
  perdaMaxima: number;
  /** Quanto hesita entre jogadas parecidas quando está atento (0 = joga sempre a melhor). */
  hesitacao: number;
  /** Até onde calcula quando está atento. */
  profundidade: number;
}

export const NIVEIS: readonly Nivel[] = [
  { numero: 1, nome: 'Muito fácil', distracao: 0.85, perdaMaxima: 1000, hesitacao: 120, profundidade: 3 },
  { numero: 2, nome: 'Fácil', distracao: 0.6, perdaMaxima: 700, hesitacao: 80, profundidade: 4 },
  { numero: 3, nome: 'Médio', distracao: 0.42, perdaMaxima: 500, hesitacao: 50, profundidade: 6 },
  { numero: 4, nome: 'Difícil', distracao: 0.17, perdaMaxima: 330, hesitacao: 30, profundidade: 7 },
  { numero: 5, nome: 'Muito difícil', distracao: 0.05, perdaMaxima: 200, hesitacao: 15, profundidade: 8 },
];

export const nivelNumero = (numero: number): Nivel =>
  NIVEIS.find((n) => n.numero === numero) ?? NIVEIS[0]!;
