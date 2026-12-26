/**
 * Junta partidas do Lichess de todos os níveis, para calibrar o rating de uma partida (calibrar.ts).
 *   npm run amostra -- /caminho/amostra.txt
 * O ficheiro fica fora do repositório. Cada linha é uma partida: o grupo, os dois Elos, o ritmo, o resultado e as
 * jogadas, sem nomes. Há três grupos:
 *   a   para achar os números da conta (um mês);
 *   s   soltas, para medir a falha numa partida (outro mês, sem jogadores do primeiro);
 *   b7  as 10 partidas seguidas da pessoa número 7 desse outro mês, que jogou de brancas (b) ou de pretas (p).
 * Lê sempre dos mesmos sítios e pela mesma ordem: se se perder o ficheiro, sai outro igual, e as medidas já feitas servem.
 */
import { writeFileSync } from 'node:fs';
import { duracao, partidasDoLichess, tamanhoDoMes, type PartidaDoLichess } from './lichess.ts';

const [destino, mesParaAchar = '2026-10', mesParaMedir = '2026-11'] = process.argv.slice(2);
if (!destino) throw new Error('Falta dizer onde guardar a amostra.');

/** Faixas de 100 pontos do Lichess. De 800 a 1400 são cerca de 400 a 1000 no Chess.com: é onde interessa medir melhor. */
const [DE, ATE, LARGURA] = [500, 2500, 100];
const noMeio = (faixa: number) => faixa >= 800 && faixa < 1400;
const PONTOS = 4;
/** Partidas de cada faixa, em cada um dos pontos do mês. */
const paraAchar = (faixa: number) => (noMeio(faixa) ? 20 : faixa < 800 ? 10 : 6);
const soltas = (faixa: number) => (noMeio(faixa) ? 6 : faixa < 800 ? 3 : 2);
/** Pessoas de cada faixa, em cada ponto. Acima de 2200 não se encontram com partidas que cheguem. */
const pessoas = (faixa: number) => (noMeio(faixa) ? 3 : faixa >= 2200 ? 0 : 1);
const SEGUIDAS = 10;
/** Quantas partidas se leem em cada ponto à procura de quem jogou muitas. */
const A_LER = 900_000;
/** Só partidas rápidas, de 8 a 25 minutos: são as que mais se jogam a pensar. */
const RAPIDAS = [480, 1500] as const;
/** Uma partida solta com menos do que isto quase nunca dá para medir. As de uma pessoa entram na mesma: também acontecem. */
const [MIN_SOLTA, MIN_SEGUIDA] = [30, 10];
/** Quem muda mais do que isto numa partida é novo no Lichess, e o Elo dele ainda não diz o nível. */
const MAX_MUDANCA = 20;

const serve = ({ ritmo, elos, mudou }: PartidaDoLichess): boolean => {
  const tempo = duracao(ritmo);
  return tempo >= RAPIDAS[0] && tempo < RAPIDAS[1] && elos.every((e) => e > 0) && mudou.every((m) => Math.abs(m) <= MAX_MUDANCA);
};
const faixaDe = (elo: number): number => Math.floor(elo / LARGURA) * LARGURA;
const naLinha = (grupo: string, { elos, ritmo, resultado }: PartidaDoLichess, jogadas: string[]): string =>
  [grupo, ...elos, ritmo, resultado, ...jogadas].join(' ');
/** Uma partida de alguém que pode vir a ter 10. Em `Buffer`, senão cada texto prendia na memória o bloco inteiro de onde veio. */
interface Guardada {
  cor: 'b' | 'p';
  elo: number;
  jogadas: number;
  texto: Buffer;
}

const faixas = Array.from({ length: (ATE - DE) / LARGURA }, (_, i) => DE + i * LARGURA);
/** Quem já entrou nas partidas para achar os números. */
const conhecidos = new Set<string>();

/** Lê os pontos de um mês ao mesmo tempo. Cada um tem a sua conta, para o resultado não depender de qual chega primeiro. */
async function emCadaPonto<T>(mes: string, ler: (partidas: AsyncGenerator<PartidaDoLichess>) => Promise<T>): Promise<T[]> {
  const tamanho = await tamanhoDoMes(mes);
  return Promise.all(Array.from({ length: PONTOS }, (_, i) => ler(partidasDoLichess(mes, Math.floor((tamanho * (i + 0.5)) / PONTOS)))));
}

