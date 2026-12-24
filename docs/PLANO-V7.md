# Plano da versão 7

## Contexto

A 6.2 mostra **onde** erraste, mas não mostra **porquê**. A versão 7 trata disso em três partes: perceber as tuas partidas (7.0), tapar buracos e aprender armadilhas (7.1) e treinar contra adversários mais reais (7.2). Continua simples: 10 minutos por dia, nível 400, tudo no aparelho.

### O que já confirmei, sem mexer em nada

| O quê | Resultado |
|---|---|
| O teu teste (Dd4-d3) no Stockfish da app | Dá certo: Cg3 castiga (+1,6 para as brancas) e Db6 é a melhor |
| As 13 armadilhas no Stockfish 19 | Todas ganham. A 11 (Exchange 6.O-O) ganha só um peão: fica escrito assim |
| Armadilhas contra as 282 linhas | Não há choques. Só a 11 prolonga uma linha que já existe |
| Perigos | 4.h4 e6? perde o bispo. 5.De2 Cd7?? 6.Cd6 é mate. 3.fxe5?? perde a torre |
| London com 2...Cc6 (abaixo de 1550) | É a resposta mais comum: 32%. Depois de 3.e3: Cf6 38%, Bf5 29%, e6 10%, f6 7%, e5 3% |
| Precisão por nível (cerca de 19 000 partidas do Lichess) | Sobe sempre: 53 aos 500, 73 aos 1200, 81 aos 2000. Mas varia muito de partida para partida |
| Fórmula da precisão | Lida no código do Lichess. Copio só a fórmula; o código é meu |
| Tempo de análise agora | 1,8 s para 81 posições, mais cerca de 0,4 s por posição revista com calma (aqui, sem telemóvel) |
| Fontes trychessmate, lwsed e carokannchess | Bloqueadas neste ambiente. Ver "Fontes" na 7.1 |

## Regras de trabalho

- Branches: `claude/v7-0-partidas`, `claude/v7-1-armadilhas`, `claude/v7-2-treino`. Commit, push e `docs/ESTADO.md` no fim de cada etapa.
- No início crio uma tarefa agendada que volta a esta sessão de 3 em 3 horas: "lê docs/ESTADO.md e continua". Se o trabalho já estiver a andar, não faz nada. Apago-a no fim.
- Só publico com tudo verde: testes, build, `validar`, CI do branch, ensaio de migração e revisor independente sem nada grave por corrigir. Publicar é um push normal na `main`. Se algo falhar, paro nessa parte e explico.
- Repositório público: as partidas de teste são inventadas ou do Lichess sem nomes. A amostra do Lichess fica fora do repositório; só entram as contas.
- Peso: a versão 7 toda pode somar até 400 KB comprimidos (hoje são 1,96 MB). Escrevo o peso e o tempo de análise de cada parte em `docs/ESTADO.md`.
- `[Event]` e jogadas das linhas atuais não mudam.

---

## 7.0 Perceber as minhas partidas

### A. Página que alarga
- **Reproduzi o erro** no site publicado, com uma partida inventada: a página fica 60 px mais larga a 1040 px, e 128 px a 860 px. A 1200 px já não acontece.
- **Causa** (`src/interface/estilo.css`): `.faixa .efeito` não deixa partir a linha, e os painéis dentro de `.treino` não têm `min-width: 0`.
- **Correção**, já experimentada no navegador: `min-width: 0` nos painéis e deixar a frase partir. A 1040 px o excesso passa a zero. A 860 px ainda sobra 1 px, que vem do botão, e também o corrijo.
- **Outros textos longos**: um ensaio no navegador abre cada ecrã a 360, 768, 860, 1040, 1280 e 1600 px com os textos mais longos e falha se a página ficar mais larga do que a janela. Volta a correr nas três partes.

### B. Perceber cada jogada
**1. Sequência** (`src/explicar/sequencia.ts`, novo). O motor já devolve a sequência (`variante` em `src/motor/motor.ts`), mas a app deita-a fora.
- `Analise` ganha um campo opcional `sequencias`, só nas posições com erro (até 6 meias-jogadas). As partidas antigas abrem na mesma.
- Partida já analisada: calcula só quando pedes, e guarda.
- Se a sequência vier curta e não for mate, peço ao motor a continuação até ter pelo menos 4.

