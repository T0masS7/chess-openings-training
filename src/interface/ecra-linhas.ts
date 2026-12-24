import { BotRepertorio } from '../bot/bot-repertorio.ts';
import type { Jogo } from '../regras/jogo.ts';
import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { porAprender } from '../progresso/resumo.ts';
import type { Escolha } from '../treino/escolha.ts';
import { teoriaDaLinha } from '../treino/teoria.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { ecraAprender } from './ecra-aprender.ts';
import { ecraPartida } from './ecra-partida.ts';
import { ecraTreino, type PedidoDeTreino } from './ecra-treino.ts';
import type { Ecra } from './navegacao.ts';
import { palco } from './palco.ts';

export interface PedidoDasLinhas
  extends Pick<PedidoDeTreino, 'repertorios' | 'progresso' | 'preferencias' | 'sons' | 'aoVoltar'> {
  escolha: Escolha;
  contraOBot: MinhasPartidas;
}

/** Treinar à vontade: uma linha atrás da outra, e as novas primeiro aprendem-se. */
export function ecraLinhas({ escolha: { linhas }, ...comum }: PedidoDasLinhas): Ecra {
  const { repertorios, progresso } = comum;
  const bot = new BotRepertorio(linhas, Math.random, (l) => progresso.frequencia(l.id));
  const { elemento, trocar, fechar } = palco();
  /** Se só há uma linha para treinar, a próxima é outra vez a mesma. */
  const soUma = linhas().length === 1;

  const abrirOutra = () => void trocar(() => criar(bot.proximaLinha()));
  const depoisDe = (nomeSeSoUma: string) => ({ nome: soUma ? nomeSeSoUma : 'Próxima linha', abrir: abrirOutra });
  const seguinte = depoisDe('Repetir a linha');
  const saltar = { nome: soUma ? 'Recomeçar' : 'Outra linha', abrir: abrirOutra };

  function criar(linha: Linha): Ecra {
    const aoContinuar = (jogo: Jogo, avaliacoes: Avaliacoes) => {
      const teoria = teoriaDaLinha(repertorios, linha);
      void trocar(() => ecraPartida({ ...comum, jogo, teoria, avaliacoes, seguinte }));
    };
    if (!porAprender(linha, progresso)) {
      return ecraTreino({ ...comum, linha, seguinte, saltar, aoContinuar });
    }
    return ecraAprender({
      ...comum,
      linha,
      seguinte: depoisDe('Treinar a linha'),
      ...(!soUma && { saltar }),
      aoContinuar,
    });
  }

  return { elemento, iniciar: abrirOutra, fechar };
}
