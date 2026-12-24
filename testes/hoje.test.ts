import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomeDoDia } from '../src/progresso/diario.ts';
import type { ErroGuardado } from '../src/progresso/erros.ts';
import { Progresso, type EstadoDaLinha } from '../src/progresso/progresso.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import type { Linha } from '../src/repertorio/tipos.ts';
import {
  descreverHoje,
  minutosDeHoje,
  MUITAS_ATRASADAS,
  quantasAtrasadas,
  SessaoDeHoje,
  treinoDeHoje,
  type PassoDeHoje,
} from '../src/treino/hoje.ts';

const aberturas = ['caro-kann.pgn', 'london.pgn', 'slav.pgn'].flatMap((f) =>
  organizar(lerAbertura(readFileSync(new URL(`../aberturas/${f}`, import.meta.url), 'utf8'), f)),
);
const [caro, london, slav] = aberturas.map((a) => a.linhas) as [Linha[], Linha[], Linha[]];

const DIA = 24 * 60 * 60 * 1000;
const haDias = (dias: number) => Date.now() - dias * DIA;
const limpa = { erros: 0, comAjuda: false, completa: true };

/** Um progresso novo, com as linhas já no estado pedido e a data de rever a calhar há `atraso` dias. */
function comEstados(estados: [EstadoDaLinha, readonly Linha[], atraso?: number][], quantosErros = 0): Progresso {
  const p = new Progresso({ ler: () => null, gravar: () => {} });
  for (const [estado, linhas, atraso = 0] of estados) {
    for (const { id, jogadas } of linhas) {
      if (estado === 'nova') continue;
      // Sabida: acertou em três dias, e a última vez foi há 7. A treinar: aprendida na véspera.
      const [primeira, ...outras] = estado === 'sabida' ? [11, 10, 7] : [1];
      p.aprender(id, haDias(primeira! + atraso), jogadas.length);
      for (const dias of outras) p.registar(id, limpa, haDias(dias + atraso));
    }
  }
  for (let i = 0; i < quantosErros; i++) {
    p.guardarErro({ fen: `4k3/8/8/8/8/8/8/4K3 w - - 0 1`.replace('4K3', ['4K3', '3K4', '2K5', '1K6', 'K7', '5K2'][i]!), jogada: 'e1e2' }, i);
  }
  return p;
}
const quantos = (passos: readonly PassoDeHoje[], tipo: PassoDeHoje['tipo']) => passos.filter((p) => p.tipo === tipo).length;
const linhasDe = (passos: readonly PassoDeHoje[], tipo: PassoDeHoje['tipo']) =>
  passos.flatMap((p) => (p.tipo === tipo && 'linha' in p ? [p.linha] : []));

