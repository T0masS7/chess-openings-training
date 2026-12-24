import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { corteEm } from '../src/niveis/corte.ts';
import { NIVEIS } from '../src/niveis/niveis.ts';
import { noNivel } from '../src/niveis/vista.ts';
import { abrirPerigo, PERIGOS_DA_ABERTURA, perigosDa } from '../src/praticar/perigos-da-abertura.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { porAprender } from '../src/progresso/resumo.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import type { Linha } from '../src/repertorio/tipos.ts';
import { escolher } from '../src/treino/escolha.ts';
import { agruparVariantes } from '../src/treino/grupos.ts';
import { treinoDeHoje } from '../src/treino/hoje.ts';
import { jogadaDaQueda, quantosCaem } from '../src/treino/queda.ts';

const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), 'utf8');
const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));
const aberturas = organizar(linhas);
const armadilhas = linhas.filter((l) => l.variante === 'Armadilhas');

const DIA = 24 * 60 * 60 * 1000;
const AGORA = new Date(2026, 11, 26, 18).getTime();
const limpa = { erros: 0, comAjuda: false, completa: true };
const progressoCom = (textos = new Map<string, string>()) =>
  new Progresso({ ler: (c) => textos.get(c) ?? null, gravar: (c, t) => void textos.set(c, t) });

describe('as 282 linhas da versão 6.2', () => {
  const antigas: Record<string, Record<string, string[]>> = JSON.parse(ler('./dados/linhas-v6.2.json'));
  const ids = Object.values(antigas).flatMap((dela) => Object.values(dela).flat());
  /** Pela mesma ordem: o nível de cada uma e quantas jogadas se veem em cada nível. */
  const niveis: number[][] = JSON.parse(ler('./dados/niveis-v6.2.json'));

  it('ficam no mesmo nível, e só crescem as duas da Exchange', () => {
    const por = new Map(linhas.map((l) => [l.id, l]));
    const mudaram = ids.filter((id, i) => {
      const l = por.get(id)!;
      expect(l.nivel, l.nome).toBe(niveis[i]![0]);
      return NIVEIS.some((n, k) => corteEm(l, n) !== niveis[i]![k + 1]);
    });
    expect(mudaram.map((id) => por.get(id)!.nome).sort()).toEqual(['4.Cf3, por outra ordem de jogadas', 'Exchange 6.O-O: o peão de d4 de graça']);
  });
});

describe('as linhas que tapam buracos', () => {
  const novas = linhas.filter((l) => l.semCorte && l.variante !== 'Armadilhas');

  it('são oito, entram aos 400 e vão inteiras até à jogada que ensinam', () => {
    expect(novas.map((l) => `${l.variante} ${l.nivel}`)).toEqual([
      ...Array(2).fill('Contra 2.f4 400'),
      ...Array(6).fill('Contra 2...Cc6 400'),
    ]);
    const vistas = noNivel(aberturas, progressoCom(), { nivel: 400 }).flatMap((a) => a.linhas);
    for (const l of novas) expect(vistas.find((v) => v.id === l.id), l.nome).toEqual(l);
  });

  /** Um treino por dia, sempre bem feito, até aparecerem todas. */
  function diasAteAprender(p: Progresso, nome: string, quais: Linha[]): number {
    const daAbertura = aberturas.filter((a) => a.nome === nome);
    const faltam = new Set(quais.map((l) => l.id));
    for (let dia = 0; dia < 60; dia++) {
      const agora = AGORA + dia * DIA;
      const vista = noNivel(daAbertura, p, { nivel: 400 });
      for (const passo of treinoDeHoje(vista, p, { agora, aleatorio: () => 0.5 })) {
        if (passo.tipo === 'nova') {
          if (faltam.delete(passo.linha.id)) expect(passo.linha.jogadas).toHaveLength(linhas.find((l) => l.id === passo.linha.id)!.jogadas.length);
          p.aprender(passo.linha.id, agora, passo.linha.jogadas.length);
        }
        if (passo.tipo === 'rever') p.registar(passo.linha.id, limpa, agora);
      }
      if (faltam.size === 0) return dia + 1;
    }
    return Infinity;
  }
  const da62 = () => {
    const p = progressoCom(new Map(Object.entries(JSON.parse(ler('./dados/aparelho-v6.2.json')) as Record<string, string>)));
    expect(linhas.filter((l) => p.sabeAte(l.id) > 0).length).toBeGreaterThan(0);
    return p;
  };

  it.each([
    ['quem começa do zero', () => progressoCom()],
    ['quem vem da 6.2', da62],
  ])('aparecem no treino de hoje: %s', (_, novo) => {
    for (const nome of ['Sistema London', 'Caro-Kann']) {
      const quais = novas.filter((l) => l.abertura === nome);
      expect(quais.every((l) => porAprender(l, novo()))).toBe(true);
      expect(diasAteAprender(novo(), nome, quais), nome).toBeLessThanOrEqual(30);
    }
  });
});

