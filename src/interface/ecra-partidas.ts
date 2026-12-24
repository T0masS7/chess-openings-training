import { buscarPartidas } from '../partidas/chess-com.ts';
import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import { oQueTeJogam, type OQueTeJogam } from '../partidas/o-que-te-jogam.ts';
import type { PartidaGuardada, Resultado } from '../partidas/partida-guardada.ts';
import { jogoDe } from '../partidas/analisar.ts';
import { Jogo } from '../regras/jogo.ts';
import { escreverJogadas, jogadaComNumero } from '../regras/notacao.ts';
import type { Abertura } from '../repertorio/catalogo.ts';
import { nomeDuranteOTreino } from '../repertorio/nomes.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { avisoBom, juntar } from './cartoes.ts';
import { el } from './dom.ts';
import { guardarPartidas, importarPartidas, quantasPartidas } from './importar-partidas.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { perguntar } from './pergunta.ts';

export interface PedidoDasPartidas {
  minhas: MinhasPartidas;
  contraOBot: MinhasPartidas;
  /** As aberturas ligadas, para se ver o que te jogam e ainda não treinas. */
  ligadas: readonly Abertura[];
  aviso?: string | undefined;
  /** As partidas mudaram: volta a desenhar a página com este aviso. */
  aoMudar(aviso: string): void;
  aoAbrir(pagina: Pagina): void;
  aoVoltar(): void;
}

const DE_CADA_VEZ = 12;
/** Com menos partidas, "o que te jogam" ainda não quer dizer nada. */
const CHEGAM = 5;
const RESPOSTAS_A_MOSTRAR = 4;
/** O nome da abertura aparece antes disto. Jogar as partidas todas até ao fim atrasava a página. */
const JOGADAS_DA_ABERTURA = 16;

export const RESULTADO: Record<Resultado, string> = { ganhei: 'Ganhaste', perdi: 'Perdeste', empatei: 'Empate' };

/** "24/12", ou vazio se o PGN não disser o dia. */
export const diaDaPartida = ({ quando }: Pick<PartidaGuardada, 'quando'>): string =>
  quando === 0 ? '' : new Date(quando).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' });

/** O nome da abertura ou, se não tiver, as primeiras jogadas. */
export function nomeDaPartida({ lances }: Pick<PartidaGuardada, 'lances'>): string {
  const { posicoes, historico } = jogoDe({ lances: lances.split(' ').slice(0, JOGADAS_DA_ABERTURA).join(' ') });
  return nomeDuranteOTreino(posicoes)?.nome ?? escreverJogadas(historico.slice(0, 4).map((l) => l.san));
}

