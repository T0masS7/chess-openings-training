import { describe, expect, it } from 'vitest';
import { comoEstava, contaDasLinhas, oQueMudou, passoEData } from '../src/interface/passos.ts';
import { Progresso, type Armazem, type Passagem } from '../src/progresso/progresso.ts';
import { passosDaLinha, resumir } from '../src/progresso/resumo.ts';
import type { Linha } from '../src/repertorio/tipos.ts';

function emMemoria(): Armazem {
  const textos = new Map<string, string>();
  return { ler: (chave) => textos.get(chave) ?? null, gravar: (chave, texto) => void textos.set(chave, texto) };
}
const dia = (dias: number, hora = 18) => new Date(2026, 11, 24 + dias, hora).getTime();
const linhaCom = (quantas: number, id = 'Teste/e2e4 e7e5 g1f3 b8c6'): Linha =>
  ({ id, jogadas: Array.from({ length: quantas }, () => ({})) }) as unknown as Linha;
const linha = linhaCom(4);

const certa: Passagem = { erros: 0, comAjuda: false, completa: true, ate: 4 };
const comPista: Passagem = { ...certa, comAjuda: true };
const comErro: Passagem = { ...certa, erros: 1 };

/** Treina a linha nesse dia e devolve o que a app diz no fim. */
function treinar(p: Progresso, passagem: Passagem, quando: number, l = linha): string {
  const antes = comoEstava(l, p, quando);
  p.registar(l.id, passagem, quando);
  return `${oQueMudou(antes, passosDaLinha(l, p), passagem)} ${passoEData(l, p, quando)}`;
}
function aprendida(): Progresso {
  const p = new Progresso(emMemoria());
  p.aprender(linha.id, dia(0), 4);
  return p;
}

