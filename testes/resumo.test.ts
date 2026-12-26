import { describe, expect, it } from 'vitest';
import { fasesDe } from '../src/partidas/fases.ts';
import { precisao, precisaoDaJogada } from '../src/partidas/precisao.ts';
import { perdeuOportunidade, resumoDaPartida } from '../src/partidas/resumo.ts';
import { Jogo, type Cor } from '../src/regras/jogo.ts';
import { Avaliacoes } from '../src/vantagem/avaliacoes.ts';
import { CLASSES } from '../src/vantagem/classe.ts';
import { jogadasAvaliadas } from '../src/vantagem/efeito.ts';
import { probabilidade } from '../src/vantagem/vantagem.ts';
import { vantagens } from '../src/vantagem/vantagens.ts';

const jogar = (lances: string): Jogo => {
  const jogo = new Jogo();
  for (const uci of lances.split(' ')) if (!jogo.jogarUci(uci)) throw new Error(`Jogada impossível: ${uci}`);
  return jogo;
};
/** Uma partida com estes pontos em cada posição, do lado das brancas. */
function contas(lances: string, pontos: readonly number[], melhores: Record<number, string> = {}): { jogo: Jogo; avaliacoes: Avaliacoes } {
  const jogo = jogar(lances);
  const avaliacoes = new Avaliacoes();
  jogo.chaves.forEach((chave, n) => {
    const melhor = melhores[n];
    avaliacoes.guardar(chave, { pontos: pontos[n]!, ...(melhor && { melhor }) });
  });
  return { jogo, avaliacoes };
}
const LANCES = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6';
const resumo = (pontos: readonly number[], opcoes: { cor?: Cor; melhores?: Record<number, string>; daLinha?: string[]; desde?: number } = {}) =>
  resumoDaPartida({
    ...contas(LANCES, pontos, opcoes.melhores),
    cor: opcoes.cor ?? 'brancas',
    doRepertorio: (_, uci) => opcoes.daLinha?.includes(uci) ?? false,
    desde: opcoes.desde,
  });

describe('a precisão', () => {
  it('é 100 se não perdeste nada, e desce depressa com o que perdes', () => {
    expect([precisaoDaJogada(50, 50), precisaoDaJogada(50, 60)]).toEqual([100, 100]);
    // Contas à mão com a fórmula publicada, mais 1 pela incerteza do motor.
    expect(precisaoDaJogada(60, 50)).toBeCloseTo(103.1668 * Math.exp(-0.435442) - 3.1669 + 1, 2);
    expect(precisaoDaJogada(100, 0)).toBe(0);
  });

  it('uma partida sem erros dá 100 aos dois', () => {
    expect(precisao([0, 0, 0, 0, 0], 'brancas')).toEqual({ brancas: 100, pretas: 100 });
  });

  it('o erro conta só para quem o fez, e a primeira posição pode ser das pretas', () => {
    const { brancas, pretas } = precisao([0, -500, -500, -500, -500], 'brancas');
    expect(pretas).toBe(100);
    expect(brancas).toBeLessThan(60);
    expect(precisao([0, 500, 500, 500, 500], 'pretas')).toEqual({ brancas: 100, pretas: brancas });
  });

  it('quem não jogou não tem precisão', () => {
    expect(precisao([0, 0], 'pretas')).toEqual({ brancas: null, pretas: 100 });
    expect(precisao([0], 'brancas')).toEqual({ brancas: null, pretas: null });
  });

  it('num jogo calmo, um erro pesa mais do que numa média simples', () => {
    // 60 jogadas: só uma das brancas, a 31.ª, perde alguma coisa.
    const pontos = Array.from({ length: 61 }, (_, n) => (n > 30 ? -500 : 0));
    const { brancas, pretas } = precisao(pontos, 'brancas');
    const erro = precisaoDaJogada(50, probabilidade(-500));
    expect(pretas).toBeCloseTo(100, 6);
    expect(brancas).toBeGreaterThan(erro);
    expect(brancas).toBeLessThan((29 * 100 + erro) / 30);
  });

  it('fica sempre entre 0 e 100, mesmo num jogo cheio de erros', () => {
    const agitado = Array.from({ length: 61 }, (_, i) => (i % 4 < 2 ? 900 : -900));
    for (const valor of Object.values(precisao(agitado, 'brancas'))) {
      expect(valor).toBeGreaterThanOrEqual(0);
      expect(valor).toBeLessThanOrEqual(100);
    }
  });
});

