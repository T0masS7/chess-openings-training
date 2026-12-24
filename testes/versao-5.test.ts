import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { daquiA } from '../src/progresso/erros.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { aberturasAtivas } from '../src/treino/ativas.ts';
import { linhasPorDia } from '../src/treino/hoje.ts';

/** Quem atualiza da versão 5 fica com tudo, e as linhas dele ganham datas. */
const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');
/** Abertura → variante → ids das linhas. */
const antigas: Record<string, Record<string, string[]>> = JSON.parse(ler('./dados/linhas-v5.json'));
/** Exportado pela própria versão 5: linhas, erros, puzzles, um PGN importado e aberturas ligadas à mão. */
const exportado = ler('./dados/progresso-v5.json').trim();

const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));
const variantes = Object.entries(antigas).flatMap(([abertura, dela]) =>
  Object.entries(dela).map(([variante, ids]) => ({ abertura, variante, ids })),
);
const idsAntigos = variantes.flatMap((v) => v.ids);

const CHAVE = 'treino-de-aberturas';
const AGORA = new Date(2026, 11, 24, 18).getTime();
const limpa = { erros: 0, comAjuda: false, completa: true };

function aparelho(inicial = exportado) {
  const textos = new Map([[CHAVE, inicial]]);
  const armazem = {
    ler: (chave: string) => textos.get(chave) ?? null,
    gravar: (chave: string, texto: string) => void textos.set(chave, texto),
  };
  return { textos, armazem, abrir: () => new Progresso(armazem) };
}
/** O que a app faz quando abre. */
function comecar(p: Progresso): Progresso {
  p.guardarCopiaDaVersao5();
  p.espalhar(linhasPorDia(10), AGORA);
  return p;
}
/** A versão 5 lê tudo, deita fora o que não conhece e volta a gravar. */
function gravarComoAVersao5(texto: string): string {
  const { app, versao, nivel, elo, linhas: registos, importadas, errosDasPartidas, aberturasLigadas, puzzles } = JSON.parse(texto);
  const antigo = Object.entries(registos as Record<string, Record<string, number>>).map(
    ([id, { vezes, erros, ajudas, seguidas, dificuldade }]) => [id, { vezes, erros, ajudas, seguidas, dificuldade }],
  );
  const { temas: _, ...osPuzzles } = puzzles;
  return JSON.stringify(
    { app, versao, nivel, elo, linhas: Object.fromEntries(antigo), importadas, errosDasPartidas, aberturasLigadas, puzzles: osPuzzles },
    null,
    1,
  );
}

/** Na 7.1, esta cresceu e passou para o grupo das armadilhas. */
const DA_EXCHANGE = 'Caro-Kann/e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 f1d3 b8c6 g1f3 c8g4';

