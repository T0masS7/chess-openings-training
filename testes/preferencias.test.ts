import { describe, expect, it } from 'vitest';
import { Preferencias } from '../src/interface/preferencias.ts';
import { Progresso, type Armazem } from '../src/progresso/progresso.ts';
import { resumir } from '../src/progresso/resumo.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { organizar } from '../src/repertorio/catalogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { encontrarVariante, escolher, escolherRevisao, origemDaLinha } from '../src/treino/escolha.ts';

function emMemoria(inicial: Record<string, string> = {}): Armazem & { textos: Map<string, string> } {
  const textos = new Map(Object.entries(inicial));
  return { textos, ler: (c) => textos.get(c) ?? null, gravar: (c, t) => void textos.set(c, t) };
}
const CHAVE = 'treino-de-aberturas.preferencias';

describe('Preferencias', () => {
  it('começa em automático, castanho, sem som e sem último treino', () => {
    const p = new Preferencias(emMemoria());
    expect([p.tema, p.tabuleiro, p.som, p.ultimo]).toEqual(['auto', 'castanho', false, null]);
  });

  it('quem vem da versão 3 fica com a barra de vantagem ligada, e pode desligá-la', () => {
    const armazem = emMemoria({ [CHAVE]: '{"tema":"escuro","tabuleiro":"azul","som":true,"ultimo":null}' });
    const p = new Preferencias(armazem);
    expect([p.tema, p.barra]).toEqual(['escuro', true]);
    p.barra = false;
    expect(new Preferencias(armazem).barra).toBe(false);
  });

  it('quem vem de antes ainda não viu a semana, e a app lembra-se de quando a viste', () => {
    const armazem = emMemoria({ [CHAVE]: '{"tema":"escuro","tabuleiro":"azul","som":true,"ultimo":null}' });
    const p = new Preferencias(armazem);
    expect([p.semanaVista, p.tema]).toEqual([0, 'escuro']);
    p.semanaVista = 1_798_000_000_000;
    expect(new Preferencias(armazem).semanaVista).toBe(1_798_000_000_000);
  });

  it('lembra-se de tudo', () => {
    const armazem = emMemoria();
    const p = new Preferencias(armazem);
    p.tema = 'claro';
    p.tabuleiro = 'azul';
    p.som = true;
    p.ultimo = { abertura: 'Caro-Kann', variante: 'Avanço' };
    const outra = new Preferencias(armazem);
    expect([outra.tema, outra.tabuleiro, outra.som]).toEqual(['claro', 'azul', true]);
    expect(outra.ultimo).toEqual({ abertura: 'Caro-Kann', variante: 'Avanço' });
  });

  it('lembra-se de uma linha só, mas nunca sem a variante', () => {
    const ultimo = { abertura: 'Caro-Kann', variante: 'Advance Variation', linha: 'Caro-Kann/e2e4 c7c6' };
    const armazem = emMemoria();
    new Preferencias(armazem).ultimo = ultimo;
    expect(new Preferencias(armazem).ultimo).toEqual(ultimo);
    const semVariante = emMemoria({ [CHAVE]: '{"ultimo":{"abertura":"Caro-Kann","linha":"x"}}' });
    expect(new Preferencias(semVariante).ultimo).toEqual({ abertura: 'Caro-Kann' });
  });

  it('não mexe no progresso', () => {
    const armazem = emMemoria();
    new Progresso(armazem).registar('a', { erros: 1, comAjuda: false, completa: true });
    const antes = armazem.textos.get('treino-de-aberturas');
    new Preferencias(armazem).tema = 'escuro';
    expect(armazem.textos.get('treino-de-aberturas')).toBe(antes);
  });

  it.each(['{estragado', 'null', '[]', '{"tema":"roxo","tabuleiro":3,"som":"sim","ultimo":7}'])(
    'aguenta dados estragados: %s',
    (texto) => {
      const p = new Preferencias(emMemoria({ [CHAVE]: texto }));
      expect([p.tema, p.tabuleiro, p.som, p.ultimo]).toEqual(['auto', 'castanho', false, null]);
    },
  );

  it('continua a funcionar se o navegador não deixar gravar', () => {
    const p = new Preferencias({
      ler: () => null,
      gravar: () => {
        throw new Error('cheio');
      },
    });
    p.som = true;
    expect(p.som).toBe(true);
  });
});

