import { describe, expect, it } from 'vitest';
import { Jogo } from '../src/regras/jogo.ts';

/** Tudo o que um jogo sabe dizer sobre o que já aconteceu. */
const retrato = (jogo: Jogo) => ({
  fen: jogo.fen,
  historico: jogo.historico,
  posicoes: jogo.posicoes,
  chaves: jogo.chaves,
  percurso: jogo.percurso,
  vistas: jogo.chaves.map((_, n) => jogo.vista(n)),
  agora: jogo.vista(),
  fim: jogo.fim,
  possiveis: jogo.possiveis,
});

/** O mesmo jogo, jogado do princípio e sem nunca ter lido o histórico a meio. */
function deNovo(jogadas: readonly string[], fen?: string): Jogo {
  const jogo = new Jogo(fen);
  for (const san of jogadas) if (!jogo.jogarSan(san)) throw new Error(`ilegal: ${san}`);
  return jogo;
}

/** Joga uma a uma, a ler o histórico entre jogadas, e depois anula tudo. Compara sempre com um jogo novo. */
function confirmar(texto: string, fen?: string): Jogo {
  const jogadas = texto.split(' ');
  const jogo = new Jogo(fen);
  expect(jogo.historico).toEqual([]);
  jogadas.forEach((san, i) => {
    expect(jogo.jogarSan(san), san).not.toBeNull();
    expect(retrato(jogo)).toEqual(retrato(deNovo(jogadas.slice(0, i + 1), fen)));
  });
  for (let i = jogadas.length - 1; i >= 0; i--) {
    jogo.desfazer();
    expect(retrato(jogo)).toEqual(retrato(deNovo(jogadas.slice(0, i), fen)));
  }
  return deNovo(jogadas, fen);
}

describe('histórico do jogo', () => {
  it('roque para os dois lados', () => {
    const jogo = confirmar('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 d3 Bg4 Nc3 Qd7 Be3 O-O-O');
    expect(jogo.historico.map(({ uci }) => uci)).toEqual(expect.arrayContaining(['e1g1', 'e8c8']));
  });

  it('en passant', () => {
    expect(confirmar('e4 a6 e5 d5 exd6 cxd6').historico[4]).toMatchObject({ uci: 'e5d6', captura: 'p' });
  });

  it('promoção, com e sem captura', () => {
    expect(confirmar('b8=Q+ Kd7 Qxa7+', 'r3k3/pP6/8/8/8/8/8/4K3 w - - 0 1').historico[0]!.uci).toBe('b7b8q');
    expect(confirmar('bxa8=N Kd7', 'r3k3/pP6/8/8/8/8/8/4K3 w - - 0 1').historico[0]).toMatchObject({ uci: 'b7a8n', captura: 'r' });
  });

  it('repetição de posições: anular a terceira tira o empate', () => {
    const vaivem = 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8';
    const jogo = confirmar(vaivem);
    expect(jogo.fim).toEqual({ motivo: 'repeticao' });
    jogo.desfazer();
    expect(jogo.fim).toBeNull();
  });

  it('anular e jogar outra coisa', () => {
    const jogo = deNovo(['e4', 'e5']);
    expect(jogo.historico).toHaveLength(2);
    jogo.desfazer();
    jogo.jogarUci('c7c5');
    expect(retrato(jogo)).toEqual(retrato(deNovo(['e4', 'c5'])));
  });

  it('uma jogada ilegal, ou anular sem jogadas, não mexe em nada', () => {
    const jogo = deNovo(['e4']);
    const antes = retrato(jogo);
    expect(jogo.jogarSan('e5e6')).toBeNull();
    expect(jogo.jogar('e2', 'e4')).toBeNull();
    expect(retrato(jogo)).toEqual(antes);
    const vazio = new Jogo();
    expect(vazio.historico).toEqual([]);
    vazio.desfazer();
    expect(retrato(vazio)).toEqual(retrato(new Jogo()));
  });

  it('recuar até uma jogada é o mesmo que nunca ter feito as outras', () => {
    const partidas: Record<string, [texto: string, fen?: string]> = {
      'roque curto e comprido': ['e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 d3 Bg4 Nc3 Qd7 Be3 O-O-O'],
      'en passant': ['e4 Nf6 e5 d5 exd6 exd6 d4'],
      promoção: ['bxa8=Q Kd7 Qb7 Ke6', 'r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1'],
      'promoção a cavalo': ['bxa8=N Kd7 Nb6+ Kc6', 'r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1'],
      repetição: ['Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'],
      mate: ['e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7'],
    };
    for (const [nome, [texto, fen]] of Object.entries(partidas)) {
      const jogadas = texto.split(' ');
      for (let n = 0; n <= jogadas.length; n++) {
        const jogo = deNovo(jogadas, fen);
        jogo.recuarAte(n);
        expect(retrato(jogo), `${nome}, ${n}`).toEqual(retrato(deNovo(jogadas.slice(0, n), fen)));
        // E continua-se a jogar dali: roques, en passant e repetições ficam certos.
        for (const san of jogadas.slice(n)) expect(jogo.jogarSan(san), `${nome}: ${san}`).not.toBeNull();
        expect(retrato(jogo)).toEqual(retrato(deNovo(jogadas, fen)));
      }
    }
  });

  it('recuar mais do que há, ou para a frente, não estraga nada', () => {
    const jogo = deNovo(['e4', 'e5']);
    jogo.recuarAte(7);
    expect(jogo.historico).toHaveLength(2);
    jogo.recuarAte(-1);
    expect(retrato(jogo)).toEqual(retrato(new Jogo()));
  });

  it('uma cópia é igual, e mexer nela não mexe no jogo', () => {
    const jogo = deNovo(['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1']);
    const copia = jogo.copia();
    expect(retrato(copia)).toEqual(retrato(jogo));
    copia.jogarSan('Ng8');
    expect([copia.fim, jogo.fim]).toEqual([{ motivo: 'repeticao' }, null]);
  });

  it('quem guardou o histórico não o vê mudar', () => {
    const jogo = deNovo(['e4']);
    const { historico } = jogo;
    jogo.jogarSan('e5');
    expect(historico).toHaveLength(1);
  });

  it('depois de um mate, só a última posição está em xeque', () => {
    const jogo = new Jogo();
    for (const san of ['f3', 'e5', 'g4', 'Qh4#']) jogo.jogarSan(san);
    expect(jogo.chaves.map((_, n) => jogo.vista(n).emXeque)).toEqual([false, false, false, false, true]);
  });
});