**2. Motivo** (`src/explicar/motivo.ts`, novo). Seis regras: mate, peça sem defesa, ataque à descoberta, garfo, cravada, material.
- Usa `ganhoAoComer` e `vigiar` (`src/regras/perigo.ts`) e o estilo das frases de `src/praticar/perigos.ts`.
- **Peça sem defesa** e **material** só falam se a sequência ganhar mesmo material. **Ataque à descoberta**, **garfo** e **cravada** falam quando a jogada cria esse ataque e o motor confirma que a tua jogada foi um erro. A frase diz o que fica atacado e só diz que perdes a peça se a perderes. No teu teste, a dama escapa e a sequência acaba numa troca: a frase diz que a dama fica atacada, não que a perdes.
- Se houver dúvida entre dois, ganha o que explica a peça mais valiosa. Sem certeza, mostra só a sequência.
- **Prova**: comparo com puzzles do Lichess, usando a lista completa de temas de cada um (a app só guarda um). Cada motivo tem de acertar em 90% ou mais das vezes em que fala. Se não chegar, fica calado.

**3. Desenho** (`src/interface/tabuleiro.ts`, `icones.ts`). Oito ícones meus, cada um com a sua forma: estrela, losango, círculo, livro, triângulo, quadrado, octógono e alvo. Setas próprias, mais largas e com um sinal na ponta, separadas das tuas (`autoShapes`, como a pista).

**4. Painel "Porquê?"** (`src/interface/painel-porque.ts`, novo), igual nos quatro sítios:

| Sítio | Quando aparece | Seta verde |
|---|---|---|
| Revisão (`ecra-rever.ts`) | Depois de acertares ou "Mostrar" | Melhor do motor |
| Os meus erros (`ecra-erros.ts`) | Igual | Melhor do motor |
| Contra o bot (`ecra-partida.ts`) | Com treinador, no aviso, ao carregar em "Mostrar". Sem treinador, só no fim | Melhor do motor |
| Linhas (`ecra-treino.ts`) | Depois de errares e acertares, ou "Mostrar". O bot espera que feches o painel | A jogada da linha. A meio, só mostra o castigo do teu erro; "O que era melhor" fica para o fim da linha, para não revelar as jogadas seguintes |

Antes disso vês só o ícone da tua jogada. Os botões "O que podia acontecer" e "O que era melhor" jogam a sequência com ◀ ▶ (ou as setas do teclado), e "Voltar" repõe a posição.
- A sequência corre numa **cópia** do jogo. Se corresse no jogo a sério, as jogadas do motor contavam como erros teus (`ecra-partida.ts:86`).
- Uma só função em `tabuleiro.ts` desenha pista, setas e ícone. Hoje cada `mostrar()` apaga tudo.
- "Mostrar" conta como ajuda nos quatro sítios.

### C. Resumo da partida
**1. Contas** (`src/partidas/resumo.ts`, `precisao.ts`, `fases.ts`, novos)
- Reaproveito `jogadasAvaliadas()` (`src/vantagem/efeito.ts`). Para ele, conto **sem** o repertório: hoje as jogadas dele que estão nas linhas contam sempre como boas, mesmo quando cai numa armadilha.
- **Melhor** = a primeira do motor. **Da teoria** = está nas linhas da app e, se for dele, também é boa. As outras usam os limites que já existem.
- **Oportunidade perdida**: ele perdeu 10 pontos ou mais de probabilidade de vitória, a tua resposta devolveu 10 ou mais, e não ficaste pior do que antes do erro dele. Se ficaste pior, conta como erro teu. Cada jogada conta uma vez no resumo. Na revisão continua a ser um erro teu, só com outra etiqueta, para não baralhar as revisões a meio.
- Vão para "Os meus erros" até 2 oportunidades por partida, além dos 3 erros de hoje, com a frase "Ele tinha errado aqui".
- **Fases**: o meio-jogo começa quando as peças saíram ou já há trocas; o final, com 6 peças ou menos (sem reis e peões).
- As partidas já analisadas têm resumo logo, sem nova análise. As oportunidades delas aparecem no resumo, mas só entram em "Os meus erros" se tocares em "Guardar". Assim a lista não enche de repente.

