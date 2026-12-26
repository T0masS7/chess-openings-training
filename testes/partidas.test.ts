import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Motor } from '../src/motor/motor.ts';
import { analisarPartida, errosDe, jogoDe, osPiores, reporAnalise } from '../src/partidas/analisar.ts';
import { buscarPartidas, lerJogos } from '../src/partidas/chess-com.ts';
import { FaltaSaberQuemEs, lerPartidas } from '../src/partidas/ler-partidas.ts';
import { MAX_PARTIDAS, MinhasPartidas } from '../src/partidas/minhas-partidas.ts';
import { encontros, oQueTeJogam } from '../src/partidas/o-que-te-jogam.ts';
import type { PartidaGuardada } from '../src/partidas/partida-guardada.ts';
import { nomeDeRever } from '../src/interface/fim-da-partida.ts';
import { motivoDoCastigo, motivoDoErro } from '../src/partidas/para-guardar.ts';
import { Revisao } from '../src/partidas/revisao.ts';
import { ondeHaResposta, saidaDoRepertorio } from '../src/partidas/saida.ts';
import { juntarSemPerder, MAX_ERROS, responderAoErro, type ErroGuardado } from '../src/progresso/erros.ts';
import { Progresso, type Armazem } from '../src/progresso/progresso.ts';
import { organizar, repertoriosPorAbertura } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { treinoDeHoje } from '../src/treino/hoje.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';
import { doLado } from '../src/vantagem/vantagem.ts';

/** Todos os nomes são inventados. */
const EU = 'JogadorInventado';
const aparelho = () => {
  const textos = new Map<string, string>();
  const armazem: Armazem = { ler: (c) => textos.get(c) ?? null, gravar: (c, t) => void textos.set(c, t) };
  return { textos, armazem };
};
const ARMADILHA = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#';

function pgn(jogadas: string, resultado: string, etiquetas: Record<string, string> = {}): string {
  const todas = { White: EU, Black: 'OutroInventado', Result: resultado, WhiteElo: '431', BlackElo: '455', ...etiquetas };
  return `${Object.entries(todas).map(([nome, valor]) => `[${nome} "${valor}"]`).join('\n')}\n\n${jogadas} ${resultado}\n\n`;
}
const ler = (texto: string) => lerPartidas(texto, { nome: EU }).partidas;
const [armadilha] = ler(pgn(ARMADILHA, '0-1', { EndDate: '2026.12.20', EndTime: '21:05:00 GMT+0000' })) as [PartidaGuardada];

describe('ler partidas de um PGN', () => {
  it('sabe de que lado jogaste, o resultado e o dia, e não guarda o nome do adversário', () => {
    expect(armadilha).toMatchObject({ cor: 'brancas', resultado: 'perdi', meuElo: 431, eloDele: 455 });
    expect(new Date(armadilha.quando).toISOString()).toBe('2026-12-20T21:05:00.000Z');
    expect(armadilha.lances.split(' ')).toHaveLength(14);
    expect(JSON.stringify(armadilha)).not.toMatch(/inventado/i);

    const [dePretas] = ler(pgn(ARMADILHA, '0-1', { White: 'Outro', Black: EU.toUpperCase() }));
    expect(dePretas).toMatchObject({ cor: 'pretas', resultado: 'ganhei', meuElo: 455, eloDele: 431 });
  });

  it('uma partida por acabar, outra variante ou uma muito curta ficam de fora, sem estragar as outras', () => {
    const texto = [
      pgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5', '*'),
      pgn(ARMADILHA, '0-1', { Variant: 'Chess960' }),
      pgn('1. e4 e5', '1-0'),
      pgn('1. e4 e5 2. Ke3 Nc6 3. Bc4 Bc5', '1-0'),
      pgn('1. d4 d5 2. Bf4 Nf6 3. e3 c5 { [%clk 0:09:55] }', '1/2-1/2'),
    ].join('');
    expect(lerPartidas(texto, { nome: EU })).toMatchObject({ partidas: [{ resultado: 'empatei' }], porAcabar: 1, ignoradas: 3 });
  });

  it('lê o relógio, se houver de todas as jogadas e o ritmo não for de dias', () => {
    const comRelogio = '1. e4 { [%clk 0:09:58.7] } e5 { [%clk 0:09:55] } 2. Nf3 { [%clk 0:09:50] } Nc6 { [%clk 0:09:40.1] } 3. Bc4 { [%clk 0:09:30] } Bc5 { [%clk 0:09:20] }';
    const [lida] = ler(pgn(comRelogio, '1-0', { TimeControl: '600' }));
    expect(lida).toMatchObject({ ritmo: '600', relogio: [5987, 5950, 5900, 5801, 5700, 5600] });
    const semUm = comRelogio.replace(' { [%clk 0:09:20] }', '');
    for (const [jogadas, ritmo] of [[comRelogio, '1/86400'], [semUm, '600'], [comRelogio, '-']] as const) {
      expect(ler(pgn(jogadas, '1-0', { TimeControl: ritmo }))[0]).not.toHaveProperty('relogio');
    }
  });

  it('guarda que veio do Lichess, porque os Elos de lá são de outra escala', () => {
    const [doLichess] = ler(pgn(ARMADILHA, '0-1', { Site: 'https://lichess.org/abcd1234' }));
    expect(doLichess).toMatchObject({ meuElo: 431, site: 'lichess' });
    expect(ler(pgn(ARMADILHA, '0-1', { Site: 'Chess.com', Link: 'https://www.chess.com/game/live/1' }))[0]).not.toHaveProperty('site');
    expect(ler(pgn(ARMADILHA, '0-1', { Site: 'http://exemplo.pt/lichess.org/' }))[0]).not.toHaveProperty('site');
  });

  it('uma partida de outras pessoas não estraga as tuas, e um texto qualquer não tem partidas', () => {
    const deOutros = pgn(ARMADILHA, '0-1', { White: 'Alguem' });
    expect(lerPartidas(deOutros + pgn(ARMADILHA, '0-1'), { nome: EU })).toMatchObject({ partidas: [{ cor: 'brancas' }], deOutros: 1, ignoradas: 0 });
    expect(lerPartidas('isto não é um PGN', { nome: EU })).toMatchObject({ partidas: [], porAcabar: 0, ignoradas: 0 });
  });

  it('se o nome não estiver no PGN, pede o lado', () => {
    expect(() => lerPartidas(pgn(ARMADILHA, '0-1'), { nome: 'ninguem' })).toThrow(FaltaSaberQuemEs);
    expect(lerPartidas(pgn(ARMADILHA, '0-1'), { nome: 'ninguem', cor: 'pretas' }).partidas).toMatchObject([{ cor: 'pretas' }]);
  });
});

