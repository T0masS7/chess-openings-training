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

/**
 * O Elo só se mostra se a conta, só pelas jogadas, falhar menos do que a de antes da 7.5 entre 400 e 1000. Não falha: ver a
 * tabela em docs/NIVEIS.md. Com `false`, o Elo e o "dentro do teu nível" não aparecem em lado nenhum. A precisão fica.
 */
export const MOSTRAR_ELO: boolean = false;
