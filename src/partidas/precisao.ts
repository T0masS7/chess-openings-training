import type { Cor } from '../regras/jogo.ts';
import { estaPorDecidir, probabilidade } from '../vantagem/vantagem.ts';

/**
 * A precisão de uma partida, com as contas que o Lichess publica (https://lichess.org/page/accuracy e, para a
 * partida inteira, o código do servidor dele). Aqui está só a fórmula: o código é da app. A do Chess.com é
 * outra, por isso os números não se comparam.
 */

/** De 0 a 100, a partir da probabilidade de vitória antes e depois da jogada, do lado de quem a fez. */
export function precisaoDaJogada(antes: number, depois: number): number {
  if (depois >= antes) return 100;
  const bruta = 103.1668100711649 * Math.exp(-0.04354415386753951 * (antes - depois)) - 3.166924740191411;
  // Mais 1, porque as contas do motor nunca são exatas.
  return Math.max(0, Math.min(100, bruta + 1));
}

const media = (valores: readonly number[]): number => valores.reduce((a, b) => a + b, 0) / valores.length;
const entre = (minimo: number, valor: number, maximo: number): number => Math.max(minimo, Math.min(maximo, valor));

function desvio(valores: readonly number[]): number {
  const meio = media(valores);
  return Math.sqrt(media(valores.map((v) => (v - meio) ** 2)));
}

/**
 * Quanto pesa cada jogada: as dos momentos em que o jogo mexeu muito contam mais. O jogo vê-se por uma janela
 * de 2 a 8 posições, que vai andando.
 */
function pesos(probabilidades: readonly number[]): number[] {
  const jogadas = probabilidades.length - 1;
  const tamanho = Math.min(entre(2, Math.floor(jogadas / 10), 8), probabilidades.length);
  return Array.from({ length: jogadas }, (_, i) => {
    // As primeiras jogadas usam todas a primeira janela.
    const comeco = Math.max(0, i - (tamanho - 2));
    return entre(0.5, desvio(probabilidades.slice(comeco, comeco + tamanho)), 12);
  });
}

/** Uma jogada muito má pesa mais do que numa média normal: é a média harmónica. */
const mediaHarmonica = (valores: readonly number[]): number =>
  valores.length / valores.reduce((soma, v) => soma + 1 / Math.max(1, v), 0);

export type PrecisaoDosDois = Readonly<Record<Cor, number | null>>;

/**
 * A precisão de cada lado numa sequência de posições seguidas. `pontos` são os de cada posição, do lado das
 * brancas, e `primeiro` é quem joga na primeira. Null se esse lado não jogou.
 *
 * Com `soPorDecidir`, a fórmula é a mesma, mas só entram as jogadas com a partida por decidir: com ela decidida, quase
 * não se perde probabilidade, e a precisão subia sozinha.
 */
export function precisao(pontos: readonly number[], primeiro: Cor, { soPorDecidir = false } = {}): PrecisaoDosDois {
  const probabilidades = pontos.map(probabilidade);
  const quanto = pesos(probabilidades);
  const doLado = (cor: Cor): number | null => {
    const jogadas = quanto.flatMap((peso, i) => {
      if ((i % 2 === 0) !== (cor === primeiro) || (soPorDecidir && !estaPorDecidir(pontos[i]!))) return [];
      const [antes, depois] = [probabilidades[i]!, probabilidades[i + 1]!];
      return [{ peso, valor: cor === 'brancas' ? precisaoDaJogada(antes, depois) : precisaoDaJogada(100 - antes, 100 - depois) }];
    });
    if (jogadas.length === 0) return null;
    const pesada = jogadas.reduce((s, j) => s + j.peso * j.valor, 0) / jogadas.reduce((s, j) => s + j.peso, 0);
    return (pesada + mediaHarmonica(jogadas.map((j) => j.valor))) / 2;
  };
  return { brancas: doLado('brancas'), pretas: doLado('pretas') };
}
