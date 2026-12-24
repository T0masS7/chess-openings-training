import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BotRepertorio } from '../src/bot/bot-repertorio.ts';
import { corteEm, cortar, eExtra } from '../src/niveis/corte.ts';
import { JOGADAS_TUAS, NIVEIS, nivelSeguinte, type Nivel } from '../src/niveis/niveis.ts';
import { paraSubir, podesSubir } from '../src/niveis/subir.ts';
import { ficaEmPausa, jaConheces, nivelDeEntrada, noNivel, porNivel } from '../src/niveis/vista.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { estadoDaLinha, porAprender } from '../src/progresso/resumo.ts';
import { organizar, repertoriosPorAbertura } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { jogadasNoId, type Linha } from '../src/repertorio/tipos.ts';
import { SessaoDeHoje, treinoDeHoje } from '../src/treino/hoje.ts';
import { Treino } from '../src/treino/treino.ts';

const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));
const aberturas = organizar(linhas);
const caro = aberturas.filter((a) => a.nome === 'Caro-Kann');

const DIA = 24 * 60 * 60 * 1000;
const limpa = { erros: 0, comAjuda: false, completa: true };
const CHAVE = 'treino-de-aberturas';
function aparelho() {
  const textos = new Map<string, string>();
  const abrir = () =>
    new Progresso({ ler: (c) => textos.get(c) ?? null, gravar: (c, t) => void textos.set(c, t) });
  return { textos, abrir, p: abrir() };
}
const minhas = (l: Linha) => l.jogadas.filter((j) => j.cor === l.cor).length;
/** Na versão 6.1 algumas linhas ganharam jogadas no fim, mas o id ficou o antigo. */
const cresceu = (l: Linha) => jogadasNoId(l.id) < l.jogadas.length;
const ucis = (l: Linha) => l.jogadas.map((j) => j.uci).join(' ');

describe('as linhas em cada nível', () => {
  it('todas as da app têm nível', () => {
    expect(linhas.filter((l) => !l.nivel).map((l) => l.id)).toEqual([]);
  });

  it.each(NIVEIS)('aos %s não há duas iguais nem uma que seja o começo de outra', (nivel) => {
    for (const { nome, linhas: dela, nivel: qual } of noNivel(aberturas, aparelho().p, { nivel })) {
      expect(dela.length, nome).toBeGreaterThan(0);
      for (const l of dela) {
        expect(minhas(l), l.id).toBeLessThanOrEqual(JOGADAS_TUAS[qual] + 3);
        expect(l.jogadas.at(-1)!.cor, l.id).toBe(l.cor);
        // As extras da 7.1 podem começar por uma linha antiga: não a tapam.
        const [igual] = dela.filter((o) => o !== l && !(eExtra(o) && !eExtra(l)) && `${ucis(o)} `.startsWith(`${ucis(l)} `));
        expect(igual?.id, l.id).toBeUndefined();
      }
    }
  });

  it('para escolher, as que só começam mais acima ficam para o fim', () => {
    const vistas = porNivel(noNivel(aberturas, aparelho().p, { nivel: 700 }));
    const niveis = vistas.map((a) => a.nivel);
    expect(niveis).toEqual(niveis.toSorted((a, b) => a - b));
    expect(vistas.slice(-2).map((a) => a.nome).sort()).toEqual(['Catalan Opening', 'Grünfeld Defense']);
  });

  it('subir de nível nunca tira linhas, e aos 2000 estão todas inteiras', () => {
    const { p } = aparelho();
    const quantas = NIVEIS.map((nivel) => noNivel(caro, p, { nivel })[0]!.linhas.length);
    expect(quantas).toEqual([...quantas].sort((a, b) => a - b));
    expect(noNivel(aberturas, p, { nivel: 2000 }).flatMap((a) => a.linhas)).toEqual(linhas);
  });

  it('uma abertura que só começa mais acima mostra as primeiras linhas dela', () => {
    const smith = aberturas.filter((a) => a.nome === 'Smith-Morra Gambit');
    expect(nivelDeEntrada(smith[0]!)).toBe(700);
    const [vista] = noNivel(smith, aparelho().p, { nivel: 400 });
    expect([vista!.nivel, vista!.linhas.length > 0]).toEqual([700, true]);
  });

  it('uma linha importada aparece sempre, e inteira', () => {
    const minha = organizar(lerAbertura('[Event "Minha"]\n[Orientation "white"]\n\n1. a3 a6 2. b3 b6 3. c3 c6 4. d3 d6 5. e3 e6 6. f3 *', 'm'));
    const [vista] = noNivel(minha, aparelho().p, { nivel: 400 });
    expect(minhas(vista!.linhas[0]!)).toBe(6);
  });
});

