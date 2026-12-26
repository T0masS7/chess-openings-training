import { motivoDoCastigo, motivoDoErro } from '../partidas/para-guardar.ts';
import type { MeuNivel } from '../partidas/meu-nivel.ts';
import type { PartidaGuardada } from '../partidas/partida-guardada.ts';
import { resumoDaPartida, type JogadaDoResumo } from '../partidas/resumo.ts';
import type { Revisao } from '../partidas/revisao.ts';
import { dizerOTempo, tempoNosErros } from '../partidas/tempo.ts';
import type { Cor, Jogo } from '../regras/jogo.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { A_MELHORAR } from '../vantagem/classe.ts';
import { doLado } from '../vantagem/vantagem.ts';
import { vantagens } from '../vantagem/vantagens.ts';
import { el } from './dom.ts';
import { graficoDaVantagem } from './grafico-vantagem.ts';
import type { SinaisDaLista } from './lista-jogadas.ts';
import { aQueNivel, precisaoNormal } from './nivel-jogado.ts';
import { conteudoDoResumo, type PedidoDoResumo } from './resumo-partida.ts';

export interface LigacoesDoFim {
  /** O resumo vai abrir: é altura de o encher, porque o que já resolveste muda o que se pode dizer. */
  aoAbrir(): void;
  /** Leva o tabuleiro até uma jogada e explica-a. */
  aoIr(n: number): void;
  /** O resumo abriu, fechou ou mudou de grupo: é preciso acertar os botões. */
  aoMudar(): void;
}

export interface PedidoDoFim extends Pick<PedidoDoResumo, 'recado' | 'abertura' | 'acoes'> {
  partida: PartidaGuardada;
  jogo: Jogo;
  avaliacoes: Avaliacoes;
  doRepertorio(chave: string, uci: string): boolean;
  revisao: Revisao;
  meuNivel: MeuNivel;
}

/** As jogadas que levam um ícone na lista. As boas não: com todas marcadas, não se via nenhuma. */
export const iconesDaLista = (jogadas: readonly Pick<JogadaDoResumo, 'n' | 'classe'>[]): SinaisDaLista =>
  new Map(jogadas.filter(({ classe }) => A_MELHORAR.includes(classe)).map(({ n, classe }) => [n, classe]));

/** O que diz o botão grande do resumo. Null se não houver nenhum erro para rever. */
export function nomeDeRever({ erros, porResolver, resolvidos }: Pick<Revisao, 'erros' | 'porResolver' | 'resolvidos'>): string | null {
  const quantos = erros.length;
  if (quantos === 0) return null;
  if (porResolver === 0) return 'Rever outra vez';
  if (resolvidos > 0) return `Continuar a rever (${resolvidos} de ${quantos})`;
  return quantos === 1 ? 'Rever o meu erro' : `Rever os meus erros (${quantos})`;
}

/**
 * O fim de uma partida, igual na revisão e contra o bot: um ecrã de resumo, que se abre e fecha por cima do tabuleiro, e
 * as jogadas a que se vai a partir dele.
 */
