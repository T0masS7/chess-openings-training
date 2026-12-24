/**
 * Diz em que nível de Elo entra cada linha e escreve-o no PGN, em [Nivel]. As regras estão em
 * docs/NIVEIS.md. Precisa de scripts/dados/respostas.json (npm run medir).
 * Uso: npm run niveis             (escreve o que falta ou mudou)
 *      npm run niveis -- ver      (só mostra as contas)
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Motor } from '../src/motor/motor.ts';
import { corteEm, NUNCA_SE_CORTAM } from '../src/niveis/corte.ts';
import { JOGADAS_TUAS, NIVEIS, type Nivel } from '../src/niveis/niveis.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import type { Linha } from '../src/repertorio/tipos.ts';
import { ligacaoNode } from './ligacao-node.ts';

const PROFUNDIDADE = 16;
/** Com menos partidas do que isto, a percentagem não quer dizer nada. */
const MINIMO_DE_PARTIDAS = 25;
/** Quantos centésimos de peão a segunda melhor jogada tem de perder para a tua ser "única". */
const DIFERENCA = 100;

/** De quantas em cada 100 partidas a resposta do adversário tem de aparecer. */
const APARECE: Record<Nivel, number> = { 400: 10, 700: 5, 1000: 3, 1500: 2, 2000: 0 };
/** Quantas jogadas únicas pode ter. */
const UNICAS: Record<Nivel, number> = { 400: 0, 700: 1, 1000: 2, 1500: 4, 2000: Infinity };
/** Quantas frases pode ter a ideia de cada jogada. */
const FRASES: Record<Nivel, number> = { 400: 2, 700: 2, 1000: 2, 1500: 3, 2000: Infinity };

/** Uma linha que não se corta pode ter mais estas jogadas tuas do que as outras do mesmo nível. */
const JOGADAS_A_MAIS = 2;

/**
 * Aberturas que só valem a pena a partir de um nível, por muito comuns que sejam as primeiras jogadas:
 * ou o plano é difícil de seguir, ou quase ninguém as joga abaixo disso. Aceita também uma variante.
 */
const A_PARTIR_DE: Readonly<Record<string, Nivel>> = {
  'Four Knights Game': 700,
  'Contra 1...c5': 700,
  'Scotch Game': 1000,
  'Vienna Game': 1000,
  "Queen's Gambit": 1000,
  'Ruy Lopez': 1500,
  'Sicilian Defense': 1500,
  "King's Indian Defense": 1500,
  'Najdorf Variation (5...a6)': 2000,
  'Grünfeld Defense': 2000,
  'Catalan Opening': 2000,
};
const minimo = ({ abertura, variante }: Linha): Nivel =>
  Math.max(A_PARTIR_DE[abertura] ?? 400, A_PARTIR_DE[variante] ?? 400) as Nivel;

const soVer = process.argv[2] === 'ver';
const pasta = fileURLToPath(new URL('../aberturas/', import.meta.url));
const respostas: Record<string, Record<string, number[]>> = JSON.parse(
  readFileSync(new URL('./dados/respostas.json', import.meta.url), 'utf8'),
);
const semPassant = (chave: string): string => chave.split(' ').slice(0, 3).join(' ');

const ficheiros = readdirSync(pasta).filter((f) => f.endsWith('.pgn'));
const linhas = ficheiros.flatMap((f) =>
  lerAbertura(readFileSync(pasta + f, 'utf8'), f).map((linha) => ({ f, linha })),
);

// ---------- Jogadas únicas ----------

const guardadas = new URL('./dados/unicas.json', import.meta.url);
/** Posição → quanto perde a segunda melhor jogada, em centésimos de peão. */
const perdas: Record<string, number> = existsSync(guardadas) ? JSON.parse(readFileSync(guardadas, 'utf8')) : {};
const porVer = new Map<string, string>();
for (const { linha } of linhas) {
  const jogo = new Jogo();
  for (const j of linha.jogadas) {
    if (j.cor === linha.cor && !(j.chave in perdas)) porVer.set(j.chave, jogo.fen);
    jogo.jogarSan(j.san);
  }
}
const fila = [...porVer];
console.log(`${fila.length} posições por analisar.`);
await Promise.all(
  Array.from({ length: Math.min(availableParallelism(), 8) }, async () => {
    const motor = new Motor(ligacaoNode());
    for (let p = fila.pop(); p; p = fila.pop()) {
      const [melhor, segunda] = await motor.analisar({ fen: p[1], profundidade: PROFUNDIDADE, jogadas: 2, limpar: true });
      perdas[p[0]] = segunda ? melhor!.pontos - segunda.pontos : 0;
    }
    motor.fechar();
  }),
);
const ordenadas = Object.entries(perdas).sort(([a], [b]) => (a < b ? -1 : 1));
writeFileSync(guardadas, `{\n${ordenadas.map(([c, p]) => ` ${JSON.stringify(c)}: ${p}`).join(',\n')}\n}\n`);