describe('o corte', () => {
  const linha = (jogadas: string) => lerAbertura(`[Event "T"]\n[Orientation "white"]\n\n${jogadas} *`, 't')[0]!;

  it('conta só as tuas jogadas', () => {
    const l = linha('1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Bc5 5. c3 d6 6. O-O');
    expect(corteEm(l, 400)).toBe(7);
    const cortada = cortar(l, 7);
    expect([cortada.id, cortada.jogadas.at(-1)!.san, cortada.continua]).toEqual([l.id, 'd3', true]);
    expect(cortada.final).toBe(l.jogadas[7]!.chave);
  });

  it('não pára a meio de uma troca', () => {
    expect(corteEm(linha('1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Bb5 a6 5. Bxc6 dxc6 6. Qxd4'), 400)).toBe(7);
    expect(corteEm(linha('1. e4 e5 2. Nf3 Nf6 3. Nc3 Nc6 4. d4 exd4 5. Nxd4 Bb4 6. Nxc6'), 400)).toBe(9);
    // Ele retoma na casa onde acabaste de tomar, uma ou mais vezes.
    expect(corteEm(linha('1. e4 e5 2. Nf3 Nf6 3. Nc3 Nc6 4. Nxe5 Nxe5 5. d4 Bb4 6. dxe5'), 400)).toBe(9);
    expect(corteEm(linha('1. e4 e5 2. Nf3 d6 3. d4 Nd7 4. dxe5 dxe5 5. Nxe5 Nxe5 6. Bf4'), 400)).toBe(11);
  });

  it('nenhuma linha acaba com uma peça tua a ser retomada já a seguir', () => {
    const toma = (l: Linha, i: number) => (l.jogadas[i]?.san.includes('x') ? l.jogadas[i].uci.slice(2, 4) : null);
    for (const nivel of NIVEIS) {
      const mas = linhas.filter((l) => {
        const n = corteEm(l, nivel);
        return l.nivel! <= nivel && toma(l, n) !== null && toma(l, n) === toma(l, n - 1);
      });
      expect(mas.map((l) => l.id)).toEqual([]);
    }
  });

  it('as de "Castigar erros" ficam inteiras: o que ensinam está no fim', () => {
    const castigar = linhas.filter((l) => l.variante === 'Castigar erros');
    expect(castigar.length).toBeGreaterThan(15);
    for (const l of castigar) {
      expect(corteEm(l, 400)).toBe(l.jogadas.length);
      expect(minhas(l), l.nome).toBeLessThanOrEqual(JOGADAS_TUAS[l.nivel!] + 2);
    }
  });

  it('o plano do fim só aparece com a linha inteira', () => {
    const comPlano = linhas.find((l) => l.plano && minhas(l) > 5)!;
    expect(cortar(comPlano, corteEm(comPlano, 400)).plano).toBeUndefined();
    expect(cortar(comPlano, comPlano.jogadas.length)).toBe(comPlano);
  });

  it('o treino pára no corte e guarda até onde sabes', () => {
    const { p } = aparelho();
    const l = noNivel(caro, p, { nivel: 400 })[0]!.linhas[0]!;
    const t = new Treino(l, repertoriosPorAbertura(caro).get('Caro-Kann')!, new BotRepertorio(() => [l]));
    for (const j of l.jogadas) j.cor === l.cor ? t.jogar(j.uci.slice(0, 2), j.uci.slice(2, 4)) : t.jogarBot();
    expect([t.estado, t.linhaFeita]).toEqual(['fim-da-linha', l]);
    p.registar(l.id, { ...limpa, ate: l.jogadas.length });
    expect(p.sabeAte(l.id)).toBe(l.jogadas.length);
  });
});

