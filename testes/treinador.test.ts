import { describe, expect, it } from 'vitest';
import { MATE } from '../src/motor/uci.ts';
import { explicarPerigo } from '../src/praticar/perigos.ts';
import { avisoPara } from '../src/praticar/treinador.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { vigiarCasa } from '../src/regras/perigo.ts';

/** O que o treinador diz de uma jogada das brancas, com as contas do motor antes e depois. */
function avisar(fen: string, uci: string, antes: number, depois: number | null, melhores: [string, string]) {
  const jogo = new Jogo(fen);
  const lance = jogo.jogarUci(uci)!;
  const contas = depois === null ? null : { pontos: depois, melhor: melhores[1] };
  return { jogo, aviso: avisoPara(jogo, lance, { pontos: antes, melhor: melhores[0] }, contas, 'brancas') };
}

describe('o treinador', () => {
  it('avisa se afogares o rei quando estás a ganhar', () => {
    const afogar = '7k/8/8/6K1/8/8/8/5Q2 w - - 0 1';
    const { jogo, aviso } = avisar(afogar, 'f1f7', MATE - 2, null, ['g5g6', '']);
    expect([jogo.fim?.motivo, aviso]).toEqual(['afogado', 'empate']);
    // A perder, empatar é bom.
    expect(avisar(afogar, 'f1f7', -500, null, ['g5g6', '']).aviso).toBeNull();
  });

  it('avisa se passares a levar mate, mesmo que já estejas a perder', () => {
    const fen = '6k1/ppq2ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1';
    expect(avisar(fen, 'b1b4', -680, -(MATE - 1), ['g2g3', 'c7c1']).aviso).toBe('mate');
    // Já o levavas antes: não havia nada a fazer.
    expect(avisar(fen, 'b1b4', -(MATE - 2), -(MATE - 1), ['g2g3', 'c7c1']).aviso).toBeNull();
  });

  it('avisa se deres uma peça, mesmo com a partida quase ganha', () => {
    const fen = '2r3k1/5ppp/8/8/8/8/PPP2PPP/RQ1R2K1 w - - 0 1';
    const { jogo, aviso } = avisar(fen, 'd1d8', 2390, 1500, ['b1f5', 'c8d8']);
    expect(aviso).toBe('peca');
    expect(explicarPerigo(vigiarCasa(jogo.fen, 'd8')!)).toBe('A torre de d8 não tem defesa: a torre de c8 pode comê-la.');
    // Continuas a dar mate: não é uma peça perdida, é um sacrifício.
    expect(avisar(fen, 'd1d8', MATE - 9, MATE - 12, ['b1f5', 'c8d8']).aviso).toBeNull();
  });

  it('cala-se numa troca, na melhor jogada e quando o motor não fez as contas', () => {
    const troca = '3r2k1/3r1ppp/8/8/8/8/PP1Q1PPP/3R2K1 w - - 0 1';
    expect(avisar(troca, 'd2d7', 300, 60, ['d2e1', 'd8d7']).aviso).not.toBe('peca');
    const fen = '2r3k1/5ppp/8/8/8/8/PPP2PPP/RQ1R2K1 w - - 0 1';
    expect(avisar(fen, 'd1d8', 2390, 1500, ['d1d8', 'c8d8']).aviso).toBeNull();
    expect(avisar(fen, 'd1d8', 2390, null, ['b1f5', '']).aviso).toBeNull();
  });

  it('avisa num erro grave que não perde logo uma peça', () => {
    expect(avisar('6k1/5ppp/8/8/8/8/5PPP/1Q4K1 w - - 0 1', 'b1b2', 100, -300, ['b1b8', 'g7g6']).aviso).toBe('grave');
  });
});
