import { describe, expect, it } from 'vitest';
import { escolherLance } from '../src/bot/bot-fraco.ts';
import { NIVEIS } from '../src/bot/niveis.ts';
import type { Avaliacao } from '../src/motor/uci.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { Partida } from '../src/treino/partida.ts';

const [muitoFacil, , , , muitoDificil] = NIVEIS;
const distraido = () => 0;
const atento = () => 0.99;

/** Avaliações inventadas: todas iguais, menos as indicadas. */
const avaliar = (jogo: Jogo, especiais: Record<string, number>): Avaliacao[] =>
  jogo.possiveis.map(({ uci }) => ({ uci, pontos: especiais[uci] ?? -300, variante: [uci] }));

describe('bot fraco', () => {
  // A dama branca pode comer um peão defendido (d5) ou fugir do ataque.
  const ganancia = new Jogo('4k3/8/4p3/3p4/8/8/3Q4/4K3 w - - 0 1');

  it('distraído, come uma peça defendida sem ver a resposta', () => {
    const notas = avaliar(ganancia, { d2d5: -900, d2d4: 0 });
    expect(escolherLance(ganancia.possiveis, notas, muitoFacil!, distraido)).toBe('d2d5');
  });

  it('distraído, não repara que tem uma peça atacada', () => {
    // O peão de e4 ataca o cavalo de f3; em vez de o salvar, o bot faz roque.
    const jogo = new Jogo('4k3/8/8/8/4p3/5N2/PPPP1PPP/4K2R w K - 0 1');
    const notas = avaliar(jogo, { f3d4: 50, f3g5: 50, e1g1: -250 });
    expect(escolherLance(jogo.possiveis, notas, muitoFacil!, distraido)).toBe('e1g1');
  });

  it('atento, joga a melhor', () => {
    const notas = avaliar(ganancia, { d2d5: -900, d2d4: 0 });
    expect(escolherLance(ganancia.possiveis, notas, muitoDificil!, atento)).toBe('d2d4');
  });

  it('nunca erra mais do que o nível permite', () => {
    const notas = avaliar(ganancia, { d2d5: -900, d2d4: 0 });
    for (const nivel of NIVEIS.filter((n) => n.perdaMaxima < 900)) {
      expect(escolherLance(ganancia.possiveis, notas, nivel, distraido)).not.toBe('d2d5');
    }
  });
});

describe('Partida', () => {
  it('continua a partir da posição da linha e reconhece o mate', () => {
    const jogo = new Jogo();
    for (const san of ['f3', 'e5']) jogo.jogarSan(san);
    const partida = new Partida(jogo, 'brancas');
    expect(partida.jogarBot('d8h4')).toBeNull();
    expect(partida.jogar('g2', 'g4')?.san).toBe('g4');
    expect(partida.estado).toBe('vez-do-bot');
    expect(partida.jogarBot('d8h4')?.san).toBe('Qh4#');
    expect(partida.estado).toBe('acabou');
    expect(partida.fim).toEqual({ motivo: 'mate', vencedor: 'pretas' });
  });

  it('reconhece os empates', () => {
    expect(new Jogo('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').fim).toEqual({ motivo: 'afogado' });
    expect(new Jogo('7k/8/6K1/8/8/8/8/8 b - - 0 1').fim).toEqual({ motivo: 'material' });
    const jogo = new Jogo();
    for (const san of 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'.split(' ')) jogo.jogarSan(san);
    expect(jogo.fim).toEqual({ motivo: 'repeticao' });
  });

  it('pede a peça na promoção e promove à escolhida', () => {
    const jogo = new Jogo('7k/P7/8/8/8/8/8/K7 w - - 0 1');
    expect(jogo.promove('a7', 'a8')).toBe(true);
    expect(jogo.promove('a1', 'a2')).toBe(false);
    expect(new Partida(jogo, 'brancas').jogar('a7', 'a8', 'n')?.san).toBe('a8=N');
  });
});
