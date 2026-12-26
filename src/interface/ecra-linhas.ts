import { BotRepertorio } from '../bot/bot-repertorio.ts';
import type { Nivel } from '../niveis/niveis.ts';
import type { Jogo } from '../regras/jogo.ts';
import type { MeuNivel } from '../partidas/meu-nivel.ts';
import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { porAprender } from '../progresso/resumo.ts';
import type { Escolha } from '../treino/escolha.ts';
import { teoriaDaLinha } from '../treino/teoria.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { ecraAprender } from './ecra-aprender.ts';
import { ecraPartida } from './ecra-partida.ts';
import { ecraTreino, type PedidoDeTreino } from './ecra-treino.ts';
import { ecraSeguras } from './ecra-seguras.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { palco } from './palco.ts';

export interface PedidoDasLinhas
  extends Pick<PedidoDeTreino, 'repertorios' | 'progresso' | 'preferencias' | 'sons' | 'aoVoltar'> {
  escolha: Escolha;
  contraOBot: MinhasPartidas;
  meuNivel: MeuNivel;
  aoAbrir(pagina: Pagina): void;
  /** O teu nível, para o adversário das jogadas seguras. */
  nivel: Nivel;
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
    const aoSeguras = ({ fen }: Jogo) => {
      const comeco = () => ({ fen, cor: linha.cor, nome: linha.abertura });
      void trocar(() => ecraSeguras({ ...comum, comeco, outra: seguinte }));
    };
    if (!porAprender(linha, progresso)) {
      return ecraTreino({ ...comum, linha, seguinte, saltar, aoContinuar, aoSeguras });
    }
    return ecraAprender({
      ...comum,
      linha,
      seguinte: depoisDe('Treinar a linha'),
      ...(!soUma && { saltar }),
      aoContinuar,
      aoSeguras,
    });
  }

  return { elemento, iniciar: abrirOutra, fechar };
}
