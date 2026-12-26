import type { MeuNivel } from '../partidas/meu-nivel.ts';
import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { NIVEIS, type Nivel } from '../niveis/niveis.ts';
import { Jogo, type Cor } from '../regras/jogo.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { teoriaLivre } from '../treino/teoria.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import { ecraPartida } from './ecra-partida.ts';
import { escolhaDeElo } from './escolha-de-elo.ts';
import { falarDaSaida } from './explicar-saida.ts';
import { icone } from './icones.ts';
import type { Ecra, Pagina } from './navegacao.ts';
import { palco } from './palco.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';

export interface PedidoDeJogar {
  repertorios: ReadonlyMap<string, Repertorio>;
  /** As aberturas ligadas, no teu nível. */
  ligadas: ReadonlyMap<string, Repertorio>;
  /** O teu nível, se o adversário jogar como as pessoas. Sem isto, jogas com treinador. */
  realista?: Nivel | undefined;
  progresso: Progresso;
  preferencias: Preferencias;
  contraOBot: MinhasPartidas;
  meuNivel: MeuNivel;
  aoAbrir(pagina: Pagina): void;
  sons: Sons;
  aoVoltar(): void;
}

/**
 * Uma partida inteira contra o bot. "Jogar com treinador" avisa-te antes de cada asneira grave. O "Adversário realista"
 * abre e erra como os jogadores do teu nível, e não te avisa de nada.
 */
export function ecraJogar(comum: PedidoDeJogar): Ecra {
  const { repertorios, ligadas, progresso, aoVoltar } = comum;
  let { realista } = comum;
  const { elemento, trocar, fechar } = palco();
  const escolher = () => void trocar(preparar);

  function preparar(): Ecra {
    const deLado = (titulo: string, nota: string, cor: () => Cor) =>
      el(
        'button',
        { type: 'button', className: 'item opcao', onclick: () => void trocar(() => partida(cor())) },
        icone('jogar'),
        el('span', { className: 'texto' }, el('strong', {}, titulo), el('small', {}, nota)),
      );
    return {
      elemento: el(
        'main',
        { className: 'inicio' },
        el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, realista ? 'Adversário realista' : 'Jogar com treinador')),
        el(
          'p',
          { className: 'lado' },
          realista
            ? 'Abre com as jogadas mais comuns no nível que escolheres, e erra como as pessoas desse nível. Aqui ninguém te avisa.'
            : 'Uma partida contra o bot. Se fores perder uma peça ou levar mate, o treinador avisa-te antes, e podes mudar.',
        ),
        el(
          'div',
          { className: 'itens' },
          deLado('De brancas', 'Jogas primeiro.', () => 'brancas'),
          deLado('De pretas', 'O bot joga primeiro.', () => 'pretas'),
          deLado('Tanto faz', 'Escolhe a app.', () => (Math.random() < 0.5 ? 'brancas' : 'pretas')),
        ),
        realista ? escolhaDeNivel(realista, (nivel) => (realista = nivel)) : escolhaDeElo(progresso),
      ),
    };
  }

  const partida = (cor: Cor): Ecra =>
    ecraPartida({
      ...comum,
      jogo: new Jogo(),
      teoria: teoriaLivre(repertorios, cor),
      seguinte: { nome: 'Nova partida', abrir: escolher },
      ...(realista ? { realista } : { comTreinador: true }),
      noFim: (jogo, _, escondida) => falarDaSaida({ jogo, cor, ligadas, todas: repertorios, progresso, escondida }),
      comeco: 'Jogas tu. Boa sorte!',
    });

  return { elemento, iniciar: escolher, fechar };
}

/** De que nível são os jogadores que ele imita. Começa no teu, e só vale para esta partida. */
export function escolhaDeNivel(escolhido: Nivel, aoEscolher: (nivel: Nivel) => void, titulo = 'Joga como alguém de cerca de:'): HTMLElement {
  const botoes = NIVEIS.map((nivel) => {
    const botao = el('button', { type: 'button' }, String(nivel));
    botao.onclick = () => {
      aoEscolher(nivel);
      marcar(nivel);
    };
    return botao;
  });
  const marcar = (nivel: Nivel) => botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(NIVEIS[i] === nivel)));
  marcar(escolhido);
  return el(
    'div',
    { className: 'nivel' },
    el('p', {}, titulo),
    el('div', { className: 'alternar niveis' }, ...botoes),
    el('small', {}, 'Medido em partidas do Lichess. É uma estimativa, na escala do Chess.com.'),
  );
}
