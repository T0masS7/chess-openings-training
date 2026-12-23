import { describe, expect, it } from 'vitest';
import { destino } from '../src/interface/lista-jogadas.ts';

describe('andar nas jogadas', () => {
  it('anda uma de cada vez, ou salta para as pontas', () => {
    expect([
      destino('anterior', 3, 5),
      destino('seguinte', 3, 5),
      destino('inicio', 3, 5),
      destino('fim', 3, 5),
    ]).toEqual([2, 4, 0, 5]);
  });

  it('nunca sai da partida', () => {
    expect(destino('anterior', 0, 5)).toBe(0);
    expect(destino('seguinte', 5, 5)).toBe(5);
    expect(destino('fim', 0, 0)).toBe(0);
  });
});
