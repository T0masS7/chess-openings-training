import type { Cor } from '../regras/jogo.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { doLado, escreverVantagem, explicarVantagem, type Explicacao } from './vantagem.ts';

/** Quantos peões tens a mais. Negativo se tens a menos. Undefined se também há peças a mais ou a menos. */
export function peoesAMais(chave: string, cor: Cor): number | undefined {
  const [tabuleiro = ''] = chave.split(' ');
  const quantas = (letra: string) => tabuleiro.split(letra).length - 1;
  const diferenca = (peca: string) => quantas(peca.toUpperCase()) - quantas(peca);
  if (['n', 'b', 'r', 'q'].some((peca) => diferenca(peca) !== 0)) return undefined;
  return doLado(diferenca('p'), cor);
}

const DADOS: readonly string[] = ['', 'um peão', 'dois peões', 'três peões'];

/** Num gambito, a barra negativa não quer dizer que erraste: diz o que deste de propósito. */
export function explicarGambito(pontos: number, chave: string, cor: Cor): string {
  const normal = explicarVantagem(pontos);
  if (!escreverVantagem(pontos).startsWith('−')) return normal;
  const dados = DADOS[-(peoesAMais(chave, cor) ?? 0)];
  if (dados) return `deste ${dados} de propósito`;
  return /pior/.test(normal) ? 'é o risco do gambito' : normal;
}

export const explicacaoDaPosicao = (repertorio: Repertorio, chave: string, cor: Cor): Explicacao =>
  repertorio.eGambito(chave) ? (pontos) => explicarGambito(pontos, chave, cor) : explicarVantagem;
