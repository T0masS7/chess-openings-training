import type { Classe } from '../../src/vantagem/classe.ts';

/** Uma camada de um desenho, num quadrado de 24 por 24. */
interface Camada {
  d: string;
  cheio?: string;
  traco?: string;
  largura?: number;
}
export interface Conjunto {
  nome: string;
  /** O tamanho na casa, em percentagem do lado. */
  lado: number;
  desenhos: Readonly<Record<Classe, readonly Camada[]>>;
}

const BRANCO = '#fff';
const ESCURO = '#14110c';

/** Um ponto de interrogação ou de exclamação, com o centro em (x, y) e o tamanho `t`. */
const pergunta = (x: number, y: number, t: number): string =>
  `M${x - 3.2 * t} ${y - 3 * t}a${3.3 * t} ${3.3 * t} 0 1 1 ${5.1 * t} ${2.9 * t}c${-1.2 * t} ${0.8 * t} ${-1.9 * t} ${1.3 * t} ${-1.9 * t} ${2.6 * t}M${x} ${y + 6 * t}v.1`;
const exclama = (x: number, y: number, t: number): string => `M${x} ${y - 6 * t}v${7.6 * t}M${x} ${y + 6 * t}v.1`;

const COROA = 'M4.6 17.8 3.4 7.6l4.8 3.6L12 4.6l3.8 6.6 4.8-3.6-1.2 10.2z';
const UMA_SETA = 'M6.8 15l5.2-5.6 5.2 5.6';
const DUAS_SETAS = 'M6.8 12.2 12 6.8l5.2 5.4M6.8 17.8l5.2-5.4 5.2 5.4';
const AMPULHETA = 'M7 5h10M7 19h10M8.4 5c0 4.4 3.6 4.8 3.6 7s-3.6 2.6-3.6 7M15.6 5c0 4.4-3.6 4.8-3.6 7s3.6 2.6 3.6 7';
const TORRE = 'M6 4h3v2h1.6V4h2.8v2H15V4h3v5l-2 1.6.6 5.2 1.9 1.6V20h-13v-2.6l1.9-1.6.6-5.2L6 9z';
const PEAO = 'M12 3.6a3.5 3.5 0 0 1 2.1 6.3c.3 2.8 1.3 4.6 3.4 6.3V20h-11v-3.8c2.1-1.7 3.1-3.5 3.4-6.3A3.5 3.5 0 0 1 12 3.6z';

const CORES: Readonly<Record<Classe, string>> = {
  melhor: '#00875a', otima: '#2f9e1f', boa: '#6d8f00', teoria: '#8b5522',
  imprecisa: '#ffc21a', erro: '#f0640a', 'erro-grave': '#d6142b', oportunidade: '#1769d8',
};
const TINTA: Readonly<Record<Classe, string>> = { ...(Object.fromEntries(Object.keys(CORES).map((c) => [c, BRANCO])) as Record<Classe, string>), imprecisa: ESCURO };

/** Uma forma cheia, com contorno branco e, por fora, um risco escuro: vê-se em casas claras e escuras. */
const base = (classe: Classe, d: string): Camada[] => [
  { d, cheio: ESCURO, traco: ESCURO, largura: 3 },
  { d, cheio: CORES[classe], traco: BRANCO, largura: 1.5 },
];
const risco = (classe: Classe, d: string, largura = 2.9): Camada => ({ d, traco: TINTA[classe], largura });
const mancha = (classe: Classe, d: string): Camada => ({ d, cheio: TINTA[classe] });

const AZULEJO = 'M5 1h14a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z';
const azulejo = (classe: Classe, ...dentro: Camada[]): Camada[] => [...base(classe, AZULEJO), ...dentro];

/** Só o traço, com contorno claro e, por fora, escuro. */
const solto = (classe: Classe, d: string, largura = 3.6, cheio = false): Camada[] =>
  [[ESCURO, 5], [BRANCO, 3], [CORES[classe], 0]].map(([cor, mais]) => ({ d, traco: cor as string, largura: largura + (mais as number), ...(cheio && { cheio: cor as string }) }));

