import type { Cor, FimDeJogo, Jogo, Lance } from '../regras/jogo.ts';

export type EstadoDaPartida = 'vez-do-utilizador' | 'vez-do-bot' | 'acabou';

/** Uma jogada tua que saiu do jogo, e a posição em que a fizeste. */
export interface JogadaTirada {
  san: string;
  chave: string;
}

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

  /**
   * Quantas jogadas ficam se voltares atrás: sai a tua última e, se o bot já respondeu, a resposta dele. As primeiras
   * `desde` já vinham feitas, e nessas não se mexe. Null se ainda não jogaste nenhuma.
   */
  antesDaTuaUltima(desde = 0): number | null {
    const i = this.jogo.historico.findLastIndex((l) => l.cor === this.cor);
    return i >= Math.max(0, desde) ? i : null;
  }

  /** Recua até ficarem `n` jogadas. Devolve a primeira tua que saiu. */
  recuarAte(n: number): JogadaTirada | null {
    const { historico, chaves } = this.jogo;
    const i = historico.findIndex((l, j) => j >= n && l.cor === this.cor);
    this.jogo.recuarAte(n);
    return i < 0 ? null : { san: historico[i]!.san, chave: chaves[i]! };
  }
}
