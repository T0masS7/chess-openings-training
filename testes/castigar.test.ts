import { describe, expect, it } from 'vitest';
import { erroDoPuzzle, errosDele, POR_SERIE, umaSerie } from '../src/praticar/castigar.ts';
import { ateLa, MAX_GANHOS, posicoesGanhas, recordeDe } from '../src/praticar/ganhos.ts';
import { capturasDe, CapturasAoCalhas, explicarCaptura, verCaptura } from '../src/praticar/posso-comer.ts';
import type { PartidaGuardada } from '../src/partidas/partida-guardada.ts';
import { lerRecordes } from '../src/progresso/recordes.ts';
import { carregarPuzzles, type Puzzle } from '../src/puzzles/base.ts';
import { Jogo } from '../src/regras/jogo.ts';

/** 1.e4 e5 2.Dh5 Cf6?? 3.Dxe5+ : as pretas deixam um peão com xeque. */
const LANCES = 'e2e4 e7e5 d1h5 g8f6 h5e5 f8e7';
const partida = (mais: Partial<PartidaGuardada> = {}): PartidaGuardada => ({
  id: 'abc',
  quando: 1000,
  cor: 'brancas',
  resultado: 'perdi',
  lances: LANCES,
  analise: { pontos: [20, 20, 20, -50, 250, 250, 260], melhores: 'e2e4 e7e5 g1f3 b8c6 h5e5 f8e7 b1c3', sequencias: { 4: 'h5e5 f8e7 b1c3' } },
  ...mais,
});

describe('castiga o erro', () => {
  it('acha a jogada em que ele errou, e o que a castiga', () => {
    const [erro, ...resto] = errosDele(partida());
    expect(resto).toEqual([]);
    expect(erro).toMatchObject({ antes: { jogada: 'g8f6' }, cor: 'brancas', castigo: ['h5e5', 'f8e7', 'b1c3'], minha: true });
    const jogo = new Jogo(erro!.antes.fen);
    jogo.jogarUci('g8f6');
    expect(jogo.fen).toBe(erro!.fen);
  });

  it('os teus erros não contam, nem os dele quando já estava tudo decidido', () => {
    expect(errosDele(partida({ cor: 'pretas' }))).toEqual([]);
    const ganha = { ...partida().analise!, pontos: [900, 900, 900, 900, 2000, 2000, 2000] };
    const perdida = { ...partida().analise!, pontos: [0, 0, 0, -900, -300, -300, -300] };
    expect(errosDele(partida({ analise: ganha }))).toEqual([]);
    expect(errosDele(partida({ analise: perdida }))).toEqual([]);
    const { analise: _, ...semAnalise } = partida();
    expect(errosDele(semAnalise)).toEqual([]);
  });

  it('numa série entram até 3 das tuas, e as que já saíram ficam para o fim', async () => {
    const puzzles = await carregarPuzzles(500, 700);
    const minhas = Array.from({ length: 6 }, (_, i) => ({ ...errosDele(partida())[0]!, fen: `minha ${i}` }));
    const serie = umaSerie(minhas, puzzles, new Set(['minha 0', 'minha 1', 'minha 2']));
    expect(serie).toHaveLength(POR_SERIE);
    expect(serie.slice(0, 3).map((e) => e.fen).sort()).toEqual(['minha 3', 'minha 4', 'minha 5']);
    expect(serie.slice(3).every((e) => !e.minha)).toBe(true);
    expect(umaSerie([], [], new Set())).toEqual([]);
  });

  it('num puzzle, o erro é a primeira jogada e o castigo é a solução', async () => {
    for (const puzzle of (await carregarPuzzles(500, 700)).slice(0, 40)) {
      const { antes, fen, castigo, cor } = erroDoPuzzle(puzzle);
      expect([antes.fen, antes.jogada, ...castigo]).toEqual([puzzle.fen, ...puzzle.lances]);
      const jogo = new Jogo(fen);
      expect(jogo.vez).toBe(cor);
      expect(jogo.jogarUci(castigo[0]!)).toBeTruthy();
    }
  });
});

