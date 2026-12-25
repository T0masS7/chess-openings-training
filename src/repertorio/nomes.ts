import dados from './nomes.json' with { type: 'json' };

/** O nome técnico de uma posição, em inglês, e o código ECO. */
export interface Nome {
  eco: string;
  /** Família e variante, ex.: "Caro-Kann Defense: Advance Variation, Tal Variation". */
  nome: string;
}

/** Só tem as posições das nossas linhas. Criado por scripts/nomes.ts com os dados do Lichess. */
const NOMES = new Map(Object.entries(dados) as [string, [string, string]][]);

/** Sugerem a jogada que vem a seguir: "Endgame Offer" (3.d3) anuncia a troca de damas. */
const DENUNCIAM: ReadonlySet<string> = new Set(['Caro-Kann Defense: Endgame Offer']);

/**
 * O último nome conhecido de uma sequência de posições. Compara posições e não a ordem das
 * jogadas, por isso reconhece a mesma variante quando se chega lá por outro caminho.
 */
export function ultimoNome(posicoes: readonly string[], esconder?: ReadonlySet<string>): Nome | undefined {
  for (const posicao of [...posicoes].reverse()) {
    const [eco, nome] = NOMES.get(posicao) ?? [];
    if (eco && nome && !esconder?.has(nome)) return { eco, nome };
  }
  return undefined;
}

/** "Noah's Ark Trap" dizia-te que o bot te está a armar uma armadilha. */
const ARMADILHAS: ReadonlySet<string> = new Set([...DENUNCIAM, ...[...NOMES.values()].map(([, nome]) => nome).filter((nome) => /\btrap\b/i.test(nome))]);

/** O nome a mostrar quando é o bot que joga a abertura: as armadilhas só se dizem no fim. */
export const nomeSemArmadilhas = (posicoes: readonly string[]): Nome | undefined => ultimoNome(posicoes, ARMADILHAS);

/** O nome a mostrar enquanto treinas: só fala do que já está no tabuleiro. */
export const nomeDuranteOTreino = (posicoes: readonly string[]): Nome | undefined =>
  ultimoNome(posicoes, DENUNCIAM);
