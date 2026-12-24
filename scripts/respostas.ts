/** Conta o que se joga em cada posição, numa amostra feita por `npm run amostra-aberturas`. */
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { Chess } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSanAndPlay, parseSan } from 'chessops/san';
import { NIVEIS } from '../src/niveis/niveis.ts';

/** A posição sem a casa "en passant": cada programa a escreve à sua maneira. */
export const semPassant = (fen: string): string => fen.split(' ').slice(0, 3).join(' ');
/**
 * Os peões que ainda não saíram do sítio, um bit por peão. Um peão que saiu não volta: se numa partida já falta um
 * que a posição procurada ainda tem, essa partida nunca lá chega e não vale a pena continuar a jogá-la.
 */
function peoesEmCasa({ board }: Chess): number {
  const brancos = (board.white.intersect(board.pawn).lo >>> 8) & 0xff;
  const pretos = (board.black.intersect(board.pawn).hi >>> 16) & 0xff;
  return brancos | (pretos << 8);
}
export const semSinais = (san: string): string => san.replace(/[+#]/, '');

/** Jogada → quantas vezes, em cada faixa de nível. */
export type Respostas = Map<string, number[]>;

/**
 * Uma posição conta-se por onde quer que se lá chegue. `ate`: quantas meias-jogadas ver de cada partida. As partidas
 * que começam igual juntam-se primeiro, para cada começo se jogar uma só vez.
 */
export async function contarRespostas(
  amostra: string,
  posicoes: ReadonlySet<string>,
  ate = Infinity,
): Promise<{ partidas: number; contas: Map<string, Respostas> }> {
  let partidas = 0;
  const comecos = new Map<string, number[]>();
  for await (const texto of createInterface({ input: createReadStream(amostra) })) {
    const [faixa, ...sans] = texto.split(' ', ate + 1);
    const i = NIVEIS.findIndex((n) => String(n) === faixa);
    if (i < 0) continue;
    partidas++;
    const comeco = sans.join(' ');
    const vezes = comecos.get(comeco);
    if (vezes) vezes[i]!++;
    else comecos.set(comeco, NIVEIS.map((_, k) => (k === i ? 1 : 0)));
  }

  const contas = new Map<string, Respostas>([...posicoes].map((p) => [p, new Map()]));
  const procurados = [...new Set([...posicoes].map((p) => peoesEmCasa(Chess.fromSetup(parseFen(`${p} - 0 1`).unwrap()).unwrap())))];
  /** O caminho até à posição atual: em cada passo, o jogo antes da jogada e a jogada. */
  const caminho: { san: string; escrito: string; chave: string; depois: Chess; semSaida: boolean }[] = [];
  for (const comeco of [...comecos.keys()].sort()) {
    const sans = comeco.split(' ');
    let n = 0;
    while (n < caminho.length && caminho[n]!.san === sans[n]) n++;
    caminho.length = n;
    for (const san of sans.slice(n)) {
      const ultimo = caminho.at(-1);
      if (ultimo?.semSaida) break;
      const antes = ultimo?.depois ?? Chess.default();
      const lance = parseSan(antes, san);
      if (!lance) break;
      const depois = antes.clone();
      const escrito = semSinais(makeSanAndPlay(depois, lance));
      const emCasa = peoesEmCasa(depois);
      const semSaida = !procurados.some((p) => (p & emCasa) === p);
      caminho.push({ san, escrito, chave: semPassant(makeFen(antes.toSetup())), depois, semSaida });
    }
    for (const { chave, escrito } of caminho) {
      const daqui = contas.get(chave);
      if (!daqui) continue;
      const antes = daqui.get(escrito) ?? NIVEIS.map(() => 0);
      daqui.set(escrito, antes.map((v, i) => v + comecos.get(comeco)![i]!));
    }
  }
  return { partidas, contas };
}

export const soma = (lista: readonly number[]): number => lista.reduce((a, b) => a + b, 0);
/** Quantas partidas passaram pela posição, em cada faixa. */
export const totais = (respostas: Respostas): number[] => NIVEIS.map((_, i) => soma([...respostas.values()].map((v) => v[i]!)));
