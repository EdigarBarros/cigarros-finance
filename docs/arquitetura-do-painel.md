# Arquitetura do painel e guia de linguagem

Este documento explica **o que a Início mostra, em que ordem e por quê**, e fixa o vocabulário do app inteiro.
Vale para quem nunca controlou dinheiro e para quem quer ver cada número.

## 1. Diagnóstico (como estava)

| Problema | Onde | Efeito na pessoa |
| --- | --- | --- |
| Rótulos em CAIXA ALTA e jargão de planilha: "FLUXO DE CAIXA", "MÉTRICAS - OUTUBRO", "QUADRO", "CAIXA", "RESTANTE", "QUITAÇÃO" | `Blocos.tsx`, `Inicio.tsx`, `Graficos.tsx`, `index.css` (`text-transform: uppercase`) | Parece contabilidade. O leigo não sabe o que é "caixa" nem "fluxo". Texto em maiúsculas é mais lento de ler e soa como grito |
| Até 7 indicadores no topo (Entrou, Saiu, Guardado, Falta pagar, Investido, Outras moedas, Metas) com o mesmo peso | `kpis` em `Inicio.tsx` | Nenhum se destaca. Passa de 4 itens, a pessoa deixa de comparar e só varre |
| Muitos blocos do mesmo tamanho e da mesma cor, sem ordem por importância (dívidas, por banco, caixa, moedas, metas empilhados) | `essencial` e `completo` em `Inicio.tsx` | Sem hierarquia, tudo pede atenção ao mesmo tempo |
| O resultado do mês mistura duas ideias ("Sobrou R$ X no mês. Dívidas: R$ Y.") e o rótulo muda de nome conforme o modo ("Fluxo de caixa" / "Resultado de") | `hero` | A frase mais importante da tela carrega ruído |
| Gráfico anual com 6 séries (2 barras e 4 linhas em escalas diferentes), valores de patrimônio e de fluxo no mesmo eixo | `GraficoAnual` | Ilegível. A linha de dívida domina e esconde as barras que importam |
| Tabela do ano repetida na Início e na página Ano; quadros de Entradas e Saídas repetem a página Lançamentos | `TabelaAnual`, `QuadroLancamentos` | Mesma informação em dois lugares: a tela cresce sem a pessoa saber mais |
| Três blocos para o mesmo assunto "bancos" (Por banco, Caixa, Outras moedas) | `PorBanco`, `QuadroCaixa`, `BlocoMoedas` | Fragmenta o que a pessoa lê como uma coisa só |
| Dívida no topo como indicador vermelho/amarelo e na frase principal | `Kpi` "Falta pagar", `hero-sub` | Ansiedade logo na primeira olhada, sem mostrar o progresso nem o que fazer |
| Sugestão roxa e cheia de brilho acima do resultado do mês | `CartaoSugestao` antes do `hero` | Rouba o primeiro olhar da informação principal |
| "Visão geral" no menu e "Início" na aba; "Entradas/Entrou", "Apagar/Excluir", "Caixa/Guardado", "pagar/Registrar pagamento" misturados | `Painel.tsx`, formulários | A mesma coisa com dois nomes obriga a pessoa a traduzir |
| Datas "2-out", "mar/27", "11-out" | `format.ts`, blocos | Formato de planilha, não de conversa |
| Estado vazio mostra caixas zeradas (indicadores, gráfico, listas) | `Inicio.tsx` | Conta nova vê um painel cheio de zeros e nada a fazer |

## 2. Princípios e regras práticas

1. **Hierarquia visual e leitura em F/Z.** O olhar começa no canto superior esquerdo, desce pela borda esquerda e só entra nos blocos se algo prender.
   Regra: um único elemento gigante por tela (o resultado do mês, no alto à esquerda); as ações ficam no canto oposto da mesma linha (Z); cada zona abaixo tem um título de tamanho único.
2. **Lei de Hick (menos escolhas, decisão mais rápida).** Regra: no máximo 1 botão principal por bloco; a primeira tela do modo simples tem 3 números, não 7; o que não é decisão de hoje fica em "Ver tudo".
3. **Lei de Miller e carga cognitiva.** Regra: no máximo 4 indicadores no topo (6 só no detalhado, em duas linhas de 3); blocos do mesmo assunto viram um (3 de bancos viram "Dinheiro guardado"); nunca mais de 4 zonas visíveis ao mesmo tempo.
4. **Cada jeito de ver atende uma pessoa.** O **simples** é para quem não entende de finanças e tem a sua própria tela (o mês em palavras, uma lista única do que fazer, nenhum gráfico; veja 4.1). Entre o **equilibrado** e o **detalhado** vale a revelação progressiva: cada bloco tem o mesmo nome e a mesma posição nos dois, e subir de nível só acrescenta linhas, colunas, comparações e gráficos *dentro do mesmo bloco*.
5. **Proximidade e semelhança (Gestalt).** Regra: blocos que respondem à mesma pergunta ficam juntos, com espaço menor entre si (14 px) e maior entre perguntas diferentes (28 px); todo número de dinheiro usa a mesma fonte; verde é só entrada/progresso, vermelho só saída, amarelo só atenção; o gradiente índigo → verde-água do símbolo OpusCash é o destaque do app.
6. **Aversão à perda e enquadramento.** Regra para dívida e atraso: mostrar o problema **inteiro** (valor, prazo) mas junto do progresso e do próximo passo. "Você já pagou 42%" antes de "faltam R$ 4.800"; "Venceu dia 5" com botão "Pagar", nunca "ATRASADA!" nem vermelho saturado cobrindo o bloco. Resultado negativo vira "Faltou R$ 340" com a frase "saiu R$ 340 a mais do que entrou" e um atalho para ver onde.
7. **Posição serial (primeiro e último são lembrados).** Topo: o resultado do mês e o que vence. Fim: metas (o que a pessoa está construindo). O meio fica com a análise. O que é opcional (sugestão, personalizar) nunca ocupa topo nem fim: a sugestão vem logo abaixo dos indicadores, em faixa fina, e "Personalizar" é um rodapé discreto.
8. **Lei de Fitts (alvos grandes e alcançáveis).** Regra: no computador, as duas ações (Lançar entrada, Lançar saída) ficam no mesmo cartão do resultado, a um movimento do olhar; no celular, o botão "+" fixo de 58 px na zona do polegar (canto inferior direito, acima da barra de abas) faz o papel de ação principal (ele recolhe ao rolar para baixo e some quando a tela já mostra os botões de lançar; veja 4.0.3; na Início do equilibrado ele dá lugar ao "+ Registrar" no fluxo da página, 4.0.2); linhas clicáveis têm 44 px ou mais; "Pagar" e "Guardar" são botões de verdade, não links.
9. **Ancoragem.** Um número só faz sentido perto de uma referência. Regra: o resultado vem com "22% do que entrou" e, a partir do equilibrado, com "R$ 120 a mais que em set"; cada indicador compara com o mês anterior; cada categoria, no detalhado, também.
10. **Controle e otimismo ("o que fazer agora").** Regra: toda zona de alerta termina com um verbo (Pagar, Lançar, Guardar, Adicionar); estados vazios dizem o primeiro passo; contas a vencer aparecem antes de gráficos.
11. **Pico-fim.** A tela termina com algo positivo e acionável: progresso das metas ("27% da viagem, chega em jul de 2027"). Em estado vazio, termina no botão de lançar.

## 3. As perguntas que a Início responde, nesta ordem

1. **Como estou este mês?** Resultado do mês (Sobrou/Faltou) + Entrou + Saiu.
2. **O que preciso fazer, o que vem por aí?** Contas do mês, fatura do cartão, dívidas (próxima parcela e progresso).
3. **Para onde está indo meu dinheiro?** Gastos por categoria + últimos lançamentos.

Depois, só depois: **evolução no tempo** (mês a mês no ano). E por último, **o que a pessoa tem e está construindo**: dinheiro guardado e metas.

Por que essa ordem: a primeira pergunta é a que a pessoa abre o app para responder; a segunda é a única que pede uma ação com prazo; a terceira é análise, útil mas sem pressa; o histórico e o patrimônio mudam devagar e não exigem decisão hoje.

## 4. Especificação por modo

### 4.0 Layout OpusCash (grade da Início)

> **Desde 18/11/2026 o computador tem a Início no desenho do celular** (seção 4.0.0 abaixo). As seções 4.0.1 (detalhado),
> 4.0.2 (equilibrado) e a tela do simples (seção 5) ficam como registro: o computador não as mostra mais. A grade abaixo
> continua valendo para a **conta nova** (boas-vindas e blocos), que segue em `pages/Inicio.tsx`.

### 4.0.0 Computador: a faixa do topo e os cartões (`components/InicioPC.tsx`)

A mesma ideia da Início do celular (4.25), com o espaço do computador. `pages/Inicio.tsx` escolhe: conta nova → a tela de
sempre; o resto → `InicioPC`. Os três jeitos usam esta tela; o que muda entre eles são os cartões.

1. **A faixa do topo** (`.faixa-pc`, estilos em `components/inicio-pc.css`): um degradê escuro na cor do estado do mês
   (sempre o verde-água da marca desde 18/11/2026; antes ficava coral quando o mês estava crítico, e confundia: o número
   dizia "Sobrou" e a cor dizia o contrário), texto branco nos dois
   temas. Em cima: "Olá, Nome!", o **selo do estado do mês** (`SeloDoMes`: ponto verde "Mês no azul", âmbar "Mês apertado",
   "Contas atrasadas"…, coral "Previsão no vermelho"/"Mês no vermelho"; clicar abre "Entender a conta"), a pílula do jeito
   (`PilulaDoJeito`) e a data de hoje. Quando a previsão é de faltar, a linha "Pode faltar … no fim do mês" sai com o ícone
   de alerta num coral claro. À esquerda, o número grande do mês
   ("Sobrou em novembro até hoje", com "Deve sobrar … no fim do mês" e "Entender a conta"); à direita, lado a lado, os outros
   resumos que no celular deslizam (dinheiro guardado, falta pagar nas dívidas, investimentos), cada um com um fio na cor
   dele e o atalho para a tela. Embaixo, as ações redondas: Gasto, Entrada, Contas, Cartões e Importar (no computador cabe
   tudo: sem o "Mais"). Os resumos, as ações e as dicas saem de `src/movel/resumosDaInicio.ts`, o mesmo do celular. Até
   1100 px a faixa empilha.
2. **As dicas** (convite para importar e a sugestão do momento), lado a lado.
3. **Os cartões** (`src/movel/GradeDeCartoes.tsx`, os mesmos de `src/movel/widgets.tsx`), com a **mesma arrumação do
   celular** (`perfis.celular`): o que a pessoa adiciona, tira ou muda de ordem num aparelho vale no outro. A grade
   (`src/movel/GradeDoComputador.tsx`) tem 12 colunas e linhas de 8 px com 16 px entre os cartões (`GRADE` em
   `lib/widgets.ts`). Larguras de sempre (`linhasDoComputador`): o Mês a mês 8 e o Resumo do mês 4 (ao lado, um número
   embaixo do outro), os grandes 6 e os pequenos 3. A sobra de cada linha (desde 12/12/2026): cartões livres iguais
   dividem igual; senão os pequenos crescem até 6 e o resto vai para o último grande livre. Pequeno sozinho fica com 6
   (antes ia para as 12 colunas, e pequeno ao lado de grande deixava degraus vazios). Quando a pessoa alarga um cartão, o
   vizinho livre da linha se ajusta (encolhe até o mínimo dele ou pega o resto) em vez de pular de linha e deixar buraco.
   Nenhum cartão fica mais estreito que o conteúdo pede em px (`colunasParaCaber`, para telas estreitas). Os cartões se
   **encaixam como bloquinhos** (`encaixar`): cada um vai para o primeiro lugar livre onde cabe inteiro, de cima para
   baixo e da esquerda para a direita, então um cartão baixo pode ficar ao lado de um alto, embaixo de outro. A altura é a
   do conteúdo; os que começam na mesma linha esticam até o fundo do mais alto, se o espaço embaixo estiver livre.
   **Personalizar (Arrumar) no computador** (o celular tem o seu, em 4.25): cada cartão ganha uma alça no canto de baixo. Puxar a alça muda largura e
   altura: o cartão segue o mouse em px, **fica preso no lugar** (`encaixar` com `preso`) e os outros se reencaixam ao vivo
   em volta, no tamanho arredondado para a grade; uma vaga tracejada mostra onde ele vai ficar ao soltar (ao soltar, a
   ordem guardada é a de leitura do que se vê). **A altura só trava se a pessoa mexer nela** (mais de 12 px na vertical,
   ou ↑ ↓ no teclado): esticar só para o lado mantém a altura do conteúdo. Arrastar o cartão (por qualquer lugar fora dos botões) muda o lugar:
   passou por cima de outro, os dois trocam na ordem. A barra de cada cartão (subir, descer, tirar) flutua no canto de
   cima, sem mudar a altura, e traz também o **botão de largura** (o desenho mostra quanto da linha o cartão ocupa;
   cada toque passa para a próxima largura pronta: 3, 4, 6, 8 e 12 colunas, `proximaLargura`). Arrastando ou puxando a
   alça perto da borda de cima ou de baixo, a página rola sozinha (antes não dava para levar um cartão além da tela). A
   barra "Arraste um cartão… · Voltar ao modelo · Pronto" fica presa no pé da tela. Pelo teclado, na alça:
   setas mudam o tamanho, Delete (ou clique duplo) volta ao de sempre. Limites: o mínimo de cada cartão
   (`MINIMO`, para o conteúdo caber), 12 colunas e 40 linhas (~950 px). O tamanho fica em `perfis.celular.inicio.tamanhos`
   (`{ c, l }`, sem migração: a coluna já é jsonb); o celular ignora e "Voltar ao modelo" apaga junto.
   **Cartão de altura escolhida** (`.fixo`): o corpo (`widget-corpo`, que no celular é `display: contents`) ocupa o que
   sobra e mostra só as linhas que cabem inteiras, então mais alto = mais linhas, ao vivo; a lista traz até 12 (`limite` no
   `Contexto`). Quais cabem é conta (`recortar`): a altura de cada linha é medida quando o conteúdo muda (ResizeObserver) e,
   a cada quadro do arrasto, as que passam do fundo ganham `visibility: hidden` (não recalcula a página). Antes era um
   `flex-wrap` que jogava as sobras numa coluna à direita, e o começo dessa coluna aparecia na borda (ícones cortados). O gráfico do ano ocupa a altura toda; o Resumo do mês
   com 640 px ou mais põe os quatro números numa fileira.
   **Por que não trava:** a posição é só conta. No arrasto nada passa pelo React: a cada quadro a conta é refeita e vai
   direto para o estilo (`transform` para o lugar). A tela só é medida quando o conteúdo de um cartão muda
   (ResizeObserver) e na largura da grade; o React só entra ao soltar, para guardar. Teste:
   `scripts/app-de-demonstracao/testar-grade-pc.cjs` (inclusive: nenhuma tarefa longa durante o arrasto). No computador, o gráfico do ano tem o eixo completo
   (sem `compacto`) e cada conta mostra a ação ao lado do valor ("Paguei", "Recebi", "Ver fatura"); clicar abre a
   conferência, como no celular (nunca dá baixa direto). Embaixo, "Adicionar cartões", "Arrumar" e "Jeito X · Trocar".

**Cor e movimento no computador** (`components/inicio-pc.css`): o **fundo é grafite liso** (sem brilho nem luz). Recusados pelo dono em
18/11/2026: brilho verde atrás escorrendo entre os cartões, lâmpada com cone e feixes por cima ("um sol no meio do
painel") e luz que segue o mouse. Os números da faixa contam até o valor ao abrir e ao trocar de mês (`Numero`). Os cartões entram um depois do
outro. Com o mouse em cima, ganham o **pulinho 3D** (`lib/mola3d.ts`): os cartões (sobem 6 px, inclinam 3°), a faixa
inteira (4 px, 1,2°: é grande), os resumos da faixa (7°) e os botões redondos (5 px, 14°, crescem 6%). A faixa e o que
está dentro dela flutuam juntos, cada um com a sua mola. Os cartões ganham uma sombra de profundidade que acende
(`[data-flutua]`). O movimento é uma mola calculada quadro a quadro (ζ ≈ 0,82: sobe em ~0,35 s, assenta em ~0,7 s), a ideia
do `quickTo` do GSAP dos sites de referência: entrar, sair e mexer o mouse no meio do caminho emendam com a velocidade que o
cartão já tinha, sem recomeçar do zero como a transição de CSS (que parecia travada). Só `transform`; parado, o estilo sai
e o texto volta nítido. "O mouse está em cima?" usa o lugar de repouso do cartão, senão ele tremeria ao subir e fugir do
mouse. Testados e recusados pelo dono em 18/11/2026: luz que segue o mouse dentro dos cartões, contorno que se desenha em
volta e a luz da faixa seguindo o mouse (redesenhava a faixa a cada movimento e travava). As linhas (o ícone cresce um
pouco), as setas dos títulos e o menu lateral também respondem ao mouse. Tudo com a curva `--deslize` (`index.css`): sai rápido e vai freando aos poucos até parar, sem
passar do ponto, como a rolagem com inércia da página inicial; os movimentos duram ~0,9 s. No computador (mouse) o
`--mola-salto` vira o deslize, porque o "pulinho" da mola parecia duro; no celular a mola continua. Com "animações
reduzidas" tudo isso para (regra geral do `index.css`).

**Tema escuro grafite no painel inteiro** (desde 18/11/2026): o grafite neutro que era só do celular (`:has(.app)` em
`index.css`) vale também no computador; o verde-água combina com ele, e no azul-marinho antigo brigava. Página inicial,
login e tema claro não mudam. O cartão de avisos do pé do menu lateral e o banner ilustrado também: as paisagens
(`Paisagem` com `grafite`) passam a uma noite em grafite (céu e relevo cinza, árvores com um fundo verde, lua e janelas
quentes) e a película do texto é grafite. O questionário do primeiro acesso, fora do painel, continua com a noite azul.

O CSS dos cartões, das dicas e da folha "Adicionar cartões" mora em `src/movel/cartoes.css` (importado por
`src/movel/widgets.tsx`), para servir aos dois; o que é só do celular continua em `movel.css`.

### 4.0 (registro) Grade da Início antes de 18/11/2026

A grade abaixo é a da **conta nova** (boas-vindas e blocos); cada jeito tem a sua tela: simples (seção 5), equilibrado (4.0.2) e detalhado (4.0.1). A ordem das perguntas continua a mesma; a grade segue o layout do OpusCash:

| Linha | Computador | Celular |
| --- | --- | --- |
| Saudação | "Olá, Nome!" (nome no verde da marca) + resumo do mês à esquerda; data de hoje e **Lançar entrada / Lançar saída** à direita | Só a saudação; lançar fica no "+" |
| Indicadores | Cartões com ícone: **Sobrou/Faltou** (cartão em destaque, com a frase ou a comparação), **Entrou no mês**, **Saiu no mês**, `kpisExtras`; sobrando lugar na linha de 4, a meta mais adiantada entra como 4º cartão | 2 por linha |
| O que fazer | Contas, cartões, dívidas (igual) | Igual |
| Fluxo | **Fluxo financeiro** (barras Entrou e Saiu lado a lado e a linha brilhante do que sobrou, nos últimos 6 meses, a partir do equilibrado) + **Últimos lançamentos** (5; detalhado: Lançamentos do mês) | Um embaixo do outro |
| Análise | **Para onde foi o dinheiro** (rosca + legenda com %; lista com barras no simples e ao tocar em "Ver valores") + **Suas metas** + banner "Planeje hoje, conquiste amanhã" | Sem banner |
| Guardado | Dinheiro guardado | Igual |

Encaixe sem vãos (`components/Encaixe.tsx`): "O que fazer" e a análise (categorias, metas, dinheiro guardado) ficam em duas
colunas que terminam na mesma altura. O componente mede cada bloco, testa as divisões possíveis (mantendo a ordem de leitura em
cada coluna) e escolhe a que deixa a menor sobra; quem estica para alinhar o fim das colunas é, de preferência, um cartão
**elástico**: o banner "Planeje hoje, conquiste amanhã" (junto do "O que fazer") e o cartão **Acompanhe mais** (módulos
desligados em blocos com ícone, que crescem junto). Os blocos só trocam de coluna quando muda o mês, o jeito de ver ou a quantidade
de itens, para nada pular de lugar enquanto a pessoa mexe. O gráfico de fluxo estica até a altura dos lançamentos ao lado.
Na Início as listas têm teto (dívidas: 3 no simples, 4 nos outros; lançamentos: 5, ou 7 no detalhado) e "Ver todas" leva à página
completa. Com 5 ou 6 indicadores, os cartões ficam mais baixos, 3 por linha.

**Mês de hoje conta só até hoje.** Nos três jeitos (o resumo do simples, o cartão do mês do equilibrado e do detalhado), o mês que está correndo
mostra **Sobrou/Faltou até hoje**, **Entrou até hoje** e **Saiu até hoje**: lançamento com data depois de hoje (parcela de
cartão, conta lançada antes de vencer), fatura em aberto e conta fixa sem a baixa ainda não aconteceram (`diaADiaDoMes` em
`lib/previsao.ts`, mesma regra do "Já aconteceu" dos gráficos). Antes, no dia 4 o mês já aparecia com as contas do dia 20 e
um "Faltou" que não tinha acontecido. A comparação com o mês passado some no mês de hoje (até hoje contra o mês inteiro não é
justo).

### 4.0.2 Equilibrado: entender, agir e ver o que mudou (`components/InicioEquilibrado.tsx`)

Simples = situação e próximas ações. **Equilibrado = isso + comparação com o mês anterior e principais categorias.** Detalhado
= investigação completa. No equilibrado, explicação longa e lista completa abrem por toque.

No computador e no tablet (o celular tem a sua Início em `src/movel`), três seções no layout do OpusCash, na mesma escala da
Início detalhada (4.0.1). Duas colunas a partir de 900 px de conteúdo; uma abaixo disso.

| # | Seção | O que mostra |
| --- | --- | --- |
| 1 | **Visão geral** | Título, "Olá, Marina!" com a pílula **Modo equilibrado** (abre os três jeitos; a escolha vai para o perfil) e **+ Registrar** à direita (abre Entrada, Saída e Importar extrato). `ResultadoEq`: **Resultado do mês** (entrou − saiu; não é saldo do banco), Entrou e Saiu e as duas barras na mesma escala; o (i) abre o `EntenderMes` e diz no título que compra no cartão fica em "A pagar". `AteOFimEq` (só no mês de hoje): A pagar, A receber e **Pode faltar / Deve sobrar / Deve fechar no zero**, com "Ver cálculo". Mês passado ou futuro: só o resultado (ou o previsto), largura inteira. Mês vazio: "Comece por aqui". Logo abaixo (fora do mês vazio), a **Evolução financeira** da detalhada
(`EvolucaoDetalhada`, o gráfico do ano), à vista ao abrir: o equilibrado é o jeito padrão e sem isso quase ninguém via o
gráfico. O simples continua sem gráfico e o panorama segue só na detalhada. `ContasEq`: **Contas e vencimentos** com a data de hoje; duas colunas, **atrasadas** (2, ação ao lado do valor: "Marcar como paga/recebida" abre a conferência `FormBaixa` com `conferir`; fatura → "Ver fatura"; parcela → lançamento preenchido) e **Próximos 7 dias** (2; a linha inteira abre a mesma ação). "Ver mais N" abre o resto ali mesmo; "Ver contas do mês" leva à página. Em outro mês, a segunda coluna é "Em aberto". Parcelas da mesma dívida: "Mercado Pago · 6 parcelas" |
| 2 | **Seu dinheiro em perspectiva** | `ComparacaoEq`: "1 a 16 de novembro vs. 1 a 16 de outubro", duas barras na mesma escala (a do mês vermelha se subiu, verde se caiu), a pílula "Gastos 210% maiores", **uma** categoria (`destaqueDaComparacao`), avisos curtos (contas vencidas fora dos gastos; fatura que pode contar duas vezes), "Explorar comparação" (`ComparacaoMes` completa) e "Como calculamos". `PrincipaisGastos`: as 3 maiores categorias do mesmo período (`fatiasDoPeriodo`), barra = parte do total, "Demais categorias (N)"; tocar abre todas, com os lançamentos e "Abrir em Lançamentos". Faixa embaixo: a frase de `maiorCategoria` ("Em novembro, moradia concentra a maior parte das suas despesas.") com "Ver lançamentos" filtrado. Sem comparação nem gastos (mês futuro, mês vazio), a seção não aparece |
| 3 | **Seu próximo passo** | `OrientacaoEq`: um conselho (selo "Importante/Fique de olho/Parabéns" ou "Falta um dado", título, 1 frase, ação e "Agora não") e "Ver todas as orientações (N)"; não repete o "gasto disparou" da categoria que a comparação destaca. `SaudeEq`: a nota num anel, o rótulo na cor do tom e "Ver diagnóstico" (Consultor). `ResumosCompactos`: Dívidas (o que se deve hoje, com juros de atraso estimados, e "% quitado"), "Meta em destaque:" e "Saldo nas contas" (ou "e investimentos"). Faixa embaixo: "Começou a investir?" (liga o módulo e abre o Invest) ou, com investimentos ligados, "Seus investimentos" |

**Três bases de "gasto", de propósito:** o *Saiu* do resumo conta a compra no cartão só quando a fatura é paga (até lá ela
está em *A pagar*, e o resumo avisa isso numa linha); a comparação e os principais gastos contam a compra na data dela
(`lib/comparacao.ts`), para comparar meses de forma justa. Por isso Saiu e "Novembro" podem diferir; o "Como calculamos"
explica. Os principais gastos somam exatamente o "Novembro" da comparação.

**A previsão do fim do mês é a mesma nos três jeitos**: o que ainda vai entrar e sair (`diaADiaDoMes`) mais as parcelas de
dívida que vencem no mês, com as atrasadas e os juros de atraso (`parcelasPorDia`). A previsão do ano (`previsto`, no
`Painel`) leva as mesmas parcelas, então o "Vai sobrar" do quadro do mês e o saldo de fim de mês dão o mesmo número que o
"Previsto no dia 30". Num mês que ainda não começou entram só as parcelas que vencem nele (`soDoMes`): a atrasada já sai no
mês de hoje. O Consultor prevê o fechamento do mês somando também o gasto do dia a dia que ainda deve vir, pelo costume
da pessoa, e diz isso no "Por quê?".

**Fatura em aberto não é "saiu"** em nenhuma soma: a compra no cartão cuja fatura ainda não foi paga, do mês de hoje em
diante, "vem aí" (`faturaEmAberto`, em `lib/previsao.ts`). Vale para o Resumo do ano, a média de gasto, o "Gastos do mês"
e o "Gasto por dia" da Início. O "Para onde foi" continua mostrando as compras no cartão por categoria.

### 4.0.3 Estado do mês, previsão explicada, comparação e o botão "+" (os três jeitos)

**Estado do mês** (`lib/situacaoDoMes.ts`): uma conta só para os três jeitos, com critérios que dá para conferir.

| Estado | Quando |
| --- | --- |
| **Crítico** | Mês de hoje: a previsão do fim do mês (entrou − saiu + vai entrar − vai sair) é negativa ("Previsão no vermelho"). Mês que acabou: saiu mais do que entrou ("Mês no vermelho") |
| **Atenção** | Sobra (prevista ou que ficou) menor que 5% do que entra ("Mês apertado"); conta, fatura ou parcela vencida em aberto ("Contas atrasadas"); até hoje saiu mais do que entrou, mas o que vem cobre; a previsão só fecha com um recebimento que já devia ter caído; nenhuma entrada lançada nem prevista ("Pede atenção") |
| **Favorável** | Nada disso ("Mês no azul") |
| **Sem dados** | Nada entrou, saiu nem está previsto; ou o mês ainda não começou. Sem selo e sem elogio |

O primeiro motivo vira a frase da saudação no equilibrado e no detalhado (no simples, fica no resumo, embaixo do número).
Antes, a saudação dizia "Você está no caminho certo! 🚀" só porque entrou mais do que saiu até hoje, mesmo com a previsão
no vermelho. O número tem a cor do sinal (sobrou é verde mesmo num mês apertado); o estado fica no selo; a previsão tem a
sua cor.

**Entender previsão** (`components/EntenderMes.tsx`): o selo e o botão ao lado da previsão abrem a mesma janela nos três
jeitos: os motivos do estado e os critérios; a conta passo a passo (resultado até hoje, que **não é o saldo do banco**; + o
que vai entrar; − o que vai sair; = o resultado no último dia), cada parte com os itens (contas sem baixa, fatura de cada
cartão em aberto, parcelas de dívida, lançamentos com data à frente), o que já venceu marcado; e as premissas (só entra o
que está no app, gasto do dia a dia não lançado não entra, cada valor conta uma vez, fatura de mês passado já contou no mês
dela). Os itens vêm de `diaADiaDoMes(...).pendentes` e de `parcelasDoMes` (`lib/dividas.ts`), as mesmas listas que somam o
"Deve sobrar": o explicado é sempre o previsto (`comporPrevisao`, testado em `scripts/painel`).
Desenho desde 18/11/2026 (pedido do dono: mais visual, menos texto): **a resposta primeiro** (cartão grande "Pode faltar
/ Deve sobrar no dia N" com o valor, o selo do estado e cada motivo numa ficha com ícone); **a conta em cascata** (SVG:
Até hoje → + Vai entrar → − Vai sair → = Fim do mês, cada coluna começando onde a anterior terminou, com a linha do zero;
mês passado: Entrou → − Saiu → = Sobrou/Faltou); **Vai entrar / Vai sair**, cada um com uma barra dividida pelos grupos
(cada grupo na cor do seu ícone: contas azul, fatura violeta, parcelas âmbar, data à frente cinza), quanto já venceu numa
barra e os grupos **fechados** (ícone, %, quantos itens, quantos vencidos, a parte do total), que abrem os itens; as
premissas e os critérios do estado **recolhidos** no fim.

**Resumo do topo de Lançamentos** (`pages/lancamentos/ResumoDoMes.tsx`, computador; desde 18/11/2026 no lugar da
`Vitrine` com o anel): o que sobrou/faltou grande, uma ficha com um anelzinho "N% do que entrou saiu" (e quantos
lançamentos, no detalhado); **a balança** (Entrou e Saiu em barras na mesma escala, a ponta listrada é o que sobrou ou
faltou); e **o mês dia a dia** (o resultado acumulado de cada dia, verde acima do zero e coral abaixo, com hoje marcado).
Segue os filtros da tela. Responde à largura do próprio cartão (`@container`): três colunas, duas com o dia a dia embaixo,
ou uma.

**Análise de um período** (`lib/periodo.ts`, puro; `pages/lancamentos/AnaliseDoPeriodo.tsx` + `periodo.css`; computador e
celular, desde 02/12/2026): "Analisar período" no topo do calendário "Dia a dia" liga o modo; o primeiro toque num dia começa
o período e o segundo fecha (os dias ficam marcados), e os campos De/Até e os atalhos (7 e 30 dias, este mês, mês passado,
este ano) passam de um mês para o outro, dentro do que o app tem carregado (o ano aberto e, no ano de hoje, os 12 meses
antes). Cada lançamento passa pela regra do Cairo (`classeDoLancamento`): empréstimo recebido e devolução não são renda,
dinheiro emprestado e caixinha não são gasto. Compras no cartão contam inteiras no dia da compra (de `cartoes.compras`, sem
as de fatura renegociada nem as que outra pessoa paga), com o que ainda vai cair nas próximas faturas. O que tem data depois
de hoje fica fora das somas ("marcado"). Mostra Entrou, Gastou (na conta · no cartão) e Sobrou/Faltou, "O que o Kairo viu"
(resultado, comparação com os mesmos dias logo antes quando estão carregados, maior categoria, maior gasto, média por dia e
dias sem gasto, dia mais caro, cartão, dívidas novas pelo saldo mais antigo, empréstimo recebido, dívida paga, emprestou,
recebeu de volta, guardou, marcado; da leitura do Cairo, mês com bem menos saídas que o normal e fatura lançada também como
saída) e "Para onde foi" (5 maiores categorias). Testes: `scripts/painel/casos.ts` ("período") e
`scripts/app-de-demonstracao/testar-periodo.cjs`.
Desde 03/12/2026, em desenhos: o Kairo do topo com a cara do resultado (preocupado se faltou, comemorando se sobrou 20% ou
mais); uma balança (moedas verdes do que entrou, vermelhas do que foi gasto) que pende para o lado mais pesado, balançando antes
de parar; os números contam até o valor, com a barrinha conta × cartão e a do quanto sobrou do que entrou; "Gasto de cada
dia" (`serie` de `analisarPeriodo`: uma barra por dia, ou por mês acima de 62 dias, com o dia mais caro, a linha da média e um
ponto verde nos dias em que entrou dinheiro); "Para onde foi" em rosca (5 maiores e "Outros", o total no meio);
"Comparado com os N dias antes" (barras de entrou e gastou, antes e agora, com o selo de quanto o gasto mudou) e os achados em
cartões com a cor do que dizem. Com animações reduzidas, tudo já aparece no estado final.
Desde 03/12/2026 (2ª versão): o Faltou tem cor própria (âmbar, `--divida`), diferente do Gastou. O gráfico virou "Dia a dia"
(ou "Mês a mês" acima de 62 dias): barras de entrou e saiu lado a lado e a linha de "Sobrou até aqui" (âmbar abaixo de zero),
com um painel do dia escolhido (começa no dia mais caro; setas e toque na coluna trocam) com Entrou, Saiu, o acumulado e cada
lançamento do dia (categoria, conta fixa, parcela do cartão); no mês a mês, os 5 maiores gastos do mês. "Comparado com os N
dias antes" saiu. A análise muda com o tamanho (`tamanhoDoPeriodo`: até 7 dias curto, até 45 médio, mais é longo):
- **Contas fixas** (`fixa`): a mesma descrição (`chaveDaDescricao`, sem acento, número e pontuação) em 2 ou mais meses dos 90
  dias antes, no máximo uma vez por mês, e nunca compra no cartão. Ficam de fora das comparações com o normal e são citadas
  à parte ("N contas fixas caíram no período").
