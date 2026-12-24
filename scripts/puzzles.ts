/**
 * Junta puzzles da base do Lichess (licença CC0) a src/puzzles/faixas/, até haver os que diz o PLANO.
 * Os que já lá estão ficam sempre: há quem os tenha feito ou falhado.
 * Uso: npm run puzzles                 (lê a base toda da internet: uns 300 MB e vários minutos)
 *      npm run puzzles -- base.csv     (usa um CSV da base que já tenhas, sem a primeira linha)
 */
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { zstdDecompress } from 'node:zlib';
import { COMECO_DAS_FAIXAS, TEMAS, type PuzzleGuardado, type Tema } from '../src/puzzles/base.ts';
import { Jogo } from '../src/regras/jogo.ts';

const BASE = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const ficheiroDaFaixa = (de: number) => new URL(`../src/puzzles/faixas/${de}.json`, import.meta.url);

/** Os nomes no Lichess. Os finais têm vários: ver FINAIS. */
const NO_LICHESS: Record<string, Tema> = {
  hangingPiece: 'peca-solta',
  mateIn1: 'mate-em-1',
  mateIn2: 'mate-em-2',
  fork: 'garfo',
  pin: 'cravada',
  discoveredAttack: 'descoberta',
  deflection: 'desvio',
  attraction: 'atracao',
  trappedPiece: 'peca-presa',
  mateIn3: 'mate-em-3',
};
const FINAIS = ['pawnEndgame', 'rookEndgame', 'queenEndgame', 'queenRookEndgame', 'bishopEndgame', 'knightEndgame'];

interface Faixa {
  /** Quantos de cada tema. O que faltar num passa para os outros. */
  temas: Partial<Record<Tema, number>>;
  /** Votos dos jogadores do Lichess (de -100 a 100) e vezes que foi jogado, no mínimo. */
  popularidade: number;
  vezes: number;
  /** Jogadas tuas em cada puzzle, no máximo. */
  tuas: number;
}

/** Há mais dos fáceis, porque é por aí que se começa. Os temas difíceis só entram mais acima. */
const PLANO: Record<number, Faixa> = {
  400: {
    temas: { 'peca-solta': 450, 'mate-em-1': 260, 'mate-em-2': 260, garfo: 310, cravada: 120 },
    ...{ popularidade: 75, vezes: 100, tuas: 3 },
  },
  600: {
    temas: {
      ...{ 'peca-solta': 230, 'mate-em-1': 160, 'mate-em-2': 170, garfo: 220, cravada: 180 },
      ...{ descoberta: 70, final: 70 },
    },
    ...{ popularidade: 80, vezes: 200, tuas: 3 },
  },
  800: {
    temas: {
      ...{ 'peca-solta': 170, 'mate-em-1': 110, 'mate-em-2': 140, garfo: 170, cravada: 160 },
      ...{ descoberta: 90, desvio: 50, 'peca-presa': 30, final: 80 },
    },
    ...{ popularidade: 88, vezes: 500, tuas: 3 },
  },
  1000: {
    temas: {
      ...{ 'peca-solta': 110, 'mate-em-1': 50, 'mate-em-2': 110, garfo: 120, cravada: 120 },
      ...{ descoberta: 100, desvio: 90, atracao: 60, 'peca-presa': 60, 'mate-em-3': 40, final: 40 },
    },
    ...{ popularidade: 90, vezes: 1000, tuas: 3 },
  },
  1300: {
    temas: {
      ...{ 'peca-solta': 60, 'mate-em-2': 80, garfo: 80, cravada: 80, descoberta: 80, desvio: 80 },
      ...{ atracao: 70, 'peca-presa': 70, 'mate-em-3': 50, final: 50 },
    },
    ...{ popularidade: 90, vezes: 1000, tuas: 3 },
  },
  1600: {
    temas: {
      ...{ 'peca-solta': 30, 'mate-em-2': 45, garfo: 55, cravada: 55, descoberta: 60, desvio: 60 },
      ...{ atracao: 55, 'peca-presa': 55, 'mate-em-3': 40, final: 45 },
    },
    ...{ popularidade: 90, vezes: 1000, tuas: 4 },
  },
  1900: {
    temas: {
      ...{ 'peca-solta': 20, 'mate-em-2': 20, garfo: 45, cravada: 45, descoberta: 50, desvio: 50 },
      ...{ atracao: 50, 'peca-presa': 45, 'mate-em-3': 35, final: 40 },
    },
    ...{ popularidade: 90, vezes: 1000, tuas: 4 },
  },
};
const RATING_MAXIMO = 2200;
/** Abaixo de 600 quase não há peças soltas nem cravadas: aí aceitam-se com menos votos. */
const RAROS: readonly Tema[] = ['peca-solta', 'cravada'];
const DOS_RAROS = { ate: 600, popularidade: 60, vezes: 50 };
/** Acima disto, o Lichess ainda não tem a certeza do rating. */
const INCERTEZA_MAXIMA = 120;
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