describe('quem vem da versão 5', () => {
  it('encontra as 152 linhas, com o mesmo id e na mesma variante', () => {
    expect(idsAntigos).toHaveLength(152);
    const onde = new Map(linhas.map((l) => [l.id, `${l.abertura}/${l.variante}`]));
    for (const { abertura, variante, ids } of variantes) {
      for (const id of ids) expect(onde.get(id)).toBe(`${abertura}/${id === DA_EXCHANGE ? 'Armadilhas' : variante}`);
    }
  });

  it('abre com o progresso todo e, sem mexer em nada, exporta-o igual', () => {
    const p = aparelho().abrir();
    expect(p.aviso).toBeNull();
    const contar = (estado: string) => idsAntigos.filter((id) => p.estado(id) === estado).length;
    expect([contar('sabida'), contar('a-treinar'), contar('nova')]).toEqual([14, 6, 132]);
    expect([p.elo, p.importadas.map((i) => i.nome)]).toEqual([450, ['A minha']]);
    expect(p.errosGuardados.total).toBe(2);
    expect([p.puzzles.feitos, p.puzzles.vistos.size]).toEqual([30, 30]);
    const ativas = aberturasAtivas(organizar(linhas), p.escolhas).map((a) => a.nome);
    expect(ativas.sort()).toEqual(['Caro-Kann', 'Danish Gambit', 'Sistema London']);
    expect(p.exportar()).toBe(exportado);
  });

  it('as linhas ganham datas: primeiro as que não sabia, e as sabidas continuam sabidas', () => {
    const p = comecar(aparelho().abrir());
    const conhecidas = idsAntigos.filter((id) => p.estado(id) !== 'nova');
    const volta = (id: string) => p.registo(id).volta!;
    const [sabidas, aRever] = ['sabida', 'a-treinar'].map((e) => conhecidas.filter((id) => p.estado(id) === e));
    expect([sabidas!.length, aRever!.length]).toEqual([14, 6]);
    expect(Math.max(...aRever!.map(volta))).toBeLessThanOrEqual(Math.min(...sabidas!.map(volta)));
    expect(Math.max(...conhecidas.map(volta))).toBeLessThan(daquiA(21, AGORA));
    const porDia = Map.groupBy(conhecidas, volta);
    expect(Math.max(...[...porDia.values()].map((ids) => ids.length))).toBeLessThanOrEqual(3);
  });

  it('abrir outra vez não muda as datas', () => {
    const { abrir } = aparelho();
    const antes = comecar(abrir()).exportar();
    expect(comecar(abrir()).exportar()).toBe(antes);
  });

  it('fica uma cópia do progresso de antes, que se pode repor', () => {
    const { textos, abrir } = aparelho();
    const p = comecar(abrir());
    p.registar(idsAntigos[0]!, { ...limpa, erros: 3 }, AGORA);
    comecar(abrir());
    expect(textos.get(`${CHAVE}.antes-da-6`)).toBe(exportado);
    p.importar(p.copiaDaVersao5!);
    expect(p.exportar()).toBe(exportado);
  });

  it('depois de fechar e abrir a app, repor a cópia ou importar traz mesmo tudo o que lá estava', () => {
    const { textos, abrir } = aparelho();
    const p = comecar(abrir());
    const sabidas = idsAntigos.filter((id) => p.estado(id) === 'sabida');
    for (const id of sabidas) p.registar(id, { ...limpa, erros: 1 }, AGORA);
    const reaberta = comecar(abrir());
    reaberta.importar(reaberta.copiaDaVersao5!);
    reaberta.espalhar(linhasPorDia(10), AGORA);
    expect(sabidas.filter((id) => abrir().estado(id) === 'sabida')).toEqual(sabidas);
    expect(abrir().diario.size).toBe(0);
    expect(textos.get(`${CHAVE}.antes-da-6`)).toBe(exportado);
  });

  it('a cópia faz-se uma só vez: a versão 5 aberta noutro separador não a estraga', () => {
    const { textos, abrir } = aparelho();
    comecar(abrir());
    textos.set(CHAVE, gravarComoAVersao5(textos.get(CHAVE)!).replace('"vezes": 1', '"vezes": 99'));
    comecar(abrir());
    expect(textos.get(`${CHAVE}.antes-da-6`)).toBe(exportado);
  });

  it('se o navegador não deixar ler nada, também não há cópia, e a app não rebenta', () => {
    const fechado = () => {
      throw new Error('proibido');
    };
    expect(new Progresso({ ler: fechado, gravar: fechado }).copiaDaVersao5).toBeNull();
  });

  it('num aparelho novo não há cópia nenhuma', () => {
    const { textos, armazem } = aparelho();
    textos.clear();
    const p = comecar(new Progresso(armazem));
    p.aprender('Teste/e2e4', AGORA);
    comecar(new Progresso(armazem));
    expect([p.copiaDaVersao5, textos.has(`${CHAVE}.antes-da-6`)]).toEqual([null, false]);
  });

  it('um ficheiro da versão 6 traz as datas, os dias e os temas para outro aparelho', () => {
    const p = comecar(aparelho().abrir());
    p.registar(idsAntigos[0]!, limpa, AGORA);
    p.responderAoPuzzle({ id: 'zzzzz', rating: 500, tema: 'garfo' }, true, AGORA);
    const novo = new Progresso({ ler: () => null, gravar: () => {} });
    novo.importar(p.exportar());
    expect(novo.exportar()).toBe(p.exportar());
    expect(novo.diario.get('2026-12-24')).toEqual({ linhas: 1, puzzles: 1, erros: 0, nivel: p.puzzles.nivel });
  });
});

