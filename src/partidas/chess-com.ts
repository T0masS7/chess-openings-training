import { lerPartidas } from './ler-partidas.ts';
import { MAX_PARTIDAS } from './minhas-partidas.ts';
import type { PartidaGuardada } from './partida-guardada.ts';

/**
 * As partidas acabadas de um jogador, pela API pública do Chess.com:
 * https://www.chess.com/news/view/published-data-api
 * Só se envia o nome que escreveste. Não é preciso conta nem palavra-passe.
 */
const API = 'https://api.chess.com/pub/player';
const NOME = /^[\w-]{3,25}$/;
/** Chega para umas semanas de jogo, e não descarrega anos de partidas. */
const MAX_MESES = 3;
const CHEGAM = 50;

/** Uma explicação simples, para mostrar no ecrã. */
export class ErroAoBuscar extends Error {}

type Pedir = (url: string, opcoes: { signal?: AbortSignal | undefined }) => Promise<Response>;

/** As mais novas primeiro. Vai mês a mês, para trás, até haver que chegue. */
export async function buscarPartidas(
  nome: string,
  sinal?: AbortSignal,
  pedir: Pedir = (url, opcoes) => fetch(url, opcoes as RequestInit),
): Promise<PartidaGuardada[]> {
  if (!NOME.test(nome)) throw new ErroAoBuscar('Esse nome não parece um nome do Chess.com.');
  const lerJson = async (url: string): Promise<Record<string, unknown>> => {
    let resposta: Response;
    try {
      resposta = await pedir(url, { signal: sinal });
    } catch (erro) {
      sinal?.throwIfAborted();
      throw new ErroAoBuscar('Não consegui falar com o Chess.com. Vê se tens internet.', { cause: erro });
    }
    if (resposta.status === 404) throw new ErroAoBuscar(`Não encontrei "${nome}" no Chess.com.`);
    if (!resposta.ok) {
      throw new ErroAoBuscar('O Chess.com não quis dar as partidas agora. Tenta mais tarde ou cola o PGN.');
    }
    try {
      return (await resposta.json()) as Record<string, unknown>;
    } catch {
      throw new ErroAoBuscar('O Chess.com respondeu de uma forma que não percebi. Podes colar o PGN.');
    }
  };

  // O endereço de cada mês monta-se aqui: não se segue uma ligação que venha de fora.
  const { archives } = await lerJson(`${API}/${nome.toLowerCase()}/games/archives`);
  const meses = (Array.isArray(archives) ? archives : [])
    .flatMap((url) => /\/(\d{4}\/\d{2})$/.exec(String(url))?.[1] ?? [])
    .sort()
    .reverse()
    .slice(0, MAX_MESES);
  const partidas: PartidaGuardada[] = [];
  for (const mes of meses) {
    const { games } = await lerJson(`${API}/${nome.toLowerCase()}/games/${mes}`);
    partidas.push(...lerJogos(games, nome));
    if (partidas.length >= CHEGAM) break;
  }
  return partidas.sort((a, b) => b.quando - a.quando);
}

type JogoDaApi = { pgn: string; rules: unknown; end_time: number };

const serve = (jogo: Partial<JogoDaApi> | null): jogo is JogoDaApi =>
  typeof jogo?.pgn === 'string' && jogo.rules === 'chess' && Number.isFinite(jogo.end_time);

/** Só as mais novas que a app guarda: ler as outras fazia-te esperar para nada. Uma estragada fica de fora. */
export function lerJogos(jogos: unknown, nome: string): PartidaGuardada[] {
  if (!Array.isArray(jogos)) return [];
  const novos = jogos.filter(serve).sort((a, b) => b.end_time - a.end_time).slice(0, MAX_PARTIDAS);
  return novos.flatMap(({ pgn }) => {
    try {
      return lerPartidas(pgn, { nome }).partidas;
    } catch {
      return [];
    }
  });
}
