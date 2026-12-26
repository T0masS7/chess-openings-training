import { describe, expect, it } from 'vitest';
import { aQueNivel, precisaoNormal } from '../src/interface/nivel-jogado.ts';
import { MOSTRAR_ELO } from '../src/partidas/calibracao.ts';
import { MeuNivel, type OQueSeSabe } from '../src/partidas/meu-nivel.ts';
import type { PartidaGuardada } from '../src/partidas/partida-guardada.ts';
import { precisao } from '../src/partidas/precisao.ts';
import { asDaMedia, comoCorreu, JOGADAS_PARA_ELO, medir, nivelJogado, paraChessCom, precisaoNormalAos, soPelasJogadas, type Medida } from '../src/partidas/rating.ts';

/** Cavalos para a frente e para trás: uma partida legal, do tamanho que for preciso. */
const lancesDe = (quantos: number): string => Array.from({ length: quantos }, (_, i) => ['g1f3', 'g8f6', 'f3g1', 'f6g8'][i % 4]).join(' ');

/** Quem joga de `cor` perde `perde` centésimos em cada jogada, e o outro devolve logo. */
function partida(jogadasTuas: number, perde: number, mais: Partial<PartidaGuardada> = {}): PartidaGuardada {
  const { cor = 'brancas' } = mais;
  const sinal = cor === 'brancas' ? -1 : 1;
  const pontos = Array.from({ length: jogadasTuas * 2 + 1 }, (_, i) => (i > 0 && (i % 2 === 1) === (cor === 'brancas') ? sinal * perde : 0));
  const id = `p${perde}-${jogadasTuas}-${cor}`;
  return { ...{ id, quando: 1, cor, resultado: 'perdi', lances: lancesDe(jogadasTuas * 2) }, analise: { pontos, melhores: '-' }, ...mais };
}
const varias = (quantas: number, perde: number, jogadas = 30): PartidaGuardada[] =>
  Array.from({ length: quantas }, (_, i) => partida(jogadas, perde, { id: `v${i}`, quando: 100 - i }));

const meuNivel = (sabe: Partial<OQueSeSabe> = {}): MeuNivel =>
  new MeuNivel({ importadas: () => [], contraOBot: () => [], escolhido: () => 400, doRepertorio: () => false, ...sabe });
/** Uma partida em que se perde o normal de quem tem este nível, com tantas jogadas que quase não há sorte. */
const medidas = (perda: number, jogadas: number, quantas = 1): Medida[] => Array.from({ length: quantas }, () => ({ perda, jogadas }));
/** A perda de quem joga a este nível. */
function perdaDe(nivel: number): number {
  const [zero, um] = [0, 1].map((perda) => soPelasJogadas(medidas(perda, 30)).valor) as [number, number];
  return (nivel - zero) / (um - zero);
}

