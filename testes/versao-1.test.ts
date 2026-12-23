import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Progresso } from '../src/progresso/progresso.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';

/**
 * O progresso guardado nos aparelhos está preso ao id de cada linha (abertura + jogadas).
 * Se uma destas linhas mudar, quem já a treinou perde o que tinha: junta uma linha nova em vez
 * de mudares uma antiga.
 */
const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');
const idsAntigos: string[] = JSON.parse(ler('./dados/linhas-v1.json'));
const exportado = ler('./dados/progresso-v1.json').trim();

const pasta = new URL('../aberturas/', import.meta.url);
const idsAtuais = new Set(
  readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f)).map((l) => l.id),
);

describe('quem vem da versão 1', () => {
  it('encontra todas as linhas que já treinou', () => {
    expect(idsAntigos).toHaveLength(27);
    expect(idsAntigos.filter((id) => !idsAtuais.has(id))).toEqual([]);
  });

  it('abre a app com o progresso, o nível e as aberturas importadas', () => {
    const p = new Progresso({ ler: (chave) => (chave === 'treino-de-aberturas' ? exportado : null), gravar() {} });
    expect(p.aviso).toBeNull();
    expect(p.nivel).toBe(2);
    expect(p.estado(idsAntigos[0]!)).toBe('sabida');
    expect(p.registo(idsAntigos[1]!)).toMatchObject({ vezes: 1, erros: 2 });
    expect(p.estado(idsAntigos[15]!)).toBe('sabida');
    expect(p.importadas.map((i) => i.nome)).toEqual(['A minha']);
  });

  it('exporta no mesmo formato, para poder voltar à versão 1', () => {
    const p = new Progresso({ ler: () => exportado, gravar() {} });
    expect(p.exportar()).toBe(exportado);
  });
});