**2. Análise dos dois lados** (`src/partidas/analisar.ts`). A segunda passagem passa a ver também os erros dele e a tua resposta a cada um, para não haver oportunidades falsas. Meço antes e depois. Se passar do dobro do tempo, limito-a aos 8 piores dele.

**3. Rating "cerca de N"** (`scripts/amostra.ts`, `scripts/calibrar.ts`, `src/partidas/rating.ts`)
- 800 partidas do Lichess, de 400 a 2400, analisadas **com a mesma análise da app**. Outras 200 ficam de fora, para medir a falha.
- Procuro o nível em que uma partida como a tua é a típica. Arredondo às centenas.
- **Escala**: a do Chess.com, porque o Lichess dá números mais altos. Parto das cinco faixas de `docs/NIVEIS.md` e escrevo lá os pontos exatos da conversão, que também é uma estimativa.
- **Se a falha medida passar de 300**, o destaque é a média das últimas 10 partidas (com menos de 10, diz quantas são). O rating de cada partida fica em segundo plano, mais pequeno.
- Texto: "Jogaste como alguém de cerca de 600. É uma estimativa: numa só partida pode falhar por N." O N é a falha medida.
- Não aparece com menos de 15 jogadas tuas, nem em partidas contra o bot com pistas, treinador ou jogadas anuladas.

**4. Ecrã** (`src/interface/resumo-partida.ts`, novo), no fim da revisão e das partidas contra o bot
- Junto à precisão: "Não se compara com a do Chess.com: a fórmula é outra."
- Precisão dos dois, contagens em que tocas para ir às jogadas, três fases, gráfico (`grafico-vantagem.ts`) e uma frase: "O que mais te custou: 18...Dd3. A dama ficou atacada à descoberta."
- As partidas contra o bot são analisadas no fim, com a mesma análise das outras. As jogadas da linha que te foi dada não contam para a precisão.
- Ficam numa lista à parte, com chave própria, só as últimas 20. Assim não estragam "O que te jogam".

**5. Guardar já para a 7.2**: a partir da 7.0, o diário guarda também os tipos de erro de cada dia, e as partidas guardam o relógio do Chess.com. Ao importar outra vez, as partidas que já tens ganham o relógio sem perder a análise.

**Publicação**: 7.0.0.

---

## 7.1 Repertório e armadilhas

### D. Buracos
| Abertura | Linha nova | O que ensina, confirmado no motor |
|---|---|---|
| London, 2...Cc6 3.e3 | 3...Cf6 4.Cf3 Bf5 5.Bb5 | Crava o cavalo (+0,6). A linha com 4...Bg4 já existe |
| | 3...Bf5 4.c4 e6 5.Cc3 | Ataca o centro e apoia-o com o cavalo (+0,4). Continua até 5.Cc3, porque uma linha não pode ser o começo de outra |
| | 3...f6 4.Cf3 e5 5.dxe5 fxe5 6.Cxe5 | Ganha um peão (+1,7). Aviso: 5.Bxe5 perde uma peça (−3,5) |
| | 3...e5 4.dxe5 g5 5.Bg3 | A única boa (+0,9). As outras perdem o bispo |
| Caro-Kann, 2.f4 d5 | 3.e5 (66%) Bf5 | O bispo sai antes de ...e6 |
| | 3.exd5 (22%) cxd5 | Retoma com o peão e leva o cavalo a c6 |

**Avisos da linha 3...Bf5 4.c4.** Faço duas linhas curtas, e não texto, porque assim treinas as jogadas. Se ficarem compridas para os 400, passam para o "E agora?":
- 4...e5 5.Bxe5 (+1,1). Tomar com o peão é pior (−0,6). Depois de 5...Cb4, as pretas ameaçam um garfo em c2: 6.Ca3 defende.
- 4...Cb4 5.Da4+ (+1,3). Depois de 5...Bd7 6.Dxb4 e5, as pretas atacam a dama e o bispo: 7.Dxb7 continua a ganhar.