describe('buscar ao Chess.com', () => {
  const jogo = (dados: object) => ({ rules: 'chess', end_time: 1, pgn: pgn(ARMADILHA, '0-1'), ...dados });
  function servidor(respostas: Record<string, unknown>) {
    const pedidos: string[] = [];
    const pedir = (url: string) => {
      pedidos.push(url);
      const corpo = respostas[url.slice(url.indexOf('/games/') + 7)];
      return Promise.resolve(new Response(JSON.stringify(corpo ?? {}), { status: corpo ? 200 : 404 }));
    };
    return { pedidos, pedir };
  }
  const mes = (qual: string) => `https://api.chess.com/pub/player/x/games/${qual}`;

  it('começa no mês mais novo e só leva partidas acabadas de xadrez normal', async () => {
    const { pedidos, pedir } = servidor({
      archives: { archives: ['2026/09', '2026/10', '2026/11', '2026/12'].map(mes) },
      '2026/12': { games: [jogo({}), jogo({ rules: 'chess960' }), jogo({ end_time: undefined }), null] },
      '2026/11': { games: [jogo({ pgn: pgn('1. d4 d5 2. Bf4 Nf6 3. e3 c5', '1-0') }), jogo({ pgn: 3 })] },
      '2026/10': { games: 'estragado' },
    });
    expect((await buscarPartidas(EU, undefined, pedir)).map((p) => p.resultado).sort()).toEqual(['ganhei', 'perdi']);
    expect(pedidos.map((u) => u.slice(u.indexOf('/games/')))).toEqual(
      ['archives', '2026/12', '2026/11', '2026/10'].map((q) => `/games/${q}`),
    );
    expect(pedidos.every((u) => u.startsWith('https://api.chess.com/pub/player/jogadorinventado/'))).toBe(true);
  });

  it('num mês com muitas partidas, só lê as mais novas que a app guarda', () => {
    const jogos = Array.from({ length: MAX_PARTIDAS + 30 }, (_, i) =>
      jogo({ end_time: i, pgn: pgn(ARMADILHA, '0-1', { WhiteElo: String(400 + i) }) }),
    );
    const elos = lerJogos(jogos, EU).map((p) => p.meuElo!);
    expect([elos.length, Math.max(...elos), Math.min(...elos)]).toEqual([MAX_PARTIDAS, 400 + MAX_PARTIDAS + 29, 430]);
  });

  it('explica o que correu mal numa frase simples', async () => {
    const responde = (status: number) => () => Promise.resolve(new Response('<html>', { status }));
    await expect(buscarPartidas('nome/estranho')).rejects.toThrow('não parece um nome');
    await expect(buscarPartidas(EU, undefined, responde(404))).rejects.toThrow('Não encontrei');
    await expect(buscarPartidas(EU, undefined, responde(403))).rejects.toThrow('cola o PGN');
    await expect(buscarPartidas(EU, undefined, responde(200))).rejects.toThrow('colar o PGN');
    await expect(buscarPartidas(EU, undefined, () => Promise.reject(new TypeError('rede')))).rejects.toThrow('internet');
  });
});

