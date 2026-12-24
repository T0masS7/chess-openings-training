import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aMeio, mexe } from '../src/interface/barra-vantagem.ts';
import { Motor } from '../src/motor/motor.ts';
import { MATE } from '../src/motor/uci.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { posicoes } from '../src/repertorio/tipos.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';
import { Avaliador } from '../src/vantagem/avaliador.ts';
import { doLado, escreverVantagem, explicarVantagem, probabilidade } from '../src/vantagem/vantagem.ts';
import { vantagens } from '../src/vantagem/vantagens.ts';

const pasta = new URL('../aberturas/', import.meta.url);
const linhas = readdirSync(pasta).flatMap((f) => lerAbertura(readFileSync(new URL(f, pasta), 'utf8'), f));

const depoisDe = (lances: string) => {
  const jogo = new Jogo();
  for (const san of lances.split(' ')) if (!jogo.jogarSan(san)) throw new Error(`ilegal: ${san}`);
  return jogo;
};

describe('vantagem', () => {
  it('a probabilidade de vitória é a do Lichess', () => {
    expect(probabilidade(0)).toBe(50);
    expect(probabilidade(100)).toBeCloseTo(59.1, 1);
    expect(probabilidade(-300)).toBeCloseTo(24.9, 1);
    expect(probabilidade(MATE - 1)).toBe(probabilidade(1000));
  });

  it('escreve o valor em peões ou "mate em N"', () => {
    expect([130, 0, -4, -45, MATE - 3, -MATE + 1, MATE].map(escreverVantagem)).toEqual([
      '+1,3', '0,0', '0,0', '−0,4', 'mate em 3', 'mate em 1', 'xeque-mate',
    ]);
  });

  it('explica em palavras quem está melhor', () => {
    expect([10, 150, -300, 900, -MATE + 2].map(explicarVantagem)).toEqual([
      'jogo igual',
      'estás um pouco melhor',
      'estás pior',
      'estás a ganhar',
      'contra ti',
    ]);
  });

  it('muda de lado sem deixar zeros negativos', () => {
    expect(doLado(30, 'pretas')).toBe(-30);
    expect(Object.is(doLado(0, 'pretas'), 0)).toBe(true);
  });
});

describe('barra de vantagem', () => {
  it('não treme com diferenças mínimas, mas elas não se somam', () => {
    expect(mexe(null, 50)).toBe(true);
    expect(mexe(50, 50.9)).toBe(false);
    expect(mexe(50, 48.8)).toBe(true);
    // Compara com o sítio onde a barra está, e não com o último valor.
    const movimentos = [50.4, 50.8, 51.2].filter((nova) => mexe(50, nova));
    expect(movimentos).toEqual([51.2]);
  });

  it('o número vai sempre na mesma direção e acaba no valor certo', () => {
    const passos = [0, 0.2, 0.4, 0.6, 0.8, 1].map((parte) => aMeio(-120, 300, parte));
    expect(passos[0]).toBe(-120);
    expect(passos.at(-1)).toBe(300);
    expect([...passos].sort((a, b) => a - b)).toEqual(passos);
    // Assenta devagar: a primeira metade do tempo faz mais de metade do caminho.
    expect(aMeio(0, 100, 0.5)).toBeGreaterThan(50);
  });

  it('a sair de um mate, começa onde a barra está cheia', () => {
    expect(aMeio(MATE - 2, 200, 0)).toBe(1000);
    expect(aMeio(-MATE + 2, 200, 0)).toBe(-1000);
  });
});

describe('avaliações das linhas', () => {
  it('todas as posições já vêm avaliadas, para o motor não trabalhar durante o treino', () => {
    const avaliacoes = new Avaliacoes();
    for (const l of linhas) {
      for (const chave of [l.jogadas[0]!.chave, ...posicoes(l)]) {
        expect(avaliacoes.ler(chave), `${l.nome}: corre "npm run avaliar"`).toBeDefined();
      }
    }
  });

  it('são do ponto de vista das brancas', () => {
    // Nas linhas de castigar erros, quem treina acaba sempre melhor.
    const avaliacoes = new Avaliacoes();
    for (const l of linhas.filter((x) => x.variante === 'Castigar erros')) {
      expect(doLado(avaliacoes.ler(l.final)!.pontos, l.cor), l.nome).toBeGreaterThan(50);
    }
  });
});

describe('vantagens de um jogo', () => {
  it('dá uma por posição, a começar na inicial', () => {
    const todas = vantagens(depoisDe('e4 c6 d4 d5'), new Avaliacoes());
    expect(todas).toHaveLength(5);
    expect(todas.every(Boolean)).toBe(true);
    expect(vantagens(depoisDe('a3 h5'), new Avaliacoes()).slice(1)).toEqual([undefined, undefined]);
  });

  it('um mate ou um empate valem só para aquele jogo', () => {
    const avaliacoes = new Avaliacoes();
    expect(vantagens(depoisDe('f3 e5 g4 Qh4#'), avaliacoes).at(-1)).toEqual({ pontos: -MATE });
    const repetido = vantagens(depoisDe('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'), avaliacoes);
    expect(repetido.at(-1)).toEqual({ pontos: 0 });
    expect(repetido[0]).toEqual(avaliacoes.ler(new Jogo().chave));
  });
});

describe('Avaliador', () => {
  /** Um motor a fingir, que responde sempre o mesmo. */
  function motorFalso(linhasDoMotor: string[]) {
    const pedidos: string[] = [];
    let receber = (_: string) => {};
    const motor = new Motor({
      enviar(comando) {
        if (comando === 'uci') queueMicrotask(() => receber('uciok'));
        if (!comando.startsWith('go')) return;
        pedidos.push(comando);
        queueMicrotask(() => [...linhasDoMotor, 'bestmove e7e5'].forEach((l) => receber(l)));
      },
      ouvir: (aoReceber) => (receber = aoReceber),
      fechar: () => {},
    });
    return { motor, pedidos };
  }

  it('mostra as contas a meio sem as guardar, e guarda as finais do ponto de vista das brancas', async () => {
    const { motor, pedidos } = motorFalso([
      'info depth 3 score cp 90 pv a7a6',
      'info depth 9 score cp 20 pv e7e5',
      'info depth 12 score cp 30 pv e7e5',
    ]);
    const avaliacoes = new Avaliacoes();
    const jogo = depoisDe('a3');
    const vistos: [number, boolean][] = [];
    const avaliador = new Avaliador(() => motor, avaliacoes);
    const feita = await avaliador.avaliar(jogo, ({ pontos }) => vistos.push([pontos, avaliacoes.ler(jogo.chave) !== undefined]));
    expect(vistos).toEqual([[-20, false], [-30, false]]);
    expect(avaliacoes.ler(jogo.chave)).toEqual({ pontos: -30, melhor: 'e7e5' });
    expect(feita).toEqual({ pontos: -30, melhor: 'e7e5' });
    await avaliador.avaliar(jogo);
    expect(pedidos).toHaveLength(1);
  });
});
