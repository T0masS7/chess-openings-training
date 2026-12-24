import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { lerDados } from '../src/progresso/dados.ts';
import { Progresso, type Armazem } from '../src/progresso/progresso.ts';
import { lerPuzzles, puzzlesPorRever, responderAoPuzzle, semPuzzles } from '../src/progresso/puzzles.ts';
import { carregarPuzzles, COMECO_DAS_FAIXAS, TEMAS, type Puzzle, type Tema } from '../src/puzzles/base.ts';
import { EscolhaDePuzzles, procurarPuzzle } from '../src/puzzles/escolha.ts';
import { NIVEL_INICIAL, novoNivel } from '../src/puzzles/nivel.ts';
import { Resolucao } from '../src/puzzles/resolucao.ts';
import { COMECA_EM, EXPLICACOES, ideiaDoPuzzle } from '../src/puzzles/temas.ts';
import { Jogo } from '../src/regras/jogo.ts';

const todos = await carregarPuzzles();
const DIA = 24 * 60 * 60 * 1000;
const AGORA = new Date(2026, 11, 23, 18, 30).getTime();
const manha = (dias: number) => new Date(2026, 11, 23 + dias).getTime();

/** Sorte repetível, para os testes darem sempre o mesmo. */
function dado(semente = 1): () => number {
  return () => (semente = (semente * 48271) % 2147483647) / 2147483647;
}
function emMemoria(inicial: string | null = null): Armazem & { texto(): string } {
  let texto = inicial;
  return { ler: () => texto, gravar: (_, novo) => void (texto = novo), texto: () => texto ?? '' };
}

describe('a base de puzzles', () => {
  it('tem 6000, de 400 a 2200 de rating, sem repetir nenhum', () => {
    expect(todos).toHaveLength(6000);
    expect(new Set(todos.map((p) => p.id)).size).toBe(todos.length);
    expect(todos.every((p) => p.rating >= 400 && p.rating <= 2200 && /^\w{5}$/.test(p.id))).toBe(true);
  });

  it('ainda tem todos os da versão 5, porque podes ter falhado algum', () => {
    const antigos: string[] = JSON.parse(readFileSync(new URL('dados/puzzles-v5.json', import.meta.url), 'utf8'));
    const agora = new Set(todos.map((p) => p.id));
    expect(antigos).toHaveLength(2040);
    expect(antigos.filter((id) => !agora.has(id))).toEqual([]);
  });

  it('cada tema existe a partir de onde a app diz, e há muitos perto do nível em que se começa', () => {
    for (const tema of TEMAS) {
      const ratings = todos.filter((p) => p.tema === tema).map((p) => p.rating);
      expect(ratings.length, tema).toBeGreaterThan(150);
      expect(Math.floor(Math.min(...ratings) / 100) * 100, tema).toBe(COMECA_EM[tema]);
    }
    expect(todos.filter((p) => Math.abs(p.rating - NIVEL_INICIAL) <= 100).length).toBeGreaterThan(900);
  });

  it('entre 400 e 600 há muitas peças soltas e as cravadas que se encontraram', () => {
    const quantos = (tema: Tema) => todos.filter((p) => p.tema === tema && p.rating < 600).length;
    expect(quantos('peca-solta')).toBeGreaterThanOrEqual(450);
    expect(quantos('cravada')).toBeGreaterThanOrEqual(100);
  });

  it.each(COMECO_DAS_FAIXAS)('na faixa dos %i, todas as soluções são legais e acabam numa jogada tua', async (de) => {
    const faixa = await carregarPuzzles(de, de);
    const fim = COMECO_DAS_FAIXAS.find((outra) => outra > de) ?? Infinity;
    expect(faixa.every((p) => p.rating >= de && p.rating < fim)).toBe(true);
    for (const { id, fen, lances, cor, tema } of faixa) {
      const jogo = new Jogo(fen);
      expect(jogo.vez, id).not.toBe(cor);
      for (const uci of lances) expect(jogo.jogarUci(uci)?.uci, id).toBe(uci);
      expect(jogo.historico.at(-1)!.cor, id).toBe(cor);
      if (tema.startsWith('mate')) expect([jogo.fim?.motivo, lances.length], id).toEqual(['mate', 2 * Number(tema.at(-1))]);
    }
  }, 60_000);

  it('abre só as faixas pedidas, e a da ponta quando se sai dos limites', async () => {
    const limites = async (de: number, ate: number) => {
      const ratings = (await carregarPuzzles(de, ate)).map((p) => p.rating);
      return [Math.min(...ratings), Math.max(...ratings)].map((r) => Math.floor(r / 100) * 100);
    };
    expect(await limites(300, 599)).toEqual([400, 500]);
    expect(await limites(300, 600)).toEqual([400, 700]);
    expect(await limites(150, 350)).toEqual([400, 500]);
    expect(await limites(2250, 2550)).toEqual([1900, 2200]);
  });

  it('não deixa a app pesada: cada faixa tem menos de 60 KB comprimida', () => {
    const pesos = COMECO_DAS_FAIXAS.map(
      (de) => gzipSync(readFileSync(new URL(`../src/puzzles/faixas/${de}.json`, import.meta.url))).length,
    );
    expect(Math.max(...pesos)).toBeLessThan(60 * 1024);
    expect(pesos.reduce((a, b) => a + b)).toBeLessThan(250 * 1024);
  });
});