describe('as fases', () => {
  it('a abertura acaba quando as peças saem ou há trocas; o final começa com 6 peças ou menos', () => {
    const chaves = [
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -',
      'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq -',
      'r4rk1/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R4RK1 w - -',
      '3r2k1/ppp2ppp/8/8/8/8/PPP2PPP/3R2K1 w - -',
      '3r2k1/pp3ppp/8/8/8/8/PP3PPP/QQQQR1K1 w - -',
    ];
    // Uma promoção não faz voltar ao meio-jogo.
    expect(fasesDe(chaves)).toEqual(['abertura', 'abertura', 'meio-jogo', 'final', 'final']);
  });
});

describe('o resumo da partida', () => {
  it('conta cada jogada uma só vez, na classe dela, e diz onde está', () => {
    // f3: perde 300. c4: a melhor. As do adversário são todas boas.
    const { contas: c, jogadas, aPior } = resumo([20, 20, 20, -280, -280, -280, -280], { melhores: { 0: 'd2d4', 4: 'f1c4' } });
    expect(c.tu).toMatchObject({ otima: [1], 'erro-grave': [3], melhor: [5] });
    expect(c.ele.otima).toEqual([2, 4, 6]);
    for (const quem of ['tu', 'ele'] as const) {
      expect(CLASSES.flatMap((classe) => c[quem][classe]).length).toBe(jogadas.filter((j) => j.quem === quem).length);
    }
    expect(aPior).toMatchObject({ n: 3, efeito: 'erro-grave' });
  });

  it('com a partida já decidida, perder 2 peões ou mais é neutro: não é bom nem é o que te custou', () => {
    // Estás a perder por 9 e perdes mais 3. Ele, que está a ganhar por 12, devolve 3.
    const { contas: c, aPior, precisao: p } = resumo([-900, -1200, -900, -900, -900, -900, -900]);
    expect(c.tu).toMatchObject({ neutra: [1], otima: [3, 5], imprecisa: [], erro: [], 'erro-grave': [] });
    expect(c.ele).toMatchObject({ neutra: [2], otima: [4, 6] });
    expect(aPior).toBeNull();
    expect(p.tu).toBeGreaterThan(90);
    // Se era a melhor do motor, ou das tuas linhas, é isso que se diz.
    expect(resumo([-900, -1200, -900, -900, -900, -900, -900], { melhores: { 0: 'e2e4' } }).contas.tu.melhor).toEqual([1]);
    expect(resumo([-900, -1200, -900, -900, -900, -900, -900], { daLinha: ['e2e4'] }).contas.tu.teoria).toEqual([1]);
  });

  it('diz de cada jogada tua o mesmo que se disse durante a partida, menos nas oportunidades perdidas', () => {
    const pontos = [20, 20, 420, 20, -900, -1200, -1200];
    const opcoes = { melhores: { 0: 'e2e4', 4: 'd2d4' }, daLinha: ['e2e4', 'g8f6'] };
    for (const cor of ['brancas', 'pretas'] as const) {
      const { jogo, avaliacoes } = contas(LANCES, pontos, opcoes.melhores);
      const naPartida = jogadasAvaliadas(jogo, cor, vantagens(jogo, avaliacoes), (_, uci) => opcoes.daLinha.includes(uci));
      const noFim = resumo(pontos, { cor, ...opcoes }).jogadas.filter(({ quem }) => quem === 'tu');
      expect(noFim).toHaveLength(3);
      for (const [i, { classe, efeito, antes, depois }] of noFim.entries()) {
        const { classe: antiga, ...resto } = naPartida[i]!;
        expect(resto).toMatchObject({ efeito, antes, depois });
        if (classe !== 'oportunidade') expect(classe).toBe(antiga);
      }
    }
    // A teoria ganha à melhor do motor, nos dois sítios.
    expect(resumo(pontos, opcoes).jogadas.map(({ classe }) => classe)).toEqual(['teoria', 'erro-grave', 'oportunidade', 'otima', 'neutra', 'teoria']);
  });

  it('é uma oportunidade perdida se ele errou, tu devolveste e não ficaste pior do que antes', () => {
    // Ele dá-te 400 pontos com 2...e5; tu devolves tudo com 2.Cf3.
    const perdida = resumo([20, 20, 420, 20, 20, 20, 20]);
    expect(perdida.contas.tu).toMatchObject({ oportunidade: [3], erro: [], 'erro-grave': [] });
    expect(perdida.contas.ele['erro-grave']).toEqual([2]);
    // Se ficaste pior do que estavas, é um erro teu.
    expect(resumo([20, 20, 420, -300, -300, -300, -300]).contas.tu).toMatchObject({ oportunidade: [], 'erro-grave': [3] });
    // E se ainda ficaste com quase tudo, não é nada disso.
    expect(resumo([20, 20, 420, 400, 400, 400, 400]).contas.tu.oportunidade).toEqual([]);
  });

  it('funciona igual de pretas', () => {
    const { contas: c, precisao: p } = resumo([0, -400, 0, 0, 0, 0, 0], { cor: 'pretas' });
    expect([c.ele['erro-grave'], c.tu.oportunidade]).toEqual([[1], [2]]);
    expect(p.tu).toBeLessThan(100);
  });

  it('as tuas jogadas da teoria nunca são erros; as dele só são teoria se forem boas', () => {
    const daLinha = ['e2e4', 'e7e5', 'g1f3', 'b8c6'];
    const { contas: c } = resumo([20, -200, 20, 20, 400, 400, 400], { daLinha });
    // 1.e4 está nas tuas linhas: é teoria, mesmo que o motor não goste.
    expect(c.tu.teoria).toEqual([1, 3]);
    // Mas 1...e5 e 2...Cc6 deram-te muito: cair numa armadilha tua não é jogar bem.
    expect(c.ele.teoria).toEqual([]);
    expect(c.ele['erro-grave']).toEqual([2, 4]);
  });

  it('as jogadas que vieram dadas pela linha não contam', () => {
    const { jogadas, precisao: p } = resumo([20, -500, -500, -500, -500, -500, -500], { desde: 2 });
    expect(jogadas.map(({ n }) => n)).toEqual([3, 4, 5, 6]);
    expect(p).toEqual({ tu: 100, ele: 100 });
  });

  it('diz como estiveste em cada fase por que passaste', () => {
    const { fases, precisao: p } = resumo([20, 20, 20, -280, -280, -280, -280]);
    expect(fases).toEqual([{ fase: 'abertura', jogadas: 3, precisao: p }]);
  });

  it('sem erros, não há uma jogada que tenha custado mais', () => {
    expect(resumo([20, 20, 20, 20, 20, 20, 20]).aPior).toBeNull();
  });

  it('em destaque, a precisão é só das jogadas com a partida por decidir, também em cada fase', () => {
    // Dás a dama à 1.ª. Depois está perdida, e as outras não dizem nada.
    const { porDecidir, precisao: p, fases } = resumo([20, -900, -900, -900, -900, -900, -900]);
    expect(porDecidir.tu).toBeLessThan(20);
    expect(p.tu).toBeGreaterThan(porDecidir.tu! + 10);
    expect(fases[0]!.precisao).toEqual(porDecidir);
    // Já começou perdida: não há nada para medir.
    expect(resumo([-900, -900, -900, -900, -900, -900, -900])).toMatchObject({ porDecidir: { tu: null, ele: null }, fases: [{ precisao: { tu: null } }] });
  });

  it('perdeuOportunidade precisa dos dois erros', () => {
    const [igual, melhor] = [0, 400];
    expect(perdeuOportunidade({ antes: igual, depois: -melhor }, { antes: melhor, depois: igual })).toBe(true);
    expect(perdeuOportunidade({ antes: igual, depois: igual }, { antes: melhor, depois: igual })).toBe(false);
    expect(perdeuOportunidade({ antes: igual, depois: -melhor }, { antes: melhor, depois: melhor })).toBe(false);
  });
});
