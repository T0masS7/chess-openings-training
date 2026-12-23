/**
 * Confirma com o Stockfish que as linhas de aberturas/*.pgn não têm erros graves.
 * Uso: npm run validar [-- profundidade [ficheiro]]   (por exemplo: -- 18 london)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Motor } from '../src/motor/motor.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { notacaoPortuguesa } from '../src/regras/notacao.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { Repertorio } from '../src/repertorio/repertorio.ts';
import { ligacaoNode } from './ligacao-node.ts';

const PROFUNDIDADE = Number(process.argv[2] ?? 18);
const FICHEIRO = process.argv[3] ?? '';
/** Em centésimos de peão, para as jogadas que a app te ensina. */
const LIMITE_AVISO = 50;
const LIMITE_ERRO = 100;
/** Num gambito dás material de propósito (ver [EmTroca] no PGN), mas nem aí vale tudo. */
const LIMITE_GAMBITO = 150;

const raiz = fileURLToPath(new URL('..', import.meta.url));

const pasta = `${raiz}aberturas/`;
const aberturas = readdirSync(pasta)
  .filter((f) => f.endsWith('.pgn') && f.startsWith(FICHEIRO))
  .map((f) => new Repertorio(lerAbertura(readFileSync(pasta + f, 'utf8'), f)));
const linhas = aberturas.flatMap((a) => a.linhas);

const posicoes = new Set<string>();
for (const linha of linhas) {
  const jogo = new Jogo();
  posicoes.add(jogo.fen);
  for (const j of linha.jogadas) {
    jogo.jogarSan(j.san);
    posicoes.add(jogo.fen);
  }
}

const avaliacoes = new Map<string, number>();
const fila = [...posicoes];
await Promise.all(
  Array.from({ length: Math.min(availableParallelism(), 8) }, async () => {
    const motor = new Motor(ligacaoNode());
    for (let fen = fila.pop(); fen; fen = fila.pop()) {
      const [melhor] = await motor.analisar({ fen, profundidade: PROFUNDIDADE, limpar: true });
      avaliacoes.set(fen, melhor!.pontos);
    }
    motor.fechar();
  }),
);

const peoes = (cp: number) => `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(2)}`;
let erros = 0;
console.log(`Stockfish 19 Lite, profundidade ${PROFUNDIDADE}, ${posicoes.size} posições\n`);

for (const linha of linhas) {
  const jogo = new Jogo();
  const texto: string[] = [];
  const notas: string[] = [];
  const repertorio = aberturas.find((a) => a.linhas.includes(linha))!;
  linha.jogadas.forEach((j, i) => {
    const antes = avaliacoes.get(jogo.fen)!;
    jogo.jogarSan(j.san);
    const depois = -avaliacoes.get(jogo.fen)!;
    const perda = Math.max(0, antes - depois);
    const san = notacaoPortuguesa(j.san);
    const numero = `${Math.floor(i / 2) + 1}${j.cor === 'brancas' ? '.' : '...'}`;
    texto.push(j.cor === 'brancas' ? `${numero}${san}` : san);
    const tua = j.cor === linha.cor;
    if (perda < LIMITE_AVISO) return;
    const gambito = repertorio.eGambito(jogo.chave);
    const errada = tua && perda >= (gambito ? LIMITE_GAMBITO : LIMITE_ERRO);
    if (errada) erros++;
    const etiqueta = !tua ? 'info (adversário)' : errada ? 'ERRO' : gambito ? 'gambito' : 'aviso';
    notas.push(`  ${etiqueta}: ${numero}${san} perde ${(perda / 100).toFixed(2)}`);
  });
  const final = avaliacoes.get(jogo.fen)! * (jogo.vez === linha.cor ? 1 : -1);
  console.log(`${linha.abertura} | ${linha.variante} | ${linha.nome}`);
  console.log(`  ${texto.join(' ')}`);
  console.log(`  avaliação final para ti: ${peoes(final)}`);
  if (notas.length > 0) console.log(notas.join('\n'));
  console.log(`  ${linha.confianca ?? 'EM FALTA'} | fonte: ${linha.fonte ?? 'EM FALTA'}\n`);
}

console.log(erros === 0 ? 'Sem erros graves.' : `${erros} jogada(s) com erro grave.`);
process.exitCode = erros === 0 ? 0 : 1;