**Exceção dos 400, escolhida à mão.** As 6 linhas (e os 2 avisos, se forem linhas) levam `[Nivel "400"]` e uma etiqueta nova, `[SemCorte "sim"]`.
- `src/niveis/corte.ts` não as corta e `scripts/niveis.ts` não lhes muda o nível.
- Vão até à jogada que ensinam, e acabam aí.
- As 282 antigas não têm a etiqueta, por isso não mudam.
- **Testes**: aparecem inteiras aos 400 na página da abertura, e entram no Treino de hoje (`src/treino/hoje.ts`), tanto para quem começa como para quem já tem progresso da 6.2. Nenhum nível nem corte das 282 muda.

Procuro fonte no Wikibooks e na Wikipedia. Sem fonte, ficam como "só Stockfish". Também vejo 3...e6, que é mais comum do que 3...f6 e 3...e5: se der a uma linha que já tens, fica só a nota.

### E. Armadilhas
- **Entrada das 13 linhas** com `Variante "Armadilhas"`, no ficheiro da sua abertura. `Armadilhas` nunca se corta (`src/niveis/corte.ts`) e tem grupo próprio (`src/treino/grupos.ts`). Seis textos "E agora?" usam "desenvolve", que os testes da app não aceitam por ser um termo difícil: reescrevo-os e mostro as mudanças em `docs/LINHAS-V7.md`.
- **`[Queda]`** entra em `src/repertorio/pgn.ts` e `tipos.ts` e diz também em que jogada ele cai, e aparece no fim da linha, sempre na mesma forma: "Em cada 100 que chegam aqui, 69 caem". Meço numa amostra de 2 a 4 milhões de partidas do Lichess. Com menos de 25 partidas, diz "é raro: ainda não dá para medir".
- **Exchange 6.O-O**: a linha "5.Cf3 em vez de 5.c3" cresce com `[Origem "10"]` e guarda o progresso. A resposta normal, 6.c3, entra na linha irmã "4.Cf3, por outra ordem de jogadas", também com `[Origem "10"]`. As duas ficam no nível que têm hoje (700 e 400), para nenhuma entrar em pausa.
- **Se ele não cair**: cada armadilha ganha uma frase `[SeNaoCair]` com a jogada certa dele e o teu plano. Se essa jogada for comum (10% ou mais) e ainda não tiver linha, faço uma. No máximo 8.
- **Do outro lado** ("Escapar"): começas do lado de quem cai, na posição antes do erro. Qualquer jogada boa serve, como em "Os meus erros". Depois vês a armadilha com o painel "Porquê?". Não mexe no progresso da linha.
- **Perigos para ti** (`src/praticar/perigos-da-abertura.ts`, novo): três cartões que mostram o erro, o castigo e pedem-te a jogada certa.
  1. Caro-Kann 4.h4: 4...e6? 5.g4 apanha o bispo. Certo: 4...h5.
  2. Caro-Kann 4...Bf5 5.De2: 5...Cd7?? 6.Cd6 é mate, porque o peão de e7 está cravado. Certo: 5...e6 ou 5...Dxd4.
  3. King's Gambit 2...Bc5 3.fxe5?? Dh4+ perde a torre. Certo: 3.Cf3.
- **Níveis**: pelas regras de hoje, quase nenhuma armadilha cabe no nível 400, e a app esconde as linhas de nível acima. Por isso o grupo "Armadilhas" mostra sempre todas, com o nível escrito, e podes treiná-las quando quiseres. No Treino de hoje só entram as do teu nível.
- **Fontes**: peço-te num cartão para abrir os 3 sites bloqueados, mas não paro à espera. Se não responderes ou disseres que não, sigo com "só Stockfish".

Depois de juntar linhas: `medir`, `nomes`, `niveis`, `avaliar`, `test`, `validar`. O `medir` passa a juntar só as posições novas, porque hoje reescreve tudo. Um teste confirma que nenhum nível das 282 linhas antigas muda. Escrevo `docs/LINHAS-V7.md` antes de publicar, com uma coluna a mais: **o que vês desta linha no nível 400**.

**Publicação**: 7.1.0.

---

## 7.2 Treino mais real