describe('resolver um puzzle', () => {
  const [mate2] = todos.filter((p) => p.tema === 'mate-em-2') as [Puzzle];
  const jogar = (r: Resolucao, uci: string) => r.tentar(uci.slice(0, 2), uci.slice(2, 4), uci[4]);

  it('o adversário joga primeiro e responde à tua jogada', () => {
    const r = new Resolucao(mate2);
    expect([r.eATuaVez, r.certa]).toEqual([false, undefined]);
    expect(r.jogarAdversario()?.uci).toBe(mate2.lances[0]);
    expect([r.eATuaVez, r.noInicio, r.certa?.uci]).toEqual([true, true, mate2.lances[1]]);
    expect(r.jogarAdversario()).toBeNull();
    expect(jogar(r, mate2.lances[1]!)?.resultado).toBe('certa');
    expect(r.jogarAdversario()?.uci).toBe(mate2.lances[2]);
    expect(ideiaDoPuzzle(r)).toBe('Agora já há xeque-mate numa só jogada.');
    expect(jogar(r, mate2.lances[3]!)?.resultado).toBe('resolvido');
    expect([r.resolvido, r.aPrimeira, r.eATuaVez]).toEqual([true, true, false]);
  });

  it('com uma jogada errada, tentas outra vez a mesma posição mas já não conta', () => {
    const r = new Resolucao(mate2);
    r.jogarAdversario();
    const antes = r.jogo.chave;
    const errada = r.jogo.possiveis.find((l) => l.uci !== mate2.lances[1])!;
    expect(jogar(r, errada.uci)?.resultado).toBe('errada');
    expect([r.eATuaVez, r.aPrimeira, r.jogarAdversario()]).toEqual([false, false, null]);
    r.repetir();
    expect([r.jogo.chave, r.eATuaVez]).toEqual([antes, true]);
    expect(jogar(r, mate2.lances[1]!)?.resultado).toBe('certa');
  });

  it('qualquer xeque-mate vale, mesmo que não seja o da solução', () => {
    const doisMates = todos
      .filter((p) => p.tema === 'mate-em-1')
      .flatMap((p) => {
        const r = new Resolucao(p);
        r.jogarAdversario();
        const outro = r.jogo.possiveis.find((l) => l.san.endsWith('#') && l.uci !== p.lances[1]);
        return outro ? [{ r, outro }] : [];
      });
    expect(doisMates.length).toBeGreaterThan(0);
    for (const { r, outro } of doisMates) expect(jogar(r, outro.uci)?.resultado, r.puzzle.id).toBe('resolvido');
  });

  it('a ideia da pista é curta e nunca diz a jogada', () => {
    // Um em cada 30 chega, e o teste fica rápido.
    for (const puzzle of todos.filter((_, i) => i % 30 === 0)) {
      const r = new Resolucao(puzzle);
      while (!r.resolvido) {
        r.jogarAdversario();
        const ideia = ideiaDoPuzzle(r);
        expect(ideia, puzzle.id).not.toMatch(/\b[a-h][1-8]\b/);
        for (const frase of ideia.split(/(?<=[.!?])\s+/)) expect(frase.split(' ').length).toBeLessThanOrEqual(18);
        expect(jogar(r, r.certa!.uci), puzzle.id).not.toBeNull();
      }
    }
    for (const { texto } of Object.values(EXPLICACOES)) {
      for (const frase of texto.split(/(?<=[.!?])\s+/)) expect(frase.split(' ').length).toBeLessThanOrEqual(18);
    }
  });
});

