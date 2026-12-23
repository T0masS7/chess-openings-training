import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';

const pasta = new URL('../aberturas/', import.meta.url);
const ficheiros = readdirSync(pasta).filter((f) => f.endsWith('.pgn'));

/** Os "E agora?" são para quem está a começar: cada termo técnico traz logo a explicação. */
const TERMOS: [termo: RegExp, explicacao: RegExp][] = [
  [/meio aberta/, /sem peões teus/],
  [/garfo/, /ao mesmo tempo/],
  [/cravad/, /se ele sair/],
  [/isolado/, /(sem|não tem) peões ao lado/],
  [/dobrados/, /na mesma coluna/],
  [/roque grande/, /rei vai para c[18]/],
];
const SEM_EXPLICACAO = /desenvolv|iniciativa|compensação|fianchetto|par de bispos|minoria|profila/i;
const palavras = (texto: string) => texto.split(/\s+/).length;

/** Estas regras valem para qualquer ficheiro novo que entre na pasta. */
describe.each(ficheiros)('aberturas/%s', (ficheiro) => {
  const linhas = lerAbertura(readFileSync(new URL(ficheiro, pasta), 'utf8'), ficheiro);
  const repertorio = new Repertorio(linhas);

  it('todas as linhas indicam a fonte', () => {
    for (const l of linhas) {
      expect(l.fonte, l.nome).toBeTruthy();
      expect(l.fonteUrl, l.nome).toMatch(/^https:\/\//);
    }
  });

  it('todas dizem até que ponto a teoria foi confirmada', () => {
    for (const l of linhas) {
      expect(l.confianca, l.nome).toBeTruthy();
      // Só um excerto lido não chega para dar a linha como confirmada.
      if (/excerto/.test(l.fonte!)) expect(l.confianca, l.nome).toBe('por confirmar');
      expect(l.confianca === 'só Stockfish', l.nome).toBe(l.fonte!.startsWith('Stockfish'));
    }
  });

  it('o "E agora?" tem frases curtas e explica os termos técnicos', () => {
    for (const { nome, plano } of linhas) {
      if (!plano) continue;
      expect(palavras(plano.texto), nome).toBeLessThanOrEqual(70);
      for (const frase of plano.texto.split(/(?<=[.!?])\s+/)) expect(palavras(frase), frase).toBeLessThanOrEqual(18);
      for (const [termo, explicacao] of TERMOS) {
        if (termo.test(plano.texto)) expect(plano.texto, nome).toMatch(explicacao);
      }
      expect(plano.texto, nome).not.toMatch(SEM_EXPLICACAO);
    }
  });

  it('o "E agora?" traz a fonte completa ou nenhuma, e é igual para a mesma posição final', () => {
    const porPosicao = new Map<string, string | undefined>();
    for (const { nome, plano, final } of linhas) {
      if (plano?.fonte) expect(plano.fonteUrl, nome).toMatch(/^https:\/\//);
      else expect(plano?.fonteUrl, nome).toBeUndefined();
      if (porPosicao.has(final)) expect(plano?.texto, nome).toBe(porPosicao.get(final));
      porPosicao.set(final, plano?.texto);
    }
  });

  it('nas jogadas imprecisas, as pistas dizem que ficas bem e não que ganhas material', () => {
    for (const l of linhas.filter((x) => x.variante === 'Jogadas imprecisas')) {
      const dicas = l.jogadas.filter((j) => j.cor === l.cor).map((j) => j.dica ?? '').join(' ');
      expect(dicas, l.nome).toMatch(/ficas bem/);
      expect(dicas, l.nome).not.toMatch(/(?<!não )ganhas (um|o|a|uma) (peão|peça|bispo|cavalo|torre|dama)/i);
    }
  });

  it('nenhuma linha é o começo de outra', () => {
    // O treino seguia pela maior, e a mais curta nunca ficava completa.
    for (const l of linhas) {
      const maior = linhas.find((outra) => outra.id.startsWith(`${l.id} `));
      expect(maior?.nome, l.nome).toBeUndefined();
    }
  });

  it('não tem linhas repetidas e joga sempre do mesmo lado', () => {
    expect(new Set(linhas.map((l) => l.id)).size).toBe(linhas.length);
    expect(new Set(linhas.map((l) => l.cor)).size).toBe(1);
  });

  it('todas as linhas acabam numa jogada tua', () => {
    for (const l of linhas) expect(l.jogadas.at(-1)!.cor, l.nome).toBe(l.cor);
  });

  it('ensina uma só jogada por posição, sempre com pista', () => {
    for (const l of linhas) {
      for (const j of l.jogadas.filter((x) => x.cor === l.cor)) {
        const opcoes = repertorio.jogadasEm(j.chave);
        expect(opcoes.map((o) => o.san), `${l.nome}: ${j.chave}`).toEqual([j.san]);
        expect(opcoes[0]!.dica, `${l.nome}: falta a pista de ${j.san}`).toBeTruthy();
      }
    }
  });
});
