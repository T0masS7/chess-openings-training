import { Jogo, type Lance } from '../regras/jogo.ts';
import type { JogadaDaLinha, Linha } from '../repertorio/tipos.ts';

/** Os três passos para aprender uma linha nova: ver, jogar com ajuda e jogar sozinho. */
export const FASES = ['ver', 'com-ajuda', 'sozinho'] as const;
export type Fase = (typeof FASES)[number];

export type EstadoDaAprendizagem = 'a-ver' | 'vez-do-utilizador' | 'vez-do-bot' | 'fase-feita';

/** Uma linha a ser aprendida. Um engano corrige-se logo e não conta para o progresso. */
export class Aprendizagem {
  readonly linha: Linha;
  jogo = new Jogo();
  fase: Fase = 'ver';
  /** Quantas jogadas do começo já conheces: as duas primeiras fases começam a seguir a elas. */
  readonly desde: number;
  /** As jogadas desta fase em que te enganaste ou pediste para ver. */
  #falhadas = new Set<number>();

  constructor(linha: Linha, desde = 0) {
    this.linha = linha;
    this.desde = desde;
  }

  /** A jogada que se segue na linha. */
  get proxima(): JogadaDaLinha | undefined {
    return this.linha.jogadas[this.jogo.historico.length];
  }

  get estado(): EstadoDaAprendizagem {
    const { proxima } = this;
    if (!proxima) return 'fase-feita';
    if (this.fase === 'ver') return 'a-ver';
    return proxima.cor === this.linha.cor ? 'vez-do-utilizador' : 'vez-do-bot';
  }

  get enganos(): number {
    return this.#falhadas.size;
  }

  comecar(fase: Fase): void {
    this.fase = fase;
    this.jogo = new Jogo();
    this.#falhadas.clear();
    // Sozinho joga-se sempre do princípio: é assim que ela aparece numa partida.
    if (fase === 'sozinho') return;
    for (const { san } of this.linha.jogadas.slice(0, this.desde)) this.jogo.jogarSan(san);
  }

  /** Joga a jogada seguinte da linha: a ver, ou a do adversário. */
  avancar(): Lance | null {
    const { proxima, estado } = this;
    return proxima && estado !== 'vez-do-utilizador' ? this.jogo.jogarSan(proxima.san) : null;
  }

  /** A tua jogada. Se não for a da linha, volta logo atrás. */
  tentar(de: string, para: string, promocao?: string): { lance: Lance; certa: boolean } | null {
    if (this.estado !== 'vez-do-utilizador') return null;
    const { uci } = this.proxima!;
    const lance = this.jogo.jogar(de, para, promocao);
    if (!lance) return null;
    const certa = lance.uci === uci;
    if (!certa) {
      this.jogo.desfazer();
      this.naoSei();
    }
    return { lance, certa };
  }

  /** Não te lembraste desta jogada. */
  naoSei(): void {
    this.#falhadas.add(this.jogo.historico.length);
  }
}