describe('as minhas partidas', () => {
  const partida = (n: number): PartidaGuardada => ({ ...armadilha, id: `p${n}`, quando: n });

  it('a mesma partida não entra duas vezes e ficam só as mais novas', () => {
    const { armazem } = aparelho();
    const minhas = new MinhasPartidas(armazem);
    expect(minhas.juntar([partida(1), partida(1), partida(2)])).toBe(2);
    expect(minhas.juntar([partida(2)])).toBe(0);
    expect(minhas.juntar(Array.from({ length: MAX_PARTIDAS }, (_, i) => partida(i + 3)))).toBe(MAX_PARTIDAS);
    expect(new MinhasPartidas(armazem).todas.map((p) => p.quando)).toEqual(
      Array.from({ length: MAX_PARTIDAS }, (_, i) => MAX_PARTIDAS + 2 - i),
    );
  });

  it('importar outra vez junta o relógio às que já tens, sem perder a análise', () => {
    const { armazem } = aparelho();
    const minhas = new MinhasPartidas(armazem);
    minhas.juntar([armadilha]);
    const analise = { pontos: Array.from({ length: 15 }, () => 0), melhores: Array.from({ length: 15 }, () => '-').join(' ') };
    minhas.atualizar(armadilha.id, { analise, erros: 1, vistos: 1 });
    const relogio = Array.from({ length: 14 }, (_, i) => 6000 - i);
    expect(minhas.juntar([{ ...armadilha, relogio, ritmo: '600' }])).toBe(0);
    expect(new MinhasPartidas(armazem).todas).toEqual([{ ...armadilha, analise, erros: 1, vistos: 1, relogio, ritmo: '600' }]);
    // Um PGN sem relógio não apaga o que lá está.
    minhas.juntar([armadilha]);
    expect(minhas.todas[0]).toMatchObject({ relogio, ritmo: '600' });
  });

  it('um campo novo estragado sai sozinho', () => {
    const { armazem, textos } = aparelho();
    const minhas = new MinhasPartidas(armazem);
    minhas.juntar([armadilha]);
    const estragada = { ...armadilha, relogio: [1, 2], ritmo: 'depressa', oportunidades: -1, desde: 'x', comAjuda: 'sim', site: 'outro' };
    textos.set('treino-de-aberturas.partidas', JSON.stringify({ versao: 1, nome: '', partidas: [estragada] }));
    expect(new MinhasPartidas(armazem).todas).toEqual([armadilha]);
  });

  it('as partidas contra o bot ficam noutra lista, só as últimas 20', () => {
    const { armazem } = aparelho();
    const bot = MinhasPartidas.contraOBot(armazem);
    bot.juntar(Array.from({ length: 25 }, (_, i) => ({ ...armadilha, id: `b${i}`, quando: i, comAjuda: true as const, desde: 4 })));
    expect(MinhasPartidas.contraOBot(armazem).todas.map((p) => p.quando)).toEqual(Array.from({ length: 20 }, (_, i) => 24 - i));
    expect(bot.todas[0]).toMatchObject({ comAjuda: true, desde: 4 });
    expect(new MinhasPartidas(armazem).todas).toEqual([]);
  });

  it('o nome e as partidas não vão no progresso exportado, e podem apagar-se', () => {
    const { textos, armazem } = aparelho();
    const [progresso, minhas] = [new Progresso(armazem), new MinhasPartidas(armazem)];
    minhas.chamar(EU);
    minhas.juntar([armadilha]);
    progresso.guardarErros([{ fen: 'k7/8/8/8/8/8/8/K7 w - - 0 1', jogada: 'a1b1' }], 0);
    expect(progresso.exportar()).not.toMatch(/inventado|e2e4/i);
    minhas.esquecer();
    expect([...textos.values()].join()).not.toMatch(/inventado|e2e4/i);
  });

  it('não apaga o que outra janela gravou, e uma partida estragada sai sozinha', () => {
    const { textos, armazem } = aparelho();
    const [uma, outra] = [new MinhasPartidas(armazem), new MinhasPartidas(armazem)];
    uma.juntar([partida(1)]);
    outra.juntar([partida(2)]);
    expect(new MinhasPartidas(armazem).todas).toHaveLength(2);

    const chave = 'treino-de-aberturas.partidas';
    const dados = JSON.parse(textos.get(chave)!);
    dados.partidas[0].lances = 'e2e4 <b>';
    dados.partidas[1].analise = { pontos: [1], melhores: '-' };
    textos.set(chave, JSON.stringify(dados));
    expect(new MinhasPartidas(armazem).todas).toEqual([partida(1)]);
    textos.set(chave, '{estragado');
    expect(new MinhasPartidas(armazem).todas).toEqual([]);
  });

  it('as sequências do motor ficam guardadas; estragadas, só saem elas', () => {
    const { textos, armazem } = aparelho();
    const minhas = new MinhasPartidas(armazem);
    minhas.juntar([armadilha]);
    const analise = { pontos: Array.from({ length: 15 }, () => 0), melhores: Array.from({ length: 15 }, () => '-').join(' ') };
    minhas.atualizar(armadilha.id, { analise: { ...analise, sequencias: { 6: 'f3d4 e5d4' } }, erros: 1, vistos: 0 });
    expect(new MinhasPartidas(armazem).achar(armadilha.id)?.analise).toEqual({ ...analise, sequencias: { 6: 'f3d4 e5d4' } });

    const [chave, texto] = [...textos][0]!;
    for (const estragada of ['"isto não"', '{"6":"f3d4 e5"}', '{"6":7}', '7']) {
      textos.set(chave, texto.replace('{"6":"f3d4 e5d4"}', estragada));
      expect(new MinhasPartidas(armazem).achar(armadilha.id)).toMatchObject({ analise, erros: 1 });
      expect(new MinhasPartidas(armazem).achar(armadilha.id)?.analise?.sequencias).toBeUndefined();
    }
  });

  it('sem espaço, avisa e fica como estava', () => {
    const minhas = new MinhasPartidas({
      ler: () => null,
      gravar: () => {
        throw new Error('cheio');
      },
    });
    expect(minhas.juntar([armadilha])).toBeNull();
    expect(minhas.todas).toEqual([]);
  });
});

