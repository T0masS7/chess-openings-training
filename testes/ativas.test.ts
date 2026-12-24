import { describe, expect, it } from 'vitest';
import { Progresso } from '../src/progresso/progresso.ts';
import { distinguirDasDaApp, organizar, repertoriosPorAbertura, type Abertura } from '../src/repertorio/catalogo.ts';
import { lerAbertura, lerImportado } from '../src/repertorio/pgn.ts';
import { aberturasAtivas, OUTRAS_DEPOIS_DE_CF3, OUTRAS_RESPOSTAS, outrasQueFaltam } from '../src/treino/ativas.ts';
import { escolher } from '../src/treino/escolha.ts';
import { aberturaDaJogada, partilhaAPosicao } from '../src/treino/outra-abertura.ts';

const pgn = (nome: string, lado: 'white' | 'black', jogadas: string) =>
  `[Event "${nome}"]\n[Orientation "${lado}"]\n[Variante "Geral"]\n\n${jogadas} *`;
const daApp = organizar(
  lerAbertura(
    [
      pgn('Caro-Kann', 'black', '1. e4 c6 2. d4 d5'),
      pgn('Sistema London', 'white', '1. d4 d5 2. Bf4'),
      pgn('Slav Defense', 'black', '1. d4 d5 2. c4 c6'),
      pgn('Danish Gambit', 'white', '1. e4 e5 2. d4 exd4 3. c3'),
      pgn("King's Gambit", 'white', '1. e4 e5 2. f4 exf4 3. Nf3'),
      pgn('French Defense', 'black', '1. e4 e6 2. d4 d5'),
      pgn(OUTRAS_RESPOSTAS, 'white', '1. e4 d5 2. exd5'),
    ].join('\n\n'),
    't.pgn',
  ),
);
const importada = (nome: string, jogadas = '1. e4 e5 2. Nf3'): Abertura[] =>
  organizar(lerImportado(pgn(nome, 'white', jogadas), nome).linhas).map((a) => ({ ...a, importada: nome }));
const nomes = (lista: readonly Abertura[]) => lista.map((a) => a.nome);
const novo = () => new Progresso({ ler: () => null, gravar: () => {} });
const TRES = ['Caro-Kann', 'Sistema London', 'Slav Defense'];

describe('as aberturas ativas', () => {
  it('quem atualiza fica com as três antigas e com as que importou; as novas começam desligadas', () => {
    expect(nomes(aberturasAtivas(daApp, new Map()))).toEqual(TRES);
    expect(nomes(aberturasAtivas([...daApp, ...importada('A minha')], new Map()))).toEqual([...TRES, 'A minha']);
  });

  it('ligar e desligar guarda-se no aparelho e no ficheiro exportado', () => {
    const p = novo();
    p.ligarAbertura('Danish Gambit', true);
    p.ligarAbertura('Slav Defense', false);
    const outro = novo();
    outro.importar(p.exportar());
    expect(nomes(aberturasAtivas(daApp, outro.escolhas))).toEqual(['Caro-Kann', 'Sistema London', 'Danish Gambit']);
  });

  it('desligar não apaga progresso', () => {
    const p = novo();
    const [linha] = daApp[0]!.linhas;
    p.registar(linha!.id, { erros: 0, comAjuda: false, completa: true });
    p.ligarAbertura('Caro-Kann', false);
    expect(p.estado(linha!.id)).toBe('a-treinar');
  });

  it('nunca ficam todas desligadas', () => {
    const escolhas = new Map(daApp.map((a) => [a.nome, false]));
    expect(nomes(aberturasAtivas(daApp, escolhas))).toEqual(TRES);
  });

  it('"tudo misturado" só junta as ativas, mas as outras treinam-se à mão', () => {
    const ativas = aberturasAtivas(daApp, new Map());
    const linhas = escolher({}, daApp, novo(), ativas)!.linhas();
    expect([...new Set(linhas.map((l) => l.abertura))]).toEqual(TRES);
    expect(escolher({ abertura: 'Danish Gambit' }, daApp, novo(), ativas)?.linhas()).toHaveLength(1);
  });

  it('uma escolha estragada volta a estar como de origem, sem perder o resto', () => {
    const p = novo();
    p.registar('x', { erros: 1, comAjuda: false, completa: true });
    const dados = { ...JSON.parse(p.exportar()), aberturasLigadas: { 'Danish Gambit': 'sim', 'Slav Defense': false } };
    p.importar(JSON.stringify(dados));
    expect([...p.escolhas]).toEqual([['Slav Defense', false]]);
    p.importar(JSON.stringify({ ...dados, aberturasLigadas: 7 }));
    expect([p.escolhas.size, p.linhasTreinadas]).toEqual([0, 1]);
  });

  it('importar outra vez uma abertura que tinhas desligado volta a ligá-la', () => {
    const p = novo();
    p.ligarAbertura('A minha', false);
    p.guardarImportada({ nome: 'A minha', pgn: '1. e4 *' });
    expect(p.escolhas.has('A minha')).toBe(false);
  });
});

