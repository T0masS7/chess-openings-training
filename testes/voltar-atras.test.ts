import { describe, expect, it } from 'vitest';
import { MinhasPartidas } from '../src/partidas/minhas-partidas.ts';
import type { PartidaGuardada } from '../src/partidas/partida-guardada.ts';
import { Revisao } from '../src/partidas/revisao.ts';
import { reporAnalise } from '../src/partidas/analisar.ts';
import { nomeDoDia } from '../src/progresso/diario.ts';
import { Progresso, type Armazem } from '../src/progresso/progresso.ts';
import { resumoDaSemana } from '../src/progresso/semana.ts';
import { Jogo, type Cor } from '../src/regras/jogo.ts';
import { ErrosDaPartida } from '../src/treino/erros-da-partida.ts';
import { Partida } from '../src/treino/partida.ts';
import { jogadasAvaliadas } from '../src/vantagem/efeito.ts';
import { MeuNivel } from '../src/partidas/meu-nivel.ts';

function emMemoria(): Armazem {
  const textos = new Map<string, string>();
  return { ler: (c) => textos.get(c) ?? null, gravar: (c, t) => void textos.set(c, t) };
}
function partida(cor: Cor, texto: string, fen?: string): Partida {
  const jogo = new Jogo(fen);
  for (const san of texto.split(' ').filter(Boolean)) if (!jogo.jogarSan(san)) throw new Error(`${san} não é legal.`);
  return new Partida(jogo, cor);
}
const jogadas = ({ jogo }: Partida) => jogo.historico.map((l) => l.san).join(' ');
/** O que o botão faz: volta até onde deve, e diz o que saiu. */
function voltar(p: Partida, desde = 0): string | null {
  const ate = p.antesDaTuaUltima(desde);
  return ate === null ? null : (p.recuarAte(ate)?.san ?? '');
}

