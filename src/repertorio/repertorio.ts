import { posicoes, type JogadaDaLinha, type Linha } from './tipos.ts';

export type Veredito = 'na-linha' | 'desvio' | 'sem-teoria';

/** Uma ou mais linhas, consultadas por posição (e não por ordem de jogadas). */
export class Repertorio {
  readonly linhas: readonly Linha[];
  #porPosicao = new Map<string, Map<string, JogadaDaLinha>>();
  /** As posições por onde passam as linhas em que dás material de propósito. */
  #deGambito: ReadonlySet<string>;

  constructor(linhas: readonly Linha[]) {
    this.linhas = linhas;
    this.#deGambito = new Set(linhas.filter((l) => l.emTroca).flatMap(posicoes));
    for (const linha of linhas) {
      for (const jogada of linha.jogadas) {
        const opcoes = this.#porPosicao.get(jogada.chave) ?? new Map<string, JogadaDaLinha>();
        const existente = opcoes.get(jogada.uci);
        // A dica só precisa de estar escrita numa das linhas que passam por aqui.
        if (!existente || (!existente.dica && jogada.dica)) opcoes.set(jogada.uci, jogada);
        this.#porPosicao.set(jogada.chave, opcoes);
      }
    }
  }

  /** Jogadas do repertório nesta posição. Vazio quando a teoria acabou. */
  jogadasEm(chave: string): JogadaDaLinha[] {
    return [...(this.#porPosicao.get(chave)?.values() ?? [])];
  }

  /**
   * Se nesta posição estás num gambito. Vê todas as linhas e não só a tua: senão, a explicação da
   * barra dizia-te antes do tempo se o adversário ia aceitar.
   */
  eGambito(chave: string): boolean {
    return this.#deGambito.has(chave);
  }

  /** Diz se uma jogada segue o repertório. */
  julgar(chave: string, uci: string): Veredito {
    const opcoes = this.#porPosicao.get(chave);
    if (!opcoes) return 'sem-teoria';
    return opcoes.has(uci) ? 'na-linha' : 'desvio';
  }
}
