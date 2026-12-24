/**
 * Conta quantos adversários caem em cada armadilha e escreve-o na etiqueta [Queda] de aberturas/*.pgn.
 * Mostra também o que jogam os que não caem, para se escrever [SeNaoCair].
 * Uso: npm run quedas -- amostra.txt [ver]     ("ver": só mostra, não escreve)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { notacaoPortuguesa } from '../src/regras/notacao.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { contarRespostas, semPassant, semSinais, soma, totais } from './respostas.ts';

const [amostra, modo] = process.argv.slice(2);
if (!amostra) throw new Error('Falta o ficheiro da amostra.');

/** Usam-se só os do nível 400 se houver partidas que cheguem. Senão, juntam-se os níveis seguintes. */
const CHEGAM = 100;
/** Com menos do que isto, o que a fonte da linha contou vale mais do que a nossa amostra. */
const POUCAS = 25;
/** Quem não cai: a partir de quantos em cada 100 é que a resposta é comum. */
const COMUM = 10;

const pasta = fileURLToPath(new URL('../aberturas/', import.meta.url));
const ficheiros = readdirSync(pasta).filter((f) => f.endsWith('.pgn'));
const armadilhas = ficheiros.flatMap((ficheiro) =>
  lerAbertura(readFileSync(pasta + ficheiro, 'utf8'), ficheiro)
    .filter((l) => l.queda)
    .map((linha) => ({ ficheiro, linha, chave: semPassant(linha.jogadas[linha.queda!.n]!.chave) })),
);
const funda = Math.max(...armadilhas.map((a) => a.linha.queda!.n + 1));
const { partidas, contas } = await contarRespostas(amostra, new Set(armadilhas.map((a) => a.chave)), funda);
console.log(`${partidas} partidas.\n`);

const textos = new Map(ficheiros.map((f) => [f, readFileSync(pasta + f, 'utf8')]));
for (const { ficheiro, linha, chave } of armadilhas) {
  const respostas = contas.get(chave)!;
  const total = totais(respostas);
  const faixas = [1, 2, total.length].find((k) => soma(total.slice(0, k)) >= CHEGAM) ?? total.length;
  const conta = (v: readonly number[]) => soma(v.slice(0, faixas));
  const n = conta(total);
  const { n: jogada } = linha.queda!;
  const { san } = linha.jogadas[jogada]!;
  const numero = `${Math.floor(jogada / 2) + 1}${jogada % 2 ? '...' : '.'}`;
  const em100 = (v: readonly number[] | undefined) => (n && v ? Math.round((100 * conta(v)) / n) : 0);
  const queda = `${em100(respostas.get(semSinais(san)))}% ${numero}${notacaoPortuguesa(san)} em ${n}`;
  console.log(`${linha.abertura}: ${linha.nome}\n  ${queda} (${['', 'nível 400', 'níveis 400 e 700'][faixas] ?? 'todos os níveis'})`);
  for (const [outra, v] of [...respostas].sort((a, b) => conta(b[1]) - conta(a[1]))) {
    if (outra !== semSinais(san) && em100(v) >= COMUM / 2) console.log(`    ${em100(v)}% ${numero}${outra}${em100(v) >= COMUM ? '  (comum)' : ''}`);
  }
  const bloco = new RegExp(`(\\[Linha "${linha.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\][\\s\\S]*?\\[Queda ")[^"]*`);
  if (n < POUCAS && linha.queda!.naFonte) {
    console.log('    poucas partidas: fica o número da fonte');
    continue;
  }
  textos.set(ficheiro, textos.get(ficheiro)!.replace(bloco, (_, antes: string) => antes + queda));
}
if (modo !== 'ver') for (const [f, texto] of textos) writeFileSync(pasta + f, texto);
