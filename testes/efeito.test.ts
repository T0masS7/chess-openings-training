import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MATE } from '../src/motor/uci.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';
import { Avaliacoes, type Avaliada } from '../src/vantagem/avaliacoes.ts';
import { eBoa, eErro, efeitoDe, jogadasAvaliadas } from '../src/vantagem/efeito.ts';
import { vantagens } from '../src/vantagem/vantagens.ts';

const depoisDe = (lances: string) => {
  const jogo = new Jogo();
  for (const san of lances.split(' ')) if (!jogo.jogarSan(san)) throw new Error(`ilegal: ${san}`);
  return jogo;
};
const nunca = () => false;

describe('efeito de uma jogada', () => {
  it('conta a probabilidade de vitória e não só os peões', () => {
    // Perder um peão e meio num jogo igual é um erro; a ganhar por 9, quase não muda nada.
    expect(efeitoDe(20, -130)).toBe('erro');
    expect(eBoa(efeitoDe(900, 750))).toBe(true);
  });

  it('tem as cinco categorias, por ordem', () => {
    expect([0, -40, -80, -140, -300].map((depois) => efeitoDe(0, depois))).toEqual([
      'otima', 'boa', 'imprecisa', 'erro', 'erro-grave',
    ]);
  });

  it('melhorar nunca é um erro, e deixar escapar um mate é', () => {
    expect(efeitoDe(-50, 200)).toBe('otima');
    expect(efeitoDe(MATE - 2, 100)).toBe('erro-grave');
    expect(efeitoDe(0, -MATE + 1)).toBe('erro-grave');
    expect(efeitoDe(MATE - 2, MATE - 5)).toBe('otima');
  });
});

it('com a partida já perdida, deixar dar mate não é ótimo', () => {
  expect(efeitoDe(-1100, -MATE + 2)).toBe('imprecisa');
  expect(efeitoDe(-MATE + 5, -MATE + 2)).toBe('otima');
});

describe('com a partida já decidida, perder 2 peões ou mais', () => {
  it('é neutro: nem é uma boa jogada, nem conta como erro', () => {
    for (const [antes, depois] of [[-1100, -1600], [-900, -1100], [1200, 1000], [2500, 700], [1000, 800], [MATE - 3, 1500]] as const) {
      expect(efeitoDe(antes, depois), `${antes} → ${depois}`).toBe('neutra');
    }
    expect([eBoa('neutra'), eErro('neutra')]).toEqual([false, false]);
  });

  it('conta com os números que se leem no ecrã', () => {
    // +10,0 → +8,0: por dentro são 196 centésimos, mas o que se vê são 2 peões.
    expect(efeitoDe(1000, 804)).toBe('neutra');
    // +10,0 → +8,1.
    expect(efeitoDe(1004, 805)).toBe('boa');
  });

  it('nenhuma jogada que perca 2 peões leva um visto verde, a não ser a melhor de todas', () => {
    const jogo = depoisDe('e4');
    for (let antes = -3000; antes <= 3000; antes += 10) {
      for (let perde = 200; perde <= 3000; perde += 50) {
        const [m] = jogadasAvaliadas(jogo, 'brancas', [{ pontos: antes }, { pontos: antes - perde }], nunca);
        expect(['melhor', 'otima', 'boa', 'teoria'], `${antes} → ${antes - perde}`).not.toContain(m!.classe);
        // E só é neutra quem já estava a ganhar ou a perder por muito.
        if (m!.classe === 'neutra') expect(Math.min(Math.abs(antes), Math.abs(antes - perde)), `${antes} → ${antes - perde}`).toBeGreaterThanOrEqual(600);
      }
    }
  });

  it('num jogo que ainda não está decidido, continua a ser um erro', () => {
    expect([efeitoDe(300, 100), efeitoDe(0, -200), efeitoDe(-300, -500)]).toEqual(['erro-grave', 'erro-grave', 'erro']);
  });
});

describe('as tuas jogadas', () => {
  const jogo = depoisDe('e4 e5 Qh5 Nc6');
  const de = (...pontos: (number | undefined)[]): (Avaliada | undefined)[] =>
    pontos.map((p) => (p === undefined ? undefined : { pontos: p }));

  it('só as do teu lado, com a vantagem antes e depois', () => {
    const minhas = jogadasAvaliadas(jogo, 'pretas', de(20, 30, 30, -40, 90), nunca);
    expect(minhas.map(({ n, antes, depois, efeito }) => [n, antes, depois, efeito])).toEqual([
      [2, -30, -30, 'otima'],
      [4, 40, -90, 'erro'],
    ]);
  });

  it('deixa de fora as que ainda não foram avaliadas', () => {
    expect(jogadasAvaliadas(jogo, 'brancas', de(20, 30, 30, undefined, 0), nunca).map((m) => m.n)).toEqual([1]);
  });

  it('a melhor do motor é ótima, mesmo que as contas mudem', () => {
    const todas = [{ pontos: 60, melhor: 'e2e4' }, { pontos: 0 }];
    expect(jogadasAvaliadas(depoisDe('e4'), 'brancas', todas, nunca)[0]?.efeito).toBe('otima');
  });

  it('uma jogada do repertório nunca aparece como erro', () => {
    const sempre = () => true;
    expect(jogadasAvaliadas(depoisDe('e4'), 'brancas', de(0, -400), nunca)[0]?.efeito).toBe('erro-grave');
    expect(jogadasAvaliadas(depoisDe('e4'), 'brancas', de(0, -400), sempre)[0]?.efeito).toBe('boa');
  });
});

const pasta = new URL('../aberturas/', import.meta.url);

it.each(readdirSync(pasta))('em %s, nenhuma jogada ensinada aparece como erro', (ficheiro) => {
  const linhas = lerAbertura(readFileSync(new URL(ficheiro, pasta), 'utf8'), ficheiro);
  const repertorio = new Repertorio(linhas);
  for (const l of linhas) {
    const jogo = depoisDe(l.jogadas.map((j) => j.san).join(' '));
    const minhas = jogadasAvaliadas(
      jogo,
      l.cor,
      vantagens(jogo, new Avaliacoes()),
      (chave, uci) => repertorio.julgar(chave, uci) === 'na-linha',
    );
    expect(minhas).toHaveLength(l.jogadas.filter((j) => j.cor === l.cor).length);
    for (const m of minhas) expect(eBoa(m.efeito), `${l.nome}: ${m.lance.san}`).toBe(true);
  }
});
