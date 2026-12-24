import { describe, expect, it } from 'vitest';
import { aprendido, errosPorRever, juntarErro, MAX_ERROS, responderAoErro, type ErroGuardado } from '../src/progresso/erros.ts';
import { Progresso, type Armazem } from '../src/progresso/progresso.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { ErrosDaPartida } from '../src/treino/erros-da-partida.ts';
import { Exercicio } from '../src/treino/exercicio.ts';
import { jogadasAvaliadas } from '../src/vantagem/efeito.ts';

const DIA = 24 * 60 * 60 * 1000;
/** Ao fim da tarde, para se ver que "amanhã" começa logo de manhã. */
const AGORA = new Date(2026, 11, 23, 18, 30).getTime();
const manha = (dias: number) => new Date(2026, 11, 23 + dias).getTime();

function emMemoria(inicial: Record<string, string> = {}): Armazem {
  const textos = new Map(Object.entries(inicial));
  return { ler: (c) => textos.get(c) ?? null, gravar: (c, t) => void textos.set(c, t) };
}

/** A posição depois de 1.e4 e5 2.Cf3, por exemplo. */
function posicao(...sans: string[]): string {
  const jogo = new Jogo();
  for (const san of sans) if (!jogo.jogarSan(san)) throw new Error(`${san} não é legal.`);
  return jogo.fen;
}
const FEN = posicao('e4', 'e5');
const novo = { fen: FEN, jogada: 'e1e2' };

describe('quando volta um erro', () => {
  it('aparece logo, e duas vezes certas seguidas chegam para o aprender', () => {
    const [erro] = juntarErro([], novo, AGORA) as [ErroGuardado];
    expect(errosPorRever([erro], AGORA)).toEqual([erro]);

    const uma = responderAoErro(erro, true, AGORA);
    expect([uma.seguidos, uma.volta, aprendido(uma)]).toEqual([1, manha(3), false]);
    expect(errosPorRever([uma], AGORA + DIA)).toEqual([]);
    expect(errosPorRever([uma], manha(3))).toEqual([uma]);

    const duas = responderAoErro(uma, true, manha(3));
    expect(aprendido(duas)).toBe(true);
    expect(errosPorRever([duas], manha(400))).toEqual([]);
  });

  it('se falhares, volta no dia seguinte e a conta recomeça', () => {
    const erro: ErroGuardado = { ...novo, seguidos: 1, volta: AGORA };
    const depois = responderAoErro(erro, false, AGORA);
    expect([depois.seguidos, depois.volta]).toEqual([0, manha(1)]);
    expect(aprendido(responderAoErro(depois, true, manha(1)))).toBe(false);
  });

  it('os que esperam há mais tempo vêm primeiro', () => {
    const a = { ...novo, seguidos: 0, volta: 200 };
    const b = { fen: posicao('d4'), jogada: 'g7g5', seguidos: 1, volta: 100 };
    expect(errosPorRever([a, b], AGORA)).toEqual([b, a]);
  });
});