describe('sugerir as outras respostas a 1.e4', () => {
  const com = (...ligadas: string[]) => aberturasAtivas(daApp, new Map(ligadas.map((n) => [n, true])));

  it('só ao ligar uma abertura de 1.e4, e se ainda não estiverem ligadas', () => {
    expect(outrasQueFaltam('Danish Gambit', daApp, com('Danish Gambit'))).toEqual([OUTRAS_RESPOSTAS]);
    expect(outrasQueFaltam("King's Gambit", daApp, com("King's Gambit"))).toEqual([OUTRAS_RESPOSTAS]);
    expect(outrasQueFaltam('French Defense', daApp, com('French Defense'))).toEqual([]);
    expect(outrasQueFaltam('Danish Gambit', daApp, com('Danish Gambit', OUTRAS_RESPOSTAS))).toEqual([]);
  });

  it('depois de 2.Cf3 há mais um grupo, só se houver linhas dele no teu nível', () => {
    expect(outrasQueFaltam('Italian Game', daApp, com())).toEqual([OUTRAS_RESPOSTAS]);
    const comEsse = [...daApp, { ...daApp[0]!, nome: OUTRAS_DEPOIS_DE_CF3 }];
    expect(outrasQueFaltam('Italian Game', comEsse, com())).toEqual([OUTRAS_RESPOSTAS, OUTRAS_DEPOIS_DE_CF3]);
    expect(outrasQueFaltam('Vienna Game', comEsse, com())).toEqual([OUTRAS_RESPOSTAS]);
  });
});

describe('uma abertura tua com o nome de uma da app', () => {
  const [tua] = distinguirDasDaApp(importada('French Defense'), daApp) as [Abertura];

  it('muda de nome e mantém os ids, que são o progresso', () => {
    expect(tua.nome).toBe('French Defense (tua)');
    expect(tua.importada).toBe('French Defense');
    expect(tua.linhas.map((l) => [l.abertura, l.id])).toEqual([['French Defense (tua)', 'French Defense/e2e4 e7e5 g1f3']]);
    expect(tua.variantes[0]!.linhas).toEqual(tua.linhas);
  });

  it('"Continuar treino" guardado com o nome antigo encontra-a', () => {
    const antes = { abertura: 'French Defense', variante: tua.variantes[0]!.nome, linha: tua.linhas[0]!.id };
    const daFrench = daApp.filter((a) => a.nome === 'French Defense');
    const outraVariante = daFrench.map((a) => ({ ...a, variantes: a.variantes.map((v) => ({ ...v, nome: 'Outra' })) }));
    expect(escolher(antes, [...outraVariante, tua], novo())?.origem.abertura).toBe('French Defense (tua)');
    expect(escolher(antes, outraVariante, novo())).toBeNull();
  });

  it('as outras ficam como estavam', () => {
    const minha = importada('A minha');
    expect(distinguirDasDaApp(minha, daApp)).toEqual(minha);
  });
});

describe('a jogada de outra abertura', () => {
  const repertorios = repertoriosPorAbertura(daApp);
  const danish = daApp.find((a) => a.nome === 'Danish Gambit')!.linhas[0]!;
  const caro = daApp[0]!.linhas[0]!;
  const [inicio, , depoisDeE5, , terceira] = danish.jogadas.map((j) => j.chave) as string[];

  it('diz de que abertura é, só do mesmo lado', () => {
    expect(aberturaDaJogada(repertorios, danish, depoisDeE5!, 'f2f4')).toBe("King's Gambit");
    expect(aberturaDaJogada(repertorios, danish, depoisDeE5!, 'g1f3')).toBeUndefined();
    expect(aberturaDaJogada(repertorios, caro, caro.jogadas[1]!.chave, 'e7e6')).toBe('French Defense');
    expect(aberturaDaJogada(repertorios, caro, caro.jogadas[1]!.chave, 'e7e5')).toBeUndefined();
  });

  it('sabe até quando a posição serve para mais do que uma', () => {
    expect(partilhaAPosicao(repertorios, danish, inicio!)).toBe(true);
    expect(partilhaAPosicao(repertorios, danish, depoisDeE5!)).toBe(true);
    expect(partilhaAPosicao(repertorios, danish, terceira!)).toBe(false);
  });
});
