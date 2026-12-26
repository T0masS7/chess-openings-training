/**
 * Experimenta no navegador, com o motor, o que a 7.2 trouxe: castiga o erro, posso comer, 10 jogadas seguras, o
 * adversário realista, ganha o que estava ganho, o tempo no resumo e a semana.
 * Uso: npm run build && npm run praticar [pasta das capturas]
 */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { CHAVE_DAS_PARTIDAS, chromium, devices, escolherNivel, irPara, jogar, PARTIDA_QUE_FUGIU, servir, sinaisNoTabuleiro } from './ensaio.ts';

const capturas = process.argv[2];
const site = await servir(fileURLToPath(new URL('../dist', import.meta.url)));
const navegador = await chromium.launch();
const PREFERENCIAS = 'treino-de-aberturas.preferencias';
const DIA = 86_400_000;

async function ensaiar(nome: string, opcoes: object): Promise<void> {
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  contexto.setDefaultTimeout(20000);
  const pagina = await contexto.newPage();
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  const botao = (texto: string | RegExp) => pagina.locator('button:visible', { hasText: texto });
  // Mais depressa do que isto, a app julga que é um toque duplo e não liga.
  const tocar = async (texto: string | RegExp) => (await pagina.waitForTimeout(380), await botao(texto).first().click());
  const capturar = (qual: string) => capturas && pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` });
  const espera = (texto: string | RegExp) => pagina.locator('.mensagem', { hasText: texto }).waitFor();
  const ver = async (texto: string) => assert.ok((await pagina.locator('main').innerText()).includes(texto), `falta "${texto}"`);
  const abrir = (tipo: string, id?: string) => irPara(pagina, { tipo, ...(id && { id }) });

  const quando = Date.now() - DIA;
  await pagina.addInitScript(
    ([chave, partidas]: string[]) => localStorage.setItem(chave!, partidas!),
    [CHAVE_DAS_PARTIDAS, JSON.stringify({ versao: 1, nome: '', partidas: [{ ...PARTIDA_QUE_FUGIU, quando }] })],
  );
  await pagina.goto(site.url);
  await escolherNivel(pagina);

  // 1. O resumo da semana só aparece no início uma semana depois.
  await pagina.locator('.continuar').waitFor();
  assert.equal(await botao('Ver').count(), 0, 'no primeiro dia ainda não há semana para resumir');
  await pagina.evaluate(([chave, dia]: [string, number]) => {
    const gostos = JSON.parse(localStorage.getItem(chave)!);
    localStorage.setItem(chave, JSON.stringify({ ...gostos, semanaVista: Date.now() - 8 * dia }));
  }, [PREFERENCIAS, DIA] as [string, number]);
  await pagina.reload();
  await ver('A tua semana em três frases');
  await capturar('inicio');
  await tocar(/^Ver$/);
  await pagina.locator('.semana button').waitFor();
  await ver('O que melhorou:');
  await ver('Só há 1 partida analisada nos últimos 7 dias');
  await capturar('semana');
  await abrir('inicio');
  assert.ok(!(await pagina.locator('main').innerText()).includes('três frases'), 'depois de visto, o aviso não volta');

  // 2. Praticar: tudo a um toque.
  await abrir('praticar');
  await capturar('praticar');
  for (const titulo of ['Castiga o erro', 'Ganha o que estava ganho', 'Adversário realista', '10 jogadas seguras', 'Posso comer?']) await ver(titulo);

  // 3. Castiga o erro: a primeira é da tua partida. A resposta só se vê no fim.
  await tocar('Castiga o erro');
  await espera('Ele jogou Cf6, e foi um erro.');
  assert.deepEqual(await sinaisNoTabuleiro(pagina), [], 'o tabuleiro não pode mostrar a resposta');
  await capturar('castigar');
  await jogar(pagina, 'b1a3');
  await espera('ainda não é');
  await tocar(/^Tentar outra vez$/);
  await jogar(pagina, 'h5e5');
  await espera('Isso mesmo!');
  await botao(/^Como se castiga$/).waitFor();
  await capturar('castigar-fim');
  for (let i = 0; i < 4; i++) {
    await tocar(/^Seguinte$/);
    await espera('Castiga-o.');
    await tocar(/^Mostrar$/);
    await espera('Aqui está a resposta.');
  }
  await tocar(/^Acabar$/);
  await ver('Castigaste 0 de 5 à primeira.');

  // 4. Posso comer: dez perguntas, com a troca toda a seguir a cada resposta.
  await tocar('Posso comer?');
  for (let i = 1; i <= 10; i++) {
    await espera(`${i} de 10.`);
    if (i === 1) await capturar('comer');
    await tocar(i % 2 ? /^Sim, compensa$/ : /^Não, perco$/);
    await espera(/compensa\./);
    await ver(`de ${i}`);
    if (i === 1) await capturar('comer-fim');
    if (i < 10) await tocar(/^Seguinte$/);
  }
  await tocar(/^Ver o resultado$/);
  await espera(/Acertaste \d+ de 10/);

  // 5. Ganha o que estava ganho: começa onde estavas a ganhar, e ele responde.
  await abrir('ganhos');
  await ver('Tinhas 1 ponto a mais em peças. Ainda não a ganhaste.');
  await capturar('ganhos');
  await tocar('perdeste');
  await espera('Estavas a ganhar aqui.');
  await jogar(pagina, 'b1c3');
  await espera('O bot jogou');
  await capturar('ganho');

  // 6. O resumo de uma partida com relógio diz se foi à pressa.
  await abrir('partida', PARTIDA_QUE_FUGIU.id);
  await pagina.locator('.vista-do-resumo:visible').waitFor();
  await ver('Jogaste 2 dos teus 2 erros em menos de 5 segundos, e ainda tinhas tempo.');
  await pagina.locator('strong', { hasText: 'Tempo para pensar' }).scrollIntoViewIfNeeded();
  await capturar('tempo');

  // 7. O adversário realista: responde pelo livro. No fim, diz até onde seguiste o repertório.
  await abrir('jogar', 'realista');
  await ver('Joga como alguém de cerca de:');
  await capturar('realista');
  await tocar('De brancas');
  await espera('Jogas tu.');
  await pagina.waitForTimeout(380); // O ecrã acabou de trocar: até aqui, um toque não conta.
  await jogar(pagina, 'd2d4');
  await espera(/O bot jogou .* É a tua vez/);
  await capturar('realista-partida');

  // 8. 10 jogadas seguras: arranca do fim da única linha treinada. Dar a dama acaba a ronda, e dá para voltar atrás.
  await pagina.evaluate(([chave, linha]: string[]) => {
    const progresso = JSON.parse(localStorage.getItem(chave!)!);
    localStorage.setItem(chave!, JSON.stringify({ ...progresso, linhas: { [linha!]: { vezes: 1, erros: 0, ajudas: 0, seguidas: 1, dificuldade: 0.5 } } }));
  }, ['treino-de-aberturas', 'Caro-Kann/e2e4 c7c6 f2f4 d7d5 e4e5 c8f5']);
  await pagina.reload();
  // Ele joga primeiro, ao calhas. Depois de e6, dar a dama já não perde nada, e depois de g4, a jogada e6 perde o bispo.
  do {
    await abrir('inicio');
    await abrir('seguras');
    await espera('Joga 10 vezes sem perder material.');
    await botao(/^Pista$/).waitFor();
  } while (/Ele jogou (e6|g4)\b/.test(await pagina.locator('.mensagem').innerText()));
  await jogar(pagina, 'd8d6');
  await espera('Dd6 perde material.');
  await ver('Fizeste 0 jogadas seguras.');
  await botao('O que podia acontecer').waitFor();
  await capturar('seguras');
  await tocar(/^Voltar atrás$/);
  await espera('Tenta outra jogada.');
  await jogar(pagina, 'e7e6');
  await espera(/Ele jogou .* É a tua vez/);
  await ver('Seguras: 1 de 10');

  assert.deepEqual(falhas, []);
  await contexto.close();
  console.log(`${nome}: certo`);
}

await Promise.all([
  ensaiar('pc', { viewport: { width: 1280, height: 800 } }),
  ensaiar('telemovel', { ...devices['iPhone 13'], defaultBrowserType: undefined }),
]);
await navegador.close();
site.fechar();
