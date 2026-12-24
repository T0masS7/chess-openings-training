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

  /** Joga (a tua, a dele, a tua…) e julga só a última, com a melhor jogada e o castigo que se derem. */
  const julgar = (fen: string, cor: 'brancas' | 'pretas', lances: string, antes: Contas, depois: Contas) => {
    const ronda = new RondaSegura(fen, cor);
    for (const uci of lances.split(' ')) expect(ronda.jogo.jogarUci(uci), uci).toBeTruthy();
    return { segura: ronda.julgar(antes, depois), ronda };
  };

  it('deixar passar uma peça de graça não é perder material', () => {
    // 1.e4 e5 2.Cf3 Cc6 3.Bc4 Ba3?? e fazes roque em vez de comeres o bispo.
    const fen = 'r1bqk1nr/pppp1ppp/2n5/4p3/2B1P3/b4N2/PPPP1PPP/RNBQK2R w KQkq - 0 1';
    expect(julgar(fen, 'brancas', 'e1g1', contas(420, 'b1a3'), contas(-20, 'a3c5')).segura).toBe(true);
  });

  it('não retomar a peça que ele acabou de comer é perder material', () => {
    // Ele come em c6 e tu, de pretas, não comes de volta.
    const fen = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1';
    expect(julgar(fen, 'pretas', 'b5c6 h7h6', contas(10, 'd7c6'), contas(420, 'c6d5')).segura).toBe(false);
    expect(julgar(fen, 'pretas', 'b5c6 d7c6', contas(10, 'd7c6'), contas(-10, 'e1g1')).segura).toBe(true);
  });

  it('dar uma peça conta mesmo quando estás muito à frente', () => {
    // As brancas têm uma dama a mais: a probabilidade quase não mexe, mas o cavalo foi-se.
    const fen = 'rnb1kbnr/pppp1ppp/8/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1';
    const { segura, ronda } = julgar(fen, 'brancas', 'f3d4', contas(1000, 'f3e5'), contas(-700, 'e5d4'));
    expect([segura, ronda.falha?.porque]).toEqual([false, 'material']);
  });

  it('o que ganhaste passa a ser teu: perdê-lo depois já conta', () => {
    const ronda = new RondaSegura('4k3/7p/8/8/3n4/2B5/7P/4K3 w - - 0 1', 'brancas');
    ronda.jogo.jogarUci('c3d4');
    expect(ronda.julgar(contas(300, 'c3d4'), contas(-300, 'e8d7'))).toBe(true);
    for (const uci of ['e8e7', 'd4e5', 'e7e6']) ronda.jogo.jogarUci(uci);
    ronda.jogo.jogarUci('e1e2');
    expect(ronda.julgar(contas(300, 'e5d4'), contas(0, 'e6e5'))).toBe(false);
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
