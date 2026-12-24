/**
 * Mede a fluidez da mesa de jogo numa partida de 150 jogadas, com o processador 4 vezes mais lento, em PC e telemóvel.
 * Com a pasta de uma versão antiga, mede as duas. Precisa do Playwright.
 *   npm run fluidez [-- pasta do código antigo]
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { chromium, devices, servir } from './ensaio.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- As páginas são do Playwright, que não tem tipos aqui. */
const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const ABRANDAR = 4;
const JOGADAS = 30;
const PASSOS = 100;
const INTERVALO_DAS_SETAS_MS = 33;

export interface Medida {
  /** Trabalho do processador por jogada, em ms. */
  trabalho: number;
  /** Quantas imagens em 100 chegaram atrasadas (mais de 25 ms). */
  atrasadas: number;
  /** A maior paragem, em ms. */
  paragem: number;
  botoesCriados: number;
  /** Quantas vezes a barra arrancou por jogada. */
  arranques: number;
  /** Até onde a jogada atual ficou fora da lista, em píxeis, a andar depressa. */
  paraTras: number;
}

/** Compila a bancada com o código que está em `codigo`. */
async function compilar(codigo: string, destino: string): Promise<void> {
  await build({
    root: join(RAIZ, 'scripts/bancada'),
    configFile: false,
    base: './',
    logLevel: 'error',
    resolve: { alias: [{ find: /^\.\.\/\.\.\/src\//, replacement: `${resolve(codigo)}/src/` }] },
    build: { outDir: destino, emptyOutDir: true },
  });
}

/** Corre na página: conta imagens, botões e arranques da barra até se mandar parar. */
function observar(): void {
  const imagens: number[] = [];
  let [ultima, aCorrer] = [performance.now(), true];
  const lista = document.querySelector('.jogadas') as HTMLElement;
  const contas = { botoes: 0, arranques: 0, paraTras: 0 };
  const passo = () => {
    const agora = performance.now();
    imagens.push(agora - ultima);
    ultima = agora;
    const atual = lista.querySelector('[aria-current]');
    if (atual) {
      const [a, l] = [atual.getBoundingClientRect(), lista.getBoundingClientRect()];
      contas.paraTras = Math.max(contas.paraTras, l.left - a.right, a.left - l.right, l.top - a.bottom, a.top - l.bottom);
    }
    if (aCorrer) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
  const olheiro = new MutationObserver((mudancas) => {
    for (const { addedNodes } of mudancas) {
      for (const no of addedNodes) if (no instanceof Element) contas.botoes += no.matches('button') ? 1 : no.querySelectorAll('button').length;
    }
  });
  olheiro.observe(lista, { childList: true, subtree: true });
  const contar = (e: Event) => void ((e as TransitionEvent).propertyName === 'transform' && contas.arranques++);
  document.querySelector('.vantagem')!.addEventListener('transitionrun', contar);
  Object.assign(window, { parar: () => ((aCorrer = false), olheiro.disconnect(), { imagens: imagens.slice(1), ...contas }) });
}

async function medir(pasta: string, opcoes: object): Promise<{ juntar: Medida; setas: Medida }> {
  const site = await servir(pasta);
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext(opcoes);

  async function uma(n: number, noFim: boolean, vezes: number, fazer: (pagina: any) => Promise<void>): Promise<Medida> {
    const pagina = await contexto.newPage();
    pagina.on('pageerror', (e: Error) => console.error(e.message));
    await pagina.goto(site.url);
    await pagina.evaluate(([quantas, fim]: [number, boolean]) => (window as any).bancada.preparar(quantas, fim), [n, noFim]);
    await pagina.waitForTimeout(600);
    const cdp = await contexto.newCDPSession(pagina);
    await cdp.send('Performance.enable');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: ABRANDAR });
    const gasto = async () =>
      (await cdp.send('Performance.getMetrics')).metrics.find((m: { name: string }) => m.name === 'TaskDuration').value * 1000;
    await pagina.evaluate(observar);
    const antes = await gasto();
    await fazer(pagina);
    const trabalho = ((await gasto()) - antes) / vezes;
    const { imagens, botoes, arranques, paraTras } = await pagina.evaluate(() => (window as any).parar());
    await pagina.close();
    return {
      trabalho,
      atrasadas: (100 * imagens.filter((ms: number) => ms > 25).length) / imagens.length,
      paragem: Math.max(...imagens),
      botoesCriados: botoes / vezes,
      arranques: arranques / vezes,
      paraTras,
    };
  }

  try {
    const juntar = await uma(300 - JOGADAS, false, JOGADAS, (pagina) =>
      pagina.evaluate(async (vezes: number) => {
        for (let i = 0; i < vezes; i++) {
          (window as any).bancada.juntar();
          await new Promise((r) => setTimeout(r, 260));
        }
      }, JOGADAS),
    );
    const setas = await uma(300, true, PASSOS, (pagina) =>
      pagina.evaluate(async ([vezes, intervalo]: [number, number]) => {
        for (let i = 0; i < vezes; i++) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
          await new Promise((r) => setTimeout(r, intervalo));
        }
      }, [PASSOS, INTERVALO_DAS_SETAS_MS]),
    );
    return { juntar, setas };
  } finally {
    await navegador.close();
    site.fechar();
  }
}

const temporaria = mkdtempSync(join(tmpdir(), 'fluidez-'));
const versoes = [...(process.argv[2] ? [{ nome: 'antes', codigo: process.argv[2] }] : []), { nome: 'agora', codigo: RAIZ }];
const n = (x: number) => x.toFixed(1).replace('.', ',');
try {
  await Promise.all(versoes.map(({ nome, codigo }) => compilar(codigo, join(temporaria, nome))));
  console.log('| Onde | O quê | Versão | Trabalho por jogada (ms) | Imagens atrasadas (%) | Pior paragem (ms) | Botões criados | Arranques da barra | Fora da lista (px) |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  // Uma de cada vez: ao mesmo tempo, roubavam o processador umas às outras.
  for (const [onde, opcoes] of [['PC', { viewport: { width: 1280, height: 800 } }], ['Telemóvel', devices['iPhone 13']]] as const) {
    for (const { nome } of versoes) {
      const { juntar, setas } = await medir(join(temporaria, nome), opcoes);
      for (const [oque, m] of [['Juntar jogadas', juntar], ['Setas depressa', setas]] as const) {
        console.log(`| ${onde} | ${oque} | ${nome} | ${n(m.trabalho)} | ${n(m.atrasadas)} | ${Math.round(m.paragem)} | ${n(m.botoesCriados)} | ${n(m.arranques)} | ${Math.round(m.paraTras)} |`);
      }
    }
  }
} finally {
  rmSync(temporaria, { recursive: true, force: true });
}
