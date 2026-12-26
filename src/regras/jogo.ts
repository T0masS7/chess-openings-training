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
  /** A peça que comeu. */
  captura?: Peca;
}

export type Peca = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

/** Um lance possível, com o que se vê ao olhar para o tabuleiro. */
export interface LancePossivel extends Lance {
  peca: Peca;
  promocao?: Peca;
  roque: boolean;
}

export interface FimDeJogo {
  motivo: 'mate' | 'afogado' | 'material' | 'repeticao' | 'cinquenta-lances';
  /** Vazio em caso de empate. */
  vencedor?: Cor;
}

/** Uma posição da partida, para mostrar sem jogar. */
export interface Vista {
  fen: string;
  vez: Cor;
  emXeque: boolean;
  /** A jogada que levou a esta posição. */
  ultimo?: Lance;
}

const paraLance = (m: Move): Lance => ({
  san: m.san,
  uci: m.lan,
  de: m.from,
  para: m.to,
  cor: m.color === 'w' ? 'brancas' : 'pretas',
  ...(m.captured && { captura: m.captured }),
});

/**
 * Identifica uma posição sem os contadores de lances, para reconhecer
 * a mesma posição quando se chega lá por outra ordem de jogadas.
 */
export const chaveDaPosicao = (fen: string): string => fen.split(' ').slice(0, 4).join(' ');

export class Jogo {
  #chess: Chess;
  /**
   * O chess.js volta a jogar a partida toda de cada vez que se pede o histórico. Por isso pede-se uma vez, e daí
   * em diante junta-se a jogada nova ou tira-se a última.
   */
  #jogadas: Move[] | null = null;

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

  get #feitas(): Move[] {
    return (this.#jogadas ??= this.#chess.history({ verbose: true }));
  }

  get historico(): Lance[] {
    return this.#feitas.map(paraLance);
  }

  /** As posições depois de cada jogada feita. */
  get posicoes(): string[] {
    return this.#feitas.map((m) => chaveDaPosicao(m.after));
  }

  /** Todas as posições do jogo, a começar naquela em que ele começou. */
  get chaves(): string[] {
    return [chaveDaPosicao(this.percurso.fen), ...this.posicoes];
  }

  /** Como estava o tabuleiro depois de `n` jogadas (por omissão, como está agora). */
  vista(n?: number): Vista {
    const historico = this.#feitas;
    const ultimo = n === 0 ? undefined : historico.at(n === undefined ? -1 : n - 1);
    const fen = ultimo?.after ?? historico[0]?.before ?? this.fen;
    return {
      fen,
      vez: fen.split(' ')[1] === 'w' ? 'brancas' : 'pretas',
      // A inicial não é a de agora, que pode ser um mate.
      emXeque: ultimo ? /[+#]$/.test(ultimo.san) : historico.length > 0 ? new Chess(fen).inCheck() : this.emXeque,
      ...(ultimo && { ultimo: paraLance(ultimo) }),
    };
  }

  /** Posição inicial e jogadas feitas, para o motor também ver as repetições. */
  get percurso(): { fen: string; lances: string[] } {
    const historico = this.#feitas;
    return { fen: historico[0]?.before ?? this.fen, lances: historico.map((m) => m.lan) };
  }

  get possiveis(): LancePossivel[] {
    return this.#chess.moves({ verbose: true }).map((m) => ({
      ...paraLance(m),
      peca: m.piece,
      promocao: m.promotion,
      roque: m.isKingsideCastle() || m.isQueensideCastle(),
    }));
  }

  /** As posições a que se chega daqui, e com que lance. */
  get seguintes(): Map<string, Lance> {
    return new Map(this.#chess.moves({ verbose: true }).map((m) => [chaveDaPosicao(m.after), paraLance(m)]));
  }

  /** Porque acabou o jogo, ou null se ainda continua. */
  get fim(): FimDeJogo | null {
    const c = this.#chess;
    if (c.isCheckmate()) {
      return { motivo: 'mate', vencedor: this.vez === 'brancas' ? 'pretas' : 'brancas' };
    }
    if (c.isStalemate()) return { motivo: 'afogado' };
    if (c.isInsufficientMaterial()) return { motivo: 'material' };
    if (c.isThreefoldRepetition()) return { motivo: 'repeticao' };
    if (c.isDrawByFiftyMoves()) return { motivo: 'cinquenta-lances' };
    return null;
  }

  /** Quem não está a jogar ataca esta casa? */
  atacada(casa: string): boolean {
    return this.#chess.isAttacked(casa as Square, this.#chess.turn() === 'w' ? 'b' : 'w');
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

  /** Joga em notação UCI, ex.: "e7e8q". */
  jogarUci(uci: string): Lance | null {
    return this.jogar(uci.slice(0, 2), uci.slice(2, 4), uci[4]);
  }

  /** Diz se este movimento leva um peão à última fila (falta escolher a peça). */
  promove(de: string, para: string): boolean {
    return this.possiveis.some((l) => l.de === de && l.para === para && l.promocao);
  }

  desfazer(): void {
    if (this.#chess.undo()) this.#jogadas?.pop();
  }

  /** Tira jogadas do fim até ficarem só as primeiras `n`. */
  recuarAte(n: number): void {
    for (let i = this.#feitas.length; i > n; i--) this.desfazer();
  }

  /** O mesmo jogo, à parte: mexer num não mexe no outro. */
  copia(): Jogo {
    const { fen, lances } = this.percurso;
    const outro = new Jogo(fen);
    for (const uci of lances) outro.jogarUci(uci);
    return outro;
  }

  #tentar(jogada: () => Move): Lance | null {
    try {
      const feita = jogada();
      this.#jogadas?.push(feita);
      return paraLance(feita);
    } catch {
      return null;
    }
  }
}