const faixaDe = (rating: number): number => COMECO_DAS_FAIXAS.findLast((de) => de <= rating)!;

/** O tema, se for só um dos nossos: assim a explicação do fim é clara. */
function temaDe(marcados: readonly string[], posicao: string, lances: string): Tema | undefined {
  const nossos = marcados.flatMap((t) => NO_LICHESS[t] ?? []);
  if (nossos.length > 0) return nossos.length === 1 ? nossos[0] : undefined;
  if (marcados.some((t) => t.startsWith('mate'))) return undefined;
  if (marcados.some((t) => FINAIS.includes(t))) return 'final';
  // O Lichess nem sempre marca as peças soltas. Vê-se no tabuleiro.
  return tomaPecaSolta(posicao, lances) ? 'peca-solta' : undefined;
}

/** A tua primeira jogada toma uma peça (não um peão) e ninguém a pode retomar. */
function tomaPecaSolta(posicao: string, lances: string): boolean {
  const jogo = new Jogo(`${posicao} 0 1`);
  const [dele, tua] = lances.split(' ');
  jogo.jogarUci(dele!);
  const lance = jogo.possiveis.find((l) => l.uci === tua);
  if (!lance?.captura || lance.captura === 'p' || lance.promocao) return false;
  jogo.jogarUci(tua!);
  return !jogo.possiveis.some((l) => l.para === lance.para);
}

function lerCandidato(linha: string): Candidato | null {
  const [id, fen, lances, nota, incerteza, popularidade, vezes, temas, url] = linha.split(',');
  const rating = Number(nota);
  if (!url || rating < 400 || rating > RATING_MAXIMO || Number(incerteza) > INCERTEZA_MAXIMA) return null;
  const plano = PLANO[faixaDe(rating)]!;
  const facil = rating < DOS_RAROS.ate;
  const chega = (minimo: { popularidade: number; vezes: number }) =>
    Number(popularidade) >= minimo.popularidade && Number(vezes) >= minimo.vezes;
  if (!chega(facil ? DOS_RAROS : plano) || lances!.split(' ').length > plano.tuas * 2) return null;
  const marcados = temas!.split(' ');
  if (marcados.some((t) => TEMAS_A_EVITAR.includes(t))) return null;
  const posicao = fen!.split(' ').slice(0, 4).join(' ');
  // Só nos fáceis vale a pena ir ver ao tabuleiro: mais acima há peças soltas de sobra.
  if (!facil && !marcados.some((t) => t in NO_LICHESS || FINAIS.includes(t))) return null;
  const tema = temaDe(marcados, posicao, lances!);
  if (!tema || !plano.temas[tema] || (!RAROS.includes(tema) && !chega(plano))) return null;
  return {
    guardado: [id!, posicao, lances!, rating, TEMAS.indexOf(tema)],
    jogo: /org\/(\w{8})/.exec(url)?.[1] ?? url,
    qualidade: Number(popularidade) + 10 * Math.log10(Number(vezes)) + (marcados.includes('hangingPiece') ? 20 : 0),
  };
}

