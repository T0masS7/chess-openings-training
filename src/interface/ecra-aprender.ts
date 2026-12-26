import { ficaEmPausa, jaConheces } from '../niveis/vista.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { PASSOS, passosDaLinha, porAprender } from '../progresso/resumo.ts';
import type { Jogo } from '../regras/jogo.ts';
import { jogadaComNumero, notacaoPortuguesa } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import type { JogadaDaLinha, Linha } from '../repertorio/tipos.ts';
import { Aprendizagem, FASES, type Fase } from '../treino/aprender.ts';
import { teoriaDaLinha } from '../treino/teoria.ts';
import type { Avaliacoes } from '../vantagem/avaliacoes.ts';
import { quandoVolta } from './datas.ts';
import { detalhesDoFim } from './detalhes-da-linha.ts';
import { el } from './dom.ts';
import type { OQueSeSegue } from './ecra-treino.ts';
import { botao, esperar, mesaDeJogo } from './mesa.ts';
import type { Ecra } from './navegacao.ts';
import type { Passo } from './passo.ts';
import { comoEstava, oQueMudou } from './passos.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';

/** Dá tempo para veres a jogada do adversário antes da tua. */
const ESPERA_DO_ADVERSARIO_MS = 700;

const NOMES_DAS_FASES: Record<Fase, string> = { ver: 'Vê', 'com-ajuda': 'Com ajuda', sozinho: 'Sozinho' };

export interface PedidoDeAprender {
  linha: Linha;
  repertorios: ReadonlyMap<string, Repertorio>;
  progresso: Progresso;
  preferencias: Preferencias;
  sons: Sons;
  seguinte: OQueSeSegue;
  /** Passar já a outra, sem aprender esta. */
  saltar?: OQueSeSegue;
  /** No fim, continuar a jogar contra o bot a partir da posição a que chegaste. */
  aoContinuar?(jogo: Jogo, avaliacoes: Avaliacoes): void;
  /** "10 jogadas seguras", a partir do fim da linha. */
  aoSeguras?(jogo: Jogo): void;
  /** Só quando faz parte do treino de hoje. */
  passo?: Passo | undefined;
  aoVoltar(): void;
}

