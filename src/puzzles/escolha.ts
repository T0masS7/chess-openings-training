import type { Aleatorio } from '../bot/bot-repertorio.ts';
import { carregarPuzzles, TEMAS, type Puzzle, type Tema } from './base.ts';

/** Quão longe do teu nível pode estar um puzzle, enquanto houver outros mais perto. */
export const PERTO = 150;
/** Mais do que a distância entre o nível mais baixo e o puzzle mais difícil. */
const MAIS_LONGE = 4000;
/** Escolhe-se à sorte entre estes, os mais perto do teu nível. */
const MAIS_PERTO = 12;
/** Um tema só volta a sair depois destes: abaixo de 500, sem isto, eram quase todos mates. */
const TEMAS_SEM_REPETIR = 3;
/** Quantos dos puzzles misturados são do teu ponto fraco. */
const PARTE_DO_PONTO_FRACO = 1 / 3;
/** Quando já fizeste todos os de um tema, um só volta a sair depois destes. */
const PUZZLES_SEM_REPETIR = 40;

export interface OndeVais {
  nivel: number;
  /** Os que já fizeste, pelo código. */
  vistos: ReadonlySet<string>;
  /** Quão longe do nível pode estar, enquanto houver outros mais perto. */
  perto?: number;
  /** Nenhum mais fácil do que isto, enquanto houver. */
  minimo?: number;
  /** O tema onde mais falhas: sai mais vezes. */
  fraco?: Tema | undefined;
}

/** Escolhe puzzles novos perto do teu nível, a variar o tema. */
export class EscolhaDePuzzles {
  /** Só deste tema, se o escolheste. Null: misturados. Não conta no treino de hoje. */
  tema: Tema | null = null;
  #ultimos: Tema[] = [];
  #recentes: string[] = [];

  /** O próximo, a abrir só as faixas perto do teu nível. Se nessas já não houver nada, vai alargando. */
  async proximo(onde: OndeVais, pedido: Tema | null = null, aleatorio: Aleatorio = Math.random): Promise<Puzzle | undefined> {
    const { fraco, minimo = 0 } = onde;
    // Dois seguidos do mesmo tema já davam a resposta.
    const vezDoFraco = fraco && fraco !== this.#ultimos[0] && aleatorio() < PARTE_DO_PONTO_FRACO;
    const tema = pedido ?? (vezDoFraco ? fraco : null);
    const doTema = (puzzles: Puzzle[]) => (tema ? puzzles.filter((p) => p.tema === tema) : puzzles);
    for (let raio = PERTO; raio < MAIS_LONGE; raio *= 2) {
      const porVer = doTema(await carregarPuzzles(onde.nivel - raio, onde.nivel + raio)).filter(
        (p) => !onde.vistos.has(p.id) && longe(p, onde) <= raio && p.rating >= minimo,
      );
      if (porVer.length > 0) return this.escolher(porVer, onde, aleatorio);
    }
    return this.escolher(doTema(await carregarPuzzles()), onde, aleatorio);
  }

  /** Devolve undefined só se a lista estiver vazia. */
  escolher(todos: readonly Puzzle[], onde: OndeVais, aleatorio: Aleatorio = Math.random): Puzzle | undefined {
    const porVer = todos.filter((p) => !onde.vistos.has(p.id));
    // Já os fizeste todos: volta a haver de tudo, menos os que acabaram de sair.
    const outraVez = todos.filter((p) => !this.#recentes.includes(p.id));
    const lista = [porVer, outraVez, todos].find((l) => l.length > 0) ?? [];
    const doTema = (temas: readonly Tema[]) =>
      baralhar(temas, aleatorio)
        .map((tema) => lista.filter((p) => p.tema === tema && longe(p, onde) <= (onde.perto ?? PERTO)))
        .find((deste) => deste.length > 0);

    const candidatos = doTema(TEMAS.filter((t) => !this.#ultimos.includes(t))) ?? doTema(TEMAS) ?? lista;
    const perto = candidatos.toSorted((a, b) => longe(a, onde) - longe(b, onde)).slice(0, MAIS_PERTO);
    const escolhido = perto[Math.floor(aleatorio() * perto.length)];
    if (escolhido) {
      this.#ultimos = [escolhido.tema, ...this.#ultimos].slice(0, TEMAS_SEM_REPETIR);
      this.#recentes = [escolhido.id, ...this.#recentes].slice(0, PUZZLES_SEM_REPETIR);
    }
    return escolhido;
  }
}

const longe = (p: Puzzle, { nivel }: OndeVais): number => Math.abs(p.rating - nivel);

/** O primeiro destes que exista na app: um que já lá não esteja fica guardado, mas não se mostra. */
export async function procurarPuzzle(ids: readonly string[], nivel: number): Promise<Puzzle | undefined> {
  if (ids.length === 0) return undefined;
  const em = (puzzles: Puzzle[]) => {
    const porId = new Map(puzzles.map((p) => [p.id, p]));
    return ids.map((id) => porId.get(id)).find((p) => p !== undefined);
  };
  // Quase sempre está perto do teu nível. Se não, procura-se em todas as faixas.
  return em(await carregarPuzzles(nivel - PERTO, nivel + PERTO)) ?? em(await carregarPuzzles());
}

function baralhar<T>(lista: readonly T[], aleatorio: Aleatorio): T[] {
  return lista
    .map((valor) => ({ valor, ordem: aleatorio() }))
    .sort((a, b) => a.ordem - b.ordem)
    .map(({ valor }) => valor);
}