/** Retomar uma peça, sair de xeque ou tirar uma peça atacada não conta: é fácil de ver. */
function eUnica(linha: Linha, i: number, jogo: Jogo): boolean {
  const [minha, dele] = [linha.jogadas[i]!, linha.jogadas[i - 1]];
  if (perdas[minha.chave]! < DIFERENCA || jogo.emXeque) return false;
  if (dele?.san.includes('x') && dele.uci.slice(2, 4) === minha.uci.slice(2, 4)) return false;
  return !jogo.atacada(minha.uci.slice(0, 2));
}

// ---------- Níveis ----------

/**
 * Em cada 100 partidas, quantas têm esta resposta, na faixa deste nível ou na mais baixa em que ela
 * mais aparece: o que se vê aos 400 já não é novidade aos 1000. Com poucas partidas, juntam-se todas.
 */
function aparece(chave: string, san: string, nivel: Nivel): number | null {
  const r = respostas[semPassant(chave)];
  const vezes = r?.[san.replace(/[+#]/, '')];
  if (!r || !vezes) return null;
  const totais = r['n']!;
  const i = NIVEIS.indexOf(nivel);
  const soma = (lista: number[]) => lista.reduce((a, b) => a + b, 0);
  const medidas = totais.slice(0, i + 1).flatMap((n, k) => (n >= MINIMO_DE_PARTIDAS ? [(100 * vezes[k]!) / n] : []));
  if (medidas.length > 0) return Math.max(...medidas);
  return soma(totais) >= MINIMO_DE_PARTIDAS ? (100 * soma(vezes)) / soma(totais) : null;
}

const frases = (texto = ''): number => texto.split(/[.!?]+(?:\s|$)/).filter((f) => f.trim() !== '').length;

function porque(linha: Linha, nivel: Nivel): string | null {
  if (nivel < minimo(linha)) return `a abertura começa nos ${minimo(linha)}`;
  const tuas = linha.jogadas.filter((j) => j.cor === linha.cor).length;
  if (NUNCA_SE_CORTAM.has(linha.variante) && tuas > JOGADAS_TUAS[nivel] + JOGADAS_A_MAIS) return 'não cabe inteira';
  const jogo = new Jogo();
  const ate = corteEm(linha, nivel);
  let unicas = 0;
  for (const [i, j] of linha.jogadas.slice(0, ate).entries()) {
    if (j.cor === linha.cor) {
      if (eUnica(linha, i, jogo)) unicas++;
      if (frases(j.dica) > FRASES[nivel]) return `a ideia de ${j.san} não cabe em ${FRASES[nivel]} frases`;
    } else {
      const quanto = aparece(j.chave, j.san, nivel);
      // Sem partidas para medir, a posição é rara: só dos 1000 para cima.
      if (quanto === null && nivel < 1000) return `${j.san} por medir`;
      if (quanto !== null && quanto < APARECE[nivel]) return `${j.san} só aparece em ${quanto.toFixed(1)}%`;
    }
    jogo.jogarSan(j.san);
  }
  return unicas > UNICAS[nivel] ? `${unicas} jogadas únicas` : null;
}

const niveis = new Map<string, Nivel>();
for (const { linha } of linhas) {
  const motivos: string[] = [];
  // Escolhida à mão: fica no nível que lá está escrito.
  const nivel = linha.semCorte ? (motivos.push('escolhida à mão'), linha.nivel!) : NIVEIS.find((n) => {
    const motivo = porque(linha, n);
    if (motivo) motivos.push(`${n}: ${motivo}`);
    return motivo === null;
  })!;
  niveis.set(linha.id, nivel);
  if (soVer) console.log(`${nivel} ${linha.abertura} | ${linha.variante} | ${linha.nome} | ${motivos.join('; ')}`);
}

if (!soVer) {
  for (const f of ficheiros) {
    const texto = readFileSync(pasta + f, 'utf8');
    const partidas = texto.split(/(?=^\[Event )/m);
    const novo = partidas
      .map((partida) => {
        if (!partida.startsWith('[Event')) return partida;
        const nivel = niveis.get(lerAbertura(partida, f)[0]!.id)!;
        const semEle = partida.replace(/^\[Nivel .*\]\n/m, '');
        return semEle.replace(/^(\[Linha .*\]\n)/m, `$1[Nivel "${nivel}"]\n`);
      })
      .join('');
    if (novo !== texto) writeFileSync(pasta + f, novo);
  }
}

const aberturas = [...new Set(linhas.map(({ linha }) => linha.abertura))];
console.log(`\n${'Abertura'.padEnd(28)}${NIVEIS.map((n) => String(n).padStart(6)).join('')}`);
for (const nome of [...aberturas, 'Todas']) {
  const dela = linhas.filter(({ linha }) => nome === 'Todas' || linha.abertura === nome);
  const quantas = NIVEIS.map((n) => dela.filter(({ linha }) => niveis.get(linha.id)! <= n).length);
  console.log(`${nome.padEnd(28)}${quantas.map((n) => String(n).padStart(6)).join('')}`);
}
