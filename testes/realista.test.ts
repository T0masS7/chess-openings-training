import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { escolherDoLivro, lerLivro, noLivro, type PosicaoDoLivro } from '../src/bot/livro.ts';
import { estadoDaPartida, perdaAoCalhas, QUANTIS } from '../src/bot/perfil.ts';
import { carregarFeitio, escolherComPerda, Realista } from '../src/bot/realista.ts';
import type { Motor } from '../src/motor/motor.ts';
import { NIVEIS } from '../src/niveis/niveis.ts';
import { Jogo } from '../src/regras/jogo.ts';

const sorte = (...valores: number[]) => () => valores.shift() ?? 0;

describe('o livro de aberturas', () => {
  const livro = lerLivro('(e4 60(e5 70(Nf3 90),c5 30),d4 40(d5 100(e4 5(dxe4 90)),Nf6 9))');

  it('lê as jogadas de cada posição, com o que vem a seguir', () => {
    expect(livro.jogadas.map(({ san, vezes }) => [san, vezes])).toEqual([['e4', 60], ['d4', 40]]);
    expect(noLivro(livro, ['e4', 'e5'])!.jogadas[0]!.san).toBe('Nf3');
    expect(noLivro(livro, ['e4', 'c5'])).toBeNull();
    expect(noLivro(livro, ['c4'])).toBeNull();
  });

  it('chega à mesma posição por outra ordem', () => {
    const outra = lerLivro('(d4 50(d5 60(c4 80)),c4 50(d5 60(d4 80=2)))');
    expect(outra.jogadas[1]!.depois!.jogadas[0]!.depois!.jogadas[0]!.depois).toBe(noLivro(outra, ['d4', 'd5']));
  });

  it('escolhe cada jogada tantas vezes como a jogam', () => {
    expect(escolherDoLivro(livro, sorte(0.59))).toBe('e4');
    expect(escolherDoLivro(livro, sorte(0.61))).toBe('d4');
  });

  it.each(NIVEIS)('o dos %i só tem jogadas possíveis, até à 10.ª', (nivel) => {
    const { livro: texto } = JSON.parse(readFileSync(new URL(`../src/bot/livro/faixa-${nivel}.json`, import.meta.url), 'utf8'));
    const vistas = new Set<PosicaoDoLivro>();
    let jogadas = 0;
    let fundo = 0;
    const jogo = new Jogo();
    (function ver(posicao: PosicaoDoLivro, n: number): void {
      if (vistas.has(posicao)) return;
      vistas.add(posicao);
      fundo = Math.max(fundo, n + 1);
      for (const { san, vezes, depois } of posicao.jogadas) {
        jogadas++;
        expect(vezes).toBeGreaterThan(0);
        expect(jogo.jogarSan(san), `${jogo.fen} ${san}`).toBeTruthy();
        if (depois) ver(depois, n + 1);
        jogo.desfazer();
      }
    })(lerLivro(texto), 0);
    expect(jogadas).toBeGreaterThan(500);
    expect(fundo).toBeLessThanOrEqual(20);
  });
});

describe('como erram os jogadores de cada nível', () => {
  it('sabe quem está a ganhar', () => {
    expect([5, 20, 50, 80, 95].map(estadoDaPartida)).toEqual(['perdida', 'pior', 'igual', 'melhor', 'ganha']);
  });

  it('tira a perda à sorte, da melhor para a pior das vezes', () => {
    const perfil = { 'meio-jogo:igual': [0, 0, 10, 40] };
    const situacao = { fase: 'meio-jogo', probabilidade: 50, depoisDeErro: false } as const;
    expect([0, 0.5, 2 / 3, 1].map((s) => perdaAoCalhas(perfil, situacao, s))).toEqual([0, 5, 10, 40].map((n) => expect.closeTo(n, 6)));
    // Sem contas para o final, serve o que há de mais parecido.
    expect(perdaAoCalhas(perfil, { ...situacao, fase: 'final' }, 1)).toBe(40);
  });

  it('depois de um erro teu, conta o que eles fazem nesse caso', () => {
    const perfil = { 'meio-jogo:igual': [0, 0], 'depois-de-erro:igual': [30, 30] };
    expect(perdaAoCalhas(perfil, { fase: 'meio-jogo', probabilidade: 50, depoisDeErro: true }, 0.5)).toBe(30);
  });

  it('os mais fracos perdem mais do que os mais fortes, no meio-jogo e nas aberturas', async () => {
    const media = (contas: readonly number[]) => contas.reduce((a, b) => a + b, 0) / contas.length;
    const perfis = await Promise.all(NIVEIS.map(async (n) => (await carregarFeitio(n)).perfil));
    for (const situacao of ['abertura:igual', 'meio-jogo:igual']) {
      const medias = perfis.map((p) => media(p[situacao]!));
      expect(perfis.every((p) => p[situacao]!.length === QUANTIS)).toBe(true);
      expect(medias[0]).toBeGreaterThan(medias[2]!);
      expect(medias[2]).toBeGreaterThan(medias[4]!);
    }
  });
});

describe('o adversário realista', () => {
  const jogo = new Jogo('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1');
  const contas = [
    { uci: 'e4d5', pontos: 500, variante: [], mate: null },
    { uci: 'e1f1', pontos: -700, variante: [], mate: null },
    { uci: 'e4e5', pontos: -900, variante: [], mate: null },
  ] as unknown as Parameters<typeof escolherComPerda>[1];

  it('joga bem quando não calhou errar, e mal quando calhou', () => {
    expect(escolherComPerda(jogo.possiveis, contas, 0, sorte(0.5))).toBe('e4d5');
    expect(['e1f1', 'e4e5']).toContain(escolherComPerda(jogo.possiveis, contas, 80, sorte(0.1)));
  });

  it('abre pelo livro, sem gastar o motor, e depois pede contas', async () => {
    let pedidos = 0;
    const motor = {
      analisar: async ({ fen }: { fen: string }) => {
        pedidos++;
        return [{ uci: new Jogo(fen).possiveis[0]!.uci, pontos: 0, variante: [] }];
      },
    } as unknown as Motor;
    const feitio = { livro: lerLivro('(e4 60,d4 40)'), perfil: { 'abertura:igual': [0, 0] } };
    const bot = new Realista(motor, feitio, sorte(0.9, 0, 0, 0));
    expect(await bot.pensar(new Jogo())).toBe('d2d4');
    expect(pedidos).toBe(0);
    const depois = new Jogo();
    depois.jogarUci('d2d4');
    expect(depois.possiveis.map((l) => l.uci)).toContain(await bot.pensar(depois));
    expect(pedidos).toBeGreaterThan(0);
  });

  it('numa partida que começa a meio não abre pelo livro, mesmo que a jogada seja possível', async () => {
    let pedidos = 0;
    const motor = {
      analisar: async () => (pedidos++, [{ uci: 'c4b6', pontos: 0, variante: [] }]),
    } as unknown as Motor;
    const bot = new Realista(motor, { livro: lerLivro('(e4 100)'), perfil: {} }, sorte(0, 0, 0, 0));
    expect(await bot.pensar(new Jogo('4k3/8/8/8/2N5/8/4P3/4K3 w - - 0 1'))).toBe('c4b6');
    expect(pedidos).toBeGreaterThan(0);
  });
});
