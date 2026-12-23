import type { Aleatorio } from '../bot/bot-repertorio.ts';
import { TEMAS, type Puzzle, type Tema } from './base.ts';

/** Quão longe do teu nível pode estar um puzzle, enquanto houver outros mais perto. */
const PERTO = 150;
/** Escolhe-se à sorte entre estes, os mais perto do teu nível. */
const MAIS_PERTO = 12;
/** Um tema só volta a sair depois destes: abaixo de 500, sem isto, eram quase todos mates. */
const TEMAS_SEM_REPETIR = 3;

export interface OndeVais {
  nivel: number;
  /** Os que já fizeste, pelo código. */
  vistos: ReadonlySet<string>;
}

/** Escolhe puzzles novos perto do teu nível, a variar o tema. */
export class EscolhaDePuzzles {
  #ultimos: Tema[] = [];

  /** Devolve undefined só se a lista estiver vazia. */
  escolher(todos: readonly Puzzle[], onde: OndeVais, aleatorio: Aleatorio = Math.random): Puzzle | undefined {
    const porVer = todos.filter((p) => !onde.vistos.has(p.id));
    // Já os fizeste todos: volta a haver de tudo.
    const lista = porVer.length > 0 ? porVer : todos;
    const longe = (p: Puzzle) => Math.abs(p.rating - onde.nivel);
    const doTema = (temas: readonly Tema[]) =>
      baralhar(temas, aleatorio)
        .map((tema) => lista.filter((p) => p.tema === tema && longe(p) <= PERTO))
        .find((deste) => deste.length > 0);

    const candidatos = doTema(TEMAS.filter((t) => !this.#ultimos.includes(t))) ?? doTema(TEMAS) ?? lista;
    const perto = candidatos.toSorted((a, b) => longe(a) - longe(b)).slice(0, MAIS_PERTO);
    const escolhido = perto[Math.floor(aleatorio() * perto.length)];
    if (escolhido) this.#ultimos = [escolhido.tema, ...this.#ultimos].slice(0, TEMAS_SEM_REPETIR);
    return escolhido;
  }
}

function baralhar<T>(lista: readonly T[], aleatorio: Aleatorio): T[] {
  return lista
    .map((valor) => ({ valor, ordem: aleatorio() }))
    .sort((a, b) => a.ordem - b.ordem)
    .map(({ valor }) => valor);
}
