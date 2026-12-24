import { describe, expect, it } from 'vitest';
import { comecosSeguros, JOGADAS_SEGURAS, RondaSegura, type Contas } from '../src/praticar/seguras.ts';
import { materialAMais, materialDepois } from '../src/regras/material.ts';
import type { Linha } from '../src/repertorio/tipos.ts';

describe('o material', () => {
  it('conta os pontos de cada lado', () => {
    const fen = '4k3/8/8/3q4/4P3/8/8/R3K3 w - - 0 1';
    expect([materialAMais(fen, 'brancas'), materialAMais(fen, 'pretas')]).toEqual([-3, 3]);
  });

  it('acaba a troca que ficou a meio', () => {
    // A torre come o cavalo, mas o peão come-a de volta.
    const fen = '4k3/8/3p4/4n3/8/8/8/4RK2 w - - 0 1';
    expect(materialDepois(fen, [], 'brancas')).toBe(1);
    expect(materialDepois(fen, ['e1e5'], 'brancas')).toBe(-1);
    expect(materialDepois(fen, ['e1e5', 'd6e5'], 'brancas')).toBe(-1);
  });
});

describe('10 jogadas seguras', () => {
  const FEN = '4k3/8/8/3q4/4P3/2N5/8/4K3 w - - 0 1';
  const contas = (pontos: number, ...variante: string[]): Contas => ({ pontos, variante });

  it('dar uma peça acaba a ronda, e diz como se castigava e o que era melhor', () => {
    const ronda = new RondaSegura(FEN, 'brancas');
    expect(ronda.estado).toBe('vez-do-utilizador');
    ronda.jogo.jogarUci('e1f1');
    expect(ronda.julgar(contas(600, 'c3d5'), contas(500, 'd5c4', 'f1f2', 'c4c3'))).toBe(false);
    expect(ronda.falha).toMatchObject({ porque: 'material', melhor: ['c3d5'], castigo: ['d5c4', 'f1f2', 'c4c3'] });
    expect(ronda.estado).toBe('falhaste');
    ronda.voltarAtras();
    expect([ronda.estado, ronda.comAjuda, ronda.jogo.fen]).toEqual(['vez-do-utilizador', true, FEN]);
  });

  it('uma jogada boa conta, mesmo que dê material de propósito', () => {
    const ronda = new RondaSegura(FEN, 'brancas');
    ronda.jogo.jogarUci('c3d5');
    expect(ronda.julgar(contas(600, 'c3d5'), contas(-600, 'e8d7'))).toBe(true);
    expect([ronda.seguras, ronda.estado]).toEqual([1, 'vez-do-bot']);
  });

  it('deixar um mate também conta como falhar', () => {
    const ronda = new RondaSegura('rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', 'brancas');
    ronda.jogo.jogarUci('g2g4');
    ronda.julgar(contas(-60, 'e2e4'), contas(9999, 'd8h4'));
    expect(ronda.falha?.porque).toBe('mate');
  });

  it(`acaba ao fim de ${JOGADAS_SEGURAS}`, () => {
    const ronda = new RondaSegura('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'brancas');
    ronda.seguras = JOGADAS_SEGURAS;
    expect(ronda.estado).toBe('conseguiste');
  });

  it('começa nas linhas que já treinaste, e nunca numa que acabe em mate', () => {
    const linha = (id: string, ultima: string) => ({ id, jogadas: [{ san: ultima }] }) as unknown as Linha;
    const linhas = [linha('a', 'Nf3'), linha('b', 'Qh5#'), linha('c', 'Bb5')];
    const sabe = (...ids: string[]) => ({ sabeAte: (id: string) => (ids.includes(id) ? 4 : 0) });
    expect(comecosSeguros(linhas, sabe('b', 'c')).map((l) => l.id)).toEqual(['c']);
    expect(comecosSeguros(linhas, sabe()).map((l) => l.id)).toEqual(['a', 'c']);
  });
});