describe('a versão 5 aberta noutro separador', () => {
  it('grava por cima e as datas voltam, com o que lá treinaste', () => {
    const { textos, abrir } = aparelho();
    const p = comecar(abrir());
    p.registar(idsAntigos[0]!, limpa, AGORA);
    p.responderAoPuzzle({ id: 'zzzzz', rating: 500, tema: 'garfo' }, true, AGORA);
    const antes = p.exportar();

    const daVersao5 = JSON.parse(gravarComoAVersao5(textos.get(CHAVE)!));
    expect(Object.values(daVersao5.linhas).some((l) => 'volta' in (l as object))).toBe(false);
    daVersao5.linhas[idsAntigos[1]!] = { vezes: 9, erros: 1, ajudas: 0, seguidas: 4, dificuldade: 0.1 };
    textos.set(CHAVE, JSON.stringify(daVersao5));

    const depois = abrir();
    for (const id of idsAntigos) expect(depois.registo(id).volta).toBe(p.registo(id).volta);
    expect(depois.registo(idsAntigos[1]!).vezes).toBe(9);
    expect(depois.diario).toEqual(p.diario);
    expect(depois.puzzles.temas).toEqual(p.puzzles.temas);
    expect(depois.exportar().length).toBeGreaterThan(antes.length * 0.9);
  });

  it('importar um ficheiro antigo não vai buscar as datas do progresso que lá estava', () => {
    const { abrir } = aparelho();
    const p = comecar(abrir());
    p.importar(exportado);
    expect(p.exportar()).toBe(exportado);
    expect(abrir().exportar()).toBe(exportado);
  });

  it('com o aparelho cheio, o progresso vale mais do que a cópia das datas', () => {
    const { textos, armazem } = aparelho();
    const gravarSeCouber = (chave: string, texto: string) => {
      const outras = [...textos].filter(([c]) => c !== chave).reduce((soma, [, t]) => soma + t.length, 0);
      if (outras + texto.length > exportado.length * 1.45) throw new Error('cheio');
      armazem.gravar(chave, texto);
    };
    const p = new Progresso({ ler: armazem.ler, gravar: gravarSeCouber });
    p.espalhar(9, AGORA);
    p.registar(idsAntigos[0]!, limpa, AGORA);
    expect(p.aviso).toBeNull();
    expect(new Progresso(armazem).registo(idsAntigos[0]!).volta).toBe(p.registo(idsAntigos[0]!).volta);

    // Um espelho gravado antes de a app abrir também sai, se for preciso o lugar dele.
    textos.set(`${CHAVE}.espelho`, 'x'.repeat(exportado.length));
    const reaberta = new Progresso({ ler: armazem.ler, gravar: gravarSeCouber });
    reaberta.registar(idsAntigos[1]!, limpa, AGORA);
    expect(reaberta.aviso).toBeNull();
  });
});

describe('um campo novo estragado', () => {
  it.each([
    ['data impossível', '"volta": 1e999'],
    ['data em texto', '"volta": "amanhã"'],
    ['degrau impossível', '"degrau": 77'],
  ])('%s: só essa linha fica sem data', (_, campo) => {
    const p = comecar(aparelho().abrir());
    const nome = campo.split(':')[0]!;
    const novo = aparelho(p.exportar().replace(new RegExp(`${nome}: \\d+`), campo)).abrir();
    expect(novo.aviso).toBeNull();
    const semData = idsAntigos.filter((id) => novo.estado(id) !== 'nova' && novo.registo(id).volta === undefined);
    expect([novo.linhasTreinadas, semData.length]).toEqual([20, 1]);
  });

  it('dias e temas estragados ficam de fora, sem levar as linhas', () => {
    const dados = { ...JSON.parse(exportado), dias: { ontem: [1, 1, 1], '2026-12-20': [1], '2026-12-21': [2, 3, 4] } };
    dados.puzzles.temas = [1, 2];
    const p = aparelho(JSON.stringify(dados)).abrir();
    expect([...p.diario]).toEqual([['2026-12-21', { linhas: 2, puzzles: 3, erros: 4 }]]);
    expect([p.linhasTreinadas, p.puzzles.temas.size]).toEqual([20, 0]);
  });
});
