import { BotFraco } from '../bot/bot-fraco.ts';
import { BotRepertorio } from '../bot/bot-repertorio.ts';
import { nivelNumero } from '../bot/niveis.ts';
import { PassagemEmCurso } from '../progresso/passagem.ts';
import type { Passagem, Progresso } from '../progresso/progresso.ts';
import type { FimDeJogo, Lance } from '../regras/jogo.ts';
import { notacaoPortuguesa } from '../regras/notacao.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { julgarDesvio } from '../treino/juiz.ts';
import { Partida } from '../treino/partida.ts';
import { pistaDoMotor } from '../treino/pista-do-motor.ts';
import { Treino, type Pista } from '../treino/treino.ts';
import { barraDeDesenho } from './barra-desenho.ts';
import { el, ligacaoSegura } from './dom.ts';
import type { Escolha } from './ecra-inicial.ts';
import { escolhaDeNivel } from './escolha-de-nivel.ts';
import { obterMotor, reiniciarMotor } from './motor-da-app.ts';
import { Tabuleiro } from './tabuleiro.ts';

const ESPERA_DO_BOT_MS = 450;

type Tom = 'normal' | 'certo' | 'desvio' | 'fora' | 'fim';

const EMPATES: Record<Exclude<FimDeJogo['motivo'], 'mate'>, string> = {
  afogado: 'Empate por afogamento: não há jogadas legais.',
  material: 'Empate: não há peças que cheguem para dar mate.',
  repeticao: 'Empate por repetição de posição.',
  'cinquenta-lances': 'Empate: 50 lances sem capturas nem peões.',
};

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Em palavras, porque os "peões" do motor não são os peões que se contam no tabuleiro. */
const gravidade = (jogada: string, perda: number): string =>
  perda < 150
    ? `Erro: ${jogada} piora um pouco a tua posição.`
    : perda < 300
      ? `Erro: ${jogada} piora bastante a tua posição.`
      : `Erro grave: ${jogada} piora muito a tua posição.`;

const resumo = ({ erros, comAjuda }: Passagem, sabida: boolean): string => {
  if (erros > 0) return `Com ${erros} ${erros === 1 ? 'erro' : 'erros'}. Vai aparecer mais vezes.`;
  if (comAjuda) return 'Sem erros, mas com pistas.';
  return sabida
    ? 'Sem erros nem pistas. Já sabes esta linha!'
    : 'Sem erros nem pistas. Mais uma vez assim e fica sabida.';
};

