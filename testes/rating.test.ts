import { describe, expect, it } from 'vitest';
import type { PartidaGuardada } from '../src/partidas/partida-guardada.ts';
import { cercaDe, mediaDoRating, medir, noLichess, paraChessCom, ratingDaPartida } from '../src/partidas/rating.ts';

/** Uma partida em que quem joga de `cor` perde `perde` centésimos a cada `aCada` jogadas, e o outro devolve logo. */
function partida(cor: PartidaGuardada['cor'], jogadasTuas: number, perde: number, aCada = 4, mais: Partial<PartidaGuardada> = {}): PartidaGuardada {
  const sinal = cor === 'brancas' ? -1 : 1;
  const pontos = [0];
  for (let i = 0; i < jogadasTuas * 2; i++) {
    const tua = (i % 2 === 0) === (cor === 'brancas');
    pontos.push(tua && Math.floor(i / 2) % aCada === 0 ? sinal * perde : tua ? pontos.at(-1)! : 0);
  }
  return {
    ...{ id: `p${perde}-${jogadasTuas}`, quando: 1, cor, resultado: 'perdi', lances: 'e2e4' },
    analise: { pontos, melhores: '-' },
    ...mais,
  };
}

describe('rating de uma partida', () => {
  it('quem erra menos tem um rating mais alto', () => {
    const [muito, meio, pouco] = [500, 200, 40].map((perde) => ratingDaPartida(partida('brancas', 30, perde))!);
    expect(muito).toBeLessThan(meio!);
    expect(meio).toBeLessThan(pouco!);
  });

  it('é igual dos dois lados do tabuleiro', () => {
    expect(ratingDaPartida(partida('brancas', 30, 200))).toBeCloseTo(ratingDaPartida(partida('pretas', 30, 200))!, 6);
  });

  it('só olha para as tuas jogadas', () => {
    // De pretas, na partida das brancas: são elas que erram, por isso o rating de pretas é alto.
    const dela = partida('brancas', 30, 300);
    expect(ratingDaPartida({ ...dela, cor: 'pretas' })!).toBeGreaterThan(ratingDaPartida(dela)!);
  });

  it('não aparece em partidas curtas, com ajuda, por analisar ou com o começo já feito', () => {
    expect(ratingDaPartida(partida('brancas', 14, 200))).toBeNull();
    expect(ratingDaPartida(partida('brancas', 15, 200))).not.toBeNull();
    expect(ratingDaPartida(partida('brancas', 30, 200, 4, { comAjuda: true }))).toBeNull();
    expect(ratingDaPartida(partida('brancas', 30, 200, 4, { desde: 8 }))).toBeNull();
    const { analise: _, ...porAnalisar } = partida('brancas', 30, 200);
    expect(ratingDaPartida(porAnalisar)).toBeNull();
  });

  it('nunca sai da escala, por melhor ou pior que jogues', () => {
    expect(ratingDaPartida(partida('brancas', 40, 0))!).toBeLessThanOrEqual(2400);
    expect(ratingDaPartida(partida('brancas', 40, 900, 1))!).toBeGreaterThanOrEqual(100);
  });

  it('não dá um número se o jogo se decidiu logo', () => {
    expect(medir([0, 2, 4, 6, 8, 10].map((i) => ({ i, antes: 900, depois: 900 })))).toBeNull();
  });
});

describe('a média das últimas partidas', () => {
  it('usa só as 10 mais novas que dão para isto', () => {
    const boas = Array.from({ length: 10 }, () => partida('brancas', 30, 40));
    const fora = [partida('brancas', 8, 900), partida('brancas', 30, 900, 1, { comAjuda: true })];
    const antigas = Array.from({ length: 5 }, () => partida('brancas', 30, 900, 1));
    const media = mediaDoRating([...fora, ...boas, ...antigas])!;
    expect(media.partidas).toBe(10);
    expect(media.valor).toBeCloseTo(ratingDaPartida(boas[0]!)!, 6);
  });

  it('diz quantas foram, se ainda não houver 10', () => {
    expect(mediaDoRating([partida('brancas', 30, 40), partida('pretas', 30, 40)])?.partidas).toBe(2);
    expect(mediaDoRating([partida('brancas', 5, 40)])).toBeNull();
  });
});

describe('do Lichess para o Chess.com', () => {
  it('passa pelos pontos escritos em docs/NIVEIS.md', () => {
    for (const [lichess, chessCom] of [[850, 400], [1125, 700], [1375, 1000], [1700, 1500], [2150, 2000]] as const) {
      expect(paraChessCom(lichess)).toBeCloseTo(chessCom, 6);
    }
  });

  it('sobe sempre, também fora da tabela', () => {
    const valores = Array.from({ length: 21 }, (_, i) => paraChessCom(500 + i * 100));
    expect([...valores].sort((a, b) => a - b)).toEqual(valores);
  });

  it('arredonda às centenas', () => {
    expect([cercaDe(449), cercaDe(451)]).toEqual([400, 500]);
  });

  it('fica entre 500 e 2500 do Lichess, que é onde se mediu', () => {
    expect(noLichess({ comeco: 9, porDecidir: 9 })).toBe(500);
    expect(noLichess({ comeco: 0, porDecidir: 0 })).toBe(2500);
  });
});
