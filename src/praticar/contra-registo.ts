import { resumoCurto, type Resultado } from '../partidas/partida-guardada.ts';
import type { Progresso } from '../progresso/progresso.ts';

/**
 * Quantas vezes treinaste contra cada abertura, e como correu. Fica nos recordes, que a 7.2 e a 7.3 já guardam e
 * exportam mesmo sem os conhecerem. Não mexe no progresso das tuas linhas.
 */

/** Um recorde só aceita letras sem acentos, números e hífens, até 40. Contam-se aqui o "contra-" e o "-n". */
const LETRAS_DO_NOME = 16;

/**
 * Um código curto para a abertura, sempre igual para o mesmo nome. As letras são para se perceber qual é. O número feito
 * a partir do nome inteiro separa as que só mudam num acento ou para lá do que se vê.
 */
export function codigoDaAbertura(nome: string): string {
  const inteiro = nome.normalize('NFC');
  const letras = inteiro
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, LETRAS_DO_NOME)
    .replace(/^-+|-+$/g, '');
  return [letras, resumoCurto(inteiro)].filter(Boolean).join('-');
}

export interface Registo {
  vezes: number;
  ganhas: number;
  empates: number;
  perdidas: number;
}

const nomes = (abertura: string) => {
  const codigo = codigoDaAbertura(abertura);
  return { vezes: `contra-${codigo}-n`, ganhei: `contra-${codigo}-g`, empatei: `contra-${codigo}-e` } as const;
};

export function registoContra(progresso: Pick<Progresso, 'recorde'>, abertura: string): Registo {
  const { vezes: n, ganhei, empatei } = nomes(abertura);
  const [ganhas, empates] = [progresso.recorde(ganhei), progresso.recorde(empatei)];
  // Ao juntar dois aparelhos fica o maior de cada número: podem deixar de bater certo uns com os outros.
  const vezes = Math.max(progresso.recorde(n), ganhas + empates);
  return { vezes, ganhas, empates, perdidas: vezes - ganhas - empates };
}

export function anotarContra(progresso: Pick<Progresso, 'recorde' | 'baterRecorde'>, abertura: string, resultado: Resultado): void {
  const { vezes, ...por } = nomes(abertura);
  const mais1 = (nome: typeof vezes | typeof por.ganhei | typeof por.empatei) => progresso.baterRecorde(nome, progresso.recorde(nome) + 1);
  const { vezes: antes } = registoContra(progresso, abertura);
  progresso.baterRecorde(vezes, antes + 1);
  if (resultado !== 'perdi') mais1(por[resultado]);
}

const contar = (n: number, um: string, varios: string): string | false => n > 0 && `${n} ${n === 1 ? um : varios}`;

/** "Treinaste 3 vezes: 1 vitória, 1 empate e 1 derrota." Vazio se ainda não treinaste. */
export function dizerRegisto({ vezes, ganhas, empates, perdidas }: Registo): string {
  if (vezes === 0) return '';
  const partes = [contar(ganhas, 'vitória', 'vitórias'), contar(empates, 'empate', 'empates'), contar(perdidas, 'derrota', 'derrotas')].filter((p) => p !== false);
  const juntas = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : partes[0]!;
  return `Treinaste ${vezes === 1 ? '1 vez' : `${vezes} vezes`}: ${juntas}.`;
}
