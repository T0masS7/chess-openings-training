import { describe, expect, it } from 'vitest';
import { FINAIS, sortearPosicao, type Final } from '../src/praticar/finais.ts';
import { JOGADAS_A_AGUENTAR, TreinoDeFinal } from '../src/praticar/treino-de-final.ts';
import { Jogo } from '../src/regras/jogo.ts';

const oFinal = (id: string): Final => FINAIS.find((f) => f.id === id)!;
/** Sempre os mesmos números, para o teste dar sempre o mesmo. */
const dado = (semente = 7) => () => (semente = (semente * 16807) % 2147483647) / 2147483647;

describe('os finais', () => {
  it('todas as posições são legais, com a tua vez, e explicam como se faz', () => {
    expect(new Set(FINAIS.map((f) => f.id)).size).toBe(FINAIS.length);
    for (const final of FINAIS) {
      expect(final.id).toMatch(/^[a-z-]{3,30}$/);
      expect(final.comoSeFaz.length).toBeGreaterThan(2);
      expect(final.fonteUrl).toMatch(/^https:\/\/en\.wikipedia\.org\//);
      const aleatorio = dado();
      for (let i = 0; i < 40; i++) {
        const jogo = new Jogo(sortearPosicao(final, aleatorio));
        expect([jogo.vez, jogo.fim, jogo.possiveis.length > 0], jogo.fen).toEqual([final.cor, null, true]);
      }
    }
  });

  it('nas sorteadas, o rei dele está longe da borda e não come nada logo a seguir', () => {
    const aleatorio = dado(11);
    for (const id of ['duas-torres', 'dama', 'torre', 'dois-bispos']) {
      for (let i = 0; i < 30; i++) {
        const fen = sortearPosicao(oFinal(id), aleatorio);
        const dele = new Jogo(fen.replace(' w ', ' b '));
        expect(dele.emXeque || dele.possiveis.some((l) => l.captura), fen).toBe(false);
      }
    }
  });
});

describe('treinar um final', () => {
  it('conseguir o mate acaba bem, e afogar o rei acaba mal', () => {
    const bem = new TreinoDeFinal(oFinal('dama'), '7k/8/6K1/8/8/8/8/1Q6 w - - 0 1');
    expect(bem.estado).toBe('vez-do-utilizador');
    bem.jogar('b1', 'b8');
    expect([bem.estado, bem.tuas]).toEqual(['conseguiste', 1]);

    const mal = new TreinoDeFinal(oFinal('dama'), '7k/8/8/6K1/8/8/8/5Q2 w - - 0 1');
    mal.jogar('f1', 'f7');
    expect([mal.estado, mal.jogo.fim?.motivo]).toEqual(['falhaste', 'afogado']);
    mal.voltarAtras();
    expect([mal.estado, mal.tuas, mal.comAjuda]).toEqual(['vez-do-utilizador', 0, true]);
  });

  it('se a jogada deixa fugir a vitória, pára logo; voltar atrás desfaz só essa', () => {
    const treino = new TreinoDeFinal(oFinal('rei-e-peao'), '8/8/2k5/8/3K4/2P5/8/8 w - - 0 1');
    treino.jogar('d4', 'c4');
    treino.julgar(600);
    treino.jogarMotor('c6b6');
    treino.jogar('c4', 'd3');
    treino.julgar(20);
    expect([treino.estado, treino.jogarMotor('b6c5')]).toEqual(['falhaste', null]);
    treino.voltarAtras();
    expect([treino.estado, treino.tuas]).toEqual(['vez-do-utilizador', 1]);
  });

  it('sabe quando a posição ia repetir-se 3 vezes', () => {
    const treino = new TreinoDeFinal(oFinal('dama'), '8/4k3/8/8/8/8/8/K6Q w - - 0 1');
    const voltas = [['h1h2', 'e7d7'], ['h2h1', 'd7e7'], ['h1h2', 'e7d7'], ['h2h1', '']] as const;
    const pode = voltas.map(([minha, dele]) => {
      treino.jogar(minha.slice(0, 2), minha.slice(2));
      const repete = treino.podeRepetir;
      if (dele) treino.jogarMotor(dele);
      return repete;
    });
    expect(pode).toEqual([false, false, false, true]);
  });

  it('fazer dama só conta se ela não for logo comida', () => {
    const fen = '8/4P3/3K4/8/8/8/1k6/8 w - - 0 1';
    const treino = new TreinoDeFinal(oFinal('rei-e-peao'), fen);
    treino.jogar('e7', 'e8', 'q');
    treino.julgar(200);
    expect(treino.estado).toBe('vez-do-motor');
    treino.julgar(900);
    expect(treino.estado).toBe('conseguiste');
  });

  it('se ele der a torre pelo peão, já ganhaste', () => {
    const treino = new TreinoDeFinal(oFinal('torre-e-peao'), '8/1k6/8/8/8/8/1K6/2R5 w - - 0 1');
    treino.jogar('c1', 'c5');
    treino.julgar(2000);
    expect(treino.estado).toBe('conseguiste');
  });

  it('aguentar 12 jogadas chega para o empate; perder de vista, não', () => {
    const treino = new TreinoDeFinal(oFinal('torre-contra-torre-e-peao'), '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1');
    const [minhas, dele] = [['a6b6', 'b6a6'], ['h7g7', 'g7h7']];
    for (let i = 0; i < JOGADAS_A_AGUENTAR && !treino.acabou; i++) {
      treino.jogar(minhas[i % 2]!.slice(0, 2), minhas[i % 2]!.slice(2));
      treino.julgar(0);
      if (!treino.acabou) treino.jogarMotor(dele[i % 2]!);
    }
    expect(treino.estado).toBe('conseguiste');
    const outro = new TreinoDeFinal(oFinal('torre-contra-torre-e-peao'), '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1');
    outro.jogar('a6', 'a1');
    outro.julgar(-700);
    expect(outro.estado).toBe('falhaste');
  });
});