describe('ganha o que estava ganho', () => {
  it('dá a última posição em que era a tua vez e estavas a ganhar por muito', () => {
    const analise = { ...partida().analise!, pontos: [0, 0, 0, 0, 900, 900, 900] };
    const [posicao] = posicoesGanhas([partida({ analise })]);
    expect(posicao).toMatchObject({ id: 'abc', n: 4, material: 0, resultado: 'perdi' });
    expect(ateLa(partida(), 4).historico).toHaveLength(4);
    // A última posição da partida não conta: já não há nada para jogar a seguir.
    expect(posicoesGanhas([partida({ analise: { ...analise, pontos: [0, 0, 0, 0, 0, 0, 900] } })])).toEqual([]);
  });

  it('só as que não ganhaste, das mais recentes para as mais antigas', () => {
    const analise = { ...partida().analise!, pontos: [0, 0, 0, 0, 900, 900, 900] };
    const todas = Array.from({ length: 20 }, (_, i) => partida({ id: `p${i}`, quando: i, analise }));
    expect(posicoesGanhas([partida({ resultado: 'ganhei', analise })])).toEqual([]);
    expect(posicoesGanhas(todas).map((p) => p.id)).toEqual(Array.from({ length: MAX_GANHOS }, (_, i) => `p${19 - i}`));
  });

  it('o registo das vezes que ganhaste volta a abrir', () => {
    expect(lerRecordes({ [recordeDe('1x2y3z')]: 2 }).get('ganho-1x2y3z')).toBe(2);
  });
});

describe('posso comer?', () => {
  const ver = (fen: string, uci: string) => {
    const jogo = new Jogo(fen);
    const { possiveis } = jogo;
    const lance = possiveis.find((l) => l.uci === uci)!;
    const atacam = possiveis.filter((l) => l.para === lance.para).length;
    const captura = verCaptura(jogo, lance, atacam);
    expect(jogo.fen).toBe(fen);
    return captura;
  };

  it('uma peça sem defesa compensa sempre', () => {
    const captura = ver('6k1/8/8/4n3/8/8/8/4RK2 w - - 0 1', 'e1e5')!;
    expect(captura).toMatchObject({ compensa: true, ganho: 3, troca: ['e1e5'], atacam: 1, defendem: 0 });
    expect(explicarCaptura(captura)).toBe('Ninguém a defende: ganhas 3 pontos.');
  });

  it('a torre não come um cavalo defendido', () => {
    const captura = ver('6k1/8/3p4/4n3/8/8/8/4RK2 w - - 0 1', 'e1e5')!;
    expect(captura).toMatchObject({ compensa: false, ganho: -2, troca: ['e1e5', 'd6e5'] });
    expect(explicarCaptura(captura)).toBe(
      'Tu atacas essa casa 1 vez e ele defende-a 1 vez. Na troca toda, comes 3 pontos e ele come 5: perdes 2 pontos.',
    );
  });

  it('com duas torres na mesma coluna, a de trás também conta', () => {
    const captura = ver('3r2k1/8/3n4/8/8/8/3R4/3R2K1 w - - 0 1', 'd2d6')!;
    expect(captura).toMatchObject({ compensa: true, ganho: 3, troca: ['d2d6'], atacam: 1, defendem: 1 });
    expect(explicarCaptura(captura)).toContain('Atrás está outra peça tua');
  });

  it('trocas iguais, promoções e capturas com o rei não se perguntam', () => {
    expect(ver('3r2k1/8/8/8/8/8/8/3R2K1 w - - 0 1', 'd1d8')).toMatchObject({ compensa: true });
    expect(ver('3rr1k1/8/8/8/8/8/8/3R2K1 w - - 0 1', 'd1d8')).toBeNull();
    expect(ver('3r2k1/4P3/8/8/8/8/8/6K1 w - - 0 1', 'e7d8q')).toBeNull();
    expect(ver('6k1/8/8/8/8/8/6n1/6K1 w - - 0 1', 'g1g2')).toBeNull();
  });

  it('não pergunta se comer deixar outra peça tua por comer', () => {
    // A torre come o peão de a7, mas o bispo preto come a dama.
    expect(ver('6k1/p4b2/8/8/2Q5/8/8/R5K1 w - - 0 1', 'a1a7')).toBeNull();
  });

  it('nos puzzles, a solução nunca aparece como uma má captura', async () => {
    const puzzles: readonly Puzzle[] = (await carregarPuzzles(400, 900)).slice(0, 120);
    let quantas = 0;
    for (const puzzle of puzzles) {
      for (const captura of capturasDe(puzzle)) {
        quantas++;
        if (captura.uci === puzzle.lances[1]) expect(captura.compensa).toBe(true);
        expect(captura.ganho > 0).toBe(captura.compensa);
        expect(captura.troca[0]).toBe(captura.uci);
      }
    }
    expect(quantas).toBeGreaterThan(30);
  });

  it('numa ronda há das duas respostas, sem repetir posições', async () => {
    const capturas = new CapturasAoCalhas();
    const vistas = [];
    for (let i = 0; i < 16; i++) vistas.push(await capturas.proxima(600));
    expect(new Set(vistas.map((c) => c.fen)).size).toBe(16);
    const sim = vistas.filter((c) => c.compensa).length;
    expect(sim).toBeGreaterThan(0);
    expect(sim).toBeLessThan(16);
  });
});