describe('a mesma linha cresce contigo', () => {
  const vista = (p: Progresso, nivel: Nivel) => noNivel(caro, p, { nivel })[0]!;

  it('ao subir, só aprendes as jogadas novas', () => {
    const { p, abrir } = aparelho();
    const aos400 = vista(p, 400).linhas[0]!;
    p.aprender(aos400.id, Date.now() - 2 * DIA, aos400.jogadas.length);
    expect(estadoDaLinha(aos400, p)).toBe('a-treinar');

    const aos700 = vista(p, 700).linhas.find((l) => l.id === aos400.id)!;
    expect(aos700.jogadas.length).toBeGreaterThan(aos400.jogadas.length);
    expect([porAprender(aos700, p), jaConheces(aos700, caro[0]!.linhas, p)]).toEqual([true, aos400.jogadas.length]);

    // Vem como nova, e não aparece também para rever.
    const passos = treinoDeHoje([{ ...vista(p, 700), linhas: [aos700] }], p, { minutos: 20 });
    expect(passos.filter((x) => 'linha' in x)).toEqual([{ tipo: 'nova', linha: aos700, desde: aos400.jogadas.length }]);
    const sessao = new SessaoDeHoje(passos, p);
    p.aprender(aos700.id, Date.now(), aos700.jogadas.length);
    expect(sessao.retomar(p).feitos).toBe(1);
    expect(abrir().sabeAte(aos700.id)).toBe(aos700.jogadas.length);
    expect(porAprender(aos700, p)).toBe(false);
  });

  it('enquanto não aprendes o resto, a revisão é só da parte que sabes', () => {
    const { p } = aparelho();
    const aos400 = vista(p, 400).linhas.slice(0, 3);
    for (const l of aos400) p.aprender(l.id, Date.now() - 2 * DIA, l.jogadas.length);
    const passos = treinoDeHoje([vista(p, 700)], p, { minutos: 20 });
    const rever = passos.flatMap((x) => (x.tipo === 'rever' ? [x.linha] : []));
    expect(rever.length).toBeGreaterThan(0);
    for (const l of rever) expect(l.jogadas).toHaveLength(p.sabeAte(l.id));
    const novas = passos.flatMap((x) => (x.tipo === 'nova' ? [x.linha.id] : []));
    expect(rever.filter((l) => novas.includes(l.id))).toEqual([]);
  });

  it('o que já sabias inteiro continua inteiro, mesmo num nível baixo', () => {
    const { p } = aparelho();
    const l = caro[0]!.linhas.find((x) => x.nivel === 400 && minhas(x) > 5 && !cresceu(x))!;
    p.registar(l.id, limpa);
    expect(vista(p, 400).linhas.find((x) => x.id === l.id)).toBe(l);
  });

  it('numa linha que ficou mais comprida, o que já sabias dela continua sabido e o resto é novo', () => {
    const alongadas = linhas.filter(cresceu);
    // 12 da versão 6.1 e as duas da Exchange, da 7.1.
    expect(alongadas).toHaveLength(14);
    for (const l of alongadas) {
      const { p } = aparelho();
      for (const dias of [11, 10, 7]) p.registar(l.id, limpa, Date.now() - dias * DIA);
      const antes = jogadasNoId(l.id);
      const daAbertura = [aberturas.find((a) => a.nome === l.abertura)!];
      const no = (nivel: Nivel) => noNivel(daAbertura, p, { nivel, semFalta: l.id })[0]!.linhas.find((x) => x.id === l.id)!;
      expect(p.sabeAte(l.id), l.nome).toBeLessThan(l.jogadas.length);
      if (l.nivel === 400) expect([no(400).jogadas.length, estadoDaLinha(no(400), p)], l.nome).toEqual([antes, 'sabida']);
      expect([no(2000), porAprender(no(2000), p)], l.nome).toEqual([l, true]);
      p.aprender(l.id, Date.now(), l.jogadas.length);
      expect(porAprender(no(2000), p), l.nome).toBe(false);
    }
  });

  it('numa linha nova, salta o que já conheces de outra que começa igual', () => {
    const { p } = aparelho();
    const [a, b] = vista(p, 400).linhas.filter((l) => l.jogadas[4]?.uci === 'e4e5') as [Linha, Linha];
    expect(jaConheces(b, caro[0]!.linhas, p)).toBe(0);
    p.aprender(a.id, Date.now(), a.jogadas.length);
    const ate = jaConheces(b, caro[0]!.linhas, p);
    expect(ate).toBeGreaterThanOrEqual(5);
    expect(b.jogadas.slice(ate).some((j) => j.cor === b.cor)).toBe(true);
  });
});

