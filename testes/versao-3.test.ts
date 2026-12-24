import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Preferencias } from '../src/interface/preferencias.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { escolher } from '../src/treino/escolha.ts';

/** Quem atualiza da versão 3 fica com tudo: linhas, nível do bot, aberturas importadas e gostos. */
const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');
/** Abertura → variante → ids das linhas. */
const antigas: Record<string, Record<string, string[]>> = JSON.parse(ler('./dados/linhas-v3.json'));
/** Exportado pela própria versão 3, com o bot no nível 4. */
const exportado = ler('./dados/progresso-v3.json').trim();

const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));
const aberturas = organizar(linhas);
const variantes = Object.entries(antigas).flatMap(([abertura, dela]) =>
  Object.entries(dela).map(([variante, ids]) => ({ abertura, variante, ids })),
);
const idsAntigos = variantes.flatMap((v) => v.ids);

/** Um aparelho com o progresso tal como a versão 3 o deixou. */
function aparelho() {
  let texto = exportado;
  const armazem = { ler: () => texto, gravar: (_: string, novo: string) => void (texto = novo) };
  return { progresso: new Progresso(armazem), guardado: () => JSON.parse(texto) };
}

/** Na 7.1, esta cresceu e passou para o grupo das armadilhas. */
const DA_EXCHANGE = 'Caro-Kann/e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 f1d3 b8c6 g1f3 c8g4';

describe('quem vem da versão 3', () => {
  it('encontra as 69 linhas, com o mesmo id e na mesma variante', () => {
    expect(idsAntigos).toHaveLength(69);
    const onde = new Map(linhas.map((l) => [l.id, `${l.abertura}/${l.variante}`]));
    for (const { abertura, variante, ids } of variantes) {
      for (const id of ids) expect(onde.get(id)).toBe(`${abertura}/${id === DA_EXCHANGE ? 'Armadilhas' : variante}`);
    }
  });

  it('abre com o progresso todo e exporta-o igual', () => {
    const { progresso: p } = aparelho();
    expect(p.aviso).toBeNull();
    const contar = (estado: string) => idsAntigos.filter((id) => p.estado(id) === estado).length;
    expect([contar('sabida'), contar('a-treinar'), contar('nova')]).toEqual([5, 5, 59]);
    expect(p.importadas.map((i) => i.nome)).toEqual(['A minha']);
    expect(p.exportar()).toBe(exportado);
  });

  it('o nível 4 passa para 1800 de Elo, e o ficheiro continua a abrir na versão 3', () => {
    const { progresso: p, guardado } = aparelho();
    expect(p.elo).toBe(1800);
    p.elo = 450;
    p.guardarErro({ fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', jogada: 'e8e7' });
    // A versão 3 exige estes campos e ignora os que não conhece.
    const { app, versao, nivel, linhas: registos, importadas } = guardado();
    expect([app, versao, nivel]).toEqual(['treino-de-aberturas', 1, 1]);
    const antes = JSON.parse(exportado);
    expect([registos, importadas]).toEqual([antes.linhas, antes.importadas]);
  });

  it.each(variantes)('"Continuar treino" abre $abertura: $variante', ({ abertura, variante, ids }) => {
    const guardado = JSON.stringify({
      tema: 'escuro',
      tabuleiro: 'verde',
      som: true,
      ultimo: { abertura, variante, linha: ids[0] },
    });
    const { ultimo, tema, som, barra } = new Preferencias({ ler: () => guardado, gravar() {} });
    expect([tema, som, barra]).toEqual(['escuro', true, true]);
    expect(escolher(ultimo!, aberturas, { sabeAte: () => 0 })?.linhas().map((l) => l.id)).toEqual([ids[0]]);
  });
});
