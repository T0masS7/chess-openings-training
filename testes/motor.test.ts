import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ligacaoNode } from '../scripts/ligacao-node.ts';
import { Bot, escolherLance } from '../src/bot/bot.ts';
import { nivelDoElo, type Descuido } from '../src/bot/niveis.ts';
import { Motor, type Ligacao } from '../src/motor/motor.ts';
import { lerInfo, MATE } from '../src/motor/uci.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { contaComoErro, julgarJogada } from '../src/treino/juiz.ts';
import { pistaDoMotor } from '../src/treino/pista-do-motor.ts';

const depoisDe = (lances: string) => {
  const jogo = new Jogo();
  for (const san of lances.split(' ')) if (!jogo.jogarSan(san)) throw new Error(`ilegal: ${san}`);
  return jogo;
};

describe('lerInfo', () => {
  it('lê pontos, ordem e variante', () => {
    expect(lerInfo('info depth 8 multipv 2 score cp -31 nodes 9 pv e7e5 g1f3')).toEqual({
      ordem: 2,
      profundidade: 8,
      avaliacao: { uci: 'e7e5', pontos: -31, variante: ['e7e5', 'g1f3'] },
    });
  });

  it('trata os mates e ignora valores aproximados', () => {
    expect(lerInfo('info depth 5 score mate 2 pv a1a8')?.avaliacao.pontos).toBe(MATE - 2);
    expect(lerInfo('info depth 5 score mate -3 pv a1a8')?.avaliacao.pontos).toBe(-MATE + 3);
    expect(lerInfo('info depth 0 score mate 0')?.avaliacao).toMatchObject({ uci: '', pontos: -MATE });
    expect(lerInfo('info depth 9 score cp 20 lowerbound pv e2e4')).toBeNull();
    expect(lerInfo('info string olá')).toBeNull();
  });
});

describe('Motor avariado', () => {
  it('devolve o erro em vez de ficar à espera', async () => {
    let falhar = (_: Error) => {};
    const ligacao: Ligacao = {
      enviar: () => {},
      ouvir: (_, aoFalhar) => (falhar = aoFalhar),
      fechar: () => {},
    };
    const motor = new Motor(ligacao);
    const pedido = motor.analisar({ fen: new Jogo().fen, profundidade: 5 });
    falhar(new Error('sem motor'));
    await expect(pedido).rejects.toThrow('sem motor');
    await expect(motor.analisar({ fen: new Jogo().fen, profundidade: 5 })).rejects.toThrow('sem motor');
  });
});

describe('Motor.analisar', () => {
  it('envia as jogadas já feitas, para o Stockfish ver as repetições', async () => {
    const enviados: string[] = [];
    let receber = (_: string) => {};
    const motor = new Motor({
      enviar(comando) {
        enviados.push(comando);
        if (comando === 'uci') queueMicrotask(() => receber('uciok'));
        if (comando.startsWith('go')) queueMicrotask(() => receber('bestmove e2e4'));
      },
      ouvir: (aoReceber) => (receber = aoReceber),
      fechar: () => {},
    });
    const jogo = depoisDe('e4 c6 d4');
    await motor.analisar({ ...jogo.percurso, profundidade: 5 });
    expect(enviados).toContain(`position fen ${new Jogo().fen} moves e2e4 c7c6 d2d4`);
  });
});