describe('linhas em pausa', () => {
  const alta = caro[0]!.linhas.find((l) => l.nivel === 1500)!;

  it('as que já treinaste e são de cima ficam em pausa, com o progresso guardado, ou ativas se quiseres', () => {
    const { p, abrir } = aparelho();
    p.registar(alta.id, limpa);
    p.escolherNivel(400, false);
    const pausada = noNivel(caro, p, { nivel: 400, manter: p.manterTreinadas })[0]!;
    expect(pausada.emPausa).toEqual([alta]);
    expect(pausada.linhas).not.toContain(alta);
    expect(ficaEmPausa(alta, caro[0]!.linhas, p)).toBe(true);

    p.escolherNivel(400, true);
    const mantida = noNivel(caro, p, { nivel: 400, manter: p.manterTreinadas })[0]!;
    expect([mantida.emPausa, mantida.linhas.includes(alta)]).toEqual([[], true]);
    expect(ficaEmPausa(alta, caro[0]!.linhas, p)).toBe(false);
    expect([abrir().nivelDasLinhas, abrir().manterTreinadas]).toEqual([400, true]);
    expect(noNivel(caro, p, { nivel: 1500 })[0]!.linhas.some((l) => l.id === alta.id)).toBe(true);
  });

  it('uma linha escolhida à mão aparece sempre', () => {
    const [vista] = noNivel(caro, aparelho().p, { nivel: 400, semFalta: alta.id });
    expect(vista!.linhas.some((l) => l.id === alta.id)).toBe(true);
  });
});