- **Seu normal** (`normal`): os até 90 dias antes do período (pelo menos 28, dentro do que está carregado), por dia, sem as
  contas fixas. Curto e médio mostram "Comparado com o seu normal": gasto variável por dia agora × normal (selo "Nx o normal"
  a partir do dobro) e as categorias, agora × normal (listrado); categoria que não existia vira "Gastos novos em X: itens".
  Se um gasto sozinho é mais da metade do variável, o Kairo diz quanto ficaria sem ele.
- **Médio** (14 dias ou mais) e **longo**: "Gasto médio em cada dia da semana"; no médio, fim de semana × dias úteis e o dia
  mais caro sem as contas fixas.
- **Longo** (2 meses ou mais): como cada mês terminou (sobrou/faltou), média por mês, melhor e pior mês, a categoria que mais
  cresceu (primeira metade × segunda).
- Todos: o que se repetiu (sem as fixas, até 5), gastos pequenos (até R$ 30, `GASTO_PEQUENO`), dias sem gasto.
Estilingue (03/12/2026): os pratos da balança (`Prato`) podem ser puxados para baixo com o mouse ou o dedo (até 26 unidades,
endurecendo como elástico). O puxão gira o braço no pino (até 18 graus a mais, no máximo 26 no total), então o outro prato
sobe; os fios esticam um pouco (40% do puxão) e a pilha se aperta. Ao soltar, o braço balança para o outro lado e assenta no
ângulo do resultado, com os dois pratos acompanhando. Tudo é física simulada quadro a quadro (molas no braço e no prato, gravidade nas
moedas, um quique ao pousar), partindo sempre de onde cada peça está: puxar de novo no meio do balanço ou com moedas no ar
não faz nada pular de lugar; as que estão no ar seguem caindo e só as encostadas no prato pulam de novo. Ao soltar, o prato volta com mola e as moedas pulam, mais alto
quanto mais puxado, e caem de volta empilhadas, a de baixo primeiro (Web Animations, nada muda nos valores). O toque no prato
não rola a página (`touchstart` não passivo: o `touch-action` não vale dentro do SVG no Chrome). Com animações reduzidas, não
há o que puxar.

**Comparado com o mês anterior** (`lib/comparacao.ts`, `components/ComparacaoMes.tsx`, equilibrado e detalhado): no mês
de hoje, do dia 1 até hoje contra o mesmo intervalo do mês anterior (num mês mais curto, até o último dia dele); num mês que
acabou, o mês inteiro. Conta as saídas lançadas (com as compras no cartão, sem dinheiro guardado). Sem gasto no anterior
não há porcentagem; sem lançamento no anterior, "Sem lançamentos em … para comparar". Janeiro compara com dezembro do ano
anterior (`Ctx.lancsComparar`). Com conta vencida sem baixa, o bloco avisa que ela ainda não está nos gastos e a pílula
"gastos abaixo" não aparece (seria um elogio falso).

**Botão "+"** (`lib/botaoMais.ts`): recolhe ao rolar para baixo e volta ao rolar para cima ou no topo; some enquanto a tela
mostra os botões de lançar (resumo do simples, boas-vindas, "Comece por aqui"). O fim da página tem espaço para o "+" e a
barra de abas, somando a área do gesto do iPhone; `scroll-padding` faz o que é rolado até a vista parar entre as barras.

**Arrumação** (`lib/arrumacao.ts`, só no aparelho): a peça do panorama do detalhado que abre sozinha.
Se a pessoa abre a mesma peça em 3 dias diferentes em 2 semanas, o app **pergunta** se ela deve abrir ao entrar (nada muda
sem o sim); "Restaurar a arrumação original" desfaz tudo. Guarda só os dias de abertura dos últimos 30 dias, no navegador.

### 4.0.1 Detalhado: as seções do layout do OpusCash (`components/InicioDetalhadoTelas.tsx`, `components/EvolucaoDetalhada.tsx`)

No computador e no tablet (o celular tem a sua Início, em `src/movel`), o topo e seis seções, uma embaixo da outra, cada uma com
título grande e sem botão de recolher:

| Seção | O que mostra |
| --- | --- |
| Evolução financeira | Vem logo depois do topo ("Olá, {nome}", **Visão geral**, a pílula "Modo detalhado", que abre o Personalizar, e "+ Novo lançamento"): é a primeira coisa da tela. Movimentação ou Saldos, Realizado ou Previsto, últimos 3/6/12 meses e a moeda (só com outra moeda no ano). `GraficoEvolucao` (`Graficos.tsx`): barras largas e a **linha da dívida no mesmo eixo**, passando entre as barras, para ver se o que se deve está acima ou abaixo do que entra e sai. O mês escolhido ganha moldura e balões com os valores (plugins `destaqueMes` e `baloes`, `lib/charts.ts`); tocar noutro mês troca o resumo de baixo (Entradas, Saídas, Resultado, Saldo nas contas e Saldo devedor). Saldos de meses que ainda não chegaram ficam em branco |
| Visão geral | **Resultado do mês** (entrou − saiu até hoje) e **Previsão para o fim do mês** (abre o "Entender"); seis cartões que levam a algum lugar: Entradas e Saídas realizadas (Lançamentos), Ainda a receber e Ainda a pagar (Entender), Saldo nas contas (Dinheiro guardado) e Saldo devedor com os juros estimados (Dívidas); **Fluxo de {mês}** em barras deitadas e a Média diária de saídas |
| Contas prioritárias | Pílulas "N atrasadas" e "N próximas"; dois cartões, **Atrasadas** (2, com "N dias em atraso") e **Próximos vencimentos** (3), de `tarefasDoMes`; "+ N" e "Ver…" abrem o resto ali mesmo; tocar numa conta abre a janela com a ação dela. Com atrasadas, a faixa "Priorize o que está vencido" e "Organizar pagamentos" (Contas do mês) |
| Comparação entre períodos | O mesmo `compararGastos` de `lib/comparacao.ts`: "Gastos X% maiores/menores", os dois totais, a variação em dinheiro, as duas barras e, no mês de hoje, o aviso das contas vencidas sem baixa. Tabela **Onde seus gastos mudaram** (5 categorias, "Ver todas"); tocar numa categoria abre os lançamentos dos dois lados |
| Dívidas, contas, cartões e metas | Seis cartões (Gastos do mês com a barra de quanto do que entrou já saiu, Contas cadastradas a pagar, Cartões, Dívidas, Saldo nas contas, Metas), cada um com ícone, número e uma linha com ícone colorido. Tocar abre o bloco completo logo abaixo (Gastos abre categorias e lançamentos). Faixa **Visão de compromissos**: Cartões, Dívidas e Contas do mês |
| Diagnóstico financeiro | Medidor da nota em arco (`lib/analise.ts`), o rótulo, o aviso "Saldo em conta não é reserva de emergência" e "Entenda a pontuação" (aba Consultor); as orientações do conselheiro com selo, título e o link para a tela certa (a seta abre o porquê e o "Agora não"); "Como calculamos a saúde financeira" com os pilares |

Arrumação por largura do conteúdo (container query): 3 colunas a partir de 1100 px, 2 a partir de 700 px.

Menos texto, mais sinais: minilinha com os valores reais dos últimos 6 meses nos indicadores (Sobrou, Entrou, Saiu e, no
detalhado, Gasto médio por dia e Maior saída; passando o ponteiro ou o dedo aparece o valor de cada mês), anel com quanto das dívidas já foi
pago, parcela/valor/fim de cada dívida em selos curtos, o dia do vencimento das contas em bloco colorido pela situação, um
cartãozinho na cor de cada cartão de crédito e a variação de cada categoria num selo ao lado do nome.

Animações: o app tem a própria escolha (Configurações → Aparência → Animações: Completas ou Reduzidas). O "reduzir
movimento" do sistema não desliga mais as animações sozinho. A troca de tema espalha o tema novo como uma mancha de tinta de borda
ondulada a partir do botão (View Transitions; sem elas, uma camada da cor do tema novo faz o mesmo caminho).

**Saúde do seu dinheiro** (`components/BlocoConselhos.tsx`, estilos em `components/conselhos.css`): bloco em largura total, logo
abaixo dos indicadores (e do convite e da sugestão, se houver), antes do "O que fazer". Mostra **todos** os conselhos ativos do
conselheiro (`lib/conselheiro.ts`; o `Painel` calcula uma vez e passa por `Ctx.conselhos`, o mesmo que alimenta o balão do menu
lateral). Cada conselho é um cartão com ícone, selo da gravidade em palavras (**Importante**, **Fique de olho**, **Parabéns**),
o título, o "porque" com os números, um botão com verbo que leva à página de destino e o "Agora não", discreto, que esconde o
aviso até o mês que vem (`Ctx.dispensarConselho`, a mesma regra do "x" do balão). A cor segue a gravidade com as variáveis do app
(urgente = `--saida`, atenção = `--divida`, elogio = `--entrada`) e uma faixa na borda esquerda, para não depender só da cor. Os
urgentes vêm primeiro (o motor já ordena); no computador os cartões ficam em 2 colunas, no celular em 1, com o botão em largura
cheia. No jeito **simples** aparecem os 2 primeiros e "Ver todos" abre o resto; no equilibrado e no detalhado, todos. Sem
conselhos: com dados, "Tudo em ordem por aqui." (e, se a pessoa escondeu avisos neste mês, o lembrete de que voltam no mês que
vem); sem dados (menos de 2 meses fechados que entram no fluxo, `faltamDadosParaConselhos` em `lib/conselheiro.ts`, com o mesmo critério do motor), a frase
que explica o que lançar. Conta nova não vê o bloco. O rodapé diz, em palavras simples, que são orientações gerais calculadas
com o que foi lançado, e não recomendação de investimento.
No canto do cabeçalho do bloco, o selo com a **nota do consultor** (ex.: "66 Razoável", na cor do tom) leva à aba Consultor (4.7).

O resultado do mês deixou de ser um "hero" separado: virou o primeiro cartão, em destaque, mantendo a frase de ancoragem.
O gráfico de 12 meses com as linhas extras continua na página **Resumo do ano**.


Ordem vertical, igual no computador e no celular. A diferença entre as telas é só a grade (veja 4.4).

Legenda: **[M]** só aparece se o módulo estiver ligado. **(slot)** é preenchido por outro componente através do `Ctx`.

### 4.1 Simples: "está tudo bem? o que eu faço hoje?"

Tela própria, para quem não entende de finanças: pouca leitura, pouca rolagem e uma coisa por vez. Código em
`components/InicioSimples.tsx` e `components/inicio-simples.css`; a lista de contas sai de `lib/paraFazer.ts` e os
números da previsão de `lib/previsao.ts` (a mesma conta dos outros jeitos). Reorganizada em 16/11/2026 (antes: um
cartão de resumo comprido com selo, frase, barra e previsão, "Saúde do seu dinheiro" inteira e os blocos grandes de
categorias, dívidas, metas e dinheiro guardado).

Desde 16/11/2026 (à tarde), no computador e no tablet, no mesmo layout da equilibrada (4.0.2), com as mesmas peças de
`components/InicioEquilibrado.tsx` e menos coisa. A página tem as classes `inicio-eq` e `inicio-simples`; o que é só do
simples fica em `inicio-simples.css`.

| # | Seção | Conteúdo |
| - | --- | --- |
| 1 | **Visão geral** | Título, "Olá, Marina!" com a pílula **Modo simples** (abre os três jeitos; grava no perfil; o app não troca sozinho) e, à direita, **Registrar entrada** e **Registrar saída** (sem o "+" flutuante). Cartão **Resultado do mês até hoje** (o que entrou menos o que saiu; nunca "saldo disponível"), verde se positivo, vermelho com "−" e "Saiu mais do que entrou." se negativo, com Entrou e Saiu. Cartão **Previsão para o fim do mês**: "Pode sobrar R$ …", "Pode faltar R$ …" (sem sinal) ou "Deve fechar perto de zero (R$ …)" quando fica a menos de 2% do movimento do mês (ou de R$ 10); "Conta com o que está registrado e pode mudar." e **Ver cálculo**. Sem nada a prever: "Ainda não há dados suficientes para prever." e "Cadastrar contas". Sem gráfico |
| 2 | **Contas a pagar** | O cartão de duas colunas da equilibrada (`ContasEq` com `titulo`, `tituloProximas`, `botaoNasProximas` e `acaoDaConta`): **atrasadas** e **Próximas** (o resto do mês), 2 de cada, todas com o botão escrito: **Marcar como paga** (conta do mês: se o dinheiro parece já estar num lançamento, pergunta antes; senão abre a conferência `FormBaixa`), **Ver fatura** (cartão) e **Registrar pagamento** (parcela: abre o lançamento com o valor das parcelas do mês, nunca o total da dívida; várias parcelas: "Mercado Pago · 6 parcelas"). "Ver mais N" abre ali mesmo; "Ver contas do mês" leva à tela. Recebimentos não são contas a pagar: viram o link "N valores a receber" |
| 3 | **Seu próximo passo** | "O que fazer agora e onde está o seu dinheiro". Só o conselho mais importante (`OrientacaoEq` com `aoAnalise`: título, as 2 primeiras frases, a ação, **Agora não** e **Ver análise**), sem nota nem lista. Ao lado, **Últimos lançamentos** (3; os de data mais à frente só completam a lista, com a etiqueta **agendado**; compra no cartão leva **no cartão**). Embaixo, cartões curtos: **Gastos por categoria** (a maior e quanto ela é do que saiu; abre a janela com todas), **Dívidas** [M] (total que falta pagar), **Metas** [M] (guardado e quantas em andamento) e **Contas e investimentos** [M] (só o que foi informado entra no total) |

**Gastos por categoria** (janela): o total é tudo o que foi lançado como saída no mês (`r.saidas`, com compras no cartão e
contas de data mais à frente); cada porcentagem é parte desse total e a barra tem a largura da porcentagem (61% ocupa 61%).
Todas as categorias aparecem, sem juntar o resto: "Outros" é sempre a categoria de verdade. No mês de hoje, se o total
difere do "Saiu" do resumo, a janela diz por quê (o resumo conta só o que já saiu do bolso; compra no cartão entra quando
a fatura é paga).

Duas colunas a partir de 900 px de conteúdo; uma abaixo disso. O celular tem a sua Início (4.25).

Casos especiais: mês sem lançamentos: "Nada registrado em outubro ainda…"; mês que já passou: "Resultado de outubro" e
"Ver como o mês fechou" (sem o cartão da previsão); mês que ainda não começou: "Já lançado para dezembro" (Vai entrar / Vai
sair) sem previsão.
Conta nova vê as mesmas boas-vindas dos outros jeitos. (No celular, desde 16/11/2026, a Início é a da seção 4.25.)

Não aparecem: gráficos, comparação com o mês anterior, banner, "Acompanhe mais", página Ano no menu.

### 4.2 Equilibrado: o painel com comparação e gráficos

A grade de 4.0. Em relação ao que o simples mostrava antes de ganhar tela própria, acrescenta, **dentro dos mesmos blocos**:

| Zona | O que muda |
| --- | --- |
| 1 Resultado | Chip "R$ 120 a mais que em set" |
| 2 Indicadores | Variação ("16% a mais que em set") em Entrou e Saiu, com cor boa/ruim |
| 4 Dívidas | A linha de cada dívida ganha o valor da parcela: "Parcela R$ 300 · acaba em jun de 2027" |
| 5 Para onde foi | Rosca com o total no centro à esquerda da lista; 5 categorias; Últimos lançamentos com 6 linhas |
| **5b Evolução** (novo, depois da pergunta 3) | **Mês a mês em 2026**: barras de Entrou e Saiu (só 2 séries) com link "Ver o ano" |
| 6 Dinheiro guardado | "Nas contas" se abre em uma linha por banco; "Em outras moedas" em uma linha por moeda com o equivalente na sua moeda |
| 7 Metas | 4 metas, com valor guardado e previsão |

### 4.3 Detalhado: tudo, na mesma ordem

Acrescenta ao equilibrado:

| Zona | O que muda |
| --- | --- |
| 1 Resultado | Igual ao equilibrado |
| 2 Indicadores (até 6) | + **Gasto médio por dia** e **Maior saída**. No computador, a partir de 5 cartões a grade passa a 3 por linha, então nunca sobra um cartão esticado sozinho |
| 4 Dívidas | + "pago neste mês" por dívida |
| 5 Para onde foi | **Todas** as categorias, com valor, % e, quando a mudança contra o mês anterior é de 10% ou mais, a variação (abaixo disso é ruído). **Lançamentos do mês** (em vez de "Últimos"): 10 linhas com filtro Tudo / Entradas / Saídas e "Ver todos os N" |
| 5b Evolução | Mesmas barras; as linhas extras (Guardado nas contas, Dívidas, Investido, Em outras moedas) começam **escondidas** e entram ao tocar na legenda |
| 6 Dinheiro guardado | Cada banco mostra "entrou / saiu neste mês" |
| 7 Metas | Todas as metas em andamento (até 6) |

Saíram da Início: quadros de Entradas e Saídas (a página **Lançamentos** lista tudo, com filtros) e a tabela do ano (a página **Ano** tem a tabela completa).

### 4.4 Computador × celular

> Desde 17/11/2026 todas as telas do celular (até 860 px) têm versão própria: veja a seção 4.25. A tabela abaixo é o
> registro de como a Início do computador se adaptava à tela estreita antes disso; nenhuma tela do celular usa mais o
> botão "+" fixo (cada uma tem a fileira de ações abaixo do topo).

| Aspecto | Computador (≥ 861 px) | Celular |
| --- | --- | --- |
| Colunas | Zonas 4 e 6: cartões lado a lado, o último sozinho ocupa a linha inteira. Zona 5: duas colunas. Zona 5b: largura total | Uma coluna, na mesma ordem |
| Ações de lançar | Dois botões no cartão do resultado, à direita. Conta nova: também no cartão de boas-vindas | Botão "+" fixo (polegar). Conta nova: dois botões grandes no cartão de boas-vindas |
| Indicadores | Linha de cartões (até 3 por linha no detalhado) | 2 por linha; o último, se ímpar, ocupa a linha inteira |
| Rosca (equilibrado e detalhado) | Ao lado da lista | Acima da lista, menor |
| Últimos lançamentos | 6 linhas (detalhado: 10) | 5 linhas (detalhado: 8) |
| Evolução | 320 px de altura, legenda embaixo | 230 px, eixo em "mil" |

### 4.5 Slots para outros componentes

- `Ctx.kpisExtras?: ReactNode` → um ou mais `<Kpi>` (ex.: "Falta pagar no mês", "Fatura do cartão"), logo depois de Saiu, em **todos** os modos.
- `Ctx.blocos.contas?: ReactNode` → um único elemento raiz (`<section className="bloco">` ou `Cartao`), 1ª posição da zona "O que fazer".
- `Ctx.blocos.cartoes?: ReactNode` → um único elemento raiz, 2ª posição da zona "O que fazer".
- Quem preenche o slot pode ler `c.perfil.detalhe` para mostrar menos itens no simples (sugestão: 3), equilibrado (5) e detalhado (todos).
- Sem slots, nada aparece e o layout fecha sozinho.

### 4.6 Estados especiais

- **Conta nova** (sem nenhum dado): cabeçalho, cartão "Tudo pronto para começar" (com os botões), e só os blocos de módulos ligados com o primeiro passo ("Adicionar dívida", "Criar a primeira meta"). Sem indicadores zerados, sem rosca, sem gráfico.
- **Mês sem lançamentos** (conta antiga): resultado com "Nada lançado em outubro ainda", indicadores só se houver `kpisExtras`, cartão único com os botões no lugar de "Para onde foi" e "Últimos".
- **Resultado negativo**: número em coral (não vermelho puro), "Faltou", frase "Saiu R$ X a mais do que entrou" e atalho "Ver para onde foi".

### 4.7 Consultor (a aba de análise financeira)

**Nome nas telas:** desde 12/12/2026 a aba e todas as menções ao Kairo nas telas dizem **Kairo**, não "Consultor" ou "seu
consultor" (pedido do dono; pt, en e es). No código e nesta documentação os nomes antigos continuam (`Analise.tsx`,
`AvisoDoConsultor`, "consultor").

A aba **Consultor** (`pages/Analise.tsx`, estilos em `pages/analise.css`) é a análise completa do dinheiro da pessoa, como
alguém que cuida de tudo e entende de finanças. Vem no menu logo depois de Lançamentos (lançar e consultar andam juntos),
em todos os jeitos de ver e sem depender de módulo.

**O motor** (`lib/analise.ts`, `analisar()`) é puro como o conselheiro: sem React, sem banco, com a data entrando por `hoje`.
Lê os **12 meses fechados e o atual** (`mesesDaAnalise` em `lib/conselheiro.ts`; `useDados` carrega os meses de outros anos
que faltam), mais compras no cartão, faturas, contas do mês, dívidas, metas e saldos dos bancos. Faz quatro coisas:

| Etapa | O que calcula |
| --- | --- |
| Analisar | Nota de 0 a 100 pela média ponderada de 6 pilares (sobra 25, reserva 20, dívidas 20, controle 15, cartão 10, metas 10; o que não se aplica sai e os pesos se refazem). Fase na escada: sair do vermelho → colchão de 1 mês → quitar dívidas acima de 3% ao mês → reserva completa (6 meses, ou 12 com renda que varia) → fazer o dinheiro crescer |
| Comparar | Previsão de como o mês fecha (o que entrou e saiu, contas e parcelas pendentes, faturas, gastos que se repetem e o dia a dia, misturando o costume com o ritmo do mês), quanto dá para gastar por dia guardando a sobra-alvo, o mesmo ponto dos outros meses, tendência de 12 meses (reta de mínimos quadrados) e categorias que subiram ou caíram |
| Revisar | Regra 50/30/20 pelo nome das categorias, gastos que se repetem todo mês e assinaturas (custo no ano), gastos formiga, juros e tarifas pagos, renda que varia e a principal fonte, gastos sem categoria. Parcela de compra no cartão já assumida nunca entra como "dá para cortar" |
| Planejar | Para onde mandar a sobra conforme a fase, orçamento por categoria para o mês que vem, plano das dívidas (só parcelas × avalanche × bola de neve, simulado mês a mês pelo calendário de parcelas, com o desconto dos juros ao adiantar), reserva, se as metas cabem, patrimônio daqui a 12 meses e o **plano de ação** em ordem de prioridade |

Regras de precisão (para os números não mentirem):

- **Guardar não é gastar.** Passar dinheiro para a caixinha, a poupança, um investimento ou outra conta sua (e o resgate) não
  entra como renda nem como gasto, no Consultor e no conselheiro (`lib/mudaDeBolso.ts`). O reconhecimento é estrito:
  "Reserva do hotel" e "Aplicação de botox" continuam sendo gasto. O resumo diz quanto foi guardado por mês, porque a Início
  conta essas transferências como saída. No mês atual, o que já foi guardado conta para a sobra-alvo do "por dia".
- **Salário em duas partes** (adiantamento e salário, mesma descrição): a recorrência de entrada aceita até 2 vezes no mês;
  a previsão espera só a parte que ainda não caiu, e a agenda põe cada parte no seu dia.
- **Reserva**: caixinha, reserva e investido contam inteiros; a conta corrente só pelo que sobra depois do que ainda vence no
  mês (contas, parcelas, faturas e o dia a dia previsto, menos o que ainda entra).
- **Sem duplicata**: a parcela cadastrada como dívida e também como conta do mês sai uma vez só, na previsão e na agenda; as
  parcelas atrasadas de meses anteriores (com o juro do atraso) entram no que falta pagar.
- **Gasto de hoje uma vez só**: o "por dia" do mês conta a partir do começo de hoje, e o "quanto dá hoje" desconta o que já
  saiu hoje.
- **Até este dia nos outros meses**: lançamento sem data entra pela parte do mês que já tinha passado.
- **Próxima fatura** é a que ainda vai vencer, mesmo que seja a deste mês.

**Um consultor que aprende com a pessoa** (para ajudar, nunca para prendê-la no app). Três partes:

- **Objetivo** (`lib/memoria.ts`, `OBJETIVOS`): o quadro "O que você quer agora?" aparece até a pessoa escolher (sair
  das dívidas, fechar o mês sem aperto, juntar dinheiro, saber para onde vai o dinheiro, gastar sem culpa, fazer render).
  O objetivo sobe no plano os passos que o aproximam (`PESO_DO_OBJETIVO` em `lib/analise.ts`; o urgente, como atraso,
  continua na frente) e ganha uma frase no resumo dizendo onde a pessoa está em relação a ele. "Trocar" pergunta de novo.
- **Memória** (`atualizarMemoria`): cada passo que dá para medir (corte, sair do vermelho, categoria que subiu, reserva,
  adiantar dívida, cartão, atrasos, assinaturas, pode gastar…) é anotado com o número do dia. Quando o mês que decide
  fecha (o mesmo mês se sugerido até o dia 10; senão, o seguinte), o app confere. Deu certo: vira vitória no quadro "O que
  aprendi". Não deu: o passo seguinte pede a metade. Duas vezes seguidas sem dar: vira sugestão e sai do caminho, com
  uma frase dizendo que ele não vai insistir. Parcela já assumida nunca é cobrada. A memória fica em `perfis.consultor`
  (migração 24) e no aparelho; o Painel só atualiza com tudo carregado, para não medir dados pela metade.
- **Jeito** (`JeitoFinanceiro`, mostrado em `lib/jeito.ts`): além dos traços de antes, **guarda muito** (sobra de 30% ou
  mais, pouco estilo de vida, base em dia: ganha "pode gastar R$ X a mais sem culpa" em vez de corte), **usa crédito com
  controle** (parcelas baratas até 30% do que entra, sem atraso: sem sermão, com o limite seguro), **orçamento justo**
  (quase tudo vai para o essencial: a meta vira 5% e o conselho de investir some), **estável** (o resumo avisa que vai
  falar pouco) e **anota tudo** (os gráficos de detalhe sobem). Dinheiro parado na conta corrente além de 2 meses de
  gastos também ganha aviso.

O plano de ação segue a escada: atrasos primeiro, depois sair do vermelho, dívida de juros muito altos, usar parte de uma reserva
gorda para quitar dívida cara (sempre deixando 3 meses guardados), colchão, adiantar a dívida da vez, corte para a sobra-alvo,
parcelas e cartão, reserva, metas e, por último, os ajustes de dados (informar juros, dar categoria, atualizar saldos).

**Reanálise a cada mudança.** O Painel calcula a análise num `useMemo` sobre os dados: qualquer lançamento, compra, dívida, conta,
meta ou saldo novo refaz tudo. Depois de cada mudança, `retratoDe` + `compararRetratos` dizem o que mudou (nota, fase, previsão do
mês, dívidas, data sem dívidas, reserva, passos que entraram ou saíram do plano). A pessoa vê isso em dois lugares: o aviso
"Analisei a mudança" no canto (`components/AvisoReanalise.tsx`; some sozinho, "Não avisar mais" grava `aviso-reanalise` em
`perfil.dispensadas`, e o interruptor no pé da aba liga de novo) e o bloco "O que mudou" no topo da aba. Troca de ano, virada do
dia, cotação nova e dados chegando do banco não contam como mudança: só renovam a base de comparação. Sem mudança nesta visita,
"O que mudou" compara com o retrato da última visita (guardado no navegador, só números).

**O Kairo redesenhando a tela** (`components/ObraDoKairo.tsx` e `obra-do-kairo.css`; quando roda: `useRedesenho` em
`pages/Analise.tsx`; computador e celular; refeito em 30/11/2026, cinco jeitos em 01/12/2026). O Kairo sai do lugar dele
no topo (no celular, da faixa), com dois bracinhos, acena ("Deixa comigo!"), lê o que mudou (ou busca de novo, no
Atualizar), refaz as contas batucando e tem uma ideia (a lâmpada acende). Os blocos à vista viram uma planta tracejada e ele
refaz um por um, de cima para baixo, de um dos **cinco jeitos**, em rodízio (código, lápis, tijolos, rolo e mágica; a
posição fica em `opuscash:obra:vez` no navegador; `opuscash:obra:estilo` fixa um jeito, para testes). Era sorteio, mas
recarregando a aba duas ou três vezes o dono via sempre os mesmos dois:
- **código**: de óculos, com um notebook (as duas mãos no teclado, a luz da tela no rosto), o "código" do bloco aparece
  letra por letra num editor no lugar dele, com barra de janela (`Nome.tsx`), números de linha e status (`codigoDe`: o nome
  do bloco vira o componente; título, um número, gráfico e botão viram propriedades); símbolos pulam do teclado para o
  editor; uma vez por obra ele acha um bug ("Ops, um bug!", sublinhado vermelho), corrige ("Corrigido!", ✓) e "compila"
  num brilho verde no bloco de verdade;
- **lápis**: contorna a borda do bloco e depois o desenha de cima para baixo, na diagonal, soltando raspas de grafite;
- **tijolos**: de capacete, martela de baixo para cima; a cada martelada ("TOC!", "TUM!") cai uma fileira de tijolos que
  vira o bloco, com poeira (planta de tijolinhos);
- **rolo**: de chapéu de jornal, molha o rolo num balde, pinta da esquerda para a direita (a beirada molhada anda junto, a
  tinta pinga) e fica com um respingo na bochecha;
- **mágica**: de chapéu de mago (que balança), "Abracadabra!", "PLIM!": a varinha abre o bloco num círculo, com anel,
  fumaça e uma chuva de estrelas.
