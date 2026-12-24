import { RondaDeCoordenadas, SEGUNDOS_DAS_COORDENADAS } from '../praticar/coordenadas.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Cor } from '../regras/jogo.ts';
import { el } from './dom.ts';
import { mesaSimples } from './mesa-simples.ts';
import type { Ecra } from './navegacao.ts';
import { relogio } from './relogio.ts';
import type { Sons } from './sons.ts';
import { Tabuleiro, type Marca } from './tabuleiro.ts';

const VAZIO = '8/8/8/8/8/8/8/8 w - - 0 1';

export interface PedidoDasCoordenadas {
  progresso: Progresso;
  sons: Sons;
  aoVoltar(): void;
}

/** Trinta segundos a encontrar as casas pelo nome, de um lado ou do outro do tabuleiro. */
export function ecraCoordenadas({ progresso, sons, aoVoltar }: PedidoDasCoordenadas): Ecra {
  let tabuleiro: Tabuleiro;
  let cor: Cor = 'brancas';
  let ronda = new RondaDeCoordenadas();
  let aJogar = false;

  const tempo = relogio(SEGUNDOS_DAS_COORDENADAS, acabou);
  const pontos = el('p', { className: 'efeito' });
  const mesa = mesaSimples({
    titulo: 'Coordenadas',
    className: 'de-tocar',
    topo: [tempo.elemento],
    painel: [el('div', { className: 'faixa' }, pontos)],
    aoVoltar,
  });

  function mostrarPontos(): void {
    const recorde = progresso.recorde(`coordenadas-${cor}`);
    pontos.replaceChildren(
      `Certas: ${ronda.pontos}`,
      el('small', {}, recorde > 0 ? `recorde de ${cor}: ${recorde}` : ''),
    );
  }

  const escolher = () =>
    mesa.mostrarBotoes(['De brancas', () => comecar('brancas')], ['De pretas', () => comecar('pretas')]);

  function comecar(novaCor: Cor): void {
    cor = novaCor;
    ronda = new RondaDeCoordenadas();
    tabuleiro.virar(cor);
    tabuleiro.marcar(new Map());
    tempo.repor();
    mostrarPontos();
    pedir();
    mesa.mostrarBotoes();
    aJogar = true;
    tempo.andar();
  }

  const pedir = () => mesa.dizer(el('span', { className: 'casa' }, ronda.pedida), 'normal');

  function aoTocar(casa: string): void {
    if (!aJogar) return;
    const certa = ronda.tocar(casa);
    tabuleiro.marcar(new Map<string, Marca>([[casa, certa ? 'achada' : 'errada']]));
    if (!certa) return sons.tocar('erro');
    sons.tocar('jogada');
    mostrarPontos();
    pedir();
  }

  function acabou(): void {
    aJogar = false;
    tabuleiro.marcar(new Map<string, Marca>([[ronda.pedida, 'falta']]));
    const { pontos: n, enganos } = ronda;
    const recorde = progresso.baterRecorde(`coordenadas-${cor}`, n);
    mostrarPontos();
    sons.tocar('fim');
    mesa.dizer(
      `Acabou o tempo! Acertaste ${n === 1 ? '1 casa' : `${n} casas`}.`,
      'fim',
      recorde ? 'É o teu novo recorde.' : `Enganos: ${enganos}. A laranja está a última que faltou.`,
    );
    escolher();
  }

  return {
    elemento: mesa.elemento,
    iniciar: () => {
      tabuleiro = new Tabuleiro(mesa.caixa, cor, undefined, { semCoordenadas: true, aoTocar });
      tabuleiro.mostrar({ fen: VAZIO, vez: cor, emXeque: false });
      mostrarPontos();
      mesa.dizer(
        'Digo uma casa e tu tocas nela.',
        'normal',
        `Tens ${SEGUNDOS_DAS_COORDENADAS} segundos. A letra é a coluna e o número é a fila. De brancas, a1 está em baixo, à esquerda.`,
      );
      escolher();
    },
    fechar: () => {
      tempo.fechar();
      tabuleiro?.destruir();
    },
  };
}
