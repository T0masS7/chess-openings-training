/**
 * Lê partidas da base mensal do Lichess (https://database.lichess.org/, licença CC0) sem a guardar no disco. O
 * ficheiro de um mês tem 30 GB, mas vem em blocos que se abrem sozinhos: pede-se só um bocado, a partir de
 * qualquer ponto. Os nomes dos jogadores não saem daqui.
 */
import { createHash, randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
import { zstdDecompress } from 'node:zlib';

const ficheiro = (mes: string) => `https://database.lichess.org/standard/lichess_db_standard_rated_${mes}.pgn.zst`;
/** Antes de cada bloco vêm 12 bytes: 4 de marca, 4 a dizer "faltam 4" e 4 com o tamanho do bloco. */
const MARCA = Buffer.from('502a4d1804000000', 'hex');
const CABECALHO = 12;
const abrirBloco = promisify(zstdDecompress);
/** Muda de cada vez que se corre um script: os códigos só servem para saber, durante a leitura, se é a mesma pessoa. */
const SAL = randomBytes(16);
const codigoDe = (nome = ''): string => createHash('sha256').update(SAL).update(nome).digest('base64').slice(0, 12);

export interface PartidaDoLichess {
  /** Os Elos das brancas e das pretas. */
  elos: readonly [number, number];
  /** Quanto mudou o Elo de cada um com esta partida. Muito, se o Lichess ainda não souber o nível da pessoa. */
  mudou: readonly [number, number];
  /** Um código para cada jogador, que só vale enquanto o script corre. Nunca se guarda. */
  quem(): readonly [string, string];
  /** "600+0": segundos no início e por jogada. */
  ritmo: string;
  /** "1-0", "0-1" ou "1/2-1/2". */
  resultado: string;
  /** As jogadas em SAN. Só se separam quando se pedem: é o que demora mais. */
  jogadas(): string[];
  /** As jogadas como vêm no PGN, com relógio e avaliações. */
  texto: string;
}

/** Segundos que cada um tem para 40 jogadas: menos de 180 é bullet, menos de 480 é blitz. */
export const duracao = (ritmo: string): number => {
  const [base = 0, extra = 0] = ritmo.split('+').map(Number);
  return base + 40 * extra;
};

export async function tamanhoDoMes(mes: string): Promise<number> {
  const resposta = await fetch(ficheiro(mes), { method: 'HEAD' });
  if (!resposta.ok) throw new Error(`A base de ${mes} não está disponível (${resposta.status}).`);
  return Number(resposta.headers.get('content-length'));
}

/** As partidas a partir de um ponto do ficheiro, até quem as pede parar. */
export async function* partidasDoLichess(mes: string, desde: number): AsyncGenerator<PartidaDoLichess> {
  const pedido = new AbortController();
  const resposta = await fetch(ficheiro(mes), { headers: { Range: `bytes=${desde}-` }, signal: pedido.signal });
  if (!resposta.ok || !resposta.body) throw new Error(`O Lichess respondeu ${resposta.status}.`);
  const chegada = resposta.body[Symbol.asyncIterator]();
  let guardado = Buffer.alloc(0);

  async function tirar(quantos: number): Promise<Buffer | null> {
    const partes = [guardado];
    let total = guardado.length;
    while (total < quantos) {
      const { value, done } = await chegada.next();
      if (done) return null;
      partes.push(Buffer.from(value));
      total += value.length;
    }
    const tudo = Buffer.concat(partes);
    guardado = tudo.subarray(quantos);
    return tudo.subarray(0, quantos);
  }

  try {
    let onde = -1;
    while ((onde = guardado.indexOf(MARCA)) < 0) {
      const mais = await tirar(guardado.length + 1);
      if (!mais) return;
      guardado = Buffer.concat([mais, guardado]);
    }
    guardado = guardado.subarray(onde);
    let resto: string | null = null;
    let etiquetas: Record<string, string> = {};
    for (let cabecalho = await tirar(CABECALHO); cabecalho; cabecalho = await tirar(CABECALHO)) {
      const bloco = await tirar(cabecalho.readUInt32LE(8));
      if (!bloco) return;
      const texto = (await abrirBloco(bloco, { maxOutputLength: 2e9 })).toString('latin1');
      const linhas: string[] = ((resto ?? '') + texto).split('\n');
      // O primeiro bloco pode começar a meio de uma partida.
      if (resto === null) linhas.splice(0, Math.max(0, linhas.findIndex((l) => l.startsWith('[Event '))));
      resto = linhas.pop()!;
      for (const linha of linhas) {
        if (linha.startsWith('[')) {
          const etiqueta = /^\[(\w+) "(.*)"\]/.exec(linha);
          if (etiqueta) etiquetas[etiqueta[1]!] = etiqueta[2]!;
        } else if (linha) {
          const { WhiteElo, BlackElo, TimeControl = '-', Result = '*', WhiteRatingDiff, BlackRatingDiff, White, Black } = etiquetas;
          etiquetas = {};
          yield {
            elos: [Number(WhiteElo), Number(BlackElo)],
            mudou: [Number(WhiteRatingDiff), Number(BlackRatingDiff)],
            quem: () => [codigoDe(White), codigoDe(Black)],
            ritmo: TimeControl,
            resultado: Result,
            texto: linha,
            jogadas: () => jogadasDe(linha),
          };
        }
      }
    }
  } finally {
    pedido.abort();
  }
}

function jogadasDe(texto: string): string[] {
  const sans = texto.replace(/\{[^}]*\}/g, '').replace(/\d+\.+/g, ' ').replace(/[!?]+/g, '').trim().split(/\s+/);
  sans.pop(); // O resultado.
  return sans;
}

/** Lê de vários pontos do mês ao mesmo tempo, até `aoVer` devolver verdadeiro: "já chega". */
export async function lerMes(mes: string, pontos: number, aoVer: (partida: PartidaDoLichess) => boolean): Promise<void> {
  const tamanho = await tamanhoDoMes(mes);
  let chega = false;
  await Promise.all(
    Array.from({ length: pontos }, async (_, i) => {
      for await (const partida of partidasDoLichess(mes, Math.floor((tamanho * (i + 0.5)) / pontos))) {
        if (chega || (chega = aoVer(partida))) return;
      }
    }),
  );
}