export function fimDaPartida({ aoAbrir, aoIr, aoMudar }: LigacoesDoFim) {
  const vista = el('section', { className: 'vista-do-resumo' });
  vista.setAttribute('aria-label', 'Resumo da partida');
  vista.tabIndex = -1;
  const botaoResumo = el('button', { type: 'button', className: 'para-o-resumo', hidden: true, onclick: abrir }, 'Resumo');
  /** A andar por um grupo de jogadas, uma a uma. No fim, volta ao resumo. */
  const botaoDoGrupo = el('button', { type: 'button', className: 'principal', hidden: true, onclick: seguir }, '');
  let jogadas: readonly JogadaDoResumo[] = [];
  let icones: SinaisDaLista = new Map();
  let aberto = false;
  let grupo: { jogadas: readonly number[]; i: number } | null = null;

  function abrir(): void {
    grupo = null;
    aoAbrir();
    mudar(true);
  }

  function mudar(abre: boolean): void {
    const mudou = abre !== aberto;
    aberto = abre;
    botaoResumo.hidden = abre || vista.childElementCount === 0;
    aoMudar();
    // O botão em que tocaste desapareceu: quem usa o teclado ou um leitor de ecrã continua no sítio certo.
    if (mudou) (abre ? vista : botaoResumo).focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function irAoGrupo(quais: readonly number[], i = 0): void {
    grupo = { jogadas: quais, i };
    if (aberto) mudar(false);
    aoIr(quais[i]!);
  }

  function seguir(): void {
    if (grupo && grupo.i + 1 < grupo.jogadas.length) irAoGrupo(grupo.jogadas, grupo.i + 1);
    else abrir();
  }

  function acertarOGrupo(): void {
    const faltam = grupo && grupo.i + 1 < grupo.jogadas.length;
    botaoDoGrupo.textContent = faltam ? `Seguinte (${grupo!.i + 2} de ${grupo!.jogadas.length})` : 'Voltar ao resumo';
  }

  /** O gráfico pequeno, com o que já se sabe. */
  function grafico(jogo: Jogo, cor: Cor, avaliacoes: Avaliacoes): HTMLElement {
    const pontos = vantagens(jogo, avaliacoes).map((v) => v && doLado(v.pontos, cor));
    const tuas = jogadas.filter(({ quem }) => quem === 'tu');
    return graficoDaVantagem(pontos, tuas, (n) => irAoGrupo([n]), { pequeno: true }).elemento;
  }

  return {
    vista,
    botaoResumo,
    botaoDoGrupo,
    get aberto() {
      return aberto;
    },
    /** Estás a ver, uma a uma, as jogadas de um tipo? */
    get noGrupo() {
      return grupo !== null;
    },
    abrir,
    fechar: () => mudar(false),

    /** Preenche o resumo. Não o abre. */
    mostrar({ partida, jogo, avaliacoes, doRepertorio, revisao, meuNivel, ...resto }: PedidoDoFim): void {
      const { cor, desde, analise } = partida;
      const resumo = resumoDaPartida({ jogo, cor, avaliacoes, doRepertorio, desde });
      jogadas = resumo.jogadas;
      icones = iconesDaLista(jogadas);
      const { aPior } = resumo;
      // Num erro por resolver diz-se o que ele permitiu, mas não o que era melhor.
      const motivo = aPior && (revisao.respostaEscondida(aPior.n) ? motivoDoCastigo : motivoDoErro)(jogo, aPior, analise);
      const quantas = revisao.oportunidadesPorGuardar;
      const tempo = tempoNosErros(partida, revisao.erros.map(({ n }) => n));
      vista.replaceChildren(
        ...conteudoDoResumo({
          ...resto,
          resumo,
          grafico: grafico(jogo, cor, avaliacoes),
          porque: motivo?.frase ?? '',
          normal: precisaoNormal(meuNivel.conhecido(partida)),
          nivel: aQueNivel(partida, meuNivel),
          comAjuda: partida.comAjuda === true,
          tempo: tempo && dizerOTempo(tempo),
          aoIr: irAoGrupo,
          porGuardar: quantas > 0 ? { quantas, guardar: () => revisao.guardarOportunidades() } : undefined,
        }),
      );
      botaoResumo.hidden = aberto;
      aoMudar();
    },

    /** Enquanto as contas não chegam: o gráfico do que já se sabe, e quanto falta. */
    esperar(avisos: readonly HTMLElement[], { jogo, cor, avaliacoes }: { jogo: Jogo; cor: Cor; avaliacoes: Avaliacoes }): void {
      vista.replaceChildren(grafico(jogo, cor, avaliacoes), ...avisos);
      botaoResumo.hidden = aberto;
      aoMudar();
    },

    /** Voltaste atrás: o resumo era de uma partida que já não é esta. */
    limpar(): void {
      [jogadas, icones, grupo, aberto] = [[], new Map(), null, false];
      vista.replaceChildren();
      botaoResumo.hidden = true;
      aoMudar();
    },

    /** A jogada que está à vista. Se foste ver outra, o grupo acabou. */
    marcar(n: number): void {
      if (grupo && grupo.jogadas[grupo.i] !== n) grupo = null;
      acertarOGrupo();
    },
    /** Os ícones da lista das jogadas, dos dois lados. Vazio até haver contas. */
    icones: (): SinaisDaLista => icones,
    /** A jogada `n`, tua ou dele. */
    jogada: (n: number): JogadaDoResumo | undefined => jogadas.find((j) => j.n === n),
  };
}
