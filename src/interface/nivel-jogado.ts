import { MOSTRAR_ELO } from '../partidas/calibracao.ts';
import type { MeuNivel } from '../partidas/meu-nivel.ts';
import type { PartidaGuardada } from '../partidas/partida-guardada.ts';
import { comoCorreu, JOGADAS_PARA_ELO, PARTIDAS_NA_MEDIA, PARTIDAS_PARA_UM_NUMERO, precisaoNormalAos, type ComoCorreu, type NivelConhecido, type NivelJogado } from '../partidas/rating.ts';

export interface NivelNoResumo {
  valor: string;
  nota: string;
  /** De onde vem o número, e quanto pode falhar. */
  aviso: string;
}

const COMO_CORREU: Readonly<Record<ComoCorreu, string>> = { abaixo: 'abaixo do teu nível', dentro: 'dentro do teu nível', acima: 'acima do teu nível' };
const DE_ONDE: Readonly<Record<NivelConhecido['de'], string>> = {
  partida: 'do teu Elo nesse dia',
  adversario: 'do Elo do teu adversário',
  importadas: 'do Elo da última partida que importaste',
  escolhido: 'do nível que escolheste nas aberturas',
  bot: 'do nível do bot',
};

/** De 50 em 50: mais do que isso era fingir que se sabe. */
export const arredondar = (elo: number): number => Math.round(elo / 50) * 50;

/** O Elo do resumo. Uma partida quase não mexe nele, por isso diz-se à parte como correu esta. Null se não se mostrar. */
export function aQueNivel(partida: PartidaGuardada, meuNivel: MeuNivel, mostrar = MOSTRAR_ELO): NivelNoResumo | null {
  if (!mostrar) return null;
  const conhecido = meuNivel.conhecido(partida);
  const medida = meuNivel.medir(partida);
  const jogado = meuNivel.jogado(partida);
  const correu = medida && comoCorreu(medida, conhecido);
  if (!correu || !jogado) return { valor: '–', nota: porqueNao(partida, medida?.jogadas ?? 0), aviso: `O Elo precisa de ${JOGADAS_PARA_ELO} jogadas tuas com a partida por decidir, sem contar as das tuas linhas.` };
  const entre = `entre ${arredondar(jogado.entre[0])} e ${arredondar(jogado.entre[1])}`;
  const comNumero = jogado.completas >= PARTIDAS_PARA_UM_NUMERO;
  const esta = `Esta: ${COMO_CORREU[correu]}`;
  return {
    valor: comNumero ? `cerca de ${arredondar(jogado.valor)}` : entre,
    nota: comNumero ? `${entre[0]!.toUpperCase()}${entre.slice(1)}. ${esta}` : esta,
    aviso: oAviso(jogado, conhecido, comNumero),
  };
}

function oAviso({ partidas, completas }: NivelJogado, { de }: NivelConhecido, comNumero: boolean): string {
  const quantas = completas >= PARTIDAS_NA_MEDIA ? `nas últimas ${partidas} partidas` : partidas === 1 ? 'numa partida' : `em ${partidas} partidas`;
  const falta = comNumero ? '' : ` Só te digo um número com ${PARTIDAS_PARA_UM_NUMERO} partidas de ${JOGADAS_PARA_ELO} jogadas que contam, ou mais. Já tens ${completas}.`;
  return `O Elo é uma estimativa, na escala do Chess.com. Parte ${DE_ONDE[de]} e junta o que mostraste ${quantas}. Quantas mais houver, mais pesam.${falta}`;
}

const porqueNao = ({ comAjuda }: PartidaGuardada, jogadas: number): string =>
  comAjuda ? 'Com ajuda: não conta.' : jogadas === 0 ? 'Ficou decidida cedo.' : `Só ${jogadas === 1 ? 'contou 1 jogada' : `contaram ${jogadas} jogadas`}: é pouco.`;

/** A precisão mais normal no teu nível, para teres com que comparar. */
export function precisaoNormal({ valor }: Pick<NivelConhecido, 'valor'>): { nivel: number; precisao: number } {
  const nivel = Math.max(100, Math.round(valor / 100) * 100);
  return { nivel, precisao: precisaoNormalAos(nivel) };
}
