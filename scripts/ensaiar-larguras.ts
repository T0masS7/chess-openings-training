/**
 * Abre os ecrãs em várias larguras, com os textos mais compridos, e falha se algum ficar mais largo do que a janela.
 * Uso: npm run build && npm run larguras
 */
import { fileURLToPath } from 'node:url';
import { CHAVE_DAS_PARTIDAS, chromium, PARTIDA_DE_ENSAIO, servir } from './ensaio.ts';

const LARGURAS = [360, 768, 860, 1040, 1280, 1600];
const PAGINAS: Record<string, unknown>[] = [
  { tipo: 'inicio' }, { tipo: 'aberturas' }, { tipo: 'abertura', origem: { abertura: 'Caro-Kann' } },
  { tipo: 'praticar' }, { tipo: 'puzzles' }, { tipo: 'perigo' }, { tipo: 'sequencia' }, { tipo: 'coordenadas' },
  { tipo: 'finais' }, { tipo: 'jogar' }, { tipo: 'partidas' }, { tipo: 'partida', id: PARTIDA_DE_ENSAIO.id },
  { tipo: 'treino', origem: { abertura: 'Caro-Kann' } }, { tipo: 'progresso' }, { tipo: 'nivel' }, { tipo: 'definicoes' },
];
const PASTA = process.argv[2] ?? fileURLToPath(new URL('../dist', import.meta.url));

const site = await servir(PASTA);
const navegador = await chromium.launch();

async function ensaiar(largura: number): Promise<string[]> {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: 760 }, serviceWorkers: 'block' });
  contexto.setDefaultTimeout(8000);
  const pagina = await contexto.newPage();
  const problemas: string[] = [];
  pagina.on('pageerror', (e: Error) => problemas.push(`${largura}: ${e.message}`));
  await pagina.addInitScript(
    ([chave, partidas]: string[]) => localStorage.setItem(chave!, partidas!),
    [CHAVE_DAS_PARTIDAS, JSON.stringify({ versao: 1, nome: '', partidas: [PARTIDA_DE_ENSAIO] })],
  );
  await pagina.goto(site.url);
  await pagina.locator('button', { hasText: /^400/ }).click();
  await pagina.locator('button', { hasText: 'Treinar nos 400' }).click();
  for (const p of PAGINAS) {
    const nome = `${String(p['tipo'])} a ${largura} px`;
    await pagina.evaluate((nova: unknown) => {
      history.replaceState({ pagina: nova, nivel: 1, altura: 0 }, '');
      dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
    }, p);
    await pagina.waitForTimeout(450);
    const excesso: number = await pagina.evaluate(() => {
      // O pior caso de cada texto que muda durante o jogo.
      for (const e of document.querySelectorAll('.efeito')) {
        e.innerHTML = '<span class="selo erro-grave">Oportunidade perdida: Cxd8=D+</span><small>mate em 14 contra ti → mate em 12 contra ti</small>';
      }
      return document.documentElement.scrollWidth - innerWidth;
    });
    if (excesso > 0) problemas.push(`${nome}: ${excesso} px a mais`);
  }
  await contexto.close();
  return problemas;
}

const problemas = (await Promise.all(LARGURAS.map(ensaiar))).flat();
await navegador.close();
site.fechar();
if (problemas.length > 0) {
  console.error(problemas.join('\n'));
  process.exit(1);
}
console.log(`Larguras: ${PAGINAS.length} ecrãs em ${LARGURAS.length} larguras, nenhum alarga a página.`);
