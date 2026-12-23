import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Jogo } from '../src/regras/jogo.ts';
import { LINHAS_ANTIGAS, VARIANTES_ANTIGAS } from '../src/repertorio/nomes-antigos.ts';
import { nomeDuranteOTreino, ultimoNome } from '../src/repertorio/nomes.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { posicoes } from '../src/repertorio/tipos.ts';

const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));

const jogar = (lances: string) => {
  const jogo = new Jogo();
  for (const san of lances.split(' ')) if (!jogo.jogarSan(san)) throw new Error(`ilegal: ${san}`);
  return jogo.posicoes;
};

describe('nomes técnicos', () => {
  it('compara a posição, e não a ordem das jogadas', () => {
    const esperado = { eco: 'B13', nome: 'Caro-Kann Defense: Exchange Variation' };
    expect(ultimoNome(jogar('e4 c6 d4 d5 exd5 cxd5 Nf3 Nc6'))).toEqual(esperado);
    expect(ultimoNome(jogar('e4 c6 Nf3 d5 exd5 cxd5 d4 Nc6'))).toEqual(esperado);
  });

  it('numa posição sem nome, fica o último que conhecia', () => {
    expect(ultimoNome(jogar('e4 c6 d4 d5 e5 Bf5 h4 h5'))?.nome).toBe('Caro-Kann Defense: Advance Variation, Tal Variation');
    expect(ultimoNome([])).toBeUndefined();
  });

  it('todas as linhas da app têm nome e ECO', () => {
    for (const l of linhas) {
      expect(l.oficial?.eco, `${l.nome}: corre "npm run nomes"`).toMatch(/^[A-E]\d\d$/);
      expect(ultimoNome(posicoes(l))).toEqual(l.oficial);
    }
  });

  it('a Fantasia mostra o nome mais conhecido e também o do Lichess', () => {
    expect(ultimoNome(jogar('e4 c6 d4 d5 f3'))).toEqual({
      eco: 'B12',
      nome: 'Caro-Kann Defense: Fantasy Variation (Maróczy)',
    });
  });

  it('os nomes antigos apontam para nomes que existem', () => {
    const variantes = new Set(linhas.map((l) => `${l.abertura}: ${l.variante}`));
    for (const [abertura, nomes] of Object.entries(VARIANTES_ANTIGAS)) {
      for (const novo of Object.values(nomes)) expect(variantes).toContain(`${abertura}: ${novo}`);
    }
    const nomes = new Set(linhas.map((l) => l.nome));
    expect(Object.keys(LINHAS_ANTIGAS).filter((n) => !nomes.has(n))).toEqual([]);
  });
});

describe('durante o treino', () => {
  it('o nome é sempre de uma posição que já está no tabuleiro', () => {
    for (const l of linhas) {
      const todas = posicoes(l);
      todas.forEach((_, i) => {
        const jogadas = todas.slice(0, i + 1);
        const nome = nomeDuranteOTreino(jogadas)?.nome;
        const vistos = jogadas.map((p) => ultimoNome([p])?.nome);
        expect(vistos, `${l.nome}, jogada ${i + 1}`).toContain(nome);
      });
    }
  });

  it('esconde o nome que anuncia a troca de damas', () => {
    const posicao = jogar('e4 c6 Nf3 d5 d3');
    expect(ultimoNome(posicao)?.nome).toBe('Caro-Kann Defense: Endgame Offer');
    expect(nomeDuranteOTreino(posicao)?.nome).toBe('Caro-Kann Defense');
  });
});
