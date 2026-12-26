# Plano da 7.5: progresso à vista, "Porquê?" em tudo, Elo honesto e resumo primeiro (aprovado)

## Context (porquê)

A 7.4.1 está publicada (confirmei no site). Faltam quatro coisas:

- **A.** Treinas e a barra não mexe, porque só conta linhas sabidas. Uma linha nova só lá chega ao 4.º dia.
- **B.** O "Porquê?" só aparece nalgumas jogadas.
- **C.** O Elo engana. Corri o código de agora com alguém que perde 0,6 peões por jogada: dá **487** numa partida igual e **954** se o adversário der a dama à 6.ª.
- **D.** No fim, o resumo está por baixo do tabuleiro e obriga a deslizar.

Linhas, níveis, motor e datas de revisão ficam iguais. O que já está guardado continua a abrir.

**Encontrei uma falha que perde treino.** Se fizeres uma jogada fora da linha e acabares depressa, a app espera pelo motor (até uns segundos) antes de guardar. Se a fechares nesse momento, a linha perde-se. A parte A corrige isto.

---

## Parte A. Ver que estou a progredir

### Como fica

- **Barra em duas partes:** escuro = sabidas, claro = a aprender. A parte clara cresce a cada passo, por isso mexe logo no primeiro treino. Por baixo: "1 sabida · 2 a aprender · de 8".
- **Em cada linha:** "1 de 3 · Volta amanhã".

| O que aconteceu | Passo |
|---|---|
| Aprendeste a linha | 1 de 3 |
| Acertaste no dia seguinte | 2 de 3 |
| Acertaste outra vez, 3 dias depois | 3 de 3: sabida |

- **No fim da linha, o que mudou:**
  - "Passaste de 1 para 2 de 3. Volta daqui a 3 dias."
  - "Não contou para o passo: ainda não era o dia. Volta amanhã."
  - "Com pista, ficas no mesmo passo. Volta …"
  - "Erraste: voltaste de 3 para 1 de 3. Volta amanhã."
- Uma linha que ganhou jogadas novas diz "Tem jogadas novas", em vez de um passo errado.

### O que muda por dentro

- Função nova e pura `passosDaLinha()` em `src/progresso/resumo.ts`. Só lê o que já existe (`degrau`, `seguidas`). `calendario.ts` não muda.
- `barraDeProgresso` em `src/interface/cartoes.ts` passa a ter as duas partes. Reutiliza o estilo `.partes` do ecrã Progresso e vale em todos os sítios onde há barra.
- O fim compara antes e depois de `registar`/`aprender`: `ecra-treino.ts` e `ecra-aprender.ts`. As datas vêm de `quandoVolta()` em `datas.ts`.
- **Guardar sem perder:** ao acabar a linha, grava logo um registo "a meio" numa chave à parte, antes de esperar pelo motor. Quando o motor responde, regista e apaga-o. Se a app fechar antes, regista ao abrir, com a data certa. Só conta uma vez, mesmo com dois separadores.
- Uma jogada que o motor não chegou a ver conta como "fora da linha". É a regra que já existe para quando o motor falha.

---

## Parte B. "Porquê?" em qualquer jogada

### Como fica

- **Tocas numa jogada** (lista, gráfico ou resumo) e o painel abre com a melhor a verde, o motivo e as duas sequências. Vale para as tuas e para as dele.
- **Com as setas** só passas pelas jogadas, com o botão "Porquê?" à vista. Assim não fica lento.

| Tipo de jogada | O que o painel diz |
|---|---|
| Erro, imprecisa, oportunidade | Porque era má, como se castiga (vermelho) e a melhor (verde) |
| Boa, ótima, neutra | "Foi boa, mas havia melhor" e a melhor. Sem vermelho |
| A melhor, ou da tua linha | Só diz isso |

- Sem um motivo claro, mostra a diferença em números. Não inventa.
- **Durante uma partida contra o bot:** "Imprecisa: Cf3" passa a ser um botão. Pergunta "Ver a melhor? Conta como ajuda". Só depois do teu sim é que mostra. Se o bot estiver a pensar, espera por ele. "Fechar" volta ao jogo.
- **Erros por resolver:** aparece "Tenta tu primeiro", com "Tentar" e "Mostrar". A resposta também não escapa pelas jogadas vizinhas, pelo "o que mais custou" nem pelas sequências, que param antes dessa posição.

