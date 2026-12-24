/**
 * Junta partidas do Lichess de todos os níveis, para calibrar o rating de uma partida (calibrar.ts).
 *   npm run amostra -- /caminho/amostra.txt
 * O ficheiro fica fora do repositório. Cada linha tem os dois Elos, o ritmo e as jogadas, sem nomes.
 */
import { writeFileSync } from 'node:fs';
import { duracao, lerMes } from './lichess.ts';

const [destino, mes = '2026-11'] = process.argv.slice(2);
if (!destino) throw new Error('Falta dizer onde guardar a amostra.');

/** Faixas de 100 pontos do Lichess, e quantas partidas de cada. */
const [DE, ATE, LARGURA, DE_CADA] = [500, 2500, 100, 50];
/** Só partidas rápidas, de 8 a 25 minutos: são as que mais se jogam a pensar. */
const RAPIDAS = [480, 1500] as const;
const MAX_DIFERENCA = 100;
const MIN_LANCES = 30;

const faixas = new Map<number, string[]>();
for (let elo = DE; elo < ATE; elo += LARGURA) faixas.set(elo, []);

await lerMes(mes, 4, (partida) => {
  const [brancas, pretas] = partida.elos;
  const tempo = duracao(partida.ritmo);
  const faixa = faixas.get(Math.floor((brancas + pretas) / 2 / LARGURA) * LARGURA);
  if (faixa && faixa.length < DE_CADA && Math.abs(brancas - pretas) <= MAX_DIFERENCA && tempo >= RAPIDAS[0] && tempo < RAPIDAS[1]) {
    const jogadas = partida.jogadas();
    if (jogadas.length >= MIN_LANCES) faixa.push(`${brancas} ${pretas} ${partida.ritmo} ${partida.resultado} ${jogadas.join(' ')}`);
  }
  return [...faixas.values()].every((f) => f.length >= DE_CADA);
});
// Uma de cada faixa de cada vez: assim, um bocado do ficheiro também tem todos os níveis.
const linhas = Array.from({ length: DE_CADA }, (_, i) => [...faixas.values()].flatMap((f) => f[i] ?? [])).flat();
writeFileSync(destino, linhas.join('\n') + '\n');
console.log(`${linhas.length} partidas em ${destino}`);
process.exit(0);