describe('com o Stockfish verdadeiro', () => {
  let motor: Motor;
  beforeAll(() => {
    motor = new Motor(ligacaoNode());
  });
  afterAll(() => motor.fechar());

  it('uma boa jogada fora da linha não é um erro', async () => {
    // Contra o Avanço, 3...c5 é uma alternativa conhecida a 3...Bf5.
    const juizo = await julgarJogada(motor, depoisDe('e4 c6 d4 d5 e5').fen, 'c6c5');
    expect(contaComoErro(juizo)).toBe(false);
  });

  it('entregar uma peça é um erro, e mostra a resposta', async () => {
    const grave = await julgarJogada(motor, depoisDe('e4 c6 d4 d5 e5').fen, 'c8h3');
    expect(grave.efeito).toBe('erro-grave');
    expect(grave.antes - grave.depois).toBeGreaterThan(200);
    expect(['gxh3', 'Bxh3', 'Nxh3']).toContain(grave.resposta);
  });

  it('dar mate nunca é um erro', async () => {
    const juizo = await julgarJogada(motor, depoisDe('f3 e5 g4').fen, 'd8h4');
    expect(juizo).toEqual({ efeito: 'otima', antes: MATE - 1, depois: MATE - 1 });
  });

  it('cancelar uma análise não estraga a seguinte', async () => {
    const controlo = new AbortController();
    const longa = motor.analisar({ fen: new Jogo().fen, profundidade: 40 }, controlo.signal);
    setTimeout(() => controlo.abort(), 50);
    await expect(longa).rejects.toThrow();
    const [melhor] = await motor.analisar({ fen: depoisDe('f3 e5 g4').fen, profundidade: 6 });
    expect(melhor).toMatchObject({ uci: 'd8h4', pontos: MATE - 1 });
  });

  it('a pista começa pela ideia e não revela a casa', async () => {
    const pista = await pistaDoMotor(motor, depoisDe('f3 e5 g4'));
    expect(pista.jogada.san).toBe('Qh4#');
    expect(pista.ideia).toBe('Há xeque-mate forçado. Começa com a dama.');
  });

  // Com o PC ocupado, as contas do motor passam dos 5 segundos que o vitest dá.
  it('cada patamar do bot fraco erra menos do que o anterior', { timeout: 30_000 }, async () => {
    const posicoes = [
      'e4 e5 Nf3 Nc6 Bc4 Nf6',
      'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5',
      'd4 d5 Bf4 Nf6 e3 e6 Nd2 c5 c3 Nc6 Ngf3 Bd6',
      'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 b5',
      'd4 Nf6 Bf4 c5 e3 Qb6',
      'e4 d5 exd5 Qxd5 Nc3 Qe5+ Be2 Bg4',
    ].map(depoisDe);
    // Gerador com semente fixa, para o teste dar sempre o mesmo.
    let semente = 7;
    const aleatorio = () => (semente = (semente * 16807) % 2147483647) / 2147483647;

    const patamares = [250, 450, 750, 1000, 1300].map((elo) => nivelDoElo(elo) as Descuido);
    const perdas = patamares.map(() => 0);
    for (const jogo of posicoes) {
      const { possiveis } = jogo;
      const avaliacoes = await motor.analisar({
        fen: jogo.fen,
        profundidade: 9,
        jogadas: possiveis.length,
        limpar: true,
      });
      expect(avaliacoes).toHaveLength(possiveis.length);
      const pontos = new Map(avaliacoes.map((a) => [a.uci, a.pontos]));
      patamares.forEach((nivel, i) => {
        for (let n = 0; n < 1000; n++) {
          const uci = escolherLance(possiveis, avaliacoes, nivel, aleatorio);
          perdas[i]! += avaliacoes[0]!.pontos - pontos.get(uci)!;
        }
      });
    }
    // Em baixo a diferença é pequena: a força a sério mede-se em partidas, com "npm run ensaiar".
    for (let i = 1; i < perdas.length; i++) expect(perdas[i]).toBeLessThan(perdas[i - 1]!);
  });

  it('a jogar com Elo faz jogadas legais, e a análise seguinte volta à força toda', async () => {
    const jogo = depoisDe('e4 c6 d4 d5');
    const legais = new Set(jogo.possiveis.map((l) => l.uci));
    const bot = new Bot(motor);
    for (const elo of [1350, 2000]) expect(legais).toContain(await bot.pensar(jogo, nivelDoElo(elo)));
    const [melhor] = await motor.analisar({ fen: depoisDe('f3 e5 g4').fen, profundidade: 6 });
    expect(melhor).toMatchObject({ uci: 'd8h4', pontos: MATE - 1 });
  });
});