Em todos: acena ao sair ("Deixa comigo!"), lê o "o que mudou" passando por cima dele com uma lupa (e busca com a lupa no
Atualizar), batuca as contas e acende a lâmpada da ideia, inclina na direção do voo e solta uma nuvenzinha ao decolar, dá
pirueta nos voos longos, dá um tapinha em cada bloco pronto e reage (pulinho, piscadela, susto; suor e "Esse deu
trabalho!" no bloco grande; "Ficou bom!", "Mais um!"…), fica corado quando está feliz e os olhos seguem o mouse. No fim
comemora com confete, faz uma reverência e volta para o lugar. **Interações**: clicar no Kairo faz cócegas (ele reage e
volta ao trabalho); "Pular" (no canto da tela; no celular, acima das abas) ou Esc termina na hora, esperando a busca do
Atualizar, se ela estiver no meio. Só entra na obra o que está na tela (os blocos de baixo ficam prontos), a camada é
recortada na página e o Kairo e a fala nunca passam da borda: a montagem antiga (uma luz que descia a página inteira e
cartões montando fora da vista, no celular toda embaixo do topo colorido) acontecia quase toda fora da tela. A obra espera
a abertura do app sair, e mexe nos blocos só pela Web Animations API (opacidade, `transform` e `clip-path`), sem trocar
classe nem a animação de CSS deles; cancelada (a pessoa saiu da aba ou pulou), a tela volta ao que era.

Quando ela roda:
- ao abrir a aba depois de uma mudança feita em outra tela (uma vez por mudança) ou, na primeira visita da sessão, com algo
  diferente da visita anterior. "O que mudou" vem para o topo ("Refazendo sua tela…" → "Refiz sua tela", e a nota de antes →
  depois aparece no fim). No celular, a tela rola até a obra. Quem chegou pelo atalho "Planejar o mês" vai direto para a mesa;
- quando a análise muda com a aba aberta: ele redesenha só o que está na tela, sem mudar nada de lugar. Com a mesa do
  planejamento aberta ou a aba escondida, não anima: o botão Atualizar ganha um ponto de novidade;
- no botão **Atualizar** (no topo; no celular, o botão redondo da faixa do Kairo): lê tudo do banco de novo (`atualizarDados`
  do contexto: lançamentos, cartões e contas do mês; o que foi lançado em outro aparelho entra), passa a usar o que a tela viva
  aprendeu nesta visita (`refazer` em `useTelaVivaDe`, como se fosse uma visita nova) e redesenha. No fim diz "Pronto! Achei
  novidades." ou "Tudo em dia!".
Voltar à aba sem mudança nova abre a tela pronta. Com "Animações reduzidas" nada se mexe (o Atualizar só busca). Teste:
`scripts/app-de-demonstracao/testar-obra-do-kairo.cjs`.

**Agenda do dinheiro.** O motor também monta, dia a dia, de hoje até o fim do mês que vem, o que tem data certa: contas do mês,
parcelas das dívidas (pelo calendário de cada uma), faturas de cada cartão, lançamentos marcados para depois e o que se repete
todo mês. Com o saldo da conta corrente informado, desconta também o gasto do dia a dia entre um dia e outro. Dessa agenda saem
os **detalhes que pouca gente percebe**:
- **Dinheiro que já chega com dono**: a entrada cai no mesmo dia em que vencem parcelas ou contas. Pode ser de propósito ou
  coincidência, e o texto diz isso: é boa ideia, mas um dia de atraso no dinheiro atrasa tudo junto.
- **Quanto do dinheiro já tem destino** até a próxima entrada.
- **Aperto**: conta que vence antes de o dinheiro entrar, com quanto precisa ter na conta até lá. Também vira passo do plano,
  logo depois dos atrasos.
- **Mês que vem mais pesado ou mais leve** que este.
- **Vencimentos amontoados** na mesma semana.
- **Última parcela chegando**: dinheiro que volta a ser seu, e a sugestão de decidir antes para onde ele vai.

**Planejador de pagamentos** (`lib/planejador.ts`, `planejar()`, puro como o motor). Pega cada conta, parcela e fatura da
agenda, com o **vencimento de verdade** (a atrasada aparece hoje na agenda, mas o atraso conta do dia em que venceu) e os juros,
e anda dia a dia, do saldo de hoje até o fim do mês que vem, decidindo **de qual dinheiro sai cada uma e em que dia pagar**:
- No dia em que o dinheiro entra, paga o que já venceu, primeiro o que cobra mais caro pelo atraso. Guarda para o que vence
  antes do próximo dinheiro e cobra mais caro (não paga a luz hoje se isso fizer o empréstimo de 8% atrasar amanhã).
- O custo do atraso é a multa uma vez mais os juros proporcionais aos dias. Juros informados na dívida (`juros_mes`) valem; sem
  eles, estima: 2% de multa (o máximo do CDC) mais 1% ao mês em contas e boletos, ou 14% ao mês em fatura de cartão (rotativo).
  A estimativa é dita no texto.
- Saem quatro dicas, que viram passos do plano de ação (no lugar do aviso genérico de aperto): **qual pagar primeiro** quando o
  dinheiro não dá para as duas, e quanto a outra vai valer quando chegar a vez dela; **em que dia pagar** a que vence antes de o
  dinheiro chegar, e quanto vai custar; **falta dinheiro** até o fim do mês que vem; e **quitar ou adiantar** a dívida aberta mais
  cara com a sobra que fica livre de uma entrada (a sobra só é livre se o caixa não precisar dela depois).
- Uma entrada nova refaz o plano. O retrato (`retratoDe`) guarda o dia planejado de cada pagamento, e "O que mudou" mostra
  "Agora dá para pagar Empréstimo em 20/nov (antes, 25/nov)".
- **Hoje você pode gastar** (`plano.hoje`): o menor entre o que o mês aguenta (`mes.porDia`, guardando a sobra-alvo) e o que o
  saldo aguenta por dia sem atrasar nenhuma conta até o próximo dinheiro. É o primeiro cartão da aba, com quanto já saiu hoje
  (gasto do dia a dia lançado hoje) e quanto ainda dá. O "Por quê?" diz qual dos dois mandou no número e lembra que ele vale se o
  que entra e sai estiver lançado.

**O jeito de cada pessoa** (`lib/jeito.ts`, `tracosDe()`). Lê os números e dá traços: começando agora, gasta bastante,
controlado, com dívidas pesando, renda que varia, usa muito o cartão (e guarda muito, usa crédito com controle, orçamento
justo, estável, anota tudo). `perfilDe()` escolhe o que mais diz sobre a pessoa (começando agora > dívidas pesando > gasta
bastante > orçamento justo > guarda muito > crédito com controle > controlado > estável…) para o topo da aba, e
`reguasDe()` põe a pessoa em quatro réguas (gasta tudo ↔ guarda muito, sem dívidas ↔ dívidas pesadas, anota pouco ↔ anota
tudo, renda varia ↔ renda estável; só as que os números permitem medir). Cada traço soma pontos à prioridade dos gráficos que mais servem a ele (`bonusDoJeito`): quem gasta bastante vê
primeiro onde gasta e o teto de cada gasto; quem está endividado, o fluxo e as dívidas; quem é controlado, reserva, metas e
patrimônio. O objetivo escolhido soma mais (`BONUS_DO_OBJETIVO` em `lib/visuais.ts`): quem quer saber para onde vai o
dinheiro vê categorias primeiro; quem quer sair das dívidas, a linha das dívidas. Os traços mudam sozinhos com os lançamentos.

**De onde sai o dinheiro** (visual `fluxo`): cada dinheiro que entra (e o saldo de hoje) vira uma barra dividida no que ele
paga, com o atraso em laranja e o custo; o que não tem dinheiro fica em vermelho no fim. Sobe para o topo quando há atraso.

**A tela viva: cada pessoa tem a sua.** A parte de gráficos da aba não é mais uma lista fixa. Três arquivos puros a montam,
e `pages/AnaliseTela.tsx` só mostra e anota:

- **Descobertas** (`lib/achados.ts`, `achados()`): o que a análise tem a dizer para esta pessoa, hoje. Cada uma é uma
  mensagem (título de até 5 palavras e uma frase com o número) com o **dado** que a sustenta, descrito pelo formato e não
  pelo desenho: `partes` (um todo dividido), `serie` (um valor no tempo), `ranking`, `comparacao` (dois valores), `pares`
  (vários antes × agora), `progresso` (até um alvo), `numero` (um número que fala sozinho) e `pronto` (o que só tem um
  desenho: calendário, de onde sai o dinheiro, radar, linha do tempo, tabela, anéis). Os gráficos antigos de
  `lib/visuais.ts` viram descobertas com o mesmo id; as novas saem só quando os números sustentam: ritmo do mês contra o
  costume, o que já passou do normal, meses seguidos no azul ou no vermelho, gastos subindo ou caindo, a categoria que mais
  subiu mês a mês, pequenos gastos que somam, juros pagos em 12 meses, quanto se guarda por mês, de onde vem a renda,
  quanto do limite do cartão está tomado, a meta que está mais perto e o melhor mês. `forca` diz quanto vale a pena
  mostrar (a prioridade do motor, com os bônus do jeito e do objetivo).
- **Compositor** (`lib/composicao.ts`): decide a ordem, o desenho e o tamanho. Segue três regras:
  1. **Só componentes prontos.** Ele não inventa desenho: escolhe do catálogo de `pages/AnaliseGraficos.tsx` (o tipo
     `Visual`), e só depois de `valido()` conferir que o dado serve para o componente (números de verdade, o mínimo de
     itens de cada um). Descoberta sem nenhum desenho válido não entra na tela. Cada desenho fica dentro de um
     `DesenhoSeguro`: se um falhar, só aquele cartão mostra um aviso, o erro é registrado e o resto continua.
  2. **Nada muda sem motivo.** Não há acaso nem rodízio. A tela parte da ordem da última visita (`gosto.ordem`) e um
     cartão só passa à frente do vizinho quando ganha dele por `MARGEM` (8 pontos). O desenho da última visita
     (`gosto.desenhos`) continua; só troca se deixar de servir ao dado, se o gosto por outro ficar bem maior ou se a pessoa
     pedir. Mesma lista de cartões, mesma diagramação.
  3. **O importante não some.** `importante()` (lib/achados.ts): descoberta em vermelho, ou conta que vai atrasar. O gosto
     nunca a rebaixa, ela não tem botão de esconder e volta à tela mesmo que tenha sido escondida antes de ficar
     importante. Ganha o selo "Importante".
  - *Ordem* (`compor`): pontos = força + gosto pelo assunto × 20 + 10 se o número mudou de verdade. O que faz um cartão
    subir: ficou importante, mudou, ou a pessoa passou a olhar muito aquele assunto. Favoritos na frente. A primeira vira
    a **manchete** (das 3 primeiras, a que cabe num olhar: calendário, tabela e "de onde sai o dinheiro" ficam logo abaixo).
  - *Novidade*: "Mudou" só quando o título ou o tom mudam, ou o número principal da descoberta (`medidaDe`) anda 10% ou
    mais desde a última vez que a pessoa viu (`mesmaVersao`, `MUDANCA_RELEVANTE`); mudanças pequenas se somam até lá.
    "Novo" é o cartão que não estava na tela da última visita.
  - *Desenho* (`candidatos`): cada formato tem mais de um desenho, cada um com a sua **aptidão** para aquele dado. Partes:
    rosca, 100 quadradinhos (2 a 4 partes, nenhuma menor que 2%) ou uma barra só (melhor quando uma parte passa de 70%).
    Série: curva ou colunas (projeção tracejada e séries de mais de 14 pontos só em curva). Ranking: barras ou pódio (3 ou
    mais itens). Comparação: duelo. Pares: antes × agora (ou duelo, com um par só). Progresso: pote ou trilha (limite de
    cartão só em trilha: um limite não "enche"). Número: número grande, com a história em colunas pequenas. Na primeira
    vez, a nota é aptidão × 30 + gosto × 10 − 7 por repetição na tela; depois, o desenho da última visita ganha 9 pontos.
  - *Tamanho* (`diagramar`): no computador a tela tem 6 colunas e cada faixa soma 6: três compactos (2+2+2), dois iguais
    (3+3), largo com compacto (4+2 ou 2+4) ou um sozinho (6; se for compacto, deita: texto de um lado, desenho do outro).
    Largos: calendário, fluxo, tabela, linha do tempo, antes × agora, curva, radar, colunas com mais de 6 e barras com mais
    de 4. Os cartões da mesma faixa ficam da mesma altura. Abaixo de 1100 px, uma coluna só, na mesma ordem.
    Favoritos ganham tamanho: o primeiro é a manchete; dos outros, com número ímpar o primeiro abre a área sozinho (largo
    com 6; compacto com 4, puxando para o lado o primeiro compacto comum, com 2) e o resto vai em pares de meia tela (3+3),
    com borda e selo "Favorito". Os cartões comuns se arrumam depois, pelas regras acima.
- **Gosto** (`lib/gosto.ts`): o que a tela aprende. Por desenho e por assunto, um placar [viu, interessou, rejeitou]. Sinais:
  viu (o desenho ficou 1,2 s na tela), tocou (+0,5), abriu a tela de destino (+1 no desenho, +1,5 no assunto), favoritou
  (+1,5 e +2), escondeu (rejeita 1,5 no assunto e 0,5 no desenho) e trocou o desenho (rejeita o que saiu, +1 no escolhido).
  `afinidade` é a média do que deu certo (ver sem tocar conta como um "não" bem fraco) mais um empurrão pequeno para o
  que foi pouco visto. Quem abre sempre o fluxo de caixa e ignora as categorias vê o primeiro subir e as outras descerem,
  aos poucos. Passando de 60 exibições, o placar cai pela metade: o gosto pode mudar. Guarda também a ordem e o desenho
  dos cartões da última visita e, por descoberta, o que ela dizia e o número principal quando a pessoa viu. Fica em
  `perfis.consultor.gosto` (a mesma coluna da memória, migração 24: quem grava um leva o outro) e no aparelho
  (`opuscash-gosto-<id>`); entre as duas cópias vale a que tem mais sinais.

A tela não muda debaixo do dedo: o gosto usado na montagem é o da abertura da aba, e os sinais (e a ordem da visita) são
gravados ao sair dela ou ao fechar o app. Favoritar, esconder e "Outro jeito" valem na hora. Quando o gosto por um assunto
já é claro (3 ou mais interesses), o cabeçalho da seção diz "Aprendi que você olha mais: Gastos".

Cada cartão tem, no pé, **Outro jeito** (passa para o próximo desenho possível; some quando só há um), estrela e olho (o
olho não aparece no que é importante); a seta do topo leva à tela de que ele fala.
Favoritos e escondidos do feed antigo (`opuscash:feed:<id>`) entram no gosto na primeira visita.

**As cores da aba** (definidas em `.analise`, `pages/analise.css`) têm um significado só cada, igual em todos os gráficos:
**verde** = dinheiro livre ou está bem; **azul** = dinheiro que já tem destino (conta no prazo); **laranja** = atenção, sai com
atraso e custa mais; **vermelho** = falta, problema; **cinza** = referência neutra. Não há amarelo (ele se confundia com o laranja e
com a cor de dívida do resto do app). Quem usa mais de uma cor mostra a legenda embaixo, e nenhum número depende só da cor:
"De onde sai o dinheiro" diz em palavras quanto de cada entrada já tem destino, quanto sobra livre e quanto vai para contas
atrasadas, com as atrasadas no topo da lista.

**Gráficos no lugar de texto.** A aba é feita de gráficos, com pouco texto e linguagem simples: cada cartão tem título de
até 5 palavras e uma frase só. Explicação longa fica atrás de "Por quê?".

**Os desenhos.** Os 15 de antes (velocímetro, escada, radar, cascata, calendário, curva, rosca, barras, halteres, colunas,
linha do tempo, pote, anéis, tabela e fluxo) e os 6 que o compositor usa quando o dado pede: **quadradinhos** (100
quadradinhos, um por 1%), **faixa** (uma barra só, dividida), **duelo** (duas colunas e a diferença no meio), **número
grande** (conta até o valor), **pódio** (os 3 maiores) e **trilha** (de 0 ao alvo, com os marcos).

O desenho fica em `pages/AnaliseGraficos.tsx`: SVG e HTML próprios, sem biblioteca de gráficos. O apoio (cor do tom, o
gatilho da animação) está em `pages/analiseApoio.ts`.

**Animação.** Barras crescem, linhas se desenham, a bolinha do velocímetro corre até a nota, o pote enche, o radar abre e os
números contam. Cada animação só começa quando o cartão aparece na tela (`useEmVista`). Com Configurações → Animações:
Reduzidas, tudo aparece pronto.

**A tela é a mesma nos três jeitos, mudando só o quanto mostra** (`pages/AnaliseTopo.tsx`, estilos em
`pages/analiseTopo.css`). De cima para baixo, quase sem texto:

1. **Seu perfil**: o emblema animado (anel girando, miolo flutuando) na cor do perfil, o nome dele grande ("Com dívidas
   pesando", "Guarda muito"…), o número que o resume e as réguas, com a bolinha deslizando até o lugar. Tocar no emblema
   ou num traço mostra o porquê.
2. **Agora**: três blocos do mesmo tamanho, lado a lado: **Hoje você pode gastar** (velocímetro do dia), **Sua nota**
   (medidor e os 5 degraus) e **Como o mês fecha** (duas barras, entra × sai, e o número). Sem o plano (falta saldo ou
   agenda), o primeiro bloco some. No celular ficam dois por linha; com número ímpar, o primeiro ocupa a linha deitado
   (desenho à esquerda, número à direita).
3. **Próximo passo**: uma faixa com um passo por vez (ícone pulsando na cor da urgência, ganho em verde, setas e botão).
   No detalhado, no lugar dela, o plano de ação inteiro em lista.
4. **Objetivo**: seis ícones para escolher; escolhido, uma faixa com o caminho até ele e contadores (deu certo, ajustado,
   acompanhando) que abrem a lista.
5. **Montado para você**: a tela viva (acima).

Antes de tudo isso, logo abaixo do título da aba, vem a **manchete**: a descoberta mais importante de hoje, grande, com o
selo "Destaque de hoje" e o botão "Ver de perto".

| Jeito | O que muda |
| --- | --- |
| Simples | 2 réguas, sem os outros traços; manchete e 2 cartões, com "Ver mais"; com o "Ver mais do Kairo" aberto, no fim, o convite para mudar o jeito de ver |
| Equilibrado | 4 réguas e os outros traços em fichas; manchete e 4 cartões, com **abas por assunto** (Tudo, O mês, Gastos, Dívidas, Guardado, Como estou) |
| Detalhado | O de cima mais o **plano de ação** em lista numerada no lugar da faixa (até 4 passos de cara, os de "Agora" sempre inteiros, e "Ver mais N passos") e 6 cartões |

**Menos e melhor (desde 11/12/2026).** O Consultor chegava a 9.700 px no computador e 17.400 px no celular (15 blocos e uma
vitrine de 14 descobertas). Agora a tela abre só com o que importa para o momento e o resto fica a um toque:
- `frenteDoRoteiro` (`lib/jornada.ts`, puro) divide o roteiro: de cara, a abertura e os primeiros 3 (simples), 4
  (equilibrado) ou 6 (detalhado) blocos do roteiro do capítulo. Não contam no limite a pergunta do mês e o passo quando há
  algo urgente, que sobe para logo depois da abertura (o que não pode esperar nunca fica escondido). Perfil, objetivo e "Como
  eu falo com você" são ajuste e nunca vêm de cara.
- O resto fica em **"Ver mais do Kairo"** (`MaisDoKairo` em `pages/Analise.tsx`), na mesma ordem: o botão diz o que tem dentro
  (os 3 primeiros nomes "e mais N") e vira "Mostrar menos". Aberto ou fechado vale para a visita (`useMaisDoKairo`,
  `pages/analiseApoio.ts`). No celular, os atalhos "Plano" e "Objetivo" do topo abrem o "Ver mais" antes de rolar.
- Dentro dos blocos: as conquistas abrem com as 3 maiores ("Ver mais N conquistas"); o "Montado para você" do Consultor, com
  2, 4 ou 6 descobertas (`DESCOBERTAS_NA_FRENTE`; o Invest segue com o seu); o resumo da faixa do Kairo no celular, em 2
  linhas (tocar mostra inteiro).
- Medido no app de demonstração: Marina de 9.708 para 3.075 px no computador e de 17.426 para 4.730 px no celular; Diego de
  5.650 para 2.592 px e de 9.011 para 3.735 px.

"O que mudou" aparece como uma faixa logo abaixo do perfil (até 2 mudanças; 4 no detalhado), com setas em bolinhas coloridas.

"De onde sai o dinheiro" ficou visual: cada entrada mostra a barra e três etiquetas (quanto tem destino, quanto fica livre,
quanto vai com atraso); a lista do que ela paga abre ao tocar.

**No computador**, os cartões entram em faixas de 6 colunas (veja "Tamanho", acima). O plano de ação inteiro fica em 2
colunas a partir de 1400 px. Em "De onde sai o dinheiro", a mesma conta sem dinheiro vira uma etiqueta só ("Atlética
Yawara ×11"), as que mais pesam primeiro, e passando de 6 o resto fica num "+N". O dia do calendário fica achatado. Em
cartão estreito (um terço da tela ou celular pequeno), rosca e quadradinhos põem a legenda embaixo do desenho.

No celular, tudo fica numa coluna só, na mesma ordem. Na cascata, o espaço acima das barras é dos rótulos, para o valor da
primeira não encostar no número grande do cartão.

Sem dados suficientes (menos de 2 dos 3 últimos meses que entram no fluxo), não há nota: a frase explica o que lançar e a aba
mostra o que já dá. Conta nova vê o convite para o primeiro lançamento.

### 4.7.0 O consultor que aprende e fala na hora (desde 24/11/2026)

O objetivo do Consultor, em uma frase: **contar à pessoa o que ela não está vendo no próprio dinheiro**. Cada coisa na
tela passa por esse filtro: se não revela nada nem muda o que ela faz nesta semana, vai para trás de "ver mais".

- **Juros de verdade** (`lib/jurosAprendido.ts`, migração 44). Cada "Conferi com o banco" grava a pista: os juros que o
  app tinha estimado sem a multa (`juros_estimado`), sobre quanto (`base_juros`) e há quantos dias (`dias_juros`). Como o
  valor do banco vira o valor da dívida, o que o banco cobrou no intervalo é `depois − antes + juros_estimado`.
  `aprenderJuros()` testa dois jeitos de crescer (percentual por dia sobre o atrasado, ou valor fixo por dia) e fica com o
  mais constante; os intervalos mais longos pesam mais e, com 3 ou mais, a conferência 3 vezes acima da mediana sai (uma
  compra não lançada não ensina juros). Diz quanto cresce por dia, o equivalente ao mês, quanto pode ser IOF (0,0082% ao
  dia), o erro médio das últimas estimativas e a confiança (alta com 3 conferências constantes). Quando a regra informada
  passa de 15% de diferença, sugere a regra calculada, que só entra na dívida com "Usar a taxa que calculei" + "Trocar a
  regra". A conferência pergunta **qual número** o banco mostra: o total (ensina) ou o valor para quitar hoje (não muda a
  dívida, só anota o desconto). Enquanto digita, a pessoa já vê quanto a dívida cresceu por dia contra a regra dela. O
  botão de conferir aparece em toda dívida sua aberta, com ou sem regra de juros. Na ficha: **O que aprendi com o banco**.
  Sem a migração 44, as conferências gravam como antes e só as dívidas sem regra ensinam.
- **Sinais de comportamento** (`lib/sinais.ts`, chamado no fim de `analisar()` e mostrado por `lib/achados.ts`): ritmo da
  dívida (nova × paga nos últimos 3 meses), dívida sobre dívida (nova nos últimos 30 dias com atraso ou dívida cara),
  futuro já gasto (quanto dos próximos 6 meses já sai para parcelas), gasto miúdo contra a dívida (o que se repete 3 vezes
  ou mais no mês, na conta e no cartão, lado a lado com o atrasado), promessas remarcadas ou não cumpridas (e quem cumpre em
  "me devem"), compras puladas para a próxima fatura, faturas seguidas pagas em parte, juros de verdade, desconto para
  quitar e "meus números podem estar velhos" (7 dias ou mais sem lançar, para quem costuma lançar). Cada sinal tem o fato,
  a tradução do dinheiro em dias do que a pessoa ganha (`emDiasDeRenda`) e um **chamado**; os que pedem atitude entram no
  plano de ação. Os de alerta ganham força para passar na frente dos gráficos de sempre.
- **Firmeza** (`memoria.firmeza`, sem migração): "Como eu falo com você" com Gentil, Direto (padrão) e Sem filtro. Muda só
  o chamado; o fato é o mesmo. O "sem filtro" chama pelo primeiro nome.
- **Na hora da decisão** (`lib/naHora.ts`, `components/AvisoDoConsultor.tsx`): compra parcelada no cartão (a enésima
  parcela correndo e o mês mais pesado com ela), dívida nova (o que já deve), pular compra (a próxima fatura já nasce mais
  pesada), pagar só parte da fatura (o rotativo, estimado em 12% ao mês) e anotar mais uma promessa (como foram as
  anteriores).
- **O plano manda** (`lerPlano` em `lib/planejamento.ts`): com plano salvo, o Consultor segue as decisões da pessoa. As
  dicas automáticas do planejador saem do plano de ação, entra "Seu plano: quando o Salário cair, pague X e Y" e o resumo
  diz quanto do mês está planejado. O cartão do Planejar o mês é o primeiro do Consultor (computador e celular), com o
  próximo passo decidido, e a Início tem o atalho no carrossel de dicas, que abre o Consultor já com a mesa.

Testes: `node scripts/painel/testar.mjs` (casos "juros aprendidos", "sinais", "consultor na hora", "o consultor lê o
plano") e `scripts/app-de-demonstracao/testar-consultor-que-aprende.cjs`.

### 4.7.3 Quais meses entram nas médias (Cairo, desde 27/11/2026)

O Consultor (`lib/analise.ts`) e o conselheiro (`lib/conselheiro.ts`) decidem os meses da média pela qualidade de cada mês
(`src/cairo/qualidade/meses.ts`), comparada com os 12 meses fechados da pessoa:
- mês bem registrado sem nenhuma entrada, de quem costuma lançar o que recebe (entrada em 2 outros meses) e sem conta fixa de
  entrada esperando baixa: **mês sem renda**, e entra (renda zero na média). Antes ele sumia e a renda média ficava inflada;
- mês com bem menos saídas que o costume dela (menos de 35% do mês típico, quando o típico tem 4 ou mais): se faz parte de
  meses baixos seguidos até agora (ou de 3 seguidos), é **jeito novo de gastar** e entra; se as contas fixas do mês têm todas
  baixa, também entra; se é um mês baixo isolado, é **mal lançado** e fica fora. Nos 3 últimos meses o Consultor pergunta
  ("Outubro está todo lançado?", `components/PerguntaDoMes.tsx`) e a resposta vale (marca `mes-completo:AAAA-MM` em
  `perfil.dispensadas`);
- mês sem entrada com salário fixo sem baixa, ou de quem nunca lança renda: **não dá para saber**, fica fora;
- mês sem nada lançado: fora.
O que cada lançamento é segue `src/cairo/fatos/movimentos.ts`: emprestar a alguém, receber de volta, dinheiro emprestado
recebido e transferência entre bolsos seus não são renda nem gasto (antes a devolução de "me devem" contava como renda).
O motor novo inteiro está em [`docs/cairo/contrato.md`](cairo/contrato.md).

### 4.7.2 O Kairo: o consultor em pessoa (desde 27/11/2026)

O Consultor ganhou nome e rosto: **Kairo**, "seu consultor financeiro". A referência é o assistente de um vídeo que o dono
mandou: uma bolinha com dois olhinhos que voa pela tela, faz caretas e fica numa pílula no canto. As cores são as da marca
(índigo, azul e verde-água, da arte do dono). O motor continua o mesmo: o Kairo não calcula nada, só dá voz e cara ao que
`lib/analise.ts`, `lib/conselheiro.ts` e `lib/sinais.ts` já decidem.

- **O desenho** (`components/Kairo.tsx`, `components/kairo.css`): SVG (nítido de 20 px a 80 px), vidro fosco, mais claro
  embaixo e com halo. Cada olho tem um jeito (aberto, feliz `^`, fechado, ponto) e as caretas combinam os dois: calmo `ıı`,
  feliz `^^`, piscadela `^ı`, fechado `––`, surpreso `••`, preocupado (olhos baixos e inclinados), pensando (pontos, olhando
  em volta) e comemorando (`^^` com pulinhos). Troca por transição, então a cara muda aos poucos. `vivo` liga o "diretor"
  (`useVida`): pisca, olha para os lados e faz uma careta que combina com o humor de tempos em tempos. `segue`: os olhos
  acompanham o ponteiro. Com Animações reduzidas ele fica parado, com a cara do humor.
  Desde 03/12/2026 ele também tem caretas de desenho animado, que só aparecem no Kairo arrancável (abaixo): sobrancelhas,
  boca (sorriso, riso, O, grito, franzida, ondulada, dentes cerrados, bico), bochechas coradas, gota de suor, veia de raiva,
  vermelho de raiva e olhos novos (X, espiral, `> <`, bola com pupila, meio fechado). São irritado, furioso, emburrado,
  esforço, tonto, zonzo, atordoado, assustado, gritando, curioso, desconfiado, cócegas, envergonhado, dormindo, aliviado,
  sacudindo, oi, carinho, apaixonado (olhos de coração), dor, chorando (lágrimas), enjoado (verde), cansado, boop e bocejo.
  As caretas antigas não mudaram.
- **O Kairo arrancável** (`components/KairoArrancavel.tsx`, `kairo-arrancavel.css`, `bracosDoKairo.ts`; desde 03/12/2026),
  no topo do Consultor (computador) e na faixa do Consultor do celular. **O corpo**: uma esfera de gelatina que gira em 3D
  (giro e inclinação com mola; o rosto anda pela esfera, achata no giro e some de costas: `--yx`, `--yy`, `--ys`, `--ps`, `--ro`
  no `.k-rosto` do `Kairo.tsx`) com bracinhos de luvinha (forma única, sem contorno nem bolinha) presos a pontos da superfície
  (`ombro3D`): com o ombro na frente da esfera o braço passa por cima do corpo; atrás, sai de trás da silhueta; a base some
  no ombro (máscara), então o braço nasce do corpo. Ele vira o corpo para usar os braços: acena girando, anda de perfil,
  escala de costas, cruza os braços virado para o outro lado. **O estado** (vale em qualquer lugar e passa com o tempo):
  tontura, raiva, afeto e cansaço. Tonto continua tonto em casa até se recuperar (cambaleia e sacode a cabeça em 3D); bravo
  resiste mais ao puxão, foge mais rápido e fica de cara amarrada; com afeto cora e leva cutucadas na brincadeira; cansado
  escala devagar, cochila antes e, preso por muito tempo, desiste ("Tá bom, você venceu..."). **A física**: molas em tudo
  (o corpo balança em volta do lugar quando cutucado, a gelatina amassa e treme), pêndulo preso no ponteiro, giro com inércia
  quando arremessado (girar muito deixa tonto), quique e atrito nas paredes, rolar no chão até parar e ficar em pé como
  joão-bobo, esborrachar no fim da página. **Em casa**: cumprimenta ao entrar; vira o corpo para o ponteiro (curioso; se o
  ponteiro fica, cora); cutucada conforme o lugar (barriga: cócegas; olho: "Ai, meu olho!" com a mão no rosto; cabeça: amassa,
  "Plim!"; lado: gira e vira para ver quem foi, e três seguidas dão uma volta inteira; no galo: "Ai! Bem no galo!"); muitas
  cutucadas irritam, depois ele bufa e dá um tapa no ponteiro e, com mais, vira de costas de braços cruzados ("Não falo mais
  com você."), espiando por cima do ombro; carinho (mouse de um lado para o outro por cima dele, ou o dedo parado) com
  corações, encostando no ponteiro e ronronando, que desvira o emburrado e, longo, faz ele dormir; bravo demais, ele recusa
  o carinho com um tapa; ponteiro vindo rápido: se encolhe ("Opa!"); ponteiro rodando em volta: fica tonto ("Para de
  rodar!"); rolar a página rápido: se segura nas bordas ("Calma!"); **o pato**: cutucado demais (40% das vezes no lugar do
  tapa; 50% se já estiver de costas; no máximo uma vez a cada 90 s; só com mouse e sem animações reduzidas), ele saca um
  apito ("Ah, é? Então toma.", "PRIIIII!") e chama o pato, um personagem nosso (verde-menta de vidro, como o Kairo; não é
  cópia de nenhum outro), que entra pelo lado mais perto do cursor, rebolando e deixando pegadas de pé de pato que somem,
  persegue o cursor (acelera se a pessoa foge), pega a seta com o bico (o ponteiro de verdade some e uma camada
  transparente, `.ka-bloqueio`, segura os cliques; o teclado continua) e sai da tela enquanto o Kairo zomba ("Bem feito!",
  "Quem mandou me encher o saco?", "Agora eu cuido de você."); depois de 5 s (`PATO_SEGURA`; Esc encurta) o pato volta e
  solta a seta exatamente onde o mouse está, e o ponteiro de verdade reaparece ali ("Toma de volta. E se comporta!"); clique duplo: pulo com uma volta ("Iupi!"); parado:
  cochila (Zzz) e acorda num susto; de tempos em tempos olha em volta, se espreguiça, coça a cabeça, lê o título ou acena.
  **Arrancado** (ponteiro ou dedo): estica agarrado no lugar e sai com "Plop!". **Segurado** de cinco jeitos, pelo lugar
  onde a pessoa pegou (`pegaPorLugar`; a rodinha do mouse troca): pelas duas mãos (meio), por uma mão com a outra dando soco
  no ar (lado), pelo cangote com os braços moles (cabeça), abraçado na seta como um coala (embaixo) e pelo braço esticado como
  gelatina (borda); pego caindo, abraça a seta, agradecido. As mãos agarram pontos exatos da seta (`SETA`: ponta, bordas,
  cabo), desenhada embaixo delas (o ponteiro de verdade some). **Luta** para se soltar quando a pessoa deixa o ponteiro
  parado, cada vez de um jeito, em rodízio: empurrar a seta ("Me solta!"), sentar em cima dela e quicar ("Toma!"),
  balançar pendurado cada vez mais alto ("Um... dois..."), cabo de guerra com os braços esticados ("Hnnngh!") e morder a
  ponta ("Nhac!"); a argola em volta da seta mostra a força; puxar e mexer o ponteiro faz ele desistir daquela luta. Se
  conseguir, cada luta termina do seu jeito (pula da seta amassada, solta no alto do balanço, a seta escapa da mão, a seta
  larga de dor) e ele volta voando emburrado; batido na
  borda, amassa, "Ai!", estrelas e galo (três batidas seguidas e ele chora); solto, cai abanando os braços com a tela junto,
  quica, rola, se esborracha, fica zonzo, sacode a cabeça e se limpa. **Volta para cima** de um de cinco jeitos (rodízio por
  visita: em cinco tombos, os cinco): escalando (anda de perfil e escala de costas, a tela sobe junto); pela arma de portal
  ("Pew!": portal azul no chão, pula dentro, a câmera vai para cima de uma vez e ele cai do portal laranja em casa); de
  helicóptero ("Táxi!": desce a corda, ele agarra e sobe pendurado); de balão (enche em três sopros, flutua e estoura em
  cima de casa, "Pop!"); de foguete ("3... 2... 1... Decolar!", o motor apaga em cima e ele cai em casa). O galo vira
  curativo. Os portais e o helicóptero ficam numa camada solta pela página (`.ka-pela-pagina`). Pode ser pego de novo a qualquer hora, com a reação do momento ("Ufa, me pegou!" caindo, "Ei! Eu
  tava quase lá!" escalando, "Ei! Eu tava indo!" subindo de outro jeito, que some com os adereços, "ME SOLTA!" voando bravo). Levado (ou a seta) até o lugar dele e solto, volta do jeito que
  estava. A física roda só enquanto algo se mexe. A obra do Consultor (`travado`) manda ele para casa e não deixa arrancar.
  Com Animações reduzidas ele não sai do lugar nem se mexe: só troca de cara.
- **O humor** (`lib/kairo.ts`, puro): `humorDe` fica preocupado com atraso, urgência ou tom ruim, feliz com tudo em ordem e,
  no resto, calmo. `humorDoTom` dá a cara de uma fala só.
- **O que ele diz em cada tela** (`falasDoKairo` e `falasDaTela`): junta o plano de ação, o conselheiro e os sinais que não
  viraram passo, sem repetir assunto, em ordem (urgente, atenção, elogio, resto). Numa tela, o que leva a ela. Na Início, o
  mais importante de tudo. Tela sem nada: até 2 importantes de outras telas.
- **Solto no canto** (`components/KairoFlutuante.tsx`), em todas as telas do painel menos o Consultor: uma pílula escura
  "Kairo" (no celular, só a bolinha, acima da barra de abas), com o número do que é importante na tela. Passando o ponteiro,
  ele sorri. **O passeio**: na primeira vez que a pessoa abre uma tela em cada visita ao app (depois da abertura), ele sai da
  pílula voando (esticado na direção do voo), pousa no primeiro cartão grande (amassa e solta uma ondinha), lê com olhinhos
  de ponto e diz o que viu num balão em cima dele: na primeira vez da vida se apresenta ("Oi, Marina! Eu sou o Kairo."); nas
  outras visitas, o primeiro balão vem com um cumprimento da hora ("Bom dia, Marina!", "Acordado ainda, Marina?").
  Depois diz o que é urgente ou fixo da tela e, sem nada disso, **um comentário da tela** (abaixo). Depois de uns 5 s volta
  encolhendo para a pílula. Rolar, trocar de tela ou tocar fora o manda de volta; tocar nele abre o painel.
  Desde 12/12/2026 ele **chega de cinco jeitos**, em rodízio (`JEITOS`): reto da pílula, dando cambalhota, subindo de baixo
  da tela, quicando ou caindo de cima (assustado); e lê com uma cara diferente a cada vez (`LENDO`). Trocar de tela com ele
  ainda pousado zera o relógio do voo anterior (não volta para a pílula no meio do voo novo).
  Sem animações, não voa: o balão aparece parado no canto, só para se apresentar, com algo importante ou com a Análise do ano.
- **Comentários da tela** (`lib/kairoDiz.ts`, puro; desde 12/12/2026): o "toque" de quem está de olho, como o "já é a quinta
  promessa, só acredito quando cair" das dívidas, em vez de repetir sempre a mesma frase. Cada tela tem os seus assuntos
  (`comentariosDaTela`): Lançamentos (o que se repete no mês, o maior gasto, o gasto pequeno que vira muito no ano, a
  categoria acima da média, a que caiu, dias sem lançar, sem categoria), Cartões (limite usado, parcelas que já nascem na
  fatura, a parcela que acaba, quantos parcelamentos, quanto passa pelo cartão), Dívidas (promessas de quem deve, parcelas
  que faltam, juros do mês, a dívida mais cara, quanto caiu ou subiu, quitadas no ano), Metas (a que está perto, a que vai
  atrasar, quando chega, a parada há dias, o total guardado), Contas (tudo pago, o que falta, a que vence, a que veio mais
  cara), Patrimônio (quanto cresceu, quantos meses o guardado segura, quanto guardou no mês), Ano (o melhor mês, meses no
  azul, a Análise do ano pronta) e assuntos gerais (o limite de hoje, a renda que cai em breve, o mês correndo acima ou
  abaixo do normal, meses seguidos no azul ou no vermelho, o dia mais caro, a previsão do mês). Só entra o que os números
  sustentam; cada assunto tem 2 a 4 frases e a firmeza (gentil, direto, sem filtro) acrescenta as suas. A **memória**
  (`opuscash:kairo:ditos:<id>` no aparelho) guarda o que ele disse: o mesmo assunto só volta depois de `ESPERA_DIAS` (3) e,
  quando volta, com a frase seguinte; tudo dito, ele escolhe o mais antigo; o que tem mais de 45 dias é esquecido. Sem nada
  a dizer, uma de várias frases calmas (`nadaDeNovo`).
- **Na hora de anotar** (`lib/naHora.ts`): além das decisões (parcelar, dívida nova, pular a fatura, pagar parte, promessa),
  ele comenta enquanto a pessoa preenche um lançamento (`naHoraDoLancamento`: a 6ª vez no mês, mais caro ou mais barato que o
  costume, o maior gasto do ano ou do mês, o limite de hoje, a categoria acima da média, o mês que vira para o vermelho, a
  renda extra contada, a entrada que salva o mês, a parcela ou a dívida que acaba, a promessa que finalmente caiu) e um
  depósito ou retirada de meta (`naHoraDaMeta`: bate a meta, recorde, quanto falta, quando chega, quanto atrasa). As
  promessas ganharam vários jeitos ("Só acredito quando cair.", "Promessa não paga boleto."). A fala traz a cara do Kairo
  (`cara`) no `AvisoDoConsultor`.
  **O painel** (em desenhos e quase sem palavras desde 11/12/2026, ~30 palavras e ~450 px; antes eram ~150 palavras e
  1.100 px): no topo, a **nota num anel** em volta do Kairo (enche até a nota, verde, laranja ou vermelho pelo tom), o
  número grande e o rótulo numa etiqueta. Embaixo, **três mostradores** que levam até onde se resolve: o que está
  **atrasado** (valor em vermelho; sem atraso, "Em dia"), **o mês** (barras de entra × sai e o resultado com sinal e cor:
  `+R$ 2,6 mil` deve sobrar, `−R$ 2,7 mil` pode faltar) e **hoje** (a barra do dia e quanto dá para gastar). Os valores
  ficam curtos (até mil sem centavos, acima compactos) e encolhem com o mostrador em vez de cortar. Depois, **até 3 ações**
  (a fase nova primeiro, depois as desta tela e as de outras, `falasDaTela`): ícone na cor da urgência, o título e a seta;
  tocar leva direto; o porquê não aparece aqui (está no Consultor), e o atraso não se repete na lista porque já é
  mostrador. Nos conselhos, um "×" é o "Agora não". No pé: "Consultor", "Planejar" e o olho que esconde o Kairo
  (grava `kairo-flutuante` em `perfil.dispensadas`; o interruptor "Mostrar o Kairo nas outras telas", no
  pé do Consultor, traz de volta). Fica escondido enquanto o aviso "Analisei a mudança" está na tela, porque ali quem fala já é ele.
- **Onde mais ele aparece**: o topo do Consultor (ele grande, com o nome; pensando enquanto a tela se refaz; no celular, uma
  faixa com ele e a primeira frase do resumo), o Kairo de obra (com bracinhos, de lápis, notebook, capacete, chapéu de mago ou rolo, redesenhando a tela; veja "O Kairo redesenhando a tela"), "Kairo diz" no Planejar o mês
  (comemora com o mês fechado, preocupado com conta atrasando), o aviso na hora da decisão ("Kairo:"), o "Analisei a
  mudança" (pensa e depois mostra a cara da nota), a orientação da Início, o selo da nota em "Saúde do seu dinheiro", os
  conselhos no cartão do menu lateral e o ícone da aba Consultor (o `kairo` do `Icone.tsx`). A aba continua chamada "Consultor".

- **A apresentação** (`components/KairoApresentacao.tsx`, `kairo-apresentacao.css`): o Consultor de conta nova (computador e
  celular) mostra um palco em 3D. Cinco cartões de dados (lançamentos, comparação, tendência, categorias e a nota) flutuam em
  profundidade sobre um chão quadriculado, e o mundo balança devagar. O Kairo voa de cartão em cartão: em cada um, olha para
  ele, faz uma careta, e o cartão acende, uma luz passa e o gráfico se refaz. A legenda embaixo diz o que ele faz ("Lendo o
  que entra e o que sai…", "Comparando com o mês passado…"…), e no fim ele vem para a frente comemorando. Os números são
  ilustração. Com Animações reduzidas, fica na cena final, parado.

Testes: `node scripts/painel/testar.mjs` (casos "kairo: o que ele diz em cada tela e o humor", "kairo diz" e "kairo na
hora") e, no app de demonstração, `testar-painel-do-kairo.cjs` (o painel em desenhos).

### 4.7.6 A jornada: a tela de cada um pelo capítulo da vida financeira (desde 11/12/2026)

O Kairo percebe **em que fase da vida financeira a pessoa está e quando ela mudou**, e monta o Consultor inteiro por isso.
Quem estava afundado em dívidas, passou a ganhar mais, pagou e começou a guardar abre o Consultor e vê: "Você entrou numa
nova fase", o que fez (dívida que caiu, dívidas quitadas, guardado que cresceu, o mês que voltou a fechar), o antes × agora,
como deve ser o mês que vem e onde chega em 6 meses. Quem está no aperto vê primeiro o que não pode esperar. Duas pessoas
nunca têm a mesma tela: os blocos, a ordem, as cores e o desenho do topo saem dos números de cada uma.

**O motor** (tudo puro, sem React nem banco):

| Peça | Arquivo | O que faz |
| --- | --- | --- |
| Trajetória | `lib/trajetoria.ts` | Mês a mês da janela (12 fechados + o atual): entradas, saídas, sobra, dívida total no fim do mês, quanto foi pago nas dívidas, dívida nova, dívidas quitadas, guardado (bancos + investimentos + moedas, ou as metas), conta corrente, juros pagos. Dívida antiga cadastrada depois (a 1ª parcela venceu bem antes do 1º saldo, ou o 1º saldo é menor que o contrato) vale o 1º saldo nos meses de antes e não vira "dívida nova"; a dívida cadastrada no mês em que a pessoa começou a usar o app também não. Pagamento ligado a uma dívida nunca conta como juros |
| Fôlego | `lib/jornada.ts`, `curvaDe` | Um número de 0 a 100 por mês: quanto o mês respira. Média ponderada de sobra/entradas (30), peso da dívida em meses de renda (22), o rumo da dívida no mês (10), o que foi guardado (12), a reserva em meses de gasto (18) e os juros (8). O que a pessoa não usa sai e os pesos se refazem; quem só lança entradas e saídas tem o fôlego só pela sobra |
| Mudança de fase | `pontoDeMudanca` | O mês em que a curva do fôlego muda de patamar e fica: o corte que mais separa as médias dos dois lados, com as medianas também longe uma da outra (um mês fora da curva não é fase nova). O mês aberto fica fora do corte (é previsão) e entra no último trecho |
| Capítulo | `capituloDe`, `lerJornada` | Primeiros passos, Apagando incêndios, A virada, Saindo das dívidas, Construindo a base, Fazendo crescer, Em equilíbrio ou Ajustando a rota. O de hoje sai do que se sabe agora (atraso, sobra, previsão do mês, peso das dívidas, reserva); o de cada trecho da história, só dos números dele. Subiu o fôlego (12 pontos ou mais) há até 6 meses vindo de um capítulo difícil: **A virada**. Caiu 12 ou mais vindo de um capítulo bom: **Ajustando a rota**. Fica em `analise.capitulo` (para o retrato do "O que mudou" e o Kairo das outras telas) |
| Conquistas | `conquistasDe` | Só o que os números mostram: a dívida que caiu desde o pico, as quitadas, o guardado que cresceu (desde o mês antes da virada), o mês que voltou a fechar, mais dinheiro nas dívidas, gasto fora das dívidas menor, renda maior sem o gasto subir junto, menos juros, meses seguidos no azul, nada atrasado, reserva. Pagar dívida a mais não conta como gastar mais |
| Mês que vem | `proximoMesDe` | Pelos cenários do Cairo (160 sorteios: a renda que costuma entrar, contas e parcelas marcadas, o dia a dia de dias reais): entra, contas e parcelas, dia a dia, sobra e a faixa entre um mês puxado (p10) e um bom (p90). Se a renda que o Cairo conhece é bem menor que a do ritmo de agora (emprego novo), usa a do ritmo. Sem cenários, a média dos meses e as parcelas do calendário. Diz o que muda (parcela que acaba, cartão mais leve ou mais pesado) e, se a pessoa vem pondo dinheiro a mais nas dívidas, quanto fica com ela se continuar |
| 6 meses | `seisMesesDe` | No ritmo de agora (os meses depois da virada, ou os 3 últimos): cada dívida paga a parcela dela e o extra que a pessoa vem pondo vai para as dívidas na ordem do plano (juros só nas sem parcela fixa); o que sobra se acumula sobre o guardado. O 1º mês usa a conta do "mês que vem", para os dois blocos dizerem o mesmo. Faixa de ±1,28 desvio da sobra × √meses. Marcos: quita cada dívida, sem dívidas, 1/3/6 meses de gastos guardados, a sobra que sobe, o mês que para de fechar, meta completa |
| Roteiro | `roteiroDe` | Os blocos da tela e a ordem: o capítulo dá o esqueleto (`ESQUELETO`), o objetivo puxa para logo depois da abertura o que o aproxima dele (`DO_OBJETIVO`), só entra o bloco que tem números, a pergunta "o mês está todo lançado?" vem em 3º quando há, e no jeito simples saem história, antes × agora, perfil e jeito de falar. `frenteDoRoteiro` decide o que vem de cara e o que fica em "Ver mais do Kairo" (veja "Menos e melhor" na seção 4.7) |

**A tela** (`pages/Jornada.tsx`, `pages/jornada.css`; os blocos são cartões soltos na página, então o Kairo redesenha um por um
como os outros, e o celular usa a mesma `SecoesDoConsultor` de `pages/Analise.tsx`):

- **Abertura do capítulo**: um desenho que sai da história da pessoa: a serra é a curva do fôlego mês a mês, o morro da frente
  é a dívida (encolhe quando ela cai), o sol sobe com o fôlego (na virada, nasce sobre o mês da mudança, com uma bandeira), e
  o céu, as estrelas e o relevo do fundo saem do capítulo e de uma semente da conta. Em cima, "Capítulo N · nome" e o fôlego
  (com quanto subiu ou caiu desde antes da mudança); embaixo, o título, o que o Kairo diz e "de → para".
- **Conquistas**, **Antes × agora** (com "Melhorou"/"Piorou" em palavra, não só em cor), **Como deve ser [mês]** (a conta e a
  faixa), **Daqui a 6 meses** (guardado em linha cheia e dívidas tracejadas, uma escala só, faixa, nomes nas pontas, marcos,
  dica ao passar o ponteiro ou com as setas do teclado e "Ver os números" em tabela), **O próximo capítulo** (o que falta e
  quanto do caminho já foi feito) e **Sua história até aqui** (os capítulos em faixa, do tamanho de cada trecho).
- **A comemoração**: quando o capítulo de hoje é bom e o fôlego subiu numa mudança dos últimos 6 meses, o Consultor abre com o
  Kairo comemorando ("Você entrou numa nova fase", de onde saiu, as 3 maiores conquistas, onde chega no ritmo de agora). Uma
  vez por mudança: fechou, grava `fase-vista:<capítulo>:<AAAA-MM>` em `perfil.dispensadas` (`faseVista` no contexto; troca a
  marca anterior). Espera o redesenho do Kairo terminar e não abre com a mesa do planejamento aberta.
- **O que mudou**: o retrato da visita guarda o capítulo; mudou, a primeira linha é "Capítulo novo: … (antes, …)".
- **O Kairo das outras telas** (`lib/kairo.ts`, `daFaseNova`): mudança dos últimos 6 meses para melhor vira a fala "Você
  entrou numa nova fase: …" com "Ver no Consultor", e o humor dele é comemorar (atraso e urgência vêm antes). Até a pessoa ver
  a comemoração no Consultor (a mesma marca de `marcaDaFaseNova`), a fala é **fixa**: primeira na Início, primeira do "de
  outras telas" e o que ele diz ao pousar numa tela sem nada urgente. Mudança para pior: "Hora de ajustar a rota", com o
  fôlego de antes e o de agora.
- No celular, o topo colorido abre com o capítulo (a cor muda com ele) e a pílula do fôlego leva até a abertura.

Testes: `node scripts/painel/testar.mjs jornada` (ponto de mudança com um mês fora da curva, a pessoa da virada, apagando
incêndios, ajustando a rota, dívida antiga cadastrada hoje, primeiros passos, o "O que mudou" com o capítulo, a fala fixa do
Kairo) e, no app de demonstração, `testar-jornada.cjs` (o Diego de `dados-da-virada.cjs` e a Marina).

### 4.7.7 A Análise do ano: a retrospectiva que o Kairo monta (desde 12/12/2026)

Uma retrospectiva em tela cheia, contada pelo Kairo em cenas 3D, que só abre no fim do ano para quem usou o app durante o
ano. O motor é puro (`lib/analiseDoAno.ts`); a tela é `pages/AnaliseDoAno.tsx` (`analise-do-ano.css`) e o convite é o
`components/CartaoDoAno.tsx` (`cartao-do-ano.css`).

- **Quando abre** (`desbloqueioDoAno`): em dezembro, a do ano; em janeiro, ainda a do ano que passou; nos outros meses,
  fechada. Precisa de 4 meses do ano com pelo menos 3 lançamentos (`MESES_MINIMOS`, `LANCAMENTOS_POR_MES`) e de algum desses
  meses ser de setembro em diante (quem parou de usar no meio do ano não recebe). Não precisa de todos os meses.
- **O convite**: o `CartaoDoAno` fica no Consultor (computador e celular) e no topo da tela Ano (computador e celular). No
  Consultor, pronta e ainda não vista, abre a tela (antes do capítulo); vista ou trancada, vai para o fim, antes do rodapé
  (o capítulo volta a abrir a tela). Pronta: palco com anéis, o ano em 3D e o Kairo, "A sua Análise de 2026 está pronta." e
  "Ver a minha análise"; depois de vista, "Rever a sua Análise de 2026" e "Ver de novo". Fechada (de outubro em diante, ou em dezembro/janeiro sem uso
  suficiente): quanto falta (`progressoDoAno`) e a barra de meses usados. O Kairo do canto também oferece ("A sua Análise de
  2026 está pronta. Quer ver?", "Toque para abrir") até a pessoa ver. O endereço `#/analise-do-ano` abre direto.
- **Os fatos** (`fatosDoAno`): os 12 meses da trajetória (o primeiro mês da pessoa no app não conta dívida nova: é cadastro
  do que já devia), entrou, saiu e sobrou, meses no azul e a maior sequência, o melhor e o pior mês, onde o dinheiro foi
  parar (cada compra parcelada conta uma vez, inteira, no dia da compra), a categoria que disparou e a que foi domada (1º ×
  2º semestre, só com a categoria em 3 meses ou mais, sem "Outros"), o hábito do ano (13 vezes ou mais, sem conta fixa), a
  maior compra, o dia da semana mais caro e o fim de semana, a renda extra (sem restituição, estorno, rendimento) e se ela
  começou no meio do ano, a renda de cada semestre, a dívida (começo, fim, pico, dívida nova, pago, o mês em que disparou,
  só se ficou sozinho lá em cima, e as quitadas), juros, o cartão (parcelas que caem no ano seguinte), quanto guardou,
  metas (depósitos, retiradas, batidas), assinaturas e promessas de quem deve.
- **O roteiro** (`roteiroDoAno`): abertura (portal), o ano em três números (pilhas de fichas), mês a mês (barras), até 8
  destaques escolhidos pelo interesse de cada fato, o "filme do ano" (`arquetipoDoAno`: quitação, cofre, virada, corre,
  montanha-russa, corda bamba, fim de semana, parcelas, alerta, constância; cada um com dois nomes), o conselho para o ano
  seguinte (`conselhoDoAno`, por prioridade: nada de dívida nova, quando a dívida acaba no ritmo de agora, a categoria que
  disparou, 10% a menos na campeã, repetir o que guardou, guardar primeiro, um mês de cada vez) e o fim (a constelação dos
  meses, "Edição nº 26-XXXXXX"). Duas notícias pesadas não ficam seguidas e a última antes do filme é boa.
- **Nunca igual**: a semente (`sementeDoAno`) sai da pessoa e do ano (id, entrou, saiu, lançamentos, dias) e escolhe a
  paleta (8), o código da edição, o filme, o desenho de cada cena (3 variantes de ângulo, giro e cor), a ordem dos destaques
  e as frases (2 a 4 por assunto, mais as da firmeza). "Ver de novo" muda a vez (`vez`, guardada em
  `opuscash:analise-do-ano:<id>:<ano>`): as frases mudam, a edição continua a mesma.
- **A tela**: chega por um túnel de anéis com o Kairo girando ("Abrindo o seu 2026…"); cada cena tem rótulo, desenho 3D em
  CSS (cubos de 6 faces: barras, fichas, presente, cartão, cofre, cidade, carta que vira, estrada com a placa do ano
  seguinte, planetas das categorias com a legenda embaixo, balões das promessas, constelação em SVG), o número que conta,
  o título e o Kairo narrando com a cara da cena. Barrinhas no topo como stories; a cena passa sozinha (6,5 s a 12 s
  conforme o texto). Tocar à direita avança, à esquerda volta, segurar pausa, deslizar troca; setas, espaço e Esc no
  teclado; botões de pausar e fechar. O mouse inclina o mundo. Com Animações reduzidas: sem túnel, sem avançar sozinha e sem
  movimento (tudo parado na pose final). Fechar grava `analise-do-ano:<ano>` em `perfil.dispensadas` (o cartão vira "Rever"
  e o Kairo do canto para de oferecer).
- **Cuidados com o 3D no Chrome**: sombra e `filter: blur` em elemento 3D são cortados num quadrado; os brilhos são gradientes
  radiais. Rótulo que transborda de elemento 3D aparece cortado; por isso a legenda dos planetas é 2D. A legenda fica dentro
  de `.ad-visual`, que cresce com `--esc` em telas grandes: ela desfaz a escala e fica no pé de verdade da caixa.

Testes: `node scripts/painel/testar.mjs "análise do ano"` (quando abre, os fatos de um ano inventado, a compra grande que não
é costume, dois meses parecidos de dívida, o roteiro que muda com a pessoa e com a vez) e, no app de demonstração,
`testar-analise-do-ano.cjs` (Marina e Diego em 1440 e 390 px: o cartão, a chegada, todas as cenas sem texto quebrado nem
rolagem de lado, voltar, "Ver de novo", Esc, o endereço direto, tocar e segurar, o Kairo do canto oferecendo, novembro e
Animações reduzidas).

### 4.7.1 Planejamento do mês (`lib/planejamento.ts`, `components/Planejamento.tsx`)

Um jogo de dividir o dinheiro: cada dinheiro que entra no mês vira uma **barra**, e a pessoa diz com qual dinheiro sai cada
conta. Abre pelo cartão **Planejar o mês**, o primeiro do Consultor, pelo atalho da Início, pelo botão **Planejar** no celular e
pelos passos do plano de ação que falam dele (destino `analise`: a aba abre a mesa em vez de navegar). Fica por cima de
tudo, em tela cheia, com **Este mês** e **Mês que vem**.

- **De onde vêm as peças.** Nada é lançado aqui; o motor só lê o planejador de pagamentos (`plano` de `lib/analise.ts`).
  Entradas: as que ainda vão cair no mês, a de hoje inclusive enquanto não for lançada (`plano.fontes`; no mesmo dia, juntas) e, neste mês, **O que está na conta**
  (o saldo de hoje, quando é conhecido). A fatura do cartão entra com o que falta: o valor menos os pagamentos em parte
  (`faturas_parciais`); a que vence hoje ainda entra. Contas: as contas, parcelas, faturas e repetidas que vencem no mês, e as
  atrasadas no mês de hoje. As **parcelas atrasadas da mesma dívida** viram uma ficha só ("Mercado Pago · 16 parcelas
  atrasadas, desde 2 de mar"): o valor é a soma, e o custo de esperar conta do vencimento médio, pesado pelo valor. A
  parcela deste mês fica numa ficha à parte. Também entram até 3 **dívidas abertas** com juros (para adiantar: só as sem
  parcela fixa e sem compras parceladas, que já entram pelas parcelas) e até 3 **metas** (para guardar); sem meta, um
  "Guardar". `quadroDoMes()` monta isso; a análise guarda os dois meses em `a.quadros`.
- **Usar o dinheiro guardado** (só em Este mês). Embaixo das entradas, um interruptor mostra quanto há em caixinhas,
  reservas e investimentos. Ligado, cada banco com caixinha ou reserva ("Guardado: Nubank") e os investimentos viram
  barras a mais (`q.guardados`, que `comGuardado()` põe nas `fontes`; a escolha fica no plano do mês, `comGuardado`). Elas
  pagam contas e dívidas, nunca meta nem "Guardar". O "Montar pra mim" só tira do guardado o que o dinheiro do mês não
  paga a tempo (antes de pagar atrasado) e não adianta dívida com ele; à mão, a pessoa pode. O guardado que sobra não conta
  como "sem destino". Desligar tira do plano o que saía dele. Dicas: com o guardado desligado, o dinheiro do mês acabando e
  conta sem dinheiro, "Você tem R$ X guardado" com o botão de ligar; usando, lembra de devolver.
- **Contar com quem me deve** (este mês e o próximo). Acima do guardado, outro interruptor põe no plano o dinheiro de
  "me devem" (`aReceberPrevisto()` em `lib/dividas.ts`, que a análise passa como `extras.aReceber`; no quadro,
  `q.aReceber`, e `comExtras()` põe nas `fontes`; a escolha fica no plano do mês, `comAReceber`). Cada pessoa vira a barra
  "A receber: Rafael", no dia da promessa que vale agora ou da parcela que vence; sem promessa, o atrasado (e a dívida sem
  data combinada) entra sem dia, no fim deste mês ("sem dia combinado: contei no fim do mês"), só em Este mês. Nunca passa
  do que falta. Dívida em espera fica de fora. Como pode não cair: o "Montar pra mim" usa esse dinheiro depois do dinheiro
  certo que chega a tempo (antes do guardado) e só para conta, nunca para adiantar dívida nem para meta; o que sobra dele
  não conta como "sem destino". À mão, vai para onde a pessoa quiser. Dicas: com o interruptor desligado, o dinheiro do
  mês acabando e conta sem dinheiro, "Te devem R$ X" com o botão de ligar; usando, lembra de cobrar antes do vencimento e,
  sem dia combinado, de anotar a promessa na dívida. Desligar tira do plano o que saía dele.
- **O que já aconteceu fica** (`comFeitos()`, `fotosDe()`, `travada()`). Ao salvar, o plano guarda uma foto (`fotos`)
  de cada entrada e conta que tem fatia. Depois, quando a entrada é lançada (não vem mais como prevista) ela continua na
  mesa como **já caiu**, com as fatias que tinha, mas não recebe conta nova (o dinheiro já está na conta); a sobra dela não
  conta como "sem destino". Quando a conta é paga, a fatia fica como **paga**: listrada, com um visto, sem puxador e sem
  ajuste, e conta como coberta no placar. Conta paga **em parte** (continua prevista, mas menor que na foto): a diferença
  vira a ficha irmã `<id>~pago` (`irmaPaga()`), travada, e `valerPartes()` passa para ela as primeiras fatias da conta
  (do dinheiro que cai antes); o resto continua solto. "Montar pra mim" e "Recomeçar" mantêm essas fatias; o Consultor pula o que já
  caiu no próximo passo. Vale para o que te devem também (o pagamento lançado na dívida). O guardado não entra nisso.
- **A conta que cresce acompanha** (`acompanharContas()`, `partesDoPlano()`, desde 02/12/2026). A fatura do cartão
  continua ganhando compras depois de salvo o plano. Se o plano salvo pagava a conta **inteira** (as fatias somavam o valor
  da foto), a diferença vai para as mesmas entradas que já pagavam ela, do dinheiro que cai antes, até o que sobra em cada
  uma; o que não couber fica "sem dinheiro" e a dica do Kairo diz quanto faltou. Conta que a pessoa deixou paga só em parte
  não muda; entrada nova é escolha dela. Abrir a mesa não deixa mudança pendente (o plano acompanha sem precisar salvar), e
  a tela, o cartão do Consultor, `conselhosDoPlanejamento` e `lerPlano` leem as fatias por `partesDoPlano()`.
- **Fatura paga em parte, sabendo quanto** (`jaPago`). A agenda (`analise.ts`) já descontava da fatura o que foi pago em parte
  em Cartões (`faturas_parciais`); agora leva esse número junto (`Evento`, `Compromisso`, `PagamentoPlanejado` e `Destino`,
  só na fatura do cartão) e a foto do plano o guarda. Com isso a ficha paga (`irmaPaga()`) é o que foi pago desde a foto, e
  "cresceu" é a fatura inteira (o que falta + o já pago) maior que na foto: pagar em parte não é crescer, e a fatura paga em
  parte que também ganhou compras não engana mais (antes a parte paga saía menor). Plano salvo antes (foto sem `jaPago`) e
  as outras contas seguem deduzindo pela diferença do que falta.
- **Jogar.** No computador, arraste a conta da bandeja **Sem dinheiro ainda** para dentro de uma barra; em qualquer
  aparelho, toque na conta e depois na barra (no celular a bandeja fica presa embaixo). Entra o que cabe (`por()`): o
  menor entre o que sobra na entrada e o que falta na conta. O resto continua na bandeja ("faltam R$ 250 de R$ 500"),
  para ir para outra entrada. Puxar a borda direita da fatia paga mais ou menos, de R$ 10 em R$ 10 (`mudarParte()`,
  nunca acima de `maximoDa()`); tocar na fatia abre o ajuste (Tudo que cabe, Metade, Metade da conta, controle
  deslizante, Outro valor, Tirar daqui).
- **Atraso visível.** Fatia paga com dinheiro que cai depois do vencimento fica listrada de laranja com um relógio
  (`atrasoDa()`); o custo é o do planejador (multa uma vez e juros proporcionais aos dias, `custoDoAtraso`).
- **Placar.** Anel de quanto das contas do mês tem dinheiro, quanto ficou sem destino, quantas atrasam e quanto o plano
  custa em multa e juros (`placarDe()`; conta atrasada antes de hoje entra no custo). Tudo com dinheiro e nada atrasando
  por causa do plano: **Mês fechado**, o anel fica verde e solta faíscas.
- **Montar pra mim** (`montarPraMim()`): atrasadas primeiro, depois juros caros (5% ao mês ou mais, e fatura de cartão),
  depois pelo vencimento; cada uma sai do dinheiro que chega a tempo (o mais cedo primeiro). O que sobra adianta a dívida
  aberta mais cara e o resto vai para a primeira meta.
- **O Consultor comenta** (`dicasDe()`, até 4, a mais cara primeiro): conta que vai atrasar e o dinheiro que chega a
  tempo, atrasada ou cara sem dinheiro, conta paga pela metade, dinheiro sem destino e "mês fechado". Cada dica pode ter
  um atalho que faz o passo ("Pagar com Salário").
- **O Consultor lê o plano** (`conselhosDoPlanejamento()`, no plano de ação): "Seu plano paga X depois do vencimento" e
  "No seu plano, X ainda está sem dinheiro". Sem plano, com 2 entradas ou mais e 3 contas ou mais no mês, sugere planejar.
  Mexer no plano refaz a análise, mas não conta como mudança nos dados (o aviso "Analisei a mudança" não aparece).
- **Salvar e descartar.** O que se faz na mesa é rascunho: só vale (e só o Consultor lê) depois de **Salvar plano**, no
  cabeçalho. Com mudança sem salvar, aparecem **Descartar** (volta ao último salvo) e **Salvar plano** (com um ponto
  pulsando); salvo, fica o selo "Plano salvo". Fechar (X ou Esc) ou trocar de mês com mudança sem salvar pergunta antes:
  Salvar e sair, Continuar mexendo ou Sair sem salvar. Recarregar a página com mudança sem salvar, o navegador pergunta.
- **Onde fica o Consultor.** Nas telas de 1360 px ou mais, a mesa tem três colunas: o Consultor à esquerda (acompanha a
  rolagem), o dinheiro no meio e a bandeja à direita. Abaixo disso, ele fica embaixo da bandeja; no celular, depois das
  entradas.
- **Onde fica.** `perfis.consultor.planejamento` (a coluna da memória, migração 24; sem migração nova) e no aparelho
  (`opuscash-planejamento-<id>`), por mês `AAAA-MM`, só o mês de hoje e o próximo. Entre as duas cópias vale, mês a mês,
  a mexida por último. Ao abrir, `valerPartes()` confere o plano guardado: some a parte cuja conta foi paga ou cuja
  entrada mudou; a que passou do valor encolhe.
- **Animações** (todas desligam com Animações: Reduzidas): a mesa abre, as barras entram uma a uma, uma moedinha voa da
  conta até a barra, a fatia nova cresce com mola e um brilho passa por ela, "+R$" sobe da fatia, os números correm, as
  barras que recebem acendem e mostram "cabem R$ X" (laranja se for atrasar), a conta escolhida pulsa e o celular vibra
  de leve ao colocar.

Testes: `node scripts/painel/testar.mjs planejamento` (o motor) e `scripts/app-de-demonstracao/testar-planejamento.cjs`
(a mesa no computador e no celular, nos dois temas) e `scripts/app-de-demonstracao/testar-a-receber.cjs` (contar com
quem me deve).

## 5. Guia de linguagem

### 5.1 Regras

1. **Frases curtas, voz ativa, segunda pessoa.** "Você pagou 42%", não "42% do saldo foi quitado".
2. **Títulos em sentença**: só a primeira letra maiúscula ("Para onde foi o dinheiro"). Nada de CAIXA ALTA, nem em gráficos e tabelas.
3. **Botões começam com verbo no infinitivo** e dizem o que acontece: Lançar entrada, Pagar, Guardar, Adicionar dívida, Criar meta, Salvar, Excluir. Um verbo por ação em todo o app: **Lançar** (entrada/saída), **Adicionar** (item de lista: dívida, banco), **Criar** (meta, conta, categoria), **Pagar**, **Guardar/Retirar** (metas), **Excluir** (nunca "apagar/remover").
4. **Números sempre com moeda** ("R$ 1.200,00"); variação em palavras ("12% a mais que em set"), não em siglas ("vs").
5. **Datas**: "5 de nov"; mês e ano "nov de 2026" (nunca "nov/26"); mês inteiro só no título ("outubro de 2026").
6. **Passado para o que já aconteceu no mês** (Entrou, Saiu, Sobrou), **substantivo para tipo de lançamento** (entrada, saída).
7. **Atraso e dívida, tom calmo e acionável**: dizer o fato, o valor e o próximo passo. "Venceu dia 5 · R$ 120 · Pagar". Proibido: "ATRASADA", "URGENTE", "cuidado!", pontos de exclamação em alertas. Progresso antes de saldo ("Você já pagou 42%").
8. **Erros**: dizer o que aconteceu, que não foi culpa da pessoa e o que fazer. "Não deu para salvar. Tente de novo." + detalhe técnico depois.
9. **Sem jargão**: não usar fluxo, caixa, saldo devedor, quitação, métricas, patrimônio.
10. Emoji só em momentos positivos (meta batida, sem dívidas) e nas categorias.

### 5.2 Termo antigo → termo novo

| Antes | Agora |
| --- | --- |
| Visão geral (menu), Início (aba) | **Início** |
| Fluxo de caixa / Resultado de outubro | **Sobrou em outubro** / **Faltou em outubro** |
| Caixa | **Guardado nas contas** (bloco: **Dinheiro guardado**) |
| Meu dinheiro / Patrimônio (menu) | **Dinheiro guardado** |
| Métricas / Métricas - outubro | **Para onde foi o dinheiro** |
| Quadro, Entradas / Saídas (quadros) | **Últimos lançamentos**, **Lançamentos do mês** |
| Por banco | linhas dentro de **Dinheiro guardado** |
| Falta pagar (indicador de dívidas) | **Dívidas** (indicador) e "Falta pagar" só dentro de cada dívida |
| Restante / Quitação | **Falta pagar** / **Acaba em** |
| Saldo devedor atualizado | **Quanto falta pagar agora** |
| Total devendo / Livre de dívidas em | **Você deve no total** / **Sem dívidas em** |
| Registrar pagamento / pagar | **Lançar pagamento** / **Pagar** |
| Evolução de 2026 / Resumo de 2026 | **Mês a mês em 2026** / **Resumo de 2026** (só na página Ano) |
| Ano (menu) | **Resumo do ano** (aba: Ano) |
| Entradas no ano / Saídas no ano | **Entrou no ano** / **Saiu no ano** |
| Resultado no mês (banco) | **Sobrou no mês** |
| 12% vs mês anterior | **12% a mais que em set** |
| ENTRADAS, SAÍDAS, CAIXA, DÍVIDA (séries do gráfico) | **Entrou**, **Saiu**, **Guardado nas contas**, **Dívidas** |
| Apagar / Apagar mesmo | **Excluir** / **Sim, excluir** |
| Nova (categoria), + nova, + banco | **Criar categoria**, **+ Nova categoria**, **+ Novo banco** |
| Ligar dívidas / Ligar metas (sugestões) | **Acompanhar dívidas** / **Acompanhar metas** |
| Cadastrar uma dívida / Cadastrar banco | **Adicionar dívida** / **Adicionar banco** |
| Informe um valor maior que zero | **Digite um valor maior que zero** |
| Exportar backup | **Baixar backup** |
| 2-out, mar/27 | **2 de out**, **mar de 2027** |
| JAN FEV MAR (barra de meses) | **Jan Fev Mar** |
| Algo deu errado: … | **Não deu certo. Tente de novo.** Detalhe: … |

### 5.3 Microcopy de exemplo

**Estados vazios**
- Mês sem lançamentos: "Nada lançado em outubro ainda. Comece pelo que entrou ou pelo que saiu."
- Dívidas ligadas e vazias: "Tem parcela ou empréstimo? Adicione para ver quanto falta e quando acaba." (sem comemorar: numa conta nova "sem dívidas" não é conquista)
- Todas as metas batidas: "Todas as metas batidas! 🎉"
- Sem bancos: "Adicione seus bancos para ver quanto tem em cada um."
- Sem metas: "Junte dinheiro para uma viagem, um carro ou uma reserva."
- Sem gastos: "Quando você lançar saídas, aparece aqui em que você mais gasta."

**Confirmações**
- Excluir lançamento: "Excluir este lançamento?" com "Excluir" e "Cancelar".
- Excluir dívida: "Excluir "Notebook" e todo o histórico dela?"
- Importar planilha: "Encontrei 3 meses. Os dados desses meses no app serão substituídos pelos da planilha. Quer continuar?"
- Lançamento salvo em sequência: "2 lançamentos salvos. Pode lançar o próximo."

**Erros**
- Campo: "Digite um valor maior que zero."
- Rede: "Não deu certo. Tente de novo. Detalhe: …"
- Login: "E-mail ou senha incorretos."

**Dívida e atraso**
- Dívida: "Você já pagou 42%. Faltam R$ 4.800 e a última parcela é em mar de 2027."
- Atraso (conta): "Venceu dia 5 · R$ 120,00 · Pagar"
- Mês no vermelho: "Saiu R$ 340,00 a mais do que entrou. Ver para onde foi."

## 6. Menu

Ordem dos itens (computador), por frequência e por pergunta respondida:

1. **Início** (sempre)
2. **Lançamentos** (sempre)
3. **Contas do mês** [M contas] *(outro componente)*
4. **Cartões** [M cartões] *(outro componente)*
5. **Dívidas** [M dívidas]
6. **Metas** [M metas]
7. **Dinheiro guardado** [M bancos, investimentos ou outras moedas]
8. **Resumo do ano** (equilibrado e detalhado)

Justificativa: o que se usa todo dia primeiro (Início, Lançamentos); depois o que tem prazo, do mais próximo para o mais distante (contas, cartões, dívidas); depois o que se constrói (metas, dinheiro guardado); a retrospectiva por último, porque é a menos urgente.

**Celular**: desde 16/11/2026 são quatro abas fixas (seção 4.25): Início · Lançamentos · Consultor · Mais. "Mais" abre a
grade com as outras telas ligadas, na ordem acima, e os Ajustes. O texto e a tabela abaixo são o registro de como era
antes; o código dessa barra (alça para esconder, "+" fixo, "⋯" do jeito simples) saiu em 17/11/2026.

**Celular, antes (barra de abas, no máximo 5)**: se houver até 5 páginas, aparecem todas. Com mais de 5, aparecem as **4 primeiras** da ordem acima e a quinta aba é **Mais**, que abre uma folha com as demais. A ordem do menu é também a prioridade das abas, então Dívidas e Contas ganham lugar antes de Resumo do ano. "Mais" fica ativa quando a página aberta está dentro dela. Configurações (Personalizar, Importar, Baixar backup, Sair) continuam no menu do topo. No jeito simples, no celular, o topo fica só com o mês e o olho: a quinta aba é sempre **Mais**, e ela leva, além das páginas que não couberam, o idioma, o suporte, o tema e todo o menu da conta (4.1).

| Quem liga o quê | Abas |
| --- | --- |
| Nada ligado, simples | Início · Lançamentos |
| Equilibrado, sem módulos | Início · Lançamentos · Resumo do ano |
| Dívidas, metas e bancos, equilibrado | Início · Lançamentos · Dívidas · Metas · Mais (Dinheiro guardado, Resumo do ano) |
| Tudo ligado | Início · Lançamentos · Contas do mês · Cartões · Mais (Dívidas, Metas, Dinheiro guardado, Resumo do ano) |

### 4.7 Gráficos no Safari

O Safari (iPhone, iPad e Mac) descarta o desenho dos gráficos (canvas) quando a aba ou o app vai para segundo plano, e pode não
repintar um canvas dentro de um bloco animado com desfoque. Por isso (`lib/charts.ts` e `index.css`): todos os gráficos se
redesenham ao voltar para a aba, à página ou à janela; blocos com gráfico entram sem desfoque; a resolução dos gráficos vai até 2×
(menos memória no iPhone); e o crescimento a partir do zero acontece só no primeiro desenho, depois o gráfico só transiciona.

### 4.8 Gráficos que não travam

O Chart.js tem um único motor de animação para a página. Se um quadro de animação de qualquer gráfico dá erro, o motor fica
marcado como ocupado e nunca mais roda: todos os gráficos, inclusive os criados depois, ficam em branco até recarregar a página.
`lib/charts.ts` protege isso: o motor pega o erro, termina as animações desenhando tudo no estado final e registra o erro no
console (`[OpusCash] erro num gráfico…`; os últimos ficam em `__opuscashErrosGraficos`). Uma animação sem interpolador pula para
o valor final, e um vigia desenha sem animação o gráfico que não se desenhou até 1,8 s depois de criado.

**Causa raiz do sumiço (corrigida):** `lib/charts.ts` trocava o objeto `Chart.defaults.animation` inteiro. O Chart.js usa os
nomes que existem nesse objeto (`delay`, `from`, `type`…) para saber o que ler de cada animação; trocando-o, passava a ignorar
`type`, `from` e `delay`. Sem o `type`, a animação de cor de um degradê não tinha como misturar as cores e dava erro
("`_fn is not a function`"), travando o motor. Agora os campos são ajustados um a um, sem trocar o objeto.

### 4.9 Gráficos de barras e linhas (base da planilha)

Os três gráficos de evolução seguem o gráfico da planilha antiga (`components/Graficos.tsx`, cores em `PALETA` de
`lib/charts.ts`): barras de Entrou (verde) e Saiu (vermelho) lado a lado, com degradê, e linhas vivas com brilho por cima.

- **Fluxo financeiro** (Início): 6 meses, barras Entrou/Saiu e a linha do que sobrou.
- **Mês a mês** (Resumo do ano): 12 meses, barras Entrou/Saiu e as linhas dos módulos ligados (guardado nas contas, dívidas,
  investido, outras moedas). Tocar na legenda esconde ou mostra uma série; tocar num mês abre o mês.
- **Quanto sobrou em cada mês** (Resumo do ano): barra verde quando sobrou e vermelha (para baixo) quando faltou, e a linha do
  acumulado no ano num eixo próprio à direita, para as barras do mês não ficarem achatadas.

Linhas finas e suaves (curva monotônica), sem brilho, com bolinhas discretas em cada mês. O gráfico não troca de mês ao ser
tocado (isso pegava a pessoa de surpresa); o mês aberto fica marcado por uma faixa clarinha atrás dele.
No Fluxo financeiro, uma **régua com os 12 meses** logo abaixo do gráfico escolhe o mês e troca a página inteira (como o seletor
do topo, que também ficou em destaque, na cor da marca).

Animação de entrada (só no primeiro desenho): as barras sobem da linha do zero numa onda suave (atraso pequeno entre elas) e as
linhas são reveladas por uma cortina que corre da esquerda para a direita com aceleração suave (plugin `revelar`).

Menu lateral: o cartão do pé alterna dicas úteis, cada uma com um botão (contas que pedem atenção, lançar o gasto de hoje,
quanto falta nas dívidas, metas, personalizar, backup, tema). Troca a cada 7 s, para sob o ponteiro, e os pontinhos escolhem a dica.

Ordem das dicas: primeiro os alertas de hoje (contas, faturas, parcelas atrasadas, te devem); depois até 3 **conselhos** do
conselheiro financeiro (`lib/conselheiro.ts`); as dicas genéricas (lançar, importar, metas, personalizar, backup, tema) só
aparecem quando o conselheiro não tem nada a dizer. O conselheiro é um motor de regras puro e determinístico: recebe os dados
já carregados e devolve `Conselho[]` ordenado por prioridade (id estável, gravidade, ícone, título curto, "porque" com o número,
página de destino e botão). Regras (limites como constantes no topo do arquivo, são referências de educação financeira, não
regra rígida): gasta mais do que ganha (urgente), sobra menos de 5% das entradas, parcelas de dívidas acima de 30% das entradas
(acima de 50% é urgente), dívida maior que há 3 meses, reserva abaixo de 3 meses de gastos, categoria do mês atual mais de 40%
acima da média, parcelas do cartão no mês que vem acima de 30% das entradas, meta com prazo em ritmo menor que o necessário, e
o elogio por sobrar mais de 20% nos 3 meses. Três regras usam os **juros por mês** de cada dívida (`dividas.juros_mes`, migração 19,
campo opcional "Juros por mês (%)" no formulário da dívida, só em "Eu devo"; olham só dívidas que a pessoa deve e que ainda têm
saldo): `juros-altos:<dívida>` (urgente, prioridade 92: a pior dívida cobra 8% ao mês ou mais, `JUROS_ALTOS_MES`; mostra o
equivalente ao ano), `pagar-a-mais-cara` (atenção, 80, logo abaixo de "gasta mais do que ganha" e acima das outras regras de
atenção: com juros informados em 2 ou mais dívidas, a de maior juros cobra pelo menos 0,5 ponto a mais que a segunda,
`JUROS_DIFERENCA_MIN`; aconselha adiantar primeiro essa) e `informe-juros` (atenção, 20, só acima do elogio: há dívida em aberto e
nenhuma tem juros informados; some assim que uma tiver). Sem a migração 19, `dividasSemJuros` (de `useDados`) esconde o campo,
silencia o convite e as gravações vão sem a coluna. Equivalente ao ano = juros compostos, `(1 + i)^12 − 1` (`jurosAoAno`). As regras de fluxo usam a média dos últimos 3 meses **fechados** com entradas e
saídas lançadas e só falam com pelo menos 2 deles. O "x" do canto dispensa o conselho até o mês que vem (grava
`id@AAAA-MM` em `perfil.dispensadas`; o `id` puro na lista esconde de vez). Os lançamentos dos meses fechados que caem fora do
ano aberto vêm de `lancsRecentes` em `useDados`.

### 4.10 Visual: ícones, bandeiras, paisagens e Configurações

- **Ícones de categoria** (`components/IconeCategoria.tsx`): cada emoji que o app oferece vira um ícone de traço no estilo do
  app, num quadradinho arredondado na cor da categoria (`Selo`). O emoji continua sendo o que fica salvo; emoji sem desenho
  aparece como emoji.
- **Bandeiras** (`components/Bandeira.tsx`): as 18 moedas têm bandeira desenhada em SVG, redonda (no Windows os emojis de
  bandeira viravam só as letras do país).
- **Paisagens** (`components/Paisagem.tsx`): montanhas, mar, cidade, floresta e dunas, à noite no tema escuro e de dia no
  claro. Usadas no banner da Início, que alterna mensagens (planejar, viagem, destino do dinheiro, reserva, dívidas) a cada 8 s,
  e no cartão de dicas do menu lateral, que estica de logo abaixo do menu até o pé.
- **Configurações** em tela cheia: menu de seções com pílula deslizante (Perfil, Aparência, Painel, Categorias, Dados, Conta) e
  cartões em grade: moedas com bandeira, tema e jeito de ver com miniatura do app, animações com prévia, módulos com
  interruptor e ações grandes. No celular, seções em abas roláveis e grades de duas colunas.
- **Seletor de mês do topo**: o mês é uma pílula sólida da marca, sem brilho.


### 4.11 Cartões de crédito (página redesenhada)

- **Carteira (computador, `components/Carteira3D.tsx`, estilos em `pages/cartoes-pc.css`):** uma carteira de couro escuro
  com costura dourada, feita só com CSS 3D, gradientes e um ruído em SVG (nada de imagem nem biblioteca 3D). Cada cartão
  ativo é desenhado (`CartaoIlustrado`: plástico na cor do cartão, desenho de fundo escolhido pelo nome, chip, aproximação,
  selo do banco `BancoIcone`, monograma em SVG na cor da marca, sem logos reais) e aparece pela fenda de um bolso; no bolso,
  gravados em dourado, o valor da fatura do mês e a situação com um pontinho colorido. A carteira inclina e brilha seguindo
  o ponteiro; passar o ponteiro levanta o cartão da fenda; ao abrir a tela, os cartões descem para dentro dos bolsos.
  Setas para cima/baixo andam entre os cartões. Ao lado (sem cartão escolhido), o **resumo** (`ResumoDosCartoes`): o total
  das faturas do mês com falta pagar, limite livre (de quanto) e em atraso; uma barra dividida na cor de cada cartão (com 2
  ou mais com fatura); a faixa "N faturas venceram sem pagar" com "Resolver no <cartão>" (abre o cartão na aba Fatura); e
  **uma linha por cartão** (selo, situação, fatura do mês, régua do limite com "R$ X livres de R$ Y" e a porcentagem, em
  âmbar a partir de 70% e vermelho a partir de 90%). Clicar na linha tira o cartão da carteira. Arquivados: "Cartões que
  você não usa mais (N)" embaixo da carteira.
- **Visual do banco** (`components/artesDosCartoes.tsx`, `artes-dos-cartoes.css`): Nubank, Itaú, Bradesco, Banco do Brasil
  (Ourocard), Caixa, Santander (Visa Platinum), Inter, C6 Bank, PicPay, Mercado Pago, PagBank, Neon e Next têm o cartão redesenhado como o
  de verdade (fundo, textura, logo do banco dos selos, chip, aproximação, bandeira e o nome da pessoa gravado), num SVG de
  320 × 202 que estica com o plástico. O banco é reconhecido como no selo (`estiloDoBanco` pelo nome do cartão ou do banco
  ligado). A fatura e os dias ficam por cima, onde a arte deixa espaço (tamanhos em `cqw`). Banco que o app não conhece fica
  com o cartão genérico. Aparece na carteira, no cartão grande, na prévia do formulário, em Dinheiro guardado e, no
  celular, em cima do valor de cada página do topo (`PaginaDoHero.visual`). Na carteira, o bolso mostra o nome do cartão.
- **Cartão fora da carteira:** clicar num cartão faz ele sair (sobe da fenda, gira e pousa grande à direita, `sairDaCarteira`)
  e a carteira encolhe para a coluna da esquerda (`moverCarteira`), presa ao rolar; clicar noutro troca (o anterior volta
  para a fenda, `voltarParaCarteira`). "Guardar na carteira" ou Esc devolvem. Só `transform`, `opacity` e `clip-path` com a
  Web Animations API; com Animações: Reduzidas nada voa. Ao lado do cartão grande (que flutua de leve): situação, nome,
  banco e dias, fatura do mês e limite livre, e "Paguei a fatura" (ou "Pagar o resto"), "Nova compra", "Editar",
  "Guardar na carteira". Embaixo, **abas** (a escolhida fica lembrada no aparelho; setas esquerda/direita trocam):
  **Fatura** (faturas que venceram sem pagar e a fatura do mês), **Compras** (as compras da fatura; a compra que acabou de
  ser lançada abre aqui, destacada), **Pagas e renegociadas** (histórico, toque para ajeitar), **Próximas e parceladas** e
  **Limite e caixinha** (`LimitePC`: "Livre para gastar" grande, uma régua do usado, o aviso perto do limite, "De onde vem
  o limite" (do banco e da caixinha, em dourado listrado) e "O que está usando o limite": a fatura do mês, as vencidas e as
  parcelas das próximas faturas, que é o resto do usado; embaixo, a caixinha que vira limite, com "Mudar"/"Somar"; sem
  limite informado, o mesmo convite do celular). No jeito simples, só Fatura e Compras. Abaixo de 1100px de largura, a
  carteira fica em cima.
- **A volta para a carteira** sobe o cartão até a parte de baixo dele passar da boca do bolso, troca de camada ali (fica
  atrás do bolso) e só então desliza para dentro; o movimento e a troca de camada andam na mesma linha do tempo.
- **Celular** (`movel/telas/CartoesMovel.tsx`): continua como está (cartões deslizando de lado e o detalhe embaixo); usa as
  mesmas peças da fatura, do limite e das listas.
- **Detalhe do cartão (as peças, iguais no computador e no celular):** faturas que venceram sem pagar (até 12 meses para
  trás, com "Paguei", "Renegociei" e "Já paguei todas"), fatura do mês (valor que conta, linha do tempo abriu → fecha →
  vence com o "hoje" pulsando, divisão por categoria, ações), anel do limite (usado na cor do cartão; o garantido num arco
  dourado por fora; o usado soma as faturas do mês de hoje em diante e as anteriores ainda não pagas, fechadas ou vencidas,
  como faz o banco), barras das próximas faturas, parceladas com um tracinho por parcela e o histórico das faturas
  resolvidas (toque para ajeitar).
- **Pagar / ajeitar:** dia, valor, banco e juros/multa. Pago depois do vencimento aparece "com N dias de atraso"; os
  juros viram uma saída na categoria de dívidas, no mês do pagamento (`juros_lanc_id`). Ajeitar atualiza, cria ou apaga
  essa saída; desfazer apaga também.
- **Pular compra** (migração 38): o "pula compra" do PicPay e de outros bancos. Na fatura ainda sem pagar, "Pular compra"
  abre a lista das compras dela; as escolhidas vão para a fatura seguinte (`pularParcela`: mês seguinte, no dia do vencimento
  dela). De parcelada, só aquela parcela muda; as outras ficam onde estão. `lancamentos.pulada_de` guarda o vencimento da fatura
  de onde ela saiu da primeira vez: a compra mostra "pulada de novembro" e a fatura antiga, a linha "foi pulada para…", que
  reabre a janela com "Voltar para esta fatura" (`voltarParcela`). Taxa para pular (opcional): uma compra à vista na fatura
  seguinte (`taxaParaPular`), na categoria de dívidas. Não pula para fatura já marcada como paga.
- **Pagar parte e pagar com o cofrinho** (migração 38): no "Paguei a fatura", valor menor do que falta vira um pagamento de
  parte (`faturas_parciais`); a fatura continua em aberto e `Fatura.falta` (valor − `pagoEmParte`) é o que vale no selo
  ("Faltam R$ 400 · vence em 7 dias"), no "Falta pagar", no limite usado, no "Em atraso", no "Para fazer" e na análise. Vencida
  com parte paga continua atrasada pelo resto; coberta pelos pagamentos, não. O pagamento que completa vai para
  `faturas_pagas` como antes (o histórico mostra a soma e "em N pagamentos"). Cada pagamento de parte aparece na fatura (toque
  para ajeitar ou desfazer). "De onde saiu o dinheiro?": da conta (não mexe em saldo, como sempre) ou **do cofrinho**, a
  caixinha do banco: `efeitoNaCaixinha` tira o valor da caixinha no mês do pagamento (`ajustarCaixinha` no `Ctx`, mesma fila dos
  lançamentos guardados), e com o limite garantido ligado à caixinha o limite diminui junto, como no PicPay. `saldo_mexido`
  diz se o app mexeu mesmo (mês que ainda não chegou não muda), para ajeitar e desfazer devolverem só o que foi tirado. Na
  previsão da Início (`previsaoDoAno`, `diaADiaDoMes`), o que foi pago em parte sai do "vem aí" e entra no "já saiu", no mês da
  fatura. Sem a migração, nada disso aparece e pagar continua marcando a fatura como paga. Teste de ponta a ponta:
  `scripts/app-de-demonstracao/testar-pular-e-pagar-parte.cjs`.
- **Compra que outra pessoa paga** (migração 39): a assinatura que está no seu cartão, mas quem paga é a sua mãe. No formulário
  da compra (nova, ou uma parcela aberta para editar), "Quem paga esta compra? Eu | Outra pessoa" com o nome (sugere os nomes
  já usados). `lancamentos.pago_por` guarda o nome em todas as parcelas (editar uma muda a compra inteira, `atualizarCompra`).
  A compra continua na fatura, no limite e no "Falta pagar" (é o que o banco cobra), mas `contaNasSaidas` a tira dos gastos:
  saídas do mês, categorias, previsão, sobra que passa de um mês para o outro, conselhos e Consultor. O dinheiro que a pessoa
  te passa não precisa ser lançado como entrada (os dois se anulam). Na fatura: "Mãe paga R$ 19,90 desta fatura. Seu gasto:
  R$ 680,10"; na compra, "paga por Mãe". Sem a migração, o campo não aparece.
- **Estorno** (migração 40, `lib/estorno.ts`): ao abrir uma saída (compra no cartão ou gasto comum), "Foi estornada" no
  alto do formulário pergunta quanto voltou (já vem com tudo; "Metade" e qualquer valor até o da compra) e o dia. Guardado
  assim: `valor` vira o que ainda conta (0 no estorno total) e `estorno_valor`/`estornado_em` guardam o que voltou, então
  fatura, limite, gastos, categorias, previsão e saldo já tiram o estorno sem mudar nenhuma conta. Compra no cartão: vale
  para a compra inteira (todas as parcelas, de qualquer ano), cada parcela devolve a sua parte (`planoDoEstorno`). Na lista,
  a estornada fica riscada com o valor de antes e "estornada"; a de parte mostra o que conta, o de antes riscado e "estorno de
  R$ X". Estornada inteira não se edita (Salvar desligado): "Desfazer estorno" devolve o valor de antes. Fatura já paga que
  perde uma compra mostra o aviso de sempre ("Você pagou R$ X; depois disso a fatura mudou"). Sem a migração, o botão não
  aparece (`useSemEstorno`). Teste: `scripts/app-de-demonstracao/testar-estorno.cjs`.
- **Renegociar:** o banco parcelou a fatura. Cria uma dívida (total do acordo, parcelas) e marca a fatura como
  `renegociada`. As compras dela saem das saídas do mês (`contaNasSaidas`, aplicado em `Painel` antes de `resumoMes`), e o
  que passa a contar é cada parcela paga da dívida: nada conta duas vezes. Também saem do total de faturas e do "falta
  pagar". Desfazer devolve as compras e apaga a dívida se nenhuma parcela foi paga.
- **Limite garantido:** dinheiro numa caixinha que vira limite. Valor fixo, ou ligado à caixinha do banco do cartão
  (tela Dinheiro guardado, valor de hoje). Limite total = limite do banco + garantido.
- **Conferir o limite com o banco** (migração 50): no cartão ligado à caixinha do banco, "Conferir o limite com o banco"
  pede o limite máximo que o banco mostra (e confirma o aprovado, sem o cofrinho). `aprenderFator` (`lib/cartoes.ts`)
  descobre quanto cada real da caixinha vale de limite (`garantia_fator`; no PicPay, R$ 50 viram R$ 55): primeiro a regra
  que o cartão já usa, depois uma redonda (100%, 105%, 110%…) que chega a menos de R$ 1 do número do banco (eles
  arredondam na tela), senão a conta crua; número que não fecha não é gravado. Garantido = caixinha × fator. Se o banco
  parar de dar o bônus, a próxima conferência volta a 100%. **Lembrete** (`lembreteDoLimite`): depois de 2 depósitos na
  caixinha desde a última conferência (1, se nunca conferiu, nos últimos 30 dias), o limite mostra "Confira o limite no
  {banco}"; "Agora não" esconde até o próximo depósito (no aparelho). Sem a migração, a caixinha vale um para um e o
  botão não aparece.
- **Sem a migração 9** (`supabase/migracao-09-cartoes-extras.sql`), a página funciona como antes e mostra um aviso;
  renegociar, juros e limite garantido ficam desligados e os campos novos não são gravados.
- **Alerta:** fatura vencida sem pagar entra nas dicas do menu lateral ("Resolver").
- **Compras no cartão moram aqui, não em Lançamentos.** Cada parcela é uma saída com `cartao_id`; `ehCompraNoCartao`
  (`lib/cartoes.ts`) as reconhece. "Compras desta fatura" lista a fatura do mês aberto (com o total ao lado) e "Nova
  compra" lança no cartão. A busca do topo, quando alguém digita nela, abre **Resultado da busca nos cartões** (todos os
  cartões e meses). Lançar a compra pela tela Lançamentos (forma "Crédito") também vale: ao **fechar** o formulário
  (com "Salvar e lançar outro" ele fica aberto), o painel leva para Cartões, no cartão e no mês da fatura em que a compra
  caiu (`cartaoAberto`, `compraDestacada` no `Ctx`); quando a compra aparece na fatura (a gravação pode demorar), a tela
  rola até ela uma vez e a destaca por alguns segundos. Se a gravação falhar, o formulário continua aberto e nada redireciona. Só no cartão existe
  esse tipo de lançamento: compra no cartão é sempre saída.

### 4.12 Foto de perfil

Configurações → Perfil: a foto escolhida é recortada no quadrado do meio e reduzida no aparelho (192 px, JPEG) e aparece
no avatar do topo e das Configurações. Fica guardada neste aparelho e, com a migração 9 (`perfis.foto`), também no banco.

### 4.13 Dívidas: "Eu devo" e "Me devem"

- **O cartão de cada dívida é montado para ela** (desde 19/11/2026, computador, jeitos equilibrado e detalhado). O topo
  (quem, nome, estado) e o botão de pagar não mudam; o miolo sai do compositor `lib/cartaoDaDivida.ts`, na ideia do
  compositor do Consultor (`lib/composicao.ts`): `tracosDe` lê a dívida (parcelas, data, atraso, juros do contrato, juros de
  atraso, partes, empréstimo com valor recebido, quitação) e `montarCartao` escolhe, por nota de aptidão, **um destaque**
  ao lado do valor — `dias` de atraso (vencida sem nada pago: um anel em 0% não diz nada), `fatias` (anel com uma fatia por
  parcela, até 24), `folhinha` (valor único com data, no prazo), `taxa` (juros do contrato de 8% ao mês ou mais), `anel` (%
  pago) ou `festa` (quitada) — e **as peças** do miolo, das mais aptas para as menos, até 4 unidades de espaço, sem duas da
  mesma família e sem repetir o destaque: `atraso`, `proxima`, `livre` (sem data), `parcelas` (tracinhos com legenda),
  `barra`, `chegada` (termina em…), `crescendo` (juros do atraso, barrinhas subindo), `jurosContrato` (hoje × em 1 mês),
  `emprestimo` (recebeu × devolve) e `partes`. O "Conferi com o banco" aparece quando há juros de atraso estimados. Desenho
  das peças: `components/CartaoDaDivida.tsx` + `cartao-divida.css`. Testes: `scripts/painel/casos.ts` ("dívida: cada tipo
  ganha o destaque…"). O celular continua com o cartão dele (`src/movel/telas/DividasMovel.tsx`).

- **Dois lados, um jeito só.** A página tem a chave **Eu devo | Me devem**. "Me devem" é o mesmo modelo de dívida com
  `sentido = 'me_devem'` (venda parcelada, empréstimo que você fez). Pagar o que você deve é uma **saída** ligada pelo
  `divida_id`; receber de quem te deve é uma **entrada** ligada do mesmo jeito: os dois abatem do que falta.
  O que te devem fica fora de `r.divida` e dos indicadores do mês (`Painel` separa `situacao` de `aReceber`).
- **Calendário de parcelas** (`calendarioDe`): com `inicio` (vencimento da 1ª), cada parcela vence no mesmo dia dos meses
  seguintes. O total pago (maior saldo − o que falta) cobre as parcelas da mais antiga para a mais nova: pagou metade, a
  parcela fica **pela metade**; pulou uma, ela fica **atrasada** quando vence; pagou a mais, adianta as próximas. Sem
  parcela fixa, `inicio` é a data combinada. O formulário pergunta "a próxima vence em" e calcula `inicio`
  (`inicioPelaProxima`). Dívida antiga sem data mostra "Quando vence a próxima?" na ficha.
- **Pagamento de antes do começo** (`saldoEm`, `nasceuInteira` em `lib/dividas.ts`): o saldo desconta os pagamentos feitos
  a partir do saldo informado mais recente; os de antes já estão nele. A exceção é a **dívida cadastrada inteira** (o primeiro
  saldo é parcela × total de parcelas: nada tinha sido pago): nela todo pagamento abate, até o feito antes do "Quando
  começou?" (a 1ª parcela paga adiantada). Antes disso, um cliente cadastrou um financiamento de 48 parcelas com o começo no
  dia da 1ª (27/11), pagou no dia 23 e o pagamento não contava: o saldo não caía e a 1ª aparecia atrasada. O aviso "esta
  dívida começou depois deste lançamento" só aparece quando o pagamento de fato fica de fora. Editar a dívida só grava um
  saldo novo se "Quantas faltam" mudou o que falta (redigitar o mesmo número gravava um saldo de hoje que engolia os
  pagamentos e virava "ajuste de saldo"). Teste: `scripts/app-de-demonstracao/testar-divida-paga-antes.cjs`.
- **Um botão por dívida:** "Pagar R$ X" / "Receber R$ X" já sugere o atrasado (ou a próxima parcela); o valor pode ser
  trocado. Sem parcela nem data, o valor fica em branco ("Lançar pagamento").
- **Visual:** cartão por dívida com o selo de quem (banco conhecido vira `BancoIcone`; pessoa vira as iniciais num
  círculo colorido), anel do quanto já foi pago, um tracinho por parcela (verde paga, vermelho atrasada, metade pintada
  quando parcial) e a próxima data. Em cima: anel do total já pago com "livre em" e as barras dos próximos 12 meses
  (`projecaoMensal`). A ficha (toque no cartão) mostra cada parcela e os pagamentos/recebimentos (toque para editar).
- **Recebe todo mês** (aluguel, mesada): não é dívida, é conta fixa de entrada em Contas do mês. Em "Me devem" elas
  aparecem com o botão "Recebi", e um atalho leva para cadastrar.
- **Alertas:** parcelas atrasadas (suas e de quem te deve) entram nas dicas do menu lateral.
- **Na Início:** o bloco Dívidas termina com a linha **A receber** (quanto falta receber, quantos em aberto e o que já
  venceu); tocar nela abre a página Dívidas já em "Me devem" (`pedirLadoDividas`).
- **Sem a migração 10** (`supabase/migracao-10-dividas-e-a-receber.sql`) a página funciona só com "Eu devo", sem pessoa e
  sem calendário, e mostra o aviso.
- **Juros por mês** (opcional, só "Eu devo"): o formulário pergunta "Juros por mês (%)" com uma ajuda leiga e mostra o
  equivalente ao ano ("2,5% ao mês ≈ 34% ao ano"); aceita vírgula. O cartão e a ficha mostram a taxa discretamente ao lado do
  banco ("Banco Itaú · parcela 10 de 48 · 1,8% ao mês"). Os conselhos que usam isso estão na seção do menu lateral. Sem a
  migração 19 (`supabase/migracao-19-juros-das-dividas.sql`) o campo some e nada mais muda. O `FormDivida` só mostra o campo
  quando recebe `semJuros={c.d.dividasSemJuros}`.
- A renegociação de fatura do cartão cria a dívida já com o banco, o total de parcelas e o vencimento da 1ª parcela.
- **Partes da dívida (mini-dívidas)**: uma dívida pode ser feita de várias partes, cada uma com as suas parcelas de valores e
  datas diferentes (o crédito de uma loja com várias compras parceladas: mouse 5x, microfone 6x, cabo 6x). Tabela
  `divida_partes` (migração 21), uma linha por parcela de cada parte (`nome`, `valor`, `vencimento`, `parcela`, `parcelas`);
  `useDados` junta as partes em `divida.partes`. Com partes, `calendarioDe` monta o calendário delas: uma parcela por **dia
  de vencimento**, que soma as partes daquele dia (`ParcelaDivida.partes`), e o que foi pago cobre os dias do mais antigo
  para o mais novo, como nas outras. Por isso atraso, botão "Pagar", Início, "Para fazer", Consultor e o planejador de
  pagamentos já enxergam as partes sem mudar nada. O **saldo** continua em `divida_saldos`: ao acrescentar, corrigir ou
  apagar partes (`addPartes`, `updParte`, `delPartes`), o saldo acompanha a diferença da soma (`ajustarValorDivida`); dívida
  sem saldo nasce com a soma, no dia mais cedo entre hoje e o primeiro vencimento. Na ficha, **Do que é feita**
  (`PartesDaDivida`) lista cada parte com o total e, aberta, as parcelas com a situação do dia em que vencem; o lápis corrige
  valor e data de uma parcela (o credor costuma somar juros e multa) e "Adicionar parte" pede o nome, o valor de cada
  parcela, o vencimento da primeira que falta e "da parcela X até a Y" (`gerarParcelasDaParte`), mostrando antes o que vai
  criar. No calendário da ficha, dívida com partes mostra o dia ("2 de mar"), não só o mês. Sem a migração 21, a ficha
  mostra o aviso e o resto funciona como antes (`partesSemTabela`).
- **Juros de atraso (a dívida cresce sozinha)**: com a migração 22 (`supabase/migracao-22-juros-de-atraso.sql`), cada
  dívida "Eu devo" pode ter a regra do credor para o atraso: `atraso_juros_mes` (% ao mês no atraso, diferente de
  `juros_mes`, que é o do contrato), `atraso_tipo` (`simples` ou `composto`), `atraso_multa` (% uma vez, padrão 2),
  `atraso_base` (`parcela`: cada parcela atrasada cresce; `saldo`: o saldo inteiro cresce, como num cartão) e
  `conferido_em` (dia em que os valores batiam com o banco). Em `divida_partes`, `valor_original` é o valor da parcela no
  contrato, base dos juros simples.
  - **Motor**: `jurosDoAtraso(s, cal, hoje)` em `lib/jurosAtraso.ts` (função pura, data injetada). Só parcela atrasada e com
    algo faltando cresce; cada uma conta a partir de `max(conferido_em, vencimento)`; a multa entra uma vez na parcela que
    venceu no dia da conferência ou depois; simples = `base × taxa/30 × dias` (base = `valor_original` proporcional ao que
    falta); composto = `falta × ((1 + taxa)^(dias/30) − 1)`; base `saldo` aplica sobre o `restante` desde a primeira parcela
    atrasada. Devolve o total, o detalhe por parcela (`porParcela`) e por parte (`porParte`) e quanto cresce por dia.
  - **Onde entra**: `situacaoDividas(…, hoje)` não muda `restante` (é o valor registrado, que o pagamento cobre parcela por
    parcela). Só no mês que contém hoje, acrescenta `jurosAtraso`, `restanteHoje = restante + jurosAtraso` e `atraso` (o
    detalhe). Meses passados ficam como foram registrados. "Quanto deve agora" usa `restanteHoje`: KPIs da página, `r.divida`
    do resumo (e a origem "juros do atraso (estimado)" no gráfico), Início, "Para fazer", Consultor e planejador. O custo do
    atraso usa `jurosQuePesam(s)`: o juro do atraso quando a dívida está atrasada e tem a regra, senão `juros_mes`.
  - **Telas**: cartão e ficha mostram "falta pagar hoje", o selo "com juros, estimado" e "cresce ~R$ X por dia"; o
    calendário mostra cada parcela atrasada com os juros ("atrasada, com juros"); "Do que é feita" mostra o valor de hoje com
    o registrado riscado. O botão "Pagar" sugere o atrasado com juros (`sugeridoParaPagar`).
  - **Conferi com o banco** (`ConferirComBanco`, `conferirDivida` em `useDados`): pede "Quanto o banco mostra hoje?", já com o
    estimado. Com partes, a diferença é repartida entre as parcelas atrasadas pelo juro estimado de cada uma (`updPartes`, um
    acerto de saldo só) e o valor antigo vira `valor_original` se estiver vazio; sem partes, vira um ajuste de saldo no dia.
    Nos dois casos `conferido_em = hoje`.
  - **Pagamento com juros** (`salvarLancamento` no Painel): antes de gravar o pagamento de uma dívida com juros estimados, os
    juros até o dia do pagamento viram valor real. Com partes, entram nas parcelas (como no "Conferi"); com parcela fixa (o
    calendário não tem onde guardar juros de uma parcela), os juros pagos viram uma saída à parte ("Juros do atraso –
    Dívida", sem dívida ligada, como os juros de fatura) e só o resto abate a dívida.
  - **Por dia e em reais** (migração 36, `supabase/migracao-36-juros-por-dia-e-valor-recebido.sql`): `atraso_periodo` diz se
    `atraso_juros_mes` vale por mês (`mes`, o de sempre, 30 dias) ou por dia (`dia`: simples = `base × taxa × dias`; composto =
    `falta × ((1 + taxa)^dias − 1)`). `atraso_reais_dia` é um valor fixo por dia de atraso ("R$ 20 por dia"), cobrado uma vez
    por dia para a dívida (não por parcela), desde a parcela atrasada mais antiga (ou da conferência, se depois), repartido
    entre as atrasadas pelo que falta de cada uma; aí `atraso_juros_mes` = 0. `jurosQuePesam` converte os dois para % ao mês
    (30 dias; o valor fixo como parte do que falta), para os conselhos compararem com as outras dívidas.
- **Em espera** (migração 45, `dividas.em_espera`): a dívida que a pessoa não vai pagar agora. Ela continua existindo,
  correndo juros, e dá para pagar e conferir com o banco. Mas fica fora de `situacao` (o Painel separa `dividasAtivas`, de
  onde saem os números do mês, `r.divida`, os gráficos, a Início, o "Para fazer" e os widgets), do consultor, do
  conselheiro e dos sinais (`analisar`, `conselhosDe` e `sinaisDe` filtram `em_espera`; os lançamentos ligados a ela
  continuam sendo reconhecidos como empréstimo ou pagamento). A página Dívidas mostra o que se deve nas **ativas**, a
  pílula **Total geral, com as em espera** e a seção **Em espera** à parte (`c.emEspera`); no celular, o mesmo no topo e
  num cartão. A ficha tem **Pôr em espera** / **Voltar a contar**. Sem a migração, a opção não aparece. Teste:
  `scripts/app-de-demonstracao/testar-dividas-em-espera.cjs`.
- **Juros já combinados no empréstimo** (migração 36): `valor_recebido` é quanto a pessoa recebeu de fato (ou o preço à
  vista; em "me devem", quanto emprestou). Pegou R$ 250 e devolve R$ 270: a dívida vale 270 e os R$ 20 são juros.
  `jurosEmbutidos` (`lib/dividas.ts`) dá os juros, a parte sobre o recebido e, com prazo, o custo em % ao mês: em parcelas, a
  taxa da tabela Price (parcelas a partir de um mês depois); de uma vez, `(total ÷ recebido)^(30 ÷ dias) − 1`, com os dias de
  "Quando começou?" até "Combinado para". Esse % ao mês é gravado em `juros_mes` (até 100, o limite da coluna) para os
  conselhos de juros funcionarem. A ficha mostra "Você recebeu R$ 250 e vai devolver R$ 270: R$ 20 de juros (8%)".
- **Formulário** (`FormDivida`): um bloco **Juros** com duas perguntas, para os campos não se embaralharem.
  1. *Tem juros no que você paga?* (em "me devem": *Você cobrou juros?*): **Sem juros** (também serve para "não sei"),
     **Sei quanto recebi** (o valor recebido, com a conta dos juros e o % ao mês na hora) ou **Sei a taxa** (juros por mês,
     com o equivalente ao ano). Ao editar, abre no que a dívida tem (`valor_recebido` → recebi; `juros_mes` → taxa).
  2. *Se atrasar, a dívida aumenta?* (só "Eu devo"): **Não, nada muda** ou **Sim, cobra juros**. Com juros: *Como é
     cobrado* (% ao mês, % ao dia ou R$ por dia), o valor, a multa (opcional, em branco = 0; "Banco costuma cobrar 2%") e um
     exemplo calculado ("R$ 100 atrasados há 10 dias viram R$ 300"). "Como cresce", "Cresce sobre" e "Os juros contam desde"
     (`conferido_em`, abre com hoje) ficam em **Ajustes avançados**, fechado, com o resumo do que está escolhido.
  As flags `semJuros`, `semAtraso` e `semCusto` (`dividasSemJuros`, `dividasSemAtraso`, `dividasSemCusto` de `useDados`)
  escondem o que a migração 19, 22 ou 36 ainda não criou; sem a 36 somem "Sei quanto recebi", "% ao dia" e "R$ por dia".

### 4.14 Metas (potes)

- Cada meta é um **pote de vidro** (`PoteMeta`, SVG) que enche com a cor da meta até o progresso: ao aparecer o líquido
  sobe do fundo, a superfície tem uma onda lenta, os marcos de 25/50/75% acendem na lateral e, batida, sobem bolhas.
- Topo: anel do total guardado em todas as metas (com o que falta, quanto guardar por mês e quantas foram batidas) e o
  cartão **"Sobrou R$ X em <mês>: guardar numa meta?"** (sobra do mês aberto, `r.fluxo`), com um atalho por meta que já
  abre o "Guardar" com o valor. Sem sobra, uma dica de quanto guardar por mês.
- Selo de cada meta: No ritmo, Abaixo do ritmo, Prazo passou, Sem prazo, Começando, Batida.
- Ficha (toque no cartão): números, dicas de prazo/ritmo, a linha do que foi guardado mês a mês com o alvo tracejado e o
  histórico (cada registro pode ser excluído).
- Guardar/Retirar: atalhos "+R$ 50/100/200" (somam ao valor digitado), "Do mês", "A sobra" e "O que falta".

### 4.15 Dinheiro guardado

- **Tudo o que você tem:** bancos + investimentos + outras moedas (convertidas), com a comparação com o mês anterior, a
  minilinha dos últimos meses e a barra de composição (conta corrente, caixinha, reserva, investimentos, moedas).
- **Reserva de emergência:** quantos meses de gastos cobre o que está marcado como reserva nos bancos, num anel com o
  ideal de 6 meses; abaixo disso, atalho para criar a meta. O gasto de um mês é `gastoMensalMedio` (`lib/conselheiro.ts`):
  a média dos últimos 3 meses fechados com entrada e saída, a mesma régua do Consultor e das Metas. O Consultor chama de
  **Dinheiro para imprevistos** a conta dele, que soma bancos e investimentos (ou a meta de reserva).
- **No alto:** "Guardar dinheiro" (abre a janela de guardar, escolhendo o banco) e "Adicionar banco"; logo abaixo, três
  números: **Dá para tirar hoje**, **Preso agora** (só quando há) e **Rende por mês** (só quando alguma caixinha rende).
- **Bancos** em cartões (o principal, com estrela, vem primeiro): o guardado, a barrinha conta/caixinha/reserva, cada lugar
  com o nome que a pessoa deu e quanto rende ("115% do CDI", "≈ 0,9% ao mês (aprendido)"), o aviso "caixinha vira limite
  no …" e entrou/Guardar/saiu. Lugar sem saldo e sem configuração não aparece no cartão. Cartão estreito (4 bancos por
  linha) põe o Guardar embaixo de entrou/saiu, para o valor não sair do cartão (container query em `guardado.css`).
- **Detalhe do banco:** os números (guardado, dá para tirar, rende por mês, entrou, saiu); um cartão por lugar (conta,
  caixinha, reserva) com o saldo, o que está preso e até quando, quanto rende, "Rendeu uns R$ X desde …" com "Somar ao
  saldo", a data da última conferência e os botões **Guardar**, **Resgatar** e **Conferir** (na conta: "Conferir saldo" e
  "Guardar daqui"); a engrenagem abre **Configurar** (nome, quanto rende, se dá para tirar). Embaixo, "Guardado e resgatado
  no mês", os cartões de crédito do banco e os lançamentos.
- **Guardar e resgatar viram lançamento** (`moverGuardado` no Painel): guardar é uma saída da conta escolhida com
  `guardado_banco_id`/`guardado_tipo` e `guardado_saldo` (desconta da conta e soma no lugar, migração 23); resgatar é uma
  entrada (tira do lugar e devolve à conta). Nenhum dos dois conta como gasto ou renda (`lib/guardado.ts`, `periodo.ts`: o
  "Guardou" do mês desconta os resgates; o Cairo trata como `transferencia_propria`). A conta de onde sai é opcional: "De
  nenhuma" só soma no lugar (dinheiro que estava fora do app). Por padrão sai da conta do próprio banco ou do principal.
  Em Lançamentos, o resgate tem a etiqueta "Resgatado".
- **Configurar o lugar** (`bancos.cofres`, migração 53; sem ela, fica no aparelho em `opuscash-cofres-<usuário>` e sobe
  sozinho quando a coluna existir): nome; **quanto tem aqui** (acerta o saldo à mão, sem lançamento, para quem guardou ou
  tirou sem lançar; as conferências de antes saem e o app recomeça a aprender daí); **quanto rende** — "Não sei: o app aprende", "Uma porcentagem do CDI" (o app busca
  o CDI diário no Banco Central, `useIndices`), "Uma taxa ao mês", "Uma taxa ao ano" ou "Não rende"; **dá para tirar** —
  tudo, só uma parte (quanto está preso) ou nada até uma data. A caixinha que garante limite de cartão (PicPay: o cofrinho
  do cartão só libera depois da fatura paga) fica presa, sem a pessoa dizer, na parte que o cartão usa além do limite
  aprovado (`segurandoPeloCartao`).
- **Conferir com o banco:** a pessoa digita o que o app do banco mostra hoje (o campo já vem com o rendimento estimado). O
  valor vira o saldo do mês e, sendo o de hoje, uma conferência (até 24 por lugar). Entre duas conferências, o que mudou
  além dos lançamentos é o que rendeu: o Cairo aprende a taxa (`aprendizado/rendimento.ts`, contrato 1.2) e diz quanta
  confiança tem; conferência que não fecha (dinheiro sem lançamento) fica de fora e é avisada.
- **Caixinhas criadas pela pessoa** (pedido do dono em 19/12/2026): além da conta, da caixinha e da reserva, cada banco tem
  quantas caixinhas a pessoa quiser ("Pedido de namoro", "Viagem de julho"). O cartão tracejado **Nova caixinha**, no fim
  dos lugares do banco, abre o Configurar pedindo o nome (obrigatório), o que já tem e quanto rende. O id é `cx-` + o
  instante em base 36 + 2 letras (`novoIdDeCaixinha`, `lib/types.ts`): ordena pela criação e não muda. Saldo em
  `meses.caixa[banco]['cx-…']`, configuração em `bancos.cofres['cx-…']` e lançamento com `guardado_tipo = 'cx-…'` (migração
  **54** afrouxa a regra dessa coluna). Contam em tudo como caixinha (totais por tipo, reserva, Cairo: `grupoDoLugar`), com
  cor própria tirada do id (`corDoLugar`). `lugaresDoBanco` dá a lista: os três de sempre e as criadas que têm configuração
  ou dinheiro no mês. **Apagar a caixinha** só com o saldo zerado (resgate ou passe antes); os lançamentos dela ficam. O
  nome dela numa descrição de guardar ("Guardei no Nubank (viagem)") escolhe ela (`guardadoPelaDescricao`).
- **Banco principal** (`bancos.principal`, migração 53; um por pessoa): estrela no cartão do banco e em Editar banco ("É o
  banco que eu mais uso"). Lançamento novo já vem com ele marcado (o costume da descrição ou o banco escrito nela vencem);
  compra no crédito continua perguntando o cartão.
- **Cairo e Kairo:** `lib/caixinhas.ts` monta os lugares (`guardadosBrutos`) e o Cairo devolve `analise.cairo.guardado`: a
  reserva de emergência desconta o que a pessoa disse estar preso, o planejador conta só o que dá para tirar e o Kairo
  comenta o rendimento, o dinheiro preso pelo cartão e a conferência esquecida. Teste:
  `node scripts/app-de-demonstracao/testar-guardado.cjs` (computador, caixinhas criadas, computador sem a migração 53 e
  celular).
- Investimentos com a minilinha da evolução; outras moedas com as bandeiras em SVG e o valor convertido.
- Investimentos passam a valer de um mês para o outro até serem atualizados (como caixa e moedas, em `mesEfetivo`):
  sem isso, o patrimônio parecia cair a zero em todo mês novo.

### 4.15.1 Saldo de um mês para o outro (`lib/saldoCorrido.ts`, migração 27)

O quadro do mês ("Entrou, Saiu, Sobrou") conta só o próprio mês. Quem quer ver o dinheiro passando de um mês para o outro,
como numa poupança, informa **uma vez** quanto tinha no começo de um mês (`SaldoInicial`: `valor`, que pode ser negativo, e
`mes` "AAAA-MM", em `perfis.saldo_inicial`; sem a migração, só no aparelho). Não vira lançamento (o "Entrou" do primeiro mês
continua limpo) e **não mexe no saldo dos bancos** de Dinheiro guardado: é um número à parte, calculado.

- **A conta** (`saldosDoAno`): cada mês começa com o fim do anterior e soma o mesmo "Sobrou/Faltou" do quadro, o que já
  entrou menos o que já saiu (`previsaoDoAno`, sem o dinheiro só guardado nem compras de fatura renegociada). Meses que
  passaram contam só o que aconteceu (conta não paga não entra). No mês de hoje: "Saldo até hoje" e, no modo "O que vem
  aí", "Vai ficar no fim de …" com as contas e a fatura que ainda vêm; o mês seguinte começa desse previsto. Mês futuro só
  aparece no modo "O que vem aí". Antes do mês de partida, nada.
- **Anos anteriores ao aberto:** `useDados` lê só `ano, mes, tipo, valor, cartao_id, guardado_banco_id` dos anos entre a
  partida e o aberto (`lancsAntesDoAno`) e `sobrasPorMes` soma com a mesma regra.
- **Onde aparece:** no painel do mês do gráfico "Mês a mês" (Início detalhada e Resumo do ano): "Você tinha no começo"
  (no primeiro mês, tocar abre o formulário) ou "Veio de …", e "Saldo no fim de …". Sem ponto de partida, o painel mostra
  o convite "Ver o saldo de um mês para o outro". No Resumo do ano, a linha "Acumulado no ano" (que parte do zero) vira
  "Saldo no fim do mês". Em Configurações → Painel, "Saldo de um mês para o outro" informa ou muda o ponto de partida.
- Só na moeda principal. Se a pessoa esquecer de lançar algo, o saldo do app se afasta do banco: o "acertar com o banco"
  fica para depois.

### 4.16 Lançamentos

Duas colunas no computador. A lista com selos redondos saiu; cada lançamento agora é um **cartão**.

- **Coluna da esquerda** (presa ao rolar): no alto o **calendário do mês** (cada dia pinta mais forte quanto mais saiu
  nele, com um pontinho verde quando entrou dinheiro; tocar num dia mostra só ele, tocar de novo volta; o "dia que mais
  saiu" no cabeçalho). Embaixo, **Para onde foi** (ou **De onde veio** com o filtro Entradas): as categorias em barras,
  da maior para a menor, com valor e %; tocar filtra a categoria e apaga as outras. Mostra 5 e "Ver todas as N".
- **Coluna da direita**: o **resumo** (Entrou / Saiu / Sobrou lado a lado, com a régua "Saiu 88% do que entrou"), a
  **barra de filtros** (busca, tipo, ordem **Por dia** ou **Maiores**, e banco e forma de pagamento em listas de escolha
  em vez de fileiras de botões) e os lançamentos.
- **Linha do tempo**: cada dia tem o quadradinho da data preso à esquerda, ligado aos outros por um fio (tocar nele filtra
  o dia), o nome do dia ("Hoje"/"Ontem"), quantos lançamentos e o saldo; ao lado, os cartões do dia em grade.
- **Cartão do lançamento** (`CartaoLancamento`, só nesta página): uma faixa na cor da categoria, o nome da categoria em
  cima na mesma cor (sem ícone), a descrição, o valor grande e etiquetas em texto: banco (com o pontinho da cor dele),
  "Cartão Nubank", "Parcela 2 de 6", a forma, "Pagamento de dívida" / "Recebido de quem devia" e "Todo mês".
- Tablet: o resumo vai para o topo e o calendário e as categorias ficam lado a lado embaixo dele. Celular: tudo em uma
  coluna (resumo, calendário, categorias, filtros, lista) e o cartão fica numa linha só, com o valor à direita.
- `ItemLancamento` (lista com selo e etiquetas) continua na Início e no Dinheiro guardado.
- **Formulário de lançamento** (`FormLancamento` em `components/Formularios.tsx`, estilos em `components/lancamento.css`;
  desde 12/12/2026). O que a pessoa escreve fica junto do valor: no computador, a coluna da esquerda tem Saída/Entrada,
  a categoria, o valor, "Os de sempre", a descrição e a data, e a da direita só as escolhas (como pagou, banco,
  categoria), em botões baixos com ícone e nome lado a lado (antes eram ladrilhos altos: o formulário do celular passava de
  duas telas de altura; agora tem cerca de uma e meia, e no computador cabe sem rolar). Os campos da coluna da
  esquerda pertencem ao formulário pelo atributo `form` (Enter na descrição salva). O que poucas vezes vale (conta do mês,
  pagar fatura/dívida/empréstimo, dinheiro guardado) fica em **"Mais opções"**, fechado; abre sozinho quando o app
  preenche algo ali (pela descrição, ao editar ou ao escrever "fatura") e, depois de mexer dentro, não fecha sozinho.
  **O costume de cada descrição** (`lib/costume.ts`, puro): ao digitar "Uber", a forma de pagamento, o cartão, o banco e a
  categoria vêm de como a pessoa costuma lançar essa descrição, não mais da "última vez" na ordem da lista. Era um erro:
  a lista vem ordenada pela `data`, e a compra no cartão tem a `data` do vencimento da fatura (no futuro), então uma única
  corrida no crédito ficava sempre "por último" e o Uber pago sempre no Pix abria no cartão (e, salvo sem perceber, o erro
  se alimentava). Agora: cada vez conta no dia em que foi feita (`data_compra`), a compra parcelada conta uma vez, valem
  as últimas 10 com mais peso para as recentes (o hábito novo pega em poucas vezes), nada de mais de um ano antes da
  última vez, e o **crédito só é sugerido quando é a maioria** (errar para o cartão custa mais: a compra vai para a
  fatura). O banco é o mais usado com aquela forma. O que está escrito vale mais que o costume ("Uber débito", "(Next)").
  O histórico é o do ano aberto, o dos meses recentes de outros anos e as compras no cartão de todos os anos
  (`historicoParaAprender`), então em janeiro dezembro ainda ensina. Embaixo da descrição, uma linha diz de onde veio:
  "Como você costuma lançar: Pix · Transporte · Itaú". Trocar para Entrada depois de digitar preenche com o costume da
  entrada. Testes: `node scripts/painel/testar.mjs` (casos "costume:") e
  `node scripts/app-de-demonstracao/testar-lancamento.cjs`.
- **Saída que é dinheiro guardado** (migração 23; `ehGuardado`, `efeitosNoSaldo` e `guardadoPelaDescricao` em
  `lib/guardado.ts`): na saída, "Foi guardar dinheiro?" liga o lançamento a um banco de destino (`guardado_banco_id`) e ao
  lugar onde fica (`guardado_tipo`: conta, caixinha = porquinho ou reserva). Digitar "Porquinho PicPay" (ou repetir uma
  descrição já usada assim) já preenche. Essa saída **não é gasto**: `Painel` a tira de `lancsContados` (resumo do mês,
  previsão, dia a dia); o conselheiro e o consultor a recebem e a reconhecem (`ehGuardado`), para contar quanto foi guardado;
  e só `lancsComGuardados` (`lancsMesComGuardados`/`lancsAnoComGuardados` no
  `Ctx`) a mostra na lista de Lançamentos, onde as somas, o calendário, as categorias e o saldo do dia a ignoram. O card
  mostra "Guardado em PicPay (caixinha)" com o valor em azul.
- **Saldos acertados sozinhos:** com "Acertar os saldos sozinho" ligado (padrão), `ajustarSaldos` (`Painel`) soma o valor
  no tipo de saldo do banco de destino e tira da **conta corrente** do banco de origem (`banco_id`), no mês do lançamento,
  gravando o mês com `salvarMes` (o que o mês herdou passa a ser dele). Os meses são refeitos em ordem, um sobre o
  resultado do outro (`ajustarMeses`, `lib/guardado.ts`): mudar a data do lançamento para um mês que herda do mês antigo
  não conta duas vezes. As gravações ficam numa fila (uma por vez) e, se gravar o saldo falhar, o lançamento é salvo com
  `guardado_saldo` falso e o app avisa. `guardado_saldo` marca que o app mexeu, para
  editar e apagar desfazerem exatamente isso (desfaz o antes e aplica o depois no mesmo `salvarMes`). A prévia do
  formulário mostra o antes e o depois de cada saldo e, quando o banco de destino tem um cartão com limite garantido pela
  caixinha, quanto o limite sobe. Mês que ainda não chegou não mexe em saldo (lá o saldo é desconhecido, não zero). Quem
  já digitou o saldo à mão desliga a opção para não somar duas vezes. Sem a migração, a gravação falha com um aviso e nada
  muda (nem o saldo).
- **Sem as compras no cartão de cartões ativos** (com o módulo de cartões ligado): elas ficam na tela Cartões (4.11) para
  não se misturar com o que entrou e saiu da conta. A compra de um cartão que a pessoa deixou de usar continua aqui, porque
  a tela Cartões só mostra os ativos. O resumo, o calendário e as categorias desta página não contam o que saiu daqui. Uma
  faixa avisa "N compras no cartão na fatura de outubro (R$ …) ficam na tela Cartões" com o botão "Ver em Cartões"; com algo
  digitado na busca, ela diz quantas compras (não parcelas) combinam, com o mesmo texto de busca da tela Cartões
  (`casaCompraNoCartao`, que procura a data pelo dia da compra). O total do mês na Início (Saiu) continua contando as
  parcelas da fatura.

### 4.17 Contas do mês (boletos)

- Topo: **pote do mês** (`PoteMeta`, enche com o que já foi pago das contas a pagar) com o que falta, as atrasadas e o
  que há a receber; e a **linha do mês**: os dias numa trilha, um alfinete por dia de vencimento (verde paga, azul a
  vencer, amarelo vence hoje, vermelho atrasada) e o "hoje".
- Cada conta é um **boleto**: canhoto com o dia (picote com dois furos), ícone e nome, valor, a situação e o botão
  "Paguei"/"Recebi" (lápis para outro valor ou data). Paga, ganha o carimbo **PAGO** animado. Uma grade só, da mais urgente
  para a já paga.
- Sem contas: pilha de boletos de exemplo e os atalhos (Aluguel, Luz, Internet, Celular, Academia, Streaming, Salário).
- **Lançamento que é de uma conta** (`conta_fixa_id`, sem migração nova): o dinheiro da conta pode já estar num lançamento
  (veio do extrato, foi lançado à mão). O app reconhece pelo nome (igual ao de um lançamento já ligado à conta, ou com uma
  palavra em comum que não seja "Pix", "transferência"…), pelo valor e pelo dia (`parecencaComConta` em `lib/contasFixas.ts`)
  e aprende com cada vínculo, também dos outros anos (`vinculosOutrosAnos` em `useDados`).
  - No boleto: "Parece que já caiu: Pix de João · R$ 800 · 6 de out" com **É esse** / **Não é**. "Recebi"/"Paguei" com um
    candidato pergunta antes de lançar de novo.
  - No formulário do lançamento: "É de uma conta do mês?" (uma por mês; a conta que já tem lançamento no mês fica indisponível).
    Digitando um nome já ligado ("Pix de João Silva"), a conta vem escolhida.
  - Ligou um? O app procura os parecidos dos outros meses e pergunta "Mais lançamentos da Pensão?" (`ParecidosConta`): os certos
    vêm marcados, os duvidosos não. Só pelo valor, só nos meses em que a conta vale.
  - "Não é" e os desmarcados ficam em `perfil.dispensadas` (`conta:<conta>:<lançamento>`) e não são sugeridos de novo.

### 4.18 Perguntas do primeiro acesso

- Tela cheia: à esquerda a marca, uma paisagem por passo e a lista dos passos (com check nos feitos; dá para voltar
  tocando); à direita uma pergunta por vez, entrando de lado. No celular, só a pergunta com a barra de progresso.
- Escolhas visuais: avatar com as iniciais ao digitar o nome, moedas com as bandeiras em SVG, módulos como cartões com
  ícone, jeito de ver com as miniaturas do painel (`Previas.tsx`, as mesmas das Configurações) e, no fim, o resumo em
  selos.

### 4.19 Importar extrato e organizar nomes

- **Importar extrato** (Lançamentos, menu do avatar e Configurações → Dados): PDF, CSV/TXT, Excel (.xlsx/.xls/.ods), Word
  (.docx) e OFX. `lib/extrato.ts` acha em cada linha a data, o valor e se entrou ou saiu (sinal, "C"/"D", colunas de
  crédito/débito, saldo ou palavras como "recebido"/"enviado"), ignora linhas de saldo e junta nomes quebrados em duas
  linhas. Tudo por regras, no aparelho da pessoa: o extrato não sai dele.
  - O arquivo é reconhecido pelo conteúdo, não pelo nome: o ".xls" de vários bancos (Itaú, Caixa) é uma página HTML ou um
    texto com tab, e ler isso como planilha trocava vírgula por ponto (R$ 114,00 virava R$ 11.400,00) e dia por mês. PDF
    começa com `%PDF`, planilha de verdade é zip ou OLE, o resto é texto (UTF-8, UTF-16 ou Latin-1): OFX, tabela HTML,
    CSV ou texto corrido.
  - PDF: pdf.js (`lib/pdfjs.ts`, pacote `pdfjs-dist`, versão "legacy" para celular antigo), que vem junto do app em
    arquivos à parte, baixados só quando alguém importa um PDF. Nada vem de outro site. PDF com senha pede para exportar
    sem senha; PDF sem texto (foto, escaneado) avisa que é foto; página que não dá para ler não derruba as outras.
    Antes de ler, as linhas do papel são arrumadas (`linhasDasPaginas`):
    - **lado a lado**: fatura com dois lançamentos por linha (Itaú) é cortada onde a segunda data se repete; primeiro o
      lado esquerdo inteiro, depois o direito.
    - **lançamento em várias linhas**: a linha que tem o valor é o lançamento; as linhas só de texto mais juntas dela (em
      cima ou embaixo) entram nele, cada trecho na coluna de texto em que está. Rodapé na margem, cabeçalho, resumo,
      título de dia e texto comprido não entram.
    - cada linha vira pedaços (data, valor, texto) pela mesma regra de valor do resto do leitor: "-R$ 114,00",
      "R$ -114,00", "- R$ 114,00", "114,00 D", "42,79-".
    Depois são duas leituras; vale a das colunas quando ela acha pelo menos 60% dos lançamentos que o texto corrido acha
    (o texto corrido costuma contar sujeira a mais), e o texto corrido quando o PDF não tem tabela:
    - **pelas colunas**: acha a linha de cabeçalho (Data | Histórico | Crédito | Débito | Saldo…, de novo em cada página)
      e põe cada número na coluna embaixo da qual ele está. Assim crédito, débito, valor e saldo não se misturam, coisa
      que o texto corrido perde (o Bradesco junta Crédito e Débito num número só). Texto vai para a última coluna que
      começa antes dele; texto que começa antes da coluna de nome ou atravessa os números é aviso ou rodapé.
    - **pelo texto corrido**: cada linha com data e valor é um lançamento; linha só com data é o dia dos de baixo;
      "Total de entradas"/"Total de saídas" (Nubank) dizem o tipo dos de baixo; fatura de cartão (fatura + vencimento no
      topo): compra sem sinal é gasto e com menos é pagamento ou estorno.
    - Nos dois: linha sem valor debaixo de um lançamento completa o nome dele ("REM: FULANO 01/10" do Bradesco: a data
      no fim não abre dia novo); cabeçalho de página ("Banco Bradesco S/A 08/11/2026") não vira dia; "Saldo Invest
      Fácil" e "Opening balance" não são lançamento; PDF que vem letra por letra é juntado antes.
  - Word: `lib/zip.ts` abre o .docx com o `DecompressionStream` do navegador (sem biblioteca) e lê tabelas e parágrafos.
  - Excel: a biblioteca de planilhas que já existe, lendo célula por célula (`linhasDaAba`): a data sai do número que o
    Excel guarda, sem passar por fuso horário, e número fica número; fica a aba que rende mais lançamentos. CSV: o
    separador (`;` `,` tab ou `|`) é o que rende mais lançamentos lidos como tabela; o título de cima não decide.
  - Tabelas: o cabeçalho é reconhecido em português, inglês e espanhol ("Data"/"Date"/"Fecha", "Histórico"/"Concepto",
    "Valor"/"Amount"/"Importe", "Crédito"/"Entrada"/"Credit", "Débito"/"Saída"/"Debit", "Saldo"/"Balance", "Tipo", "Docto"),
    cada nome valendo para uma coisa só ("Valor crédito" é crédito). Sem cabeçalho, as colunas vêm do conteúdo: a data é
    a de mais datas, o saldo é a coluna que muda exatamente o valor de outra a cada linha, duas colunas de número que
    nunca vêm cheias juntas são crédito e débito, uma coluna só de C/D é o tipo, e código comprido ("81234567890") não é
    valor. Linha sem data herda o dia de cima.
  - Datas: 01/10/2026, 2026-10-01, 2026/10/01, "01 OUT", "1 de outubro de 2026", "Oct 1, 2026", "01-oct-2026". Mês/dia
    americano (10/15/2026) quando os números provam ou quando o cabeçalho é em inglês com centavos depois de ponto. Mês
    por extenso só com o nome inteiro ou abreviado ("2 dicas" não é 2 de dezembro). "PARC 2/3" é parcela, não data; o
    período ("01/10/2026 a 31/10/2026") não é lançamento.
  - Ano das datas sem ano ("28/12", "03 JAN"), em `ajustarAno`: a virada (dez → jan) soma um ano; depois valem as datas
    com ano escritas em qualquer lugar do arquivo (período, vencimento, emissão): a fatura que vence em 10/01/2026 tem
    as compras de dezembro de 2025. Sem nenhum ano no arquivo, lançamento não cai no futuro.
  - Entrou ou saiu: um número sem sinal ("40.90") não diz nada sozinho. Vale, nesta ordem: o sinal escrito ("-", "D",
    "C"), a coluna (crédito/débito), a coluna "Tipo", e o texto da linha ("recebido", "REM:"/"DES:"). Se a coluna de valor
    tem negativos, o sem sinal é entrada. **O saldo confere tudo**: entre dois saldos (o de cada linha, "Saldo anterior",
    "Saldo do dia"), os lançamentos somam a diferença; quando há um só jeito de fechar a conta, ele decide entrou/saiu
    (do mais antigo para o mais novo ou ao contrário). "-1.200" é mil e duzentos.
  - Testes: `node scripts/extrato/testar.mjs` lê os exemplos de `scripts/extrato/casos.ts` (um de cada banco e formato) e
    diz o que errou. Achou um extrato que o leitor erra? Monte um caso parecido lá (sem dados reais) antes de consertar.
    Rode sempre antes de publicar qualquer mudança em `lib/extrato.ts`.
  - Contas do mês (só no ano aberto): a linha que parece ser de uma conta sem baixa no mês vem ligada a ela (etiqueta com a
    conta, toque para desligar) e vira a baixa ao importar; a que repete uma baixa já dada vem desmarcada.
- **Limpeza dos nomes** (`limparDescricao`): tira CPF/CNPJ (inclusive a raiz de CNPJ de MEI, "51.365.272 Fulano"),
  documentos mascarados, ids de transação, agência/conta, horários, datas grudadas e nomes de banco; transforma
  "TRANSFERENCIA RECEBIDA PELO PIX - FULANO - …" em "Pix de Fulano", "Pagamento de boleto X" em "Boleto X", reconhece
  lojas (iFood, Uber, Netflix…) e corrige TUDO MAIÚSCULO. É idempotente (limpar duas vezes dá o mesmo). O que fica sem
  nome (só números) vira "Entrada"/"Saída" marcado para revisar.
- **Revisão antes de gravar:** nome editável com o original embaixo, entrada/saída trocável, categoria sugerida, filtros
  "para revisar" e "já lançados" (mesmo dia, valor e tipo: vêm desmarcados), banco reconhecido (cria o banco do catálogo
  se a pessoa ainda não tem). Grava tudo de uma vez (`addLancs`, em lotes).
- **Organizar nomes:** a mesma limpeza nos lançamentos do ano aberto, agrupados por nome igual, com antes → depois para
  aceitar ou editar; os que eram só número aparecem em branco, com a data e o valor para lembrar (`renomearLancs`).

### 4.20 Tela de entrada (login e cadastro)

- **Tela inteira dividida** (`Entrada.tsx`): formulário de um lado, painel da marca do outro. O painel é claro e calmo
  (tom neutro com brilhos leves da marca) para a logo completa, grande e cercada de anéis, ser o destaque; embaixo dela
  uma frase em Sora com o final no gradiente da marca. "Entrar" fica à esquerda; "Criar conta", à direita.
- **Lâmina:** ao trocar de modo, o painel é recortado por um polígono cujas quatro bordas (`--en-a`, `--en-b`, `--en-c`, `--en-d`,
  registradas com `@property`) se animam em dois tempos: primeiro avança a borda de um lado (o painel cobre a tela
  inteira) e depois recua a do outro. Um fio com o gradiente da marca acompanha a diagonal.
- **Campos com linha:** o rótulo começa dentro e sobe ao focar ou preencher; a linha se acende com o gradiente. Senha
  com olho para mostrar e, no cadastro, medidor de força. O nome do cadastro vai em `user_metadata.nome` e já aparece
  preenchido na primeira pergunta do painel.
- **Celular:** o painel vira uma faixa diagonal no alto e só o formulário troca.

### 4.20.1 Várias contas no mesmo aparelho (`lib/contas.ts`, `components/Contas.tsx`)

Como os perfis de um serviço de vídeo. Quem entra numa conta fica lembrado no aparelho (até 5 contas). No menu da conta
(PC: a foto no canto de cima; celular: a folha aberta pela foto), embaixo dos itens: **Trocar de conta** (as outras contas,
com foto, nome e e-mail; tocar abre o login da conta), **Adicionar outra conta** (abre o login por cima; "Voltar" desiste e a conta
aberta continua) e **Sair**.

- **Sair** volta para a tela de perfis e **a conta continua no aparelho** (`sairParaOsPerfis`). A página recarrega: nada da
  conta fica na memória. **Tirar uma conta do aparelho é só pelo "Gerenciar contas"** ("Editar" no celular) da tela de perfis;
  o menu não tem mais o "x". Sem nenhuma conta lembrada, a tela de perfis não aparece.
- A lista guarda somente os dados usados para exibir o perfil. Cada troca pede a senha da conta escolhida.
  A sessão ativa fica na aba durante a navegação e a recarga. Ao sair, o app encerra a sessão e volta aos perfis.
  Na atualização, as antigas sessões persistidas são removidas e os perfis continuam disponíveis para entrar novamente.
- **Sem nenhuma conta no aparelho** (visitante novo, ou tirou a última): o site abre direto no **login**; "Início" mostra a
  apresentação.
- **Tela de senha**: o e-mail já escolhido, só a senha, com as peças do OpusCash vagando em 3D atrás (`FundoOpus`). A foto
  tem um anel que enche e pulsa a cada letra; senha errada faz o cartão tremer e o anel ficar vermelho; certa, o anel fecha
  verde e o cartão vem para perto antes de a página recarregar na conta. "Esqueci minha senha" manda o link para esse e-mail.
  Também aparece quando a sessão de uma conta conectada venceu.
- **Escolher um perfil**: o quadro voa em 3D para o meio da tela e some (`.pf-voo`); a conta abre enquanto ele voa e a
  página só recarrega (e entra a abertura do OpusCash) quando ele pousa (`trocarPara(id, pouso)`).
- **Sem senha guardada.** Fica só a sessão que o Supabase já guarda (os dois tokens), uma por conta, em
  `localStorage['opuscash.contas']`, atualizada a cada renovação do token. Trocar renova a sessão da escolhida num cliente à
  parte: se ela não vale mais, a escolhida pede a senha.
- **Nada se mistura.** Trocar e sair recarregam a página; entrar pela tela de login também. Outra aba do mesmo aparelho
  recarrega junto (o Supabase avisa as abas). O que fica guardado no aparelho e é de cada pessoa (tema, animações, valores
  escondidos, arrumação da Início, modo do gráfico, menu lateral recolhido) é separado por conta
  (`lerDaConta`/`gravarNaConta`); quem ainda não tem uma escolha própria usa a de antes.
- **Tirar da lista** uma conta que não está aberta também encerra a sessão dela no servidor.
- **Trocas de tela com transição**: perfis, login/criar conta e apresentação ("Início" na tela de perfis) trocam com uma
  transição em 3D (`trocarDeTela` em `App.tsx`, `::view-transition` no `index.css`), indo e voltando (o voltar do navegador
  também). Sem suporte do navegador, ou com animações reduzidas, só troca.
- **Quem está usando?** (`components/EscolherConta.tsx`, `perfis.css`), como a escolha de perfis de um serviço de vídeo. No
  computador: o símbolo no canto, as contas numa fileira embaixo (foto ou iniciais numa cor fixa por conta) e "Gerenciar
  contas"; o nome da cena fica embaixo à esquerda se sobra espaço ao lado das contas, senão sobe para perto do símbolo. No
  celular: as cenas em cima e as contas numa folha de borda curva, três por linha, com os quadros "Outra conta" e "Editar".
  Editando, cada conta mostra a lixeira e um toque a tira do aparelho (Esc ou "Concluir" sai). Conta com sessão vencida
  ganha o selo "Pede a senha".
- **O fundo** (`components/CenasDoOpus.tsx`, `cenas-opus.css`, baixado só quando a tela aparece): nove cenas em 3D que
  passam em loop (lançamentos e moedas, consultor, contas do mês, cartões, dívidas, metas, dinheiro guardado, resumo do ano,
  investimentos), com valores inventados. As marcas embaixo do nome mostram o tempo de cada uma e levam a qualquer cena. Cada
  peça é um ponto no centro do palco com a perspectiva, o balanço do mundo e a sua pose, para todas parecerem vistas pela
  mesma câmera; só transform e opacidade. Com animações reduzidas, cada cena aparece já pronta e só troca.

Teste: `node scripts/app-de-demonstracao/testar-contas.cjs` (três contas num Supabase falso, no PC e no celular: sair e voltar
sem senha, "Manter conectado" desligado, tela de senha, reabrir o app, Gerenciar contas, Início e a última conta tirada).

### 4.21 As telas em cada jeito de ver (a vitrine)

Todas as telas seguem a mesma ideia da Início: **um desenho grande no topo, menos frase e mais sinal**. O topo é a
**vitrine** (`components/Vitrine.tsx`, estilos em `components/vitrine.css`): um desenho (anel, pote, rosca ou velocímetro), o
rótulo, um número só e **pílulas** (ícone, nome curto e valor). Embaixo, os gráficos pequenos que se repetem pelas telas, todos
em SVG e HTML próprios: `Colunas` (meses, com a de agora brilhando; com muitas colunas, o valor aparece só na de destaque e na
maior), `Trilha` (o caminho até a chegada, com a bolinha de hoje e a bandeira no fim), `LinhaDoTempo` (uma barra por item, do
começo ao fim), `BarraDividida` (as partes de um todo, com legenda), `Rosquinha` e `AnelVivo`. Tudo anima ao aparecer na tela
(`useEmVista`) e para com Configurações → Animações: Reduzidas.

| Tela | Simples | Equilibrado | Detalhado |
| --- | --- | --- | --- |
| **Dívidas** | Vitrine (anel do quanto já foi pago, quanto deve, "Sem dívidas em", parcelas por mês e o atrasado se houver) e cada dívida num quadro grande com um botão só ("Pagar R$ X") | + a **trilha** até ficar livre dentro da vitrine, **Quanto sai nos próximos meses** (colunas) e **Do que é feita a sua dívida** (rosca e barra dividida, na cor do banco), e os cartões completos de cada dívida | + **Quando cada dívida acaba** (linha do tempo, pintada até o que já foi pago) e a pílula do total já pago |
| **Metas** | Vitrine (pote de todas as metas) e um **pote grande por meta** com "Guardar" | Vitrine com "Guardar por mês" e os cartões completos (Guardar e Retirar) | + **Quando cada meta chega** (linha do tempo até o prazo ou a previsão) e **Quanto guardar por mês** (barra dividida por meta) |
| **Cartões** | Carteira 3D e vitrine (rosca das faturas por cartão, falta pagar, limite livre, em atraso); do cartão escolhido, as abas Fatura e Compras | + as abas Pagas e renegociadas, Próximas e parceladas, Limite e caixinha | igual ao equilibrado; **Quanto do limite cada cartão usa** aparece ao lado da carteira com 2 cartões ou mais |
| **Contas do mês** | Vitrine (pote do que já foi pago, falta pagar, atrasadas, a receber) e os boletos | + a linha do mês | + **Para onde vão as contas** (rosca e barra por categoria) e a lista de contas fixas aberta |
| **Lançamentos** | Vitrine (anel do quanto do que entrou já saiu, sobrou, entrou e saiu), só busca e tipo nos filtros, sem a coluna do lado | + o calendário de calor e as categorias ao lado, e a ordem (por dia ou maiores) | + filtros de banco e de forma de pagamento e a pílula com o número de lançamentos |
| **Dinheiro guardado** | Vitrine (rosca de onde está o dinheiro e uma pílula por parte) e a reserva | + **Como tem mudado** (colunas dos últimos meses) | + **Onde está cada parte** (barra dividida) |
| **Resumo do ano** | Vitrine (anel do quanto do que entrou ficou) e os **12 meses em quadros** (verde sobrou, vermelho faltou, mais forte quanto maior; tocar abre o mês) | + o gráfico mês a mês | + a tabela de cada mês e o gráfico do que sobrou |

No simples, as listas de contas fixas viram um botão "Ver e editar todas as contas fixas (N)" e o fim de cada tela traz o
convite para mudar o jeito de ver.

A vitrine tomou o lugar dos indicadores e do quadro do topo descritos em 4.11 (Cartões), 4.13 (Dívidas), 4.14 (Metas),
4.15 (Dinheiro guardado), 4.16 (Lançamentos) e 4.17 (Contas do mês); o resto de cada tela segue como lá.

### 4.22 Invest (a área de investimentos)

A aba **Invest** (`pages/Invest.tsx`, telas em `pages/invest/`, estilos em `pages/invest.css`) aparece no menu logo depois do
Consultor, só com o módulo **Investimentos** ligado. Precisa da **migração 28** (`supabase/migracao-28-invest.sql`); sem ela a
aba avisa e o resto do app segue igual.

**A regra que organiza tudo: as operações são a fonte dos saldos.** Nada de quantidade, custo ou resultado fica gravado: tudo
é refeito das operações, toda vez que uma muda.

| Tabela | O que guarda |
| --- | --- |
| `invest_ativos` | Cada investimento: classe (renda fixa, ação, FII, ETF, fundo, exterior, previdência, cripto, outro), se é acompanhado **por valor** (CDB, Tesouro) ou por **quantidade × preço** (ações), instituição, moeda, emissor, setor e, na renda fixa, indexador, taxa, vencimento e liquidez |
| `invest_operacoes` | Compra/aplicação, venda/resgate, provento, juros, amortização, taxa, imposto, desdobramento, grupamento, bonificação, transferência, vencimento e ajuste, com data, quantidade, preço, valor, taxas, imposto retido, cotação do dia, a conta de onde o dinheiro saiu, a origem (digitada, importada, posição inicial) e a `chave` contra repetição |
| `invest_precos` | O que cada ativo valia num dia, dito por alguém: preço da cota ou saldo da aplicação, com fonte e data de referência |
| `invest_importacoes` | Cada arquivo importado, com a impressão digital e as linhas que ficaram **pendentes** |
| `invest_config` | Uma linha por pessoa: o plano e o gosto da tela |

Todas com a política "dono" (só a própria pessoa, e só com acesso). Operação e preço só podem apontar para um ativo da
mesma pessoa (chave estrangeira composta com `user_id`).

**O motor** (`lib/invest/`, puro como o do Consultor: sem React, sem banco, a data entra por `hoje`):

- `carteira.ts`: reproduz as operações de cada ativo em ordem. **Custo médio**; venda parcial baixa o custo na proporção; a
  diferença para o que entrou no bolso é o **realizado**. Valor de hoje: ações e cotas = quantidade × último preço conhecido
  (informado, importado ou o da última compra/venda); títulos por valor = último saldo informado mais o que entrou e saiu
  depois, com o rendimento **estimado** pela taxa quando há taxa e índice. Cada valor carrega a natureza (`cotado`,
  `informado`, `estimado`, `custo`), a fonte, a data e a situação (`em-dia`, `antigo`, `sem-preco`). **O app nunca inventa
  preço**: sem informação nova, mostra a última e diz de quando é.
- **Aporte não é rentabilidade.** `linhaDoTempo` mede a rentabilidade ponderada pelo tempo: a cada dia com entrada ou saída
  de dinheiro, `r = (valor − aporte do dia + renda do dia) / valor anterior − 1`, e os períodos se encadeiam. Quem tinha
  10 mil e aplicou mais 5 mil tem rentabilidade zero. `taxaInterna` dá a taxa ponderada pelo dinheiro.
- **Moedas**: cada ativo fica na moeda dele; o custo na moeda principal usa a cotação de cada operação e o valor usa a de
  hoje. O que vem só do câmbio aparece separado (`cambialP`). A linha do tempo usa a cotação de hoje do começo ao fim, para
  mostrar o ativo e não o câmbio.
- `indices.ts`: CDI, Selic e IPCA das séries abertas do Banco Central (12, 11 e 433), guardadas no navegador por 12 h. Só a
  data inicial vai na consulta. Servem para estimar renda fixa e comparar com o CDI. Sem a série, nada é estimado.
- `plano.ts`: valor futuro, meses até a meta, aporte necessário, três cenários e a renda dos investimentos. Tudo com a
  hipótese à vista: são contas, não previsões.
- `importar.ts`: lê Movimentação, Negociação e Posição da B3, tabelas comuns com cabeçalho e, em PDF, só a linha completa
  (data, operação, código e valores). O que não entende vira **pendente** com o texto original e o motivo; nada some. Cada
  operação lida ganha uma `chave` pelo conteúdo: o mesmo arquivo de novo dá as mesmas chaves e o banco recusa (índice
  único). `conciliar` acha o ativo de cada linha, marca o repetido e o parecido e avisa de venda sem posição. O conteúdo do
  arquivo é só dado: textos cortados no tamanho do campo, sem caractere de controle, nada é executado.
- `descobertas.ts`: o analista. Devolve `Achado`s (o mesmo formato do Consultor), cada um com o `porQue`: explicação, os
  números que sustentam, período, confiança, fonte e a ação possível. Só sai o que os números sustentam; nada de recomendar
  compra ou venda; o app não deduz o risco que a pessoa aceita (só compara com o limite que ela informou no plano).
- `saldos.ts`: a ponte com o resto do app (abaixo).

**O mesmo dinheiro não conta duas vezes** (`lib/invest/saldos.ts`):

1. O número que a pessoa digitava em Dinheiro guardado (`meses.investimentos`) **não é apagado nem vira ativo inventado**:
   vale como histórico até o mês anterior ao da primeira operação. Dali em diante, `mesesComCarteira` põe no lugar o valor
   da carteira no fim de cada mês (ou soma os dois, se a pessoa disser no plano que o número antigo é de outros
   investimentos). Nada é gravado em `meses`: é só o que o Painel, o Consultor e o Dinheiro guardado leem. O campo
   `investimentosDaCarteira` marca esses meses (zero é zero, não herda o mês anterior), e a tela Dinheiro guardado mostra o
   valor sem campo de digitar.
2. Uma operação pode dizer de que conta o dinheiro saiu. Com "tirar do saldo dessa conta" ligado, o saldo do banco anda no
   sentido contrário (`efeitosDaOperacao`, pela mesma fila de `ajustarMeses`): aplicar R$ 1.000 tira 1.000 da conta e põe
   1.000 na carteira. Editar ou apagar desfaz certinho. Importação nunca mexe em saldo.
3. Provento pode (se a pessoa quiser) virar também uma entrada do mês, ligada à operação.

**As quatro abas** (iguais nos três jeitos de ver, mudando o quanto mostram):

| Aba | O que tem |
| --- | --- |
| Visão geral | Investido hoje no **gráfico do valor** (ganho e rentabilidade do período: 1 mês a tudo) com o CDI ao lado, aportado × resultado, a divisão por tipo, a descoberta em destaque, o que vem pela frente (vencimentos e proventos anunciados), proventos recebidos, a meta e onde está |
| Carteira | Busca, filtro por tipo, ordenação, cada ativo com valor, fatia, resultado e o selo da idade do valor; o **detalhe do ativo** ("Como chegamos a esses números", características, evolução, operações e valores informados); todas as movimentações, de 30 em 30 |
| Análises | A manchete, **O retrato da carteira** (maior ativo, renda variável, resgate a qualquer hora, valores em dia) e os cartões montados pelo compositor do Consultor, com "Por que estou vendo isso?" em cada um |
| Planejamento | O plano, o aporte do mês contra o planejado e a sobra do orçamento, 12 meses de aportes, a projeção em três cenários com as hipóteses escritas, a simulação "e se eu aportar outro valor", a renda dos investimentos e os objetivos (as metas do OpusCash, por prazo) |

**O gráfico do valor** (`pages/invest/GraficoDoValor.tsx`, na Visão geral e no detalhe de cada ativo) segue o jeito dos apps
de corretora: o valor grande com os centavos menores, o ganho e a rentabilidade do período logo abaixo, a linha verde quando o
período ganhou e vermelha quando perdeu (degradê embaixo), o maior e o menor valor marcados à direita, o ponto de hoje
pulsando e os períodos em pílulas (1M, 3M, 6M, 1A, Tudo). Passar o dedo (ou as setas do teclado) troca o topo pelos números
daquele dia. O ganho de cada ponto sai de `serieDoValor` (`pages/invest/analista.ts`), nas mesmas contas de `desempenho`:
aporte não conta como ganho. A linha tracejada é o que a pessoa aportou.

De propósito **não há nota da carteira**: uma nota diria se a carteira é boa, e isso depende do objetivo e do risco de cada
pessoa. No lugar, medidas que qualquer um confere.

**A tela adaptativa é a do Consultor.** `pages/AnaliseTela.tsx` ganhou `useTelaVivaDe` (a mesma tela viva para qualquer
lista de descobertas), e o Invest a usa com os assuntos dele (Carteira, Concentração, Renda, Prazos, Plano, Seus dados) e um
**gosto próprio** (`invest_config.gosto` e `opuscash-invest-gosto-<id>` no aparelho). Valem as mesmas três regras: só
componentes prontos e conferidos, nada muda sem motivo (margem de 8 pontos, novidade só com 10% de mudança) e o importante
não some (`essencial`: título vencido, vencimento em até 7 dias). A mais: descoberta vista em vários dias sem mudar perde até
15 pontos (`pages/invest/analista.ts`), o foco declarado no plano sobe o assunto dele, e "Voltar os cartões para a
organização de antes" restaura a ordem anterior.

**Estados**: sem a migração; carregando; sem nenhum investimento (o próximo passo, não zeros); moeda sem cotação (fica fora
dos totais, com aviso); valores antigos (selo em cada ativo e chip no topo); linhas pendentes de importação (faixa com
"Revisar"); título vencido; índices fora do ar.

**Testes**: `node scripts/invest/testar.mjs` (os cenários financeiros, feitos à mão) e `scripts/invest/isolamento.sh` (roda a
migração num Postgres local e confere que uma pessoa não lê nem grava nada de outra).

**O que ainda não tem**: cotação automática de ações (os preços são informados ou importados), imposto de renda calculado
(só o que a pessoa informa como retido), e leitura completa de notas de corretagem em PDF.

### 4.23 Assinatura e Pix de 30 dias (`lib/assinatura.ts`, `components/Assinatura.tsx`, migração 29)

- **Por que existe:** a conta do Stripe não tem o Pix Automático (Pix recorrente), então o Pix não aparece em assinatura. O Pix entra como
  **pagamento único**, alternativa ao cartão, só para quem usa reais (`aceitaPix(moeda)`). No app da Play Store não há botão (política de pagamentos).
- **Como a pessoa vê:** na tela de assinatura (conta com o teste acabado ou assinatura terminada), quem usa reais vê **duas metades lado a lado**,
  separadas por uma faixa diagonal em gradiente com um "ou" (o mesmo fio da lâmina do login; no celular elas empilham e a faixa fica inclinada): à
  esquerda a **assinatura no cartão** ("Renova sozinha todo mês", R$ 9,99 por mês), à direita o **Pix de 30 dias** ("Pagamento único, sem cartão", R$ 9,99
  por 30 dias, com o aviso amarelo "Não renova sozinho: quando acabar, você paga o Pix de novo"). Dizer essa diferença na cara é o ponto da tela. Quem
  usa outra moeda, quem tem uma assinatura de cartão com pagamento por resolver (`past_due`, `unpaid`, `incomplete`, `paused`: o servidor manda acertar no
  portal) e o app da Play Store veem a tela de sempre, só com o cartão. Nos últimos 5 dias aparece um aviso no painel (com "Renovar com Pix" e "Ver assinatura"),
  porque o Pix **não renova sozinho**. Vencido, volta à tela de assinatura ("Seu Pix de 30 dias terminou"); com o painel aberto, o `App.tsx` troca a tela na
  hora em que vence.
- **Configurações → Assinatura** (`components/SecaoAssinatura.tsx`; também no menu da conta): tudo sobre o que a pessoa paga num lugar só. Um resumo com o selo da
  situação, a frase do tempo ("Faltam 12 dias de acesso", "Renova em 18 dias"), a barra do período e a lista (forma de pagamento, renovação, valor). Quem decide a
  situação é `resumoDaAssinatura` (`lib/assinatura.ts`): `teste`, `pix`, `cartao`, `cartao-cancelada`, `cartao-recusado` (past_due, ainda com acesso) e `liberada`
  (cortesia, só informa). O que dá para fazer em cada uma:
  - *Teste grátis:* assinar no cartão ou pagar 30 dias com Pix.
  - *Pix:* **Renovar com Pix** (soma 30 dias ao que sobrou) ou **Passar para o cartão**. A explicação abre ali mesmo, sem janela por cima.
  - *Cartão:* **Trocar o cartão**, **Ver faturas** e **Cancelar assinatura** (os três abrem o portal do Stripe, `stripe-portal`), e **Trocar para Pix**.
    Como o Pix é pagamento único, a troca tem dois passos que a tela explica: cancelar o cartão (o acesso vai até o fim do período já pago) e, quando acabar,
    escolher Pix na tela de assinatura. O checkout recusa um Pix em cima de cartão ativo (`ja_ativa`), para ninguém pagar em dobro.
  - *Cancelada:* **Reativar assinatura** (portal). *Cobrança recusada:* **Trocar o cartão**.
  - Não aparece no app da Play Store (`noAppAndroid`) nem em conta sem cobrança. "Falar com o suporte" abre o pedido de ajuda.
- **Do Pix para o cartão sem perder dias:** o `stripe-checkout` lê o fim do Pix no banco e, se faltarem mais de 50 h (`PIX_MINIMO_PARA_ESPERAR_MS`; o Stripe só aceita
  `trial_end` com 48 h), cria a assinatura com `trial_end` = fim do Pix: o cartão só cobra depois dele. A assinatura leva `depois_do_pix` nos metadados e o
  `stripe-webhook` não a trata como teste grátis (não confere o cartão contra outras contas). Com menos de 50 h sobrando, o cartão cobra na hora e a tela avisa
  que os dias que sobraram não são somados. O `stripe-checkout` responde `espera: true` nesse caso: o app (`irParaStripe(..., exigirEspera)`) só abre a página de pagamento se
  receber isso, para um servidor antigo não cobrar na hora e comer os dias pagos. Se a assinatura nascida do Pix for encerrada antes do fim do trial, o `stripe-webhook`
  devolve a linha para `pix` até o fim dos dias pagos. Ordem de publicação: webhook, checkout, site (README 2b). Mudou o limite? Mude em `lib/assinatura.ts` e na função.
- **Regra de acesso:** status `pix` com `periodo_fim` no futuro (`emPix`, `temAcesso` e `tem_acesso()` no banco). Pagar antes de vencer soma 30 dias ao que
  sobrou. Um aviso antigo de assinatura cancelada não tira o Pix vigente (`stripe-webhook`); uma assinatura nova em teste ou ativa assume o lugar.
- **Fluxo:** `stripe-checkout` com `tipo: 'pix'` cria um checkout de pagamento único em BRL, só Pix, com o preço no próprio código (R$ 9,99, `PIX_VALOR`).
  O `stripe-webhook` relê a sessão no Stripe, confere tipo, moeda e valor e chama `registrar_pix` (migração 29), que grava em `pagamentos_pix` e libera o
  acesso numa transação só. A chave é o id da sessão: o Stripe reenvia avisos e o mesmo Pix nunca soma 30 dias duas vezes.
- **Valor/dias:** estão em `PIX_VALOR`/`PIX_DIAS` nas duas funções e em `registrar_pix`. Mudou o preço? Mude nos dois lugares e nos textos (`tx`).


### 4.24 Suporte dentro do app (`components/Suporte.tsx`, `lib/suporte.ts`, migração 33)

- **Por que existe:** a pessoa precisa pedir ajuda sem sair do app (pagamento, algo que não funciona, conta, dúvida), e o suporte precisa ver e
  responder num lugar só, com o contexto do problema.
- **Onde fica:** em **qualquer tela** do painel. Botão de conversa na barra do topo (no computador e no celular, ao lado do idioma) e item "Suporte" no
  menu da conta. Quando o suporte responde, aparece um ponto no botão e o número no menu (`lib/useSuporte.ts` confere a cada 2 minutos e ao voltar ao app).
- **Como a pessoa usa:** a janela tem três vistas.
  - *Meus pedidos:* "Pedir ajuda" no topo e os pedidos dela separados em **Em andamento** e **Resolvidos**, cada um com o assunto, a cor e o ícone da
    categoria, há quanto tempo e a situação (**Esperando o suporte**, **Respondido**, **Resolvido**) ou "Resposta nova".
  - *Pedir ajuda:* escolhe o assunto em cartões (**Pagamento e assinatura**, **Algo não funciona**, **Minha conta**, **Dúvida de como usar**,
    **Sugestão**, **Outro assunto**), escreve (assunto opcional) e manda. Antes de mandar, a tela diz o que vai junto: a tela em que ela estava, o
    aparelho e a versão do app, "nada dos seus lançamentos".
  - *Conversa:* balões (os dela à direita, em verde; os do suporte à esquerda, com o símbolo do OpusCash), atualizada sozinha a cada 15 s. "Meu problema
    foi resolvido" encerra; escrever num pedido resolvido reabre.
- **Regras (no banco, migração 33):** a pessoa só **lê os próprios** pedidos (RLS por `auth.uid()`) e só age pelas funções `suporte_abrir`,
  `suporte_responder`, `suporte_lido` e `suporte_encerrar`. No máximo 5 pedidos em andamento, 20 mensagens a cada 10 minutos, 4000 letras por mensagem.
- **O suporte:** responde pelo painel de suporte (repositório `painel-opus-cash`, tela Suporte), pela chave de serviço. Tudo fica no registro do suporte.
- **No app Android:** o botão só chega numa versão nova do app enviada à loja.

### 4.25 Celular: moldura e Início próprias (`src/movel/`)

**App na tela de início (iPhone com ilha dinâmica, Android com furo da câmera).** O site pede a tela inteira
(`viewport-fit=cover`, barra de status translúcida) e o conteúdo desvia das áreas seguras (`--seguro-topo`, `env(safe-area-inset-*)`).
A faixa do relógio e da ilha não é mais preta fixa: `useCorDaBarraDoCelular` (`movel/Casca.tsx`) põe em `--faixa-topo` e no
`theme-color` (a barra de status do Android) a cor de cima do degradê da tela aberta (`corDoTopo`, `movel/tom.ts`; as cores
têm de ser as mesmas do primeiro ponto de cada `.movel-fundo i[data-t=…]`). O degradê continua por trás da ilha, e a cor troca
junto com a tela. Teste: `scripts/app-de-demonstracao/testar-ilha.cjs` (simula o 17 Pro Max).

No celular (até 860 px, `useMobile`) o painel tem cara própria, separada do computador. O computador não muda: o
`Painel` escolhe a moldura (`mobile ? moldura do celular : a de sempre`) e as duas usam os mesmos dados, formulários e janelas.
Todas as telas têm versão de celular (lista `TELAS_DO_CELULAR` no `Painel`); tela nova que entrar no app sem versão
própria abre a do computador dentro da moldura, mas sem o "+": dê a ela topo e ações (regra: recurso novo entra nas duas
versões, e as contas ficam em `lib/`). Feito em 7 fases, de 16 a 17/11/2026: moldura e Início; cartões salvos na conta
(`perfis.celular`); Lançamentos e Contas; Cartões e Dívidas; Metas e Guardado; Consultor e Invest; Ano e limpeza. A
limpeza tirou do `Painel` e do `index.css` o que só o celular antigo usava (`.fab`, `simples-movel`, `menu-movel`, a
alça e o "esconder abas" de `useBarraLateral`, a folha `mais-fundo`) e o item "Idioma" do menu da conta, que no celular
não abria nada.

**Moldura** (`src/movel/Casca.tsx`, estilos em `src/movel/movel.css`, todos debaixo de `.movel`):
- Topo: foto (abre a folha da conta: configurações, suporte, tutorial, tema, importar, backup, sair e idioma), busca
  (digitar leva aos Lançamentos), o mês (abre a folha dos meses) e o olho (o sino saiu: só levava às Contas, e o aviso das contas já está no Início). Sobre o degradê da Início fica em
  vidro claro com texto branco; ao rolar ganha o vidro fosco. Em tela de até 370 px a busca vira um botão redondo e
  abre ao tocar.
- Abas fixas: **Início · Lançamentos · Kairo · Mais** (a aba chamava "Consultor" até 12/12/2026). "Mais" abre uma folha com as outras telas ligadas e os
  Ajustes, e fica marcada quando a tela aberta está lá. Rolando para baixo a barra encolhe (some o nome); não há alça para
  esconder.
- Segurar a barra (220 ms) ou arrastar o dedo de lado nela pega a lente: ela vira uma gota de vidro com borda furta-cor, segue
  o dedo e aumenta a aba que está embaixo; soltar abre essa aba (subir o dedo cancela). A posição vai direto no estilo da
  lente, sem redesenhar a barra a cada quadro, e o aumento fica nas camadas de dentro dela (`::before`/`::after`): com
  `scale` na própria lente o deslocamento também cresceria e ela correria na frente do dedo. Só no celular.
- Trocar de tela é instantâneo para o toque: a aba acende na hora (estado só da barra) e a tela nova é desenhada numa
  transição (`startTransition` em `irPara`), num desenho só. O endereço muda com `history.pushState` (o "hashchange"
  faria um segundo desenho com urgência) e a volta ao topo acontece no quadro em que a tela nova aparece. As telas do
  celular são baixadas em segundo plano logo que o painel abre (`carregarRestante`), antes das outras; os cartões fora
  da vista têm `content-visibility: auto` (só são calculados quando chegam perto); e a tela entra num sopro só (0,3 s,
  sem a cascata do computador). Guardar as telas abertas escondidas (`<Activity>`) foi medido e piorou: o contexto muda
  a cada desenho, então elas são redesenhadas do mesmo jeito e ainda gastam o aparelho em segundo plano.

**O topo que desliza** (`HeroDeslizante` em `src/movel/primitivas.tsx`): enquanto o dedo arrasta, os pontos e a **cor do
fundo** acompanham (uma conta por quadro): as camadas de cor das duas páginas vizinhas (`FundoMovel`) se misturam na
proporção do arrasto, direto no estilo, sem redesenhar a tela; no tom `cor` (cartões), a própria `--tom-cor` passa de um
cartão para o outro com `color-mix`. Quando a tela pinta o tom da página assentada, o estilo volta para a classe. A tela só
fica sabendo da página nova (lista de baixo, lado das dívidas, cartão escolhido) quando a rolagem para (`scrollend`, ou 120 ms sem rolar no Safari), e o aviso vai em `startTransition`. Sobre o
degradê não há `backdrop-filter`: os botões usam fundo translúcido. Avisar no meio do gesto redesenhava o painel com o dedo
na tela e o arrasto travava (teste: `scripts/app-de-demonstracao/testar-arrasto.cjs`).

**Início** (`src/movel/telas/InicioMovel.tsx`; os números saem de `lib/useMesDaInicio.ts`, o mesmo cálculo da Início do
computador):
1. Topo que desliza para os lados, uma página por resumo, com um degradê de cor por página (`src/movel/tom.ts`): o que
   sobrou no mês (sempre verde-água, com o selo do estado do mês em cima, como no computador, 4.0.0; "Entender a conta"
   abre o `EntenderMes`) →
   dinheiro guardado → o que falta pagar nas dívidas → investimentos. Cada página só aparece com o módulo ligado
   (dívidas: só com algo a pagar; investimentos: só com carteira).
2. Quatro ações redondas: Gasto, Entrada, Contas (ou Importar, sem o módulo de contas) e **Cartões** (abre a tela Cartões).
   Sem o módulo de cartões, a quarta é Mais (importar, nova dívida, guardar numa meta…). Importar continua em Lançamentos
   e na dica do topo.
3. Dicas que deslizam e podem ser dispensadas: o convite para importar e a sugestão do momento.
4. Os cartões do jeito escolhido (`lib/widgets.ts`): o jeito é o ponto de partida (simples 6, equilibrado 10, detalhado
   14, menos os que não têm o que mostrar). Os três abrem igual: **Mês a mês** (o gráfico do ano, `GraficoAnual` com
   `semPainel` e 300 px de altura; os seletores Já aconteceu/O que vem aí e de moeda numa linha só, mais baixos, e o
   gráfico encostando mais na borda do cartão, o mesmo na tela Resumo do ano; toque no título abre o Resumo do ano), **Resumo do mês** (Entradas, Saídas, Sobrou/Faltou até hoje e o
   resultado do **mês anterior**; no mês futuro, Vai entrar, Vai sair e Deve sobrar/Pode faltar; em janeiro, sem mês
   anterior), as **contas** por data e os **últimos lançamentos**. O título das contas segue a lista: "Contas a pagar",
   "Contas a receber" ou "Contas a pagar e a receber" (conta de entrada, como um valor que alguém vai te pagar, não é
   conta a pagar). Pequenos ficam dois por linha; pequeno sem par ocupa a linha. Tocar numa conta abre a conferência
   (nunca dá baixa direto); fatura leva aos Cartões; parcela abre o lançamento. Quem já tinha arrumado a Início recebe os
   cartões novos antes das contas (a regra do vizinho de `cartoesDaInicio`).
5. "+ Adicionar cartões" e "Arrumar", depois o rodapé "Jeito Equilibrado · Trocar".

**Lançamentos** (`src/movel/telas/LancamentosMovel.tsx`; filtros e contas em `pages/lancamentos/useLancamentos.ts`, os
mesmos do computador):
- Topo que desliza: saiu → entrou → sobrou (ou faltou), sempre com os filtros e a busca aplicados; filtrando, a pílula do
  topo é "Limpar filtros". Cores: coral para o que saiu, verde-água para o que entrou e para a sobra.
- Ações: Gasto, Entrada, Filtrar (folha com tipo, ordem, banco e forma) e Mais (importar extrato ou planilha, organizar
  nomes, editar categorias).
- Compras no cartão do mês viram um cartão de dica que leva aos Cartões (continuam fora da lista, como no computador).
- As categorias viram pílulas que deslizam e filtram com um toque; abaixo, o calendário do mês (fora do simples) e o dia
  escolhido, depois os lançamentos num cartão por dia (com o saldo do dia), ou num cartão só em "Maiores".

**Contas do mês** (`src/movel/telas/ContasMovel.tsx`; cadastro, linha do mês e `useEdicaoDeConta` vêm de `pages/Contas.tsx`):
- Topo: o que falta pagar (coral com conta atrasada, âmbar com contas a vencer, verde com tudo pago; a pílula "Pagar …"
  abre a conferência da próxima) → o que vai entrar ou já entrou (só com entradas fixas).
- Ações: Nova conta, Entrada fixa, Pagar (a próxima) e Todas (folha com as contas fixas para editar, pausar ou excluir).
- Aviso de meses anteriores com conta sem pagar como dica; a linha do mês (fora do simples); as contas em cartões
  Atrasadas, Esta semana, Mais à frente e Pagas. Tocar numa conta em aberto abre a conferência (nunca dá baixa direto);
  numa paga, o lançamento. "Parece que já foi pago" aparece embaixo da conta, com "É esse" e "Não é".

**Cartões** (`src/movel/telas/CartoesMovel.tsx`; as peças e os formulários vêm de `pages/Cartoes.tsx`):
- Topo: uma página por cartão ativo, no degradê da cor do cartão (tom `cor`), com a fatura do mês, a situação e "Paguei a
  fatura". Deslizar troca o cartão de baixo; abre no cartão da compra que acabou de ser lançada.
- Ações: Compra, Paguei (só com fatura para pagar), Editar e Novo cartão.
- Embaixo, do cartão escolhido: faturas que venceram sem pagar, a fatura do mês (linha do tempo, categorias, pagar,
  renegociar), as compras da fatura, o limite, as próximas faturas e as parceladas (fora do simples) e, no detalhado, as
  faturas resolvidas. Cartões arquivados no fim.

**Dívidas** (`src/movel/telas/DividasMovel.tsx`; números de `resumoDasDividas` em `lib/dividas.ts`, os mesmos do computador):
- Topo: o que você deve (coral com atraso, âmbar em dia; "Pagar o atrasado") → o que te devem. Deslizar troca o lado, no
  lugar das abas "Eu devo / Me devem".
- Ações: Pagar (ou Receber) a próxima e Nova dívida (ou "Alguém me deve").
- Cartões: cada dívida (quanto falta, quanto já foi pago, a próxima parcela; tocar abre a ficha com o calendário e o
  "Conferi com o banco"), quanto sai nos próximos meses (fora do simples), "Recebe todo mês" no lado "Me devem" (tocar
  abre a conferência) e as quitadas no mês.

**Metas** (`src/movel/telas/MetasMovel.tsx`; números de `resumoDasMetas` em `lib/metas.ts`, os mesmos do computador e da
Início; ficha e formulários de `pages/Metas.tsx`):
- Topo: guardado nas metas (com quantas foram batidas) → quanto guardar por mês para chegar nos prazos (ou quanto falta).
- Ações: Guardar e Retirar (com mais de uma meta, perguntam em qual), Criar meta e Modelos. A sobra do mês vira dica
  ("Guardar numa meta?"), já com o valor até o que falta.
- Cartões: as metas (quanto tem, de quanto, o ritmo ou o prazo; tocar abre a ficha), quando cada uma chega e quanto
  guardar por mês (detalhado) e as batidas. Sem metas, os modelos.

**Dinheiro guardado** (`src/movel/telas/GuardadoMovel.tsx`; contas em `useGuardado` e peças de `pages/Patrimonio.tsx`):
- Topo: tudo o que você tem (com a diferença para o mês anterior) → uma página por banco, na cor dele, com "Ver o banco".
- Ações: Novo banco, Continua igual (saldos herdados), Invest e Metas (cada uma só com o módulo ligado).
- Cartões: os bancos (tocar abre o banco), a reserva de emergência, como o total tem mudado (fora do simples) e os
  investimentos e outras moedas. O banco aberto tem o topo na cor dele, conta/caixinha/reserva para atualizar, os
  cartões do banco e os lançamentos do mês; "Todos" volta.

**Consultor** (`src/movel/telas/ConsultorMovel.tsx`). Regra: o Consultor monta a própria tela (`lib/composicao.ts` escolhe
ordem, desenho e tamanho; `lib/gosto.ts` aprende com o uso), então o celular **não** impõe cartões nem ordem.
- Topo: o veredito do próprio Consultor, a nota de 0 a 100 (cor pelo tom dela), e depois o plano de ação, com "Ver o
  plano".
- Ações: Plano e Objetivo (levam até a parte da tela) e Avisos (liga e desliga o aviso de reanálise).
- Logo abaixo, a tela que ele montou, com as mesmas peças e na mesma ordem do computador: manchete, perfil, o que mudou,
  agora, próximo passo (ou o plano inteiro no detalhado), objetivo e as faixas (favoritar, esconder, "outro jeito").
- `testar-movel.cjs` confere que os cartões vêm na mesma ordem no celular e no computador.

**Invest** (`src/movel/telas/InvestMovel.tsx`; estado, ações e janelas em `useInvestTela`, de `pages/Invest.tsx`):
- Topo: a carteira (com o resultado) → o que foi aportado → os proventos.
- Ações: Aplicar, Novo, Valores e Importar.
- Embaixo, as mesmas quatro abas, sem ícones para os nomes caberem. A aba Análises continua montada pelo próprio
  analista.

**Resumo do ano** (`src/movel/telas/AnoMovel.tsx`; números de `resumoDoAno` em `lib/calc.ts` e a grade `MesesDoAno` de
`pages/Ano.tsx`, os mesmos do computador):
- Topo: quanto sobrou (ou faltou) no ano → o que entrou (com quanto ficou com você) → o que saiu (com o gasto médio).
- Ações: ano anterior, próximo ano (o rótulo é o próprio ano) e "Mês atual", que volta ao ano e ao mês de hoje na Início.
- Embaixo: os meses do ano (tocar abre o mês na Início), o melhor mês e o gasto médio lado a lado, o gráfico mês a mês
  (fora do simples) e quanto sobrou em cada mês (detalhado). Ano sem lançamento: um cartão que convida a lançar.

**Escolher e arrumar os cartões** (`lib/widgets.ts`, `src/movel/FolhaDeCartoes.tsx`, migração 35):
- "+ Adicionar cartões" abre uma folha (`.folha-cartoes`, que rola: antes da correção de 12/12/2026 a folha não rolava e
  metade dos cartões ficava fora do alcance, no celular e no computador) com os cartões que não estão na Início, separados
  em "Números rápidos" e "Listas e gráficos". Cada um traz ícone, nome, o que mostra, o botão "Adicionar" e a prévia de
  verdade (os dados da pessoa, sem dar para tocar dentro). Dá para pôr vários de uma vez: o botão vira "Na Início" e a
  folha continua aberta; ao fechar ("Ver na Início"), a Início leva até o primeiro que entrou e acende a borda dele
  (`cartao-novo`). Cartão de módulo desligado aparece com "Ao adicionar, liga…".
- "Arrumar" mostra um cartão por linha, cada um com Subir, Descer e Tirar (botões de 44 px), a **alça para arrastar**
  (segurar e levar o cartão para outro lugar; perto da borda a tela rola sozinha; `moverCartaoPara`) e o **tamanho P, M ou
  G** (desde 12/12/2026; `tamanhosDoCelular`): P mostra 2 linhas da lista (ou o gráfico com 200 px), M 4 (300 px) e G 8
  (420 px); o pequeno em G ocupa a linha toda com o número maior. O Resumo e o Gasto do mês não mudam de tamanho. O tamanho
  fica em `perfis.celular.inicio.noCelular` (o do computador continua em `tamanhos`, um não mexe no outro). Subir, descer e
  arrastar pulam os cartões escondidos. A barra "Segure a alça… · Pronto" fica presa acima das abas e o Kairo flutuante
  se esconde enquanto arruma. "Voltar ao modelo" desfaz tudo.
- Regras (puras, testadas em `scripts/painel/casos.ts`): sem arrumação, ou arrumada em outro jeito, vale o modelo do
  jeito (trocar de jeito recomeça pelo modelo; voltar ao jeito antigo devolve a arrumação). Cartão sem nada para mostrar
  some, mas guarda o lugar. Cartão tirado não volta sozinho. Cartão novo do app entra junto do vizinho do modelo. Cartão
  que a versão do app não conhece é ignorado.
- Gravação: `perfis.celular` (`{ v: 1, inicio: { base, ordem, removidos, em } }`), sempre também no aparelho; vale a
  cópia mais recente (`em`). A conta recebe a mudança 400 ms depois do último toque. Sem a migração 35 tudo funciona e
  fica só no aparelho. O `salvarPerfil` não envia `celular` (uma cópia velha apagaria a arrumação).

Testes: `node scripts/painel/testar.mjs` (grade, modelos e arrumação), `node scripts/app-de-demonstracao/testar-arrumar-inicio.cjs`
(folha, P/M/G, alça e largura no computador) e `node scripts/app-de-demonstracao/testar-movel.cjs`
(3 jeitos × 320/360/390/430 × escuro/claro, fonte 150% e 200%, toques de 44 px, fim da tela acima das abas, deslizar o
topo, folhas, tutorial, adicionar/tirar/subir com e sem a migração 35, de volta depois de recarregar e em outro
aparelho, e o computador sem nada do celular).

### 4.26 Revisão rápida e o efeito de cada lançamento (`lib/revisao.ts`, `components/Revisao.tsx`, migração 51)

Sem Open Finance, o app só sabe o que a pessoa lança. A revisão transforma o lançar num ritual curto, cuja recompensa é
uma informação útil (quanto deve sobrar, o que vence, o que sai até a próxima entrada), sem adivinhar o que falta.

- **Faixa na Início** (`FaixaDaRevisao`, computador e celular, logo abaixo das ações; nunca na conta nova): uma linha discreta
  com o estado das informações, "Revisado hoje às 9:40 · último lançamento ontem" (ou "Ainda sem revisão"), "Revisar" e o
  ícone para ajustar o convite. O último lançamento é o `created_at` mais novo (o momento em que foi gravado, não a data).
  No dia do convite, a linha vira um cartão: "Quer pôr o mês em dia?" com "Revisar agora", "Agora não" (adia para amanhã)
  e "Ajustar convite". Quem volta depois de 14 dias ou mais (sem revisar ou sem lançar) recebe "Que bom ver você por aqui"
  e "Recomeçar de hoje": não precisa recuperar o que passou. Nada de sequência que zera, contagem de dias seguidos ou culpa.
- **O convite** é só dentro do app (o OpusCash não tem notificações: nem push na web nem notificação local no Android). A
  pessoa escolhe "Todo dia", "A cada 3 dias" (padrão), "Toda semana" ou "Não convidar", na faixa ou no fim da revisão.
- **A revisão** (`RevisaoRapida`, sempre no mês de hoje: abrir troca o mês), em três passos:
  1. **O que mudou**: os lançamentos gravados depois da última revisão (sem revisão, os com data nos últimos 7 dias; a compra
     parcelada aparece uma vez). Tocar abre para corrigir ou excluir; "Completar" marca os sem descrição ou em "Outros".
     "Gasto" e "Entrada" lançam dali (o formulário abre por cima e a lista se atualiza). A pergunta "Ficou faltando lançar
     alguma coisa?" separa **sem movimentações** ("Não, está tudo aqui", guardado em `confirmouTudo`) de **sem informações**
     ("Pode faltar, lanço depois", ou sem resposta: o app não supõe nada). Quem volta depois de muito tempo tem também
     "Recomeçar de hoje" (`recomeco`).
  2. **O que vem por aí**: contas, faturas e parcelas atrasadas e dos próximos 7 dias (`tarefasDoMes`, a mesma lista da
     Início). "Já paguei" abre a conferência já preenchida (conta), o pagamento da fatura ou o da parcela: confirma sem
     digitar de novo. O resto do mês vira uma linha ("Mais 3 contas até o fim de dezembro").
  3. **Revisão concluída**: "Atualizado hoje. Tudo anotado: pode fechar o app."; a previsão do fim do mês (Deve sobrar /
     Pode faltar no dia N, com a conta escrita e quanto mudou com o que foi atualizado agora); **até a próxima entrada**
     (`ateAProximaEntrada`: da lista do que ainda vem no mês, quanto sai até o dia da próxima entrada prevista, contando o
     que já venceu; sem entrada no mês, até o fim do mês); o recebimento que já devia ter caído (a previsão conta com ele);
     o resultado até hoje ("Isso não é o saldo do banco") e, com o saldo de partida informado (4.15.1), o saldo calculado.
     No **crítico**, o selo e o motivo do estado do mês (`situacaoDoMes`) com "Decidir o que pagar primeiro" (abre o
     Planejamento); na **atenção** com conta atrasada, "Ver contas atrasadas"; no **favorável**, só "o mês fecha no azul"
     (nunca elogio quando o número aperta). Depois: quantos lançamentos e contas foram resolvidos nesta revisão, o que a
     pessoa respondeu sobre o que falta, "De onde vêm esses números" (recolhido) e o convite da próxima.
- **O efeito de cada lançamento** (`EfeitoDaAtualizacao`): ao fechar o formulário depois de lançar, corrigir ou excluir (a
  compra no cartão também), um cartão no canto (no celular, acima das abas) diz o que mudou no mês aberto: "Lançado: Mercado
  R$ 120", "Deve sobrar no dia 31 R$ 1.200", "R$ 120 a menos do que antes", o que sai até a próxima entrada e "Previsão com o
  que está no app". Lançamento de outro mês: "Ficou em jan de 2027. Os números de dezembro não mudam." com "Ver". "Corrigir"
  abre o lançamento. Os salvos com "Salvar e lançar outro" somam no mesmo cartão (o "antes" é o de antes do primeiro). Não
  aparece por cima da revisão (lá o resumo já mostra a mudança). A foto do mês vem de `useFotoDoMes` (as contas da Início).
- **Um aviso só depois de lançar.** A reanálise do Kairo ("Analisei a mudança", `AvisoReanalise`) causada pelo formulário de
  lançamento (aberto, gravando ou com o efeito na tela) ou pela revisão rápida não abre o aviso à parte: vira a última linha
  do efeito, "Kairo: nota 62 (+3)" (ou "sem mudança"; sem nota, o que mais mudou) com "Ver análise". Só entra a reanálise
  mais nova que a de quando o formulário abriu, e só com os avisos da análise ligados. Mudança feita fora do formulário
  (pagar conta, dívida, cartão) continua com o aviso do Kairo como antes. O "O que mudou" do Consultor segue igual.
- **Os de sempre** (`lib/deSempre.ts`, no formulário de lançamento novo): até 6 descrições repetidas (2 vezes ou mais nos
  últimos 120 dias, do mesmo tipo, sem compra no cartão nem pagamento de dívida), as mais usadas primeiro, com o último
  valor. Tocar preenche a descrição (e com ela categoria, forma e banco da última vez) e o valor, se o campo estiver vazio.
  Somem quando a descrição tem texto. O formulário diz "Só o valor é obrigatório. O resto você completa agora ou depois."
- **Gravação**: `perfis.revisao` (`{ v, em, confirmouTudo, recomeco, frequencia, adiadoAte, mudou }`), sempre também no
  aparelho; vale a cópia mais recente (`mudou`). Sem a migração 51 tudo funciona e fica só no aparelho. Não guarda valores.
- Testes: `node scripts/painel/testar.mjs` (casos "revisão" e "os de sempre") e
  `node scripts/app-de-demonstracao/testar-revisao.cjs [pasta]` (convite de recomeço, os três passos, atalhos, efeito com
  "Corrigir", a nota do Kairo no efeito sem o aviso à parte, "Agora não", sem a migração, depois de recarregar e no celular).
