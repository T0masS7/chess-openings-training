import type { MinhasPartidas } from '../partidas/minhas-partidas.ts';
import type { Progresso } from '../progresso/progresso.ts';
import { Jogo, type Cor } from '../regras/jogo.ts';
import type { Repertorio } from '../repertorio/repertorio.ts';
import { teoriaLivre } from '../treino/teoria.ts';
import { botaoVoltar } from './botao-voltar.ts';
import { el } from './dom.ts';
import { ecraPartida } from './ecra-partida.ts';
import { escolhaDeElo } from './escolha-de-elo.ts';
import { icone } from './icones.ts';
import type { Ecra } from './navegacao.ts';
import { palco } from './palco.ts';
import type { Preferencias } from './preferencias.ts';
import type { Sons } from './sons.ts';

export interface PedidoDeJogar {
  repertorios: ReadonlyMap<string, Repertorio>;
  progresso: Progresso;
  preferencias: Preferencias;
  contraOBot: MinhasPartidas;
  sons: Sons;
  aoVoltar(): void;
}

/** "Jogar com treinador": uma partida inteira contra o bot, com um aviso antes de cada asneira grave. */
export function ecraJogar(comum: PedidoDeJogar): Ecra {
  const { repertorios, progresso, aoVoltar } = comum;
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
        el('header', {}, botaoVoltar(aoVoltar), el('h1', {}, 'Jogar com treinador')),
        el(
          'p',
          { className: 'lado' },
          'Uma partida contra o bot. Se fores perder uma peça ou levar mate, o treinador avisa-te antes, e podes mudar.',
        ),
        el(
          'div',
          { className: 'itens' },
          deLado('De brancas', 'Jogas primeiro.', () => 'brancas'),
          deLado('De pretas', 'O bot joga primeiro.', () => 'pretas'),
          deLado('Tanto faz', 'Escolhe a app.', () => (Math.random() < 0.5 ? 'brancas' : 'pretas')),
        ),
        escolhaDeElo(progresso),
      ),
    };
  }

  const partida = (cor: Cor): Ecra =>
    ecraPartida({
      ...comum,
      jogo: new Jogo(),
      teoria: teoriaLivre(repertorios, cor),
      seguinte: { nome: 'Nova partida', abrir: escolher },
      comTreinador: true,
      comeco: 'Jogas tu. Boa sorte!',
    });

  return { elemento, iniciar: escolher, fechar };
}