### O que muda por dentro

- `src/interface/painel-porque.ts`: textos por tipo de jogada e pelo lado (hoje assume sempre que a jogada é tua).
- `ecra-rever.ts`, `ecra-partida.ts`, `mesa.ts`, `painel-vantagem.ts` e `lista-jogadas.ts`: o toque abre o painel.
- Uma só regra, `respostaEscondida(n)` em `src/partidas/revisao.ts`, usada na revisão, no resumo e no fim contra o bot.
- Reutilizo `motivoDe`, `completar`, `cortar` e `motivoDoErro`. As sequências pedidas guardam-se em `analise.sequencias`, que já existe.

---

## Parte C. Elo e precisão mais honestos

### Como fica

- **O que conta:** só as tuas jogadas com a partida por decidir (entre 10% e 90% de hipóteses de ganhar) e fora das tuas linhas.
- **Menos de 12 jogadas dessas:** não há Elo, e diz porquê. Mas essas jogadas entram na média das últimas partidas, com o peso que têm.
- **Como correu esta partida:** "abaixo", "dentro" ou "acima do teu nível", só pelas jogadas dela. Se a diferença for menor do que a falha medida, diz "dentro". Com menos de 12 jogadas não diz nada.
- **Até 4 partidas:** só o intervalo, "entre 400 e 700". **A partir de 5:** também o número.
- **Precisão:** em grande, a das jogadas por decidir. Ao lado, "normal aos 400: 68" (número inventado). A da partida toda fica pequena.

### Como se faz a conta

Em simples: a app parte do nível que já conhece e a partida puxa esse número um bocadinho. Uma partida puxa pouco, dez puxam muito.

1. **Nível conhecido**, por esta ordem:
   - o teu Elo nessa partida, junto com o do adversário, que pesa menos;
   - o da última partida que importaste;
   - o nível que escolheste nas aberturas (400, por exemplo);
   - o nível do bot, só se não tiveres escolhido nenhum.
2. **O que jogaste:** a perda média de hipóteses de ganhar nas jogadas que contam.
3. **Juntar:** cada parte pesa conforme a falha medida, e cada partida conforme as jogadas que contam. A média vai até à 10.ª partida completa (com 12 ou mais) e inclui as curtas pelo meio. Com a falha de hoje, uma partida pesa cerca de 12% e dez cerca de 47%. Uma partida sozinha nunca mexe mais de 100 pontos.

Exemplo: nível conhecido 400 e uma partida que parece de 950 dá cerca de 470, e não 950.

### Recalibrar

- **Amostra nova do Lichess**, só com jogos públicos: um mês para afinar e outro para medir. Tem mais partidas entre 400 e 1000 e tira a teoria com as linhas da app.
- Também junta várias partidas do mesmo jogador, para medir a sério as médias de 5 e de 10. Os nomes não se guardam.
- **Tabela antes e depois, nas mesmas partidas**, para todos e para 400–1000 à parte:

| Medida | Antes | Depois: só as jogadas | Depois: com o Elo do adversário | Depois: com o meu Elo |
|---|---|---|---|---|
| Falha em 2 de cada 3 partidas | | | | |
| Falha com 5 e com 10 partidas | | | | |
| Vezes que dá mais de 400 a mais | | | | |
| Vezes que o intervalo acerta | | | | |

- A última coluna acerta quase por construção, porque já sabe o Elo. A 2.ª é a que mostra se a conta melhorou.
- **Travão:** se "só as jogadas" não falhar menos do que hoje em 400–1000, publico na mesma A, B e D, escondo o Elo (e o "dentro do teu nível") em toda a app e mostro-te a tabela. A precisão fica.
- **Se a sessão acabar a meio:** cada partida medida grava-se logo, e vai para o branch de tempos a tempos. Só números (Elo e avaliações), sem nomes, jogadas nem ligações. O script salta as que já estão feitas, e o `docs/ESTADO.md` diz onde vai.

