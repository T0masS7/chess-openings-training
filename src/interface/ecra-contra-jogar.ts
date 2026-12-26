import type { Nivel } from '../niveis/niveis.ts';
import type { MeuNivel } from '../partidas/meu-nivel.ts';
import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import {
  BotDaAbertura,
  Caminho,
  comecoNaVariante,
  jogoDaLinha,
  ladoDoBot,
  nomeSemSurpresas,
  outraVariante,
  outroLado,
  posicoesProprias,
  sortearLinha,
  surpresa,
  type Alvo,
} from '../praticar/contra-abertura.ts';
import { anotarContra } from '../praticar/contra-registo.ts';
import type { Progresso } from '../progresso/progresso.ts';
import type { Jogo } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { nomeSemArmadilhas } from '../repertorio/nomes.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import type { Linha } from '../repertorio/tipos.ts';
import { origemDaLinha } from '../treino/escolha.ts';
import { teoriaLivre } from '../treino/teoria.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import { dizerNiveis, oQueTeEspera } from './ecra-contra.ts';
import { escolhaDeNivel } from './ecra-jogar.ts';
import { ecraPartida } from './ecra-partida.ts';
import { falarDoContra } from './explicar-contra.ts';
import { interruptor } from './interruptor.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { palco } from './palco.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';

/** Ficam iguais enquanto a app estiver aberta. */
export interface EscolhasContra {
  /** O do bot, quando já não há linha para seguir. */
  nivel: Nivel;
  comTreinador: boolean;
  desdeAPrimeira: boolean;
}

