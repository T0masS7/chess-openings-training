# Plano da 7.4: voltar atrás e treinar contra uma abertura (aprovado)

## Context (porquê)

A 7.3 está publicada. Faltam duas coisas nas partidas contra o bot:

- **A.** Só podes mudar de jogada quando o treinador avisa. Sem treinador, um erro estraga a partida e não podes tentar outra vez.
- **B.** Só treinas as aberturas do teu lado. Não há maneira de treinar *contra* uma London ou uma Caro-Kann.

No fim da 7.4, podes voltar atrás em qualquer partida contra o bot e escolher a abertura que ele joga. Linhas, níveis e motor ficam iguais.

---

## Parte A. Voltar atrás

### Como fica

- **"Voltar atrás"** é o 1.º botão da barra e está sempre no mesmo sítio. Fica cinzento quando ainda não jogaste.

| Quando carregas | O que sai |
|---|---|
| O bot já respondeu | A resposta dele e a tua jogada |
| O bot está a pensar | Cancela o bot e sai só a tua |
| Deste mate, ou desististe com o bot a pensar | Só a tua |

- Podes repetir até ao começo. Se a partida veio de uma linha ou de "Ganha o que estava ganho", o começo é a posição onde pegaste nela.
- **"Jogar a partir daqui"** aparece no mesmo lugar quando estás a ver uma jogada antiga. Se for a vez do bot, ele responde outra vez.
- **Destaque** quando a tua última jogada é erro ou erro grave. Muda só a cor: as larguras não saltam e a resposta não aparece.
- **Nota** depois de voltar: "Tinhas jogado Bc4."
- **Botões:** nunca mais de 3 na barra.

| Momento | Botões |
|---|---|
| A jogar | Voltar atrás, Pista, Desenhar |
| O treinador avisou | Voltar atrás, Mostrar, Jogar assim |
| A partida acabou | Voltar atrás, Porquê? (ou Desenhar), Nova partida |

- Durante a partida, "Nova partida" desce para baixo da lista, ao lado de "Desistir e ver o resumo".
- "Mudar de jogada" desaparece: passa a ser o "Voltar atrás".
- Vale em todos os ecrãs que usam `ecraPartida`: jogar com treinador, adversário realista, continuar depois de uma linha, "Ganha o que estava ganho" e a parte B.

### O que muda por dentro

- `src/regras/jogo.ts`: método novo `recuarAte(n)`, em cima do `desfazer()`.
- `src/interface/ecra-partida.ts`: uma só função para voltar atrás. Cancela o bot com `mesa.novaTarefa()` e a análise do fim com um controlador por cada fim (hoje há um só para a partida toda). Depois limpa o resumo, os ícones e o cartão do repertório.
- **Partida guardada:** o número de identificação é o mesmo do princípio ao fim. Método novo em `src/partidas/minhas-partidas.ts` que troca a antiga pela nova de uma só vez. Se saíres antes de voltar a acabar, fica a antiga.
- **Ajuda:** voltar atrás marca `comAjuda`. O rating já ignora essas partidas. Em `src/progresso/semana.ts`, a precisão média passa também a ignorá-las.
- **Erros:** `src/treino/erros-da-partida.ts` passa a reconhecer o erro pela posição e pela jogada, e não pelo número da jogada. Assim, entra uma só vez. Se voltares antes de as contas acabarem, o erro guarda-se na mesma quando elas chegarem. No segundo fim, o diário também não conta os mesmos erros outra vez.
- **Vitórias com ajuda** continuam a não contar para os recordes.

---

## Parte B. Treinar contra uma abertura

### Os ecrãs (Praticar → Jogar)

