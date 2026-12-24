import type { BotRepertorio } from '../bot/bot-repertorio.ts';
import { Jogo, type Lance } from '../regras/jogo.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import type { Linha } from '../repertorio/tipos.ts';

export type Estado = 'vez-do-utilizador' | 'vez-do-bot' | 'desvio' | 'fim-da-linha';

export interface Pista {
  /** A ideia, em texto. */
  ideia: string;
  /** Só vem preenchido ao segundo pedido. */
  jogada?: { san: string; uci: string };
}

/** Uma jogada fora da linha, com a posição de onde saiu. */
export interface Desvio {
  fenAntes: string;
  lance: Lance;
}

/** Uma passagem por uma linha. Não conhece o ecrã: só guarda o estado do treino. */
export class Treino {
  readonly jogo = new Jogo();
  readonly linha: Linha;
  #repertorio: Repertorio;
  #bot: BotRepertorio;
  #desvio: Desvio | null = null;
  #pistasPedidas = 0;

  constructor(linha: Linha, repertorio: Repertorio, bot: BotRepertorio) {
    this.linha = linha;
    this.#repertorio = repertorio;
    this.#bot = bot;
  }

  get estado(): Estado {
    if (this.#desvio) return 'desvio';
    if (this.#feitaAteAoFim || this.#repertorio.jogadasEm(this.jogo.chave).length === 0) return 'fim-da-linha';
    return this.jogo.vez === this.linha.cor ? 'vez-do-utilizador' : 'vez-do-bot';
  }

  /** A linha acaba onde ela acaba, mesmo que outra siga por ali fora. */
  get #feitaAteAoFim(): boolean {
    const { historico } = this.jogo;
    const { jogadas } = this.linha;
    return historico.length === jogadas.length && jogadas.every((j, i) => j.uci === historico[i]!.uci);
  }

  /**
   * A linha que acabaste mesmo por fazer. Num PGN com várias jogadas tuas para a mesma
   * posição, pode não ser a que o bot tinha escolhido.
   */
  get linhaFeita(): Linha {
    const feitas = this.jogo.historico.map((l) => l.uci).join(' ');
    return (
      this.#repertorio.linhas.find((l) => l.jogadas.map((j) => j.uci).join(' ') === feitas) ??
      this.linha
    );
  }

  get desvio(): Desvio | null {
    return this.#desvio;
  }

  /** Jogada do utilizador. Devolve null se for ilegal ou se não for a vez dele. */
  jogar(de: string, para: string, promocao?: string): Lance | null {
    if (this.estado !== 'vez-do-utilizador') return null;
    const { chave, fen: fenAntes } = this.jogo;
    const lance = this.jogo.jogar(de, para, promocao);
    if (!lance) return null;
    if (this.#repertorio.julgar(chave, lance.uci) === 'desvio') this.#desvio = { fenAntes, lance };
    else this.#pistasPedidas = 0;
    return lance;
  }

  /** Desfaz o desvio para tentares outra vez. */
  repetir(): void {
    if (!this.#desvio) return;
    this.jogo.desfazer();
    this.#desvio = null;
  }

  jogarBot(): Lance | null {
    if (this.estado !== 'vez-do-bot') return null;
    const { chave } = this.jogo;
    const resposta = this.#bot.responder(chave, this.linha, this.#repertorio.jogadasEm(chave));
    return resposta && this.jogo.jogarSan(resposta.san);
  }

  /** 1.º pedido: a ideia. 2.º pedido: a jogada. */
  pedirPista(): Pista | null {
    if (this.estado !== 'vez-do-utilizador') return null;
    const { chave } = this.jogo;
    const opcoes = this.#repertorio.jogadasEm(chave);
    const jogada = this.linha.jogadas.find((j) => j.chave === chave) ?? opcoes[0]!;
    const comDica = opcoes.find((j) => j.uci === jogada.uci) ?? jogada;
    this.#pistasPedidas++;
    return {
      ideia: comDica.dica ?? 'Esta jogada ainda não tem pista escrita.',
      ...(this.#pistasPedidas > 1 && { jogada: { san: jogada.san, uci: jogada.uci } }),
    };
  }
}
