/**
 * Mede como erram os jogadores de cada faixa: quanto perdem por jogada, em cada fase, a ganhar ou a perder, e quando o
 * outro acabou de errar. Serve ao adversário realista. Usa as partidas já analisadas para o rating (npm run calibrar).
 *   npm run perfil -- /caminho/amostra.txt /caminho/medidas.txt
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { FAIXAS_DO_LICHESS } from './faixas.ts';
import { estadoDaPartida, QUANTIS, type Perfil } from '../src/bot/perfil.ts';
import { FASES, fasesDe } from '../src/partidas/fases.ts';
import { Jogo } from '../src/regras/jogo.ts';
import { probabilidade } from '../src/vantagem/vantagem.ts';

const [amostra, medidas] = process.argv.slice(2);
if (!amostra || !medidas) throw new Error('Falta a amostra ou o ficheiro das medidas.');
/** Com menos jogadas do que isto, uma conta não diz nada: usa-se a mais parecida. */
const MIN_JOGADAS = 60;

/**
 * O bot nem sempre tem uma jogada tão má como a sorteada, e por isso fica com menos erros graves do que as pessoas.
 * Nas faixas em que isso se notou (menos 18% e menos 19%, `npm run realista`), as perdas crescem na mesma medida.
 */
const COMPENSAR: Record<string, number> = { 400: 1.15, 700: 1.2 };

const partidas = readFileSync(amostra, 'utf8').trim().split('\n');
const fases = partidas.map((linha) => {
  const jogo = new Jogo();
  for (const san of linha.split(' ').slice(4)) if (!jogo.jogarSan(san)) break;
  return fasesDe(jogo.chaves);
});

interface Medida { antes: number; perda: number }
const porPartida = new Map<string, { elo: number; jogadas: Medida[] }[]>();
for (const linha of readFileSync(medidas, 'utf8').trim().split('\n')) {
  const c = linha.split(' ');
  const jogadas = (c[9] ?? '').split(',').filter(Boolean).map((par) => {
    const [antes, depois] = par.split('/').map((p) => probabilidade(Number(p))) as [number, number];
    return { antes, perda: Math.max(0, antes - depois) };
  });
  porPartida.set(c[0]!, [...(porPartida.get(c[0]!) ?? []), { elo: Number(c[1]), jogadas }]);
}

const quantis = (perdas: number[], vezes: number): number[] => {
  perdas.sort((a, b) => a - b);
  return Array.from({ length: QUANTIS }, (_, i) => Math.min(100, Math.round(vezes * perdas[Math.round((i / (QUANTIS - 1)) * (perdas.length - 1))]!)));
};

const perfis: Record<string, Perfil> = {};
for (const [faixa, de, ate] of FAIXAS_DO_LICHESS) {
  const contas: Record<string, number[]> = {};
  for (const [i, lados] of porPartida) {
    lados.forEach(({ elo, jogadas }, lado) => {
      if (elo < de || elo >= ate) return;
      jogadas.forEach(({ antes, perda }, k) => {
        const dele = lados[1 - lado]?.jogadas[lado === 0 ? k - 1 : k];
        const estado = estadoDaPartida(antes);
        const chave = dele && dele.perda >= 10 ? `depois-de-erro:${estado}` : `${fases[Number(i)]![2 * k + lado]}:${estado}`;
        (contas[chave] ??= []).push(perda);
      });
    });
  }
  const jogadas = Object.values(contas).reduce((soma, c) => soma + c.length, 0);
  perfis[faixa] = Object.fromEntries(Object.entries(contas).filter(([, c]) => c.length >= MIN_JOGADAS).map(([chave, c]) => [chave, quantis(c, COMPENSAR[faixa] ?? 1)]));
  console.log(faixa, `${jogadas} jogadas`, ...[...FASES, 'depois-de-erro'].map((f) => `${f}: ${contas[`${f}:igual`]?.length ?? 0}, erra ${Math.round((100 * (contas[`${f}:igual`] ?? []).filter((p) => p >= 20).length) / (contas[`${f}:igual`]?.length || 1))}%`));
}
writeFileSync(new URL('../src/bot/livro/perfis.json', import.meta.url), JSON.stringify(perfis) + '\n');
