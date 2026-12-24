import { describe, expect, it } from 'vitest';
import { BotRepertorio } from '../src/bot/bot-repertorio.ts';
import { chaveDaPosicao, Jogo } from '../src/regras/jogo.ts';
import { escreverJogadas, notacaoPortuguesa } from '../src/regras/notacao.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';
import { Treino } from '../src/treino/treino.ts';

const PGN = `[Event "Teste"]
[Orientation "black"]

1. e4 c6 { Ideia um. } 2. d4 (2. Nc3 d5) 2... d5 { Ideia dois. } *`;

/** Com () => 0, o bot escolhe sempre a primeira linha disponível. */
function criar(pgn = PGN) {
  const linhas = lerAbertura(pgn, 't.pgn');
  const bot = new BotRepertorio(() => linhas, () => 0);
  return new Treino(bot.proximaLinha(), new Repertorio(linhas), bot);
}

const posicao = (...sans: string[]) => {
  const jogo = new Jogo();
  for (const san of sans) if (!jogo.jogarSan(san)) throw new Error(`ilegal: ${san}`);
  return jogo;
};

describe('Repertorio.julgar', () => {
  const repertorio = new Repertorio(lerAbertura(PGN, 't.pgn'));

  it('distingue linha, desvio e fim da teoria', () => {
    const depoisDeE4 = posicao('e4').chave;
    expect(repertorio.julgar(depoisDeE4, 'c7c6')).toBe('na-linha');
    expect(repertorio.julgar(depoisDeE4, 'e7e5')).toBe('desvio');
    expect(repertorio.julgar(posicao('e4', 'c6', 'd4', 'd5').chave, 'e4e5')).toBe('sem-teoria');
  });

  it('reconhece a mesma posição por outra ordem de jogadas', () => {
    expect(posicao('d4', 'd5', 'e4', 'c6').chave).toBe(posicao('e4', 'c6', 'd4', 'd5').chave);
    expect(repertorio.julgar(posicao('d4', 'c6', 'e4').chave, 'd7d5')).toBe('na-linha');
  });

  it('ignora os contadores de lances do FEN', () => {
    expect(chaveDaPosicao('8/8/8/8/8/8/8/K1k5 w - - 12 40')).toBe('8/8/8/8/8/8/8/K1k5 w - -');
  });
});

describe('Treino', () => {
  it('joga uma linha do início ao fim', () => {
    const t = criar();
    expect(t.estado).toBe('vez-do-bot');
    expect(t.jogarBot()?.san).toBe('e4');
    expect(t.jogar('c7', 'c6')?.san).toBe('c6');
    expect(t.jogarBot()?.san).toBe('d4');
    t.jogar('d7', 'd5');
    expect(t.estado).toBe('fim-da-linha');
    expect(t.jogarBot()).toBeNull();
  });

  it('a linha acaba onde ela acaba, mesmo que outra siga por ali fora', () => {
    const t = criar(`${PGN}\n\n[Event "Teste"]\n[Orientation "black"]\n\n1. e4 c6 2. d4 d5 3. e5 Bf5 *`);
    t.jogarBot();
    t.jogar('c7', 'c6');
    t.jogarBot();
    t.jogar('d7', 'd5');
    expect([t.estado, t.linhaFeita.jogadas.length]).toEqual(['fim-da-linha', 4]);
  });

  it('avisa logo no desvio e deixa repetir', () => {
    const t = criar();
    t.jogarBot();
    const antes = t.jogo.fen;
    t.jogar('e7', 'e5');
    expect(t.estado).toBe('desvio');
    expect(t.jogarBot()).toBeNull();
    expect(t.jogar('d7', 'd5')).toBeNull();
    t.repetir();
    expect(t.jogo.fen).toBe(antes);
    expect(t.estado).toBe('vez-do-utilizador');
    t.jogar('c7', 'c6');
    expect(t.estado).toBe('vez-do-bot');
  });

  it('não trata uma jogada ilegal como desvio', () => {
    const t = criar();
    t.jogarBot();
    expect(t.jogar('e7', 'e4')).toBeNull();
    expect(t.estado).toBe('vez-do-utilizador');
  });

  it('a pista dá primeiro a ideia e só depois a jogada', () => {
    const t = criar();
    expect(t.pedirPista()).toBeNull();
    t.jogarBot();
    expect(t.pedirPista()).toEqual({ ideia: 'Ideia um.' });
    expect(t.pedirPista()).toEqual({ ideia: 'Ideia um.', jogada: { san: 'c6', uci: 'c7c6' } });
    t.jogar('c7', 'c6');
    t.jogarBot();
    expect(t.pedirPista()).toEqual({ ideia: 'Ideia dois.' });
  });

  it('também funciona quando jogas de brancas', () => {
    const t = criar('[Event "B"]\n[Orientation "white"]\n\n1. d4 d5 2. Bf4 *');
    expect(t.estado).toBe('vez-do-utilizador');
    t.jogar('d2', 'd4');
    expect(t.jogarBot()?.san).toBe('d5');
  });
});

describe('BotRepertorio', () => {
  const linhas = lerAbertura(`${PGN}\n\n[Event "Teste"]\n[Orientation "black"]\n\n1. e4 c6 2. c4 d5 *`, 't.pgn');

  it('passa por todas as linhas antes de repetir e nunca repete seguida', () => {
    const bot = new BotRepertorio(() => linhas);
    for (let ronda = 0, ultima = ''; ronda < 30; ronda++) {
      const ids = linhas.map(() => bot.proximaLinha().id);
      expect(new Set(ids).size).toBe(linhas.length);
      expect(ids[0]).not.toBe(ultima);
      ultima = ids.at(-1)!;
    }
  });

  it('usa outra resposta conhecida se a posição não for da linha escolhida', () => {
    const bot = new BotRepertorio(() => linhas, () => 0);
    const repertorio = new Repertorio(linhas);
    const chave = posicao('e4', 'c6').chave;
    const curta = { ...linhas[0]!, jogadas: [] };
    expect(bot.responder(chave, curta, repertorio.jogadasEm(chave))?.san).toBe('d4');
    expect(bot.responder('desconhecida', curta, [])).toBeNull();
  });
});

describe('notacaoPortuguesa', () => {
  it('troca as letras das peças', () => {
    expect(['Nf3', 'Rxe8+', 'Kd2', 'Qh5', 'Bb5', 'exd5', 'O-O', 'e8=Q'].map(notacaoPortuguesa)).toEqual([
      'Cf3', 'Txe8+', 'Rd2', 'Dh5', 'Bb5', 'exd5', 'O-O', 'e8=D',
    ]);
  });

  it('escreve uma linha com os números das jogadas', () => {
    expect(escreverJogadas(['e4', 'c6', 'Nf3', 'd5', 'exd5'])).toBe('1.e4 c6 2.Cf3 d5 3.exd5');
    expect(escreverJogadas([])).toBe('');
  });
});
