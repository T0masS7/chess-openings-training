/**
 * Joga contra o bot no navegador, desiste e confirma o resumo: abre logo, cabe no telemóvel, leva às jogadas e aos erros,
 * não mostra a resposta dos que faltam, e volta-se sempre a ele. Vê também se ele abre sozinho depois de um mate, e se
 * não abre quando se toca em alguma coisa antes. O bot responde sempre o mesmo, e as contas são do motor a sério. Se falhar, deixa em
 * `ensaios-falhados/` uma captura e o que correu mal. Precisa do Playwright e de `npm run build` feito antes.
 *   npm run resumo [-- pasta para as capturas]
 */
import assert from 'node:assert/strict';
import { MOSTRAR_ELO } from '../src/partidas/calibracao.ts';
import { botDeRespostas, chromium, devices, escolherNivel, guardarFalha, iconeETexto, irPara, jogar, servir } from './ensaio.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */
const [capturas] = process.argv.slice(2);
/** A partida toda. Só a 5.ª jogada é má: dá um bispo, e o treinador avisa. */
const PARTIDA = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 d7d6 c1h6 g7h6 e1g1 f8g7 b1c3 e8g8 a2a3 a7a6';
const A_MA = 'c1h6';
const deBrancas = (partida: string): string[] => partida.split(' ').filter((_, i) => i % 2 === 0);
const MINHAS = deBrancas(PARTIDA);
/** Com cinco jogadas minhas já há resumo. */
const COM_MATE = 'e2e4 e7e5 a2a3 a7a6 f1c4 b8c6 d1h5 g8f6 h5f7';
/** No telemóvel, quanto se pode ter de deslizar até se ver o que mais custou. */
const DESLIZAR_NO_MAXIMO = 90;

async function ensaiar(nome: string, opcoes: Record<string, unknown>, url: string): Promise<void> {
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  await botDeRespostas(contexto, [['brancas', PARTIDA], ['brancas', COM_MATE]]);
  const pagina = await contexto.newPage();
  pagina.on('console', (m: any) => m.type() === 'error' && falhas.push(m.text()));
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  try {
    await experimentar(nome, pagina, url);
    assert.deepEqual(falhas, []);
  } catch (erro) {
    throw await guardarFalha(`resumo-${nome}`, pagina, erro as Error, falhas);
  }
  await contexto.close();
  console.log(`${nome}: certo, com ${MINHAS.length} jogadas.`);
}

