/**
 * Confirma com o Stockfish que as linhas de aberturas/*.pgn não têm erros graves.
 * Uso: npm run validar [-- profundidade [ficheiro]]   (por exemplo: -- 18 london)
 */
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Jogo } from '../src/regras/jogo.ts';
import { notacaoPortuguesa } from '../src/regras/notacao.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';

const PROFUNDIDADE = Number(process.argv[2] ?? 18);
const FICHEIRO = process.argv[3] ?? '';
/** Em centésimos de peão, para as jogadas que a app te ensina. */
const LIMITE_AVISO = 50;
const LIMITE_ERRO = 100;

const raiz = fileURLToPath(new URL('..', import.meta.url));
const MOTOR = `${raiz}public/motor/stockfish-19-lite-single.js`;

/** Avaliação do ponto de vista de quem joga; os mates contam como ±10000. */
function criarMotor() {
  const processo = spawn(process.execPath, [MOTOR], { stdio: ['pipe', 'pipe', 'inherit'] });
  let resto = '';
  let pontos = 0;
  let terminar: ((v: number) => void) | undefined;
  let falhar: ((e: Error) => void) | undefined;
  processo.on('error', (e) => falhar?.(e));
  processo.on('exit', (codigo) => falhar?.(new Error(`O motor fechou (código ${codigo}).`)));
  processo.stdout.setEncoding('utf8').on('data', (texto: string) => {
    const linhas = (resto + texto).split('\n');
    resto = linhas.pop()!;
    for (const linha of linhas) {
      const m = /score (cp|mate) (-?\d+)/.exec(linha);
      if (m) pontos = m[1] === 'cp' ? Number(m[2]) : Number(m[2]) > 0 ? 10000 : -10000;
      if (linha.startsWith('bestmove')) terminar?.(pontos);
    }
  });
  return {
    avaliar: (fen: string) =>
      new Promise<number>((resolve, reject) => {
        terminar = resolve;
        falhar = reject;
        processo.stdin.write(`ucinewgame\nposition fen ${fen}\ngo depth ${PROFUNDIDADE}\n`);
      }),
    fechar: () => processo.kill(),
  };
}

const pasta = `${raiz}aberturas/`;
const linhas = readdirSync(pasta)
  .filter((f) => f.endsWith('.pgn') && f.startsWith(FICHEIRO))
  .flatMap((f) => lerAbertura(readFileSync(pasta + f, 'utf8'), f));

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
    const motor = criarMotor();
    for (let fen = fila.pop(); fen; fen = fila.pop()) avaliacoes.set(fen, await motor.avaliar(fen));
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
    if (tua && perda >= LIMITE_ERRO) erros++;
    const etiqueta = !tua ? 'info (adversário)' : perda >= LIMITE_ERRO ? 'ERRO' : 'aviso';
    notas.push(`  ${etiqueta}: ${numero}${san} perde ${(perda / 100).toFixed(2)}`);
  });
  const final = avaliacoes.get(jogo.fen)! * (jogo.vez === linha.cor ? 1 : -1);
  console.log(`${linha.abertura} | ${linha.variante} | ${linha.nome}`);
  console.log(`  ${texto.join(' ')}`);
  console.log(`  avaliação final para ti: ${peoes(final)}`);
  if (notas.length > 0) console.log(notas.join('\n'));
  console.log(`  fonte: ${linha.fonte ?? 'EM FALTA'}\n`);
}

console.log(erros === 0 ? 'Sem erros graves.' : `${erros} jogada(s) com erro grave.`);
process.exitCode = erros === 0 ? 0 : 1;
