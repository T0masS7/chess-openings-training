# Plano da 7.3: aspeto e fluidez (aprovado)

## Context (porquê)

A 7.2 está publicada e a `main` está verde. A app faz o que deve, mas três coisas vêem-se mal ou mexem-se aos saltos: os ícones das jogadas, a barra de vantagem e a lista das jogadas. A 7.3 só muda o que se vê e como se mexe. Linhas, níveis, progresso e motor ficam iguais.

### O que encontrei no código

| O que vês | Porque acontece |
|---|---|
| A barra apaga-se | Sem contas feitas, `barra-vantagem.ts` põe logo a classe `sem-valor` (45% de opacidade) |
| A barra mexe-se duas vezes | `ecra-partida.ts` mostra um valor provisório do motor e, até 0,4 s depois, o final |
| O texto por baixo do tabuleiro salta | O valor e o efeito da jogada partilham uma linha (`.faixa`). Quando não cabem, passam a duas e empurram o resto |
| A lista é refeita | `lista-jogadas.ts` cria outra vez todos os botões a cada jogada. Na jogada 150, são 300 |
| O "Porquê?" empurra as setas ◀ ▶ | O painel está por cima da lista e das setas (`mesa.ts`) |
| "Reduzir movimento" só vale para a barra | As peças, os interruptores e o deslizar da página ignoram-no |

Suspeita a confirmar com medidas: `Jogo` (`src/regras/jogo.ts`) volta a jogar a partida toda depois de cada jogada, o que pesa numa partida longa.

---

## Etapa 0. Medir antes de mexer

- Script novo, `scripts/ensaiar-fluidez.ts` (`npm run fluidez`): partida inventada de 150 jogadas (300 meias-jogadas), processador 4 vezes mais lento, em PC e telemóvel.
- Corre igual na 7.2 e na 7.3. Mede:
  - tempo de trabalho por jogada, a juntar jogadas e a andar depressa com as setas;
  - imagens por segundo e pior paragem;
  - quantos botões são criados por jogada;
  - quantas vezes a barra arranca por jogada;
  - se os botões mudam de sítio.
- Gravo já o vídeo e as capturas do "antes".

## Etapa 1. Os 3 conjuntos de ícones (A)

Uso a notação clássica (?!, ?, ??) e símbolos meus, tudo desenhado em traços, sem depender das letras do telemóvel.

| Jogada | 1. Selos | 2. Peças | 3. Tinta |
|---|---|---|---|
| Ideia geral | Cada tipo tem uma forma de fora diferente | Azulejo quadrado, igual para todos, com símbolo grande | Sem caixa: traço grosso com contorno claro e escuro |
| Melhor | Coroa num escudo | Coroa de rei | Coroa solta |
| Ótima | Duas setas para cima num hexágono | Torre com duas setas | Duas setas para cima |
| Boa | Uma seta para cima numa pastilha | Peão com uma seta | Uma seta para cima |
| Teoria | Fita de marcar páginas | Pergaminho | Pena de escrever |
| Imprecisa | ?! num triângulo | ?! | ?! |
| Erro | ? num quadrado | ? | ? |
| Erro grave | ?? num octógono | ?? | ?? |
| Oportunidade perdida | Ampulheta num círculo cortado | Ampulheta | Ampulheta |

- **Originais:** evito os círculos com estrela, polegar, visto e livro, que são a imagem do Chess.com.
- **Mais fáceis de ler:** ocupam cerca de metade da casa (hoje 42%), com cores mais vivas e contorno que se vê nas 4 cores de tabuleiro.
- **Imagem para escolheres:** os 3 lado a lado, no tabuleiro e na lista, em claro e escuro, no tamanho real do telemóvel, e uma fila em cinzento para provar que se distinguem sem a cor.
- Envio-te a imagem e **sigo logo para B e C**. Até escolheres, a app fica com os ícones de hoje. Os dois conjuntos que não quiseres saem do código.
- **Animação:** o ícone cresce um pouco e assenta, em 0,2 s, uma vez por jogada. Se só mudar de tipo na mesma casa, troca sem repetir.
- Ficheiros: `sinais.ts`, `tabuleiro.ts`, `estilo.css`.

## Etapa 2. Barra de vantagem (B)

- **Não se apaga.** Fica no valor anterior. Só passado meio segundo sem resposta é que mostra que está a pensar, com um brilho leve.
- **Um só movimento por jogada.** Uso só o valor final do motor, que chega até 0,4 s depois da jogada. O provisório deixa de se guardar e de se mostrar. Muda só o que se mostra em `avaliador.ts`; as contas do motor ficam iguais.
- **Se o valor mudar a meio**, continua do sítio onde está. O movimento é feito pela placa gráfica (transição de CSS), por isso é suave mesmo com o telemóvel ocupado.
- **Diferenças de menos de 1% da barra** não a mexem. O número continua sempre certo.
- **O número** conta até ao valor novo ao mesmo tempo que a barra. Com mate, mostra logo o texto. O leitor de ecrã só ouve o valor final.
- **Não empurra:** o valor e o efeito passam a ter duas linhas reservadas. Ocupa mais uma linha de texto no telemóvel.
- **Duas exceções em que continua a apagar-se:** quando o "Porquê?" mostra outra posição, e quando ninguém está a calcular a posição (por exemplo, numa abertura importada). Dizer "a pensar" aí era mentira.
- Ficheiros: `barra-vantagem.ts`, `painel-vantagem.ts`, `mesa.ts` (campo novo `aPensar`), `ecra-partida.ts`, `ecra-treino.ts`, `ecra-rever.ts`.