describe('Os passos até uma linha ficar sabida', () => {
  it('são três: aprender, acertar no dia seguinte e acertar três dias depois', () => {
    const p = new Progresso(emMemoria());
    expect(passosDaLinha(linha, p)).toBe(0);
    expect(passoEData(linha, p)).toBe('');
    const antes = comoEstava(linha, p, dia(0));
    p.aprender(linha.id, dia(0), 4);
    expect(oQueMudou(antes, passosDaLinha(linha, p), certa)).toBe('Primeiro passo: 1 de 3.');
    expect(passoEData(linha, p, dia(0))).toBe('1 de 3 · Volta amanhã.');
    // De um nível acima do teu, está em pausa: não volta.
    expect(passoEData(linha, p, dia(0), true)).toBe('1 de 3 · É de um nível acima do teu: não entra no treino de hoje.');
    expect(treinar(p, certa, dia(1))).toBe('Passaste de 1 para 2 de 3. 2 de 3 · Volta daqui a 3 dias.');
    expect(treinar(p, certa, dia(4))).toBe('Passaste para 3 de 3: já sabes esta linha! Volta daqui a 7 dias.');
    expect(p.estado(linha.id)).toBe('sabida');
    expect(treinar(p, certa, dia(11))).toBe('Continuas a sabê-la. Volta daqui a 14 dias.');
  });

  it('antes do dia, diz que não contou, e a data não muda', () => {
    const p = aprendida();
    const { volta } = p.marcacao(linha.id)!;
    expect(treinar(p, certa, dia(0, 20))).toBe('Não contou para o passo: ainda não era o dia. 1 de 3 · Volta amanhã.');
    expect(treinar(p, comPista, dia(0, 21))).toBe('Não contou para o passo: ainda não era o dia. 1 de 3 · Volta amanhã.');
    expect(p.marcacao(linha.id)!.volta).toBe(volta);
    treinar(p, certa, dia(1));
    treinar(p, certa, dia(4));
    expect(treinar(p, certa, dia(5))).toBe('Não contou para a data: ainda não era o dia. Volta daqui a 6 dias.');
  });

  it('com pista ficas no mesmo passo; com um erro voltas atrás', () => {
    const p = aprendida();
    expect(treinar(p, comPista, dia(1))).toBe('Ficas em 1 de 3. 1 de 3 · Volta amanhã.');
    expect(treinar(p, comErro, dia(2))).toBe('Ficas em 1 de 3. 1 de 3 · Volta amanhã.');
    treinar(p, certa, dia(3));
    treinar(p, certa, dia(6));
    expect(passosDaLinha(linha, p)).toBe(3);
    expect(treinar(p, comErro, dia(13))).toBe('Voltaste de 3 para 1 de 3. 1 de 3 · Volta amanhã.');
  });

  it('uma linha que já sabias e onde pediste pista fica à espera do último passo', () => {
    const p = aprendida();
    treinar(p, certa, dia(1));
    treinar(p, certa, dia(4));
    treinar(p, certa, dia(11));
    expect(treinar(p, comPista, dia(25))).toMatch(/^Voltaste de 3 para 2 de 3\. 2 de 3/);
    expect(treinar(p, certa, dia(39))).toMatch(/^Passaste para 3 de 3/);
  });

  it('uma linha que ganhou jogadas diz isso, em vez de um passo errado', () => {
    const p = aprendida();
    const maior = linhaCom(6);
    expect(passosDaLinha(maior, p)).toBe(0);
    expect(passoEData(maior, p)).toBe('Tem jogadas novas.');
    p.aprender(maior.id, dia(1), 6);
    expect(passosDaLinha(maior, p)).toBe(1);
  });

  it('o progresso sem datas, de antes da versão 6, também tem passos', () => {
    const armazem = emMemoria();
    const registo = { vezes: 3, erros: 0, ajudas: 0, dificuldade: 0.2 };
    armazem.gravar('treino-de-aberturas', JSON.stringify({
      app: 'treino-de-aberturas', versao: 1, nivel: 1,
      linhas: { [linha.id]: { ...registo, seguidas: 1 }, 'Teste/d2d4': { ...registo, seguidas: 2 } },
    }));
    const p = new Progresso(armazem);
    expect(passosDaLinha(linha, p)).toBe(1);
    expect(passosDaLinha(linhaCom(1, 'Teste/d2d4'), p)).toBe(3);
  });
});

describe('A conta das linhas', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((x) => linhaCom(4, `Teste/${x}`)) as [Linha, Linha, Linha];

  it('mexe logo no primeiro treino, e outra vez a cada passo', () => {
    const p = new Progresso(emMemoria());
    const passos = () => resumir([a, b, c], p);
    expect(passos()).toMatchObject({ total: 3, sabidas: 0, aAprender: 0, passos: 0 });
    p.aprender(a.id, dia(0), 4);
    expect(passos()).toMatchObject({ aAprender: 1, passos: 1 });
    p.registar(a.id, certa, dia(1));
    expect(passos()).toMatchObject({ aAprender: 1, passos: 2 });
    p.registar(a.id, certa, dia(4));
    expect(passos()).toMatchObject({ sabidas: 1, aAprender: 0, passos: 0 });
  });

  it.each([
    [{ total: 8, sabidas: 1, aAprender: 2 }, '1 sabida · 2 a aprender · de 8'],
    [{ total: 8, sabidas: 3, aAprender: 0 }, '3 sabidas · de 8'],
    [{ total: 8, sabidas: 0, aAprender: 1 }, '1 a aprender · de 8'],
    [{ total: 8, sabidas: 0, aAprender: 0 }, '8 linhas por aprender'],
    [{ total: 1, sabidas: 0, aAprender: 0 }, '1 linha por aprender'],
    [{ total: 8, sabidas: 8, aAprender: 0 }, 'sabes as 8'],
    [{ total: 1, sabidas: 1, aAprender: 0 }, 'sabida'],
  ])('escreve %o', (conta, texto) => expect(contaDasLinhas(conta).replaceAll('\u00a0', ' ')).toBe(texto));
});
