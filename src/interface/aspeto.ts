import type { Preferencias } from './preferencias.ts';

/** Iguais a --fundo no estilo.css: pintam a barra do telemóvel. */
const FUNDO = { claro: '#f4efe4', escuro: '#1d2421' };

const prefereClaro = matchMedia('(prefers-color-scheme: light)');

/** Põe na página o tema e as cores do tabuleiro escolhidos. */
export function aplicarAspeto({ tema, tabuleiro }: Preferencias): void {
  const final = tema === 'auto' ? (prefereClaro.matches ? 'claro' : 'escuro') : tema;
  document.documentElement.dataset['tema'] = final;
  document.documentElement.dataset['tabuleiro'] = tabuleiro;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = FUNDO[final];
}

/** No automático, acompanha o aparelho quando ele muda de dia para noite. */
export const acompanharOAparelho = (preferencias: Preferencias): void =>
  prefereClaro.addEventListener('change', () => aplicarAspeto(preferencias));
