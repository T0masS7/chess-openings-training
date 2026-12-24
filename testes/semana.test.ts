import { describe, expect, it } from 'vitest';
import type { PartidaGuardada } from '../src/partidas/partida-guardada.ts';
import { dizerOTempo, temposDe, tempoNosErros } from '../src/partidas/tempo.ts';
import type { Diario } from '../src/progresso/diario.ts';
import { nomeDoDia } from '../src/progresso/diario.ts';
import { daquiA } from '../src/progresso/erros.ts';
import { ondeFalhas, resumoDaSemana, type Contas, type PedidoDaSemana } from '../src/progresso/semana.ts';

describe('tempo para pensar', () => {
  /** 10 minutos: as brancas gastam 3 segundos em cada jogada, e as pretas 20. */
  const relogio = [5970, 5800, 5940, 5600, 5910, 5400, 5880, 5200];

  it('conta o que se gastou em cada jogada', () => {
    expect(temposDe({ relogio, ritmo: '600' })!.slice(0, 4)).toEqual([
      { gastou: 3, tinha: 600 },
      { gastou: 20, tinha: 600 },
      { gastou: 3, tinha: 597 },
      { gastou: 20, tinha: 580 },
    ]);
    // Com 2 segundos a mais por jogada, gastou-se mais do que o relógio mostra.
    expect(temposDe({ relogio: [1800, 1750], ritmo: '180+2' })).toEqual([{ gastou: 2, tinha: 180 }, { gastou: 7, tinha: 180 }]);
  });

  it('diz se os erros foram à pressa', () => {
    const contas = tempoNosErros({ relogio, ritmo: '600' }, [3, 5, 7])!;
    expect(contas).toMatchObject({ erros: 3, aPressa: 3, semTempo: 0, limite: 5 });
    expect(dizerOTempo(contas).frase).toBe('Jogaste 3 dos teus 3 erros em menos de 5 segundos, e ainda tinhas tempo.');
  });

  it('com o tempo a acabar, a culpa é do relógio', () => {
    const contas = tempoNosErros({ relogio: [500, 5000, 480, 4900, 460, 4800], ritmo: '600' }, [3, 5])!;
    expect(contas).toMatchObject({ aPressa: 0, semTempo: 2 });
    expect(dizerOTempo(contas).frase).toContain('com o tempo quase a acabar');
  });

  it('se pensaste, diz que não foi por pressa', () => {
    const contas = tempoNosErros({ relogio, ritmo: '600' }, [2, 4])!;
    expect(dizerOTempo(contas).frase).toBe('Não foi por pressa: nos teus 2 erros pensaste, em média, 20 segundos.');
  });

  it('com erros de todos os tipos, não esconde os rápidos numa média', () => {
    // 2 à pressa, 2 sem tempo e 1 a pensar 400 segundos.
    const relogio = [5970, 0, 5940, 0, 1940, 0, 590, 0, 500, 0, 400, 0];
    const contas = tempoNosErros({ relogio, ritmo: '600' }, [1, 3, 5, 9, 11])!;
    expect(contas).toMatchObject({ erros: 5, aPressa: 2, semTempo: 2, media: 400 });
    expect(dizerOTempo(contas).frase).toBe(
      'Dos teus 5 erros, 2 foram à pressa e 2 foram com o tempo quase a acabar. No outro pensaste, em média, 400 segundos.',
    );
    expect(dizerOTempo({ erros: 5, aPressa: 1, semTempo: 0, limite: 5, media: 30 })).toEqual({
      frase: 'Dos teus 5 erros, 1 foi à pressa. Nos outros pensaste, em média, 30 segundos.',
      conselho: 'Na maior parte faltou ver a ameaça, e não o tempo.',
    });
  });

  it('sem relógio, ou com um só erro, não diz nada', () => {
    expect(tempoNosErros({}, [1, 3])).toBeNull();
    expect(tempoNosErros({ relogio, ritmo: '600' }, [3])).toBeNull();
  });
});

