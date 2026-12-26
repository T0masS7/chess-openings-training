/**
 * "Treinar contra uma abertura" no navegador: uma partida contra cada abertura, nos dois começos, a confirmar que o bot
 * segue a linha, e o resto do caminho (escolher, avisos, fim, registo, armadilhas, surpresa e a tua linha).
 * Precisa do Playwright e de `npm run build` feito antes.
 *   npm run contra [-- pasta para as capturas]
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { comecoNaVariante } from '../src/praticar/contra-abertura.ts';
import { notacaoPortuguesa } from '../src/regras/notacao.ts';
import { lerAbertura } from '../src/repertorio/pgn.ts';
import type { Linha } from '../src/repertorio/tipos.ts';
import { chromium, CHAVE_DAS_PARTIDAS, devices, escolherNivel, irPara, jogar, jogarQualquer, servir } from './ensaio.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */
const [capturas] = process.argv.slice(2);
/** O tempo que a app espera para não confundir dois toques com um toque duplo. */
const SEM_SER_DUPLO = 380;
const linhas = readdirSync('aberturas').flatMap((f) => lerAbertura(readFileSync(`aberturas/${f}`, 'utf8'), f));
const aberturas = [...new Set(linhas.map((l) => l.abertura))].map((nome) => ({ nome, linhas: linhas.filter((l) => l.abertura === nome) }));

const PROGRESSO = 'treino-de-aberturas';

/** O que se faz numa página aberta. */
function maos(nome: string, pagina: any) {
  const botao = (texto: string | RegExp) => pagina.locator('.barra .botoes button:visible', { hasText: texto });
  const mensagem = (texto: string | RegExp) => pagina.locator('.mensagem:visible', { hasText: texto }).first().waitFor();
  const lances = (): Promise<string[]> => pagina.locator('.jogadas button').evaluateAll((bs: any[]) => bs.map((b) => b.firstChild.textContent));
  const haver = (n: number) => pagina.waitForFunction((k: number) => document.querySelectorAll('.jogadas button').length >= k, n);
  const tocar = async (texto: string | RegExp) => (await pagina.waitForTimeout(SEM_SER_DUPLO), await botao(texto).first().click());
  const escolher = (texto: string | RegExp) => pagina.locator('main button:visible', { hasText: texto }).first().click();
  const comecar = async () => (await escolher(/^Começar$/), await pagina.locator('.tabuleiro cg-board').waitFor(), await pagina.waitForTimeout(SEM_SER_DUPLO));
  /** A partida pode acabar antes do que se quer: um mate também serve. */
  const acabou = () => botao(/^Outra\s+vez$/).isVisible();
  const resposta = async (n: number) => {
    await Promise.race([haver(n + 2), botao('Jogar assim').waitFor(), botao(/^Outra\s+vez$/).waitFor()]);
    if (await botao('Jogar assim').isVisible()) await tocar('Jogar assim');
    await Promise.race([haver(n + 2), botao(/^Outra\s+vez$/).waitFor()]);
    if (await acabou()) return;
    await mensagem(/tua vez/);
  };
  return {
    ...{ botao, mensagem, lances, haver, tocar, escolher, comecar },
    capturar: async (qual: string) => capturas && (await pagina.waitForTimeout(300), await pagina.screenshot({ path: `${capturas}/${nome}-${qual}.png` })),
    botoes: (): Promise<string[]> => pagina.locator('.barra .botoes button:visible').allInnerTexts(),
    guardado: (): Promise<any> => pagina.evaluate((chave: string) => JSON.parse(localStorage[chave]), PROGRESSO),
    jogarE: async (uci: string) => {
      const n = (await lances()).length;
      await jogar(pagina, uci);
      await haver(n + 1);
      await resposta(n);
    },
    jogarAlguma: async () => {
      if (await acabou()) return;
      await mensagem(/tua vez|Boa sorte/);
      const n = (await lances()).length;
      assert.ok(await jogarQualquer(pagina), 'não consegui fazer nenhuma jogada');
      await resposta(n);
    },
    /** Se a partida já tiver acabado, um toque numa tecla evita que o resumo abra a meio do que se está a ver. */
    desistir: async () => ((await acabou()) ? pagina.keyboard.press('Shift') : pagina.locator('.saidas button', { hasText: 'Desistir' }).click()),
    /** Com o resumo aberto, volta ao tabuleiro. */
    aoTabuleiro: async () => {
      if (await pagina.locator('.no-resumo').count()) await tocar('Ver a partida toda');
    },
    /** O cartão da abertura, no fim. */
    cartao: async (): Promise<string> => {
      const cartao = pagina.locator('.da-abertura:visible', { hasText: /abertura/ }).first();
      await cartao.waitFor();
      return cartao.innerText();
    },
  };
}