/** Um motor a fingir: quanto vale cada posição da armadilha, do lado das brancas. */
const VALE = [30, 30, 30, 30, 30, 30, 200, -150, -150, -700, -700, -900, -900, -99_999];
const MELHORES = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'f3d4', 'd8g5', 'c4f7', 'd4f3', 'd2d3', 'g2e4', 'd1e2', 'd4f3'];
/** O que o motor via a seguir em duas delas: depois de 4.Cxe5 e depois de 5.Cxf7. */
const VARIANTES: Record<number, string[]> = { 7: ['d8g5', 'e5f7', 'g5g2', 'h1f1', 'g2e4', 'c4e2', 'd4f3'], 9: ['g5g2', 'h1f1', 'g2e4', 'c4e2', 'd4f3'] };
const motorFalso = () =>
  ({
    analisar: ({ lances }: { lances: string[] }, sinal?: AbortSignal) => {
      sinal?.throwIfAborted();
      const n = lances.length;
      const pontos = doLado(VALE[n]!, n % 2 === 0 ? 'brancas' : 'pretas');
      return Promise.resolve([{ uci: MELHORES[n]!, pontos, variante: VARIANTES[n] ?? [MELHORES[n]!] }]);
    },
  }) as unknown as Motor;
const semTeoria = () => false;

