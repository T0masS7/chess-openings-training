/**
 * Os nomes que mudaram da versão 2 para a 3. Servem para o "Continuar treino" encontrar o que
 * ficou guardado no aparelho e para a pesquisa aceitar também os nomes em português.
 */

/** Por abertura: nome antigo da variante → nome novo. */
export const VARIANTES_ANTIGAS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'Caro-Kann': {
    Avanço: 'Advance Variation',
    Troca: 'Exchange Variation',
    Clássica: 'Classical Variation',
    'Contra 2.Bc4': 'Hillbilly Attack',
    'Contra 2.d3': 'Breyer Variation',
    'Contra 2.c4': 'Accelerated Panov Attack',
    'Fantasia (3.f3)': 'Fantasy Variation (Maróczy)',
  },
  'Sistema London': {
    'Contra ...e5 (Gambito Englund)': 'Englund Gambit',
    'Contra ...e6': 'Horwitz Defense',
    'Contra ...Cc6': 'Mikenas Defense',
    'Contra ...f5 (Holandesa)': 'Dutch Defense',
  },
};

/** Nome novo da linha → como se chamava. */
export const LINHAS_ANTIGAS: Readonly<Record<string, string>> = {
  'Short Variation': 'Variante Curta',
  'Tal Variation': 'Variante Tal',
  'Van der Wiel Attack': 'Ataque Van der Wiel',
  'Bayonet Attack: 6.e6': 'Ataque Baioneta',
  'Bayonet Attack: 6.h4': 'Ataque Baioneta',
  'Rubinstein Variation': 'Linha principal',
  'Panov Attack, Main Line: 7.cxd5': 'Ataque Panov, linha principal',
  'Panov Attack, Main Line: 7.Bd3': 'Ataque Panov',
  'Spassky Variation': 'Linha principal',
  'Spassky Variation, por 3.Cd2': 'Por outra ordem de jogadas',
  'Flohr Variation': 'Cavalo por h3',
  'Exchange Variation': 'Troca',
  'Two Knights Attack, Mindeno Variation, Exchange Line': 'Dois cavalos',
  'Advance Variation, Short Variation': 'Avanço',
  'Endgame Variation': 'Sossegada',
  'Schaeffer Gambit': 'Recuo imediato',
  'Classical Variation, Spassky Variation': 'Clássica',
  'Goldman Variation': 'Dama cedo',
  'Dinic Gambit': 'Armadilha',
  'Modern Variation: 5.Cc3': 'Troca dupla',
  'Modern Variation: 5.Bb5+': 'Xeque em b5',
  'Panov Attack, Main Line': 'Panov',
  'Advance Variation, por 2.e5': 'Avanço cedo',
  'Fantasy Variation (Maróczy): 5.dxe5': 'Fantasia',
  'Ulysses Gambit': 'Esquece o peão de e4',
  'Exchange Variation: 4.Bb5+': 'Troca',
  'Steinitz Countergambit: ...Bf5': '...c5 com ...Bf5',
  'Steinitz Countergambit: ...Db6 e o isco em f5': '...c5 com ...Db6',
  'Caro-Kann Defense: Exchange Variation, Rubinstein Variation': 'Troca em d4',
  'Main Line': 'A dama vai buscar b2',
  'Hartlaub-Charlick Gambit': 'Com 2...d6',
  'Soller Gambit Deferred': 'Com 3...f6',
};