/** As tuas partidas: vêm do Chess.com ou de um PGN e ficam só neste aparelho. */
export function ecraPartidas({ minhas, contraOBot, ligadas, aviso, aoMudar, aoAbrir, aoVoltar }: PedidoDasPartidas): Ecra {
  const { todas } = minhas;
  const pedido = new AbortController();
  const erro = el('p', { className: 'aviso', hidden: true });
  erro.setAttribute('role', 'alert');
  const nome = el('input', {
    type: 'text',
    value: minhas.nome,
    maxLength: 25,
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: false,
  });
  const BUSCAR = todas.length === 0 ? 'Buscar partidas' : 'Buscar partidas novas';
  const botaoBuscar = el('button', { type: 'submit', className: 'principal largura' }, BUSCAR);

  async function buscar(): Promise<void> {
    if (botaoBuscar.disabled) return;
    const quem = nome.value.trim();
    erro.hidden = true;
    botaoBuscar.disabled = true;
    botaoBuscar.textContent = 'A buscar…';
    try {
      const partidas = await buscarPartidas(quem, pedido.signal);
      const texto = guardarPartidas(minhas, partidas);
      minhas.chamar(quem);
      aoMudar(partidas.length === 0 ? 'Não há partidas acabadas nos últimos meses.' : texto);
    } catch (e) {
      if (pedido.signal.aborted) return;
      erro.textContent = e instanceof Error ? e.message : String(e);
      erro.hidden = false;
      botaoBuscar.disabled = false;
      botaoBuscar.textContent = BUSCAR;
    }
  }

  async function colar(): Promise<void> {
    const texto = await importarPartidas(minhas);
    if (texto) aoMudar(texto);
  }

  async function esquecer(): Promise<void> {
    const sim = await perguntar(
      'Apagar deste aparelho o teu nome e estas partidas? As que jogaste contra o bot ficam.\n\nOs erros que já estão em "Os meus erros" ficam.',
      'Apagar',
    );
    if (!sim) return;
    minhas.esquecer();
    aoMudar('Apaguei o teu nome e as partidas deste aparelho.');
  }

  async function esquecerOBot(): Promise<void> {
    if (!(await perguntar('Apagar as partidas contra o bot?\n\nOs erros que já estão em "Os meus erros" ficam.', 'Apagar'))) return;
    contraOBot.esquecer();
    aoMudar('Apaguei as partidas contra o bot.');
  }

  const campoDoNome = el('label', {}, 'O teu nome no Chess.com', nome);
  const nota = el('p', { className: 'nota' }, 'O nome só serve para pedir as partidas ao Chess.com, e fica guardado só neste aparelho. Não é preciso palavra-passe.');
  const botaoColar = el(
    'button',
    { type: 'button', className: 'discreto', onclick: () => void colar() },
    'Tenho um PGN (Lichess ou outro)',
  );
  // Depois da primeira vez, basta um toque: o resto fica arrumado.
  const campos =
    minhas.nome && todas.length > 0
      ? [
          erro,
          botaoBuscar,
          el('details', { className: 'outras' }, el('summary', {}, 'Outro nome ou um PGN'), campoDoNome, nota, botaoColar),
        ]
      : [
          todas.length === 0 && el('p', {}, 'Traz as tuas partidas e a app mostra-te onde podias ter jogado melhor.'),
          campoDoNome,
          erro,
          botaoBuscar,
          nota,
          botaoColar,
        ];
  const formulario = el(
    'form',
    {
      className: 'cartao buscar',
      onsubmit: (e: SubmitEvent) => {
        e.preventDefault();
        void buscar();
      },
    },
    ...campos,
  );

  return {
    elemento: el(
      'main',
      { className: 'inicio' },
      el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'As minhas partidas')),
      aviso && avisoBom(aviso),
      formulario,
      ...(todas.length > 0
        ? [
            el('h2', { className: 'grupo' }, 'As últimas'),
            listaDasPartidas(todas, aoAbrir),
            ...oQueJogamContraTi(todas, ligadas),
            el(
              'button',
              { type: 'button', className: 'discreto', onclick: () => void esquecer() },
              'Apagar o nome e as partidas',
            ),
          ]
        : []),
      ...(contraOBot.todas.length > 0
        ? [
            el('h2', { className: 'grupo' }, 'Contra o bot', el('small', {}, 'Ficam as últimas 20. Não contam para "O que te jogam".')),
            listaDasPartidas(contraOBot.todas, aoAbrir, 'contra o bot de'),
            el('button', { type: 'button', className: 'discreto', onclick: () => void esquecerOBot() }, 'Apagar as partidas contra o bot'),
          ]
        : []),
    ),
    fechar: () => pedido.abort(),
  };
}

function listaDasPartidas(todas: readonly PartidaGuardada[], aoAbrir: (pagina: Pagina) => void, contra = 'contra'): HTMLElement {
  const lista = el('div', { className: 'itens' });
  const mais = el('button', { type: 'button', className: 'discreto' }, 'Ver mais partidas');
  let quantas = 0;
  const juntarMais = () => {
    const seguintes = todas.slice(quantas, quantas + DE_CADA_VEZ).map((p) => cartaoDaPartida(p, aoAbrir, contra));
    quantas += DE_CADA_VEZ;
    lista.append(...seguintes);
    mais.hidden = quantas >= todas.length;
    return seguintes[0];
  };
  mais.onclick = () => juntarMais()?.focus();
  juntarMais();
  return el('div', {}, lista, mais);
}

