import type { Progresso } from '../progresso/progresso.ts';
import { estadoDaLinha } from '../progresso/resumo.ts';
import { Jogo } from '../regras/jogo.ts';
import { jogadaComNumero } from '../regras/notacao.ts';
import { ultimoNome } from '../repertorio/nomes.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import type { JogadaDaLinha, Linha } from '../repertorio/tipos.ts';
import { origemDaLinha } from '../treino/escolha.ts';
import { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { explicacaoDaPosicao } from '../vantagem/gambito.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import { barraDeVantagem } from './barra-vantagem.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { aQueda, detalhesDaLinha, eAgora, emTroca } from './detalhes-da-linha.ts';
import { el } from './dom.ts';
import { etiquetaDoEstado } from './ecra-variante.ts';
import { ligarTeclado, listaDeJogadas } from './lista-jogadas.ts';
import { medirPassos } from './movimento.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { passoEData } from './passos.ts';
import { Tabuleiro } from './tabuleiro.ts';

export interface PedidoDaLinha {
  /** A linha toda, mesmo a parte que é de níveis acima. */
  linha: Linha;
  /** A mesma linha, como a treinas no teu nível. */
  noTeuNivel: Linha;
  /** É de um nível acima do teu e não entra no treino de hoje? */
  emPausa: boolean;
  /** O da abertura toda: a explicação de uma jogada pode estar escrita noutra linha. */
  repertorio: Repertorio;
  progresso: Progresso;
  comBarra: boolean;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/** Ver uma linha jogada a jogada. Não conta para o progresso. */
export function ecraLinha({ linha, noTeuNivel, emPausa, repertorio, progresso, comBarra, aoAbrir, aoVoltar }: PedidoDaLinha): Ecra {
  const jogo = new Jogo();
  for (const { san } of linha.jogadas) jogo.jogarSan(san);
  const { historico, posicoes } = jogo;
  const avaliadas = vantagens(jogo, new Avaliacoes());
  // Uma abertura importada não vem avaliada: sem valores, a barra não faz falta.
  const vantagem = barraDeVantagem(linha.cor, comBarra && avaliadas.some(Boolean));

  const caixa = el('div', { className: 'tabuleiro' });
  const titulo = el('h1', {});
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  /** O que só faz sentido com a linha toda no tabuleiro. */
  const doFim = [emTroca(linha), aQueda(linha), eAgora(linha)].filter((caixa) => caixa !== null);
  const jogadas = listaDeJogadas(irPara, 'Última jogada');
  /** "1 de 3 · Volta amanhã." */
  const ondeVais = passoEData(noTeuNivel, progresso, undefined, emPausa);
  let tabuleiro: Tabuleiro;
  let largarTeclado: () => void;

  const dicaDe = ({ chave, uci, dica }: JogadaDaLinha) =>
    dica ?? repertorio.jogadasEm(chave).find((j) => j.uci === uci)?.dica;

  const passouDepressa = medirPassos();
  function irPara(n: number): void {
    tabuleiro.mostrar(jogo.vista(n));
    jogadas.mostrar(historico, n, false);
    vantagem.mostrar(avaliadas[n], { explicar: explicacaoDaPosicao(repertorio, jogo.chaves[n]!, linha.cor), depressa: passouDepressa() });
    titulo.textContent = linha.oficial
      ? (ultimoNome(posicoes.slice(0, n))?.nome ?? 'Posição inicial')
      : linha.abertura;

    for (const caixa of doFim) caixa.hidden = n < linha.jogadas.length;

    const jogada = linha.jogadas[n - 1];
    const tua = jogada?.cor === linha.cor;
    mensagem.className = `mensagem ${tua ? 'certo' : ''}`;
    mensagem.replaceChildren(
      el(
        'span',
        {},
        jogada ? `${jogadaComNumero(n, jogada.san)}: ${tua ? 'jogas tu' : 'joga o adversário'}` : 'Posição inicial',
      ),
      el('small', {}, jogada ? (dicaDe(jogada) ?? '') : 'Usa as setas para veres a linha jogada a jogada.'),
    );
  }

  return {
    elemento: el(
      'main',
      { className: 'treino ver' },
      el('header', {}, botaoVoltar(aoVoltar), titulo, etiquetaDoEstado(estadoDaLinha(noTeuNivel, progresso))),
      el('div', { className: 'mesa' }, caixa, vantagem.elemento),
      el(
        'div',
        { className: 'painel' },
        jogadas.navegacao,
        el('div', { className: 'faixa' }, vantagem.valor),
        jogadas.lista,
        mensagem,
        ...doFim,
        detalhesDaLinha(linha),
        ondeVais && el('p', { className: 'nota' }, ondeVais),
        ateOnde(linha, noTeuNivel),
        el('p', { className: 'nota so-pc' }, 'Setas ← → do teclado: ver jogadas.'),
      ),
      el(
        'div',
        { className: 'barra' },
        el(
          'div',
          { className: 'botoes' },
          el(
            'button',
            {
              type: 'button',
              className: 'principal',
              onclick: () => aoAbrir({ tipo: 'treino', origem: origemDaLinha(linha) }),
            },
            'Treinar esta linha',
          ),
        ),
      ),
    ),
    iniciar() {
      tabuleiro = new Tabuleiro(caixa, linha.cor);
      largarTeclado = ligarTeclado(jogadas);
      irPara(0);
    },
    fechar() {
      largarTeclado();
      tabuleiro.destruir();
    },
  };
}

/** O nível da linha e, se for cortada no teu, até que jogada a treinas. */
function ateOnde({ nivel, jogadas }: Linha, { jogadas: tuas }: Linha): HTMLElement | false {
  const ultima = tuas.at(-1);
  if (!nivel || !ultima) return false;
  const corte = tuas.length < jogadas.length ? ` Para já, treinas até ${jogadaComNumero(tuas.length, ultima.san)}.` : '';
  return el('p', { className: 'nota' }, `Entra no nível ${nivel}.${corte}`);
}
