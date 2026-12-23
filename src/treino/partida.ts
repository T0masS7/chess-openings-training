import type { Cor, FimDeJogo, Jogo, Lance } from '../regras/jogo.ts';

export type EstadoDaPartida = 'vez-do-utilizador' | 'vez-do-bot' | 'acabou';

/** O jogo livre que continua a partir de onde a linha ficou. */
export class Partida {
  readonly jogo: Jogo;
  readonly cor: Cor;

  constructor(jogo: Jogo, cor: Cor) {
    this.jogo = jogo;
    this.cor = cor;
  }

  get fim(): FimDeJogo | null {
    return this.jogo.fim;
  }

  get estado(): EstadoDaPartida {
    if (this.fim) return 'acabou';
    return this.jogo.vez === this.cor ? 'vez-do-utilizador' : 'vez-do-bot';
  }

  jogar(de: string, para: string, promocao?: string): Lance | null {
    return this.estado === 'vez-do-utilizador' ? this.jogo.jogar(de, para, promocao) : null;
  }

  jogarBot(uci: string): Lance | null {
    return this.estado === 'vez-do-bot' ? this.jogo.jogarUci(uci) : null;
  }
}
