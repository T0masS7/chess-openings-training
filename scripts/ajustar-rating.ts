/**
 * Acha os números de `src/partidas/calibracao.ts` nas medidas de `npm run calibrar`, e mede quanto falha a conta do Elo,
 * antes e depois da 7.5, em partidas que não serviram para achar os números.
 *   npm run ajustar-rating [-- medidas.txt]
 * Mede sempre com os números que estão no código: se mudarem, copiam-se para lá e corre-se outra vez.
 */
import { readFileSync } from 'node:fs';
import { CALIBRACAO, PRECISAO_NORMAL } from '../src/partidas/calibracao.ts';
import { precisao } from '../src/partidas/precisao.ts';
import { eCompleta, medir, nivelJogado, paraChessCom, soPelasJogadas, type Medida } from '../src/partidas/rating.ts';
import { probabilidade } from '../src/vantagem/vantagem.ts';

const [ficheiro = 'scripts/dados/medidas-lichess.txt'] = process.argv.slice(2);

interface Jogador {
  /** "a" serve para achar os números, "s" é uma partida solta para medir, e "b12" é a pessoa 12, com 10 partidas de seguida. */
  grupo: string;
  elo: number;
  eloDoOutro: number;
  jogadas: { antes: number; depois: number; daLinha: boolean }[];
  medida: Medida | null;
  /** Com a partida por decidir. */
  precisao: number | null;
}

const lerLinha = (linha: string, cor: 'b' | 'p'): Omit<Jogador, 'precisao'>[] => {
  const campos = linha.split(' ');
  // Numa partida de uma pessoa seguida, só interessa o lado dela: a letra diz qual é.
  const grupo = campos[10]!;
  if (/^[bp]\d/.test(grupo) && grupo[0] !== cor) return [];
  const daLinha = campos[12] ?? '';
  const jogadas = (campos[9] ?? '').split(',').filter(Boolean).map((par, i) => {
    const [antes, depois] = par.split('/').map(Number) as [number, number];
    return { antes, depois, daLinha: daLinha[i] === '1' };
  });
  return [{ grupo, elo: paraChessCom(Number(campos[1])), eloDoOutro: paraChessCom(Number(campos[11])), jogadas, medida: medir(jogadas.filter((j) => !j.daLinha)) }];
};
/** Cada partida são duas linhas: as brancas e as pretas. Juntas, dão a partida toda, que é o que a precisão precisa. */
const linhas = readFileSync(ficheiro, 'utf8').trim().split('\n');
const jogadores: Jogador[] = [];
for (let i = 0; i + 1 < linhas.length; i += 2) {
  const [brancas, pretas] = [linhas[i]!, linhas[i + 1]!].map((l) => (l.split(' ')[9] ?? '').split(',').filter(Boolean).map((par) => par.split('/').map(Number)));
  const pontos = [brancas![0]?.[0] ?? 0];
  for (let j = 0; j < brancas!.length; j++) pontos.push(brancas![j]![1]!, ...(pretas![j] ? [-pretas![j]![1]!] : []));
  const dosDois = precisao(pontos, 'brancas', { soPorDecidir: true });
  for (const [k, cor] of (['b', 'p'] as const).entries()) {
    for (const jogador of lerLinha(linhas[i + k]!, cor)) jogadores.push({ ...jogador, precisao: cor === 'b' ? dosDois.brancas : dosDois.pretas });
  }
}

const media = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / v.length;
const variancia = (v: readonly number[]): number => {
  const meio = media(v);
  return v.reduce((soma, x) => soma + (x - meio) ** 2, 0) / (v.length - 1);
};

// ---------- 1. Achar os números ----------

const pessoas = new Map<string, Jogador[]>();
for (const j of jogadores) if (/^[bp]\d/.test(j.grupo)) pessoas.set(j.grupo.slice(1), [...(pessoas.get(j.grupo.slice(1)) ?? []), j]);
/** Uma em cada três pessoas serve para saber quanto varia a mesma pessoa. As outras ficam de fora, para medir. */
const paraAchar = [...pessoas].filter(([n]) => Number(n) % 3 === 0).map(([, partidas]) => partidas);
const deFora = [...pessoas].filter(([n]) => Number(n) % 3 !== 0).map(([, partidas]) => partidas);
const soltas = jogadores.filter((j) => j.grupo === 's');
const doGrupoA = jogadores.filter((j) => j.grupo === 'a' && j.medida && eCompleta(j.medida));