## Etapa 3. Lista das jogadas (C)

- **Só o que mudou:** compara com o que já lá está, tira o que saiu e junta o que entrou. A marca da jogada atual muda só em dois botões.
- **PC:** tabela com três colunas (número, brancas, pretas), dentro da sua caixa, a ocupar o espaço livre ao lado do tabuleiro.
- **Telemóvel:** a tira de agora.
- **Deslizar:** só dentro da lista e com suavidade. Se andares depressa ou saltares para longe, vai logo para o sítio, para não ficar para trás.
- **Ícones pequenos** ao lado de imprecisa, erro, erro grave e oportunidade, das tuas jogadas e das dele:
  - no fim da partida e na partida já revista: todas;
  - enquanto resolves os erros: só os que já resolveste;
  - o nome é lido pelo leitor de ecrã ("Erro"), sem dizer qual era a melhor.
- Se a medida confirmar a suspeita, `Jogo` passa a guardar as jogadas já feitas. O resultado é o mesmo, com teste a comparar.
- Ficheiros: `lista-jogadas.ts`, `mesa.ts`, `ecra-rever.ts`, `ecra-partida.ts`, `estilo.css`.

## Etapa 4. Textos com suavidade e "reduzir movimento"

- **As setas ◀ ▶ passam para logo abaixo do tabuleiro**, no PC e no telemóvel. É a única mudança de sítio: assim, nada do que aparece as empurra. A seguir vêm o valor, o "Porquê?", a pista, a lista e o resumo. No fim da partida, a lista fica antes do resumo, para se verem os ícones.
- "Porquê?", pistas e mensagens aparecem em 0,15 s. Ao andar com as setas, os textos trocam logo, sem piscar.
- No PC, a lista encolhe para dar lugar ao "Porquê?", e os botões de baixo ficam onde estão, enquanto o texto couber.
- Ficheiro novo pequeno, `src/interface/movimento.ts`, que diz se o sistema pede menos movimento. Passa a valer para tudo: ícones, barra, número, peças, textos, interruptores e deslizar da página.

## Etapa 5. Verificar e publicar

1. `npm test`, com testes novos para a lista (o que muda), a barra (diferenças mínimas) e os ícones (8 formas diferentes).
2. `npm run build`, `larguras`, `porque`, `resumo`, `praticar`, `armadilhas` e `migracao` (da 7.2 para a 7.3).
3. `npm run fluidez`, que falha se:
   - a barra arrancar mais de uma vez por jogada, ou se apagar;
   - a lista criar mais do que a jogada nova;
   - as setas ou os botões de baixo mudarem de sítio ao abrir o "Porquê?";
   - a página deslizar quando só a lista devia;
   - com "reduzir movimento", houver alguma animação;
   - o teclado perder o sítio onde estava, ou os nomes para o leitor de ecrã faltarem.
4. Modo claro e escuro, telemóvel deitado, vistos por mim em capturas.
5. Revisor independente (outro agente, sem ver as minhas conclusões). Corrijo e conto-te.
6. Publicação: push normal na `main`, **só com tudo verde e o teu conjunto escolhido**. Se ainda não tiveres escolhido, deixo tudo pronto no branch e espero. Depois confirmo a versão no site.

Trabalho no branch `claude/dazzling-mendel-onr63u`, criado para esta sessão a partir da 7.2. Commit e push por etapa, com `docs/ESTADO.md` atualizado. Sem force push, apagar branches ou mudar definições.

## No fim

- Relatório curto em `docs/RELATORIO.md`: fluidez antes e depois, peso da app e o que o revisor encontrou.
- Vídeo lado a lado do antes e depois, enviado aqui. No repositório ficam só capturas pequenas, com partidas inventadas.
- Versão 7.3.0.

## O que não consigo garantir daqui

A fluidez é medida no Chromium deste computador, com o processador abrandado. Serve para comparar antes e depois, não para dizer quantas imagens por segundo dá o teu telemóvel. O Safari do iPhone fica para experimentares tu.

## Notas da aprovação

1. **Ícones:** a peça tem de se reconhecer sempre. Na imagem, em casas com dama, rei e cavalo, e também na coluna da ponta e na fila de cima. Se taparem a peça, encolhem.
2. **Barra:** se o valor final demorar mais de 1 segundo, mostra-se o provisório. Confirmar que mais nada usava o provisório que deixa de se guardar.
3. **`Jogo`:** só se mexe se a medida o justificar, num commit à parte, com testes de anular jogadas, repetição de posições, roque, en passant e promoção.
4. **Relatório da 7:** guarda-se como `RELATORIO-V7.md` antes de escrever o novo.
5. **Telemóvel:** a lista ou o "Porquê?" têm de se ver sem deslizar muito. A captura vai junto com a dos ícones.
