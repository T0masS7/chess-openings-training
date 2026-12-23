import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';

const pasta = new URL('../aberturas/', import.meta.url);
const ficheiros = readdirSync(pasta).filter((f) => f.endsWith('.pgn'));

/** Estas regras valem para qualquer ficheiro novo que entre na pasta. */
describe.each(ficheiros)('aberturas/%s', (ficheiro) => {
  const linhas = lerAbertura(readFileSync(new URL(ficheiro, pasta), 'utf8'), ficheiro);
  const repertorio = new Repertorio(linhas);

  it('todas as linhas indicam a fonte', () => {
    for (const l of linhas) {
      expect(l.fonte, l.nome).toBeTruthy();
      expect(l.fonteUrl, l.nome).toMatch(/^https:\/\//);
    }
  });

  it('não tem linhas repetidas e joga sempre do mesmo lado', () => {
    expect(new Set(linhas.map((l) => l.id)).size).toBe(linhas.length);
    expect(new Set(linhas.map((l) => l.cor)).size).toBe(1);
  });

  it('todas as linhas acabam numa jogada tua', () => {
    for (const l of linhas) expect(l.jogadas.at(-1)!.cor, l.nome).toBe(l.cor);
  });

  it('ensina uma só jogada por posição, sempre com pista', () => {
    for (const l of linhas) {
      for (const j of l.jogadas.filter((x) => x.cor === l.cor)) {
        const opcoes = repertorio.jogadasEm(j.chave);
        expect(opcoes.map((o) => o.san), `${l.nome}: ${j.chave}`).toEqual([j.san]);
        expect(opcoes[0]!.dica, `${l.nome}: falta a pista de ${j.san}`).toBeTruthy();
      }
    }
  });
});
