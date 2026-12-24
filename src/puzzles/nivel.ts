/** O teu nível nos puzzles. Não é o teu Elo nas partidas: mede-se com o rating dos puzzles do Lichess. */
export const NIVEL_INICIAL = 450;
const NIVEL_MINIMO = 300;
const NIVEL_MAXIMO = 2400;

/** Quanto pode mudar de cada vez. No princípio muda depressa, para chegar logo ao sítio certo. */
const PASSO_NO_INICIO = 40;
const PASSO_NORMAL = 16;
const PUZZLES_DO_INICIO = 20;

export const acertarNivel = (nivel: number): number =>
  Math.round(Math.min(NIVEL_MAXIMO, Math.max(NIVEL_MINIMO, nivel)));

/** Com o tema à vista já sabes o que procurar: o resultado diz menos sobre o teu nível. */
const PARTE_COM_TEMA = 0.5;

/** As contas do Elo: acertar num difícil sobe mais, falhar num fácil desce mais. */
export function novoNivel(nivel: number, rating: number, acertou: boolean, feitos: number, comTema = false): number {
  const esperado = 1 / (1 + 10 ** ((rating - nivel) / 400));
  const passo = (feitos < PUZZLES_DO_INICIO ? PASSO_NO_INICIO : PASSO_NORMAL) * (comTema ? PARTE_COM_TEMA : 1);
  return acertarNivel(nivel + passo * ((acertou ? 1 : 0) - esperado));
}