describe('voltar atrás', () => {
  it('tira a resposta do bot e a tua, até ao começo', () => {
    const p = partida('brancas', 'e4 e5 Nf3 Nc6 Bc4 Bc5');
    expect([voltar(p), jogadas(p), p.estado]).toEqual(['Bc4', 'e4 e5 Nf3 Nc6', 'vez-do-utilizador']);
    expect([voltar(p), jogadas(p)]).toEqual(['Nf3', 'e4 e5']);
    expect([voltar(p), jogadas(p)]).toEqual(['e4', '']);
    expect(voltar(p)).toBeNull();
  });

  it('com o bot a pensar, sai só a tua', () => {
    const p = partida('brancas', 'e4 e5 Nf3');
    expect(p.estado).toBe('vez-do-bot');
    expect([voltar(p), jogadas(p)]).toEqual(['Nf3', 'e4 e5']);
  });

  it('de pretas, a primeira jogada do bot fica', () => {
    const p = partida('pretas', 'e4 c6 d4');
    expect([voltar(p), jogadas(p), p.estado]).toEqual(['c6', 'e4', 'vez-do-utilizador']);
    expect(voltar(p)).toBeNull();
  });

  it('não mexe nas jogadas que já vinham da linha', () => {
    const p = partida('brancas', 'd4 d5 Bf4 Nf6 e3 e6');
    expect(voltar(p, 6)).toBeNull();
    p.jogo.jogarSan('Nf3');
    p.jogo.jogarSan('Bd6');
    expect([voltar(p, 6), jogadas(p)]).toEqual(['Nf3', 'd4 d5 Bf4 Nf6 e3 e6']);
    expect(voltar(p, 6)).toBeNull();
  });

  it('depois de dares mate sai só a tua, e de levares mate saem as duas', () => {
    const dei = partida('brancas', 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7');
    expect(dei.estado).toBe('acabou');
    expect([voltar(dei), dei.estado, jogadas(dei)]).toEqual(['Qxf7#', 'vez-do-utilizador', 'e4 e5 Bc4 Nc6 Qh5 Nf6']);
    const levei = partida('pretas', 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7');
    expect([voltar(levei), levei.estado]).toEqual(['Nf6', 'vez-do-utilizador']);
  });

  it('roque, en passant, promoção e repetição', () => {
    const roque = partida('brancas', 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6');
    expect(voltar(roque)).toBe('O-O');
    expect(roque.jogar('e1', 'g1')?.san).toBe('O-O');

    const passagem = partida('brancas', 'e4 Nf6 e5 d5 exd6 exd6');
    expect(voltar(passagem)).toBe('exd6');
    expect(passagem.jogar('e5', 'd6')?.san).toBe('exd6');
    // Uma jogada depois, já não se pode.
    const tarde = partida('brancas', 'e4 Nf6 e5 d5 Nf3 Nc6 d4 a6');
    expect([voltar(tarde), tarde.jogar('e5', 'd6')]).toEqual(['d4', null]);

    const promocao = partida('brancas', 'bxa8=N Kd7', 'r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1');
    expect(voltar(promocao)).toBe('bxa8=N');
    expect(promocao.jogar('b7', 'a8', 'q')?.san).toBe('bxa8=Q+');

    const repeticao = partida('pretas', 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8');
    expect(repeticao.fim?.motivo).toBe('repeticao');
    expect([voltar(repeticao), repeticao.fim]).toEqual(['Ng8', null]);
    // A mesma jogada volta a empatar: as posições de trás continuam a contar.
    expect([repeticao.jogar('f6', 'g8')?.san, repeticao.fim?.motivo]).toEqual(['Ng8', 'repeticao']);
  });

  it('jogar a partir de uma jogada antiga diz a tua jogada que saiu', () => {
    const p = partida('brancas', 'e4 e5 Nf3 Nc6 Bc4 Bc5');
    // A seguir à jogada do bot: a tua era a primeira a sair.
    expect(p.recuarAte(2)).toEqual({ san: 'Nf3', chave: p.jogo.chave });
    const q = partida('brancas', 'e4 e5 Nf3 Nc6 Bc4 Bc5');
    // A seguir a uma tua: responde o bot, que pode jogar outra coisa.
    expect(q.recuarAte(3)?.san).toBe('Bc4');
    expect([jogadas(q), q.estado]).toEqual(['e4 e5 Nf3', 'vez-do-bot']);
    const fim = partida('brancas', 'e4 e5 Nf3');
    expect(fim.recuarAte(3)).toBeNull();
  });
});

describe('o que fica guardado', () => {
  /** De brancas: 1.e4 e5 2.Rei e2, um erro grave. */
  const vantagens = [30, 20, 30, -300, -300].map((pontos) => ({ pontos }));
  const avaliar = (jogo: Jogo) => jogadasAvaliadas(jogo, 'brancas', vantagens, () => false);

  it('o mesmo erro entra uma só vez, mesmo que o repitas', () => {
    const lista: string[] = [];
    const erros = new ErrosDaPartida({ guardarErro: ({ jogada }) => void lista.push(jogada) });
    const p = partida('brancas', 'e4 e5 Ke2 Nc6');
    for (const chave of p.jogo.chaves) erros.confirmar(chave);
    erros.guardar(p.jogo, avaliar(p.jogo));
    voltar(p);
    p.jogo.jogarSan('Ke2');
    p.jogo.jogarSan('Nc6');
    erros.guardar(p.jogo, avaliar(p.jogo));
    expect([lista, erros.quantos]).toEqual([['e1e2'], 1]);
  });

  it('outra jogada errada com o mesmo número também se guarda', () => {
    const lista: string[] = [];
    const erros = new ErrosDaPartida({ guardarErro: ({ jogada }) => void lista.push(jogada) });
    const p = partida('brancas', 'e4 e5 Ke2 Nc6');
    for (const chave of p.jogo.chaves) erros.confirmar(chave);
    erros.guardar(p.jogo, avaliar(p.jogo));
    voltar(p);
    for (const san of ['Qh5', 'Nf6']) p.jogo.jogarSan(san);
    for (const chave of p.jogo.chaves) erros.confirmar(chave);
    erros.guardar(p.jogo, avaliar(p.jogo));
    expect(lista).toEqual(['e1e2', 'd1h5']);
  });

  it('voltar atrás antes de as contas acabarem não perde o erro', () => {
    const lista: string[] = [];
    const erros = new ErrosDaPartida({ guardarErro: ({ jogada }) => void lista.push(jogada) });
    const p = partida('brancas', 'e4 e5 Ke2 Nc6');
    const feito = p.jogo.copia();
    voltar(p);
    erros.guardar(feito, avaliar(feito));
    expect(lista).toEqual([]);
    for (const chave of feito.chaves) erros.confirmar(chave);
    erros.guardar(feito, avaliar(feito));
    expect(lista).toEqual(['e1e2']);
  });

  it('o que o resumo já viu não volta a entrar', () => {
    const lista: string[] = [];
    const erros = new ErrosDaPartida({ guardarErro: ({ jogada }) => void lista.push(jogada) });
    const { jogo } = partida('brancas', 'e4 e5 Ke2 Nc6');
    for (const chave of jogo.chaves) erros.confirmar(chave);
    erros.jaVistas(jogo);
    erros.guardar(jogo, avaliar(jogo));
    expect([lista, erros.quantos]).toEqual([[], 0]);
  });

  const guardada = (id: string, quando: number, mais: Partial<PartidaGuardada> = {}): PartidaGuardada => ({
    ...{ id, quando, cor: 'brancas', resultado: 'perdi', lances: 'e2e4 e7e5 e1e2 b8c6' },
    ...mais,
  });

  it('a partida nova fica no lugar da antiga, sem a análise dela', () => {
    const armazem = emMemoria();
    const minhas = MinhasPartidas.contraOBot(armazem);
    const analise = { pontos: [30, 20, 30, -300, -300], melhores: 'e2e4 e7e5 g1f3 b8c6 g1f3' };
    minhas.substituir(guardada('a', 10));
    minhas.substituir(guardada('b', 20));
    minhas.atualizar('a', { analise, erros: 1, vistos: 0 });
    const nova = guardada('a', 30, { resultado: 'ganhei', lances: 'e2e4 e7e5 g1f3 b8c6', comAjuda: true });
    expect(minhas.substituir(nova)).toBe(true);
    expect(MinhasPartidas.contraOBot(armazem).todas).toEqual([nova, guardada('b', 20)]);
  });

  it('sem espaço, fica a antiga', () => {
    const armazem = emMemoria();
    const minhas = MinhasPartidas.contraOBot(armazem);
    minhas.substituir(guardada('a', 10));
    armazem.gravar = () => {
      throw new Error('cheio');
    };
    expect(minhas.substituir(guardada('a', 30))).toBe(false);
    expect(minhas.todas).toEqual([guardada('a', 10)]);
  });

  it('o diário conta a partida e cada erro uma só vez', () => {
    const progresso = new Progresso(emMemoria());
    const quando = new Date(2026, 11, 20, 12).getTime();
    const analise = { pontos: [30, 20, 30, -300, -300], melhores: 'e2e4 e7e5 g1f3 b8c6 g1f3' };
    const contados = new Set<string>();
    const acabar = (lances: string, pontos = analise.pontos) => {
      const partida = guardada('a', quando, { lances });
      const jogo = new Jogo();
      for (const uci of lances.split(' ')) jogo.jogarUci(uci);
      const daPartida = { ...analise, pontos };
      const avaliacoes = reporAnalise(jogo, daPartida);
      new Revisao({ partida, avaliacoes, doRepertorio: () => false, minhas: { atualizar: () => {} }, progresso }).guardar(daPartida, contados);
    };
    const falhas = () => progresso.diario.get(nomeDoDia(quando))?.falhas;
    acabar('e2e4 e7e5 e1e2 b8c6');
    expect(falhas()).toEqual({ partidas: 1, outra: 1 });
    acabar('e2e4 e7e5 e1e2 b8c6');
    expect(falhas()).toEqual({ partidas: 1, outra: 1 });
    expect(progresso.errosGuardados.total).toBe(1);
    // Outro erro, no mesmo sítio.
    acabar('e2e4 e7e5 d1g4 b8c6');
    expect(falhas()).toEqual({ partidas: 1, outra: 2 });
    expect(progresso.errosGuardados.total).toBe(1);
  });
});

describe('uma partida com ajuda', () => {
  const lances = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1 g8f6';
  const analise = { pontos: Array<number>(9).fill(20), melhores: lances.concat(' d2d3') };
  const agora = new Date(2026, 11, 20, 12).getTime();
  const DIA = 24 * 60 * 60 * 1000;
  const comPrecisao = (id: string, dias: number, pontos: number[], comAjuda?: true): PartidaGuardada => ({
    ...{ id, quando: agora - dias * DIA, cor: 'brancas', resultado: 'ganhei', lances, analise: { ...analise, pontos } },
    ...(comAjuda && { comAjuda }),
  });

  it('não entra na precisão média da semana', async () => {
    // Um pouco pior em cada jogada, sem erros graves: a precisão desce.
    const fraca = [20, -60, -60, -140, -140, -220, -220, -300, -300];
    const boas = (de: number) => [0, 1, 2].map((i) => comPrecisao(`p${de + i}`, de, analise.pontos));
    const mas = (dias: number, comAjuda?: true) => [0, 1, 2].map((i) => comPrecisao(`m${dias}${i}${comAjuda}`, dias, fraca, comAjuda));
    const semana = (partidas: PartidaGuardada[]) =>
      resumoDaSemana({ partidas, diario: new Map(), nivelDosPuzzles: 600, doRepertorio: () => false, agora });
    const subiu = await semana([...boas(1), ...mas(9)]);
    expect(subiu.melhorou).toMatch(/precisão subiu/);
    // As fracas foram com ajuda: a média de antes fica sem partidas, e não se compara.
    expect((await semana([...boas(1), ...mas(9, true)])).melhorou).not.toMatch(/precisão subiu/);
  });

  it('não dá rating', () => {
    const muitas = Array.from({ length: 20 }, () => 'g1f3 b8c6 f3g1 c6b8').join(' ');
    const partida: PartidaGuardada = {
      ...{ id: 'r', quando: agora, cor: 'brancas', resultado: 'empatei', lances: muitas },
      analise: { pontos: Array<number>(81).fill(20), melhores: Array(81).fill('e2e4').join(' ') },
    };
    const meuNivel = new MeuNivel({ importadas: () => [], contraOBot: () => [], escolhido: () => 400, doRepertorio: () => false });
    expect(meuNivel.jogado(partida)).not.toBeNull();
    expect(meuNivel.jogado({ ...partida, comAjuda: true })).toBeNull();
  });
});