describe('guardar um erro', () => {
  it('a mesma posição não se repete, mesmo com outros contadores: volta ao princípio', () => {
    const antes = [{ ...novo, seguidos: 2, volta: 5 }];
    const outraVez = { fen: FEN.replace(/\d+ \d+$/, '4 9'), jogada: 'd1h5' };
    expect(juntarErro(antes, outraVez, AGORA)).toEqual([{ ...outraVez, seguidos: 0, volta: AGORA }]);
  });

  it('com a lista cheia, sai primeiro um que já aprendeste', () => {
    const cheia = Array.from({ length: MAX_ERROS }, (_, i) => ({
      fen: `posicao-${i} w - - 0 1`,
      jogada: 'e2e4',
      seguidos: i === 7 ? 2 : 0,
      volta: i,
    }));
    const depois = juntarErro(cheia, novo, AGORA);
    expect(depois).toHaveLength(MAX_ERROS);
    expect(depois.some((e) => e.fen.startsWith('posicao-7 '))).toBe(false);
    expect(depois[0]).toEqual(cheia[0]);
    expect(juntarErro(depois, { fen: posicao('c4'), jogada: 'g7g5' }, AGORA)[0]).toEqual(cheia[1]);
  });

  it('fica gravado, exporta-se e volta a abrir', () => {
    const armazem = emMemoria();
    const p = new Progresso(armazem);
    p.guardarErro(novo, AGORA);
    expect(p.responderAoErro(novo, true, AGORA)?.seguidos).toBe(1);

    const outra = new Progresso(armazem);
    expect(outra.errosGuardados).toEqual({ total: 1, aprendidos: 0 });
    const noOutroTelemovel = new Progresso(emMemoria());
    noOutroTelemovel.importar(p.exportar());
    expect(noOutroTelemovel.errosPorRever(manha(3))).toEqual([{ ...novo, seguidos: 1, volta: manha(3) }]);
    outra.esquecerErro(novo);
    expect(outra.errosGuardados.total).toBe(0);
  });

  it('sem erros guardados, um ficheiro da versão 3 volta a sair igual', () => {
    const p = new Progresso(emMemoria());
    p.importar('{"app":"treino-de-aberturas","versao":1,"nivel":1,"linhas":{}}');
    expect(Object.keys(JSON.parse(p.exportar()))).toEqual(['app', 'versao', 'nivel', 'linhas', 'importadas']);
  });

  it.each(['"x"', '[7, null, {}]', '[{"fen":"<b>","jogada":"e2e4","seguidos":0,"volta":0}]', '{"a":1}'])(
    'erros estragados não estragam o progresso: %s',
    (estragados) => {
      const p = new Progresso(emMemoria());
      p.registar('a', { erros: 0, comAjuda: false, completa: true });
      p.importar(p.exportar().replace('{', `{"errosDasPartidas": ${estragados},`));
      expect([p.linhasTreinadas, p.errosGuardados.total]).toEqual([1, 0]);
    },
  );
});

describe('os erros de uma partida', () => {
  /** 1.e4 e5 2.Dh5 Re7?? 3.Dxe5#: as pretas erraram na segunda jogada. */
  const jogo = new Jogo();
  for (const san of ['e4', 'e5', 'Qh5', 'Ke7', 'Qxe5#']) jogo.jogarSan(san);
  const pontos = [20, 20, 30, 0, 9999, 10000];
  const avaliar = (conhecida = false) =>
    jogadasAvaliadas(jogo, 'pretas', pontos.map((p) => ({ pontos: p })), () => conhecida);

  function guardados(confirmadas: number[], minhas = avaliar()): string[] {
    const lista: string[] = [];
    const erros = new ErrosDaPartida({ guardarErro: ({ jogada }) => void lista.push(jogada) });
    for (const n of confirmadas) erros.confirmar(jogo.chaves[n]!);
    erros.guardar(jogo, minhas);
    erros.guardar(jogo, minhas); // O ecrã volta a pedir a cada mudança.
    expect(erros.quantos).toBe(lista.length);
    return lista;
  }

  it('guarda cada erro uma vez, com a posição de antes', () => {
    expect(guardados([1, 2, 3, 4])).toEqual(['e8e7']);
  });

  it('espera pelas contas acabadas', () => {
    expect(guardados([1, 2, 3])).toEqual([]);
  });

  it('nunca guarda uma jogada do repertório', () => {
    expect(guardados([1, 2, 3, 4], avaliar(true))).toEqual([]);
  });
});

describe('Exercicio', () => {
  it('põe-te do lado certo, deixa jogar uma vez e repetir', () => {
    const e = Exercicio.abrir({ fen: posicao('e4'), jogada: 'g7g5', seguidos: 0, volta: 0 })!;
    expect([e.cor, e.errada?.san]).toEqual(['pretas', 'g5']);
    expect(e.tentar('e7', 'e4')).toBeNull();
    expect(e.tentar('e7', 'e5')?.san).toBe('e5');
    expect(e.tentar('d2', 'd4')).toBeNull();
    e.repetir();
    expect([e.tentativa, e.jogo.fen]).toEqual([undefined, posicao('e4')]);
  });

  it('uma posição impossível não abre', () => {
    expect(Exercicio.abrir({ fen: '8/8/8/8/8/8/8/8 w - - 0 1', jogada: 'e2e4', seguidos: 0, volta: 0 })).toBeNull();
    expect(Exercicio.abrir({ fen: FEN, jogada: 'e2e4', seguidos: 0, volta: 0 })).toBeNull();
  });
});
