import { describe, expect, it } from 'vitest';
import { completar, cortar } from '../src/explicar/sequencia.ts';
import type { Motor } from '../src/motor/motor.ts';
import { Jogo } from '../src/regras/jogo.ts';

const INICIO = new Jogo().fen;
/** Um motor que responde sempre com estas sequências, por ordem. */
function motorDeEnsaio(...respostas: string[]) {
  const pedidos: string[][] = [];
  const analisar = ({ lances = [] }: { lances?: string[] }) => {
    pedidos.push(lances);
    const variante = (respostas.shift() ?? '').split(' ').filter(Boolean);
    return Promise.resolve([{ uci: variante[0] ?? '', pontos: 0, variante }]);
  };
  return { pedidos, motor: { analisar } as unknown as Motor };
}

describe('a sequência que se mostra', () => {
  it('tem no máximo 6 jogadas e larga as que não existem', () => {
    expect(cortar(INICIO, 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1 g8f6'.split(' '))).toHaveLength(6);
    expect(cortar(INICIO, ['e2e4', 'e7e5', 'e4e5'])).toEqual(['e2e4', 'e7e5']);
  });

  it('não para a meio de uma troca', () => {
    // A sexta jogada come o peão com a dama, e o cavalo comia a dama a seguir.
    const lances = 'e2e4 d7d5 e4d5 d8d5 b1c3 d5a2 a1a2'.split(' ');
    expect(cortar(INICIO, lances)).toHaveLength(5);
  });

  it('um mate mostra-se até ao fim', () => {
    const pastor = 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7'.split(' ');
    expect(cortar(INICIO, pastor)).toEqual(pastor);
  });

  it('pede ao motor só o que falta', async () => {
    const { pedidos, motor } = motorDeEnsaio('e7e5 g1f3', 'b8c6');
    expect(await completar(motor, INICIO, ['e2e4'])).toEqual(['e2e4', 'e7e5', 'g1f3', 'b8c6']);
    expect(pedidos).toEqual([['e2e4'], ['e2e4', 'e7e5', 'g1f3']]);
    const cheia = motorDeEnsaio();
    await completar(cheia.motor, INICIO, 'e2e4 e7e5 g1f3 b8c6'.split(' '));
    expect(cheia.pedidos).toEqual([]);
  });

  it('se o motor não disser mais nada, fica com o que há', async () => {
    expect(await completar(motorDeEnsaio('').motor, INICIO, ['e2e4'])).toEqual(['e2e4']);
  });
});