function cartaoDaPartida(partida: PartidaGuardada, aoAbrir: (pagina: Pagina) => void, contra: string): HTMLElement {
  const { id, cor, resultado, eloDele } = partida;
  return el(
    'button',
    { type: 'button', className: 'item', onclick: () => aoAbrir({ tipo: 'partida', id }) },
    el('span', { className: `peao ${cor}` }),
    el(
      'span',
      { className: 'texto' },
      el('strong', {}, nomeDaPartida(partida)),
      el(
        'small',
        {},
        juntar(`${RESULTADO[resultado]} de ${cor}`, eloDele && `${contra} ${eloDele}`, diaDaPartida(partida)),
      ),
      el('small', {}, estadoDaRevisao(partida)),
    ),
  );
}

function estadoDaRevisao({ analise, vistos = 0, erros = 0 }: PartidaGuardada): string {
  if (!analise) return 'Por rever';
  if (erros === 0) return 'Revista: sem erros a sério';
  return vistos >= erros ? `Revista: ${erros === 1 ? '1 erro' : `${erros} erros`}` : `Vais em ${vistos} de ${erros} erros`;
}

// ---------- O que te jogam ----------

/** De brancas, as respostas à tua primeira jogada; de pretas, as primeiras jogadas deles. */
function oQueJogamContraTi(todas: readonly PartidaGuardada[], ligadas: readonly Abertura[]): HTMLElement[] {
  if (todas.length < CHEGAM) return [];
  const linhas = ligadas.flatMap((a) => a.linhas);
  // De cada cor, só o que jogas mais vezes.
  const grupos = (['brancas', 'pretas'] as const).flatMap((cor) => oQueTeJogam(todas).find((g) => g.cor === cor) ?? []);
  const temLinha = (jogadas: readonly string[], cor: OQueTeJogam['cor']) =>
    linhas.some((l) => l.cor === cor && jogadas.every((uci, i) => l.jogadas[i]?.uci === uci));

  const grupo = ({ cor, depoisDe, partidas, respostas }: OQueTeJogam) => {
    const antes = depoisDe ? [depoisDe] : [];
    const jogo = new Jogo();
    for (const uci of antes) jogo.jogarUci(uci);
    const escrever = (uci: string) => jogadaComNumero(antes.length + 1, jogo.possiveis.find((l) => l.uci === uci)?.san ?? uci);
    const comeco = jogo.historico[0];
    return el(
      'section',
      { className: 'cartao baixo' },
      el(
        'p',
        {},
        el('strong', {}, comeco ? `De brancas, depois de ${jogadaComNumero(1, comeco.san)}` : 'De pretas'),
        ` (${quantasPartidas(partidas)})`,
      ),
      el(
        'ul',
        { className: 'respostas' },
        ...respostas.slice(0, RESPOSTAS_A_MOSTRAR).map(({ uci, vezes }) => {
          const barra = el('progress', { max: partidas, value: vezes });
          barra.setAttribute('aria-hidden', 'true');
          return el(
            'li',
            {},
            el('strong', {}, escrever(uci)),
            barra,
            el('span', {}, `${vezes}`),
            !temLinha([...antes, uci], cor) && el('small', {}, 'Ainda não treinas nenhuma linha para isto.'),
          );
        }),
      ),
    );
  };
  return [
    el(
      'h2',
      { className: 'grupo' },
      'O que te jogam',
      el('small', {}, 'As linhas que te aparecem nas partidas são as primeiras a entrar no treino de hoje.'),
    ),
    ...grupos.map(grupo),
  ];
}
