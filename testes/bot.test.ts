import { describe, expect, it } from 'vitest';
import { Bot, escolherLance } from '../src/bot/bot.ts';
import {
  acertarElo,
  eloDoNivelAntigo,
  ELO_MAXIMO,
  ELO_MINIMO,
  nivelAntigoDoElo,
  nivelDoElo,
  PASSO,
  type Descuido,
} from '../src/bot/niveis.ts';
import type { Motor, Pedido } from '../src/motor/motor.ts';
import type { Avaliacao } from '../src/motor/uci.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { Partida } from '../src/treino/partida.ts';

const elos = Array.from({ length: (ELO_MAXIMO - ELO_MINIMO) / PASSO + 1 }, (_, i) => ELO_MINIMO + i * PASSO);
const descuidos = elos.map(nivelDoElo).filter((n): n is Descuido => !('uciElo' in n));
const facil = nivelDoElo(750) as Descuido;
const dificil = nivelDoElo(1300) as Descuido;
const distraido = () => 0;
const atento = () => 0.9;

/** Avaliações inventadas: todas iguais, menos as indicadas. */
const avaliar = (jogo: Jogo, especiais: Record<string, number>): Avaliacao[] =>
  jogo.possiveis.map(({ uci }) => ({ uci, pontos: especiais[uci] ?? -300, variante: [uci] }));

describe('bot fraco', () => {
  // A dama branca pode comer um peão defendido (d5) ou fugir do ataque.
  const ganancia = new Jogo('4k3/8/4p3/3p4/8/8/3Q4/4K3 w - - 0 1');

  it('distraído, come uma peça defendida sem ver a resposta', () => {
    const notas = avaliar(ganancia, { d2d5: -900, d2d4: 0 });
    expect(escolherLance(ganancia.possiveis, notas, facil, distraido)).toBe('d2d5');
  });

  it('distraído, não repara que tem uma peça atacada', () => {
    // O peão de e4 ataca o cavalo de f3; em vez de o salvar, o bot faz roque.
    const jogo = new Jogo('4k3/8/8/8/4p3/5N2/PPPP1PPP/4K2R w K - 0 1');
    const notas = avaliar(jogo, { f3d4: 50, f3g5: 50, e1g1: -250 });
    expect(escolherLance(jogo.possiveis, notas, facil, distraido)).toBe('e1g1');
  });

  it('atento, joga a melhor', () => {
    const notas = avaliar(ganancia, { d2d5: -900, d2d4: 0 });
    expect(escolherLance(ganancia.possiveis, notas, dificil, atento)).toBe('d2d4');
  });

  it('nunca erra mais do que o nível permite', () => {
    const notas = avaliar(ganancia, { d2d5: -900, d2d4: 0 });
    const comLimite = descuidos.filter((n) => n.perdaMaxima < 900);
    expect(comLimite.length).toBeGreaterThan(5);
    for (const nivel of comLimite) {
      expect(escolherLance(ganancia.possiveis, notas, nivel, distraido)).not.toBe('d2d5');
    }
  });
});

describe('força do bot por Elo', () => {
  it('vai de 250 a 2000, em passos de 50', () => {
    expect([elos.length, elos[0], elos.at(-1)]).toEqual([36, 250, 2000]);
    expect([0, 249, 274, 275, 1999, 9999].map(acertarElo)).toEqual([250, 250, 250, 300, 2000, 2000]);
  });

  it('abaixo do mínimo do Stockfish usa o bot fraco; a partir daí, o UCI_Elo', () => {
    for (const elo of elos) {
      const nivel = nivelDoElo(elo);
      if (elo < 1320) expect(nivel).not.toHaveProperty('uciElo');
      else expect(nivel).toMatchObject({ uciElo: elo });
    }
  });

  it('os valores do bot fraco nunca andam para trás quando o Elo sobe', () => {
    for (let i = 1; i < descuidos.length; i++) {
      const [antes, depois] = [descuidos[i - 1]!, descuidos[i]!];
      for (const campo of ['distracao', 'perdaMaxima', 'confusao', 'hesitacao'] as const) {
        expect(depois[campo], `${campo} em ${elos[i]}`).toBeLessThanOrEqual(antes[campo] + 1e-9);
      }
      expect(depois.profundidade).toBeGreaterThanOrEqual(antes.profundidade);
      // Nem anda sem mudar nada: cada passo é um bot diferente.
      expect(depois).not.toEqual(antes);
    }
  });

  it('com UCI_Elo, sorteia à volta do pedido e nunca pede menos de 1320', async () => {
    const pedidos: Pedido[] = [];
    const motor = { jogar: async (pedido: Pedido) => (pedidos.push(pedido), 'e2e4') } as unknown as Motor;
    for (const elo of [1350, 2000]) {
      for (const sorte of [0, 0.5, 0.999]) await new Bot(motor, () => sorte).pensar(new Jogo(), nivelDoElo(elo));
    }
    expect(pedidos.map((p) => p.elo)).toEqual([1320, 1350, 1450, 1900, 2000, 2100]);
  });

  it('converte os níveis antigos para o Elo mais próximo, e volta', () => {
    expect([1, 2, 3, 4, 5].map(eloDoNivelAntigo)).toEqual([750, 950, 1350, 1800, 2000]);
    for (const nivel of [1, 2, 3, 4, 5]) expect(nivelAntigoDoElo(eloDoNivelAntigo(nivel))).toBe(nivel);
    expect([250, 1100, 1200].map(nivelAntigoDoElo)).toEqual([1, 2, 3]);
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
