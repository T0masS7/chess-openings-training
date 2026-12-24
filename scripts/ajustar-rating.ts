/**
 * Acha os números de `src/partidas/rating.ts` nas medidas de `npm run calibrar`, e mede quanto falham.
 *   npm run ajustar-rating -- /caminho/medidas.txt
 * Em cada 5 partidas, 4 servem para achar os números e 1 fica de fora, para medir a falha.
 */
import { readFileSync } from 'node:fs';
import { JOGADAS_PARA_RATING, medir, nivelDeVarias, paraChessCom, PARTIDAS_NA_MEDIA, PESOS } from '../src/partidas/rating.ts';

const [ficheiro] = process.argv.slice(2);
if (!ficheiro) throw new Error('Falta o ficheiro das medidas.');

const jogadores = readFileSync(ficheiro, 'utf8')
  .trim()
  .split('\n')
  .flatMap((linha) => {
    const campos = linha.split(' ');
    const jogadas = (campos[9] ?? '').split(',').flatMap((par, k) => {
      const [antes, depois] = par.split('/').map(Number);
      return antes === undefined || depois === undefined ? [] : [{ i: 2 * k, antes, depois }];
    });
    const medidas = medir(jogadas);
    if (jogadas.length < JOGADAS_PARA_RATING || !medidas) return [];
    return [{ partida: Number(campos[0]), elo: Number(campos[1]), medidas }];
  });
type Jogador = (typeof jogadores)[number];
const paraAchar = jogadores.filter((j) => j.partida % 5 !== 0);
const deFora = jogadores.filter((j) => j.partida % 5 === 0);

const media = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/** Como cada medida muda com o nível (uma reta), e quanto uma partida foge disso. */
function tipica(quais: readonly Jogador[], medida: (j: Jogador) => number) {
  const [nivel, valor] = [media(quais.map((j) => j.elo)), media(quais.map(medida))];
  const sobe = media(quais.map((j) => (j.elo - nivel) * (medida(j) - valor))) / media(quais.map((j) => (j.elo - nivel) ** 2));
  const naBase = valor - sobe * nivel;
  return { sobe, naBase, foge: quais.map((j) => medida(j) - naBase - sobe * j.elo) };
}

/** O nível em que esta partida é a mais normal: o contrário da reta, a pesar mais a medida que menos foge. */
const [a, b] = [tipica(paraAchar, (j) => j.medidas.comeco), tipica(paraAchar, (j) => j.medidas.porDecidir)];
const juntos = (x: readonly number[], y: readonly number[]) => media(x.map((v, i) => v * y[i]!));
const [aa, bb, ab] = [juntos(a.foge, a.foge), juntos(b.foge, b.foge), juntos(a.foge, b.foge)];
const [pesoA, pesoB] = [bb * a.sobe - ab * b.sobe, aa * b.sobe - ab * a.sobe];
const escala = pesoA * a.sobe + pesoB * b.sobe;
const [ca, cb] = [pesoA / escala, pesoB / escala];
console.log(`PESOS = { base: ${Math.round(-ca * a.naBase - cb * b.naBase)}, comeco: ${Math.round(ca)}, porDecidir: ${Math.round(cb)} }`);
console.log(`No código: ${JSON.stringify(PESOS)}`);

// Quanto falham os números que estão no código, já na escala do Chess.com.
const doisEmTres = (falhas: number[]) => falhas.sort((x, y) => x - y)[Math.floor((falhas.length * 2) / 3)]!;
const contas = deFora.map(({ elo, medidas }) => ({ certo: paraChessCom(elo), medidas, da: nivelDeVarias([medidas]) }));
console.log(`\n${paraAchar.length} jogadores para achar os números, ${contas.length} de fora.`);
console.log(`Numa partida: 2 em cada 3 falham por menos de ${Math.round(doisEmTres(contas.map((c) => Math.abs(c.da - c.certo))))}`);

/** Juntam-se partidas de jogadores do mesmo nível, como se fossem de um só. */
const ordenadas = [...contas].sort((x, y) => x.certo - y.certo);
const medias = ordenadas.slice(0, ordenadas.length - PARTIDAS_NA_MEDIA + 1).map((_, i) => {
  const dez = ordenadas.slice(i, i + PARTIDAS_NA_MEDIA);
  return Math.abs(nivelDeVarias(dez.map((c) => c.medidas)) - media(dez.map((c) => c.certo)));
});
console.log(`Na média de ${PARTIDAS_NA_MEDIA}: 2 em cada 3 falham por menos de ${Math.round(doisEmTres(medias))}`);
for (const [de, ate] of [[0, 200], [200, 400], [400, 600], [600, 800], [800, 1200], [1200, 1700], [1700, 2600]] as const) {
  const daqui = contas.filter((c) => c.certo >= de && c.certo < ate);
  if (daqui.length > 0) console.log(`  ${de} a ${ate}: ${daqui.length} jogadores, juntas dão ${Math.round(nivelDeVarias(daqui.map((c) => c.medidas)))} em vez de ${Math.round(media(daqui.map((c) => c.certo)))}`);
}