describe('o resumo da semana', () => {
  const AGORA = new Date(2026, 11, 24, 18).getTime();
  const LANCES = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1 f8c5 d2d3 d7d6 c2c3 e8g8 b1d2 a7a6 c4b3 c5a7 h2h3 h7h6 f1e1 f8e8';
  /** Uma partida com erros graves teus nestas jogadas (de 1 a 10). */
  const partida = (dias: number, ...erros: number[]): PartidaGuardada => {
    const quantas = LANCES.split(' ').length;
    const pontos = Array.from({ length: quantas + 1 }, (_, n) => {
      const errou = erros.some((e) => n === 2 * e - 1);
      return errou ? -600 : 0;
    });
    const melhores = Array.from({ length: quantas + 1 }, () => '-').join(' ');
    return { id: `${dias}-${erros}`, quando: daquiA(-dias, AGORA), cor: 'brancas', resultado: 'perdi', lances: LANCES, analise: { pontos, melhores } };
  };
  const dia = (dias: number, linhas: number, nivel?: number) =>
    [nomeDoDia(daquiA(-dias, AGORA)), { linhas, puzzles: 0, erros: 0, ...(nivel && { nivel }) }] as const;
  const semana = (partidas: PartidaGuardada[], diario: Diario = new Map(), mais: Partial<PedidoDaSemana> = {}) =>
    resumoDaSemana({ partidas, diario, nivelDosPuzzles: 600, doRepertorio: () => false, agora: AGORA, ...mais });

  it('sem nada, diz que ainda não dá para saber, e o que fazer', async () => {
    expect(await semana([])).toEqual({
      melhorou: 'Esta semana ainda não treinaste.',
      falhas: 'Não há partidas analisadas nos últimos 7 dias: ainda não dá para ver onde falhas mais.',
      treinar: 'Traz as tuas partidas e analisa pelo menos 3.',
      onde: 'partidas',
    });
    expect((await semana([partida(1, 3)])).falhas).toBe('Só há 1 partida analisada nos últimos 7 dias: ainda não dá para ver onde falhas mais.');
  });

  it('compara os erros graves com os da semana passada', async () => {
    const antes = [8, 9, 10].map((d) => partida(d, 2, 4, 6));
    const agora = [0, 1, 2].map((d) => partida(d, 4));
    expect((await semana([...agora, ...antes])).melhorou).toBe('Fizeste menos erros graves: 1 por partida, em vez de 3.');
    // Se ficou pior, não inventa uma melhoria.
    const pior = await semana([...[0, 1, 2].map((d) => partida(d, 2, 4, 6)), ...[8, 9, 10].map((d) => partida(d, 4))]);
    expect(pior.melhorou).toBe('Esta semana ainda não treinaste. Nas partidas ainda não: fizeste 3 erros graves por partida, em vez de 1.');
    const igual = await semana([0, 1, 2, 8, 9, 10].map((d) => partida(d, 4)));
    expect(igual.melhorou).toContain('ficou tudo parecido');
  });

  it('nunca compara dois números iguais, e escreve bem o singular', async () => {
    const [antes, agora] = [[8, 9, 10], [0, 1, 2]];
    const sem = await semana([...antes, ...agora].map((d) => partida(d)));
    expect(sem.melhorou).toBe('Continuas sem erros graves nas partidas, como na semana passada.');
    // 1 em 4 partidas contra 1 em 3: 0,3 dos dois lados.
    const quase = await semana([partida(0, 4), partida(1), partida(2), partida(3), partida(8, 4), partida(9), partida(10)]);
    expect(quase.melhorou).not.toContain('erros graves');
    const um = await semana([...agora.map((d) => partida(d, 4)), ...antes.map((d) => partida(d))]);
    expect(um.melhorou).toContain('fizeste 1 erro grave por partida, em vez de 0.');
  });

  it('se os puzzles subiram mas as partidas pioraram, diz as duas coisas', async () => {
    const partidas = [...[0, 1, 2].map((d) => partida(d, 2, 4, 6)), ...[8, 9, 10].map((d) => partida(d, 4))];
    expect((await semana(partidas, new Map([dia(5, 1, 550), dia(1, 2)]))).melhorou).toBe(
      'O teu nível nos puzzles subiu de 550 para 600. Nas partidas ainda não: fizeste 3 erros graves por partida, em vez de 1.',
    );
  });

  it('com poucas jogadas numa fase, conta os erros em vez de comparar', () => {
    const contas = (fases: Contas['fases']): Contas => ({ partidas: 3, graves: 6, precisao: 50, oportunidades: 0, tipos: new Map(), fases });
    const nada = { jogadas: 0, graves: 0 };
    const meio = ondeFalhas(contas({ abertura: { jogadas: 29, graves: 2 }, 'meio-jogo': { jogadas: 22, graves: 4 }, final: nada }));
    expect(meio.falhas).toBe('Foi no meio-jogo que fizeste mais erros graves: 4 em 22 jogadas.');
    const empate = ondeFalhas(contas({ abertura: { jogadas: 29, graves: 2 }, 'meio-jogo': { jogadas: 22, graves: 2 }, final: nada }));
    expect(empate.falhas).toContain('ainda não dá para dizer onde falhas mais');
    const chegam = ondeFalhas(contas({ abertura: { jogadas: 60, graves: 2 }, 'meio-jogo': { jogadas: 30, graves: 2 }, final: nada }));
    expect(chegam.falhas).toBe('Falhas mais no meio-jogo: 1 erro grave em cada 15 jogadas.');
  });

  it('para se saíres da página', async () => {
    const sair = new AbortController();
    const contas = semana([0, 1, 2].map((d) => partida(d, 4)), new Map(), { sinal: sair.signal });
    sair.abort();
    await expect(contas).rejects.toThrow();
  });

  it('sem partidas que cheguem, conta o treino e os puzzles', async () => {
    expect((await semana([], new Map([dia(5, 1, 550), dia(1, 2)]))).melhorou).toBe('O teu nível nos puzzles subiu de 550 para 600.');
    expect((await semana([], new Map([dia(9, 2), dia(3, 4), dia(1, 3)]))).melhorou).toBe('Treinaste mais: 7 linhas, em vez de 2.');
    expect((await semana([], new Map([dia(9, 8), dia(3, 4), dia(1, 3)]))).melhorou).toBe('Treinaste em 2 dias dos últimos 7.');
  });

  it('diz em que parte da partida falhas mais, e leva-te ao treino certo', async () => {
    const { falhas, treinar, onde } = await semana([0, 1, 2].map((d) => partida(d, 3, 5)));
    expect(falhas).toMatch(/^Falhas mais na abertura: 1 erro grave em cada \d+ jogadas\./);
    expect([treinar, onde]).toEqual(['Faz o treino de hoje: é lá que revês as tuas aberturas.', 'hoje']);
  });

  it('sem erros graves, manda continuar', async () => {
    expect(await semana([0, 1, 2].map((d) => partida(d)))).toMatchObject({ falhas: 'Não fizeste erros graves esta semana.', onde: 'hoje' });
  });

  it('as partidas de há mais de 7 dias não contam para onde falhas', async () => {
    expect((await semana([8, 9, 10, 11].map((d) => partida(d, 3)))).onde).toBe('partidas');
  });
});
