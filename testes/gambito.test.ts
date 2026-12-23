import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Jogo, chaveDaPosicao } from '../src/regras/jogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';
import { posicoes } from '../src/repertorio/tipos.ts';
import { explicacaoDaPosicao, explicarGambito, peoesAMais } from '../src/vantagem/gambito.ts';

const pasta = new URL('../aberturas/', import.meta.url);
const aberturas = readdirSync(pasta).map((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));
const linhas = aberturas.flat();

const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9 };
/** O material das brancas menos o das pretas. */
const material = (chave: string) =>
  [...chave.split(' ')[0]!].reduce((soma, letra) => {
    const valor = VALOR[letra.toLowerCase() as keyof typeof VALOR] ?? 0;
    return soma + (letra === letra.toUpperCase() ? valor : -valor);
  }, 0);

/** Aqui não há gambito nenhum: o peão de d5 é recuperado logo a seguir. */
const RECUPERA_JA = 'Modern Variation: 5.Bb5+';

const depoisDe = (lances: string) => {
  const jogo = new Jogo();
  for (const san of lances.split(' ')) if (!jogo.jogarSan(san)) throw new Error(`ilegal: ${san}`);
  return jogo.chave;
};

describe('gambitos', () => {
  it('todas as linhas que acabam com material a menos dizem o que ganhas em troca', () => {
    const aMenos = linhas
      .filter((l) => material(l.final) * (l.cor === 'brancas' ? 1 : -1) < 0)
      .filter((l) => l.nome !== RECUPERA_JA);
    expect(aMenos.length).toBeGreaterThan(8);
    for (const l of aMenos) expect(l.emTroca, `${l.abertura}: ${l.nome}`).toBeTruthy();
  });

  it('o que ganhas em troca está escrito em frases curtas', () => {
    for (const { nome, emTroca } of linhas) {
      if (!emTroca) continue;
      expect(emTroca.split(/\s+/).length, nome).toBeLessThanOrEqual(35);
      for (const frase of emTroca.split(/(?<=[.!?])\s+/)) {
        expect(frase.split(/\s+/).length, frase).toBeLessThanOrEqual(18);
      }
    }
  });

  it('conta os peões a mais e a menos', () => {
    expect(peoesAMais(chaveDaPosicao(new Jogo().fen), 'brancas')).toBe(0);
    const dois = depoisDe('e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2');
    expect(peoesAMais(dois, 'brancas')).toBe(-2);
    expect(peoesAMais(dois, 'pretas')).toBe(2);
    expect(peoesAMais(depoisDe('e4 e5 Nf3 Nc6 Bb5 a6 Bxc6'), 'brancas')).toBeUndefined();
  });

  it('com a barra negativa, diz o que deste em vez de "estás pior"', () => {
    const dois = depoisDe('e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2');
    const um = depoisDe('e4 e5 f4 exf4');
    const oferecido = depoisDe('e4 e5 f4');
    expect(explicarGambito(-80, dois, 'brancas')).toBe('deste dois peões de propósito');
    expect(explicarGambito(-80, um, 'brancas')).toBe('deste um peão de propósito');
    expect(explicarGambito(-80, oferecido, 'brancas')).toBe('é o risco do gambito');
    // Sem desvantagem não há nada para explicar.
    expect(explicarGambito(-10, oferecido, 'brancas')).toBe('jogo igual');
    expect(explicarGambito(-3, um, 'brancas')).toBe('jogo igual');
    expect(explicarGambito(90, um, 'brancas')).toBe('estás um pouco melhor');
  });

  it('a explicação não depende da linha, para não anunciar se o adversário aceita', () => {
    const gambito = new Repertorio(aberturas.find(([l]) => l!.abertura === "King's Gambit")!);
    const aceites = gambito.linhas.filter((l) => l.emTroca);
    expect(aceites.length).toBeGreaterThan(0);
    expect(aceites.length).toBeLessThan(gambito.linhas.length);
    for (const l of gambito.linhas) expect(gambito.eGambito(posicoes(l)[2]!), l.nome).toBe(true);
    expect(explicacaoDaPosicao(gambito, depoisDe('e4 e5 f4'), 'brancas')(-80)).toBe('é o risco do gambito');
  });

  it('fora dos gambitos, a barra continua a dizer o mesmo', () => {
    for (const abertura of aberturas) {
      if (abertura.some((l) => l.emTroca)) continue;
      const repertorio = new Repertorio(abertura);
      const [l] = abertura;
      expect(explicacaoDaPosicao(repertorio, l!.final, l!.cor)(-150)).toBe('estás um pouco pior');
    }
  });
});
