import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { EstadoDaLinha } from '../src/progresso/progresso.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import type { Linha } from '../src/repertorio/tipos.ts';
import { COMUM, emTreino } from '../src/treino/entrada.ts';

const ler = (ficheiro: string) =>
  lerAbertura(readFileSync(new URL(`../aberturas/${ficheiro}`, import.meta.url), 'utf8'), ficheiro);

/** Um progresso em que já estreaste estas linhas. */
const com = (treinadas: Iterable<Linha>) => {
  const ids = new Set([...treinadas].map((l) => l.id));
  return { estado: (id: string): EstadoDaLinha => (ids.has(id) ? 'a-treinar' : 'nova') };
};

/** As jogadas do adversário por que as linhas novas vão entrando, até entrarem todas. */
function ordemDeEntrada(linhas: Linha[]): string[] {
  const treinadas = new Set<Linha>();
  const ordem: string[] = [];
  for (;;) {
    const novas = emTreino(linhas, com(treinadas)).filter((l) => l.frequencia && !treinadas.has(l));
    if (novas.length === 0) return ordem;
    for (const l of novas) {
      treinadas.add(l);
      const jogada = l.frequencia!.jogada || 'por medir';
      if (ordem.at(-1) !== jogada) ordem.push(jogada);
    }
  }
}

describe('entrada das linhas novas', () => {
  it('as linhas da versão 1 entram todas desde o início', () => {
    const antigas: string[] = JSON.parse(
      readFileSync(new URL('./dados/linhas-v1.json', import.meta.url), 'utf8'),
    );
    const entram = new Set([...ler('caro-kann.pgn'), ...ler('london.pgn')].flatMap((l) => (l.frequencia ? [] : [l.id])));
    expect([...entram].sort()).toEqual([...antigas].sort());
  });

  it('só entram algumas de cada vez, pela frequência', () => {
    expect(ordemDeEntrada(ler('caro-kann.pgn')).slice(0, 3)).toEqual(['2.Cf3', '2.Bc4', '2.Cc3']);
    expect(ordemDeEntrada(ler('london.pgn')).slice(0, 3)).toEqual(['1...d5', '1...e5', '1...e6']);
    const primeiras = emTreino(ler('caro-kann.pgn'), com([])).filter((l) => l.frequencia);
    expect(primeiras).toHaveLength(4);
  });

  it.each(['caro-kann.pgn', 'london.pgn'])('em %s as raras só entram depois de estreares as comuns', (f) => {
    const linhas = ler(f);
    const comuns = linhas.filter((l) => (l.frequencia?.percentagem ?? 0) >= COMUM);
    const raras = (treinadas: Linha[]) =>
      emTreino(linhas, com(treinadas)).filter((l) => l.frequencia && l.frequencia.percentagem < COMUM);
    expect(raras(comuns.slice(1))).toEqual([]);
    expect(raras(comuns).length).toBeGreaterThan(0);
  });

  it('acabam por entrar todas', () => {
    const linhas = ler('london.pgn');
    expect(emTreino(linhas, com(linhas))).toEqual(linhas);
  });

  it('uma rara que escolheste à mão no menu fica logo no treino', () => {
    const linhas = ler('caro-kann.pgn');
    const rara = linhas.find((l) => l.frequencia?.jogada === '2.c4')!;
    expect(emTreino(linhas, com([rara]))).toContain(rara);
  });
});

describe('etiquetas das linhas', () => {
  const pgn = (etiqueta: string) => `[Event "T"]\n[Orientation "white"]\n${etiqueta}\n\n1. e4 *`;

  it('lê a frequência e a confiança', () => {
    const [linha] = lerAbertura(pgn('[Frequencia "33% 2.Cf3"]\n[Confianca "por confirmar"]'), 't.pgn');
    expect(linha).toMatchObject({
      frequencia: { percentagem: 33, jogada: '2.Cf3' },
      confianca: 'por confirmar',
    });
  });

  it('avisa se estiverem mal escritas', () => {
    expect(() => lerAbertura(pgn('[Frequencia "muita"]'), 't.pgn')).toThrow('Frequencia');
    expect(() => lerAbertura(pgn('[Confianca "talvez"]'), 't.pgn')).toThrow('Confianca');
  });
});
