import type { ErroGuardado } from '../progresso/erros.ts';
import { Jogo, type Cor, type Lance } from '../regras/jogo.ts';

/** Uma posição para resolver. `jogada` é a má jogada de lá, se a houver. */
export interface PosicaoPorResolver {
  fen: string;
  jogada?: string;
  /** A posição de onde ele acabou de jogar, e o que jogou: chega-se a `fen` por aí. */
  antes?: { fen: string; jogada: string };
}

/** Uma posição onde se erra, para encontrares uma jogada melhor. */
export class Exercicio<P extends PosicaoPorResolver = ErroGuardado> {
  readonly erro: P;
  readonly jogo: Jogo;
  readonly cor: Cor;
  /** A má jogada: num erro teu, a que fizeste na partida. */
  readonly errada: Lance | undefined;
  /** Quantas jogadas vêm já feitas. */
  readonly dadas: number;
  /** Falso se já falhaste ou pediste ajuda: aí, acertar já não conta. */
  aPrimeira = true;

  private constructor(erro: P, jogo: Jogo, errada: Lance | undefined) {
    this.erro = erro;
    this.jogo = jogo;
    this.cor = jogo.vez;
    this.errada = errada;
    this.dadas = jogo.historico.length;
  }

  /** Devolve null se a posição ou a jogada guardadas não existirem no xadrez. */
  static abrir<P extends PosicaoPorResolver>(erro: P): Exercicio<P> | null {
    try {
      const { antes } = erro;
      const jogo = new Jogo(antes?.fen ?? erro.fen);
      if (antes && !jogo.jogarUci(antes.jogada)) return null;
      const errada = jogo.possiveis.find((l) => l.uci === erro.jogada);
      return errada || (erro.jogada === undefined && jogo.possiveis.length > 0) ? new Exercicio(erro, jogo, errada) : null;
    } catch {
      return null;
    }
  }

  /** A posição do erro, com a tua tentativa se já a fizeste. */
  get tentativa(): Lance | undefined {
    return this.jogo.historico[this.dadas];
  }

  tentar(de: string, para: string, promocao?: string): Lance | null {
    return this.tentativa ? null : this.jogo.jogar(de, para, promocao);
  }

  /** Volta à posição do erro, para tentares outra vez. */
  repetir(): void {
    if (this.tentativa) this.jogo.desfazer();
  }
}
