import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Preferencias } from '../src/interface/preferencias.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { escolher } from '../src/treino/escolha.ts';

/** Quem atualiza da versão 2 não pode perder nada, apesar de os nomes terem mudado. */
const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');
/** Abertura → variante (com o nome antigo) → ids das linhas. */
const antigas: Record<string, Record<string, string[]>> = JSON.parse(ler('./dados/linhas-v2.json'));
const exportado = ler('./dados/progresso-v2.json').trim();

const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));
const aberturas = organizar(linhas);
const variantes = Object.entries(antigas).flatMap(([abertura, dela]) =>
  Object.entries(dela).map(([variante, ids]) => ({ abertura, variante, ids })),
);

describe('quem vem da versão 2', () => {
  it('encontra as 69 linhas, com o mesmo id', () => {
    const ids = variantes.flatMap((v) => v.ids);
    expect(ids).toHaveLength(69);
    const atuais = new Set(linhas.map((l) => l.id));
    expect(ids.filter((id) => !atuais.has(id))).toEqual([]);
  });

  it('abre a app com todo o progresso e exporta-o igual', () => {
    const p = new Progresso({ ler: (chave) => (chave === 'treino-de-aberturas' ? exportado : null), gravar() {} });
    expect(p.aviso).toBeNull();
    expect(p.elo).toBe(1350);
    // Só as linhas que já havia: as que entraram depois são todas novas.
    const ids = variantes.flatMap((v) => v.ids);
    const contar = (estado: string) => ids.filter((id) => p.estado(id) === estado).length;
    expect([contar('sabida'), contar('a-treinar'), contar('nova')]).toEqual([4, 3, 62]);
    expect(p.exportar()).toBe(exportado);
  });

  it.each(variantes)('"Continuar treino" abre $abertura: $variante', ({ abertura, variante, ids }) => {
    // Tal como a versão 2 o deixou guardado no aparelho.
    const guardado = JSON.stringify({ tema: 'escuro', tabuleiro: 'verde', som: true, ultimo: { abertura, variante } });
    const { ultimo } = new Preferencias({ ler: () => guardado, gravar() {} });
    const escolha = escolher(ultimo!, aberturas, { estado: () => 'nova' });
    // A variante pode ter ganho linhas desde então, mas as antigas continuam lá, pela mesma ordem.
    const antes = new Set(ids);
    expect(escolha?.linhas().map((l) => l.id).filter((id) => antes.has(id))).toEqual(ids);
  });
});