export interface PedidoDeJogarContra {
  /** O que escolheste. Null no "Surpreende-me". */
  alvo: Alvo | null;
  aberturas: readonly Abertura[];
  repertorios: ReadonlyMap<string, Repertorio>;
  /** As linhas das tuas aberturas ligadas, no teu nível. */
  minhas: readonly Linha[];
  escolhas: EscolhasContra;
  progresso: Progresso;
  preferencias: Preferencias;
  contraOBot: MinhasPartidas;
  meuNivel: MeuNivel;
  sons: Sons;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

/** Em muitas posições há várias jogadas que servem: não vale a pena dizer todas. */
const MAX_CONSELHOS = 3;

/** Jogar contra uma abertura: primeiro escolhes como, e depois jogas. */
export function ecraContraJogar({ alvo, aberturas, minhas, escolhas, ...comum }: PedidoDeJogarContra): Ecra {
  const { repertorios, progresso, aoAbrir, aoVoltar } = comum;
  const { elemento, trocar, fechar } = palco();
  let linhaEscolhida = alvo?.linha;
  const sortear = (atual?: Linha) => surpresa(aberturas, escolhas.nivel, atual)!;
  /** O que saiu no "Surpreende-me". */
  let sorteio = sortear();

  // ---------- Preparar ----------

  function preparar(): Ecra {
    const cor = el('h2', {});
    const mostrarCor = () => {
      const doBot = ladoDoBot(alvo?.abertura ?? sorteio.abertura);
      cor.replaceChildren(el('span', { className: `peao ${outroLado(doBot)}` }), `Jogas de ${outroLado(doBot)}`);
    };
    mostrarCor();
    return {
      elemento: el(
        'main',
        { className: 'inicio preparar' },
        el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, alvo ? alvo.abertura.nome : 'Surpreende-me')),
        el('p', { className: 'lado' }, alvo ? (alvo.variante ?? 'Qualquer variante') : 'O bot já escolheu a abertura. Qual é, descobres a jogar.'),
        el('section', { className: 'cartao baixo' }, cor, el('p', { className: 'nota' }, oQueVaiAcontecer())),
        escolhaDaLinha(),
        escolhaDoComeco(),
        escolhaDeNivel(escolhas.nivel, (nivel) => {
          escolhas.nivel = nivel;
          // As linhas que podem sair são só até ao nível dele.
          if (!alvo) sorteio = sortear();
          mostrarCor();
        }, 'O bot joga como alguém de cerca de:'),
        interruptor({
          nome: 'Com treinador',
          nota: 'Avisa-te antes de perderes uma peça ou levares mate.',
          ligado: escolhas.comTreinador,
          aoMudar: (ligado) => (escolhas.comTreinador = ligado),
        }),
        el('button', { type: 'button', className: 'principal largura', onclick: comecar }, 'Começar'),
      ),
    };
  }

  const oQueVaiAcontecer = (): string =>
    [
      oQueTeEspera(alvo?.variante ?? ''),
      'O bot segue a linha dele. Se saíres dela, procura outra da mesma abertura. Sem nenhuma, joga como as pessoas do nível que escolheres.',
    ]
      .filter(Boolean)
      .join(' ');

  function escolhaDaLinha(): HTMLElement | null {
    if (!alvo || alvo.variante === undefined) return null;
    const linhas = daVariante(alvo);
    if (linhas.length < 2) return null;
    const lista = el(
      'select',
      { onchange: () => (linhaEscolhida = linhas.find((l) => l.id === lista.value)) },
      el('option', { value: '' }, 'Qualquer linha'),
      ...linhas.map((l) => el('option', { value: l.id, selected: l === linhaEscolhida }, `${nomeSemSurpresas(l, linhas)} (${dizerNiveis([l]).toLowerCase()})`)),
    );
    return el('label', { className: 'campo' }, 'Linha', lista);
  }

  function escolhaDoComeco(): HTMLElement {
    const nota = el('small', {});
    const opcoes = [
      { nome: 'Já na variante', valor: false, diz: 'As primeiras jogadas já vêm feitas.' },
      { nome: 'Desde a primeira jogada', valor: true, diz: 'Se a tua jogada impedir a abertura, aviso-te e podes mudar.' },
    ].map((o) => ({ ...o, botao: el('button', { type: 'button', onclick: () => marcar(o.valor) }, o.nome) }));
    function marcar(valor: boolean): void {
      escolhas.desdeAPrimeira = valor;
      for (const o of opcoes) {
        o.botao.setAttribute('aria-pressed', String(o.valor === valor));
        if (o.valor === valor) nota.textContent = o.diz;
      }
    }
    marcar(escolhas.desdeAPrimeira);
    return el('div', { className: 'nivel' }, el('p', {}, 'Onde começas:'), el('div', { className: 'alternar' }, ...opcoes.map((o) => o.botao)), nota);
  }

  // ---------- Jogar ----------

  const daVariante = ({ abertura, variante }: Alvo): Linha[] => abertura.linhas.filter((l) => variante === undefined || l.variante === variante);

  function comecar(): void {
    if (!alvo) return jogarContra({ abertura: sorteio.abertura }, sorteio.linha);
    const escolhido = { ...alvo, linha: linhaEscolhida };
    jogarContra(escolhido, linhaEscolhida ?? sortearLinha({ linhas: daVariante(alvo) }, escolhas.nivel));
  }

  const jogarContra = (contra: Alvo, linha: Linha) => void trocar(() => partida(contra, linha));

  /** Muda de variante e começa logo. */
  function mudarDeVariante({ abertura, variante }: Alvo, atual: Linha): void {
    const linha = outraVariante(abertura, atual, escolhas.nivel)!;
    jogarContra({ abertura, variante: variante && linha.variante }, linha);
  }

  /** Primeiro diz outra vez de que cor jogas. */
  function outraSurpresa(): void {
    sorteio = sortear(sorteio.linha);
    void trocar(preparar);
  }

  function partida(contra: Alvo, linha: Linha): Ecra {
    const { abertura } = contra;
    const { nivel, comTreinador, desdeAPrimeira } = escolhas;
    const desde = desdeAPrimeira ? 0 : comecoNaVariante(linha, abertura);
    const jogo = jogoDaLinha(linha, desde);
    const bot = new BotDaAbertura(abertura, linha);
    const caminho = desdeAPrimeira ? new Caminho(contra, aberturas) : null;
    const outra = !alvo
      ? { nome: 'Outra surpresa', abrir: outraSurpresa }
      : abertura.linhas.length > 1
        ? { nome: 'Outra variante', abrir: () => mudarDeVariante(contra, linha) }
        : undefined;
    const proprias = posicoesProprias(abertura, aberturas);
    const apareceu = () => desde > 0 || jogo.posicoes.some((chave) => proprias.has(chave));
    let contada = false;
    return ecraPartida({
      ...comum,
      jogo,
      teoria: { ...teoriaLivre(repertorios, outroLado(linha.cor)), nome: ({ posicoes }) => nomeSemArmadilhas(posicoes)?.nome ?? 'Partida' },
      realista: nivel,
      comTreinador,
      comeco: desdeAPrimeira ? 'Jogas tu. Boa sorte!' : 'Estás na abertura do bot. É a tua vez.',
      preparada: (chave) => bot.jogada(chave),
      ...(caminho && { foraDoCaminho: (agora) => avisoDoCaminho(caminho, agora, alvo && contra) }),
      seguinte: { nome: 'Outra vez', abrir: () => jogarContra(contra, linha) },
      outra,
      noFim: (agora, avaliacoes, escondida) =>
        falarDoContra({ jogo: agora, abertura, bot, apareceu: apareceu(), desde, nivel, minhas, avaliacoes, escondida }, (minha) => aoAbrir({ tipo: 'treino', origem: origemDaLinha(minha) })),
      // Só vale o primeiro fim: voltar atrás e ganhar não apaga a derrota, nem conta como outra partida.
      aoAcabar: (resultado) => {
        if (contada || !apareceu()) return;
        contada = true;
        anotarContra(progresso, abertura.nome, resultado);
      },
    });
  }

  return { elemento, iniciar: () => void trocar(preparar), fechar };
}

/** "e4", "e4 ou d4" ou "e4, d4 ou Cf3". */
const umaOuOutra = (jogadas: readonly string[]): string => [jogadas.slice(0, -1).join(', '), jogadas.at(-1)].filter(Boolean).join(' ou ');

/** Sem `contra`, é uma surpresa: não se diz para onde era o caminho. */
function avisoDoCaminho(caminho: Caminho, jogo: Jogo, contra: Alvo | null): { texto: string; nota: string } | null {
  const serviam = caminho.fechado(jogo);
  if (!serviam) return null;
  const certas = serviam.slice(0, MAX_CONSELHOS).map(({ san }) => notacaoPortuguesa(san));
  const jogada = notacaoPortuguesa(jogo.historico.at(-1)!.san);
  // Curto, para o tabuleiro não saltar no telemóvel.
  return {
    texto: `Com ${jogada} saíste do caminho.${certas.length > 0 ? ` Aqui joga-se ${umaOuOutra(certas)}.` : ''}`,
    nota: contra ? `Assim não aparece "${[contra.abertura.nome, contra.variante].filter(Boolean).join(': ')}".` : 'Assim o bot não consegue jogar a abertura dele.',
  };
}