- **F. Adversário realista** (`src/bot/livro.ts`, novo; `src/bot/bot.ts`). É uma opção em "Jogar": os níveis de agora ficam como estão.
  - Livro de aberturas por faixa de Elo, com as frequências do Lichess, até 10 jogadas. Limite: 150 KB comprimidos.
  - Erros afinados com partidas do teu nível: quantas vezes erram, em que fase e que tipo de erro.
  - `scripts/arena.ts` confirma que cada nível ganha ao anterior. Comparo também o bot com as partidas do Lichess da mesma faixa: a precisão típica pode diferir até 5 pontos, e os erros graves por partida até 25%.
  - O livro só é carregado quando abres "Jogar" e fica disponível sem internet.
  - No fim: "Seguiste o repertório até à jogada 6", com `saidaDoRepertorio` (`src/partidas/saida.ts`).
- **G. 10 jogadas seguras** (`src/praticar/seguras.ts`, novo). Botão no fim de uma linha e em Praticar. Perdes se ficares com menos 2 pontos de material depois das trocas, e o painel "Porquê?" explica.
- **H. Castiga o erro** (`src/praticar/castigar.ts`, novo). Séries de 5: primeiro das tuas partidas, depois dos puzzles, que já começam com o erro do adversário. Mostra a jogada dele e tu castigas.
- **I. Resumo da semana** (`src/progresso/semana.ts`, novo). Três frases no Progresso e, uma vez por semana, um aviso no início que se fecha. Compara 7 dias com os 7 anteriores. Com poucos dados, diz isso.
- **J. Três ideias** (aprovadas as três)
  1. **Ganha o que estava ganho**: jogas contra o bot posições tuas em que estavas a ganhar e não ganhaste.
  2. **Tempo para pensar**: o PGN do Chess.com traz o relógio. O resumo diz se os teus erros foram jogados à pressa.
  3. **Posso comer?**: dez posições rápidas. Contas atacantes e defesas e dizes se a troca compensa. Usa `ganhoAoComer`.

**Publicação**: 7.2.0.

---

## Guardar sem perder nada

- Só campos novos e opcionais em `src/partidas/partida-guardada.ts`, `src/progresso/dados.ts` e `erros.ts`. `ESTA_VERSAO` sobe quando houver campos novos, e `lerErros` passa a conservá-los.
- Um separador antigo da 6.2 podia apagar esses campos. Por isso a cópia de segurança passa para uma chave nova (`espelho-4`) e a atual fica como antiga, tal como fiz na 6.1 e na 6.2. O ensaio inclui um separador antigo aberto.
- Guardo em `testes/dados/` exportações da 6.2, da 7.0 e da 7.1, com testes como os de `testes/versao-5.test.ts`.

## O que o revisor independente encontrou

6 problemas graves, 8 médios e 5 pequenos. Confirmei os principais no código e todos estão corrigidos neste plano. Os mais importantes:
- A regra do motivo era tão apertada que o teu próprio teste ficava sem frase.
- Nas linhas, o painel revelava as jogadas seguintes.
- As linhas novas e as armadilhas ficavam escondidas no teu nível.
- Quando ele caía numa armadilha, o resumo dizia que tinha jogado bem.
- Um separador antigo podia apagar dados novos.

## Como verifico cada parte

1. `npm test`, `npm run build`, `npm run validar`, em paralelo quando dá.
2. **Teste obrigatório da B**: com o FEN que deste e Dd4-d3, Cg3 fica a vermelho, Db6 a verde e o motivo é "ataque à descoberta".
3. **Migração no navegador**: abro a versão antiga, treino, importo uma partida, e troco pela nova no mesmo endereço. Da 6.2 em todas; da 7.0 e da 7.1 quando existirem. Em ecrã de telemóvel, de PC e sem internet.
4. **Revisor independente** antes de publicar. Corrijo e conto-te o que encontrou.
5. Depois de publicar, abro o site a sério e confirmo a versão.

O que não consigo testar daqui: um iPhone a sério e a tua conta.

## No fim

`docs/RELATORIO.md` curto, capturas em `docs/`, tabela das linhas novas, peso e tempo antes e depois, e a tarefa agendada apagada.

## Se os créditos acabarem

- Não consigo ver quantos créditos restam. Por isso trabalho em passos pequenos: cada um acaba com testes verdes, commit, push e `docs/ESTADO.md` com o próximo passo exato.
- Nunca começo uma publicação sem o resto da parte estar guardado, e a `main` só recebe trabalho completo.
- A tarefa agendada corre de hora a hora, para retomar pouco depois de haver créditos. Se o trabalho estiver a andar, não faz nada.