const [nivelMedio, perdaMedia] = [media(doGrupoA.map((j) => j.elo)), media(doGrupoA.map((j) => j.medida!.perda))];
const porNivel = media(doGrupoA.map((j) => (j.elo - nivelMedio) * (j.medida!.perda - perdaMedia))) / variancia(doGrupoA.map((j) => j.elo));
const base = perdaMedia - porNivel * nivelMedio;

const perdasDe = ({ jogadas }: Jogador): number[] =>
  jogadas.filter((j) => !j.daLinha && probabilidade(j.antes) > 10 && probabilidade(j.antes) < 90).map((j) => Math.log1p(Math.max(0, probabilidade(j.antes) - probabilidade(j.depois))));
const entreJogadas = media(doGrupoA.map((j) => variancia(perdasDe(j))));
const total = media(doGrupoA.map((j) => (j.medida!.perda - base - porNivel * j.elo) ** 2 - entreJogadas / j.medida!.jogadas));
const daMesmaPessoa = paraAchar.map((partidas) => partidas.flatMap((j) => (j.medida && eCompleta(j.medida) ? [j.medida] : []))).filter((m) => m.length >= 3);
const entrePartidas = Math.max(0, media(daMesmaPessoa.map((ms) => variancia(ms.map((m) => m.perda)) - entreJogadas * media(ms.map((m) => 1 / m.jogadas)))));
const achados = { base, porNivel, entrePessoas: Math.max(0, total - entrePartidas), entrePartidas, entreJogadas };
console.log(`${doGrupoA.length} jogadores para achar os números, mais ${daMesmaPessoa.length} pessoas para saber quanto varia a mesma.`);
console.log('Achados: ', Object.entries(achados).map(([nome, v]) => `${nome}: ${v.toPrecision(3)}`).join(', '));
console.log('No código:', Object.entries(CALIBRACAO).map(([nome, v]) => `${nome}: ${v}`).join(', '));

/** A precisão do meio, a cada nível: uma reta, para não andar aos saltos com poucas partidas. */
const comPrecisao = doGrupoA.filter((j) => j.precisao !== null);
const [pn, pp] = [media(comPrecisao.map((j) => j.elo)), media(comPrecisao.map((j) => j.precisao!))];
const sobe = media(comPrecisao.map((j) => (j.elo - pn) * (j.precisao! - pp))) / variancia(comPrecisao.map((j) => j.elo));
const FAIXAS = [[100, 400], [400, 700], [700, 1000], [1000, 1500], [1500, 2000], [2000, 2700]] as const;
console.log(`\nPrecisão: na reta, ${[400, 700, 1000, 1500, 2000].map((n) => `${n}: ${(pp + sobe * (n - pn)).toFixed(1)}`).join(', ')}. No código: ${JSON.stringify(PRECISAO_NORMAL)}`);
for (const [de, ate] of FAIXAS) {
  const daqui = comPrecisao.filter((j) => j.elo >= de && j.elo < ate);
  if (daqui.length > 0) console.log(`  ${de} a ${ate}: ${daqui.length} jogadores, precisão ${media(daqui.map((j) => j.precisao!)).toFixed(1)}, perda ${media(daqui.map((j) => j.medida!.perda)).toFixed(3)} (a reta diz ${(base + porNivel * media(daqui.map((j) => j.elo))).toFixed(3)})`);
}

// ---------- 2. A conta de antes da 7.5 ----------

/** Contava sempre as primeiras 12 jogadas, mesmo já decididas, e também as das linhas. */
const ANTES = { base: 4610, comeco: -914, porDecidir: -920, minimo: 15 };
function medirComoAntes({ jogadas }: Jogador): { comeco: number; porDecidir: number } | null {
  const perdas = jogadas.map(({ antes, depois }) => ({ chance: probabilidade(antes), perdeu: Math.max(0, probabilidade(antes) - probabilidade(depois)) }));
  const porDecidir = perdas.filter(({ chance }) => chance > 10 && chance < 90);
  if (jogadas.length < ANTES.minimo || porDecidir.length < 4) return null;
  return { comeco: Math.log(1 + media(perdas.slice(0, 12).map((p) => p.perdeu))), porDecidir: Math.log(3 + media(porDecidir.map((p) => p.perdeu))) };
}
function comoAntes(partidas: readonly Jogador[]): number | null {
  const medidas = partidas.map(medirComoAntes).filter((m) => m !== null);
  if (medidas.length === 0) return null;
  const noLichess = ANTES.base + ANTES.comeco * media(medidas.map((m) => m.comeco)) + ANTES.porDecidir * media(medidas.map((m) => m.porDecidir));
  return Math.max(100, paraChessCom(Math.max(500, Math.min(2500, noLichess))));
}

