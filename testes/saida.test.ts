import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { explicarSaida, ultimaDoRepertorio } from '../src/interface/explicar-saida.ts';
import { Progresso } from '../src/progresso/progresso.ts';
import { Jogo, type Cor } from '../src/regras/jogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';

const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));
const todas = new Map([...Map.groupBy(linhas, (l) => l.abertura)].map(([nome, delas]) => [nome, new Repertorio(delas)] as const));
const so = (...nomes: string[]) => new Map([...todas].filter(([nome]) => nomes.includes(nome)));

function noFim(jogadas: string, cor: Cor, ligadas = so('Caro-Kann', 'Sistema London'), escondida?: (chave: string) => boolean) {
  const jogo = new Jogo();
  for (const san of jogadas.split(' ')) expect(jogo.jogarSan(san), san).toBeTruthy();
  const progresso = new Progresso({ ler: () => null, gravar: () => {} });
  const { saida, ...frases } = explicarSaida({ jogo, cor, ligadas, todas, progresso, escondida });
  return { ...frases, ate: saida && ultimaDoRepertorio(saida, cor) };
}

describe('até onde seguiste o repertório', () => {
  it('saíste tu, de pretas: a última certa foi a jogada anterior', () => {
    const { texto, nota, tom, ate } = noFim('e4 c6 d4 h6', 'pretas');
    expect(ate).toBe(1);
    expect(texto).toBe('Saíste do repertório com 2...h6.');
    expect(nota).toBe('Em "Caro-Kann", a tua linha era 2...d5.');
    expect(tom).toBe('desvio');
  });

  it('se a tua jogada é um erro por resolver, não diz a da linha', () => {
    const jogo = new Jogo();
    for (const san of ['e4', 'c6', 'd4']) jogo.jogarSan(san);
    const [certa, outra] = [jogo.chave, 'outra posição'].map((qual) => noFim('e4 c6 d4 h6', 'pretas', undefined, (chave) => chave === qual));
    expect(certa).toMatchObject({ texto: 'Saíste do repertório com 2...h6.', nota: 'Em "Caro-Kann", a tua linha era outra.' });
    expect(outra!.nota).toBe('Em "Caro-Kann", a tua linha era 2...d5.');
  });

  it('saíste tu, de brancas', () => {
    const { texto, nota, ate } = noFim('d4 d5 h3', 'brancas');
    expect(ate).toBe(1);
    expect(texto).toBe('Saíste do repertório com 2.h3.');
    expect(nota).toBe('Em "Sistema London", a tua linha era 2.Bf4.');
  });

  it('saiu ele, com uma jogada sem linha', () => {
    const { texto, nota, tom, ate } = noFim('e4 c6 a4 d5', 'pretas');
    expect(ate).toBe(1);
    expect(texto).toBe('Seguiste a tua linha até ele jogar 2.a4.');
    expect(nota).toContain('a app não tem linhas para essa resposta');
    expect(tom).toBe('certo');
  });

  it('saiu ele, com uma jogada que se treina noutro grupo', () => {
    const { texto, nota } = noFim('e4 e5 Nf3 d6 d4', 'brancas', so('Italian Game'));
    expect(texto).toBe('Seguiste a tua linha até ele jogar 2...d6.');
    expect(nota).toContain('"2.Cf3: outras respostas". Podes ligá-lo em Aberturas');
  });

  it('a partida acabou antes da linha', () => {
    expect(noFim('e4 c6 d4 d5', 'pretas')).toMatchObject({ texto: 'Seguiste a tua linha até a partida acabar.', ate: 2 });
  });

  it('nenhuma abertura ligada apareceu, mas era parecida com uma desligada', () => {
    const { texto, nota, ate } = noFim('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 'brancas');
    expect(ate).toBeNull();
    expect(texto).toBe('Nenhuma das tuas aberturas apareceu nesta partida.');
    expect(nota).toBe('Foi parecida com "Italian Game". Está em Aberturas, se a quiseres ligar.');
  });

  it('segue uma linha inteira até ao fim', () => {
    const linha = linhas.find((l) => l.abertura === 'Caro-Kann')!;
    const jogo = linha.jogadas.map((j) => j.san).join(' ');
    expect(noFim(jogo, 'pretas').texto).toBe('Seguiste a tua linha até ao fim!');
  });
});