describe('treino de hoje', () => {
  it('num dia normal há de tudo: rever, uma linha nova, erros e puzzles, sem repetir nada', () => {
    const quatro = caro.filter((l) => l.jogadas.length <= 16).slice(0, 4);
    const passos = treinoDeHoje(aberturas, comEstados([['a-treinar', quatro]], 6));
    const tipos = passos.map((p) => p.tipo);
    // As novas ficam a meio das que já viste, e a tática vem no fim.
    expect(tipos.filter((t, i) => t !== tipos[i - 1])).toEqual(['rever', 'nova', 'rever', 'perigo', 'erro', 'puzzle']);
    expect(quantos(passos, 'perigo')).toBe(1);
    expect(new Set(linhasDe(passos, 'rever'))).toEqual(new Set(quatro));
    expect([quantos(passos, 'nova'), quantos(passos, 'puzzle')]).toEqual([1, expect.any(Number)]);
  });

  it.each([5, 10, 20])('com %s minutos, o treino dura mais ou menos isso e nunca é só aberturas', (minutos) => {
    for (const estado of [comEstados([]), comEstados([['a-treinar', caro.slice(0, 6)]], 6)]) {
      const passos = treinoDeHoje(aberturas, estado, { minutos });
      expect(Math.abs(minutosDeHoje(passos) - minutos)).toBeLessThanOrEqual(2);
      expect(quantos(passos, 'puzzle')).toBeGreaterThanOrEqual(2);
      expect(descreverHoje(passos)).toMatch(/puzzles$/);
    }
  });

  it('primeiro as que esperam há mais tempo', () => {
    const progresso = comEstados([
      ['a-treinar', caro.slice(0, 3), 1],
      ['sabida', caro.slice(3, 5), 4],
      ['a-treinar', caro.slice(5, 7), 2],
    ]);
    const rever = linhasDe(treinoDeHoje(aberturas, progresso, { minutos: 5 }), 'rever');
    expect(new Set(rever.slice(0, 2))).toEqual(new Set(caro.slice(3, 5)));
  });

  it('com muitas atrasadas não entram novas, e elas ganham mais tempo', () => {
    const com = (n: number) => comEstados([['a-treinar', caro.slice(0, n), 2]]);
    const [limite, demais] = [com(MUITAS_ATRASADAS), com(MUITAS_ATRASADAS + 1)];
    expect(quantasAtrasadas(aberturas, demais)).toBe(MUITAS_ATRASADAS + 1);
    const [antes, depois] = [limite, demais].map((p) => treinoDeHoje(aberturas, p)) as [PassoDeHoje[], PassoDeHoje[]];
    expect([quantos(antes, 'nova'), quantos(depois, 'nova')]).toEqual([1, 0]);
    expect(quantos(depois, 'rever')).toBeGreaterThan(quantos(antes, 'rever'));
    // Mais tempo do que os 60% normais, mas sobra sempre um bocado para tática.
    const minutosDasLinhas = (minutos: number) =>
      minutosDeHoje(treinoDeHoje(aberturas, com(30), { minutos }).filter((p) => p.tipo === 'rever'));
    expect(minutosDasLinhas(20)).toBeGreaterThan(20 * 0.7);
    expect(minutosDasLinhas(20)).toBeLessThan(20 * 0.95);
  });

  it('as que ainda não chegaram ao dia ficam de fora', () => {
    const p = comEstados([['sabida', caro.slice(0, 5), -2]]);
    expect(quantos(treinoDeHoje(aberturas, p), 'rever')).toBe(0);
  });

  it('as novas vêm de aberturas diferentes, a começar na que viste menos', () => {
    const progresso = comEstados([['sabida', [...caro, ...london.slice(0, 20)], -3]]);
    const novas = linhasDe(treinoDeHoje(aberturas, progresso, { minutos: 20 }), 'nova');
    expect(novas.map((l) => l.abertura)).toEqual(['Slav Defense', 'Sistema London']);
  });

  it('das novas, primeiro as principais e as raras só no fim', () => {
    const principais = slav.filter((l) => !l.frequencia);
    const [nova] = linhasDe(treinoDeHoje([aberturas[2]!], comEstados([])), 'nova');
    expect(principais).toContain(nova);
    const depois = linhasDe(treinoDeHoje([aberturas[2]!], comEstados([['sabida', principais, -3]])), 'nova');
    expect(depois[0]!.frequencia!.percentagem).toBe(Math.max(...slav.map((l) => l.frequencia?.percentagem ?? 0)));
  });

  it('com tudo sabido e em dia, o treino é só tática', () => {
    const passos = treinoDeHoje(aberturas, comEstados([['sabida', [...caro, ...london, ...slav], -3]], 2));
    expect(new Set(passos.map((p) => p.tipo))).toEqual(new Set(['perigo', 'erro', 'puzzle']));
  });

  it('os erros que só voltam noutro dia ficam de fora', () => {
    const progresso = comEstados([], 3);
    for (const erro of progresso.errosPorRever() as ErroGuardado[]) progresso.responderAoErro(erro, true);
    expect(quantos(treinoDeHoje(aberturas, progresso), 'erro')).toBe(0);
  });

  it('dos puzzles, no máximo metade são dos que falhaste', () => {
    const aRever = (falhados: number) => {
      const progresso = comEstados([]);
      for (let i = 0; i < falhados; i++) progresso.responderAoPuzzle({ id: `falh${i}`, rating: 450 }, false, haDias(5));
      const todos = treinoDeHoje(aberturas, progresso).flatMap((p) => (p.tipo === 'puzzle' ? [p.rever] : []));
      return [todos.filter(Boolean).length, Math.ceil(todos.length / 2)] as const;
    };
    expect(aRever(0)[0]).toBe(0);
    expect(aRever(1)[0]).toBe(1);
    const [muitos, metade] = aRever(9);
    expect(muitos).toBe(metade);
  });
});

describe('SessaoDeHoje', () => {
  it('lembra-se de onde ias e no fim conta só o que aprendeste agora', () => {
    // A segunda acertaste-a há 3 dias: se hoje voltares a acertar, fica sabida.
    const progresso = comEstados([['sabida', caro.slice(0, 1)], ['a-treinar', caro.slice(1, 3), 3]], 1);
    progresso.registar(caro[1]!.id, limpa, haDias(3));
    const [erro] = progresso.errosPorRever() as [ErroGuardado];
    const sessao = new SessaoDeHoje(
      [
        ...caro.slice(0, 3).map((linha) => ({ tipo: 'rever' as const, linha })),
        { tipo: 'erro', erro },
        { tipo: 'puzzle', rever: false },
        { tipo: 'puzzle', rever: false },
      ],
      progresso,
    );
    expect([sessao.dia, sessao.atual, sessao.acabou]).toEqual([nomeDoDia(), sessao.passos[0], false]);
    progresso.registar(caro[1]!.id, limpa);
    for (let i = 0; i < 2; i++) progresso.responderAoErro(erro, true);
    progresso.responderAoPuzzle({ id: 'aaaaa', rating: 450 }, true);
    progresso.responderAoPuzzle({ id: 'bbbbb', rating: 450 }, false);
    sessao.feitos = 6;
    expect([sessao.acabou, sessao.atual]).toEqual([true, undefined]);
    expect(sessao.resultado).toEqual({
      ...{ linhas: 3, sabidas: 1, erros: 1, aprendidos: 1 },
      ...{ puzzles: 2, puzzlesCertos: 1 },
    });
  });

  it('ao voltar, salta o que já ficou feito, mesmo sem teres tocado em "Seguinte"', () => {
    const p = comEstados([['a-treinar', caro.slice(0, 2)]]);
    const passos: PassoDeHoje[] = [
      { tipo: 'rever', linha: caro[0]! },
      { tipo: 'nova', linha: caro[5]!, desde: 0 },
      { tipo: 'rever', linha: caro[1]! },
    ];
    const sessao = new SessaoDeHoje(passos, p);
    expect(sessao.retomar(p).feitos).toBe(0);
    p.registar(caro[0]!.id, limpa);
    p.aprender(caro[5]!.id);
    expect(sessao.retomar(p).atual).toBe(passos[2]);
  });

  it('o dia é o do relógio do aparelho', () => {
    expect(nomeDoDia(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