describe('o que treinar', () => {
  const pgn = (variante: string, jogadas: string) =>
    `[Event "Teste"]\n[Orientation "black"]\n[Variante "${variante}"]\n\n${jogadas} *`;
  const aberturas = organizar(
    lerAbertura([pgn('Um', '1. e4 c6'), pgn('Um', '1. d4 d5'), pgn('Dois', '1. c4 e5')].join('\n\n'), 't.pgn'),
  );

  const novo = () => new Progresso(emMemoria());

  it('encontra tudo, uma abertura ou uma variante', () => {
    expect(escolher({}, aberturas, novo())?.linhas()).toHaveLength(3);
    expect(escolher({ abertura: 'Teste' }, aberturas, novo())?.titulo).toBe('Teste');
    const variante = escolher({ abertura: 'Teste', variante: 'Um' }, aberturas, novo());
    expect(variante?.titulo).toBe('Teste: Um');
    expect(variante?.linhas()).toHaveLength(2);
  });

  it('treina só uma linha, e o "Continuar treino" volta a encontrá-la', () => {
    for (const linha of aberturas[0]!.linhas) {
      const escolha = escolher(origemDaLinha(linha), aberturas, novo())!;
      expect(escolha.linhas()).toEqual([linha]);
      expect(escolha.titulo).toBe(`${linha.variante}: ${linha.nome}`);
      expect(escolher(escolha.origem, aberturas, novo())?.linhas()).toEqual([linha]);
    }
    const origem = { abertura: 'Teste', variante: 'Um', linha: 'Teste/a2a4' };
    expect(escolher(origem, aberturas, novo())).toBeNull();
  });

  it('encontra a página de uma variante', () => {
    expect(encontrarVariante({ abertura: 'Teste', variante: 'Dois' }, aberturas)?.linhas).toHaveLength(1);
    expect(encontrarVariante({ abertura: 'Teste' }, aberturas)).toBeUndefined();
    expect(encontrarVariante({}, aberturas)).toBeUndefined();
  });

  it('devolve null se a abertura já não existir', () => {
    expect(escolher({ abertura: 'Apagada' }, aberturas, novo())).toBeNull();
    expect(escolher({ abertura: 'Teste', variante: 'Outra' }, aberturas, novo())).toBeNull();
    expect(escolher({}, [], novo())).toBeNull();
  });

  it('para rever ficam só as linhas em que chegou o dia, mesmo as que já sabes', () => {
    const p = novo();
    const [a, b, c] = aberturas[0]!.linhas;
    expect(escolherRevisao(aberturas[0]!, p)).toBeNull();
    const haDias = (dias: number) => Date.now() - dias * 24 * 60 * 60 * 1000;
    const limpa = { erros: 0, comAjuda: false, completa: true };
    for (const dias of [20, 18, 14]) p.registar(a!.id, limpa, haDias(dias));
    p.registar(b!.id, { ...limpa, erros: 1 }, haDias(3));
    p.registar(c!.id, limpa);
    expect(escolherRevisao(aberturas[0]!, p)?.linhas()).toEqual([a, b]);
    expect(resumir(aberturas[0]!.linhas, p)).toEqual({ total: 3, sabidas: 1, aAprender: 2, passos: 2, aRever: [a, b] });
  });
});

describe('Jogo.vista', () => {
  const jogo = new Jogo();
  for (const san of ['e4', 'f5', 'Qh5+', 'g6']) jogo.jogarSan(san);

  it('mostra qualquer posição anterior sem mexer na partida', () => {
    const fen = jogo.fen;
    expect(jogo.vista(0)).toEqual({ fen: new Jogo().fen, vez: 'brancas', emXeque: false });
    expect(jogo.vista(3)).toMatchObject({ vez: 'pretas', emXeque: true, ultimo: { san: 'Qh5+' } });
    expect(jogo.vista()).toMatchObject({ fen, vez: 'brancas', emXeque: false, ultimo: { san: 'g6' } });
    expect(jogo.fen).toBe(fen);
  });

  it('também funciona antes da primeira jogada', () => {
    expect(new Jogo().vista()).toMatchObject({ vez: 'brancas', emXeque: false });
  });
});