export const CONJUNTOS_DE_ICONES: readonly Conjunto[] = [
  {
    nome: '1. Selos',
    lado: 44,
    desenhos: {
      melhor: [...base('melhor', 'M12 .8 22 3.6v8.6c0 5.6-4.4 9-10 11-5.6-2-10-5.4-10-11V3.6z'), { d: COROA, cheio: BRANCO }],
      otima: [...base('otima', 'M12 .6l10.2 5.7v11.4L12 23.4 1.8 17.7V6.3z'), risco('otima', DUAS_SETAS)],
      boa: [...base('boa', 'M8.5 3.5h7a8.5 8.5 0 0 1 0 17h-7a8.5 8.5 0 0 1 0-17z'), risco('boa', UMA_SETA)],
      teoria: [...base('teoria', 'M3.5 1h17v22L12 17.4 3.5 23z'), risco('teoria', 'M7.8 6.4h8.4M7.8 11.4h8.4', 2.4)],
      imprecisa: [...base('imprecisa', 'M12 .8 23.6 22.6H.4z'), risco('imprecisa', pergunta(9.4, 15, 0.72) + exclama(15.3, 15, 0.72), 2.3)],
      erro: [...base('erro', 'M1.5 1.5h21v21h-21z'), risco('erro', pergunta(12.4, 11.8, 1.15), 3.1)],
      'erro-grave': [...base('erro-grave', 'M7.2.8h9.6l6.4 6.4v9.6l-6.4 6.4H7.2L.8 16.8V7.2z'), risco('erro-grave', pergunta(7.8, 12, 0.92) + pergunta(16.8, 12, 0.92), 2.6)],
      oportunidade: [...base('oportunidade', 'M12 .3 23.7 12 12 23.7.3 12z'), risco('oportunidade', 'M8.4 6.6h7.2M8.4 17.4h7.2M9.4 6.6c0 3.4 2.6 3.8 2.6 5.4s-2.6 2-2.6 5.4M14.6 6.6c0 3.4-2.6 3.8-2.6 5.4s2.6 2 2.6 5.4', 1.9)],
    },
  },
  {
    nome: '2. Peças',
    lado: 42,
    desenhos: {
      melhor: azulejo('melhor', mancha('melhor', COROA)),
      otima: azulejo('otima', mancha('otima', TORRE)),
      boa: azulejo('boa', mancha('boa', PEAO)),
      teoria: azulejo('teoria', { d: 'M6 4h12v16H6z', cheio: BRANCO }, { d: 'M8.6 8.4h6.8M8.6 12h6.8M8.6 15.6h4', traco: CORES.teoria, largura: 1.7 }),
      imprecisa: azulejo('imprecisa', risco('imprecisa', pergunta(8.2, 12, 1) + exclama(17, 12, 1), 2.9)),
      erro: azulejo('erro', risco('erro', pergunta(12.4, 12, 1.2), 3.3)),
      'erro-grave': azulejo('erro-grave', risco('erro-grave', pergunta(7.7, 12, 0.95) + pergunta(17, 12, 0.95), 2.7)),
      oportunidade: azulejo('oportunidade', risco('oportunidade', AMPULHETA, 2.3)),
    },
  },
  {
    nome: '3. Tinta',
    lado: 44,
    desenhos: {
      melhor: solto('melhor', COROA, 1.4, true),
      otima: solto('otima', DUAS_SETAS),
      boa: solto('boa', UMA_SETA, 4),
      teoria: solto('teoria', 'M4.5 20C7 12 12 6 20 3.5c.4 7-4.5 12.6-12.6 12.9', 2.8),
      imprecisa: solto('imprecisa', pergunta(7.6, 12, 1.25) + exclama(18.4, 12, 1.25), 3.2),
      erro: solto('erro', pergunta(12.4, 12, 1.4), 3.8),
      'erro-grave': solto('erro-grave', pergunta(6.6, 12, 1.15) + pergunta(18, 12, 1.15), 3.2),
      oportunidade: solto('oportunidade', AMPULHETA, 2.6),
    },
  },
];

export const emSvg = (camadas: readonly Camada[]): string =>
  camadas
    .map(({ d, cheio = 'none', traco = 'none', largura = 0 }) => `<path d="${d}" fill="${cheio}" stroke="${traco}" stroke-width="${largura}" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('');
