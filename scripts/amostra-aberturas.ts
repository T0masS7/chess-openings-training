/**
 * Junta o começo de muitas partidas do Lichess, com a faixa de nível de cada uma. Serve para medir as respostas mais
 * comuns (medir.ts), as armadilhas (quedas.ts) e o livro do adversário realista.
 *   npm run amostra-aberturas -- /caminho/aberturas.txt [milhões de partidas] [mês]
 * O ficheiro fica fora do repositório. Cada linha é uma partida: "400 e4 e5 Nf3 Nc6". Sem nomes.
 */
import { createWriteStream } from 'node:fs';
import { FAIXAS_DO_LICHESS } from './faixas.ts';
import { duracao, lerMes } from './lichess.ts';

const [destino, milhoes = '3', mes = '2026-11'] = process.argv.slice(2);
if (!destino) throw new Error('Falta dizer onde guardar a amostra.');

const [MAX_DIFERENCA, MIN_SEGUNDOS, MEIAS_JOGADAS] = [200, 180, 24];

const saida = createWriteStream(destino);
const quantas = Number(milhoes) * 1e6;
const contas: Record<string, number> = {};
let lidas = 0;
await lerMes(mes, 6, ({ elos: [a, b], ritmo, texto }) => {
  lidas++;
  if (Math.abs(a - b) <= MAX_DIFERENCA && duracao(ritmo) >= MIN_SEGUNDOS) {
    const meio = (a + b) / 2;
    const faixa = FAIXAS_DO_LICHESS.find(([, de, ate]) => meio >= de && meio < ate)?.[0];
    if (faixa) {
      // Só o começo do texto: com relógio e avaliações, 24 meias-jogadas cabem em 2000 letras.
      const jogadas = texto.slice(0, 2000).replace(/\{[^}]*(\}|$)/g, '').replace(/\d+\.+|[!?]+/g, '').trim().split(/\s+/);
      const limpas = jogadas.filter((j) => !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(j)).slice(0, MEIAS_JOGADAS);
      if (limpas.length > 1) {
        saida.write(`${faixa} ${limpas.join(' ')}\n`);
        contas[faixa] = (contas[faixa] ?? 0) + 1;
      }
    }
  }
  if (lidas % 500_000 === 0) console.log(`${lidas / 1e6} milhões lidas`, contas);
  return lidas >= quantas;
});
await new Promise((pronto) => saida.end(pronto));
console.log(`${lidas} lidas`, contas);
process.exit(0);
