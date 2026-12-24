import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { erroDoPuzzle, errosDele, POR_SERIE, umaSerie, veSeOCastigo } from '../src/praticar/castigar.ts';
import { ateLa, MAX_GANHOS, posicoesGanhas, recordeDe } from '../src/praticar/ganhos.ts';
import { abrirCaptura, capturasDe, CapturasAoCalhas, explicarCaptura, verCaptura } from '../src/praticar/posso-comer.ts';
import type { PartidaGuardada } from '../src/partidas/partida-guardada.ts';
import { lerRecordes } from '../src/progresso/recordes.ts';
import { carregarPuzzles, COMECO_DAS_FAIXAS, type Puzzle } from '../src/puzzles/base.ts';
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

  it('das tuas partidas só entram erros com um castigo que se veja no tabuleiro', () => {
    const [erro] = errosDele(partida());
    expect(veSeOCastigo(erro!)).toBe(true);
    // Uma jogada calma: melhora a posição, mas não há nada para apontar.
    const calmo = { ...erro!, castigo: ['b1c3', 'b8c6', 'g1f3'] };
    expect(veSeOCastigo(calmo)).toBe(false);
    expect(umaSerie([calmo], [], new Set())).toEqual([]);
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
    // A mesma posição, com o número de jogadas a mudar para serem 6 diferentes.
    const [erro] = errosDele(partida());
    const minhas = Array.from({ length: 6 }, (_, i) => ({ ...erro!, fen: erro!.fen.replace(/\d+$/, String(i + 1)) }));
    const serie = umaSerie(minhas, puzzles, new Set(minhas.slice(0, 3).map((e) => e.fen)));
    expect(serie).toHaveLength(POR_SERIE);
    expect(serie.slice(0, 3).map((e) => e.fen).sort()).toEqual(minhas.slice(3).map((e) => e.fen));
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
    // Com muitas posições ganhas, os recordes dos jogos não se perdem.
    const muitas = Object.fromEntries(Array.from({ length: 600 }, (_, i) => [recordeDe(`p${i}`), 1]));
    const lidos = lerRecordes({ ...muitas, comer: 9, seguras: 4 });
    expect([lidos.size, lidos.get('comer'), lidos.get('seguras')]).toEqual([500, 9, 4]);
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
    expect(explicarCaptura(captura)).toBe('Ninguém pode comer de volta: ganhas 3 pontos.');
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
    expect(explicarCaptura(captura)).toContain('Se ele comer de volta, tu comes outra vez, com a torre de d1: ganhas 3 pontos.');
  });

  it('se quem come a seguir é o rei, diz que é o rei', () => {
    const captura = ver('5rk1/p1Q2Rp1/1p5p/3p4/7P/8/PP3K2/8 b - - 0 1', 'f8f7')!;
    expect(explicarCaptura(captura)).toContain('com o rei de g8');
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

  it('as perguntas guardadas abrem, cada uma no seu grupo', async () => {
    const escolhidas = JSON.parse(readFileSync(new URL('../src/praticar/capturas.json', import.meta.url), 'utf8')) as Record<string, Record<string, string>>;
    expect(Object.keys(escolhidas).map(Number)).toEqual(COMECO_DAS_FAIXAS);
    for (const [faixa, grupos] of Object.entries(escolhidas)) {
      const puzzles = await carregarPuzzles(Number(faixa), Number(faixa));
      for (const [grupo, codigos] of Object.entries(grupos)) {
        const lista = codigos.split(' ');
        expect(new Set(lista).size).toBe(lista.length);
        // Todas existem; abrir demora, por isso só se abre uma parte.
        for (const [i, codigo] of lista.entries()) {
          expect(puzzles.some((p) => codigo.startsWith(p.id)), codigo).toBe(true);
          if (i % 40 > 0) continue;
          const { compensa, defendem } = abrirCaptura(codigo, puzzles);
          expect(compensa ? (defendem === 0 ? 'facil' : 'boa') : 'ma', codigo).toBe(grupo);
        }
      }
    }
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
