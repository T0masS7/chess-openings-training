/**
 * Cria src/vantagem/avaliacoes.json: quanto vale cada posição das nossas linhas, para a barra de
 * vantagem não precisar do motor durante o treino. Corre isto quando juntares linhas novas.
 * Uso: npm run avaliar            (só faz as contas das posições novas)
 *      npm run avaliar -- tudo    (volta a fazer todas)
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Motor } from '../src/motor/motor.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import { doLado } from '../src/vantagem/vantagem.ts';
import { ligacaoNode } from './ligacao-node.ts';

const PROFUNDIDADE = 20;

const raiz = fileURLToPath(new URL('..', import.meta.url));
const pasta = `${raiz}aberturas/`;
const destino = `${raiz}src/vantagem/avaliacoes.json`;

const antigas: Record<string, number> =
  process.argv[2] !== 'tudo' && existsSync(destino) ? JSON.parse(readFileSync(destino, 'utf8')) : {};

/** Cada posição com um FEN completo, para o motor a poder ler. */
const posicoes = new Map<string, Jogo>();
for (const ficheiro of readdirSync(pasta).filter((f) => f.endsWith('.pgn'))) {
  for (const { jogadas } of lerAbertura(readFileSync(pasta + ficheiro, 'utf8'), ficheiro)) {
    const jogo = new Jogo();
    posicoes.set(jogo.chave, new Jogo(jogo.fen));
    for (const { san } of jogadas) {
      jogo.jogarSan(san);
      posicoes.set(jogo.chave, new Jogo(jogo.fen));
    }
  }
}

const pontos = new Map<string, number>();
for (const chave of posicoes.keys()) if (chave in antigas) pontos.set(chave, antigas[chave]!);
const fila = [...posicoes].filter(([chave]) => !pontos.has(chave));
console.log(`${posicoes.size} posições, ${fila.length} por avaliar.`);

await Promise.all(
  Array.from({ length: availableParallelism() }, async () => {
    const motor = new Motor(ligacaoNode());
    for (let proxima = fila.pop(); proxima; proxima = fila.pop()) {
      const [chave, { fen, vez }] = proxima;
      const [melhor] = await motor.analisar({ fen, profundidade: PROFUNDIDADE, limpar: true });
      pontos.set(chave, doLado(melhor!.pontos, vez));
    }
    motor.fechar();
  }),
);

const linhas = [...pontos].sort(([a], [b]) => (a < b ? -1 : 1)).map(([c, p]) => ` ${JSON.stringify(c)}: ${p}`);
writeFileSync(destino, `{\n${linhas.join(',\n')}\n}\n`);
console.log('Feito.');
