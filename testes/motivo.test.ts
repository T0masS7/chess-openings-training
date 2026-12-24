import { describe, expect, it } from 'vitest';
import { motivoDe } from '../src/explicar/motivo.ts';
import { Jogo } from '../src/regras/jogo.ts';

const depoisDe = (fen: string, uci: string): string => {
  const jogo = new Jogo(fen);
  jogo.jogarUci(uci);
  return jogo.fen;
};

describe('o motivo de uma sequência', () => {
  it('Dd4-d3 é castigada por um ataque à descoberta: Cg3', () => {
    const fen = depoisDe('rn2kbnr/pp2pppp/8/5b2/3q4/2N2P2/PP1PN1PP/R1BQKB1R b KQkq - 0 1', 'd4d3');
    const motivo = motivoDe(fen, ['e2g3', 'd3c2', 'g3f5', 'c2f5']);
    expect(motivo?.tipo).toBe('descoberta');
    expect(motivo?.frase).toBe('Cg3 é um ataque à descoberta: ao sair, o bispo de f1 passa a atacar a dama de d3.');
    // A dama escapa: a frase não pode dizer que se perde.
    expect(motivo?.frase).not.toMatch(/perde/);
  });

  it('mate, mesmo com outras coisas a acontecer', () => {
    const motivo = motivoDe('r2qkbnr/pp1npppp/2p5/5b2/3PN3/8/PPP1QPPP/R1B1KBNR w KQkq - 0 1', ['e4d6']);
    expect(motivo).toEqual({ tipo: 'mate', frase: 'Cd6 é xeque-mate.' });
  });

  it('uma peça sem defesa', () => {
    const motivo = motivoDe('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', ['d1d5']);
    expect(motivo).toEqual({ tipo: 'peca-solta', frase: 'O cavalo de d5 não tem defesa: a torre de d1 pode comê-lo.' });
  });

  it('retomar uma peça não é ganhar uma peça', () => {
    expect(motivoDe('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', ['d1d5'], { trocada: 'n' })).toBeNull();
  });

  it('um garfo de cavalo', () => {
    const motivo = motivoDe('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', ['b5c7', 'e8d7', 'c7a8']);
    expect(motivo).toEqual({ tipo: 'garfo', frase: 'Cc7+ é um garfo: ataca o rei de e8 e a torre de a8 ao mesmo tempo.' });
  });

  it('uma cravada que ganha a peça presa', () => {
    const motivo = motivoDe('4k3/8/2n5/8/3P4/8/8/4KB2 w - - 0 1', ['f1b5', 'e8d7', 'd4d5', 'd7d6', 'd5c6']);
    expect(motivo?.tipo).toBe('cravada');
    expect(motivo?.frase).toBe('Bb5 crava o cavalo de c6: se ele sair, o rei fica em xeque.');
  });

  it('material: diz de quem é, sem fazer contas que podem mudar', () => {
    const [fen, lances] = ['4k3/8/8/3n4/8/8/8/R3K3 w - - 0 1', ['a1d1', 'e8e7', 'd1d5']] as const;
    expect(motivoDe(fen, lances)?.frase).toBe('Depois das trocas, perdes material.');
    expect(motivoDe(fen, lances, { tua: true })?.frase).toBe('Depois das trocas, ganhas material.');
  });

  it('sem motivo claro, não inventa', () => {
    expect(motivoDe(new Jogo().fen, ['e2e4', 'e7e5', 'g1f3', 'b8c6'])).toBeNull();
    expect(motivoDe(new Jogo().fen, ['e2e5'])).toBeNull();
  });
});
