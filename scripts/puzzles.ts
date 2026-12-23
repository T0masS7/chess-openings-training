/**
 * Cria src/puzzles/puzzles.json: cerca de 2000 puzzles escolhidos da base do Lichess (licença CC0).
 * Uso: npm run puzzles                 (lê a base toda da internet: uns 300 MB e vários minutos)
 *      npm run puzzles -- base.csv     (usa um CSV da base que já tenhas, sem a primeira linha)
 */
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { zstdDecompress } from 'node:zlib';
import { TEMAS, type PuzzleGuardado } from '../src/puzzles/base.ts';
import { Jogo } from '../src/regras/jogo.ts';

const BASE = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const destino = fileURLToPath(new URL('../src/puzzles/puzzles.json', import.meta.url));

/** Os nomes no Lichess, pela mesma ordem de TEMAS. */
const TEMAS_DO_LICHESS = ['hangingPiece', 'mateIn1', 'mateIn2', 'fork', 'pin'];
/** Quantos de cada degrau de rating. Há mais dos fáceis, porque é por aí que se começa. */
const DEGRAUS = [
  { de: 400, ate: 500, quantos: 440 },
  { de: 500, ate: 600, quantos: 420 },
  { de: 600, ate: 700, quantos: 380 },
  { de: 700, ate: 800, quantos: 320 },
  { de: 800, ate: 900, quantos: 260 },
  { de: 900, ate: 1001, quantos: 220 },
];

/** Votos dos jogadores do Lichess: vai de -100 a 100. */
const POPULARIDADE_MINIMA = 80;
const VEZES_JOGADO_MINIMO = 200;
/** Acima disto, o Lichess ainda não tem a certeza do rating. */
const INCERTEZA_MAXIMA = 120;
/** Jogadas tuas em cada puzzle. */
const TUAS_NO_MAXIMO = 3;
/** Promover a uma peça que não é a dama é raro demais para quem começa. */
const TEMAS_A_EVITAR = ['underPromotion'];

interface Candidato {
  guardado: PuzzleGuardado;
  jogo: string;
  qualidade: number;
}

async function* lerBase(): AsyncGenerator<string> {
  const ficheiro = process.argv[2];
  if (ficheiro) yield* createInterface({ input: createReadStream(ficheiro) });
  else yield* descarregar();
}

/** A base vem em muitos blocos: antes de cada um há 12 bytes, e os últimos 4 dizem o tamanho dele. */
async function* descarregar(): AsyncGenerator<string> {
  const descomprimir = promisify(zstdDecompress);
  const resposta = await fetch(BASE);
  if (!resposta.ok || !resposta.body) throw new Error(`Não consegui abrir ${BASE} (${resposta.status}).`);
  const corpo = resposta.body[Symbol.asyncIterator]();
  let guardado = Buffer.alloc(0);

  async function tirar(quantos: number): Promise<Buffer | null> {
    const partes = [guardado];
    for (let tenho = guardado.length; tenho < quantos; ) {
      const { value, done } = await corpo.next();
      if (done) return null;
      partes.push(Buffer.from(value));
      tenho += value.length;
    }
    const tudo = Buffer.concat(partes);
    guardado = tudo.subarray(quantos);
    return tudo.subarray(0, quantos);
  }

  const texto = new TextDecoder();
  let resto = '';
  for (let cabeca = await tirar(12); cabeca; cabeca = await tirar(12)) {
    if (cabeca.readUInt32LE(0) !== 0x184d2a50) throw new Error('A base mudou de formato.');
    const bloco = await tirar(cabeca.readUInt32LE(8));
    if (!bloco) throw new Error('A base chegou incompleta.');
    const linhas = (resto + texto.decode(await descomprimir(bloco), { stream: true })).split('\n');
    resto = linhas.pop()!;
    yield* linhas;
  }
  if (resto) yield resto;
}