describe('o nível', () => {
  it('sobe quando acertas, desce quando falhas, e mais com os inesperados', () => {
    expect(novoNivel(450, 450, true, 0)).toBe(470);
    expect(novoNivel(450, 450, false, 0)).toBe(430);
    expect(novoNivel(450, 600, true, 0)).toBeGreaterThan(novoNivel(450, 450, true, 0));
    expect(novoNivel(450, 300, false, 0)).toBeLessThan(novoNivel(450, 450, false, 0));
  });

  it('depois dos primeiros 20 muda mais devagar, e nunca sai dos limites', () => {
    expect(novoNivel(450, 450, true, 20)).toBe(458);
    expect(novoNivel(301, 400, false, 0)).toBe(300);
    expect(novoNivel(2399, 2200, true, 0)).toBe(2400);
  });

  it('com o tema escolhido, muda metade', () => {
    expect(novoNivel(450, 450, true, 0, true)).toBe(460);
    const puzzle = { id: 'abcde', rating: 450, comTema: true };
    expect(responderAoPuzzle(semPuzzles(), puzzle, false, AGORA).nivel).toBe(440);
  });

  it.each([[500], [700], [900], [1400], [1900]])('chega perto da força de quem joga: %i', (forca) => {
    const sorte = dado(forca);
    const escolha = new EscolhaDePuzzles();
    let dados = semPuzzles();
    const niveis: number[] = [];
    for (let i = 0; i < 700; i++) {
      const puzzle = escolha.escolher(todos, dados, sorte)!;
      const acertou = sorte() < 1 / (1 + 10 ** ((puzzle.rating - forca) / 400));
      dados = responderAoPuzzle(dados, puzzle, acertou, AGORA);
      if (i >= 500) niveis.push(dados.nivel);
    }
    const media = niveis.reduce((a, b) => a + b) / niveis.length;
    expect(Math.abs(media - forca)).toBeLessThan(60);
  });
});

describe('escolher um puzzle', () => {
  it('fica perto do nível e não repete o tema em quatro seguidos', () => {
    const escolha = new EscolhaDePuzzles();
    const sorte = dado();
    let dados = semPuzzles();
    const temas: Tema[] = [];
    for (let i = 0; i < 40; i++) {
      const puzzle = escolha.escolher(todos, dados, sorte)!;
      expect(Math.abs(puzzle.rating - 450)).toBeLessThanOrEqual(150);
      expect(dados.vistos.has(puzzle.id)).toBe(false);
      dados = { ...dados, vistos: new Set(dados.vistos).add(puzzle.id) };
      temas.push(puzzle.tema);
    }
    for (let i = 3; i < temas.length; i++) expect(new Set(temas.slice(i - 3, i + 1)).size).toBe(4);
  });

  it('com o nível fora da base, dá os mais perto; com todos vistos, volta ao princípio', () => {
    const vistos = new Set(todos.map((p) => p.id));
    const escolha = new EscolhaDePuzzles();
    expect(escolha.escolher(todos, { nivel: 2400, vistos: new Set() }, dado())!.rating).toBeGreaterThan(2050);
    expect(escolha.escolher(todos, { nivel: 450, vistos }, dado())).toBeDefined();
    expect(escolha.escolher([], { nivel: 450, vistos }, dado())).toBeUndefined();
  });

  it('com um tema todo visto, os que acabaram de sair não voltam logo', async () => {
    const vistos = new Set(todos.map((p) => p.id));
    const escolha = new EscolhaDePuzzles();
    const sairam: string[] = [];
    for (let i = 0; i < 40; i++) sairam.push((await escolha.proximo({ nivel: 450, vistos }, 'garfo', dado()))!.id);
    expect(new Set(sairam).size).toBe(40);
  });

  it('com um tema escolhido, só vêm desse, os mais perto do teu nível', async () => {
    const escolha = new EscolhaDePuzzles();
    for (const tema of TEMAS) {
      const puzzle = (await escolha.proximo({ nivel: 450, vistos: new Set() }, tema, dado()))!;
      expect(puzzle.tema).toBe(tema);
      expect(puzzle.rating, tema).toBeLessThan(COMECA_EM[tema] + 200);
    }
  });

  it('se perto do teu nível já fizeste todos, procura nas outras faixas', async () => {
    const vistos = new Set(todos.filter((p) => p.rating < 800).map((p) => p.id));
    const puzzle = (await new EscolhaDePuzzles().proximo({ nivel: 450, vistos }, null, dado()))!;
    expect(puzzle.rating).toBeGreaterThanOrEqual(800);
    expect(puzzle.rating).toBeLessThan(850);
  });

  it('um falhado aparece mesmo que esteja longe do teu nível', async () => {
    const longe = todos.findLast((p) => p.rating > 2000)!;
    expect((await procurarPuzzle(['?????', longe.id], 450))?.id).toBe(longe.id);
    expect(await procurarPuzzle(['?????'], 450)).toBeUndefined();
    expect(await procurarPuzzle([], 450)).toBeUndefined();
  });
});

