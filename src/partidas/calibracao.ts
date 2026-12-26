/**
 * Os números da conta do Elo e da precisão, achados por `npm run ajustar-rating` nas medidas de
 * `scripts/dados/medidas-lichess.txt`. Explicado em docs/NIVEIS.md.
 *
 * A perda de uma partida é a média de ln(1 + pontos de probabilidade de vitória perdidos), nas jogadas que contam.
 */
export const CALIBRACAO = {
  /** A perda típica de cada nível: `base + porNivel * nível`, na escala do Chess.com. */
  base: 1.57,
  porNivel: -0.000355,
  /** Quanto varia (ao quadrado) de pessoa para pessoa do mesmo nível, de partida para partida, e de jogada para jogada. */
  entrePessoas: 0.0133,
  entrePartidas: 0.0244,
  entreJogadas: 1.18,
};

/** A precisão mais normal em cada nível, com a partida por decidir. */
export const PRECISAO_NORMAL: readonly (readonly [nivel: number, precisao: number])[] = [
  [400, 62],
  [700, 66],
  [1000, 71],
  [1500, 77],
  [2000, 84],
];

/** Se a conta não falhasse menos do que a antiga entre 400 e 1000, o Elo não se mostrava em lado nenhum. */
export const MOSTRAR_ELO: boolean = true;
