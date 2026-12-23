import type { ErroGuardado } from '../progresso/erros.ts';
import { Jogo, type Cor, type Lance } from '../regras/jogo.ts';

/** Uma posição onde erraste, para encontrares uma jogada melhor. */
export class Exercicio {
  readonly erro: ErroGuardado;
  readonly jogo: Jogo;
  readonly cor: Cor;
  /** A jogada que fizeste na partida. */
  readonly errada: Lance;
  /** Falso se já falhaste ou pediste ajuda: aí, acertar já não conta. */
  aPrimeira = true;

  private constructor(erro: ErroGuardado, jogo: Jogo, errada: Lance) {
    this.erro = erro;
    this.jogo = jogo;
    this.cor = errada.cor;
    this.errada = errada;
  }

  /** Devolve null se a posição ou a jogada guardadas não existirem no xadrez. */
  static abrir(erro: ErroGuardado): Exercicio | null {
    try {
      const jogo = new Jogo(erro.fen);
      const errada = jogo.possiveis.find((l) => l.uci === erro.jogada);
      return errada ? new Exercicio(erro, jogo, errada) : null;
    } catch {
      return null;
    }
  }

  /** A posição do erro, com a tua tentativa se já a fizeste. */
  get tentativa(): Lance | undefined {
    return this.jogo.historico[0];
  }

  tentar(de: string, para: string, promocao?: string): Lance | null {
    return this.tentativa ? null : this.jogo.jogar(de, para, promocao);
  }

  /** Volta à posição do erro, para tentares outra vez. */
  repetir(): void {
    if (this.tentativa) this.jogo.desfazer();
  }
}
