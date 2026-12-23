import { el } from './dom.ts';

/** Descarrega um texto como ficheiro. */
export function guardarFicheiro(nome: string, texto: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const ligacao = el('a', { href: url, download: nome });
  document.body.append(ligacao);
  ligacao.click();
  ligacao.remove();
  // Dá tempo ao navegador para começar a descarregar.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Abre a escolha de ficheiro e entrega o conteúdo. */
export function pedirFicheiro(aceita: string, aoLer: (texto: string, nome: string) => void): void {
  const entrada = el('input', { type: 'file', accept: aceita, hidden: true });
  entrada.addEventListener('change', async () => {
    const ficheiro = entrada.files?.[0];
    if (ficheiro) aoLer(await ficheiro.text(), ficheiro.name);
    entrada.remove();
  });
  document.body.append(entrada);
  entrada.click();
}
