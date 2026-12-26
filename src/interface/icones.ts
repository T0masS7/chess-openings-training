/** Ícones desenhados pela app: são iguais em todos os aparelhos e funcionam sem internet. */
const CAMINHOS = {
  definicoes:
    'M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.6 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.4 2.5h4l.4-2.5c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4zM13 15.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4z',
  voltar: 'M15.5 4.5 8 12l7.5 7.5 1.8-1.8L11.6 12l5.7-5.7z',
  jogar: 'M8 5v14l11-7z',
  // Um calendário com um visto.
  hoje: 'M7 2.5h2v2h6v-2h2v2h3.5v16h-17v-16H7zM5.5 9v9.5h13V9zM11 17.2l-3-3 1.4-1.4 1.6 1.6 3.9-3.9 1.4 1.4z',
  // Uma seta a voltar atrás.
  erro: 'M12 5V1.5L6.5 6.5 12 11.5V8a5.5 5.5 0 1 1-5.5 5.5h-3A8.5 8.5 0 1 0 12 5z',
  // Uma peça de puzzle.
  puzzle:
    'M9.6 4.6a2.4 2.4 0 1 1 4.8 0c0 .5-.1.9-.4 1.4h5V11c.5-.3.9-.4 1.4-.4a2.4 2.4 0 1 1 0 4.8c-.5 0-.9-.1-1.4-.4v5.5h-5.5c.3-.5.4-.9.4-1.4a2.4 2.4 0 1 0-4.8 0c0 .5.1.9.4 1.4H4V15c.5.3.9.4 1.4.4a2.4 2.4 0 1 0 0-4.8c-.5 0-.9.1-1.4.4V6h6c-.3-.5-.4-.9-.4-1.4z',
  // Um tabuleiro de quatro casas.
  aberturas: 'M3.5 3.5h17v17h-17zM5.5 5.5V12H12V5.5zM12 12v6.5h6.5V12z',
  // Um alvo.
  praticar:
    'M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  // Um triângulo de aviso.
  perigo: 'M12 3 22.5 21h-21zM12 7 5 19h14zM11 10.5h2v4.5h-2zM11 16.2h2v1.8h-2z',
  // Uma escada a subir.
  sequencia: 'M3 20.5v-5h5v-5h5v-5h8v3h-5v5h-5v5H6v2z',
  // Um visto.
  certo: 'M9.2 16.6 4.6 12l-2 2 6.6 6.6L22 7.8l-2-2z',
  // Uma torre.
  final: 'M5 3h3v2.5h2.5V3h3v2.5H16V3h3v6l-2.5 2v6H19v4H5v-4h2.5v-6L5 9zM9.5 11v6h5v-6z',
  // Um apito de treinador.
  treinador:
    'M9 8.5h12.5v4.2h-6.1A6.5 6.5 0 1 1 9 8.5zM9 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10.6 2.5h2v3.8h-2zM5.3 3.7l1.8-.8 1.5 3.4-1.8.8zM16.1 2.9l1.8.8-1.5 3.4-1.8-.8z',
  // Uma lupa.
  partidas:
    'M10.5 3a7.5 7.5 0 0 1 6 12l5 5-1.6 1.6-5-5A7.5 7.5 0 1 1 10.5 3zM10.5 5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z',
  // As fases de uma partida: um peão, um bispo e um rei.
  abertura:
    'M12 3a4.2 4.2 0 0 1 2.6 7.5h2.2v2h-2.3c.3 2.4 1.4 4.1 3.3 5.3V21H6.2v-3.2c1.9-1.2 3-2.9 3.3-5.3H7.2v-2h2.2A4.2 4.2 0 0 1 12 3z',
  'meio-jogo':
    'M12 1.6a1.7 1.7 0 0 1 1.3 2.8c2.3 1.9 3.7 4.3 3.7 6.6 0 1.8-.8 3.2-2.1 4.1l.6 2.4h2.3V21H6.2v-3.5h2.3l.6-2.4C7.8 14.2 7 12.8 7 11c0-2.3 1.4-4.7 3.7-6.6A1.7 1.7 0 0 1 12 1.6zM13.5 6.9l-2.9 4.2 1.5 1 2.9-4.2z',
  rei:
    'M11 1.5h2v1.8h1.9v1.9H13v2.3c3.7-1.7 7.8.3 7.8 3.8 0 2.2-1.5 4.1-3.4 5.2V21H6.6v-4.5c-1.9-1.1-3.4-3-3.4-5.2 0-3.5 4.1-5.5 7.8-3.8V5.2H9.1V3.3H11z',
  // Uma casa marcada numa grelha.
  coordenadas: 'M3.5 3.5h17v17h-17zM5.5 5.5v3.7h3.7V5.5zM10.7 5.5v3.7h7.8V5.5zM5.5 10.7v7.8h3.7v-7.8z',
  // Três barras a crescer.
  progresso: 'M4 13h4v7.5H4zM10 8.5h4v12h-4zM16 3.5h4v17h-4z',
  // Duas setas que se cruzam.
  misturar: 'M3 6h4.2l9 10H18v-2.5l4 3.5-4 3.5V18h-2.7l-9-10H3zM18 3.5 22 7l-4 3.5V8h-1.8l-2.4 2.7-1.4-1.5L15.3 6H18zM3 16h3.3l2.5-2.8 1.3 1.5L7.2 18H3z',
  // Um relâmpago.
  castigar: 'M13.5 2 4 14h6.2L9 22l10.5-13h-6.7z',
  // Uma taça.
  ganhos:
    'M7 3h10v2h3.5v3c0 2.6-1.8 4.3-4.1 4.6A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1a5 5 0 0 1-3.4-2.3C5.3 12.3 3.5 10.6 3.5 8V5H7zM5.5 7v1c0 1 .5 1.9 1.5 2.3V7zM17 7v3.3c1-.4 1.5-1.3 1.5-2.3V7z',
  // Uma pessoa.
  realista: 'M12 3a4.3 4.3 0 1 1 0 8.6A4.3 4.3 0 0 1 12 3zM12 13.2c4.7 0 8 2.6 8 6.3v1H4v-1c0-3.7 3.3-6.3 8-6.3z',
  // Um escudo.
  seguras: 'M12 2.3 4 5.2v6.3c0 4.9 3.3 8.6 8 10.2 4.7-1.6 8-5.3 8-10.2V5.2zM12 4.5l6 2.1v4.9c0 3.8-2.4 6.6-6 8z',
  // Uma balança.
  comer: 'M11 3h2v2l6 1.2 2.7 6.8h-6.2l2-5L13 7v12h4v2H7v-2h4V7L6.5 8l2 5H2.3L5 6.2 11 5z',
  inicio: 'M6 5h2.5v14H6zM19 5v14l-9.5-7z',
  anterior: 'M16.5 5v14L7 12z',
  seguinte: 'M7.5 5v14l9.5-7z',
  fim: 'M15.5 5H18v14h-2.5zM5 5v14l9.5-7z',
  som: 'M3 9.5v5h4l5 4.5V5L7 9.5zM15 8.5v7a4 4 0 0 0 0-7zM15 4.2v2.1a6 6 0 0 1 0 11.4v2.1a8 8 0 0 0 0-15.6z',
  semSom:
    'M3 9.5v5h4l5 4.5V5L7 9.5zM21.5 9.4 20.1 8l-2.6 2.6L14.9 8l-1.4 1.4 2.6 2.6-2.6 2.6 1.4 1.4 2.6-2.6 2.6 2.6 1.4-1.4-2.6-2.6z',
} as const;

export type NomeDoIcone = keyof typeof CAMINHOS;

const SVG = 'http://www.w3.org/2000/svg';

export function icone(nome: NomeDoIcone): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icone');
  // Quem dá o nome ao botão é o texto ou o aria-label, nunca o desenho.
  svg.setAttribute('aria-hidden', 'true');
  const caminho = document.createElementNS(SVG, 'path');
  caminho.setAttribute('d', CAMINHOS[nome]);
  caminho.setAttribute('fill-rule', 'evenodd');
  svg.append(caminho);
  return svg;
}
