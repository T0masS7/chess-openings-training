import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { diasAte, quandoVolta } from '../src/interface/datas.ts';
import { daquiA } from '../src/progresso/erros.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Aprendizagem } from '../src/treino/aprender.ts';

const ler = (nome: string) =>
  lerAbertura(readFileSync(new URL(`../aberturas/${nome}`, import.meta.url), 'utf8'), nome);
const caro = ler('caro-kann.pgn')[0]!;
const london = ler('london.pgn')[0]!;

/** Joga a linha até ao fim da fase, sempre com a jogada certa. */
function jogarTudo(a: Aprendizagem): void {
  while (a.estado !== 'fase-feita') {
    if (a.estado !== 'vez-do-utilizador') a.avancar();
    else {
      const { uci } = a.proxima!;
      expect(a.tentar(uci.slice(0, 2), uci.slice(2, 4), uci[4])?.certa).toBe(true);
    }
  }
}

describe('aprender uma linha', () => {
  it.each([caro, london])('$abertura: a ver, a app joga os dois lados até ao fim', (linha) => {
    const a = new Aprendizagem(linha);
    expect(a.tentar('e2', 'e4')).toBeNull();
    let jogadas = 0;
    while (a.avancar()) jogadas++;
    expect([jogadas, a.estado]).toEqual([linha.jogadas.length, 'fase-feita']);
  });

  it.each([caro, london])('$abertura: com ajuda e sozinho, só jogas o teu lado', (linha) => {
    const a = new Aprendizagem(linha);
    for (const fase of ['com-ajuda', 'sozinho'] as const) {
      a.comecar(fase);
      expect(a.estado).toBe(linha.cor === 'brancas' ? 'vez-do-utilizador' : 'vez-do-bot');
      jogarTudo(a);
      expect([a.jogo.historico.length, a.enganos]).toEqual([linha.jogadas.length, 0]);
    }
  });

  it('um engano volta logo atrás, conta uma vez por jogada e não te deixa preso', () => {
    const a = new Aprendizagem(caro);
    a.comecar('sozinho');
    a.avancar(); // 1.e4
    expect(a.avancar()).toBeNull(); // A tua jogada não se faz sozinha.
    const antes = a.jogo.fen;
    expect(a.tentar('e7', 'e5')?.certa).toBe(false);
    expect(a.tentar('d7', 'd5')?.certa).toBe(false);
    expect([a.jogo.fen, a.enganos, a.estado]).toEqual([antes, 1, 'vez-do-utilizador']);
    expect(a.tentar('c7', 'c6')?.certa).toBe(true);
    a.avancar();
    a.naoSei();
    expect(a.enganos).toBe(2);
    expect(a.tentar('h7', 'h1')).toBeNull(); // Ilegal: não é engano nem jogada.
    a.comecar('sozinho');
    expect([a.enganos, a.jogo.historico]).toEqual([0, []]);
  });
});

describe('dizer quando volta', () => {
  const agora = new Date(2026, 11, 24, 23, 50).getTime();
  it.each([
    [-2, 'Volta hoje.'],
    [0, 'Volta hoje.'],
    [1, 'Volta amanhã.'],
    [7, 'Volta daqui a 7 dias.'],
  ])('%s dias', (dias, texto) => {
    const volta = daquiA(dias, agora);
    expect(diasAte(volta, agora)).toBe(dias);
    expect(quandoVolta({ degrau: 0, volta }, false, agora)).toBe(texto);
  });

  it('uma linha nova não tem data', () => expect(quandoVolta(null)).toBe(''));
});
