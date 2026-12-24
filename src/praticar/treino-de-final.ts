import type { FimDeJogo, Lance } from '../regras/jogo.ts';
import { Jogo } from '../regras/jogo.ts';
import type { Final } from './finais.ts';

export type EstadoDoFinal = 'vez-do-utilizador' | 'vez-do-motor' | 'conseguiste' | 'falhaste';

/** Abaixo disto já não ganhas; acima do contrário, já não empatas. Do teu lado, em centésimos de peão. */
const AINDA_GANHA = 150;
const JA_PERDE = -300;
/** Com uma peça nova no tabuleiro que o adversário não consegue comer, o resto já sabes fazer. */
const PROMOVEU_BEM = 500;
/** A aguentar um empate, chega provar que sabes a ideia. */
export const JOGADAS_A_AGUENTAR = 12;

/** Um final contra o motor: diz se conseguiste, se já deixaste fugir, ou se continua. */
export class TreinoDeFinal {
  readonly final: Final;
  readonly jogo: Jogo;
  /** Voltaste atrás ou pediste uma pista: serve para treinar, mas não conta para o recorde. */
  comAjuda = false;
  #estado: 'conseguiste' | 'falhaste' | null = null;

  constructor(final: Final, fen: string) {
    this.final = final;
    this.jogo = new Jogo(fen);
  }

  get estado(): EstadoDoFinal {
    return this.#estado ?? (this.jogo.vez === this.final.cor ? 'vez-do-utilizador' : 'vez-do-motor');
  }

  get acabou(): boolean {
    return this.#estado !== null;
  }

  /** Quantas jogadas tuas já fizeste. */
  get tuas(): number {
    return this.jogo.historico.filter((l) => l.cor === this.final.cor).length;
  }

  jogar(de: string, para: string, promocao?: string): Lance | null {
    if (this.estado !== 'vez-do-utilizador') return null;
    const lance = this.jogo.jogar(de, para, promocao);
    if (lance) this.#verFim();
    return lance;
  }

  jogarMotor(uci: string): Lance | null {
    if (this.estado !== 'vez-do-motor') return null;
    const lance = this.jogo.jogarUci(uci);
    if (lance) this.#verFim();
    return lance;
  }

  /** Depois da tua jogada, com o que o motor acha dela (do teu lado). */
  julgar(pontos: number): void {
    if (this.#estado) return;
    const { objetivo } = this.final;
    if (objetivo === 'empatar') {
      if (pontos < JA_PERDE) this.#estado = 'falhaste';
      else if (this.tuas >= JOGADAS_A_AGUENTAR) this.#estado = 'conseguiste';
    } else if (pontos < AINDA_GANHA) this.#estado = 'falhaste';
    else if (objetivo === 'promover' && pontos >= PROMOVEU_BEM && (this.#promoveu || this.#soFaltaOMate)) {
      this.#estado = 'conseguiste';
    }
  }

  /** Ele pode jogar para a mesma posição aparecer pela 3.ª vez? */
  get podeRepetir(): boolean {
    const { jogo } = this;
    return jogo.possiveis.some(({ uci }) => {
      jogo.jogarUci(uci);
      const repete = jogo.fim?.motivo === 'repeticao';
      jogo.desfazer();
      return repete;
    });
  }

  /** Desfaz a jogada com que deixaste fugir o final, e a resposta do motor se já a houver. */
  voltarAtras(): void {
    this.comAjuda = true;
    this.#estado = null;
    do this.jogo.desfazer();
    while (this.jogo.vez !== this.final.cor);
  }

  get #promoveu(): boolean {
    return this.jogo.historico.some((l) => l.cor === this.final.cor && l.uci.length === 5);
  }

  /** Ele deu a torre pelo peão: ficou só com o rei, e tu com uma torre. */
  get #soFaltaOMate(): boolean {
    const pecas = this.jogo.fen.split(' ')[0]!;
    const [minhas, dele] = this.final.cor === 'brancas' ? [/[QR]/, /[qrbnp]/] : [/[qr]/, /[QRBNP]/];
    return minhas.test(pecas) && !dele.test(pecas);
  }

  #verFim(): void {
    const { fim } = this.jogo;
    if (fim) this.#estado = this.#eBom(fim) ? 'conseguiste' : 'falhaste';
  }

  #eBom({ vencedor }: FimDeJogo): boolean {
    return this.final.objetivo === 'empatar' ? vencedor !== contrario(this.final) : vencedor === this.final.cor;
  }
}

const contrario = ({ cor }: Final) => (cor === 'brancas' ? 'pretas' : 'brancas');
