import { Jogo, type Cor, type Lance } from '../regras/jogo.ts';
import { ganhoAoComer, VALOR } from '../regras/perigo.ts';
import type { Avaliada } from '../vantagem/avaliacoes.ts';
import { efeitoDe, levaMate } from '../vantagem/efeito.ts';
import { doLado, jogadasParaMate } from '../vantagem/vantagem.ts';

/** Porque é que o treinador te trava: a partida empata, levas mate, perdes uma peça ou pioras muito. */
export type Aviso = 'empate' | 'mate' | 'peca' | 'grave';

/** Em centésimos de peão, do teu lado: a partir daqui, empatar é deitar fora a vitória. */
const ESTAS_A_GANHAR = 200;
/** O que uma peça perdida tem de custar. Abaixo disto, foi uma troca ou já estava perdida. */
const CUSTA = 200;
/** Em peões: menos do que isto não é uma peça. */
const UMA_PECA = 2;
/** Um mate mais longe do que isto já não se via a tempo. */
const MATE_PERTO = 3;

/** A jogada `lance` acabou de ser feita em `jogo`. Null se não há nada a dizer. */
export function avisoPara(
  jogo: Jogo,
  lance: Lance,
  antes: Avaliada | null,
  depois: Avaliada | null,
  cor: Cor,
): Aviso | null {
  if (!antes || antes.melhor === lance.uci) return null;
  const valia = doLado(antes.pontos, cor);
  if (jogo.fim) return !jogo.fim.vencedor && valia >= ESTAS_A_GANHAR ? 'empate' : null;
  if (!depois) return null;
  const vale = doLado(depois.pontos, cor);
  if (levaMate(vale) && !levaMate(valia) && jogadasParaMate(vale)! <= MATE_PERTO) return 'mate';
  // Com a partida quase ganha, a probabilidade não mexe, mas uma peça de graça é uma peça de graça.
  if (valia - vale >= CUSTA && !daMate(vale) && perdesUmaPeca(jogo, lance, depois.melhor)) return 'peca';
  return efeitoDe(valia, vale) === 'erro-grave' ? 'grave' : null;
}

const daMate = (pontos: number): boolean => pontos > 0 && jogadasParaMate(pontos) !== null;

/** A melhor resposta dele come-te mais do que aquilo que acabaste de comer? */
function perdesUmaPeca(jogo: Jogo, lance: Lance, resposta: string | undefined): boolean {
  const dele = jogo.possiveis.find(({ uci }) => uci === resposta);
  if (!dele?.captura) return false;
  const antes = new Jogo(jogo.vista(jogo.historico.length - 1).fen);
  const comeste = antes.possiveis.find(({ uci }) => uci === lance.uci)?.captura;
  return ganhoAoComer(jogo.fen, dele.para) - (comeste ? VALOR[comeste] : 0) >= UMA_PECA;
}
