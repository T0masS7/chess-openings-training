import { lerInfo, type Avaliacao } from './uci.ts';

/** Canal de texto até ao Stockfish: um Web Worker na app, um processo nos testes. */
export interface Ligacao {
  enviar(comando: string): void;
  /** Regista quem recebe cada linha e quem é avisado se o motor falhar. */
  ouvir(aoReceber: (linha: string) => void, aoFalhar: (erro: Error) => void): void;
  fechar(): void;
}

export interface Pedido {
  fen: string;
  /** Jogadas feitas a partir de `fen`, em UCI. */
  lances?: string[];
  profundidade: number;
  /** Quantas jogadas diferentes avaliar (por omissão, só a melhor). */
  jogadas?: number;
  tempoMs?: number;
  /** Para jogar mais fraco: o `UCI_Elo` do Stockfish, que vai de 1320 a 3190. */
  elo?: number;
  /** Esquece as posições anteriores, para o resultado ser sempre igual. */
  limpar?: boolean;
  /** Recebe a melhor jogada de cada vez que o motor vê mais longe, sem esperar pelo fim. */
  aoVer?: (melhor: Avaliacao, profundidade: number) => void;
}

interface Resposta {
  escolhida: string;
  avaliacoes: Avaliacao[];
}

/** Faz uma análise de cada vez; os pedidos seguintes esperam. */
export class Motor {
  #ligacao: Ligacao;
  #fila: Promise<unknown>;
  #falha: Error | null = null;
  #aoReceber: ((linha: string) => void) | null = null;
  #aoFalhar: ((erro: Error) => void) | null = null;

  constructor(ligacao: Ligacao) {
    this.#ligacao = ligacao;
    ligacao.ouvir(
      (linha) => this.#aoReceber?.(linha),
      (erro) => {
        this.#falha = erro;
        this.#aoFalhar?.(erro);
      },
    );
    this.#fila = this.#conversar(['uci'], (linha) => linha === 'uciok');
    // Se falhar ao arrancar, quem fizer um pedido recebe o erro.
    this.#fila.catch(() => {});
  }

  /** Avaliações da melhor para a pior jogada. */
  async analisar(pedido: Pedido, sinal?: AbortSignal): Promise<Avaliacao[]> {
    return (await this.#porNaFila(pedido, sinal)).avaliacoes;
  }

  /** A jogada que o motor faria. Com `elo`, nem sempre é a melhor. */
  async jogar(pedido: Pedido, sinal?: AbortSignal): Promise<string> {
    return (await this.#porNaFila(pedido, sinal)).escolhida;
  }

  fechar(): void {
    this.#ligacao.fechar();
  }

  #porNaFila(pedido: Pedido, sinal?: AbortSignal): Promise<Resposta> {
    const resposta = this.#fila.then(() => this.#procurar(pedido, sinal));
    this.#fila = resposta.catch(() => {});
    return resposta;
  }

  async #procurar(pedido: Pedido, sinal?: AbortSignal): Promise<Resposta> {
    sinal?.throwIfAborted();
    let escolhida = '';
    const porOrdem = new Map<number, Avaliacao>();
    const parar = () => this.#ligacao.enviar('stop');
    sinal?.addEventListener('abort', parar, { once: true });
    try {
      await this.#conversar(
        [
          ...(pedido.limpar ? ['ucinewgame'] : []),
          `setoption name MultiPV value ${pedido.jogadas ?? 1}`,
          // Vai sempre, para uma jogada mais fraca não estragar a análise seguinte.
          `setoption name UCI_LimitStrength value ${pedido.elo !== undefined}`,
          ...(pedido.elo === undefined ? [] : [`setoption name UCI_Elo value ${pedido.elo}`]),
          `position fen ${pedido.fen}${pedido.lances?.length ? ` moves ${pedido.lances.join(' ')}` : ''}`,
          `go depth ${pedido.profundidade}${pedido.tempoMs ? ` movetime ${pedido.tempoMs}` : ''}`,
        ],
        (linha) => {
          const info = lerInfo(linha);
          if (info) {
            porOrdem.set(info.ordem, info.avaliacao);
            if (info.ordem === 1) pedido.aoVer?.(info.avaliacao, info.profundidade);
          }
          if (!linha.startsWith('bestmove')) return false;
          escolhida = linha.split(' ')[1] ?? '';
          return true;
        },
      );
    } finally {
      sinal?.removeEventListener('abort', parar);
    }
    sinal?.throwIfAborted();
    return { escolhida, avaliacoes: [...porOrdem.values()].sort((a, b) => b.pontos - a.pontos) };
  }

  /** Envia comandos e espera até `acabou` reconhecer a última linha da resposta. */
  #conversar(comandos: string[], acabou: (linha: string) => boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.#falha) return reject(this.#falha);
      this.#aoFalhar = reject;
      this.#aoReceber = (linha) => {
        if (acabou(linha)) resolve();
      };
      for (const comando of comandos) this.#ligacao.enviar(comando);
    });
  }
}
