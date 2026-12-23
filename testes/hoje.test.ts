import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ErroGuardado } from '../src/progresso/erros.ts';
import { Progresso, type EstadoDaLinha } from '../src/progresso/progresso.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import type { Linha } from '../src/repertorio/tipos.ts';
import { descreverHoje, diaDeHoje, minutosDeHoje, SessaoDeHoje, treinoDeHoje, type PassoDeHoje } from '../src/treino/hoje.ts';

const aberturas = ['caro-kann.pgn', 'london.pgn', 'slav.pgn'].flatMap((f) =>
  organizar(lerAbertura(readFileSync(new URL(`../aberturas/${f}`, import.meta.url), 'utf8'), f)),
);
const [caro, london, slav] = aberturas.map((a) => a.linhas) as [Linha[], Linha[], Linha[]];

/** Um progresso novo, com as linhas já no estado pedido. */
function comEstados(estados: [EstadoDaLinha, readonly Linha[]][], quantosErros = 0): Progresso {
  const p = new Progresso({ ler: () => null, gravar: () => {} });
  const passar = (l: Linha, erros: number) => p.registar(l.id, { erros, comAjuda: false, completa: true });
  for (const [estado, linhas] of estados) {
    for (const l of linhas) {
      passar(l, estado === 'a-treinar' ? 1 : 0);
      if (estado === 'sabida') passar(l, 0);
    }
  }
  for (let i = 0; i < quantosErros; i++) {
    p.guardarErro({ fen: `4k3/8/8/8/8/8/8/4K3 w - - 0 1`.replace('4K3', ['4K3', '3K4', '2K5', '1K6', 'K7', '5K2'][i]!), jogada: 'e1e2' }, i);
  }
  return p;
}
const tipos = (passos: readonly PassoDeHoje[]) => passos.map((p) => p.tipo);
const linhasDe = (passos: readonly PassoDeHoje[], tipo: PassoDeHoje['tipo']) =>
  passos.flatMap((p) => (p.tipo === tipo && 'linha' in p ? [p.linha] : []));