describe('o que conta numa partida', () => {
  it('a partida já decidida não conta: dar a dama não te sobe o nível', () => {
    // A mesma maneira de jogar, 0,6 peões por jogada. Na segunda, ele dá a dama à 6.ª.
    const igual = partida(30, 60);
    const comADama = { ...igual, analise: { melhores: '-', pontos: igual.analise!.pontos.map((p, i) => (i > 11 ? p + 900 : p)) } };
    const [a, b] = [meuNivel().medir(igual)!, meuNivel().medir(comADama)!];
    expect(a.jogadas).toBe(30);
    expect(b.jogadas).toBe(6);
    expect(b.perda).toBeCloseTo(a.perda, 6);
    // Antes, a segunda valia quase mais 500. Agora é curta de mais para dar um número.
    expect(aQueNivel(comADama, meuNivel(), true)!.valor).toBe('–');
  });

  it('as jogadas das tuas linhas não contam', () => {
    const cavalo = (_cor: string, _chave: string, uci: string) => uci === 'g1f3';
    expect(meuNivel({ doRepertorio: cavalo }).medir(partida(30, 60))!.jogadas).toBe(15);
    // Seguir a linha ao pé da letra não melhora o que se diz do resto.
    const dela = partida(30, 60, { analise: { melhores: '-', pontos: Array.from({ length: 61 }, (_, i) => (i % 4 === 3 ? -200 : 0)) } });
    expect(meuNivel({ doRepertorio: cavalo }).medir(dela)!.perda).toBeGreaterThan(meuNivel().medir(dela)!.perda);
  });

  it('nem as que já vinham feitas da linha que estavas a treinar', () => {
    expect(meuNivel().medir(partida(30, 60, { desde: 8 }))!.jogadas).toBe(26);
  });

  it('é igual dos dois lados do tabuleiro, e só olha para as tuas', () => {
    expect(meuNivel().medir(partida(30, 60))!.perda).toBeCloseTo(meuNivel().medir(partida(30, 60, { cor: 'pretas' }))!.perda, 6);
    // As brancas perdem um pouco em cada jogada, e as pretas nunca falham.
    const soElas = partida(20, 0, { analise: { melhores: '-', pontos: Array.from({ length: 41 }, (_, i) => Math.ceil(i / 2) * -8) } });
    expect(meuNivel().medir(soElas)!.perda).toBeGreaterThan(0.4);
    expect(meuNivel().medir({ ...soElas, cor: 'pretas' })!.perda).toBe(0);
  });

  it('com ajuda ou por analisar, não há medida', () => {
    expect(meuNivel().medir(partida(30, 60, { comAjuda: true }))).toBeNull();
    const { analise: _, ...porAnalisar } = partida(30, 60);
    expect(meuNivel().medir(porAnalisar)).toBeNull();
  });

  it('quem perde menos joga melhor', () => {
    const [muito, meio, pouco] = [400, 150, 30].map((perde) => soPelasJogadas([medir([{ antes: 0, depois: -perde }])!]).valor);
    expect(muito).toBeLessThan(meio!);
    expect(meio).toBeLessThan(pouco!);
  });
});

describe('de onde se parte', () => {
  const doBot = partida(30, 60, { eloDele: 1500 });
  const conhecidoCom = (campos: Partial<PartidaGuardada>) => {
    const importada = partida(30, 60, campos);
    return meuNivel({ importadas: () => [importada] }).conhecido(importada);
  };

  it('uma partida contra o bot que não coube no aparelho não passa a ser contra uma pessoa', () => {
    expect(meuNivel().conhecido(doBot)).toMatchObject({ valor: 400, de: 'escolhido' });
    const outra = partida(30, 60, { id: 'outra', eloDele: 1500 });
    expect(meuNivel({ contraOBot: () => [outra] }).jogado(doBot)).toMatchObject({ partidas: 2 });
  });

  it('se só a análise não coube, a partida conta na mesma', () => {
    const { analise: _, ...semAnalise } = doBot;
    expect(meuNivel({ contraOBot: () => [semAnalise] }).jogado(doBot)).toMatchObject({ partidas: 1 });
  });

  it('nível 400 contra um bot de 1500: parte-se dos 400', () => {
    const nivel = meuNivel({ contraOBot: () => [doBot] });
    expect(nivel.conhecido(doBot)).toMatchObject({ valor: 400, de: 'escolhido' });
    expect(nivel.jogado(doBot)!.valor).toBeLessThanOrEqual(500);
  });

  it('sem nível escolhido, parte-se do bot', () => {
    const nivel = meuNivel({ contraOBot: () => [doBot], escolhido: () => null });
    expect(nivel.conhecido(doBot)).toMatchObject({ valor: 1500, de: 'bot' });
    expect(nivel.jogado(doBot)!.valor).toBeGreaterThanOrEqual(1400);
  });

  it('com partidas importadas, vale o Elo da mais nova que o tiver', () => {
    const importadas = [partida(30, 60, { id: 'sem' }), partida(30, 60, { id: 'nova', meuElo: 640 }), partida(30, 60, { id: 'velha', meuElo: 430 })];
    const nivel = meuNivel({ contraOBot: () => [doBot], importadas: () => importadas });
    expect(nivel.conhecido(doBot)).toMatchObject({ valor: 640, de: 'importadas' });
  });

  it('se a partida traz os Elos, o teu pesa mais do que o dele', () => {
    const { valor } = conhecidoCom({ meuElo: 400, eloDele: 500 });
    expect(valor).toBeGreaterThan(400);
    expect(valor).toBeLessThan(450);
    expect(conhecidoCom({ eloDele: 700 })).toMatchObject({ valor: 700, de: 'adversario' });
  });

  it('os Elos do Lichess passam para a escala do Chess.com', () => {
    expect(conhecidoCom({ meuElo: 1125, eloDele: 1125, site: 'lichess' }).valor).toBeCloseTo(700, 6);
    // Muito abaixo da tabela, a reta dava números negativos.
    expect(conhecidoCom({ meuElo: 400, eloDele: 400, site: 'lichess' }).valor).toBe(100);
    const importadas = [partida(30, 60, { id: 'l', meuElo: 850, site: 'lichess' })];
    expect(meuNivel({ importadas: () => importadas, contraOBot: () => [doBot] }).conhecido(doBot).valor).toBeCloseTo(400, 6);
  });
});