/** Em cada abertura experimenta-se uma linha: no telemóvel a que tem uma armadilha, se houver; no PC a última. */
const linhaPara = ({ linhas: dela }: { linhas: Linha[] }, comArmadilha: boolean): Linha =>
  (comArmadilha ? (dela.find((l) => l.queda) ?? dela[0]) : dela.at(-1))!;

/** Faz as tuas jogadas da linha, e vê se o bot faz as dele, sem dizer nada que não devia. */
async function seguirAsLinhas(nome: string, pagina: any, quais: Linha[], desdeAPrimeira: boolean): Promise<void> {
  const { mensagem, lances, haver, escolher, comecar, botoes } = maos(nome, pagina);
  for (const linha of quais) {
    await irPara(pagina, { tipo: 'contra-jogar', origem: { abertura: linha.abertura, variante: linha.variante, linha: linha.id } });
    const lado = linha.cor === 'brancas' ? 'pretas' : 'brancas';
    assert.match(await pagina.locator('main').innerText(), new RegExp(`Jogas de ${lado}`), linha.id);
    await escolher(desdeAPrimeira ? 'Desde a primeira jogada' : 'Já na variante');
    await comecar();
    const comeco = desdeAPrimeira ? 0 : comecoNaVariante(linha, { linhas: aberturas.find((a) => a.nome === linha.abertura)!.linhas });
    const certos = linha.jogadas.map((j) => notacaoPortuguesa(j.san));
    assert.deepEqual((await lances()).slice(0, comeco), certos.slice(0, comeco), `${linha.id}: as jogadas que já vêm feitas`);
    for (let n = comeco; n < linha.jogadas.length; n++) {
      if (linha.jogadas[n]!.cor === linha.cor) await haver(n + 1);
      else {
        await mensagem(/tua vez|Boa sorte/);
        await jogar(pagina, linha.jogadas[n]!.uci);
        await haver(n + 1);
        assert.equal((await botoes()).includes('Jogar assim'), false, `${linha.id}: avisou-me na jogada ${n + 1}, e eu estava na linha`);
      }
      assert.deepEqual((await lances()).slice(0, n + 1), certos.slice(0, n + 1), `${linha.id}: o bot tinha de seguir a linha`);
      const aVista: string = await pagina.locator('main').innerText();
      assert.doesNotMatch(aVista, /armadilha|\btrap\b/i, `${linha.id}: denunciou a armadilha`);
    }
  }
}