async function experimentar(nome: string, pagina: any, url: string): Promise<void> {
  pagina.setDefaultTimeout(30_000);
  const capturar = async (qual: string) => capturas && (await pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` }));
  const botao = (texto: string | RegExp) => pagina.locator('button:visible', { hasText: texto }).first();
  const tua = () => pagina.locator('.mensagem:visible', { hasText: /tua vez|Boa sorte/ }).waitFor();
  const haver = (n: number) => pagina.waitForFunction((k: number) => document.querySelectorAll('.jogadas button').length === k, n);

  const vista = pagina.locator('.vista-do-resumo');
  const noResumo = () => vista.locator('.tabela-das-jogadas').waitFor({ timeout: 60_000 });
  /** Joga a partida toda. Se o treinador avisar, joga-se assim mesmo. */
  const jogarTudo = async (partida: string) => {
    await irPara(pagina, { tipo: 'jogar' });
    await botao('De brancas').click();
    await tua();
    // Ao mudar de ecrã, a app ignora os toques por um instante, para um toque duplo não mexer uma peça.
    await pagina.waitForFunction(() => getComputedStyle(document.querySelector('.tabuleiro')!).pointerEvents !== 'none');
    const total = partida.split(' ').length;
    for (const [i, uci] of deBrancas(partida).entries()) {
      await jogar(pagina, uci);
      await haver(2 * i + 1);
      if (uci === A_MA) await botao('Jogar assim').click();
      if (2 * i + 1 === total) return;
      await haver(2 * i + 2);
      await tua();
    }
  };

  await pagina.goto(url);
  await escolherNivel(pagina);
  await pagina.waitForTimeout(300);

  // 1. Desistir abre logo o resumo, com o que já se sabe.
  await jogarTudo(PARTIDA);
  await botao('Desistir e ver o resumo').click();
  await vista.waitFor({ timeout: 1000 });
  assert.equal(await pagina.locator('.tabuleiro:visible').count(), 0, 'o resumo ocupa o ecrã todo');
  await noResumo();
  await pagina.waitForTimeout(400);
  await capturar('bot-resumo');
  assert.match(await vista.innerText(), /não se compara com a do Chess\.com/);
  if (MOSTRAR_ELO) assert.match(await vista.locator('.intervalo').innerText(), /^–$/, 'com 8 jogadas não há Elo');
  else assert.doesNotMatch(await vista.innerText(), /\bElo\b|teu nível/, 'o Elo está escondido');

  // 2. Cada jogada conta uma vez, e no telemóvel cabe quase tudo.
  const numeros = async (quem: string): Promise<number> =>
    (await vista.locator(`.tabela-das-jogadas tbody .${quem}`).allInnerTexts()).map(Number).reduce((a: number, b: number) => a + b, 0);
  assert.deepEqual([await numeros('tu'), await numeros('ele')], [MINHAS.length, MINHAS.length], 'cada jogada conta uma vez');
  const sobra = await pagina.evaluate(() => {
    const cima = document.querySelector('.barra')!.getBoundingClientRect().top;
    return document.querySelector('.custou')!.getBoundingClientRect().bottom - cima;
  });
  assert.ok(sobra <= DESLIZAR_NO_MAXIMO, `é preciso deslizar ${Math.round(sobra)} px até ao que mais custou`);

  // 3. Um número leva às jogadas, uma a uma, e no fim volta-se ao resumo.
  const primeiro = vista.locator('.tabela-das-jogadas .tu button').first();
  const quantas = Number(await primeiro.innerText());
  await primeiro.click();
  for (let i = 1; i <= quantas; i++) {
    await pagina.waitForTimeout(400);
    const { naCasa, noTexto } = await iconeETexto(pagina);
    assert.ok(naCasa && naCasa === noTexto, 'ao tocar num número vê-se o sinal da jogada');
    if (i === 1) await capturar('bot-jogada');
    await botao(i < quantas ? `Seguinte (${i + 1} de ${quantas})` : 'Voltar ao resumo').click();
  }
  await noResumo();
  // As dele também. E volta-se quando se quer, no botão de cima.
  await vista.locator('.tabela-das-jogadas .ele button').last().click();
  await pagina.waitForTimeout(400);
  await botao(/^Resumo$/).click();
  await noResumo();

  // 4. O erro por resolver: diz-se que é mau, mas não o que era melhor.
  await vista.locator('.custou button').click();
  await pagina.locator('.painel', { hasText: 'Tenta tu primeiro' }).waitFor();
  await pagina.waitForTimeout(400);
  await capturar('bot-erro');
  await botao(/^Resumo$/).click();

  // 5. "Rever o meu erro" abre a revisão nele. Resolvido, volta ao resumo com o que correu bem.
  await botao('Rever o meu erro').click();
  await pagina.locator('.mensagem:visible', { hasText: 'Encontra melhor' }).waitFor();
  await pagina.waitForTimeout(500);
  await capturar('rever-erro');
  await botao(/^Resumo$/).click();
  await noResumo();
  await botao('Rever o meu erro').click();
  await pagina.locator('.mensagem:visible', { hasText: 'Encontra melhor' }).waitFor();
  await pagina.waitForTimeout(500);
  await botao('Mostrar').click();
  await pagina.waitForTimeout(400); // Senão, parecia um toque duplo.
  await botao('Ver o resumo').click();
  await vista.locator('.recado', { hasText: 'Partida revista: 1 erro.' }).waitFor();
  await capturar('rever-resumo');

  // 6. Da lista das partidas, abre logo no resumo. E dali vê-se a partida toda.
  await irPara(pagina, { tipo: 'partidas' });
  await pagina.locator('.item', { hasText: 'contra o bot de' }).waitFor();
  await capturar('bot-lista');
  const comOFoco = (): Promise<string> => pagina.evaluate(() => document.activeElement!.className);
  await pagina.locator('.item', { hasText: 'contra o bot de' }).click();
  await noResumo();
  await pagina.waitForTimeout(400); // Um toque duplo no item não carrega num botão do resumo.
  // Com o teclado, o resumo desliza até ao fim, e o foco nunca se perde.
  await pagina.keyboard.press('End');
  await pagina.waitForFunction(() => window.scrollY > 0 || document.documentElement.scrollHeight <= window.innerHeight);
  assert.equal(await comOFoco(), 'vista-do-resumo');
  await botao('Ver a partida toda').click();
  await pagina.locator('.mensagem:visible', { hasText: 'A partida toda' }).waitFor();
  assert.equal(await comOFoco(), 'para-o-resumo');
  await pagina.waitForTimeout(300);
  await capturar('bot-rever');

  // 7. Depois de um mate, o resumo abre sozinho...
  await jogarTudo(COM_MATE);
  await pagina.locator('.mensagem:visible', { hasText: 'Xeque-mate' }).waitFor();
  assert.equal(await vista.isVisible(), false, 'primeiro vê-se o mate');
  await vista.waitFor({ timeout: 4000 });
  await noResumo();
  await capturar('mate-resumo');
  // ...a não ser que se toque em alguma coisa antes: então fica só o botão.
  await jogarTudo(COM_MATE);
  await pagina.locator('.mensagem:visible', { hasText: 'Xeque-mate' }).waitFor();
  await pagina.locator('.navegacao button').first().click();
  await pagina.waitForTimeout(2500);
  assert.equal(await vista.isVisible(), false, 'depois de um toque, o resumo não abre sozinho');
  await capturar('mate-sem-resumo');
  await botao(/^Resumo$/).click();
  await noResumo();
}

const site = await servir('dist');
const navegador = await chromium.launch();
// Se um falhar, o outro acaba na mesma: assim vê-se se é dos dois.
const resultados = await Promise.allSettled([
  ensaiar('pc', { viewport: { width: 1280, height: 800 } }, site.url),
  ensaiar('telemovel', { ...devices['iPhone 13'], defaultBrowserType: undefined }, site.url),
]);
await navegador.close();
site.fechar();
for (const r of resultados) if (r.status === 'rejected') console.error(r.reason);
process.exit(resultados.some((r) => r.status === 'rejected') ? 1 : 0);