1. **Lista.** Pesquisa pelo nome e "Surpreende-me". Depois "As que mais te aparecem" e todas as aberturas, separadas em "O bot joga de brancas" e "O bot joga de pretas". Cada uma mostra o nível e "Treinaste 3 vezes: 1 vitória, 1 empate, 1 derrota". As que importaste também entram.
2. **Variantes.** "Qualquer variante" e cada uma das outras, com o nível.
3. **Preparar.** "Jogas de pretas", a linha (se quiseres), o começo, o nível do bot, o treinador e "Começar".

### Regras

- **"As que mais te aparecem"** vem das tuas partidas do Chess.com, por posições. Só conta quando se percebe bem que abertura era. Sem partidas importadas, essa parte não aparece.
- **"Já na variante"** começa na primeira posição que só essa variante tem. Começa sempre antes da armadilha ou do erro que a linha castiga, e deixa jogadas da linha por fazer.
- **"Desde a primeira jogada":** se a tua jogada impedir a escolha, aparece "Com e5 saíste do caminho para a Caro-Kann. Aqui joga-se c6.", com "Voltar atrás" e "Jogar assim".
- **O bot escolhe assim, em cada posição:**
  1. a linha escolhida;
  2. outra linha da mesma abertura que passe ali, primeiro da mesma variante;
  3. o Adversário realista do nível que escolheste (`src/bot/realista.ts`, sem mudanças).
- **Armadilhas:** o bot tenta apanhar-te. Se escolheres "Qualquer variante" ou "Surpreende-me", nada te avisa antes. Se escolheres tu a variante "Armadilhas", o ecrã não diz qual é. No fim diz se caíste ou escapaste. Com treinador, ele trava-te como em qualquer asneira, sem dizer que era armadilha.
- **"Castigar erros" e "Jogadas imprecisas":** aqui os erros da linha são os teus. O ecrã explica isso.
- **"Surpreende-me"** sorteia entre as linhas até ao nível do bot e só te diz a cor.
- **As tuas jogadas são julgadas pelo teu repertório** e pelo motor, nunca pelo da abertura do bot. Senão, cair na armadilha contava como jogada certa.

### No fim

- Cartão: "Seguiram a abertura até à jogada 6", quem saiu, a melhor resposta nesse momento segundo o motor, e o resumo de sempre.
- Botões: "Voltar atrás", "Outra variante" ("Porquê?" quando estás a ver um erro) e "Outra vez". No "Surpreende-me", é "Outra surpresa".

### O que se guarda

- Vezes, vitórias e empates por abertura, dentro dos `recordes` que já existem (`src/progresso/recordes.ts`, com chaves novas `contra-…`). A 7.2 e a 7.3 já aceitam e devolvem chaves que não conhecem, por isso o formato exportado não muda.
- Conta o **primeiro fim** de cada partida. Voltar atrás e ganhar não apaga a derrota nem soma outra partida.
- O progresso das tuas linhas não é tocado.
- Limite: ao juntar dados de dois aparelhos fica o maior número, e não a soma. É o que já acontece com os recordes.

### Ficheiros

- **Novos:** `src/praticar/contra-abertura.ts` (escolha da linha, começo e jogadas do bot, sem ecrã), `src/interface/ecra-contra.ts` (lista e variantes) e `src/interface/ecra-contra-jogar.ts` (preparar e partida).
- **Mudam:** `ecra-partida.ts` (aceita um bot e um cartão de fim vindos de fora), `ecra-praticar.ts`, `navegacao.ts`, `main.ts` e `estilo.css`.
- **Reutilizo:** `pesquisar`, `teoriaLivre`, `saidaDoRepertorio`, `quantosCaem`, `jogadaDaQueda`, `Realista`, `palco` e a escolha de nível de `ecra-jogar.ts`.

---

## Etapas (branch `claude/beautiful-bell-baxadn`)

Cada etapa acaba com testes, commit, push e `docs/ESTADO.md` atualizado.