describe('rever uma partida', () => {
  async function analisada(doRepertorio: (chave: string, uci: string) => boolean = semTeoria) {
    const { armazem } = aparelho();
    const [progresso, minhas] = [new Progresso(armazem), new MinhasPartidas(armazem)];
    minhas.juntar([armadilha]);
    const [jogo, avaliacoes, passos] = [jogoDe(armadilha), new Avaliacoes(), [] as number[]];
    const analise = await analisarPartida({
      motor: motorFalso,
      jogo,
      cor: 'brancas',
      doRepertorio,
      avaliacoes,
      aoAvancar: (feito) => passos.push(feito),
    });
    const abrir = (partida = minhas.todas[0]!) =>
      new Revisao({ partida, avaliacoes: reporAnalise(jogo, analise), doRepertorio, minhas, progresso });
    return { progresso, minhas, analise, passos, jogo, avaliacoes, abrir };
  }

  it('encontra os erros a sério, e a barra de avanço chega ao fim', async () => {
    const { analise, passos, jogo, avaliacoes } = await analisada();
    expect(errosDe(jogo, 'brancas', avaliacoes, semTeoria).map(({ n, efeito }) => [n, efeito])).toEqual([
      [7, 'erro-grave'],
      [9, 'erro-grave'],
    ]);
    expect(analise.pontos).toHaveLength(15);
    expect(analise.melhores.split(' ')).toHaveLength(15);
    expect(passos).toEqual([...passos].sort((a, b) => a - b));
    expect(passos.at(-1)).toBeCloseTo(1);
  });

  it('vê com calma os teus erros, os dele e a tua resposta, e guarda o que vinha a seguir', async () => {
    const vistas: number[] = [];
    const motor = () =>
      ({
        analisar: (pedido: { lances: string[]; profundidade: number }) => {
          if (pedido.profundidade > 12) vistas.push(pedido.lances.length);
          return motorFalso().analisar(pedido as never);
        },
      }) as unknown as Motor;
    const jogo = jogoDe(armadilha);
    const pedido = { motor, jogo, cor: 'brancas' as const, doRepertorio: semTeoria, avaliacoes: new Avaliacoes() };
    const { sequencias } = await analisarPartida(pedido);
    // Ele errou na 6.ª (3...Cd4) e tu na 7.ª e na 9.ª.
    expect(vistas).toEqual([5, 6, 7, 8, 9]);
    expect(sequencias).toMatchObject({ 6: 'f3d4', 7: VARIANTES[7]!.join(' '), 9: VARIANTES[9]!.join(' ') });
    // Uma partida já analisada na 6.2 não as tem, e abre na mesma.
    const { pontos, melhores } = await analisarPartida({ ...pedido, avaliacoes: new Avaliacoes() });
    expect(reporAnalise(jogo, { pontos, melhores }).ler(jogo.chaves[7]!)).toMatchObject({ pontos: -150 });
  });

  it('os tipos de erro ficam no dia em que jogaste, e não contam como treino', async () => {
    const { abrir, analise, progresso } = await analisada();
    abrir().guardar(analise);
    const { falhas, ...treino } = progresso.diario.get('2026-12-20')!;
    expect(falhas).toEqual({ partidas: 1, mate: 2 });
    expect(treino).toEqual({ linhas: 0, puzzles: 0, erros: 0 });
  });

  it('uma jogada do repertório nunca é um erro', async () => {
    const { abrir } = await analisada((_, uci) => uci === 'f3e5');
    expect(abrir().erros.map(({ n }) => n)).toEqual([9]);
  });

  it('pára em cada erro até achares melhor, e guarda até onde foste', async () => {
    const { abrir, analise, minhas, progresso } = await analisada();
    const revisao = abrir();
    revisao.guardar(analise);
    expect(progresso.errosPorRever()).toHaveLength(2);
    expect(minhas.todas[0]).toMatchObject({ erros: 2, vistos: 0 });

    expect(revisao.jogo.historico).toHaveLength(6);
    expect(revisao.tentar('f3', 'e5')).toMatchObject({ san: 'Nxe5' });
    expect(revisao.serve).toBe(false);
    revisao.repetir();
    expect(revisao.tentativa).toBeUndefined();
    revisao.comAjuda = true;
    revisao.tentar('h2', 'h4');
    expect(revisao.serve).toBe(false); // Ainda sem contas.
    revisao.acertar();
    revisao.seguinte();
    expect([revisao.atual, revisao.acabou, revisao.erro!.n, revisao.comAjuda]).toEqual([1, false, 9, false]);

    // Sais a meio e voltas: continuas no segundo erro.
    const outraVez = abrir();
    expect(outraVez.atual).toBe(1);
    outraVez.tentar('c4', 'f7');
    expect(outraVez.serve).toBe(false);
    outraVez.acertar();
    outraVez.seguinte();
    expect([outraVez.acabou, outraVez.aPrimeira]).toEqual([true, 1]);
    expect(minhas.todas[0]).toMatchObject({ erros: 2, vistos: 2 });
    // Com ajuda volta amanhã; à primeira, daqui a 3 dias.
    expect(progresso.errosPorRever(Date.now() + 86_400_000)).toHaveLength(1);

    outraVez.recomecar();
    outraVez.acertar();
    expect(progresso.errosGuardados.aprendidos).toBe(0);
  });

  it('a resposta de um erro por resolver está escondida, também nas sequências que lá chegam', async () => {
    const { abrir, jogo } = await analisada();
    const revisao = abrir();
    expect([6, 7, 8, 9].map((n) => revisao.respostaEscondida(n))).toEqual([false, true, false, true]);
    const ate = (n: number) => jogo.vista(n).fen;
    // Antes do primeiro erro, é a própria resposta: não sobra nada. Uma sequência que segue a partida para lá, mas não a mostra.
    expect(revisao.semRespostas(ate(6), ['e1g1', 'd4f3'])).toEqual([]);
    const daPartida = jogo.historico.map(({ uci }) => uci);
    expect(revisao.semRespostas(ate(4), [...daPartida.slice(4, 6), 'e1g1'])).toEqual(daPartida.slice(4, 6));
    // Por outro caminho não se chega lá, e vê-se toda.
    expect(revisao.semRespostas(ate(4), ['d2d3', 'g8f6', 'e1g1'])).toEqual(['d2d3', 'g8f6', 'e1g1']);
    revisao.desistirDe(7);
    expect(revisao.respostaEscondida(7)).toBe(false);
    expect(revisao.semRespostas(ate(6), ['e1g1', 'd4f3'])).toEqual(['e1g1', 'd4f3']);
  });

  it('a mesma posição, noutra jogada, também esconde a resposta; e sabe-se qual é o último erro', async () => {
    const { abrir, jogo } = await analisada();
    const revisao = abrir();
    expect([6, 8].map((i) => revisao.escondidaEm(jogo.chaves[i]!))).toEqual([true, true]);
    expect(revisao.escondidaEm(jogo.chaves[4]!)).toBe(false);
    // Começas pelo segundo: depois de o resolver, ainda falta o primeiro.
    revisao.irAoErro(9);
    revisao.acertar();
    expect([revisao.eOUltimo, revisao.escondidaEm(jogo.chaves[8]!)]).toEqual([false, false]);
    revisao.seguinte();
    revisao.acertar();
    expect([revisao.erro!.n, revisao.eOUltimo]).toEqual([7, true]);
    // Ao rever outra vez, vão por ordem.
    revisao.recomecar();
    expect(revisao.eOUltimo).toBe(false);
    revisao.seguinte();
    expect(revisao.eOUltimo).toBe(true);
  });

  it('podes resolver os erros por outra ordem, e fica guardado quais já viste', async () => {
    const { abrir, minhas, progresso, analise } = await analisada();
    const revisao = abrir();
    revisao.guardar(analise);
    revisao.irAoErro(9);
    expect(revisao.erro!.n).toBe(9);
    revisao.acertar();
    revisao.acertar(); // Não conta duas vezes.
    expect([revisao.resolvidos, revisao.porResolver]).toEqual([1, 1]);
    expect(minhas.todas[0]).toMatchObject({ vistos: 1, resolvidos: [1] });
    revisao.seguinte();
    expect([revisao.erro!.n, revisao.acabou]).toEqual([7, false]);

    const outraVez = abrir();
    expect([outraVez.erro!.n, outraVez.respostaEscondida(9), outraVez.respostaEscondida(7)]).toEqual([7, false, true]);
    outraVez.desistirDe(7);
    outraVez.seguinte();
    expect([outraVez.acabou, outraVez.porResolver, outraVez.aPrimeira]).toEqual([true, 0, 0]);
    // Está tudo visto: volta a bastar o número. Numa versão antiga da app, também abre como revista.
    expect(JSON.parse(JSON.stringify(minhas.todas[0]))).not.toHaveProperty('resolvidos');
    expect(minhas.todas[0]).toMatchObject({ vistos: 2, erros: 2 });
    expect(progresso.errosPorRever(Date.now() + 86_400_000)).toHaveLength(1);
  });

  it('se a lista dos erros já vistos estiver estragada, a partida abre na mesma', () => {
    const { armazem } = aparelho();
    const chave = 'treino-de-aberturas.partidas';
    const com = (resolvidos: unknown) => {
      armazem.gravar(chave, JSON.stringify({ versao: 1, nome: '', partidas: [{ ...armadilha, erros: 2, vistos: 1, resolvidos }] }));
      return new MinhasPartidas(armazem).todas[0]!.resolvidos;
    };
    expect([com([1]), com([1, 2]), com('1'), com([-1])]).toEqual([[1], undefined, undefined, undefined]);
  });

  it('numa partida que começou a meio, os erros de antes não contam outra vez', async () => {
    const { jogo, analise, minhas, progresso } = await analisada();
    const avaliacoes = reporAnalise(jogo, analise);
    const erros = (desde?: number) =>
      new Revisao({ partida: { ...armadilha, ...(desde && { desde }) }, avaliacoes, doRepertorio: semTeoria, minhas, progresso }).erros.map(({ n }) => n);
    expect([erros(), erros(6), erros(7), erros(10)]).toEqual([[7, 9], [7, 9], [9], []]);
    // Um erro já aprendido fica como estava.
    const aMeio = new Revisao({ partida: { ...armadilha, desde: 10 }, avaliacoes, doRepertorio: semTeoria, minhas, progresso });
    aMeio.guardar(analise);
    expect([progresso.errosGuardados.total, Object.keys(progresso.diario).length]).toEqual([0, 0]);
  });

  it('se os erros mudaram desde a última vez, recomeça; se já estava revista, continua revista', async () => {
    const { jogo, analise, minhas, progresso } = await analisada();
    const avaliacoes = reporAnalise(jogo, analise);
    const em = (vistos: number, erros: number) =>
      new Revisao({ partida: { ...armadilha, vistos, erros }, avaliacoes, doRepertorio: semTeoria, minhas, progresso }).atual;
    expect([em(1, 2), em(1, 3), em(3, 3)]).toEqual([1, 0, 2]);
  });

  it('com a posição avaliada, aceita qualquer jogada boa', async () => {
    const { analise, jogo, minhas, progresso } = await analisada();
    const avaliacoes = reporAnalise(jogo, analise);
    const revisao = new Revisao({ partida: armadilha, avaliacoes, doRepertorio: semTeoria, minhas, progresso });
    revisao.tentar('e1', 'g1');
    avaliacoes.guardar(revisao.jogo.chave, { pontos: 180 });
    expect(revisao.serve).toBe(true);
    revisao.repetir();
    revisao.tentar('a2', 'a3');
    avaliacoes.guardar(revisao.jogo.chave, { pontos: -200 });
    expect(revisao.serve).toBe(false);
  });

  it('com a partida já decidida, uma jogada que perde muito também serve: não é um erro', async () => {
    const { analise, jogo, minhas, progresso } = await analisada();
    const avaliacoes = reporAnalise(jogo, analise);
    const revisao = new Revisao({ partida: armadilha, avaliacoes, doRepertorio: semTeoria, minhas, progresso });
    avaliacoes.guardar(revisao.jogo.chave, { pontos: 1300 });
    revisao.tentar('e1', 'g1');
    avaliacoes.guardar(revisao.jogo.chave, { pontos: 900 });
    expect(revisao.serve).toBe(true);
  });

  it('até duas oportunidades perdidas vão também para os meus erros; nas partidas antigas, só se quiseres', () => {
    // 1.e4 e5?? 2.Cf3?? Cc6?? 3.Bc4?? Cd4?? 4.Cxe5??: ele dá-te tudo e tu devolves, três vezes.
    const jogo = jogoDe(armadilha);
    const pontos = [30, 30, 260, 30, 240, 30, 250, 30, 30, 30, 30, 30, 30, 30, 30];
    const analise = { pontos, melhores: pontos.map(() => '-').join(' ') };
    const { armazem } = aparelho();
    const [progresso, minhas] = [new Progresso(armazem), new MinhasPartidas(armazem)];
    minhas.juntar([armadilha]);
    const comum = { avaliacoes: reporAnalise(jogo, analise), doRepertorio: semTeoria, minhas, progresso };
    const antiga = new Revisao({ ...comum, partida: { ...armadilha, analise } });
    expect([antiga.erros.length, antiga.piores, antiga.oportunidadesPorGuardar]).toEqual([3, 3, 0]);

    // Com perdas mais pequenas não há erros graves: só contam as oportunidades.
    const leves = pontos.map((p) => (p > 100 ? 160 : p));
    const outra = { ...comum, avaliacoes: reporAnalise(jogo, { ...analise, pontos: leves }) };
    const revisao = new Revisao({ ...outra, partida: { ...armadilha, analise } });
    expect([revisao.erros.length, revisao.piores, revisao.oportunidadesPorGuardar]).toEqual([3, 0, 2]);
    revisao.guardarOportunidades();
    expect([revisao.piores, revisao.oportunidadesPorGuardar]).toEqual([2, 0]);
    expect(progresso.errosPorRever()).toMatchObject([{ oportunidade: true }, { oportunidade: true }]);
    expect(new Progresso(armazem).errosPorRever()).toMatchObject([{ oportunidade: true }, { oportunidade: true }]);
    expect(new MinhasPartidas(armazem).achar(armadilha.id)).toMatchObject({ oportunidades: 2 });
  });

  it('acabada de analisar, a partida não volta a pedir para guardar as oportunidades', () => {
    const jogo = jogoDe(armadilha);
    const pontos = [30, 30, 160, 30, 160, 30, 160, 30, 30, 30, 30, 30, 30, 30, 30];
    const analise = { pontos, melhores: pontos.map(() => '-').join(' ') };
    const { armazem } = aparelho();
    const [progresso, minhas] = [new Progresso(armazem), new MinhasPartidas(armazem)];
    minhas.juntar([armadilha]);
    const partida = { ...armadilha };
    const revisao = new Revisao({ partida, avaliacoes: reporAnalise(jogo, analise), doRepertorio: semTeoria, minhas, progresso });
    revisao.guardar(analise);
    expect([revisao.piores, revisao.oportunidadesPorGuardar]).toEqual([2, 0]);
  });

  it('uma repetição no fim não estraga as contas das posições iguais de trás', () => {
    const jogo = jogoDe({ lances: 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8' });
    expect(jogo.fim?.motivo).toBe('repeticao');
    const avaliacoes = reporAnalise(jogo, { pontos: [500, 500, 500, 500, 500, 500, 500, 500, 0], melhores: '- - - - - - - - -' });
    expect(avaliacoes.ler(jogo.chaves[0]!)?.pontos).toBe(500);
  });

  it('sem um castigo claro, diz o que a melhor jogada ganhava; retomar uma peça não é ganhá-la', () => {
    const jogo = jogoDe({ lances: 'e2e4 e7e5 g1f3 d8h4 b1c3' });
    const [erro] = [{ n: 5, lance: jogo.historico[4]! }];
    const analise = (melhor: string) => ({ pontos: [], melhores: '', sequencias: { 4: melhor } });
    expect(motivoDoErro(jogo, erro, analise('f3h4 b8c6'))).toMatchObject({ tipo: 'peca-solta', frase: expect.stringMatching(/^Melhor era Cxh4\. /) });
    const troca = jogoDe({ lances: 'e2e4 e7e5 d2d4 e5d4 g1f3' });
    // Num erro por resolver só se usa o castigo, e esse não diz o que era melhor.
    expect(motivoDoCastigo(jogo, erro, analise('f3h4 b8c6'))).toBeNull();
    expect(motivoDoErro(troca, { n: 5, lance: troca.historico[4]! }, analise('d1d4 b8c6 d4d1'))).toBeNull();
  });

  it('o botão grande do resumo diz onde vais na revisão', () => {
    const nome = (quantos: number, resolvidos: number) => nomeDeRever({ erros: Array(quantos).fill({}), resolvidos, porResolver: quantos - resolvidos });
    expect([nome(0, 0), nome(1, 0), nome(3, 0)]).toEqual([null, 'Rever o meu erro', 'Rever os meus erros (3)']);
    expect([nome(5, 2), nome(5, 5)]).toEqual(['Continuar a rever (2 de 5)', 'Rever outra vez']);
  });

  it('só os três erros graves que mais custaram vão para os meus erros', () => {
    const erro = (n: number, depois: number, efeito: 'erro' | 'erro-grave') => ({
      ...{ n, lance: jogoDe(armadilha).historico[0]!, antes: 0, depois, efeito, classe: efeito },
    });
    const erros = [erro(1, -300, 'erro-grave'), erro(3, -200, 'erro'), erro(5, -900, 'erro-grave'), erro(7, -350, 'erro-grave'), erro(9, -500, 'erro-grave')];
    expect(osPiores(erros).map(({ n }) => n)).toEqual([5, 9, 7]);
  });
});

describe('juntar erros sem perder os que já lá estão', () => {
  const erro = (i: number, seguidos = 0): ErroGuardado => ({ fen: `fen${i} w - -`, jogada: 'e2e4', seguidos, volta: 0 });
  const cheio = (seguidos: number) => Array.from({ length: MAX_ERROS }, (_, i) => erro(i, i === 5 ? seguidos : 0));

  it('rever outra vez uma partida antiga não faz esquecer o que já aprendeste; errar de novo, sim', () => {
    const agora = Date.now();
    const sabido = responderAoErro(responderAoErro(erro(1), true, agora), true, agora);
    const ontem = agora - 86_400_000;
    expect(juntarSemPerder([sabido], [erro(1)], ontem, agora)).toEqual([sabido]);
    const amanha = agora + 86_400_000;
    expect(juntarSemPerder([sabido], [erro(1)], amanha, amanha)).toMatchObject([{ seguidos: 0 }]);
  });

  it('com a lista cheia, só entram no lugar dos que já aprendeste', () => {
    expect(juntarSemPerder(cheio(0), [erro(999)], 1, 1)).toEqual(cheio(0));
    const depois = juntarSemPerder(cheio(2), [erro(998), erro(999)], 1, 1).map((e) => e.fen);
    expect(depois).toHaveLength(MAX_ERROS);
    expect([depois.includes('fen5 w - -'), depois.includes('fen998 w - -'), depois.includes('fen999 w - -')]).toEqual([false, true, false]);
  });
});

const abrir = (f: string) =>
  organizar(lerAbertura(readFileSync(new URL(`../aberturas/${f}`, import.meta.url), 'utf8'), f));
const aberturas = ['caro-kann.pgn', 'london.pgn', 'slav.pgn'].flatMap(abrir);
const repertorios = repertoriosPorAbertura(aberturas);
const [caro, london] = aberturas.map((a) => a.linhas);
const deLances = (cor: PartidaGuardada['cor'], ...sans: string[]): PartidaGuardada => {
  const jogo = jogoDe({ lances: '' });
  for (const san of sans) if (!jogo.jogarSan(san)) throw new Error(`${san} não é legal.`);
  return { ...armadilha, cor, lances: jogo.historico.map((l) => l.uci).join(' ') };
};
const sair = (partida: PartidaGuardada) => saidaDoRepertorio(jogoDe(partida), partida.cor, repertorios);

describe('onde saíste do repertório', () => {
  it('diz quem saiu e o que a tua linha jogava', () => {
    const tu = sair(deLances('pretas', 'e4', 'c6', 'd4', 'd5', 'e5', 'h6'))!;
    expect(tu).toMatchObject({ n: 5, quem: 'tu', lance: { san: 'h6' }, linha: { cor: 'pretas' } });
    expect(tu.esperadas.map((j) => j.san)).toContain('Bf5');
    expect(sair(deLances('brancas', 'd4', 'a5', 'Bf4'))).toMatchObject({ n: 1, quem: 'adversario', lance: { san: 'a5' } });
  });

  it('trocar a ordem das jogadas não é sair, e seguir a linha até ao fim também não', () => {
    const linha = caro!.find((l) => l.jogadas.length > 10)!;
    const toda = linha.jogadas.map((j) => j.san);
    expect(sair(deLances('pretas', ...toda))).toMatchObject({ n: toda.length, quem: null });
    expect(sair(deLances('pretas', 'd4', 'c6', 'e4', 'd5', 'e5', 'Bf5'))).toMatchObject({ quem: null });
  });

  it('diz onde se treina a resposta dele: na mesma abertura ou noutro grupo', () => {
    const [italiana, outras] = ['italian.pgn', 'e4-2cf3.pgn'].map(abrir);
    const todas = repertoriosPorAbertura([...italiana!, ...outras!]);
    const [mesma, grupo] = [italiana![0]!.nome, outras![0]!.nome];
    const { chave } = jogoDe({ lances: 'e2e4 e7e5 g1f3' });
    expect(ondeHaResposta(todas, 'brancas', chave, 'b8c6', mesma)).toEqual({ abertura: mesma, nivel: 400 });
    expect(ondeHaResposta(todas, 'brancas', chave, 'd7d6', mesma)).toEqual({ abertura: grupo, nivel: 400 });
    expect(ondeHaResposta(todas, 'brancas', chave, 'a7a6', mesma)).toBeNull();
    expect(ondeHaResposta(todas, 'pretas', chave, 'b8c6', mesma)).toBeNull();
  });

  it('se nenhuma abertura apareceu, não inventa', () => {
    expect(sair(deLances('brancas', 'e4', 'e5', 'Nf3'))).toBeNull();
    expect(sair(deLances('pretas', 'd4', 'g6', 'c4'))).toBeNull();
  });
});

describe('o que te jogam', () => {
  const partidas = [
    deLances('brancas', 'd4', 'd5', 'Bf4'),
    deLances('brancas', 'd4', 'd5', 'c4'),
    deLances('brancas', 'd4', 'Nf6', 'Bf4'),
    deLances('pretas', 'e4', 'e5'),
  ];

  it('conta as respostas de cada lado, da mais comum para a mais rara', () => {
    expect(oQueTeJogam(partidas)).toEqual([
      { cor: 'brancas', depoisDe: 'd2d4', partidas: 3, respostas: [{ uci: 'd7d5', vezes: 2 }, { uci: 'g8f6', vezes: 1 }] },
      { cor: 'pretas', partidas: 1, respostas: [{ uci: 'e2e4', vezes: 1 }] },
    ]);
  });

  it('a linha que te apareceu nas partidas é a primeira a entrar no treino de hoje, mesmo que seja rara', () => {
    const rara = london!.filter((l) => l.frequencia).sort((a, b) => a.frequencia!.percentagem - b.frequencia!.percentagem)[0]!;
    const minha = { cor: rara.cor, lances: rara.jogadas.map((j) => j.uci).join(' ') };
    const vezes = encontros([minha, minha], [...caro!, ...london!]);
    expect(vezes.get(rara.id)).toBe(2);
    const progresso = new Progresso(aparelho().armazem);
    const nova = (passos: ReturnType<typeof treinoDeHoje>) => passos.find((p) => p.tipo === 'nova');
    expect(nova(treinoDeHoje(aberturas, progresso))).not.toMatchObject({ linha: { id: rara.id } });
    const primeira = nova(treinoDeHoje(aberturas, progresso, { encontros: vezes }));
    expect(primeira).toMatchObject({ vezes: 2, linha: { cor: 'brancas' } });
    expect(vezes.get((primeira as { linha: { id: string } }).linha.id)).toBe(2);
  });
});