// ---------- 3. Medir nas partidas que ficaram de fora ----------

interface Resposta {
  da: number;
  entre?: readonly [number, number];
}
/** Quanto se confia no Elo de alguém: o mesmo que na app, em `meu-nivel.ts`. */
const INCERTEZA = 200;
const CONTAS: Readonly<Record<string, (partidas: readonly Jogador[]) => Resposta | null>> = {
  Antes: (partidas) => {
    const da = comoAntes(partidas);
    return da === null ? null : { da };
  },
  'Só as jogadas': (partidas) => {
    const medidas = partidas.flatMap((j) => j.medida ?? []);
    if (!medidas.some(eCompleta)) return null;
    // Sem mais nada, a mesma escala que a conta antiga: de 100 a cerca de 2400.
    const { valor, falha } = soPelasJogadas(medidas);
    const naEscala = (n: number) => Math.max(100, Math.min(paraChessCom(2500), n));
    return { da: naEscala(valor), entre: [naEscala(valor - falha), naEscala(valor + falha)] };
  },
  'Com o Elo do outro': (partidas) => comConhecido(partidas, (j) => j.eloDoOutro),
  'Com o meu Elo': (partidas) => comConhecido(partidas, (j) => j.elo + 0.2 * (j.eloDoOutro - j.elo)),
};
function comConhecido(partidas: readonly Jogador[], deOnde: (j: Jogador) => number): Resposta | null {
  const nivel = nivelJogado(partidas.map((j) => j.medida), { valor: deOnde(partidas[0]!), incerteza: INCERTEZA });
  return nivel && nivel.completas > 0 ? { da: nivel.valor, entre: nivel.entre } : null;
}

const percentil = (v: readonly number[], parte: number): number => [...v].sort((a, b) => a - b)[Math.floor(v.length * parte)] ?? NaN;
const emCem = (v: readonly boolean[]): string => `${Math.round((100 * v.filter(Boolean).length) / v.length)}%`;

/** As mesmas partidas em todas as contas: só entram as que dão número nas quatro. */
function tabela(titulo: string, casos: readonly (readonly Jogador[])[]): void {
  const nomes = Object.keys(CONTAS);
  const comTodas = casos.map((partidas) => ({ certo: partidas[0]!.elo, dao: nomes.map((nome) => CONTAS[nome]!(partidas)) })).filter(({ dao }) => dao.every((r) => r !== null));
  console.log(`\n${titulo}: ${comTodas.length} casos (de ${casos.length})`);
  const linha = (nome: string, conta: (respostas: { da: number; entre?: readonly [number, number]; certo: number }[]) => string) =>
    console.log(`  ${nome.padEnd(34)}${nomes.map((_, k) => conta(comTodas.map(({ certo, dao }) => ({ ...dao[k]!, certo }))).padStart(20)).join('')}`);
  console.log(`  ${''.padEnd(34)}${nomes.map((nome) => nome.padStart(20)).join('')}`);
  linha('2 em 3 falham por menos de', (r) => String(Math.round(percentil(r.map(({ da, certo }) => Math.abs(da - certo)), 2 / 3))));
  linha('Em média, a mais (+) ou a menos', (r) => String(Math.round(media(r.map(({ da, certo }) => da - certo)))));
  linha('Mais de 400 a mais', (r) => emCem(r.map(({ da, certo }) => da - certo > 400)));
  linha('O Elo certo está no intervalo', (r) => (r[0]?.entre ? emCem(r.map(({ entre, certo }) => certo >= entre![0] - 25 && certo <= entre![1] + 25)) : '–'));
}

/** As partidas soltas e as das pessoas, cada uma sozinha. */
const sozinhas = [...soltas, ...deFora.flat()].map((j) => [j]);
const entre400e1000 = (casos: Jogador[][]): Jogador[][] => casos.filter(([j]) => j!.elo >= 400 && j!.elo <= 1000);
for (const [nome, escolher] of [['Todos', (c: Jogador[][]) => c], ['Entre 400 e 1000', entre400e1000]] as const) {
  tabela(`${nome}, uma partida`, escolher(sozinhas));
  for (const quantas of [5, 10]) tabela(`${nome}, ${quantas} partidas da mesma pessoa`, escolher(deFora.filter((p) => p.length >= quantas).map((p) => p.slice(0, quantas))));
}
const semElo = sozinhas.filter(([j]) => !(j!.medida && eCompleta(j!.medida)));
console.log(`\nSem Elo, por terem menos de 12 jogadas que contam: ${emCem(sozinhas.map((c) => semElo.includes(c)))} das partidas.`);