describe('treino de hoje', () => {
  it('com muito para rever: quatro linhas, uma nova, três erros e quatro puzzles, sem repetir nada', () => {
    const passos = treinoDeHoje(aberturas, comEstados([['a-treinar', caro.slice(0, 12)]], 6));
    expect(tipos(passos)).toEqual([
      ...['rever', 'rever', 'nova', 'rever', 'rever'],
      ...['erro', 'erro', 'erro'],
      ...['puzzle', 'puzzle', 'puzzle', 'puzzle'],
    ]);
    expect(new Set(linhasDe(passos, 'rever')).size).toBe(4);
    expect(descreverHoje(passos)).toBe('4 para rever, 1 linha nova, 3 erros teus e 4 puzzles');
    expect(minutosDeHoje(passos)).toBe(10);
  });

  it('no primeiro dia há duas linhas novas, e repetem-se no fim', () => {
    const passos = treinoDeHoje(aberturas, comEstados([]));
    expect(tipos(passos)).toEqual(['nova', 'nova', ...Array(4).fill('puzzle'), 'outra-vez', 'outra-vez']);
    expect(linhasDe(passos, 'outra-vez')).toEqual(linhasDe(passos, 'nova'));
    expect(descreverHoje(passos)).toBe('2 linhas novas e 4 puzzles');
    expect(minutosDeHoje(passos)).toBe(8);
  });

  it('as novas vêm de aberturas diferentes, a começar na que viste menos', () => {
    const progresso = comEstados([['sabida', [...caro, ...london.slice(0, 20)]]]);
    const novas = linhasDe(treinoDeHoje(aberturas, progresso, () => 0), 'nova');
    // Quatro sabidas para relembrar enchem a parte de rever: só entra uma nova.
    expect(novas.map((l) => l.abertura)).toEqual(['Slav Defense']);
    const quase = comEstados([['a-treinar', caro.slice(0, 3)]]);
    expect(linhasDe(treinoDeHoje(aberturas, quase), 'nova').map((l) => l.abertura)).toEqual([
      'Sistema London',
      'Slav Defense',
    ]);
  });

  it('das novas, primeiro as principais e as raras só no fim', () => {
    const principais = slav.filter((l) => !l.frequencia);
    const [nova] = linhasDe(treinoDeHoje([aberturas[2]!], comEstados([])), 'nova');
    expect(principais).toContain(nova);
    const depois = linhasDe(treinoDeHoje([aberturas[2]!], comEstados([['sabida', principais]])), 'nova');
    expect(depois[0]!.frequencia!.percentagem).toBe(Math.max(...slav.map((l) => l.frequencia?.percentagem ?? 0)));
  });

  it('sem nada por aprender, relembra as linhas que já sabes', () => {
    const passos = treinoDeHoje(aberturas, comEstados([['sabida', [...caro, ...london, ...slav]]]));
    expect(tipos(passos)).toEqual([...Array(4).fill('rever'), ...Array(4).fill('puzzle')]);
  });

  it('os erros que só voltam noutro dia ficam de fora', () => {
    const progresso = comEstados([], 3);
    for (const erro of progresso.errosPorRever() as ErroGuardado[]) progresso.responderAoErro(erro, true);
    expect(tipos(treinoDeHoje(aberturas, progresso))).not.toContain('erro');
  });

  it('dos quatro puzzles, no máximo dois são dos que falhaste', () => {
    const aRever = (falhados: number) => {
      const progresso = comEstados([]);
      const haDias = Date.now() - 5 * 24 * 60 * 60 * 1000;
      for (let i = 0; i < falhados; i++) progresso.responderAoPuzzle({ id: `falh${i}`, rating: 450 }, false, haDias);
      return treinoDeHoje(aberturas, progresso).flatMap((p) => (p.tipo === 'puzzle' ? [p.rever] : []));
    };
    expect(aRever(0)).toEqual([false, false, false, false]);
    expect(aRever(1)).toEqual([true, false, false, false]);
    expect(aRever(5)).toEqual([true, true, false, false]);
  });
});

describe('SessaoDeHoje', () => {
  it('lembra-se de onde ias e no fim conta só o que aprendeste agora', () => {
    const progresso = comEstados([['sabida', caro.slice(0, 1)], ['a-treinar', caro.slice(1, 3)]], 1);
    const [erro] = progresso.errosPorRever() as [ErroGuardado];
    const sessao = new SessaoDeHoje(
      [
        ...caro.slice(0, 3).map((linha) => ({ tipo: 'rever' as const, linha })),
        { tipo: 'erro', erro },
        { tipo: 'puzzle', rever: false },
        { tipo: 'puzzle', rever: false },
        { tipo: 'outra-vez', linha: caro[1]! },
      ],
      progresso,
    );
    expect([sessao.dia, sessao.atual, sessao.acabou]).toEqual([diaDeHoje(), sessao.passos[0], false]);
    for (let i = 0; i < 2; i++) progresso.registar(caro[1]!.id, { erros: 0, comAjuda: false, completa: true });
    for (let i = 0; i < 2; i++) progresso.responderAoErro(erro, true);
    progresso.responderAoPuzzle({ id: 'aaaaa', rating: 450 }, true);
    progresso.responderAoPuzzle({ id: 'bbbbb', rating: 450 }, false);
    sessao.feitos = 7;
    expect([sessao.acabou, sessao.atual]).toEqual([true, undefined]);
    expect(sessao.resultado).toEqual({
      ...{ linhas: 3, sabidas: 1, erros: 1, aprendidos: 1 },
      ...{ puzzles: 2, puzzlesCertos: 1 },
    });
  });

  it('o dia é o do relógio do aparelho', () => {
    expect(diaDeHoje(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
