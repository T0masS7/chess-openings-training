/**
 * Volta atrás no navegador, em todos os ecrãs que jogam uma partida contra o bot: treinador, realista, depois de uma linha
 * e "Ganha o que estava ganho". O bot responde sempre o mesmo, e as contas são do motor a sério. No fim, vê também se o
 * ícone no tabuleiro e o texto por baixo dizem o mesmo. Precisa do Playwright e de `npm run build` feito antes.
 *   npm run atras [-- pasta para as capturas]
 */
import assert from 'node:assert/strict';
import {
  botDeRespostas, chromium, CHAVE_DAS_PARTIDAS, devices, escolherNivel, iconeETexto, irPara, jogar, servir, type PartidaCerta,
} from './ensaio.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */
const [capturas] = process.argv.slice(2);
const DO_BOT = 'treino-de-aberturas.partidas-bot';
/** O tempo que a app espera para não confundir dois toques com um toque duplo. */
const SEM_SER_DUPLO = 380;

/** Partidas inventadas que param onde se quer: "Ganha o que estava ganho" abre-as na jogada seguinte à última. */
const ganhaEm = (id: string, cor: 'brancas' | 'pretas', lances: string, seguinte: string) => {
  const feitas = lances.split(' ');
  const pontos = [...feitas.map(() => 0), cor === 'brancas' ? 900 : -900, 0];
  return {
    ...{ id, quando: Date.UTC(2026, 11, 1), cor, resultado: 'perdi', lances: `${lances} ${seguinte}` },
    ...{ analise: { pontos, melhores: pontos.map(() => seguinte).join(' ') }, erros: 0, vistos: 0 },
  };
};
const ESPECIAIS = [
  ganhaEm('roque', 'brancas', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', 'e1g1'),
  ganhaEm('passagem', 'brancas', 'e2e4 a7a6 e4e5 d7d5', 'e5d6'),
  ganhaEm('promocao', 'brancas', 'a2a4 b7b5 a4b5 a7a6 b5a6 h7h6 a6a7 h6h5', 'a7b8q'),
  ganhaEm('repeticao', 'pretas', 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1', 'f6g8'),
  ganhaEm('mate', 'brancas', 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6', 'h5f7'),
];

/** Também inventada: ele errou à 2.ª jogada, tu não aproveitaste, e a partida ficou como estava. */
const COM_OPORTUNIDADE = {
  ...{ id: 'oportunidade', quando: Date.UTC(2026, 11, 2), cor: 'brancas', resultado: 'perdi', lances: 'e2e4 e7e5 g1f3 f7f6 f1c4 g8e7' },
  ...{ analise: { pontos: [20, 20, 20, 20, 420, 20, 20], melhores: 'e2e4 e7e5 g1f3 b8c6 f3e5 b8c6 e1g1' }, erros: 1, vistos: 1, oportunidades: 0 },
};

/** Todas as partidas deste ensaio, até onde elas vão. As jogadas do bot só se mudam aqui. */
const PARTIDAS: PartidaCerta[] = [
  ['brancas', 'd2d4 d7d5 c1f4 g8f6 e2e3 e7e6 g1f3 f8d6'],
  // Para quando ele já não chega a responder.
  ['brancas', 'd2d4 d7d5 e2e3 e7e6'],
  // Dar a dama e, já com a partida perdida, um bispo.
  ['brancas', 'e2e4 g8f6 d1g4 f6g4 g1f3 e7e5 f1c4 d7d6 c4a6 b7a6'],
  ['brancas', 'e2e4 g8f6 d1g4 f6g4 g1f3 e7e5 f1c4 d7d6 a2a3 h7h6 b2b3 h6h5'],
  ['brancas', 'e2e4 g8f6 d1g4 f6g4 g1f3 e7e5 f1c4 d7d6 a2a3 h7h6 h1g1 g7g6 d2d3 g6g5'],
  // "Ganha o que estava ganho".
  ['brancas', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1 g8f6', 6],
  ['brancas', 'e2e4 a7a6 e4e5 d7d5 e5d6 c7d6', 4],
  ['brancas', 'a2a4 b7b5 a4b5 a7a6 b5a6 h7h6 a6a7 h6h5 h2h3 h5h4 a7b8r a8b8', 8],
  // Depois da linha.
  ['pretas', 'e2e4 c7c6 f2f4 d7d5 e4e5 c8f5 g1f3 e7e6 d2d4', 6],
];

async function ensaiar(nome: string, opcoes: Record<string, unknown>, partes: string[]): Promise<void> {
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  await botDeRespostas(contexto, PARTIDAS);
  const pagina = await contexto.newPage();
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  await experimentar(nome, pagina, partes).catch(async (erro: Error) => {
    if (capturas) await pagina.screenshot({ path: `${capturas}/falhou-${nome}-${partes[0]}.png` });
    throw new Error([`${nome} (${partes.join(', ')})`, ...falhas].join('\n'), { cause: erro });
  });
  assert.deepEqual(falhas, []);
  await contexto.close();
  console.log(`${nome} (${partes.join(', ')}): certo`);
}

async function experimentar(nome: string, pagina: any, partes: string[]): Promise<void> {
  pagina.setDefaultTimeout(30_000);
  const capturar = async (qual: string) => capturas && (await pagina.waitForTimeout(300), await pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` }));
  const botao = (texto: string | RegExp) => pagina.locator('.barra .botoes button:visible', { hasText: texto });
  const atras = () => botao(/^(Voltar atrás|Jogar a partir daqui)$/);
  const quantas = (): Promise<number> => pagina.locator('.jogadas button').count();
  const lances = (): Promise<string[]> => pagina.locator('.jogadas button').evaluateAll((bs: any[]) => bs.map((b) => b.firstChild.textContent));
  const mensagem = (texto: string | RegExp) => pagina.locator('.mensagem:visible', { hasText: texto }).first().waitFor();
  const tua = () => mensagem(/tua vez|Boa sorte|Estavas a ganhar|Boa decisão/);
  const tocar = async (texto: string | RegExp) => (await pagina.waitForTimeout(SEM_SER_DUPLO), await botao(texto).first().click());
  const botoes = (): Promise<string[]> => pagina.locator('.barra .botoes button:visible').allInnerTexts();
  /** Nunca mais de três, sempre o de voltar atrás em primeiro, e todos dentro do ecrã, na mesma fila. */
  const verBotoes = async (quando: string) => {
    const textos = await botoes();
    assert.ok(textos.length <= 3, `${quando}: ${textos.join(' | ')}`);
    assert.match(textos[0]!, /Voltar atrás|Jogar a partir daqui/, `${quando}: ${textos.join(' | ')}`);
    const caixas = await pagina.locator('.barra .botoes button:visible').evaluateAll((bs: any[]) => bs.map((b) => {
      const { left, right, top, bottom } = b.getBoundingClientRect();
      return { left, right, top, bottom, cabe: b.scrollWidth <= b.clientWidth + 1 };
    }));
    const { width, height } = pagina.viewportSize()!;
    for (const c of caixas) {
      assert.ok(c.left >= 0 && c.right <= width && c.bottom <= height + 1 && c.cabe, `${quando}: um botão não cabe (${textos.join(' | ')})`);
      assert.ok(Math.abs(c.top - caixas[0]!.top) < 2, `${quando}: os botões passaram a duas filas (${textos.join(' | ')})`);
    }
  };
  const haver = (n: number) => pagina.waitForFunction((k: number) => document.querySelectorAll('.jogadas button').length >= k, n);
  /** Joga e espera pela resposta. */
  const jogarE = async (uci: string) => {
    const antes = await quantas();
    await jogar(pagina, uci);
    await haver(antes + 2);
    await tua();
  };
  const desistir = () => pagina.locator('.saidas button', { hasText: 'Desistir' }).click();
  const resumo = () => pagina.locator('.vista-do-resumo .tabela-das-jogadas').waitFor({ timeout: 60_000 });
  /** O resumo ocupa o ecrã todo: para ver o tabuleiro, sai-se dele. */
  const aoTabuleiro = async () => (await tocar('Ver a partida toda'), await pagina.locator('.tabuleiro').waitFor());
  /** Vai a cada jogada e vê se o ícone da casa e o texto por baixo dizem o mesmo. Devolve os textos. */
  const verIcones = async (quando: string, quais: number[]): Promise<string[]> => {
    const textos: string[] = [];
    for (const i of quais) {
      await pagina.locator('.jogadas button').nth(i).click();
      await pagina.waitForTimeout(80);
      const { naCasa, noTexto, texto } = await iconeETexto(pagina);
      assert.ok(naCasa, `${quando}: falta o ícone da jogada ${i + 1}`);
      assert.equal(noTexto, naCasa, `${quando}: na jogada ${i + 1}, o ícone não é o do texto "${texto}"`);
      textos.push(texto);
    }
    return textos;
  };
  /** Carrega em "Voltar atrás" um décimo de segundo depois de haver `n` jogadas: o bot nunca responde tão depressa. */
  const voltarLogo = (n: number) =>
    pagina.evaluate((quantas: number) => {
      const lista = document.querySelector('.jogadas')!;
      const vigia = new MutationObserver(() => {
        if (lista.querySelectorAll('button').length !== quantas) return;
        vigia.disconnect();
        setTimeout(() => (document.querySelector('.barra .botoes button:not([hidden])') as HTMLElement).click(), 100);
      });
      vigia.observe(lista, { childList: true, subtree: true });
    }, n);
  const doBot = (): Promise<any[]> => pagina.evaluate((chave: string) => JSON.parse(localStorage[chave] ?? '{"partidas":[]}').partidas, DO_BOT);
  const erros = (): Promise<any[]> => pagina.evaluate(() => JSON.parse(localStorage['treino-de-aberturas']).errosDasPartidas ?? []);

  await pagina.goto(site.url);
  await escolherNivel(pagina);
  await pagina.waitForTimeout(300);
  await pagina.evaluate(([chave, dados]: string[]) => localStorage.setItem(chave!, dados!), [CHAVE_DAS_PARTIDAS, JSON.stringify({ versao: 1, nome: '', partidas: [...ESPECIAIS, COM_OPORTUNIDADE] })]);
  await pagina.reload();
  await pagina.waitForTimeout(400);

  if (partes.includes('realista')) {
    // 1. O ciclo todo: jogar, voltar, toque duplo, bot a pensar, jogada antiga, desistir, voltar, desistir outra vez.
    await irPara(pagina, { tipo: 'jogar', id: 'realista' });
    await pagina.locator('button:visible', { hasText: 'De brancas' }).click();
    await tua();
    await verBotoes('no começo');
    assert.ok(await atras().isDisabled(), 'sem jogadas, não há para onde voltar');
    await pagina.waitForTimeout(SEM_SER_DUPLO);
    await jogarE('d2d4');
    await jogarE('c1f4');
    assert.deepEqual(await lances(), ['d4', 'd5', 'Bf4', 'Cf6'], 'o bot devia responder o que está marcado');
    await verBotoes('a jogar');
    await capturar('a-jogar');

    // Um toque duplo tira só uma jogada, também com o dedo muito depressa.
    await pagina.waitForTimeout(SEM_SER_DUPLO);
    await atras().dblclick();
    await pagina.waitForTimeout(250);
    assert.equal(await quantas(), 2, 'um toque duplo só tira uma jogada tua');
    await mensagem('Tinhas jogado Bf4.');
    await capturar('nota');
    // E deixar o Enter em baixo também.
    await pagina.waitForTimeout(SEM_SER_DUPLO);
    await jogarE('c1f4');
    await atras().focus();
    await pagina.keyboard.down('Enter');
    for (let i = 0; i < 20; i++) await (pagina.waitForTimeout(40), pagina.keyboard.down('Enter'));
    await pagina.keyboard.up('Enter');
    assert.equal(await quantas(), 2, 'com o Enter em baixo sai uma só');

    // O bot está a pensar: sai só a minha, e ele não joga a seguir.
    await pagina.waitForTimeout(SEM_SER_DUPLO);
    await voltarLogo(3);
    await jogar(pagina, 'e2e3');
    await mensagem('Tinhas jogado e3.');
    await pagina.waitForTimeout(1500);
    assert.equal(await quantas(), 2, 'o bot que estava a pensar já não joga');

    // Uma jogada antiga: joga-se a partir dela.
    for (const uci of ['c1f4', 'e2e3', 'g1f3']) await jogarE(uci);
    const antes = await lances();
    // 1.d4 é das tuas linhas: o ícone e o texto dizem os dois que é da teoria.
    assert.deepEqual(await verIcones('durante a partida', [0]), ['Da teoria: d4']);
    await capturar('teoria');
    await pagina.locator('.jogadas button').nth(3).click();
    await verBotoes('a ver uma jogada antiga');
    assert.equal((await botoes())[0], 'Jogar a partir daqui');
    await capturar('jogada-antiga');
    await tocar('Jogar a partir daqui');
    await mensagem('Tinhas jogado e3.');
    assert.deepEqual(await lances(), antes.slice(0, 4));
    // Depois de uma minha, é o bot que responde.
    await pagina.locator('.jogadas button').nth(2).click();
    await tocar('Jogar a partir daqui');
    await haver(4);
    await tua();
    // Até ao começo.
    for (let i = 2; i > 0; i--) await tocar('Voltar atrás');
    assert.equal(await quantas(), 0);
    assert.ok(await atras().isDisabled());

    // Uma asneira: o botão chama a atenção, sem mudar de tamanho nem dizer a resposta.
    const larguras = () => pagina.locator('.barra .botoes button:visible').evaluateAll((bs: any[]) => bs.map((b) => Math.round(b.getBoundingClientRect().width)));
    const destaque = () => pagina.locator('.barra .botoes .destaque');
    /** Os erros guardam-se quando as contas acabam. */
    const guardou = (jogada: string) =>
      pagina.waitForFunction((qual: string) => JSON.parse(localStorage['treino-de-aberturas']).errosDasPartidas?.some((e: any) => e.jogada === qual), jogada);
    await jogarE('e2e4');
    const semDestaque = await larguras();
    await jogarE('d1g4');
    await destaque().waitFor();
    assert.deepEqual(await larguras(), semDestaque, 'o destaque não mexe nos botões');
    assert.equal(await pagina.locator('.pista:visible').count(), 0, 'a resposta não aparece');
    await capturar('destaque');
    await guardou('d1g4');
    await tocar('Voltar atrás');
    await mensagem('Tinhas jogado Dg4.');
    assert.equal(await destaque().count(), 0, 'a de antes era uma boa jogada');
    await jogarE('d1g4');
    await destaque().waitFor();
    assert.deepEqual((await erros()).map((e) => e.jogada), ['d1g4'], 'repetir o erro não o guarda duas vezes');

    // Desistir, voltar atrás e acabar outra vez: fica uma só partida.
    for (const uci of ['g1f3', 'f1c4', 'c4a6']) await jogarE(uci);
    // Já com a partida perdida, dar mais um bispo não é bom, mas também não é um erro.
    await pagina.locator('.efeito', { hasText: 'Neutra: Ba6' }).waitFor();
    assert.equal(await destaque().count(), 0, 'uma jogada neutra não chama a atenção');
    await verIcones('já perdida', [8]);
    await capturar('neutra');
    await pagina.locator('.navegacao button').last().click();
    await desistir();
    await resumo();
    await aoTabuleiro();
    await verBotoes('no fim');
    await capturar('fim');
    const [primeira, ...mais] = await doBot();
    assert.equal(mais.length, 0);
    assert.ok(primeira.analise);
    assert.equal(primeira.erros, 1, 'a jogada neutra não conta como erro');
    const falhasDoDia = () => pagina.evaluate(() => (Object.values(JSON.parse(localStorage['treino-de-aberturas']).dias).at(-1) as any)[4]);
    const contadas = await falhasDoDia();
    assert.equal(contadas.partidas, 1);
    // Agora também se veem os ícones das jogadas dele.
    const textos = await verIcones('no fim', primeira.lances.split(' ').map((_: string, i: number) => i));
    assert.match(textos[2]!, /^Erro grave: Dg4/);
    assert.match(textos[8]!, /^Neutra: Ba6/);
    await pagina.locator('.jogadas button').nth(8).click();
    await mensagem('Neutra: 5.Ba6.');
    assert.equal(await botao('Porquê?').count(), 1, 'uma jogada neutra também tem "Porquê?"');
    await capturar('neutra-no-fim');
    await pagina.locator('.navegacao button').last().click();
    await tocar('Voltar atrás');
    await mensagem('Tinhas jogado Ba6.');
    assert.equal(await pagina.locator('.com-resumo, .no-resumo, .para-o-resumo:visible').count(), 0, 'o resumo saiu');
    assert.equal(await pagina.locator('.jogadas .sinal').count(), 0, 'e os ícones também');
    assert.equal(await pagina.locator('.pista:visible').count(), 0);
    await verBotoes('depois de voltar do fim');
    // Ao tocar nas jogadas, as sequências do "Porquê?" ficam guardadas: só isso é que muda.
    const semSequencias = ({ analise: { sequencias: _, ...analise }, ...resto }: any) => ({ ...resto, analise });
    assert.deepEqual((await doBot()).map(semSequencias), [semSequencias(primeira)], 'enquanto não acabares outra vez, fica a antiga');
    await jogarE('a2a3');
    await jogarE('b2b3');
    await desistir();
    await resumo();
    const [segunda, ...outras] = await doBot();
    assert.equal(outras.length, 0, 'a partida guardada é substituída');
    assert.equal(segunda.id, primeira.id);
    assert.equal(segunda.comAjuda, true);
    assert.notEqual(segunda.lances, primeira.lances);
    assert.equal(segunda.analise.pontos.length, segunda.lances.split(' ').length + 1);
    assert.equal((await falhasDoDia()).partidas, 1, 'o diário conta uma só partida');
    assert.ok((await pagina.locator('.numeros-do-resumo').innerText()).includes('Com ajuda: não conta.'));

    // Também se volta atrás a partir do resumo.
    await pagina.locator('.vista-do-resumo button', { hasText: 'Voltar atrás e continuar a jogar' }).click();
    assert.equal(await pagina.locator('.no-resumo').count(), 0);
    // E com ele a meio: cancela-se, e joga-se na mesma.
    await jogarE('h1g1');
    await desistir();
    await pagina.locator('progress').waitFor();
    await aoTabuleiro();
    await tocar('Voltar atrás');
    assert.equal(await pagina.locator('progress:visible').count(), 0);
    // E a partida continua.
    await jogarE('h1g1');
    await jogarE('d2d3');
    // Sair e voltar às minhas partidas: está lá uma.
    await irPara(pagina, { tipo: 'partidas' });
    assert.equal(await pagina.locator('.item', { hasText: 'contra o bot de' }).count(), 1);
  }

  if (partes.includes('especiais')) {
    // 2. Roque, en passant, promoção, repetição e mate, em "Ganha o que estava ganho".
    const abrir = async (id: string) => {
      await irPara(pagina, { tipo: 'ganho', id });
      await mensagem('Estavas a ganhar aqui.');
      await pagina.waitForTimeout(SEM_SER_DUPLO);
      assert.ok(await atras().isDisabled(), `${id}: não se tiram as jogadas que já vinham feitas`);
    };
    const pecas = (): Promise<string[]> =>
      pagina.evaluate(() => [...document.querySelectorAll('.tabuleiro cg-board piece')].map((p) => `${p.className.replace(' anim', '')} ${(p as HTMLElement).style.transform}`).sort());
    for (const [id, uci, san] of [['roque', 'e1g1', 'O-O'], ['passagem', 'e5d6', 'exd6']] as const) {
      await abrir(id);
      const antes = [await lances(), await pecas()];
      await jogarE(uci);
      await tocar('Voltar atrás');
      await mensagem(`Tinhas jogado ${san}.`);
      await pagina.waitForTimeout(400);
      assert.deepEqual([await lances(), await pecas()], antes, `${id}: o tabuleiro ficou como estava`);
      await jogarE(uci);
      assert.equal((await lances()).at(-2), san, `${id}: pode-se repetir`);
    }
    // Promoção: voltar atrás com a escolha da peça aberta, e depois de escolher.
    await abrir('promocao');
    const escolha = pagina.locator('.promocao button:visible');
    await jogarE('h2h3');
    const antesDaPromocao = await lances();
    await jogar(pagina, 'a7b8');
    await escolha.first().waitFor();
    await tocar('Voltar atrás');
    await mensagem('Tinhas jogado h3.');
    assert.equal(await escolha.count(), 0, 'a escolha da peça fechou-se');
    await jogarE('h2h3');
    await jogar(pagina, 'a7b8');
    await pagina.locator('.promocao button[title="Torre"]').click();
    await haver(antesDaPromocao.length + 2);
    await tua();
    assert.equal((await lances()).at(-2), 'axb8=T');
    await tocar('Voltar atrás');
    await mensagem('Tinhas jogado axb8=T.');
    assert.deepEqual(await lances(), antesDaPromocao);
    // Repetição e mate: acabou, e volta-se na mesma. Só sai a minha.
    for (const [id, uci, fim, san] of [['repeticao', 'f6g8', 'Empate por repetição', 'Cg8'], ['mate', 'h5f7', 'Xeque-mate! Ganhaste.', 'Dxf7#']] as const) {
      await abrir(id);
      const antes = await lances();
      await jogar(pagina, uci);
      await mensagem(fim);
      await verBotoes(`${id}, no fim`);
      await tocar('Voltar atrás');
      await mensagem(`Tinhas jogado ${san}.`);
      assert.deepEqual(await lances(), antes);
      assert.ok(await atras().isDisabled());
      await jogar(pagina, uci);
      await mensagem(fim);
    }
    // Ganhaste à primeira, sem ajuda. Ganhar outra vez depois de voltar atrás não soma.
    const recorde = await pagina.evaluate(() => JSON.parse(localStorage['treino-de-aberturas']).recordes);
    assert.equal(recorde['ganho-mate'], 1);
    assert.equal(recorde['ganho-repeticao'], undefined);

    // Rever uma partida: o resumo sabe que foi uma oportunidade perdida, e o texto e o gráfico têm de dizer o mesmo.
    await irPara(pagina, { tipo: 'partida', id: COM_OPORTUNIDADE.id });
    await resumo();
    await aoTabuleiro();
    const textos = await verIcones('a rever', COM_OPORTUNIDADE.lances.split(' ').map((_, i) => i));
    const perdidas = textos.filter((texto) => texto.startsWith('Oportunidade perdida')).length;
    assert.ok(perdidas > 0, textos.join(', '));
    assert.equal(await pagina.locator('.painel .grafico .ponto.oportunidade').count(), perdidas);
    await capturar('rever');
  }

  if (partes.includes('treinador')) {
    // 3. O treinador avisa: "Voltar atrás" muda de jogada, e o erro que não chegaste a fazer não se guarda.
    await irPara(pagina, { tipo: 'jogar' });
    await pagina.locator('button:visible', { hasText: 'De brancas' }).click();
    await tua();
    await pagina.waitForTimeout(SEM_SER_DUPLO);
    await jogarE('e2e4');
    const feitas = await lances();
    assert.deepEqual(feitas, ['e4', 'Cf6']);
    // O cavalo come a dama.
    await jogar(pagina, 'd1g4');
    await botao('Jogar assim').waitFor();
    await verBotoes('com o aviso do treinador');
    assert.equal(await pagina.locator('.barra .botoes .destaque').count(), 1);
    await capturar('treinador');
    const antes = (await erros()).length;
    await tocar('Voltar atrás');
    await mensagem(/Boa decisão.*Tinhas jogado Dg4/s);
    await capturar('treinador-voltou');
    assert.deepEqual(await lances(), feitas);
    await pagina.waitForTimeout(1200);
    assert.equal((await erros()).length, antes, 'uma jogada que mudaste a tempo não é um erro');

    // 4. Depois de uma linha: só se volta até onde ela acabou.
    await pagina.evaluate(([chave, linha]: string[]) => {
      const progresso = JSON.parse(localStorage.getItem(chave!)!);
      localStorage.setItem(chave!, JSON.stringify({ ...progresso, linhas: { [linha!]: { vezes: 1, erros: 0, ajudas: 0, seguidas: 1, dificuldade: 0.5 } } }));
    }, ['treino-de-aberturas', 'Caro-Kann/e2e4 c7c6 f2f4 d7d5 e4e5 c8f5']);
    await pagina.reload();
    await pagina.waitForTimeout(400);
    await irPara(pagina, { tipo: 'treino', origem: { abertura: 'Caro-Kann', variante: 'Contra 2.f4', linha: 'Caro-Kann/e2e4 c7c6 f2f4 d7d5 e4e5 c8f5' } });
    for (const [i, uci] of ['c7c6', 'd7d5', 'c8f5'].entries()) {
      await pagina.waitForFunction((n: number) => document.querySelectorAll('.jogadas button').length === n, 2 * i + 1);
      await pagina.waitForTimeout(500);
      await jogar(pagina, uci);
    }
    await pagina.locator('button:visible', { hasText: /^Continuar/ }).first().click();
    await haver(7);
    await tua();
    await verBotoes('depois de uma linha');
    assert.ok(await atras().isDisabled(), 'as jogadas da linha não saem');
    await pagina.locator('.jogadas button').nth(1).click();
    assert.ok(await atras().isDisabled(), 'nem se joga a partir do meio dela');
    await pagina.locator('.navegacao button').last().click();
    await jogarE('e7e6');
    await tocar('Voltar atrás');
    await mensagem('Tinhas jogado e6.');
    assert.equal(await quantas(), 7);
    assert.equal(await pagina.locator('.saidas button:visible', { hasText: /Repetir a linha|Próxima linha/ }).count(), 1);
    await capturar('depois-da-linha');
  }

}

const site = await servir('dist');
const navegador = await chromium.launch();
const PC = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: capturas ? 2 : 1 };
const TELEMOVEL = { ...devices['iPhone 13'], defaultBrowserType: undefined };
const resultados = await Promise.allSettled([
  ensaiar('telemovel', TELEMOVEL, ['realista']),
  ensaiar('telemovel', TELEMOVEL, ['especiais', 'treinador']),
  ensaiar('pc', PC, ['realista']),
  ensaiar('pc', PC, ['especiais', 'treinador']),
]);
await navegador.close();
site.fechar();
for (const r of resultados) if (r.status === 'rejected') console.error(r.reason);
if (resultados.some((r) => r.status === 'rejected')) process.exit(1);
console.log('Voltar atrás: tudo certo.');