describe('o nível, com as partidas que houver', () => {
  const conhecido = { valor: 700, incerteza: 200 };

  it('uma partida sozinha nunca mexe mais de 100 pontos', () => {
    for (const perda of [0, 0.5, 3, 6]) {
      const { valor } = nivelJogado(medidas(perda, 200), { valor: 700, incerteza: 5000 })!;
      expect(Math.abs(valor - 700)).toBeLessThanOrEqual(100 + 1e-9);
    }
  });

  it('quantas mais partidas, mais pesa o que jogaste, e mais apertado é o intervalo', () => {
    const como1500 = (quantas: number) => nivelJogado(medidas(perdaDe(1500), 30, quantas), conhecido)!;
    const [uma, cinco, dez] = [1, 5, 10].map(como1500);
    expect(uma!.valor).toBeGreaterThan(700);
    expect(cinco!.valor).toBeGreaterThan(uma!.valor);
    expect(dez!.valor).toBeGreaterThan(cinco!.valor);
    const largura = ({ entre: [de, ate] }: { entre: readonly [number, number] }) => ate - de;
    expect(largura(dez!)).toBeLessThan(largura(uma!));
  });

  it('jogar como sempre não mexe no número', () => {
    expect(nivelJogado(medidas(perdaDe(700), 30, 10), conhecido)!.valor).toBeCloseTo(700, 6);
  });

  it('uma partida curta também pesa, mas menos do que uma completa', () => {
    const perda = perdaDe(1500);
    const com = (jogadas: number) => nivelJogado([{ perda: perdaDe(700), jogadas: 30 }, { perda, jogadas }], conhecido)!.valor;
    expect(com(5)).toBeGreaterThan(700);
    expect(com(5)).toBeLessThan(com(30));
  });

  it('a média vai até à 10.ª completa, com as curtas pelo meio', () => {
    const lista = [...medidas(1, 5, 2), ...medidas(1, JOGADAS_PARA_ELO, 9), ...medidas(1, 3), ...medidas(1, 40), ...medidas(9, 40, 5)];
    expect(asDaMedia(lista)).toHaveLength(13);
    expect(nivelJogado(lista, conhecido)).toMatchObject({ partidas: 13, completas: 10 });
  });

  it('nunca desce dos 100, e sem partidas não há nível', () => {
    expect(nivelJogado(medidas(6, 200, 10), { valor: 150, incerteza: 200 })!.valor).toBe(100);
    expect(nivelJogado([], conhecido)).toBeNull();
  });
});

describe('como correu esta partida', () => {
  it('só sai de "dentro" se a diferença passar a falha da conta', () => {
    const { falha } = soPelasJogadas(medidas(1, 20));
    const correu = (diferenca: number) => comoCorreu({ perda: perdaDe(700 + diferenca), jogadas: 20 }, { valor: 700 });
    expect(correu(0)).toBe('dentro');
    expect(correu(falha - 1)).toBe('dentro');
    expect(correu(falha + 1)).toBe('acima');
    expect(correu(1 - falha)).toBe('dentro');
    expect(correu(-falha - 1)).toBe('abaixo');
  });

  it('com menos de 12 jogadas, não se diz nada', () => {
    expect(comoCorreu({ perda: 5, jogadas: JOGADAS_PARA_ELO - 1 }, { valor: 700 })).toBeNull();
    expect(comoCorreu({ perda: 5, jogadas: JOGADAS_PARA_ELO }, { valor: 700 })).not.toBeNull();
  });
});