function lerCandidato(linha: string): Candidato | null {
  const [id, fen, lances, rating, incerteza, popularidade, vezes, temas, url] = linha.split(',');
  if (!url || Number(rating) < 400 || Number(rating) > 1000) return null;
  if (Number(popularidade) < POPULARIDADE_MINIMA || Number(vezes) < VEZES_JOGADO_MINIMO) return null;
  if (Number(incerteza) > INCERTEZA_MAXIMA || lances!.split(' ').length > TUAS_NO_MAXIMO * 2) return null;
  const marcados = temas!.split(' ');
  if (marcados.some((t) => TEMAS_A_EVITAR.includes(t))) return null;
  // Só com um dos nossos temas, para a explicação do fim ser clara.
  const nossos = TEMAS_DO_LICHESS.flatMap((t, i) => (marcados.includes(t) ? [i] : []));
  if (nossos.length !== 1) return null;
  return {
    guardado: [id!, fen!.split(' ').slice(0, 4).join(' '), lances!, Number(rating), nossos[0]!],
    jogo: /org\/(\w{8})/.exec(url)?.[1] ?? url,
    qualidade: Number(popularidade) + 10 * Math.log10(Number(vezes)),
  };
}

/** Confirma a solução com as regras do xadrez, e que um tema de mate acaba mesmo em mate. */
function estaCerto([, posicao, lances, , tema]: PuzzleGuardado): boolean {
  const jogo = new Jogo(`${posicao} 0 1`);
  const todos = lances.split(' ');
  if (todos.length % 2 !== 0 || !todos.every((uci) => jogo.jogarUci(uci)?.uci === uci)) return false;
  const mateEm = { 'mate-em-1': 1, 'mate-em-2': 2 }[TEMAS[tema] as string];
  return mateEm === undefined || (jogo.fim?.motivo === 'mate' && todos.length === mateEm * 2);
}

/** Tira os melhores, a saltar de 10 em 10 de rating para não ficarem todos juntos. */
function escolher(candidatos: Candidato[], quantos: number, jogos: Set<string>): PuzzleGuardado[] {
  const filas = Map.groupBy(
    candidatos.toSorted((a, b) => b.qualidade - a.qualidade),
    (c) => Math.floor(c.guardado[3] / 10),
  );
  const escolhidos: PuzzleGuardado[] = [];
  while (escolhidos.length < quantos && filas.size > 0) {
    for (const [degrau, fila] of filas) {
      const candidato = fila.shift();
      if (!candidato) filas.delete(degrau);
      // Um só puzzle por partida: há partidas que deram vários quase iguais.
      else if (escolhidos.length < quantos && !jogos.has(candidato.jogo) && estaCerto(candidato.guardado)) {
        jogos.add(candidato.jogo);
        escolhidos.push(candidato.guardado);
      }
    }
  }
  return escolhidos;
}

const candidatos: Candidato[] = [];
let lidos = 0;
for await (const linha of lerBase()) {
  lidos++;
  const candidato = lerCandidato(linha);
  if (candidato) candidatos.push(candidato);
}
console.log(`${lidos} puzzles lidos, ${candidatos.length} servem.`);

const jogos = new Set<string>();
const escolhidos: PuzzleGuardado[] = [];
for (const { de, ate, quantos } of DEGRAUS) {
  const doDegrau = TEMAS.map((_, tema) =>
    candidatos.filter(({ guardado: [, , , rating, t] }) => t === tema && rating >= de && rating < ate),
  );
  // Os temas com poucos escolhem primeiro; o que lhes faltar passa para os outros.
  const porOrdem = doDegrau.toSorted((a, b) => a.length - b.length);
  let faltam = quantos;
  const contas: string[] = [];
  porOrdem.forEach((lista, i) => {
    const novos = escolher(lista, Math.ceil(faltam / (porOrdem.length - i)), jogos);
    faltam -= novos.length;
    escolhidos.push(...novos);
    if (novos[0]) contas.push(`${TEMAS[novos[0][4]]} ${novos.length}`);
  });
  console.log(`${de} a ${ate - 1}: ${quantos - faltam} (${contas.join(', ')})`);
}

escolhidos.sort((a, b) => a[3] - b[3] || (a[0] < b[0] ? -1 : 1));
writeFileSync(destino, `[\n${escolhidos.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`);
console.log(`${escolhidos.length} puzzles em src/puzzles/puzzles.json.`);