### O que muda por dentro

- `src/partidas/rating.ts` (conta nova), `precisao.ts` (mesma fórmula, com escolha das jogadas), `resumo.ts`, `src/interface/nivel-jogado.ts` e `src/progresso/semana.ts` (a média semanal usa a mesma medida).
- Ficheiro novo com os números da calibração. Os scripts `amostra.ts`, `calibrar.ts` e `ajustar-rating.ts` são atualizados. A fórmula antiga fica só no script, para medir o "antes".
- **As partidas já analisadas mudam sozinhas:** a conta usa as avaliações já guardadas.
- As partidas do Lichess usam outra escala de Elo. As importações novas guardam de onde vieram, num campo opcional. As antigas contam como Chess.com.
- `docs/NIVEIS.md` explica a conta e os limites.

---

## Parte D. Resumo primeiro

### Como fica (números inventados)

```
┌────────────────────────────────────┐
│ ‹  Perdeste · mate à jogada 31     │
│ ▁▂▃▅▆▅▃▂▁▁▂▃▂▁▁  (gráfico)         │
│ Precisão   Tu 64      Ele 71       │
│            normal aos 400: 68      │
│ Elo        entre 350 e 600         │
│            dentro do teu nível     │
│ ────────────────────────────────── │
│   Eu        Jogada         Ele     │
│    9      ★ Melhor          11     │
│    6      ✓ Boa              7     │
│    2      ?! Imprecisa       1     │
│    2      ? Erro             1     │
│    1      ⚑ Oportunidade     0     │
│ ────────────────────────────────── │
│ Abertura 80 · Meio 58 · Final 61   │
│ O que mais custou: 14.Dxb7         │
│ [   Rever os meus erros (3)    ]   │
│ [      Ver a partida toda      ]   │
└────────────────────────────────────┘
```

- Abre logo depois da análise. Contra o bot, abre 1,5 s depois do fim, para veres o mate, e os números vão aparecendo. Se tocares em alguma coisa antes disso, não abre sozinho: fica o botão "Resumo".
- Uma partida já analisada abre no resumo. Se estavas a meio, diz "Continuar a rever (2 de 5)".
- **Tocar num número da tabela** leva-te a essas jogadas, uma a uma. Linhas com zero nos dois lados não aparecem.
- **"Resumo"** fica em cima, ao lado do título, e volta sempre atrás. A barra de baixo continua com 3 botões no máximo.
- "Voltar atrás" contra o bot continua a funcionar e fecha o resumo.
- Mais abaixo, para quem quiser: tempo para pensar, cartão da abertura e notas.
- Se não houver erros, o botão grande passa a ser "Ver a partida toda".

### O que muda por dentro

- `src/interface/resumo-partida.ts` e `fim-da-partida.ts` passam a ser uma vista inteira, igual na revisão e contra o bot.
- `ecra-rever.ts` ganha a fase "resumo" como primeira; `ecra-partida.ts` abre-a no fim.
- Ícones das jogadas: os de `sinais.ts`, desenhados para a app. Os das três fases são novos, em `icones.ts`. Nada copiado de outros sites.
- Meta: num iPhone 13, tudo até aos dois botões cabe quase sem deslizar. Os botões ficam sempre à vista.

---

## Etapas (branch `claude/youthful-galileo-2guazo`)

Cada etapa acaba com testes, commit, push no branch e `docs/ESTADO.md` atualizado.

| Etapa | O que faço |
|---|---|
| 0 | Instalar, correr os testes, medir a 7.4.1 e guardar dados inventados da 7.4. Este plano vai para `docs/PLANO-V7.5.md` |
| 1 | A: barra, passos e o que mudou no fim |
| 2 | A: guardar sem perder |
| 3 | C: amostra nova, calibração e tabela antes/depois (cerca de 1 a 2 horas de motor, a correr enquanto faço a B) |
| 4 | C: a conta nova na app |
| 5 | B: "Porquê?" na revisão, nas jogadas dele, durante a partida e a regra dos erros por resolver |
| 6 | D: o resumo primeiro |
| 7 | Todos os ensaios e correções |
| 8 | Revisor independente, corrigir e publicar a 7.5.0 |

