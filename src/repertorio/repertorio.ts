import type { JogadaDaLinha, Linha } from './tipos.ts';

export type Veredito = 'na-linha' | 'desvio' | 'sem-teoria';

/** Uma ou mais linhas, consultadas por posição (e não por ordem de jogadas). */
export class Repertorio {
  readonly linhas: readonly Linha[];
  #porPosicao = new Map<string, Map<string, JogadaDaLinha>>();

  constructor(linhas: readonly Linha[]) {
    this.linhas = linhas;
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

  /** Diz se uma jogada segue o repertório. */
  julgar(chave: string, uci: string): Veredito {
    const opcoes = this.#porPosicao.get(chave);
    if (!opcoes) return 'sem-teoria';
    return opcoes.has(uci) ? 'na-linha' : 'desvio';
  }
}
