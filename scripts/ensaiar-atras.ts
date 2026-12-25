/**
 * Volta atrás no navegador, com o motor a sério, em todos os ecrãs que jogam uma partida contra o bot: treinador,
 * realista, depois de uma linha e "Ganha o que estava ganho". Precisa do Playwright e de `npm run build` feito antes.
 *   npm run atras [-- pasta para as capturas]
 */
import assert from 'node:assert/strict';
import { chromium, CHAVE_DAS_PARTIDAS, devices, escolherNivel, irPara, jogar, servir } from './ensaio.ts';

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

async function ensaiar(nome: string, opcoes: Record<string, unknown>, partes: string[]): Promise<void> {
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  const pagina = await contexto.newPage();
  await experimentar(nome, pagina, partes).catch(async (erro: Error) => {
    if (capturas) await pagina.screenshot({ path: `${capturas}/falhou-${nome}-${partes[0]}.png` });
    throw erro;
  });
  await contexto.close();
  console.log(`${nome} (${partes.join(', ')}): certo`);
}

async function experimentar(nome: string, pagina: any, partes: string[]): Promise<void> {
  pagina.setDefaultTimeout(30_000);
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  const capturar = async (qual: string) => capturas && (await pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` }));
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
  /** Joga e espera pela resposta. Com treinador, joga assim mesmo. */
  const jogarE = async (uci: string) => {
    const antes = await quantas();
    await jogar(pagina, uci);
    await pagina.waitForFunction((n: number) => document.querySelectorAll('.jogadas button').length > n, antes, { timeout: 3000 });
    await resposta(antes);
  };
  const resposta = async (antes: number) => {
    await Promise.race([pagina.waitForFunction((n: number) => document.querySelectorAll('.jogadas button').length >= n + 2, antes), botao('Jogar assim').waitFor()]);
    if (await botao('Jogar assim').isVisible()) {
      await tocar('Jogar assim');
      await pagina.waitForFunction((n: number) => document.querySelectorAll('.jogadas button').length >= n + 2, antes);
    }
    await tua();
  };
  /** Conforme o que o bot jogou, uma jogada marcada antes podia ser ilegal: experimenta casas até uma servir. */
  const jogarAlguma = async () => {
    const antes = await quantas();
    const caixa = await pagina.locator('.tabuleiro cg-board').boundingBox();
    for (let casa = 63; casa >= 0; casa--) {
      await pagina.mouse.click(caixa.x + (((casa % 8) + 0.5) * caixa.width) / 8, caixa.y + ((Math.floor(casa / 8) + 0.5) * caixa.height) / 8);
      const alvo: { x: number; y: number } | null = await pagina.evaluate(() => {
        const r = document.querySelector('.tabuleiro square.move-dest')?.getBoundingClientRect();
        return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      });
      if (!alvo) continue;
      await pagina.mouse.click(alvo.x, alvo.y);
      await pagina.waitForTimeout(100);
      if ((await quantas()) > antes) return resposta(antes);
    }
    assert.fail('não consegui fazer nenhuma jogada');
  };
  const minhaUltima = async () => (await lances()).filter((_, i) => i % 2 === 0).at(-1)!;
  /** Carrega em "Voltar atrás" um décimo de segundo depois de haver `n` jogadas: o bot nunca responde tão depressa. */
  const voltarLogo = (n: number) =>
    pagina.evaluate((quantas: number) => {
      const lista = document.querySelector('.jogadas')!;
      const vigia = new MutationObserver(() => {
        if (lista.querySelectorAll('button').length !== quantas) return;
        vigia.disconnect();
        setTimeout(() => (document.querySelector('.barra .botoes button') as HTMLElement).click(), 100);
      });
      vigia.observe(lista, { childList: true, subtree: true });
    }, n);
  const doBot = (): Promise<any[]> => pagina.evaluate((chave: string) => JSON.parse(localStorage[chave] ?? '{"partidas":[]}').partidas, DO_BOT);
  const erros = (): Promise<any[]> => pagina.evaluate(() => JSON.parse(localStorage['treino-de-aberturas']).errosDasPartidas ?? []);

  await pagina.goto(site.url);
  await escolherNivel(pagina);
  await pagina.waitForTimeout(300);
  await pagina.evaluate(([chave, dados]: string[]) => localStorage.setItem(chave!, dados!), [CHAVE_DAS_PARTIDAS, JSON.stringify({ versao: 1, nome: '', partidas: ESPECIAIS })]);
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
    await pagina.waitForFunction(() => document.querySelectorAll('.jogadas button').length === 4);
    await tua();
    // Até ao começo.
    for (let i = 2; i > 0; i--) await tocar('Voltar atrás');
    assert.equal(await quantas(), 0);
    assert.ok(await atras().isDisabled());

    // Uma asneira: o botão chama a atenção, sem mudar de tamanho nem dizer a resposta.
    const larguras = () => pagina.locator('.barra .botoes button:visible').evaluateAll((bs: any[]) => bs.map((b) => Math.round(b.getBoundingClientRect().width)));
    await jogarE('e2e4');
    const semDestaque = await larguras();
    await jogarE('e1e2');
    await jogarE('e2d3');
    await pagina.waitForTimeout(1500);
    await pagina.locator('.barra .botoes .destaque').waitFor();
    assert.deepEqual(await larguras(), semDestaque, 'o destaque não mexe nos botões');
    assert.equal(await pagina.locator('.pista:visible').count(), 0, 'a resposta não aparece');
    await capturar('destaque');
    const guardados = (await erros()).filter((e) => e.jogada === 'e2d3').length;
    assert.equal(guardados, 1, 'o erro ficou guardado');
    await tocar('Voltar atrás');
    await mensagem('Tinhas jogado Rd3.');
    assert.equal(await pagina.locator('.barra .botoes .destaque').count(), 1, 'a de antes também era um erro');
    await jogarE('e2d3');
    await pagina.waitForTimeout(1200);
    assert.equal((await erros()).filter((e) => e.jogada === 'e2d3').length, 1, 'repetir o erro não o guarda duas vezes');

    // Desistir, voltar atrás e acabar outra vez: fica uma só partida.
    for (let i = 0; i < 3; i++) await jogarAlguma();
    const ultima = await minhaUltima();
    await pagina.locator('.saidas button', { hasText: 'Desistir' }).click();
    await pagina.locator('.com-resumo').waitFor({ timeout: 60_000 });
    await verBotoes('no fim');
    await capturar('fim');
    const [primeira, ...mais] = await doBot();
    assert.equal(mais.length, 0);
    assert.ok(primeira.analise);
    const falhasDoDia = () => pagina.evaluate(() => (Object.values(JSON.parse(localStorage['treino-de-aberturas']).dias).at(-1) as any)[4]);
    const contadas = await falhasDoDia();
    assert.equal(contadas.partidas, 1);
    await tocar('Voltar atrás');
    await mensagem(`Tinhas jogado ${ultima}.`);
    assert.equal(await pagina.locator('.com-resumo, .resumo-da-partida:visible').count(), 0, 'o resumo saiu');
    assert.equal(await pagina.locator('.jogadas .sinal').count(), 0, 'e os ícones também');
    assert.equal(await pagina.locator('.pista:visible').count(), 0);
    await verBotoes('depois de voltar do fim');
    assert.deepEqual(await doBot(), [primeira], 'enquanto não acabares outra vez, fica a antiga');
    await jogarAlguma();
    await jogarAlguma();
    await pagina.locator('.saidas button', { hasText: 'Desistir' }).click();
    await pagina.locator('.com-resumo').waitFor({ timeout: 60_000 });
    const [segunda, ...outras] = await doBot();
    assert.equal(outras.length, 0, 'a partida guardada é substituída');
    assert.equal(segunda.id, primeira.id);
    assert.equal(segunda.comAjuda, true);
    assert.notEqual(segunda.lances, primeira.lances);
    assert.equal(segunda.analise.pontos.length, segunda.lances.split(' ').length + 1);
    assert.equal((await falhasDoDia()).partidas, 1, 'o diário conta uma só partida');
    assert.ok((await pagina.locator('.resumo-da-partida').innerText()).includes('Sem rating nesta partida: jogaste com ajuda'));

    // Voltar atrás com o resumo a meio: cancela-o e joga-se na mesma.
    await tocar('Voltar atrás');
    await jogarAlguma();
    await pagina.locator('.saidas button', { hasText: 'Desistir' }).click();
    await pagina.locator('progress').waitFor();
    await tocar('Voltar atrás');
    assert.equal(await pagina.locator('progress:visible').count(), 0);
    await jogarAlguma();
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
    // O bot pode fugir com o cavalo: nesse caso, volta-se atrás e tenta-se outra vez.
    for (let vez = 0; vez < 15 && (await escolha.count()) === 0; vez++) {
      if (vez > 0) await tocar('Voltar atrás');
      await jogarE('h2h3');
      await jogar(pagina, 'a7b8');
      await pagina.waitForTimeout(300);
    }
    if ((await escolha.count()) > 0) {
      await tocar('Voltar atrás');
      await mensagem('Tinhas jogado h3.');
      assert.equal(await escolha.count(), 0, 'a escolha da peça fechou-se');
      const antes = await lances();
      await jogar(pagina, 'a7b8');
      await escolha.nth(1).click();
      await pagina.waitForFunction((n: number) => document.querySelectorAll('.jogadas button').length >= n + 2, antes.length);
      await tua();
      assert.match((await lances()).at(-2)!, /^axb8=/);
      await tocar('Voltar atrás');
      await mensagem(/Tinhas jogado axb8=/);
      assert.deepEqual(await lances(), antes);
    } else assert.fail('a escolha da peça não apareceu');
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
  }

  if (partes.includes('treinador')) {
    // 3. O treinador avisa: "Voltar atrás" muda de jogada, e o erro que não chegaste a fazer não se guarda.
    await irPara(pagina, { tipo: 'jogar' });
    await pagina.locator('button:visible', { hasText: 'De brancas' }).click();
    await tua();
    await pagina.waitForTimeout(SEM_SER_DUPLO);
    await jogarE('e2e4');
    let feitas = await lances();
    // Dar a dama ou um bispo: conforme o que o bot jogou, alguma destas é uma asneira.
    const casas = ['d1g4', 'd1h5', 'f1a6', 'f1b5', 'd1f3', 'f1c4', 'c1h6', 'c1g5', 'd1d4', 'd1d5', 'd1d6'];
    let avisou = false;
    for (const uci of [...casas, 'd2d3', ...casas, 'b1c3', ...casas]) {
      if (/^d2|^b1/.test(uci)) {
        await jogarE(uci).catch(() => {});
        feitas = await lances();
        continue;
      }
      const n = await quantas();
      await jogar(pagina, uci);
      await pagina.waitForTimeout(200);
      if ((await quantas()) === n) continue;
      await Promise.race([botao('Jogar assim').waitFor(), pagina.waitForFunction((k: number) => document.querySelectorAll('.jogadas button').length >= k + 2, n)]);
      if (await botao('Jogar assim').isVisible()) {
        avisou = true;
        break;
      }
      await tocar('Voltar atrás');
    }
    assert.ok(avisou, 'o treinador devia ter avisado');
    await verBotoes('com o aviso do treinador');
    assert.equal(await pagina.locator('.barra .botoes .destaque').count(), 1);
    await capturar('treinador');
    const antes = (await erros()).length;
    await tocar('Voltar atrás');
    await mensagem(/Boa decisão.*Tinhas jogado/s);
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
    await pagina.waitForFunction(() => document.querySelectorAll('.jogadas button').length === 7);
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

  assert.deepEqual(falhas, []);
}

const site = await servir('dist');
const navegador = await chromium.launch();
const PC = { viewport: { width: 1280, height: 800 } };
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
