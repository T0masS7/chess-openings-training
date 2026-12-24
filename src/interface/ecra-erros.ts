import type { ErroGuardado } from '../progresso/erros.ts';
import { aprendido } from '../progresso/erros.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { Jogo } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { ecraPosicoes, type Desafio } from './ecra-posicoes.ts';
import type { Ecra } from './navegacao.ts';
import type { Passo } from './passo.ts';
import type { Sons } from './sons.ts';

export interface PedidoDosErros {
  /** As posições a rever, pela ordem em que aparecem. */
  erros: readonly ErroGuardado[];
  repertorios: ReadonlyMap<string, Repertorio>;
  progresso: Progresso;
  sons: Sons;
  /** Só quando faz parte do treino de hoje. */
  passo?: Passo | undefined;
  aoVoltar(): void;
  /** Já não há mais posições. Recebe o resultado, para mostrar no início. */
  aoAcabar(resultado: string): void;
}

/** A jogada como se escreve. Um erro estragado fica com o que lá estava: a seguir, sai da lista. */
function escrever({ fen, jogada }: ErroGuardado): { san: string; cor: string } {
  try {
    const jogo = new Jogo(fen);
    return { san: notacaoPortuguesa(jogo.possiveis.find((l) => l.uci === jogada)?.san ?? jogada), cor: jogo.vez };
  } catch {
    return { san: jogada, cor: '' };
  }
}

function desafioDe(erro: ErroGuardado): Desafio & { erro: ErroGuardado } {
  const { san, cor } = escrever(erro);
  return {
    erro,
    fen: erro.fen,
    jogada: erro.jogada,
    classe: erro.oportunidade ? 'oportunidade' : 'erro',
    comSinal: true,
    pergunta: `Numa partida jogaste ${san}. Encontra melhor.`,
    nota: `${erro.oportunidade ? 'Ele tinha errado aqui: aproveita. ' : ''}Jogas de ${cor}. Vale qualquer jogada boa.`,
    seCaires: `Foi ${san} que jogaste na partida.`,
  };
}

/** "Encontra melhor": volta às posições das partidas em que erraste. */
export function ecraErros({ erros, repertorios, progresso, sons, passo, aoVoltar, aoAcabar }: PedidoDosErros): Ecra {
  const total = erros.length;
  return ecraPosicoes({
    titulo: 'Encontra melhor',
    desafios: erros.map(desafioDe),
    aceita: (chave, uci) => [...repertorios.values()].some((r) => r.julgar(chave, uci) === 'na-linha'),
    sons,
    passo,
    aoVoltar,
    aoEstragado: ({ erro }) => progresso.esquecerErro(erro),
    aoResponder({ erro }, aPrimeira) {
      const depois = progresso.responderAoErro(erro, aPrimeira);
      return depois && aprendido(depois)
        ? 'Acertaste duas vezes seguidas: este erro está aprendido.'
        : 'Volta a aparecer daqui a 3 dias. Se acertares outra vez, fica aprendido.';
    },
    aoAcabar(certos) {
      const { aprendidos, total: guardados } = progresso.errosGuardados;
      aoAcabar(`Reviste ${total === 1 ? '1 erro' : `${total} erros`} e acertaste ${certos} à primeira. Já aprendeste ${aprendidos} de ${guardados}.`);
    },
  });
}
