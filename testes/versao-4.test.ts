import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Preferencias } from '../src/interface/preferencias.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { escolher } from '../src/treino/escolha.ts';

/** Quem atualiza da versão 4 fica com tudo: linhas, erros, Elo, aberturas importadas e gostos. */
const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');
/** Abertura → variante → ids das linhas. */
const antigas: Record<string, Record<string, string[]>> = JSON.parse(ler('./dados/linhas-v4.json'));
/** Exportado pela própria versão 4, com 450 de Elo, dois erros guardados e dois PGN importados. */
const exportado = ler('./dados/progresso-v4.json').trim();

const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));
const aberturas = organizar(linhas);
const variantes = Object.entries(antigas).flatMap(([abertura, dela]) =>
  Object.entries(dela).map(([variante, ids]) => ({ abertura, variante, ids })),
);
const idsAntigos = variantes.flatMap((v) => v.ids);

/** Um aparelho com o progresso tal como a versão 4 o deixou. */
function aparelho() {
  let texto = exportado;
  const armazem = { ler: () => texto, gravar: (_: string, novo: string) => void (texto = novo) };
  return { progresso: new Progresso(armazem), guardado: () => JSON.parse(texto) };
}

/** Na 7.1, esta cresceu e passou para o grupo das armadilhas. */
const DA_EXCHANGE = 'Caro-Kann/e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 f1d3 b8c6 g1f3 c8g4';

describe('quem vem da versão 4', () => {
  it('encontra as 99 linhas, com o mesmo id e na mesma variante', () => {
    expect(idsAntigos).toHaveLength(99);
    const onde = new Map(linhas.map((l) => [l.id, `${l.abertura}/${l.variante}`]));
    for (const { abertura, variante, ids } of variantes) {
      for (const id of ids) expect(onde.get(id)).toBe(`${abertura}/${id === DA_EXCHANGE ? 'Armadilhas' : variante}`);
    }
  });

  it('abre com o progresso todo e exporta-o igual', () => {
    const { progresso: p } = aparelho();
    expect(p.aviso).toBeNull();
    const contar = (estado: string) => idsAntigos.filter((id) => p.estado(id) === estado).length;
    expect([contar('sabida'), contar('a-treinar'), contar('nova')]).toEqual([9, 6, 84]);
    expect(p.importadas.map((i) => i.nome)).toEqual(['A minha', 'French Defense']);
    expect(p.elo).toBe(450);
    expect(p.errosGuardados).toEqual({ total: 2, aprendidos: 0 });
    expect(p.exportar()).toBe(exportado);
  });

  it('importar um ficheiro da versão 4 num aparelho novo dá o mesmo progresso', () => {
    const novo = new Progresso({ ler: () => null, gravar: () => {} });
    novo.importar(exportado);
    expect(novo.exportar()).toBe(exportado);
  });

  it.each(variantes)('"Continuar treino" abre $abertura: $variante', ({ abertura, variante, ids }) => {
    const guardado = JSON.stringify({
      tema: 'claro',
      tabuleiro: 'azul',
      som: true,
      barra: false,
      ultimo: { abertura, variante, linha: ids[0] },
      hojeFeito: '2026-12-23',
    });
    const p = new Preferencias({ ler: () => guardado, gravar() {} });
    expect([p.tema, p.tabuleiro, p.som, p.barra, p.hojeFeito]).toEqual(['claro', 'azul', true, false, '2026-12-23']);
    expect(escolher(p.ultimo!, aberturas, { sabeAte: () => 0 })?.linhas().map((l) => l.id)).toEqual([ids[0]]);
  });
});
