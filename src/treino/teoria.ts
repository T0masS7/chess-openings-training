import type { Cor, Jogo } from '../regras/jogo.ts';
import { nomeDuranteOTreino } from '../repertorio/nomes.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { explicacaoDaPosicao } from '../vantagem/gambito.ts';
import { explicarVantagem, type Explicacao } from '../vantagem/vantagem.ts';
import { aberturaDaJogada } from './outra-abertura.ts';

/** O que o teu repertório diz das posições à vista. */
export interface Teoria {
  cor: Cor;
  /** As tuas jogadas de repertório nunca aparecem como erro. */
  doRepertorio(chave: string, uci: string): boolean;
  /** Como dizer em palavras o valor da posição. */
  explicar(chave: string): Explicacao;
  /** Só o nome do que já está no tabuleiro: o da variante escolhida denunciava as jogadas a seguir. */
  nome(jogo: Jogo): string;
}

export function teoriaDaLinha(repertorios: ReadonlyMap<string, Repertorio>, linha: Linha): Teoria {
  const { abertura, cor, oficial } = linha;
  const repertorio = repertorios.get(abertura)!;
  return {
    cor,
    doRepertorio: (chave, uci) =>
      repertorio.julgar(chave, uci) === 'na-linha' || aberturaDaJogada(repertorios, linha, chave, uci) !== undefined,
    explicar: (chave) => explicacaoDaPosicao(repertorio, chave, cor),
    nome: (jogo) => (oficial ? (nomeDuranteOTreino(jogo.posicoes)?.nome ?? 'Posição inicial') : abertura),
  };
}

/** Numa partida inteira valem todas as tuas aberturas deste lado. */
export function teoriaLivre(repertorios: ReadonlyMap<string, Repertorio>, cor: Cor): Teoria {
  const meus = [...repertorios.values()].filter((r) => r.linhas[0]?.cor === cor);
  return {
    cor,
    doRepertorio: (chave, uci) => meus.some((r) => r.julgar(chave, uci) === 'na-linha'),
    explicar: () => explicarVantagem,
    nome: (jogo) => nomeDuranteOTreino(jogo.posicoes)?.nome ?? 'Partida',
  };
}