/** Vai enchendo as faixas pelo Elo médio dos dois. */
function porFaixas(quantas: (faixa: number) => number, grupo: string) {
  const cheias = new Map(faixas.map((f) => [f, [] as { linha: string; quem: readonly [string, string] }[]]));
  return {
    juntar(partida: PartidaDoLichess): void {
      const faixa = faixaDe((partida.elos[0] + partida.elos[1]) / 2);
      const daqui = cheias.get(faixa);
      if (!daqui || daqui.length >= quantas(faixa) || partida.quem().some((q) => conhecidos.has(q))) return;
      const jogadas = partida.jogadas();
      if (jogadas.length >= MIN_SOLTA) daqui.push({ linha: naLinha(grupo, partida, jogadas), quem: partida.quem() });
    },
    acabou: () => faixas.every((f) => cheias.get(f)!.length >= quantas(f)),
    todas: () => [...cheias.values()].flat(),
  };
}

const achar = await emCadaPonto(mesParaAchar, async (partidas) => {
  const juntas = porFaixas(paraAchar, 'a');
  let lidas = 0;
  for await (const partida of partidas) {
    if (serve(partida)) juntas.juntar(partida);
    if (juntas.acabou() || ++lidas >= A_LER) break;
  }
  return juntas.todas();
});
for (const { quem } of achar.flat()) quem.forEach((q) => conhecidos.add(q));
console.log(`${achar.flat().length} partidas para achar os números.`);

const medir = await emCadaPonto(mesParaMedir, async (partidas) => {
  const juntas = porFaixas(soltas, 's');
  const de = new Map<string, Guardada[]>();
  let lidas = 0;
  for await (const partida of partidas) {
    if (serve(partida)) {
      juntas.juntar(partida);
      const jogadas = partida.jogadas();
      const texto = Buffer.from(naLinha('', partida, jogadas), 'latin1');
      partida.quem().forEach((q, lado) => {
        if (conhecidos.has(q)) return;
        const dela = de.get(q) ?? de.set(q, []).get(q)!;
        if (dela.length < SEGUIDAS) dela.push({ cor: lado === 0 ? 'b' : 'p', elo: partida.elos[lado]!, jogadas: jogadas.length, texto });
      });
    }
    if (++lidas >= A_LER) break;
  }
  return { soltas: juntas.todas(), de };
});
console.log(`${medir.flatMap((m) => m.soltas).length} partidas soltas para medir.`);

/** As partidas de cada pessoa que tem que cheguem, se nenhuma for curta demais. */
const escolhidas: string[][] = [];
const jaEscolhidas = new Set<string>();
for (const { de } of medir) {
  const contas = new Map<number, number>();
  for (const [quem, dela] of de) {
    if (dela.length < SEGUIDAS || jaEscolhidas.has(quem)) continue;
    const faixa = faixaDe(dela.reduce((s, { elo }) => s + elo, 0) / dela.length);
    if ((contas.get(faixa) ?? 0) >= pessoas(faixa)) continue;
    if (dela.some(({ jogadas }) => jogadas < MIN_SEGUIDA)) continue;
    contas.set(faixa, (contas.get(faixa) ?? 0) + 1);
    jaEscolhidas.add(quem);
    const numero = escolhidas.length;
    escolhidas.push(dela.map(({ cor, texto }) => `${cor}${numero}${texto.toString('latin1')}`));
  }
}
console.log(`${escolhidas.length} pessoas com ${SEGUIDAS} partidas seguidas.`);

/** Baralha sempre da mesma maneira: assim, um bocado do ficheiro também tem todos os níveis. */
function baralhar<T>(coisas: readonly T[]): T[] {
  let semente = 75;
  const ao = () => (semente = (semente * 48271) % 2147483647) / 2147483647;
  return coisas.map((c) => ({ c, ordem: ao() })).sort((x, y) => x.ordem - y.ordem).map(({ c }) => c);
}
// Primeiro um bocado de tudo. As partidas da mesma pessoa ficam juntas: uma pessoa a meio não serve para medir médias.
const blocos = baralhar([...[...achar.flat(), ...medir.flatMap((m) => m.soltas)].map(({ linha }) => [linha]), ...escolhidas]);
writeFileSync(destino, blocos.flat().join('\n') + '\n');
console.log(`${blocos.flat().length} partidas em ${destino}`);
process.exit(0);
