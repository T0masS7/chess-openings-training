import { describe, expect, it } from 'vitest';
import { RondaDeCoordenadas } from '../src/praticar/coordenadas.ts';
import { explicarPerigo, PosicoesComPerigo, RondaDoPerigo, posicaoDoPuzzle } from '../src/praticar/perigos.ts';
import { Progresso, type Armazem } from '../src/progresso/progresso.ts';
import { carregarPuzzles, type Tema } from '../src/puzzles/base.ts';
import { EscolhaDePuzzles } from '../src/puzzles/escolha.ts';
import { pontoFraco } from '../src/puzzles/ponto-fraco.ts';
import { Sequencia } from '../src/puzzles/sequencia.ts';
import { vigiar } from '../src/regras/perigo.ts';

const aparelho = () => {
  const textos = new Map<string, string>();
  const armazem: Armazem = { ler: (c) => textos.get(c) ?? null, gravar: (c, t) => void textos.set(c, t) };
  return { textos, armazem };
};
const emPerigo = (fen: string) => (vigiar(fen) ?? []).filter((p) => p.emPerigo).map((p) => p.casa);
const uma = (fen: string, casa: string) => vigiar(fen)!.find((p) => p.casa === casa)!;

describe('o que está em perigo', () => {
  it('uma peça atacada sem defesa está em perigo, seja de quem for a vez', () => {
    expect(emPerigo('4k3/8/8/4n3/8/8/8/4RK2 w - - 0 1')).toEqual(['e5']);
    expect(emPerigo('6k1/8/8/4n3/8/8/8/4RK2 b - - 0 1')).toEqual(['e5']);
  });

  it('com defesa, só está em perigo se valer mais do que quem a ataca', () => {
    const cavaloDefendido = '6k1/8/3p4/4n3/8/8/8/4RK2 w - - 0 1';
    expect(emPerigo(cavaloDefendido)).toEqual([]);
    expect(explicarPerigo(uma(cavaloDefendido, 'e5'))).toBe('O cavalo de e5 está defendido: quem o comer não ganha nada com isso.');
    const torreAtacadaPorPeao = '6k1/8/3p2r1/5P2/8/8/8/5R1K w - - 0 1';
    expect(emPerigo(torreAtacadaPorPeao)).toEqual(['g6']);
    expect(explicarPerigo(uma(torreAtacadaPorPeao, 'g6'))).toBe('A torre de g6 não tem defesa: o peão de f5 pode comê-la.');
    expect(explicarPerigo(uma('6k1/7p/6r1/5P2/8/8/8/5R1K w - - 0 1', 'g6'))).toBe(
      'A torre de g6 vale mais do que o peão de f5, que a pode comer.',
    );
  });

  it('conta com as trocas todas: dois ataques contra uma defesa', () => {
    const fen = '3r2k1/8/3n4/8/8/8/3R4/3R2K1 w - - 0 1';
    expect(emPerigo(fen)).toEqual(['d6']);
    expect(explicarPerigo(uma(fen, 'd6'))).toContain('depois das trocas');
  });

  it('uma peça cravada ao rei não defende nem ataca', () => {
    // A torre de e7 está cravada pela torre de e1: não pode comer o bispo de b7.
    expect(emPerigo('4k3/1B2r3/8/8/8/8/8/4RK2 b - - 0 1')).not.toContain('b7');
  });

  it('um peão que chega ao fim a comer vale uma dama', () => {
    expect(emPerigo('2r3k1/pp3ppp/8/8/8/N6P/PP1p2P1/2rR1RK1 b - - 0 1')).not.toContain('c1');
  });

  it('as posições não têm armadilhas: comer e levar mate, ou uma peça "bem defendida" que a solução come', async () => {
    expect(uma('4r1k1/2pb1ppp/pp1p4/3P2q1/P1PN4/2P1Q3/5PPP/4R1K1 w - - 0 1', 'g5')).toMatchObject({ emPerigo: true, armadilha: true });
    for (const puzzle of (await carregarPuzzles(400, 599)).slice(0, 80)) {
      const posicao = posicaoDoPuzzle(puzzle);
      if (!posicao) continue;
      expect(posicao.pecas.some((p) => p.armadilha), puzzle.id).toBe(false);
      const comida = posicao.pecas.find((p) => p.casa === puzzle.lances[1]!.slice(2, 4));
      expect(comida?.emPerigo ?? true, puzzle.id).toBe(true);
    }
  });

  it('em xeque não se vê', () => {
    expect(vigiar('4k3/8/8/8/8/8/8/4RK2 b - - 0 1')).toBeNull();
  });

  it('as posições têm sempre entre 1 e 3 peças em perigo e não se repetem logo', async () => {
    const posicoes = new PosicoesComPerigo();
    const vistas = new Set<string>();
    for (let i = 0; i < 25; i++) {
      const { fen, pecas } = await posicoes.proxima(430);
      vistas.add(fen);
      const quantas = pecas.filter((p) => p.emPerigo).length;
      expect([1, 2, 3]).toContain(quantas);
      for (const p of pecas) expect(explicarPerigo(p)).toMatch(/^[OA] (cavalo|bispo|torre|dama) de [a-h][1-8] .+\.$/);
    }
    expect(vistas.size).toBe(25);
  });

  it('um puzzle de peça solta mostra mesmo essa peça', async () => {
    const puzzle = (await carregarPuzzles(400, 599)).find((p) => p.tema === 'peca-solta' && posicaoDoPuzzle(p));
    const casa = puzzle!.lances[1]!.slice(2, 4);
    expect(posicaoDoPuzzle(puzzle!)!.pecas.filter((p) => p.emPerigo).map((p) => p.casa)).toContain(casa);
  });

  it('conta as achadas e os enganos, e tocar duas vezes na mesma não conta', () => {
    const fen = '6k1/8/8/4n3/8/2N5/1P6/4RK2 w - - 0 1';
    const ronda = new RondaDoPerigo();
    ronda.abrir({ fen, cor: 'brancas', pecas: vigiar(fen)! });
    expect(ronda.tocar('a8')).toBeNull();
    expect(ronda.tocar('g8')).toBeNull(); // Os reis não contam.
    expect(ronda.tocar('c3')?.resultado).toBe('engano');
    expect(ronda.tocar('c3')).toBeNull();
    expect(ronda.faltam.map((p) => p.casa)).toEqual(['e5']);
    expect(ronda.tocar('e5')?.resultado).toBe('achada');
    expect([ronda.pontos, ronda.enganos, ronda.faltam.length]).toEqual([1, 1, 0]);
  });
});