| Etapa | O que faço |
|---|---|
| 0 | Instalar, correr os testes, medir a 7.3 e guardar os dados inventados da 7.2 e da 7.3. Este plano vai para `docs/PLANO-V7.4.md` |
| 1 | A: voltar atrás e jogar a partir daqui, durante a partida, e os botões novos |
| 2 | A: depois do fim, partida guardada, erros e médias |
| 3 | B: a lógica do bot, sem ecrãs |
| 4 | B: os três ecrãs e a partida |
| 5 | B: o fim, o registo e "Outra vez" / "Outra variante" |
| 6 | Verificar tudo, revisor independente, corrigir e publicar a 7.4.0 |

---

## Verificação

**Testes (`npm test`)**
- Voltar atrás com roque, en passant, promoção, repetição, bot a pensar, mate, empate e desistência. O tabuleiro e a lista têm de ficar iguais aos de uma partida que nunca teve essas jogadas.
- O erro entra uma só vez, a partida guardada não se repete e a média ignora partidas com ajuda.
- **Todas as linhas (cerca de 310, nas 20 aberturas):** faço as minhas jogadas da linha e confirmo que o bot a segue até ao fim. Depois saio de propósito e confirmo que passa para outra linha, ou para o realista.
- Dados da 7.2 e da 7.3: progresso, partidas e exportações abrem e voltam a exportar-se sem perdas.

**No navegador (telemóvel e PC)**
- Ensaios novos: `npm run atras` (os casos da parte A, em todos os ecrãs) e `npm run contra` (uma partida contra cada abertura, nos dois começos, e as armadilhas).
- `npm run migracao` a partir da 7.2 e da 7.3, com um separador antigo aberto a gravar ao mesmo tempo.
- `npm run larguras`, com as páginas novas; `npm run fluidez`, contra a 7.3; e `npm run movimento`.
- `porque`, `resumo`, `praticar`, `armadilhas` e `build`.

**Publicar**
- Um subagente revisor lê tudo antes da publicação. Corrijo e conto-te o que ele encontrou.
- Push normal na `main` só com tudo verde. Se algo falhar, paro e explico.
- Confirmo a 7.4.0 no site. Depois, relatório curto em `docs/RELATORIO.md` e capturas no telemóvel e no PC.
- Procuro nomes de pessoas nos ficheiros antes de cada push.

---

## Notas dele, ao aprovar

1. **"Já na variante".** Em 5 linhas não há nenhuma posição que seja só da variante, e em 11 o bot só jogava mais uma
   jogada da linha. Nesses casos, o começo recua até o bot ter pelo menos 2 jogadas da linha por fazer, se a linha for
   comprida o suficiente. Testa-se em todas as linhas.
2. **Contagem por abertura.** Os nomes dos recordes só aceitam a-z, 0-9 e hífen, até 40 caracteres. Cada abertura tem um
   código curto e sem repetições, também as importadas com acentos ou nomes compridos.
3. **Toque duplo.** "Voltar atrás" fica onde estava a Pista: um toque duplo não pode tirar duas jogadas.
4. **O bot saiu da linha.** Quando passa para o Adversário realista, não se avisa durante a partida. Só no fim.
5. **A linha dele.** No fim de uma partida contra uma abertura, se ele já tiver uma linha para essa posição, aparece um
   botão para a treinar.

---

## Decisões que tomei (aprovadas)

1. **O treinador avisou e mudaste a tempo:** não conta como erro, como hoje. Se carregares em "Jogar assim" e voltares atrás depois, conta.
2. **Contra uma abertura, vale o primeiro fim.** É o que mostra como correu a sério.
3. **"Surpreende-me" vai só até ao nível do bot**, para não te calhar uma linha de 2000 contra um bot de 400. À mão, escolhes qualquer uma.
4. **A melhor resposta é a do motor.** Nas linhas de "Castigar erros", a jogada da linha é um erro de propósito e não serve de conselho.

**O que não consigo testar daqui:** um iPhone a sério. Uso o navegador com o tamanho de um telemóvel.
