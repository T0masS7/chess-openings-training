import { describe, expect, it } from 'vitest';
import { destino, iguais } from '../src/interface/lista-jogadas.ts';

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

describe('o que mudou na lista', () => {
  const partida = ['e2e4', 'e7e5', 'g1f3'];

  it('com uma jogada nova, as outras ficam como estão', () => {
    expect(iguais(partida, [...partida, 'b8c6'])).toBe(3);
    expect(iguais([], partida)).toBe(0);
    expect(iguais(partida, partida)).toBe(3);
  });

  it('ao voltar atrás ou ao jogar outra coisa, só muda daí para a frente', () => {
    expect(iguais(partida, partida.slice(0, 1))).toBe(1);
    expect(iguais(partida, ['e2e4', 'c7c5', 'g1f3'])).toBe(1);
    expect(iguais(partida, ['d2d4', 'e7e5', 'g1f3'])).toBe(0);
  });
});