describe('coordenadas', () => {
  it('só avança quando acertas, e nunca pede a mesma casa duas vezes seguidas', () => {
    const ronda = new RondaDeCoordenadas();
    for (let i = 0; i < 200; i++) {
      const { pedida } = ronda;
      expect(pedida).toMatch(/^[a-h][1-8]$/);
      expect(ronda.tocar(pedida === 'a1' ? 'a2' : 'a1')).toBe(false);
      expect(ronda.pedida).toBe(pedida);
      expect(ronda.tocar(pedida)).toBe(true);
      expect(ronda.pedida).not.toBe(pedida);
    }
    expect([ronda.pontos, ronda.enganos]).toEqual([200, 200]);
  });
});

describe('sequência', () => {
  it('cada puzzle é mais difícil do que o anterior, e não mexe no teu nível', async () => {
    const progresso = new Progresso(aparelho().armazem);
    const { nivel } = progresso.puzzles;
    const [escolha, sequencia] = [new EscolhaDePuzzles(), new Sequencia()];
    const ratings: number[] = [];
    for (let i = 0; i < 30; i++) {
      const puzzle = (await escolha.proximo({ ...sequencia.onde, vistos: progresso.puzzles.vistos }))!;
      expect(Math.abs(puzzle.rating - sequencia.onde.nivel)).toBeLessThanOrEqual(50);
      ratings.push(puzzle.rating);
      progresso.responderAoPuzzle({ ...puzzle, semNivel: true }, true);
      sequencia.passar(puzzle.rating);
    }
    expect(ratings).toEqual(ratings.toSorted((a, b) => a - b));
    expect(ratings.at(-1)!).toBeGreaterThan(ratings[0]! + 500);
    expect(progresso.puzzles.nivel).toBe(nivel);
    expect(progresso.puzzles.feitos).toBe(30);
  });
});