describe('o nível e o progresso guardado', () => {
  it('a versão 6.0 aberta noutro separador grava por cima, e nada se perde', () => {
    const { textos, p, abrir } = aparelho();
    const l = caro[0]!.linhas[0]!;
    p.escolherNivel(700, true);
    p.aprender(l.id, Date.now(), 7);
    // A 6.0 conhece as datas, mas não o nível nem até onde vai cada linha.
    const dados = JSON.parse(textos.get(CHAVE)!);
    for (const registo of Object.values(dados.linhas) as { ate?: number }[]) delete registo.ate;
    delete dados.nivelDasLinhas;
    delete dados.manterTreinadas;
    textos.set(CHAVE, JSON.stringify({ ...dados, gravadoPela: 6 }));
    textos.set(`${CHAVE}.espelho`, '{"marca":"espelho-6","linhas":{}}');
    const depois = abrir();
    expect([depois.nivelDasLinhas, depois.manterTreinadas, depois.sabeAte(l.id)]).toEqual([700, true, 7]);
  });

  it('se a 6.1 aprendeu mais jogadas de uma linha noutro separador, a 6.2 não as esquece', () => {
    const { textos, p, abrir } = aparelho();
    const id = 'T/e2e4 e7e5 g1f3 b8c6';
    p.aprender(id, Date.now(), 2);
    // A 6.1 não conhece os recordes, mas sabe até onde vai cada linha. Sem `ate`, sabes a linha toda.
    const dados = JSON.parse(textos.get(CHAVE)!);
    delete dados.linhas[id].ate;
    textos.set(CHAVE, JSON.stringify({ ...dados, gravadoPela: 6.1 }));
    expect(abrir().sabeAte(id)).toBe(4);
  });

  it('exportar e importar traz o nível e até onde sabes cada linha; estragados, ficam por escolher', () => {
    const { p } = aparelho();
    p.escolherNivel(1000, false);
    p.aprender('T/e2e4 e7e5 g1f3', Date.now(), 1);
    const novo = aparelho().p;
    novo.importar(p.exportar());
    expect([novo.nivelDasLinhas, novo.sabeAte('T/e2e4 e7e5 g1f3')]).toEqual([1000, 1]);
    novo.importar(p.exportar().replace('"ate": 1', '"ate": -4').replace('"nivelDasLinhas": 1000', '"nivelDasLinhas": 999'));
    expect([novo.nivelDasLinhas, novo.sabeAte('T/e2e4 e7e5 g1f3')]).toEqual([null, 3]);
  });

  it('uma linha que ficou mais comprida mantém o id e pede só as jogadas novas', () => {
    const pgn = (extra: string, jogadas: string) => `[Event "T"]\n[Orientation "white"]\n${extra}\n${jogadas} *`;
    const [curta] = lerAbertura(pgn('', '1. e4 e5 2. Nf3'), 't');
    const [longa] = lerAbertura(pgn('[Origem "3"]\n', '1. e4 e5 2. Nf3 Nc6 3. Bc4'), 't');
    expect(longa!.id).toBe(curta!.id);
    const { p } = aparelho();
    p.registar(curta!.id, limpa);
    expect([p.sabeAte(longa!.id), porAprender(longa!, p)]).toEqual([3, true]);
    expect(() => lerAbertura(pgn('[Origem "9"]\n', '1. e4 e5'), 't')).toThrow(/Origem/);
    expect(() => lerAbertura(pgn('[Nivel "450"]\n', '1. e4 e5'), 't')).toThrow(/Nivel/);
  });
});

describe('subir de nível', () => {
  it('sugere quando sabes 80% e os puzzles acompanham; aos 2000 não há mais', () => {
    const [vista] = noNivel(caro, aparelho().p, { nivel: 400 });
    const com = (sabidas: number, puzzles: number) => ({
      estado: () => 'sabida' as const,
      sabeAte: (id: string) => (vista!.linhas.findIndex((l) => l.id === id) < sabidas ? 99 : 0),
      puzzles: { nivel: puzzles } as Progresso['puzzles'],
    });
    const total = vista!.linhas.length;
    const quase = Math.ceil(total * 0.8);
    expect(podesSubir([vista!], com(quase, 600), 400)).toBe(700);
    expect(podesSubir([vista!], com(quase - 1, 600), 400)).toBeNull();
    expect(podesSubir([vista!], com(total, 500), 400)).toBeNull();
    expect(podesSubir([vista!], com(total, 2400), 2000)).toBeNull();
    expect(podesSubir([], com(total, 2400), 400)).toBeNull();
    expect(paraSubir([vista!], com(quase - 1, 500), 400)).toEqual({
      para: 700,
      linhas: { sabes: quase - 1, precisas: quase },
      puzzles: { nivel: 500, precisas: 600 },
    });
    expect(nivelSeguinte(1500)).toBe(2000);
  });
});