/** Confirma a solução com as regras do xadrez, e que um tema de mate acaba mesmo em mate. */
function estaCerto([, posicao, lances, , tema]: PuzzleGuardado): boolean {
  const jogo = new Jogo(`${posicao} 0 1`);
  const todos = lances.split(' ');
  if (todos.length % 2 !== 0 || !todos.every((uci) => jogo.jogarUci(uci)?.uci === uci)) return false;
  const mateEm = /^mate-em-(\d)$/.exec(TEMAS[tema]!)?.[1];
  return mateEm === undefined || (jogo.fim?.motivo === 'mate' && todos.length === Number(mateEm) * 2);
}

/** Tira os melhores, a saltar de 10 em 10 de rating para não ficarem todos juntos. */
function escolher(candidatos: Candidato[], quantos: number, usados: Set<string>): PuzzleGuardado[] {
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
      else if (escolhidos.length < quantos && !usados.has(candidato.jogo) && estaCerto(candidato.guardado)) {
        usados.add(candidato.jogo);
        escolhidos.push(candidato.guardado);
      }
    }
  }
  return escolhidos;
}

const jaNaApp = new Map<number, PuzzleGuardado[]>(
  COMECO_DAS_FAIXAS.map((de) => [
    de,
    existsSync(ficheiroDaFaixa(de)) ? JSON.parse(readFileSync(ficheiroDaFaixa(de), 'utf8')) : [],
  ]),
);
const codigos = new Set([...jaNaApp.values()].flat().map(([id]) => id));
const usados = new Set<string>();
const candidatos: Candidato[] = [];
let lidos = 0;
for await (const linha of lerBase()) {
  lidos++;
  const id = linha.slice(0, linha.indexOf(','));
  if (codigos.has(id)) usados.add(/org\/(\w{8})/.exec(linha)?.[1] ?? '');
  else {
    const candidato = lerCandidato(linha);
    if (candidato) candidatos.push(candidato);
  }
}
console.log(`${lidos} puzzles lidos, ${candidatos.length} servem.`);

let todos = 0;
for (const de of COMECO_DAS_FAIXAS) {
  const { temas } = PLANO[de]!;
  const daFaixa = [...jaNaApp.get(de)!];
  const quantos = (tema: number) => daFaixa.filter((p) => p[4] === tema).length;
  const livres = Map.groupBy(candidatos.filter((c) => faixaDe(c.guardado[3]) === de), (c) => c.guardado[4]);
  // Os temas com poucos escolhem primeiro; o que lhes faltar passa para os outros.
  const porOrdem = Object.entries(temas)
    .map(([tema, pedidos]) => ({ tema: TEMAS.indexOf(tema as Tema), pedidos }))
    .sort((a, b) => (livres.get(a.tema)?.length ?? 0) - (livres.get(b.tema)?.length ?? 0));
  const total = porOrdem.reduce((soma, { pedidos }) => soma + pedidos, 0);
  let emFalta = 0;
  porOrdem.forEach(({ tema, pedidos }, i) => {
    const extra = Math.ceil(emFalta / (porOrdem.length - i));
    const querem = Math.max(0, pedidos + extra - quantos(tema));
    const novos = escolher(livres.get(tema) ?? [], querem, usados);
    daFaixa.push(...novos);
    emFalta += pedidos - quantos(tema);
  });
  daFaixa.sort((a, b) => a[3] - b[3] || (a[0] < b[0] ? -1 : 1));
  writeFileSync(ficheiroDaFaixa(de), `[\n${daFaixa.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`);
  console.log(`${de}: ${daFaixa.length} de ${total} (${TEMAS.flatMap((t, i) => (quantos(i) ? `${t} ${quantos(i)}` : [])).join(', ')})`);
  todos += daFaixa.length;
}
console.log(`${todos} puzzles em src/puzzles/faixas/.`);