describe('recordes', () => {
  it('só sobem, vão no ficheiro exportado e voltam', () => {
    const p = new Progresso(aparelho().armazem);
    expect(p.baterRecorde('perigo', 0)).toBe(false);
    expect(p.baterRecorde('perigo', 12)).toBe(true);
    expect(p.baterRecorde('perigo', 9)).toBe(false);
    const outro = new Progresso(aparelho().armazem);
    outro.importar(p.exportar());
    expect([outro.recorde('perigo'), outro.recorde('sequencia')]).toEqual([12, 0]);
  });

  it('se uma versão antiga gravar por cima, os recordes voltam', () => {
    const { textos, armazem } = aparelho();
    new Progresso(armazem).baterRecorde('coordenadas-pretas', 21);
    const { recordes, gravadoPela, ...antigo } = JSON.parse(textos.get('treino-de-aberturas')!) as Record<string, unknown>;
    expect([recordes, gravadoPela]).toEqual([{ 'coordenadas-pretas': 21 }, 6.2]);
    // A 6.1 também grava o espelho dela, que não tem recordes.
    textos.set('treino-de-aberturas', JSON.stringify({ ...antigo, gravadoPela: 6.1 }));
    textos.set('treino-de-aberturas.espelho-2', '{"marca":"espelho-6","linhas":{}}');
    expect(new Progresso(armazem).recorde('coordenadas-pretas')).toBe(21);
  });

  it('um recorde estragado não impede a app de abrir', () => {
    const { textos, armazem } = aparelho();
    new Progresso(armazem).baterRecorde('perigo', 5);
    textos.set('treino-de-aberturas', textos.get('treino-de-aberturas')!.replace('"perigo": 5', '"perigo": "x"'));
    const p = new Progresso(armazem);
    expect([p.aviso, p.recorde('perigo')]).toEqual([null, 0]);
  });
});

describe('o teu ponto fraco', () => {
  const temas = (de: Partial<Record<Tema, string>>) => new Map(Object.entries(de));

  it('é o tema em que falhas bem mais do que nos outros', () => {
    expect(pontoFraco(temas({ garfo: '0010010010', 'peca-solta': '1111101111', 'mate-em-1': '1111111011' }))).toEqual({
      tema: 'garfo',
      certos: 3,
      feitos: 10,
    });
  });

  it('com poucos puzzles, ou sem um que se destaque, não há', () => {
    expect(pontoFraco(temas({ garfo: '000', 'peca-solta': '1111111111' }))).toBeNull();
    expect(pontoFraco(temas({ garfo: '1010101010', 'peca-solta': '1011010110' }))).toBeNull();
    expect(pontoFraco(new Map())).toBeNull();
  });

  it('aparece mais vezes, mas não sempre nem duas vezes seguidas', async () => {
    const sai = async (fraco?: Tema) => {
      const escolha = new EscolhaDePuzzles();
      const vistos = new Set<string>();
      const saiu: Tema[] = [];
      for (let i = 0; i < 120; i++) {
        const puzzle = (await escolha.proximo({ nivel: 700, vistos, fraco }))!;
        vistos.add(puzzle.id);
        saiu.push(puzzle.tema);
      }
      return saiu;
    };
    const [normal, comFraco] = [await sai(), await sai('garfo')];
    const garfos = (lista: Tema[]) => lista.filter((t) => t === 'garfo').length;
    expect(garfos(comFraco)).toBeGreaterThan(garfos(normal) + 5);
    expect(garfos(comFraco)).toBeLessThan(65);
    expect(comFraco.some((t, i) => t === 'garfo' && comFraco[i - 1] === 'garfo')).toBe(false);
  });
});
