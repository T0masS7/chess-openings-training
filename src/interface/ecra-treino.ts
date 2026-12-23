import { BotRepertorio } from '../bot/bot-repertorio.ts';
import type { Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { Treino } from '../treino/treino.ts';
import { el, ligacaoSegura } from './dom.ts';
import type { Escolha } from './ecra-inicial.ts';
import { Tabuleiro } from './tabuleiro.ts';

const ESPERA_DO_BOT_MS = 450;

type Tom = 'normal' | 'certo' | 'desvio' | 'fim';

export function ecraTreino(
  { titulo, linhas }: Escolha,
  repertorios: ReadonlyMap<string, Repertorio>,
  aoSair: () => void,
): { elemento: HTMLElement; iniciar: () => void } {
  const bot = new BotRepertorio(linhas);
  let treino = sortearTreino();
  let tabuleiro: Tabuleiro;
  let espera: number | undefined;

  const caixa = el('div', { className: 'tabuleiro' });
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  const pista = el('div', { className: 'pista', hidden: true });
  const jogadas = el('ol', { className: 'jogadas' });

  const botaoPista = el('button', { type: 'button', onclick: mostrarPista }, 'Pista');
  const botaoRepetir = el(
    'button',
    { type: 'button', className: 'principal', onclick: repetir },
    'Repetir jogada',
  );
  const botaoProxima = el(
    'button',
    { type: 'button', className: 'principal', onclick: novaLinha },
    'Próxima linha',
  );
  const botaoRecomecar = el('button', { type: 'button', onclick: novaLinha }, 'Outra linha');

  const elemento = el(
    'main',
    { className: 'treino' },
    el(
      'header',
      {},
      el('button', { type: 'button', className: 'voltar', onclick: sair }, '‹ Início'),
      el('h1', {}, titulo),
    ),
    caixa,
    el(
      'div',
      { className: 'painel' },
      mensagem,
      pista,
      el('div', { className: 'botoes' }, botaoRepetir, botaoProxima, botaoPista, botaoRecomecar),
      jogadas,
    ),
  );

  function sortearTreino(): Treino {
    const linha = bot.proximaLinha();
    return new Treino(linha, repertorios.get(linha.abertura)!, bot);
  }

  function dizer(texto: string, tom: Tom = 'normal', ...extra: (Node | string)[]): void {
    mensagem.className = `mensagem ${tom}`;
    mensagem.replaceChildren(texto, ...extra);
  }

  function limparPista(): void {
    pista.hidden = true;
    pista.replaceChildren();
    botaoPista.textContent = 'Pista';
    tabuleiro.mostrarSeta(null);
  }

  function atualizar(): void {
    const { estado, jogo } = treino;
    tabuleiro.mostrar(jogo, estado === 'vez-do-utilizador');
    botaoPista.hidden = estado === 'desvio' || estado === 'fim-da-linha';
    botaoPista.disabled = estado !== 'vez-do-utilizador';
    botaoRepetir.hidden = estado !== 'desvio';
    botaoProxima.hidden = estado !== 'fim-da-linha';
    botaoRecomecar.hidden = estado === 'fim-da-linha';
    mostrarJogadas(jogo.historico, estado === 'desvio');
  }

  function mostrarJogadas(historico: Lance[], ultimaErrada: boolean): void {
    const pares: HTMLElement[] = [];
    for (let i = 0; i < historico.length; i += 2) {
      const lances = historico.slice(i, i + 2).map((l, n) =>
        el(
          'span',
          { className: ultimaErrada && i + n === historico.length - 1 ? 'errada' : '' },
          notacaoPortuguesa(l.san),
        ),
      );
      pares.push(el('li', {}, ...lances));
    }
    jogadas.replaceChildren(...pares);
  }

  /** Decide o que acontece a seguir a cada jogada. */
  function avancar(textoDaVez: string, tom: Tom = 'normal'): void {
    atualizar();
    switch (treino.estado) {
      case 'vez-do-bot':
        dizer(textoDaVez, tom);
        espera = window.setTimeout(() => {
          const lance = treino.jogarBot();
          avancar(lance ? `O bot jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.` : 'É a tua vez.');
        }, ESPERA_DO_BOT_MS);
        break;
      case 'vez-do-utilizador':
        dizer(textoDaVez, tom);
        break;
      case 'desvio':
        dizer('Saíste da linha. Volta atrás e tenta outra vez.', 'desvio');
        break;
      case 'fim-da-linha':
        mostrarFim();
        break;
    }
  }

  function mostrarFim(): void {
    const { variante, nome, fonte, fonteUrl } = treino.linha;
    const url = ligacaoSegura(fonteUrl);
    dizer(
      'Linha completa!',
      'fim',
      el('strong', {}, `${variante}: ${nome}`),
      fonte
        ? el(
            'small',
            {},
            'Fonte: ',
            url ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, fonte) : fonte,
          )
        : '',
    );
  }

  function aoMover(de: string, para: string): void {
    limparPista();
    const lance = treino.jogar(de, para);
    if (lance) avancar('Certo!', 'certo');
    else atualizar();
  }

  function mostrarPista(): void {
    const dada = treino.pedirPista();
    if (!dada) return;
    pista.hidden = false;
    pista.replaceChildren(el('p', {}, dada.ideia));
    if (dada.jogada) {
      pista.append(el('p', {}, 'Jogada: ', el('strong', {}, notacaoPortuguesa(dada.jogada.san))));
      tabuleiro.mostrarSeta(dada.jogada.uci);
      botaoPista.disabled = true;
    } else {
      botaoPista.textContent = 'Mostrar a jogada';
    }
  }

  function repetir(): void {
    treino.repetir();
    avancar('Tenta outra vez.');
  }

  function novaLinha(): void {
    window.clearTimeout(espera);
    treino = sortearTreino();
    comecar();
  }

  function comecar(): void {
    limparPista();
    tabuleiro.virar(treino.linha.cor);
    avancar(treino.linha.cor === 'brancas' ? 'Jogas de brancas. Começas tu.' : 'Jogas de pretas.');
  }

  function sair(): void {
    window.clearTimeout(espera);
    tabuleiro.destruir();
    aoSair();
  }

  return {
    elemento,
    // O tabuleiro precisa de já estar na página para saber o seu tamanho.
    iniciar: () => {
      tabuleiro = new Tabuleiro(caixa, treino.linha.cor, aoMover);
      comecar();
    },
  };
}