describe('o que se escreve no resumo', () => {
  const escrito = (partidas: PartidaGuardada[], mostrar = true) => aQueNivel(partidas[0]!, meuNivel({ importadas: () => partidas }), mostrar);

  it('até 4 partidas, só o intervalo; à 5.ª, também o número', () => {
    expect(escrito(varias(4, 60))!.valor).toMatch(/^entre \d+ e \d+$/);
    expect(escrito(varias(5, 60))!.valor).toMatch(/^cerca de \d+$/);
    expect(escrito(varias(5, 60))!.nota).toMatch(/^Entre \d+ e \d+\. Esta: /);
  });

  it('as curtas não contam para as 5', () => {
    const lista = [partida(30, 60, { id: 'esta', quando: 200 }), ...varias(8, 60, 6)];
    expect(escrito(lista)!.valor).toMatch(/^entre/);
    expect(escrito(lista)!.aviso).toContain('Já tens 1.');
  });

  it('vai de 50 em 50', () => {
    for (const n of escrito(varias(5, 60))!.nota.match(/\d+/g)!) expect(Number(n) % 50).toBe(0);
  });

  it('com poucas jogadas não há Elo, e diz porquê', () => {
    expect(escrito([partida(11, 60)])).toMatchObject({ valor: '–', nota: 'Só contaram 11 jogadas: é pouco.' });
    expect(escrito([partida(12, 60)])!.valor).not.toBe('–');
    expect(escrito([partida(30, 60, { comAjuda: true })])).toMatchObject({ valor: '–', nota: 'Com ajuda: não conta.' });
  });

  it('com o Elo escondido, não se diz nada', () => {
    expect(escrito(varias(5, 60), false)).toBeNull();
    const [esta] = varias(1, 60);
    expect(aQueNivel(esta!, meuNivel()) !== null).toBe(MOSTRAR_ELO);
  });
});

describe('a precisão', () => {
  it('em destaque, só conta com a partida por decidir', () => {
    // Quatro jogadas más com a partida igual, e muitas com ela ganha.
    const pontos = [...[0, -200, 0, -200, 0, -200, 0, -200, 0], ...Array<number>(40).fill(1200)];
    const [toda, porDecidir] = [precisao(pontos, 'brancas').brancas!, precisao(pontos, 'brancas', { soPorDecidir: true }).brancas!];
    expect(porDecidir).toBeLessThan(toda - 10);
    expect(precisao(Array(9).fill(1500), 'brancas', { soPorDecidir: true }).brancas).toBeNull();
  });

  it('sem nada decidido, as duas são iguais', () => {
    const pontos = [0, -80, 20, 10, 60, -40, 0];
    expect(precisao(pontos, 'brancas', { soPorDecidir: true })).toEqual(precisao(pontos, 'brancas'));
  });

  it('o normal é o do nível que se escreve, e não o do exato', () => {
    expect(precisaoNormal({ valor: 436 })).toEqual(precisaoNormal({ valor: 400 }));
    expect(precisaoNormal({ valor: 460 }).nivel).toBe(500);
  });

  it('o normal sobe com o nível, e não sai da tabela', () => {
    const niveis = [100, 400, 700, 1000, 1500, 2000, 2600].map(precisaoNormalAos);
    for (let i = 1; i < niveis.length; i++) expect(niveis[i]).toBeGreaterThanOrEqual(niveis[i - 1]!);
    expect(niveis[1]).toBeGreaterThan(50);
    expect(niveis.at(-1)).toBeLessThan(95);
  });
});

describe('as duas escalas', () => {
  it('o Lichess dá números mais altos do que o Chess.com', () => {
    for (const [lichess, chessCom] of [[850, 400], [1125, 700], [1375, 1000], [1700, 1500], [2150, 2000]] as const) {
      expect(paraChessCom(lichess)).toBeCloseTo(chessCom, 6);
    }
  });

  it('sobe sempre, também fora da tabela', () => {
    const valores = Array.from({ length: 21 }, (_, i) => paraChessCom(500 + i * 100));
    expect([...valores].sort((a, b) => a - b)).toEqual(valores);
  });
});