---

## Verificação

**Testes (`npm test`)**
- Passos e barra em todos os casos: aprender, acertar, antes do dia, com pista, errar, linha que cresceu. Um teste confirma que as datas são iguais às da 7.4.1.
- Registo "a meio": fechar antes do motor, reabrir, dois separadores, e nunca contar duas vezes.
- Elo: as falhas 1 e 2 viram testes. A dama dada à 6.ª já não sobe o número, e mais jogadas da linha também não. Menos de 12 jogadas, 4 e 5 partidas, e o limite de 100 pontos.
- Nível 400 contra um bot de 1500, sem partidas importadas: a conta começa em 400. Sem nível escolhido, começa em 1500.
- "Abaixo", "dentro" e "acima": nos limites da falha medida. Partidas curtas entram na média com menos peso e não contam para as 5.
- Com o Elo escondido (travão), nenhum ecrã o mostra.
- Nenhum texto, seta ou sequência mostra a resposta de um erro por resolver.
- Dados e exportações da 6.2 à 7.4 abrem e voltam a exportar-se sem perdas.

**No navegador (telemóvel e PC), com o bot de respostas fixas**
- `larguras`, `fluidez` (contra a 7.4.1), `movimento`, `resumo`, `atras` e `migracao`, como pediste. Também `porque`, `contra`, `praticar`, `armadilhas` e `build`.
- Fechar a página logo a seguir a acabar uma linha e reabrir, também em modo de app instalada.
- Medir a altura do resumo num ecrã de iPhone 13.
- No fim contra o bot: sem tocar, o resumo abre; com um toque antes de 1,5 s, não abre.

**Publicar**
- Um revisor independente lê tudo. Corrijo e conto-te o que encontrou.
- Procuro nomes de pessoas nos ficheiros antes de cada push.
- Push normal na `main` só com tudo verde, sem force push. Confirmo a 7.5.0 no site.
- No fim: relatório curto em `docs/RELATORIO.md`, capturas no telemóvel e no PC, e a tabela do Elo.

---

## Notas dele, ao aprovar

1. Sem partidas importadas, o Elo parte do nível escolhido nas aberturas. O do bot só entra se não houver nenhum.
2. Dizer também como correu esta partida: "abaixo", "dentro" ou "acima do teu nível".
3. Partidas com menos de 12 jogadas não mostram Elo, mas entram na média com o peso que têm.
4. Se o travão da C disparar, publicar A, B e D, esconder o Elo e mostrar a tabela.
5. O resumo não abre sozinho se ele tocar em alguma coisa antes de 1,5 s.
6. Se a sessão acabar a meio da calibração, guardar o que está medido e continuar daí.

Seguir até publicar.

---

## Decisões que tomei (aprovadas)

1. **Os passos são 3** e seguem os dias que já existem. Com um erro podes descer, porque a regra de hoje já faz isso.
2. **Partidas com ajuda** continuam fora do Elo e da média. Ver a melhor a meio da partida conta como ajuda.
3. **Partidas que começam numa linha** passam a poder ter Elo, porque as jogadas da linha já não contam.
4. **As 5 partidas** para dar um número são completas, com 12 ou mais jogadas que contam. As curtas só somam peso.
5. **O Elo dele** não se calcula. Mostro só a precisão dele.

## O que não consigo testar daqui

- **Um iPhone a sério.** Uso o Chromium com o tamanho de um telemóvel. No relatório deixo um teste de 30 segundos: acabar uma linha, fechar logo a app instalada e abrir outra vez.
- **"Abaixo" vai ser raro.** Uma partida sozinha falha por muito (hoje, cerca de 540 pontos), e perto dos 400 quase não há espaço para baixo. Vai dizer "dentro" quase sempre.
- **O Elo do Chess.com.** A amostra é do Lichess, convertida por uma tabela aproximada. Abaixo de 400 há poucas partidas, e o intervalo vai ser largo.