/** Uma linha nova: primeiro vês, depois jogas com ajuda, depois sozinho. */
export function ecraAprender({
  linha,
  repertorios,
  progresso,
  preferencias,
  sons,
  seguinte,
  saltar,
  aoContinuar,
  aoSeguras,
  passo,
  aoVoltar,
}: PedidoDeAprender): Ecra {
  const repertorio = repertorios.get(linha.abertura)!;
  const aprendizagem = new Aprendizagem(linha, jaConheces(linha, repertorio.linhas, progresso));
  /** Já a sabias mais curta: agora só aprendes o resto. */
  const cresceu = progresso.sabeAte(linha.id) > 0 && porAprender(linha, progresso);
  const teoria = teoriaDaLinha(repertorios, linha);
  const nomeCompleto = `${linha.variante}: ${linha.nome}`;

  const mesa = mesaDeJogo({
    teoria,
    preferencias,
    sons,
    passo,
    agora: () => ({ jogo: aprendizagem.jogo, podeMover: aprendizagem.estado === 'vez-do-utilizador' }),
    aoMover,
    comIcone: () => undefined,
    aoVoltar,
    explicar: (n) => {
      const jogada = linha.jogadas[n - 1];
      if (!jogada) return { texto: 'Posição inicial', nota: '' };
      return { texto: `${jogadaComNumero(n, jogada.san)}: ${dequem(jogada)}`, nota: ideiaDe(jogada) };
    },
  });

  const passos = FASES.map((fase) => el('li', {}, NOMES_DAS_FASES[fase]));
  const indicador = el('ol', { className: 'fases' }, ...passos);
  indicador.setAttribute('aria-label', 'Passos para aprender a linha');
  const detalhes = el('div', { className: 'detalhes', hidden: true });

  const botaoVer = botao('Próxima jogada', () => void verProxima(), 'principal');
  const botaoOutraVez = botao('Ver outra vez', () => comecar('ver'));
  const botaoComAjuda = botao('Agora jogas tu', () => comecar('com-ajuda'), 'principal');
  const botaoSozinho = botao('Agora sem ajuda', () => comecar('sozinho'), 'principal');
  const botaoJaSei = botao('Já sei esta linha', () => comecar('sozinho'));
  const botaoNaoSei = botao('Não me lembro', naoSei);
  const botaoRepetir = botao('Tentar outra vez', () => comecar('sozinho'));
  const botaoSeguinte = botao(seguinte.nome, seguinte.abrir, 'principal');
  const botaoSaltar = saltar && botao(saltar.nome, saltar.abrir);
  const botaoContinuar = aoContinuar && botao('Continuar a partida', () => aoContinuar(aprendizagem.jogo, mesa.avaliacoes));
  const botoes = [
    ...(botaoSaltar ? [botaoSaltar] : []),
    ...(botaoContinuar ? [botaoContinuar] : []),
    ...[botaoJaSei, botaoVer, botaoOutraVez, botaoComAjuda, botaoSozinho],
    ...[botaoNaoSei, botaoRepetir, botaoSeguinte],
  ];

  const elemento = mesa.montar({
    className: 'aprender',
    topo: [indicador],
    mensagemEmBaixo: true,
    antesDasJogadas: [detalhes],
    botoes,
  });

  const dequem = ({ cor }: JogadaDaLinha) => (cor === linha.cor ? 'jogas tu' : 'joga o adversário');
  /** A explicação pode estar escrita noutra linha que passe pela mesma posição. */
  const ideiaDe = ({ chave, uci, dica }: JogadaDaLinha) =>
    dica ?? repertorio.jogadasEm(chave).find((j) => j.uci === uci)?.dica ?? '';

  function comecar(fase: Fase): void {
    mesa.novaTarefa();
    aprendizagem.comecar(fase);
    detalhes.hidden = true;
    if (fase === 'ver') {
      atualizar();
      return mesa.dizer(
        cresceu ? `Esta linha cresceu: ${nomeCompleto}.` : `Linha nova: ${nomeCompleto}.`,
        'normal',
        aprendizagem.desde > 0
          ? 'As jogadas até aqui já as conheces. Vê as que faltam: a cada toque, uma jogada tua e a ideia dela.'
          : `Jogas de ${linha.cor}. Primeiro vê: a cada toque, uma jogada tua e a ideia dela.`,
      );
    }
    avancar();
  }

  function atualizar(): void {
    const { fase, estado, enganos, jogo } = aprendizagem;
    const feita = estado === 'fase-feita';
    mesa.atualizar();
    // A jogar sozinho, o nome da linha podia denunciar a jogada seguinte.
    mesa.chamar(fase === 'sozinho' && !feita ? teoria.nome(jogo) : nomeCompleto, linha.abertura);
    passos.forEach((p, i) => {
      if (FASES[i] === fase) p.setAttribute('aria-current', 'step');
      else p.removeAttribute('aria-current');
      p.classList.toggle('feito', i < FASES.indexOf(fase) || (feita && FASES[i] === fase));
    });
    const visiveis = {
      ver: feita ? [botaoOutraVez, botaoComAjuda] : [jogo.historico.length === aprendizagem.desde && botaoSaltar, botaoJaSei, botaoVer],
      'com-ajuda': feita ? [botaoSozinho] : [botaoJaSei],
      sozinho: feita ? [enganos > 0 && botaoRepetir, jogo.fim === null && botaoContinuar, botaoSeguinte] : [botaoNaoSei],
    }[fase];
    for (const b of botoes) b.hidden = !visiveis.includes(b);
    botaoNaoSei.disabled = estado !== 'vez-do-utilizador';
    botaoVer.disabled = false;
  }

  // ---------- 1. Vê ----------

  /** Um toque: a resposta do adversário e a tua jogada, com a ideia dela. */
  async function verProxima(): Promise<void> {
    const sinal = mesa.novaTarefa();
    if (aprendizagem.proxima?.cor !== linha.cor) {
      const dele = jogar();
      atualizar();
      botaoVer.disabled = true;
      if (dele) mesa.dizer(`O adversário joga ${dele}.`);
      await esperar(ESPERA_DO_ADVERSARIO_MS);
      if (sinal.aborted) return;
      botaoVer.disabled = false;
    }
    const minha = aprendizagem.proxima;
    const jogada = jogar();
    atualizar();
    if (minha && jogada) mesa.dizer(`Tu jogas ${jogada}.`, 'certo', ideiaDe(minha));
    if (aprendizagem.estado !== 'fase-feita') return;
    detalhes.replaceChildren(...detalhesDoFim(linha));
    detalhes.hidden = false;
  }

  /** Joga a jogada seguinte da linha e devolve-a escrita, ex.: "3.e5". */
  function jogar(): string | null {
    const lance = aprendizagem.avancar();
    if (!lance) return null;
    mesa.soar(lance);
    return jogadaComNumero(aprendizagem.jogo.historico.length, lance.san);
  }

  // ---------- 2. Com ajuda e 3. Sozinho ----------

  function avancar(anterior = ''): void {
    const sinal = mesa.novaTarefa();
    mesa.apontar(null);
    atualizar();
    const { estado, fase } = aprendizagem;
    if (estado === 'fase-feita') return acabarFase();
    if (estado === 'vez-do-bot') {
      if (anterior) mesa.dizer(anterior, 'certo');
      else mesa.dizer(`Jogas de ${linha.cor}. ${aprendizagem.jogo.historico.length > 0 ? 'Joga o adversário' : 'O adversário começa'}.`);
      void esperar(ESPERA_DO_ADVERSARIO_MS).then(() => {
        if (sinal.aborted) return;
        const dele = jogar();
        avancar(dele ? `O adversário jogou ${dele}.` : '');
      });
      return;
    }
    const { proxima } = aprendizagem;
    if (fase === 'com-ajuda') {
      mesa.dizer(`${anterior} Joga ${notacaoPortuguesa(proxima!.san)}.`.trim(), 'normal', ideiaDe(proxima!));
      mesa.apontar(proxima!.uci);
    } else {
      mesa.dizer(`${anterior || `Jogas de ${linha.cor}.`} É a tua vez.`, 'normal', 'Lembras-te da jogada?');
    }
  }

  function aoMover(de: string, para: string, promocao?: string): void {
    const certa = aprendizagem.proxima;
    const { chave } = aprendizagem.jogo;
    const tentativa = aprendizagem.tentar(de, para, promocao);
    if (!tentativa || !certa) return atualizar();
    if (tentativa.certa) {
      mesa.soar(tentativa.lance);
      return avancar('Certo!');
    }
    const { san, uci } = tentativa.lance;
    const tambem = teoria.doRepertorio(chave, uci) ? `${notacaoPortuguesa(san)} também é do teu repertório. ` : '';
    ensinar(certa, `${tambem}Nesta linha joga-se`);
  }

  function naoSei(): void {
    const { proxima } = aprendizagem;
    if (!proxima) return;
    aprendizagem.naoSei();
    ensinar(proxima, 'Joga-se');
  }

  /** Mostra a jogada certa. És tu que a fazes: é assim que ela fica. */
  function ensinar(jogada: JogadaDaLinha, comeco: string): void {
    atualizar();
    mesa.dizer(`${comeco} ${notacaoPortuguesa(jogada.san)}.`, 'fora', ideiaDe(jogada) || 'Segue a seta.');
    mesa.apontar(jogada.uci);
    botaoNaoSei.disabled = true;
  }

  function acabarFase(): void {
    if (aprendizagem.fase === 'com-ajuda') {
      return mesa.dizer('Muito bem! Agora tenta sem ajuda.', 'certo', 'Se te enganares, eu mostro e continuas. Não conta como erro.');
    }
    const jaTinha = !porAprender(linha, progresso);
    const antes = comoEstava(linha, progresso);
    progresso.aprender(linha.id, Date.now(), linha.jogadas.length);
    sons.tocar('fim');
    const { enganos } = aprendizagem;
    const nota =
      enganos === 0 ? 'Sem ajuda nenhuma.' : `Precisaste de ajuda em ${enganos === 1 ? '1 jogada' : `${enganos} jogadas`}. É normal à primeira.`;
    const passo = passosDaLinha(linha, progresso);
    // Aprender outra vez o que já tinhas aprendido não muda nada: nem o passo, nem o dia.
    const mudou = jaTinha ? `Não contou: já a tinhas aprendido. Estás em ${passo} de ${PASSOS}.` : oQueMudou(antes, passo, { erros: 0 });
    const volta = quandoVolta(progresso.marcacao(linha.id), ficaEmPausa(linha, repertorio.linhas, progresso));
    mesa.dizer(jaTinha ? 'Feita outra vez!' : 'Linha aprendida!', 'fim', `${nota} ${mudou} ${volta}`);
    detalhes.replaceChildren(...detalhesDoFim(linha, aoSeguras && !aprendizagem.jogo.fim ? () => aoSeguras(aprendizagem.jogo) : undefined));
    detalhes.hidden = false;
  }

  return {
    elemento,
    iniciar: () => {
      mesa.iniciar();
      comecar('ver');
    },
    fechar: () => void mesa.fechar(),
  };
}
