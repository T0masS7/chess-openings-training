import { Jogo, type Lance } from '../regras/jogo.ts';
import type { Puzzle } from './base.ts';

export type Resultado = 'certa' | 'errada' | 'resolvido';

/** Um puzzle a ser resolvido: jogas tu, responde o adversário, até acabar a solução. */
export class Resolucao {
  readonly puzzle: Puzzle;
  readonly jogo: Jogo;
  /** Falso se já falhaste ou pediste pista: aí, chegar ao fim já não conta como acertar. */
  aPrimeira = true;
  resolvido = false;
  #errada = false;

  constructor(puzzle: Puzzle) {
    this.puzzle = puzzle;
    this.jogo = new Jogo(puzzle.fen);
  }

  /** A jogada do adversário que falta fazer, a primeira ou a resposta à tua. Null se não for a vez dele. */
  jogarAdversario(): Lance | null {
    const uci = this.puzzle.lances[this.jogo.historico.length];
    return this.eATuaVez || this.resolvido || this.#errada || !uci ? null : this.jogo.jogarUci(uci);
  }

  get eATuaVez(): boolean {
    return !this.resolvido && !this.#errada && this.jogo.vez === this.puzzle.cor;
  }

  /** Ainda não fizeste nenhuma jogada certa. */
  get noInicio(): boolean {
    return this.jogo.historico.length <= 1;
  }

  /** A jogada da solução, quando é a tua vez. */
  get certa(): Lance | undefined {
    const uci = this.puzzle.lances[this.jogo.historico.length];
    return this.eATuaVez ? this.jogo.possiveis.find((l) => l.uci === uci) : undefined;
  }

  /** Devolve null se a jogada não for possível. Um xeque-mate vale sempre, mesmo que não seja o da solução. */
  tentar(de: string, para: string, promocao?: string): { lance: Lance; resultado: Resultado } | null {
    if (!this.eATuaVez) return null;
    const { lances } = this.puzzle;
    const n = this.jogo.historico.length;
    const lance = this.jogo.jogar(de, para, promocao);
    if (!lance) return null;
    const mate = this.jogo.fim?.motivo === 'mate';
    this.#errada = lance.uci !== lances[n] && !mate;
    this.resolvido = !this.#errada && (mate || n === lances.length - 1);
    if (this.#errada) this.aPrimeira = false;
    return { lance, resultado: this.#errada ? 'errada' : this.resolvido ? 'resolvido' : 'certa' };
  }

  /** Desfaz a jogada errada, para tentares outra vez. */
  repetir(): void {
    if (!this.#errada) return;
    this.jogo.desfazer();
    this.#errada = false;
  }
}