describe('as armadilhas', () => {
  it('são 13, e cada uma diz onde ele cai e o que fazer se não cair', () => {
    expect(armadilhas).toHaveLength(13);
    for (const l of armadilhas) {
      expect(l.jogadas[l.queda!.n]!.cor, l.nome).not.toBe(l.cor);
      expect(jogadaDaQueda(l), l.nome).toMatch(/^\d+\.(\.\.)?\S+$/);
      expect(l.seNaoCair, l.nome).toBeTruthy();
      for (const frase of l.seNaoCair!.split(/[.!?:](?:\s|$)/)) expect(frase.split(/\s+/).length, frase).toBeLessThanOrEqual(20);
    }
  });

  it('veem-se todas aos 400, mas no treino só entram as do nível', () => {
    const vistas = noNivel(aberturas, progressoCom(), { nivel: 400 });
    expect(vistas.flatMap((a) => a.variantes.find((v) => v.nome === 'Armadilhas')?.linhas ?? [])).toHaveLength(13);
    for (const { nivel, linhas: dela } of vistas) {
      for (const l of dela.filter((x) => x.variante === 'Armadilhas')) expect(l.nivel, l.nome).toBeLessThanOrEqual(nivel);
    }
  });

  it('têm um grupo só delas em cada abertura', () => {
    const caro = aberturas.find((a) => a.nome === 'Caro-Kann')!;
    const grupo = agruparVariantes(caro.variantes).find((g) => g.titulo === 'Armadilhas')!;
    expect(grupo.variantes.map((v) => [v.nome, v.linhas.length])).toEqual([['Armadilhas', 4]]);
  });

  it('nunca se cortam', () => {
    for (const l of armadilhas) for (const n of NIVEIS) expect(corteEm(l, n), l.nome).toBe(l.jogadas.length);
  });

  it('a da Exchange continua a encontrar-se pela variante antiga', () => {
    const l = armadilhas.find((x) => x.nome.startsWith('Exchange'))!;
    const p = progressoCom();
    expect(escolher({ abertura: 'Caro-Kann', variante: 'Exchange Variation', linha: l.id }, aberturas, p)?.linhas()).toEqual([l]);
    expect(escolher({ abertura: 'Caro-Kann', variante: 'Exchange Variation', linha: 'xx' }, aberturas, p)).toBeNull();
  });

  it('quem já sabia a linha antiga da Exchange só tem de aprender o resto', () => {
    const l = armadilhas.find((x) => x.nome.startsWith('Exchange'))!;
    const p = progressoCom();
    p.registar(l.id, limpa);
    expect([p.sabeAte(l.id), l.jogadas.length, porAprender(l, p)]).toEqual([10, 14, true]);
  });

  it('a frase diz sempre o mesmo, e cala-se com poucas partidas', () => {
    expect(quantosCaem({ n: 7, percentagem: 69, partidas: 1234 })).toBe('Em cada 100 que chegam aqui, 69 caem.');
    expect(quantosCaem({ n: 7, percentagem: 1, partidas: 25 })).toBe('Em cada 100 que chegam aqui, 1 cai.');
    expect(quantosCaem({ n: 7, percentagem: 0, partidas: 25 })).toBe('Em cada 100 que chegam aqui, nenhum cai.');
    expect(quantosCaem({ n: 7, percentagem: 69, partidas: 37843, naFonte: 'abaixo de 1200' })).toBe(
      'Em cada 100 que chegam aqui, 69 caem (abaixo de 1200, segundo a fonte).',
    );
    expect(quantosCaem({ n: 7, percentagem: 69, partidas: 24 })).toMatch(/ainda não dá para medir/);
  });
});

describe('perigos para ti', () => {
  it('são três, com jogadas que existem, e nenhuma linha ensina a jogada errada', () => {
    expect(PERIGOS_DA_ABERTURA.map((p) => p.errada)).toEqual(['e6', 'Nd7', 'fxe5']);
    for (const perigo of PERIGOS_DA_ABERTURA) {
      const { jogo, errada, castigo, certas } = abrirPerigo(perigo);
      expect(certas).not.toContain(errada.uci);
      expect(castigo.length).toBeGreaterThan(0);
      const dela = linhas.filter((l) => l.abertura === perigo.abertura);
      expect(dela.length).toBeGreaterThan(0);
      expect(jogo.vez).toBe(dela[0]!.cor);
      const daqui = dela.flatMap((l) => l.jogadas.filter((j) => j.chave === jogo.chave)).map((j) => j.uci);
      for (const uci of daqui) expect(certas).toContain(uci);
    }
    expect(perigosDa('Caro-Kann')).toHaveLength(2);
  });

  it('o do cavalo em d6 é mesmo mate', () => {
    const { jogo, errada, castigo } = abrirPerigo(PERIGOS_DA_ABERTURA[1]!);
    const copia = new Jogo(jogo.fen);
    for (const uci of [errada.uci, ...castigo]) copia.jogarUci(uci);
    expect(copia.fim).toEqual({ motivo: 'mate', vencedor: 'brancas' });
  });
});
