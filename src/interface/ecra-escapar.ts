import type { Linha } from '../repertorio/tipos.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import { abrirPerigo, type PerigoDaAbertura } from '../praticar/perigos-da-abertura.ts';
import { quantosCaem } from '../treino/queda.ts';
import { ecraPosicoes, type Desafio } from './ecra-posicoes.ts';
import type { Ecra } from './navegacao.ts';
import type { Sons } from './sons.ts';

interface Pedido {
  sons: Sons;
  aoVoltar(): void;
  /** Recebe o que dizer na página a que se volta. */
  aoAcabar(aviso?: string): void;
}

/** Uma armadilha vista do outro lado: estás na posição de quem costuma cair, e tens de a evitar. */
export function ecraEscapar({ linha, ...pedido }: Pedido & { linha: Linha }): Ecra {
  const { n } = linha.queda!;
  const queda = linha.jogadas[n]!;
  const desafio: Desafio = {
    fen: `${queda.chave} 0 1`,
    jogada: queda.uci,
    classe: 'erro-grave',
    pergunta: `Agora estás do outro lado: jogas de ${queda.cor}.`,
    nota: 'Há aqui uma armadilha à tua espera. Encontra uma jogada boa.',
    nuncaAceita: true,
    seCaires: `Caíste na armadilha! Foi ${notacaoPortuguesa(queda.san)}.`,
    castigo: linha.jogadas.slice(n + 1).map((j) => j.uci),
    noFim: quantosCaem(linha.queda!),
  };
  return ecraPosicoes({
    ...pedido,
    titulo: 'Escapar',
    desafios: [desafio],
    aceita: () => false,
    aoAcabar: (certos) => pedido.aoAcabar(certos ? 'Escapaste da armadilha à primeira!' : undefined),
  });
}

/** As jogadas naturais que perdem uma abertura tua: primeiro vês o que acontece, depois encontras a certa. */
export function ecraPerigos({ perigos, ...pedido }: Pedido & { perigos: readonly PerigoDaAbertura[] }): Ecra {
  const abertos = perigos.map(abrirPerigo);
  const certas = new Set(abertos.flatMap(({ jogo, certas: boas }) => boas.map((uci) => `${jogo.chave} ${uci}`)));
  const desafios = abertos.map(({ perigo, jogo, errada, castigo, certas: [melhor] }): Desafio => ({
    fen: jogo.fen,
    jogada: errada.uci,
    classe: 'erro-grave',
    aviso: { texto: `Cuidado: aqui, ${errada.san} perde.`, nota: perigo.perde },
    pergunta: 'O que jogas em vez disso?',
    nota: `Jogas de ${jogo.vez}. Vale qualquer jogada boa.`,
    nuncaAceita: true,
    seCaires: `Essa é a que perde. ${perigo.perde}`,
    castigo,
    melhor: [melhor!],
    trocada: jogo.historico.at(-1)?.captura ?? null,
  }));
  const total = desafios.length;
  return ecraPosicoes({
    ...pedido,
    titulo: 'Perigos para ti',
    desafios,
    aceita: (chave, uci) => certas.has(`${chave} ${uci}`),
    aoAcabar: (certos) => pedido.aoAcabar(`Viste ${total === 1 ? '1 perigo' : `${total} perigos`} e acertaste ${certos} à primeira.`),
  });
}