export function ecraTreino(
  { titulo, linhas }: Escolha,
  repertorios: ReadonlyMap<string, Repertorio>,
  progresso: Progresso,
  aoSair: () => void,
): { elemento: HTMLElement; iniciar: () => void } {
  const bot = new BotRepertorio(linhas, Math.random, (l) => progresso.frequencia(l.id));
  let treino = sortearTreino();
  let passagem = new PassagemEmCurso();
  /** Só existe depois de escolheres continuar para lá da linha. */
  let partida: Partida | null = null;
  let pistaDaPartida: Required<Pista> | null = null;
  let tabuleiro: Tabuleiro;
  /** Cancela o que estiver pendente (esperas e contas do motor) quando a situação muda. */
  let tarefa = new AbortController();

  const caixa = el('div', { className: 'tabuleiro' });
  const mensagem = el('p', { className: 'mensagem' });
  mensagem.setAttribute('role', 'status');
  const pista = el('div', { className: 'pista', hidden: true });
  const jogadas = el('ol', { className: 'jogadas' });
  const nivel = escolhaDeNivel(progresso);
  const desenho = barraDeDesenho(() => tabuleiro);

  const botao = (texto: string, onclick: () => void, className = '') =>
    el('button', { type: 'button', className, onclick }, texto);
  const botaoPista = botao('Pista', () => void mostrarPista());
  const botaoRepetir = botao('Repetir jogada', repetir, 'principal');
  const botaoProxima = botao('Próxima linha', novaLinha, 'principal');
  const botaoContinuar = botao('Continuar a partida', continuarPartida);
  const botaoOutra = botao('Outra linha', novaLinha);
  const botaoTentar = botao('Tentar outra vez', () => void jogadaDoBot(), 'principal');

  const elemento = el(
    'main',
    { className: 'treino' },
    el('header', {}, botao('‹ Início', sair, 'voltar'), el('h1', {}, titulo)),
    caixa,
    el(
      'div',
      { className: 'painel' },
      mensagem,
      pista,
      el(
        'div',
        { className: 'botoes' },
        botaoTentar,
        botaoRepetir,
        botaoProxima,
        botaoContinuar,
        botaoPista,
        desenho.botao,
        botaoOutra,
      ),
      desenho.elemento,
      nivel,
      jogadas,
    ),
  );

  function sortearTreino(): Treino {
    const linha = bot.proximaLinha();
    return new Treino(linha, repertorios.get(linha.abertura)!, bot);
  }

  function novaTarefa(): AbortSignal {
    tarefa.abort();
    tarefa = new AbortController();
    return tarefa.signal;
  }

  // ---------- Desenho ----------

  function dizer(texto: string, tom: Tom = 'normal', ...extra: (Node | string)[]): void {
    mensagem.className = `mensagem ${tom}`;
    mensagem.replaceChildren(texto, ...extra);
  }

  function limparPista(): void {
    pistaDaPartida = null;
    pista.hidden = true;
    pista.replaceChildren();
    botaoPista.textContent = 'Pista';
    tabuleiro.mostrarPista(null);
  }

  function atualizar(): void {
    const estado = partida?.estado ?? treino.estado;
    const { jogo } = treino;
    const acabou = estado === 'fim-da-linha' || estado === 'acabou';
    tabuleiro.mostrar(jogo, estado === 'vez-do-utilizador');
    botaoPista.hidden = estado === 'desvio' || acabou;
    botaoPista.disabled = estado !== 'vez-do-utilizador';
    botaoRepetir.hidden = estado !== 'desvio';
    botaoProxima.hidden = !acabou;
    botaoContinuar.hidden = estado !== 'fim-da-linha' || jogo.fim !== null;
    botaoOutra.hidden = acabou;
    botaoTentar.hidden = true;
    nivel.hidden = !partida && botaoContinuar.hidden;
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
    jogadas.scrollTop = jogadas.scrollHeight;
  }

  // ---------- Linha ----------

  /** Decide o que acontece a seguir a cada jogada dentro da linha. */
  function avancar(textoDaVez: string, tom: Tom = 'normal'): void {
    const sinal = novaTarefa();
    atualizar();
    switch (treino.estado) {
      case 'vez-do-bot':
        dizer(textoDaVez, tom);
        void esperar(ESPERA_DO_BOT_MS).then(() => {
          if (sinal.aborted) return;
          const lance = treino.jogarBot();
          avancar(lance ? `O bot jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.` : 'É a tua vez.');
        });
        break;
      case 'vez-do-utilizador':
        dizer(textoDaVez, tom);
        break;
      case 'desvio':
        void explicarDesvio(sinal);
        break;
      case 'fim-da-linha':
        mostrarFimDaLinha();
        break;
    }
  }

  /** Avisa logo e, quando o motor acabar as contas, diz se a jogada era boa. */
  async function explicarDesvio(sinal: AbortSignal): Promise<void> {
    const { fenAntes, lance } = treino.desvio!;
    dizer('Saíste da linha.', 'desvio', el('small', {}, 'A ver se a jogada é boa…'));
    try {
      // As contas continuam mesmo que repitas logo, para o erro ficar registado.
      const contas = julgarDesvio(obterMotor(), fenAntes, lance.uci);
      passagem.juntar(contas);
      const juizo = await contas;
      if (sinal.aborted) return;
      if (juizo.tipo === 'erro') {
        dizer(
          gravidade(notacaoPortuguesa(lance.san), juizo.perda),
          'desvio',
          el(
            'small',
            {},
            juizo.resposta
              ? `O adversário pode responder ${notacaoPortuguesa(juizo.resposta)}.`
              : 'Volta atrás e tenta outra vez.',
          ),
        );
      } else {
        dizer(
          `Fora do repertório: ${notacaoPortuguesa(lance.san)} é uma boa jogada, mas não é a da linha.`,
          'fora',
          el('small', {}, 'Repete para treinares a linha, ou continua a partida a partir daqui.'),
        );
        botaoContinuar.hidden = treino.jogo.fim !== null;
        nivel.hidden = botaoContinuar.hidden;
      }
    } catch {
      reiniciarMotor();
      if (sinal.aborted) return;
      dizer('Saíste da linha.', 'desvio', el('small', {}, 'Não consegui avaliar a jogada.'));
    }
  }

  function mostrarFimDaLinha(): void {
    const resultado = el('span', {});
    void guardarPassagem(true).then((p) => {
      if (p) resultado.textContent = resumo(p, progresso.estado(treino.linhaFeita.id) === 'sabida');
    });
    const { variante, nome, fonte, fonteUrl } = treino.linhaFeita;
    const url = ligacaoSegura(fonteUrl);
    dizer(
      'Linha completa!',
      'fim',
      el('strong', {}, `${variante}: ${nome}`),
      resultado,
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

  /** Guarda o que aconteceu nesta linha. Chamar outra vez não conta a dobrar. */
  async function guardarPassagem(completa: boolean): Promise<Passagem | null> {
    const { id } = completa ? treino.linhaFeita : treino.linha;
    const resultado = await passagem.terminar(completa);
    if (resultado) progresso.registar(id, resultado);
    return resultado;
  }

  function repetir(): void {
    treino.repetir();
    avancar('Tenta outra vez.');
  }

  function novaLinha(): void {
    void guardarPassagem(false);
    partida = null;
    treino = sortearTreino();
    passagem = new PassagemEmCurso();
    comecar();
  }

  function comecar(): void {
    limparPista();
    tabuleiro.virar(treino.linha.cor);
    avancar(treino.linha.cor === 'brancas' ? 'Jogas de brancas. Começas tu.' : 'Jogas de pretas.');
  }

  // ---------- Partida depois da linha ----------

  function continuarPartida(): void {
    void guardarPassagem(false);
    partida = new Partida(treino.jogo, treino.linha.cor);
    avancarPartida('A partida continua. É a tua vez.');
  }

  function avancarPartida(textoDaVez: string): void {
    limparPista();
    atualizar();
    if (partida!.estado === 'vez-do-bot') void jogadaDoBot();
    else if (partida!.estado === 'vez-do-utilizador') dizer(textoDaVez);
    else mostrarFimDaPartida(partida!.fim!);
  }

  async function jogadaDoBot(): Promise<void> {
    const sinal = novaTarefa();
    atualizar();
    dizer('O bot está a pensar…');
    try {
      const pensar = new BotFraco(obterMotor()).pensar(
        treino.jogo,
        nivelNumero(progresso.nivel),
        sinal,
      );
      const [uci] = await Promise.all([pensar, esperar(ESPERA_DO_BOT_MS)]);
      if (sinal.aborted) return;
      const lance = partida!.jogarBot(uci)!;
      avancarPartida(`O bot jogou ${notacaoPortuguesa(lance.san)}. É a tua vez.`);
    } catch {
      if (sinal.aborted) return;
      reiniciarMotor();
      dizer('O bot não conseguiu jogar.', 'desvio');
      botaoTentar.hidden = false;
    }
  }

  function mostrarFimDaPartida(fim: FimDeJogo): void {
    if (fim.motivo !== 'mate') dizer(EMPATES[fim.motivo], 'fim');
    else if (fim.vencedor === partida!.cor) dizer('Xeque-mate! Ganhaste.', 'fim');
    else dizer('Xeque-mate. Desta vez ganhou o bot.', 'desvio');
  }

  // ---------- Ações do utilizador ----------

  async function aoMover(de: string, para: string): Promise<void> {
    const { jogo } = treino;
    let promocao: string | undefined;
    if (jogo.promove(de, para)) {
      const escolhida = await tabuleiro.escolherPromocao();
      if (!escolhida) return atualizar();
      promocao = escolhida;
    }
    limparPista();
    if (partida) {
      novaTarefa();
      if (partida.jogar(de, para, promocao)) avancarPartida('É a tua vez.');
      else atualizar();
    } else if (treino.jogar(de, para, promocao)) avancar('Certo!', 'certo');
    else atualizar();
  }

  /** 1.º clique: a ideia. 2.º clique: a jogada. */
  async function mostrarPista(): Promise<void> {
    let dada: Pista | null;
    if (!partida) {
      dada = treino.pedirPista();
      if (dada) passagem.comAjuda = true;
    } else {
      if (pistaDaPartida) dada = pistaDaPartida;
      else {
        const sinal = novaTarefa();
        botaoPista.disabled = true;
        try {
          pistaDaPartida = await pistaDoMotor(obterMotor(), partida.jogo, sinal);
        } catch {
          if (sinal.aborted) return;
          reiniciarMotor();
          dizer('Não consegui calcular uma pista.', 'desvio');
        }
        botaoPista.disabled = false;
        dada = pistaDaPartida && { ideia: pistaDaPartida.ideia };
      }
    }
    if (!dada) return;
    pista.hidden = false;
    pista.replaceChildren(el('p', {}, dada.ideia));
    if (dada.jogada) {
      pista.append(el('p', {}, 'Jogada: ', el('strong', {}, notacaoPortuguesa(dada.jogada.san))));
      tabuleiro.mostrarPista(dada.jogada.uci);
      botaoPista.disabled = true;
    } else {
      botaoPista.textContent = 'Mostrar a jogada';
    }
  }

  function sair(): void {
    tarefa.abort();
    void guardarPassagem(false);
    tabuleiro.destruir();
    aoSair();
  }

  return {
    elemento,
    // O tabuleiro precisa de já estar na página para saber o seu tamanho.
    iniciar: () => {
      tabuleiro = new Tabuleiro(caixa, treino.linha.cor, {
        aoMover: (de, para) => void aoMover(de, para),
        aoDesenhar: (quantos) => desenho.contar(quantos),
      });
      obterMotor(); // Começa já a carregar, para a primeira avaliação ser rápida.
      comecar();
    },
  };
}