describe('os falhados', () => {
  const puzzle = { id: 'abcde', rating: 450 };

  it('voltam daqui a 3 dias; se acertares, mais uma vez passados 7, e ficam aprendidos', () => {
    const falhou = responderAoPuzzle(semPuzzles(), puzzle, false, AGORA);
    expect(falhou).toMatchObject({ nivel: 430, feitos: 1, certos: 0 });
    expect(falhou.falhados).toEqual([{ id: 'abcde', seguidos: 0, volta: manha(3) }]);
    expect(puzzlesPorRever(falhou, AGORA + 2 * DIA)).toEqual([]);
    expect(puzzlesPorRever(falhou, manha(3))).toHaveLength(1);

    const uma = responderAoPuzzle(falhou, puzzle, true, manha(3));
    expect(uma.falhados).toEqual([{ id: 'abcde', seguidos: 1, volta: manha(10) }]);
    const duas = responderAoPuzzle(uma, puzzle, true, manha(10));
    expect(duas.falhados).toEqual([]);
    // As revisões contam como feitas, mas não mexem no nível.
    expect(duas).toMatchObject({ nivel: 430, feitos: 3, certos: 2 });
  });

  it('se voltares a falhar, recomeça a conta', () => {
    const uma = responderAoPuzzle(responderAoPuzzle(semPuzzles(), puzzle, false, AGORA), puzzle, true, manha(3));
    const outraVez = responderAoPuzzle(uma, puzzle, false, manha(10));
    expect(outraVez.falhados).toEqual([{ id: 'abcde', seguidos: 0, volta: manha(13) }]);
    expect(outraVez.nivel).toBe(430);
  });

  it('um acertado à primeira não volta', () => {
    expect(responderAoPuzzle(semPuzzles(), puzzle, true, AGORA).falhados).toEqual([]);
  });
});

describe('guardar os puzzles', () => {
  it('ficam no aparelho e vão no ficheiro exportado', () => {
    const armazem = emMemoria();
    const p = new Progresso(armazem);
    p.responderAoPuzzle({ id: 'abcde', rating: 450 }, true, AGORA);
    p.responderAoPuzzle({ id: '0000H', rating: 500 }, false, AGORA);
    const outro = new Progresso(emMemoria());
    outro.importar(p.exportar());
    for (const lido of [new Progresso(armazem), outro]) {
      expect(lido.puzzles).toEqual(p.puzzles);
      expect(lido.puzzlesPorRever(manha(3)).map((f) => f.id)).toEqual(['0000H']);
    }
  });

  it('sem puzzles feitos, o ficheiro sai igual ao da versão 4', () => {
    expect(JSON.parse(new Progresso(emMemoria()).exportar())).not.toHaveProperty('puzzles');
  });

  it('se vierem estragados, só se perdem os puzzles', () => {
    const p = new Progresso(emMemoria());
    p.registar('linha', { erros: 0, comAjuda: false, completa: true });
    p.responderAoPuzzle({ id: 'abcde', rating: 450 }, true, AGORA);
    const bruto = JSON.parse(p.exportar());
    for (const estragado of [null, 7, [], 'x', { nivel: 'alto' }, { ...bruto.puzzles, falhados: 3 }, { ...bruto.puzzles, nivel: -1 }]) {
      const dados = lerDados(JSON.stringify({ ...bruto, puzzles: estragado }));
      expect(dados.puzzles, JSON.stringify(estragado)).toEqual(semPuzzles());
      expect(dados.linhas.size).toBe(1);
    }
  });

  it('de cada tema ficam os últimos 20, e um tema estragado sai sem levar os outros', () => {
    const p = new Progresso({ ler: () => null, gravar: () => {} });
    for (let i = 0; i < 25; i++) p.responderAoPuzzle({ id: 'abcde', rating: 450, tema: 'garfo' }, i >= 20);
    expect(p.puzzles.temas).toEqual(new Map([['garfo', '0'.repeat(15) + '1'.repeat(5)]]));
    const dados = JSON.parse(p.exportar());
    dados.puzzles.temas = { ...dados.puzzles.temas, cravada: '01x', 'mate-em-1': 7, '<b>': '1' };
    p.importar(JSON.stringify(dados));
    expect([...p.puzzles.temas.keys()]).toEqual(['garfo']);
  });

  it('um falhado estragado sai, e os outros ficam', () => {
    const bom = { id: 'abcde', seguidos: 0, volta: 5 };
    const lido = lerPuzzles({
      nivel: 500,
      feitos: 3,
      certos: 9,
      vistos: 'abcde mau! 0000H',
      falhados: [bom, null, { id: 'x' }, { ...bom, volta: 'ontem' }],
    });
    const vistos = new Set(['abcde', '0000H']);
    expect(lido).toEqual({ nivel: 500, feitos: 3, certos: 3, vistos, falhados: [bom], temas: new Map() });
  });
});
