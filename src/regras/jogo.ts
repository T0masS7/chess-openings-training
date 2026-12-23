import { Chess, type Move, type Square } from 'chess.js';

/** Única porta de entrada para as regras do xadrez (chess.js). */

export type Cor = 'brancas' | 'pretas';

export interface Lance {
  san: string;
  /** Casa de origem + destino + promoção, ex.: "e2e4". */
  uci: string;
  de: Square;
  para: Square;
  cor: Cor;
}

const paraLance = (m: Move): Lance => ({
  san: m.san,
  uci: m.lan,
  de: m.from,
  para: m.to,
  cor: m.color === 'w' ? 'brancas' : 'pretas',
});

/**
 * Identifica uma posição sem os contadores de lances, para reconhecer
 * a mesma posição quando se chega lá por outra ordem de jogadas.
 */
export const chaveDaPosicao = (fen: string): string => fen.split(' ').slice(0, 4).join(' ');

export class Jogo {
  #chess: Chess;

  constructor(fen?: string) {
    this.#chess = new Chess(fen);
  }

  get fen(): string {
    return this.#chess.fen();
  }

  get chave(): string {
    return chaveDaPosicao(this.fen);
  }

  get vez(): Cor {
    return this.#chess.turn() === 'w' ? 'brancas' : 'pretas';
  }

  get emXeque(): boolean {
    return this.#chess.inCheck();
  }

  get historico(): Lance[] {
    return this.#chess.history({ verbose: true }).map(paraLance);
  }

  /** Destinos legais por casa de origem. */
  get destinos(): Map<Square, Square[]> {
    const destinos = new Map<Square, Square[]>();
    for (const m of this.#chess.moves({ verbose: true })) {
      const lista = destinos.get(m.from) ?? [];
      if (!lista.includes(m.to)) lista.push(m.to);
      destinos.set(m.from, lista);
    }
    return destinos;
  }

  /** Joga em notação SAN. Devolve null se a jogada for ilegal. */
  jogarSan(san: string): Lance | null {
    return this.#tentar(() => this.#chess.move(san));
  }

  /** Joga de casa para casa. Um peão que promove passa a dama, salvo indicação. */
  jogar(de: string, para: string, promocao = 'q'): Lance | null {
    return this.#tentar(() => this.#chess.move({ from: de, to: para, promotion: promocao }));
  }

  desfazer(): void {
    this.#chess.undo();
  }

  #tentar(jogada: () => Move): Lance | null {
    try {
      return paraLance(jogada());
    } catch {
      return null;
    }
  }
}
