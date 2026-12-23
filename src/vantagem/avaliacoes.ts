import dados from './avaliacoes.json' with { type: 'json' };

/** O que se sabe de uma posição. */
export interface Avaliada {
  /** Do ponto de vista das brancas (ver vantagem.ts). */
  pontos: number;
  /** A melhor jogada, em UCI. Só nas posições avaliadas em direto. */
  melhor?: string;
}

/** As posições das linhas da app. Criado por scripts/avaliar.ts: o motor não trabalha durante o treino. */
const DAS_LINHAS = new Map(Object.entries(dados as Record<string, number>));

/** As avaliações por posição: as das linhas já vêm feitas, as outras vão-se juntando. */
export class Avaliacoes {
  #novas = new Map<string, Avaliada>();

  ler(chave: string): Avaliada | undefined {
    const pontos = DAS_LINHAS.get(chave);
    return this.#novas.get(chave) ?? (pontos === undefined ? undefined : { pontos });
  }

  guardar(chave: string, avaliada: Avaliada): void {
    this.#novas.set(chave, avaliada);
  }
}