/** O caminho todo, desde "Praticar": escolher, o aviso, sair da linha, acabar, o registo e as outras partidas. */
async function historia(nome: string, pagina: any): Promise<void> {
  const { botao, mensagem, lances, haver, tocar, escolher, comecar, capturar, botoes, guardado, jogarE, jogarAlguma, desistir, aoTabuleiro, cartao } = maos(nome, pagina);
  await irPara(pagina, { tipo: 'praticar' });
  await escolher('Treinar contra uma abertura');
  await pagina.locator('h2', { hasText: 'As que mais te aparecem' }).waitFor();
  assert.match(await pagina.locator('.itens.de-aberturas').first().innerText(), /^Caro-Kann[\s\S]*Apareceu-te em 2 partidas/, 'as das minhas partidas vêm primeiro');
  await pagina.waitForTimeout(100);
  await capturar('lista');
  assert.equal(await pagina.locator('.item.abertura').count(), aberturas.length + 1 + 2, 'todas, mais a importada e as duas que se repetem em cima');
  await pagina.locator('input.pesquisa').fill('caro');
  assert.equal(await pagina.locator('.item strong').first().innerText(), 'Caro-Kann', 'as aberturas vêm antes das linhas');
  await escolher('Caro-Kann');
  await pagina.locator('h1', { hasText: 'Caro-Kann' }).waitFor();
  await pagina.waitForTimeout(200);
  await capturar('variantes');
  await escolher('Advance Variation');
  await escolher('Desde a primeira jogada');
  await capturar('preparar');
  await comecar();
  await mensagem('Jogas tu.');

  // Uma jogada que impede a abertura: avisa, e o tabuleiro não sai do sítio.
  const alto = async () => (await pagina.locator('.tabuleiro cg-board').boundingBox()).y;
  const antes = await alto();
  await jogar(pagina, 'd2d4');
  await mensagem('Com d4 saíste do caminho. Aqui joga-se e4.');
  assert.deepEqual(await botoes(), ['Voltar atrás', 'Desenhar', 'Jogar assim']);
  assert.ok(Math.abs((await alto()) - antes) < 1, 'o aviso não empurra o tabuleiro');
  await capturar('caminho');
  await pagina.waitForTimeout(700);
  assert.equal((await lances()).length, 1, 'o bot espera que eu decida');
  await tocar('Voltar atrás');
  await mensagem('Tinhas jogado d4.');
  for (const uci of ['e2e4', 'd2d4', 'e4e5']) await jogarE(uci);
  assert.deepEqual(await lances(), ['e4', 'c6', 'd4', 'd5', 'e5', (await lances())[5]]);

  // Já na variante, sair é comigo: ninguém avisa, nem que o bot passou a jogar por ele.
  const linhasAntes = (await guardado()).linhas;
  // A seguir pode ser qualquer uma: o bot já joga por ele, e até me pode dar xeque.
  for (const fazer of [() => jogar(pagina, 'a2a3'), () => jogarQualquer(pagina)]) {
    const n = (await lances()).length;
    await fazer();
    await haver(n + 2);
    assert.doesNotMatch(await pagina.locator('.mensagem:visible').innerText(), /linha|abertura|caminho/i);
    await mensagem(/^O bot jogou .+ É a tua vez\.$/);
  }
  await desistir();
  const texto = await cartao();
  assert.match(texto, /Seguiram a abertura até à jogada 3\.\s+O bot seguia "Caro-Kann: Advance Variation", na linha "/);
  assert.match(texto, /Saíste tu, com 4\.a3\. A partir daí o bot jogou como alguém de cerca de 400\./);
  assert.match(texto, /4\.a3 era a melhor jogada\.|melhor (resposta )?era 4\./);
  await pagina.locator('.vista-do-resumo .tabela-das-jogadas').waitFor({ timeout: 60_000 });
  // A melhor pode mudar, porque as contas do resumo são mais fundas. O que se passou na abertura, não.
  const semAMelhor = (cartaoTodo: string) => cartaoTodo.split('\n').filter((l) => !/\bera\b/.test(l)).join('\n');
  assert.equal(semAMelhor(await cartao()), semAMelhor(texto), 'com as contas todas, o cartão continua lá');
  await capturar('fim');
  await aoTabuleiro();
  assert.deepEqual((await botoes()).map((b) => b.replace('\n', ' ')), ['Voltar atrás', 'Outra variante', 'Outra vez']);

  // Conta o primeiro fim, e só esse.
  const doContra = async () => Object.entries((await guardado()).recordes).filter(([k]) => k.startsWith('contra-'));
  const registo = await doContra();
  assert.deepEqual(registo.map(([k, v]) => [k.replace(/-[a-z0-9]+-n$/, ''), v]), [['contra-caro-kann', 1]]);
  await tocar('Voltar atrás');
  assert.equal(await pagina.locator('.da-abertura:visible').count(), 0, 'o cartão sai ao voltar atrás');
  await jogarAlguma();
  await desistir();
  await cartao();
  assert.deepEqual(await doContra(), registo, 'a mesma partida não conta duas vezes');
  assert.deepEqual((await guardado()).linhas, linhasAntes, 'o progresso das linhas não muda');
  await aoTabuleiro();

  // "Outra vez" é a mesma variante. "Outra variante" é outra, e começa logo.
  await tocar('Outra vez');
  await mensagem('Jogas tu.');
  assert.equal((await lances()).length, 0);
  await pagina.waitForTimeout(SEM_SER_DUPLO);
  for (const uci of ['e2e4', 'd2d4', 'e4e5', 'a2a3']) await jogarE(uci);
  await jogarAlguma();
  await desistir();
  assert.match(await cartao(), /Caro-Kann: Advance Variation/);
  await aoTabuleiro();
  await tocar(/Outra\s+variante/);
  await mensagem('Jogas tu.');
  await pagina.waitForTimeout(SEM_SER_DUPLO);
  // Também posso jogar assim: o bot responde na mesma.
  await jogar(pagina, 'a2a3');
  await mensagem('Com a3 saíste do caminho. Aqui joga-se e4.');
  await tocar('Jogar assim');
  await haver(2);
  await mensagem(/^O bot jogou/);
  await irPara(pagina, { tipo: 'contra' });
  assert.match(await pagina.locator('.item.abertura', { hasText: 'Caro-Kann' }).first().innerText(), /Treinaste 2 vezes: 2 derrotas\./);
  assert.equal(await pagina.locator('input.pesquisa').inputValue(), 'caro', 'a pesquisa fica como estava');

  // Contra a Slav, 1.d4 d5 2.Bf4 Cf6 também está na minha London: ao sair com 3.c3, mostra-me a linha.
  await irPara(pagina, { tipo: 'contra-jogar', origem: { abertura: 'Slav Defense' } });
  await comecar();
  await mensagem('Jogas tu.');
  await jogarE('d2d4');
  await jogarE('c1f4');
  await jogarE('c2c3');
  for (let i = 0; i < 2; i++) await jogarAlguma();
  await desistir();
  assert.match(await cartao(), /Seguiram a abertura até à jogada 2\.[\s\S]*Saíste tu, com 3\.c3[\s\S]*Tens uma linha para esta posição: "Sistema London/);
  await pagina.locator('button:visible', { hasText: 'Treinar a minha linha' }).scrollIntoViewIfNeeded();
  await capturar('a-minha-linha');
  await pagina.locator('button:visible', { hasText: 'Treinar a minha linha' }).click();
  await pagina.waitForFunction(() => /London/.test(document.querySelector('main')!.innerText) || document.querySelector('.tabuleiro'));
  await pagina.waitForTimeout(500);
  assert.equal(await botao('Voltar atrás').count(), 0, 'agora é o treino da linha');
}

/** As armadilhas, com o treinador a travar: ninguém diz que era uma, a não ser no fim. */
async function armadilhas(nome: string, pagina: any): Promise<void> {
  const { mensagem, lances, haver, tocar, comecar, capturar, botoes, jogarE, jogarAlguma, desistir, cartao } = maos(nome, pagina);
  const comQueda = aberturas.find((a) => a.nome === 'Caro-Kann')!.linhas.filter((l) => l.queda);
  const linha = comQueda[0]!;
  await irPara(pagina, { tipo: 'contra-jogar', origem: { abertura: linha.abertura, variante: linha.variante, linha: linha.id } });
  const opcoes: string[] = await pagina.locator('select option').allInnerTexts();
  assert.deepEqual(opcoes.slice(0, 3).map((o) => o.replace(/ \(.*/, '')), ['Qualquer linha', 'Armadilha 1', 'Armadilha 2'], 'os nomes não dizem o que são');
  await capturar('armadilhas');
  await pagina.getByRole('switch', { name: /Com treinador/ }).click();
  await comecar();
  const { n } = linha.queda!;
  const comeco = comecoNaVariante(linha, { linhas: aberturas.find((a) => a.nome === 'Caro-Kann')!.linhas });
  for (let i = comeco; i < n; i++) {
    if (linha.jogadas[i]!.cor === linha.cor) await haver(i + 1);
    else await jogarE(linha.jogadas[i]!.uci);
  }
  await mensagem(/tua vez/);
  await pagina.waitForTimeout(SEM_SER_DUPLO);
  await jogar(pagina, linha.jogadas[n]!.uci);
  // O treinador pode travar-me, mas não diz que era uma armadilha.
  await Promise.race([haver(n + 2), mensagem('Espera!')]);
  assert.doesNotMatch(await pagina.locator('main').innerText(), /armadilha/i);
  if ((await botoes()).includes('Jogar assim')) await tocar('Jogar assim');
  await haver(n + 2);
  assert.equal((await lances())[n + 1], notacaoPortuguesa(linha.jogadas[n + 1]!.san), 'o bot aproveita');
  for (let i = 0; i < 5; i++) await jogarAlguma();
  await desistir();
  assert.match(await cartao(), /Caíste numa armadilha, com \d+\./);
  await pagina.locator('.da-abertura:visible').scrollIntoViewIfNeeded();
  await capturar('caiste');
}

/** O que não se pode ver antes de jogar, o aviso sem conselho, e desistir quando o motor avaria. */
async function casosRaros(nome: string, pagina: any): Promise<void> {
  const { mensagem, lances, escolher, comecar, botoes, jogarE, desistir, aoTabuleiro, cartao } = maos(nome, pagina);
  // O cartão desta variante mostrava a linha toda, que é uma armadilha.
  await irPara(pagina, { tipo: 'contra', origem: { abertura: 'Four Knights Game' } });
  const cartaoDaVariante: string = await pagina.locator('.item', { hasText: 'Outras quartas jogadas' }).innerText();
  assert.match(cartaoDaVariante, /ex\.: 1\.e4 e5/);
  assert.doesNotMatch(cartaoDaVariante, /O-O|trap|armadilha/i);

  // Só se chega ao Tennison com uma jogada fraca: avisa, e não a aconselha.
  await irPara(pagina, { tipo: 'contra-jogar', origem: { abertura: 'Scandinavian Defense', variante: 'Tennison Gambit (2.Cf3)' } });
  await escolher('Desde a primeira jogada');
  await comecar();
  await jogarE('e2e4');
  await jogar(pagina, 'e4d5');
  await mensagem(/^Com exd5 saíste do caminho\.\s*Assim não aparece "Scandinavian Defense: Tennison Gambit/);
  assert.deepEqual(await botoes(), ['Voltar atrás', 'Desenhar', 'Jogar assim']);

  // O bot segue a linha sem motor. Quando saio dela, o motor avaria.
  await pagina.addInitScript(() => {
    const Bom = window.Worker;
    Object.assign(window, {
      Worker: class extends Bom {
        constructor(...como: ConstructorParameters<typeof Worker>) {
          super(...como);
          setTimeout(() => this.onerror?.(new ErrorEvent('error', { message: 'avaria' })), 10);
        }
      },
    });
  });
  await pagina.reload();
  await pagina.waitForTimeout(300);
  const linha = aberturas.find((a) => a.nome === 'Caro-Kann')!.linhas.find((l) => l.variante === 'Advance Variation' && l.jogadas.length > 10)!;
  await irPara(pagina, { tipo: 'contra-jogar', origem: { abertura: linha.abertura, variante: linha.variante, linha: linha.id } });
  await escolher('Desde a primeira jogada');
  await comecar();
  for (const { uci } of linha.jogadas.filter((_, i) => i < 8 && i % 2 === 0)) await jogarE(uci);
  await pagina.waitForTimeout(100);
  assert.ok(await jogarQualquer(pagina));
  // A minha 5.ª pode ainda ser da linha.
  if (await Promise.race([mensagem('O bot não conseguiu jogar.').then(() => false), mensagem(/^O bot jogou .+ É a tua vez\.$/).then(() => true)])) {
    assert.ok(await jogarQualquer(pagina));
    await mensagem('O bot não conseguiu jogar.');
  }
  assert.ok((await botoes()).includes('Tentar outra vez'));
  const feitas = await lances();
  await desistir();
  await cartao();
  await aoTabuleiro();
  assert.deepEqual((await botoes()).map((b) => b.replace('\n', ' ')), ['Voltar atrás', 'Outra variante', 'Outra vez'], 'depois de desistir, o bot já não joga');
  assert.deepEqual(await lances(), feitas);
}

/** "Surpreende-me", que só diz a cor, e uma abertura importada. */
async function surpresas(nome: string, pagina: any): Promise<void> {
  const { haver, tocar, escolher, comecar, capturar, botoes, guardado, jogarAlguma, desistir, aoTabuleiro, cartao } = maos(nome, pagina);
  await irPara(pagina, { tipo: 'contra-jogar', id: 'surpresa' });
  const ecra: string = await pagina.locator('main').innerText();
  assert.match(ecra, /Jogas de (brancas|pretas)/);
  for (const { nome: abertura } of aberturas) assert.ok(!ecra.includes(abertura), `denunciou: ${abertura}`);
  await capturar('surpresa');
  await escolher(/^1000$/);
  await comecar();
  for (let i = 0; i < 5; i++) await jogarAlguma();
  await desistir();
  await cartao();
  await aoTabuleiro();
  assert.ok((await botoes()).some((b) => /Outra\s+surpresa/.test(b)));
  await capturar('fim-da-surpresa');
  await tocar(/Outra\s+surpresa/);
  await pagina.locator('button:visible', { hasText: /^Começar$/ }).waitFor();

  // Uma importada, com acentos e um nome comprido: joga-se e conta como as outras.
  await irPara(pagina, { tipo: 'contra' });
  await escolher(IMPORTADA.nome);
  await escolher('Qualquer variante');
  await comecar();
  await haver(IMPORTADA.jogadas - 3);
  for (let i = 0; i < 5; i++) await jogarAlguma();
  await desistir();
  assert.match(await cartao(), /Seguiram a abertura até à jogada/);
  assert.equal(Object.keys((await guardado()).recordes).filter((k) => /^contra-defesa-nao-tao[a-z0-9-]*-n$/.test(k)).length, 1);
}

const IMPORTADA = { nome: 'Defesa não tão conhecida, com um nome comprido e acentuação', jogadas: 8 };
const PGN = `[Event "${IMPORTADA.nome}"]\n[Variante "Única"]\n[Linha "Principal"]\n\n1. e4 b6 2. d4 Bb7 3. Nc3 e6 4. Nf3 Bb4 *`;
/** Inventadas: duas contra a Caro-Kann e uma contra a London. */
const PARTIDAS = [
  ['brancas', 'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6'],
  ['brancas', 'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 g1f3 b8c6'],
  ['pretas', 'd2d4 d7d5 c1f4 g8f6 e2e3 e7e6 g1f3 c7c5'],
].map(([cor, lances], i) => ({ id: `contra${i}`, quando: Date.UTC(2026, 11, 1 + i), cor, resultado: 'perdi', lances }));

async function ensaiar(nome: string, opcoes: Record<string, unknown>, parte: string, fazer: (pagina: any) => Promise<void>): Promise<void> {
  const inicio = performance.now();
  const contexto = await navegador.newContext({ ...opcoes, serviceWorkers: 'block' });
  const pagina = await contexto.newPage();
  pagina.setDefaultTimeout(20_000);
  const falhas: string[] = [];
  pagina.on('pageerror', (e: Error) => falhas.push(e.message));
  await pagina.goto(site.url);
  await escolherNivel(pagina);
  await pagina.waitForTimeout(300);
  await pagina.evaluate(
    ([partidas, dados, progresso, nova]: string[]) => {
      localStorage.setItem(partidas!, dados!);
      localStorage.setItem(progresso!, JSON.stringify({ ...JSON.parse(localStorage[progresso!] ?? '{}'), importadas: [JSON.parse(nova!)] }));
    },
    [CHAVE_DAS_PARTIDAS, JSON.stringify({ versao: 1, nome: '', partidas: PARTIDAS }), PROGRESSO, JSON.stringify({ nome: IMPORTADA.nome, pgn: PGN, cor: 'pretas' })],
  );
  await pagina.reload();
  await pagina.waitForTimeout(300);
  try {
    await fazer(pagina);
    assert.deepEqual(falhas, []);
  } catch (erro) {
    if (capturas) await pagina.screenshot({ path: `${capturas}/falhou-${nome}-${parte}.png` });
    throw new Error(`${nome}, ${parte}`, { cause: erro });
  } finally {
    await contexto.close();
  }
  console.log(`${nome}, ${parte}: certo (${Math.round((performance.now() - inicio) / 1000)} s)`);
}

const site = await servir('dist');
const navegador = await chromium.launch();
const PC = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: capturas ? 2 : 1 };
const TELEMOVEL = { ...devices['iPhone 13'], defaultBrowserType: undefined };
const terco = (qual: number) => aberturas.filter((_, i) => i % 3 === qual);
const tarefas = [
  () => ensaiar('telemovel', TELEMOVEL, 'história', (p) => historia('telemovel', p)),
  () => ensaiar('pc', PC, 'história', (p) => historia('pc', p)),
  () => ensaiar('telemovel', TELEMOVEL, 'armadilhas', (p) => armadilhas('telemovel', p)),
  () => ensaiar('pc', PC, 'armadilhas', (p) => armadilhas('pc', p)),
  () => ensaiar('telemovel', TELEMOVEL, 'casos raros', (p) => casosRaros('telemovel', p)),
  () => ensaiar('pc', PC, 'casos raros', (p) => casosRaros('pc', p)),
  () => ensaiar('telemovel', TELEMOVEL, 'surpresas', (p) => surpresas('telemovel', p)),
  () => ensaiar('pc', PC, 'surpresas', (p) => surpresas('pc', p)),
  ...[0, 1, 2].flatMap((qual) => [
    () => ensaiar('telemovel', TELEMOVEL, `desde a primeira jogada, parte ${qual + 1}`, (p) => seguirAsLinhas('telemovel', p, terco(qual).map((a) => linhaPara(a, true)), true)),
    () => ensaiar('pc', PC, `já na variante, parte ${qual + 1}`, (p) => seguirAsLinhas('pc', p, terco(qual).map((a) => linhaPara(a, false)), false)),
  ]),
];
/** Mais ao mesmo tempo, e o computador deixa de responder a tempo aos toques. */
const DE_CADA_VEZ = 8;
const resultados: PromiseSettledResult<void>[] = [];
await Promise.all(
  Array.from({ length: DE_CADA_VEZ }, async () => {
    for (let t = tarefas.shift(); t; t = tarefas.shift()) resultados.push(...(await Promise.allSettled([t()])));
  }),
);
await navegador.close();
site.fechar();
for (const r of resultados) if (r.status === 'rejected') console.error(r.reason);
if (resultados.some((r) => r.status === 'rejected')) process.exit(1);
console.log(`Contra uma abertura: ${aberturas.length} aberturas nos dois começos, tudo certo.`);
