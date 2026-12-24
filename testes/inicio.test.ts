import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura, lerImportado } from '../src/repertorio/pgn.ts';
import { pesquisar } from '../src/repertorio/pesquisa.ts';
import { codigosEco, retratoDaVariante } from '../src/repertorio/retrato.ts';
import { agruparVariantes } from '../src/treino/grupos.ts';

const ler = (f: string) => lerAbertura(readFileSync(new URL(`../aberturas/${f}`, import.meta.url), 'utf8'), f);
const linhas = [...ler('caro-kann.pgn'), ...ler('london.pgn')];
const [caro, london] = organizar(linhas) as [ReturnType<typeof organizar>[0], ReturnType<typeof organizar>[0]];
const slav = organizar(ler('slav.pgn'))[0]!;

describe('grupos do início', () => {
  const nomes = (variantes: typeof caro.variantes) =>
    Object.fromEntries(agruparVariantes(variantes).map((g) => [g.titulo, g.variantes.map((v) => v.nome)]));

  it('arruma a Caro-Kann', () => {
    expect(nomes(caro.variantes)).toEqual({
      Principais: ['Advance Variation', 'Exchange Variation', 'Classical Variation'],
      'Outras respostas': ['Contra 2.Cf3', 'Hillbilly Attack', 'Contra 2.Cc3'],
      Armadilhas: ['Armadilhas'],
      Raras: ['Contra 2.f4', 'Breyer Variation', 'Accelerated Panov Attack', 'Fantasy Variation (Maróczy)', '2.Dh5, 2.Df3 e 2.e5'],
      'Castigar erros': ['Castigar erros', 'Jogadas imprecisas'],
    });
  });

  it('arruma o London', () => {
    expect(nomes(london.variantes)).toEqual({
      Principais: ['Contra ...d5', 'Contra ...Cf6 e ...g6', 'Contra ...c5 cedo'],
      'Outras respostas': ['Contra 2...Bf5', 'Contra 2...e6', 'Contra 2...Cc6', 'Englund Gambit', 'Horwitz Defense'],
      Armadilhas: ['Armadilhas'],
      Raras: ['Contra ...d6', 'Mikenas Defense', 'Dutch Defense', 'Com ...Ch5 a atacar o bispo'],
      'Castigar erros': ['Castigar erros', 'Jogadas imprecisas'],
    });
  });

  it('arruma a Slav: primeiro o Gambito da Dama, e o resto pela frequência', () => {
    expect(nomes(slav.variantes)).toEqual({
      Principais: ['Czech Variation', 'Contra 4.Cc3, sem 5.a4', 'Quiet Variation', 'Exchange Variation', 'Contra 3.Cc3'],
      'Outras respostas': ['Accelerated London System', 'Contra 2.Cf3', 'Contra 2.Cc3', 'Contra 2.e3'],
      Raras: ['Levitsky Attack', 'Contra 1.c4', 'Contra 1.Cf3'],
      'Castigar erros': ['Jogadas imprecisas'],
    });
  });

  it('uma abertura importada fica num só grupo', () => {
    const [minha] = organizar(lerImportado('[Orientation "white"]\n\n1. e4 e5 2. Nf3 *', 'A minha').linhas);
    expect(agruparVariantes(minha!.variantes)).toHaveLength(1);
  });
});

describe('retrato de uma variante', () => {
  const retrato = (abertura: typeof caro, nome: string) => {
    const { sans, exemplo } = retratoDaVariante(abertura.variantes.find((v) => v.nome === nome)!);
    return `${sans.join(' ')}${exemplo ? ' (exemplo)' : ''}`;
  };

  it('para na posição que dá o nome à variante', () => {
    expect(retrato(caro, 'Advance Variation')).toBe('e4 c6 d4 d5 e5');
    expect(retrato(caro, 'Classical Variation')).toBe('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5');
    expect(retrato(london, 'Englund Gambit')).toBe('d4 e5');
  });

  it('sem nome técnico, usa as jogadas escritas na descrição', () => {
    expect(retrato(caro, 'Contra 2.Cf3')).toBe('e4 c6 Nf3');
    expect(retrato(london, 'Contra ...Cf6 e ...g6')).toBe('d4 Nf6 Bf4 g6');
    expect(retrato(caro, 'Castigar erros')).toBe('e4 c6 Bc4 d5 Nf3 dxc4 (exemplo)');
  });

  it('junta os códigos ECO', () => {
    const eco = (abertura: typeof caro, nome: string) => codigosEco(abertura.variantes.find((v) => v.nome === nome)!.linhas);
    expect(eco(caro, 'Advance Variation')).toBe('B12');
    expect(eco(caro, 'Classical Variation')).toBe('B18–B19');
    expect(eco(london, 'Contra ...c5 cedo')).toBe('A45, B13, D00');
    expect(codigosEco([])).toBe('');
  });
});

describe('pesquisa', () => {
  const nomes = (texto: string) => pesquisar(linhas, texto).map((l) => l.nome);

  it('por nome, com ou sem acentos, e por mais do que uma palavra', () => {
    expect(nomes('tal')).toEqual(['Tal Variation']);
    expect(nomes('adv TAL')).toEqual(['Tal Variation']);
    expect(nomes('flohr')).toEqual(['Flohr Variation']);
    expect(nomes('não existe')).toEqual([]);
    expect(nomes('   ')).toEqual([]);
  });

  it('a Fantasia encontra-se pelos três nomes', () => {
    const esperado = ['Linha principal (3...dxe4 e 4...e5)', 'Fantasy Variation (Maróczy): 5.dxe5'];
    for (const texto of ['Fantasy', 'Maróczy', 'maroczy', 'fantasia']) expect(nomes(texto), texto).toEqual(esperado);
  });

  it('pelos nomes da versão 2', () => {
    expect(nomes('avanço')).toHaveLength(8);
    expect(nomes('baioneta')).toEqual(['Bayonet Attack: 6.e6', 'Bayonet Attack: 6.h4']);
    expect(nomes('holandesa')).toHaveLength(2);
  });

  it('por código ECO', () => {
    expect(nomes('B19')).toHaveLength(3);
    expect(nomes('a80')).toEqual(['Com ...Be7', 'Com ...b6']);
  });

  it('por jogada, em português ou em inglês, com ou sem número', () => {
    const doisCf3 = linhas.filter((l) => l.jogadas[2]!.san === 'Nf3').map((l) => l.nome);
    expect(doisCf3).toHaveLength(6);
    for (const texto of ['2.Cf3', '2.Nf3', '1.e4 c6 2.Cf3', '1. e4 c6 2. Cf3']) {
      expect(nomes(texto), texto).toEqual(doisCf3);
    }
    expect(nomes('2...Bf5')).toHaveLength(2);
    expect(nomes('Dxa1')).toEqual(['Steinitz Countergambit: ...Db6 e o isco em f5']);
  });
});
