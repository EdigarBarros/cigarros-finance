# App com dados de demonstração

Para ver e testar o app de verdade sem tocar no banco: um Supabase falso em memória (`servidor-falso.cjs`) serve o
`dist` e responde como o Supabase, com a conta inventada de `dados-de-demonstracao.cjs` (Marina, 10 meses de histórico).
Nada vem do banco de verdade.

```bash
VITE_SUPABASE_URL=https://fake.supabase.co VITE_SUPABASE_ANON_KEY=anon npm run build
npm i --no-save playwright && npx playwright install chromium
```

```js
const { iniciar } = require('./scripts/app-de-demonstracao/servidor-falso.cjs')
const demo = require('./scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const t = await iniciar({ perfil: demo.perfil, dados: demo.dados, porta: 4800, dpr: 2 })
await t.page.goto(`${t.url}#/cartoes`) // a página já entra logada como a Marina
await t.fechar()
```

`semColunas: { dividas: ['juros_mes'] }` simula uma migração que ainda não rodou (ler ou gravar a coluna dá o mesmo erro do Supabase).
Para os juros de atraso (migração 22): `semColunas: { dividas: ['atraso_juros_mes'] }`.

`ordemEstrita: true` recusa `order` por coluna que a tabela não tem (erro 42703, como o Supabase): pegou o backup que ordenava `meses` por `id`.

`assinatura: 'pix'` (ou outro status) muda a assinatura da conta; um objeto completo dá as datas: `assinatura: { status: 'pix', periodo_fim: '2026-12-01T00:00:00Z' }`.

`toque: true` abre como celular com tela de toque (para testar `page.touchscreen.tap`).

O `npm run build` acima é só para os testes; o site de verdade usa as variáveis do Supabase reais na Vercel.

## Regressões de metas e histórico de faturas

Depois do build com `fake.supabase.co` acima, rode:

```bash
node scripts/app-de-demonstracao/testar-correcoes.cjs
```

O teste cobre falhas de gravação e nova tentativa em metas, bloqueio de envio duplicado e carregamento de mais
de 1.000 faturas pagas, usando somente dados fictícios. Precisa do Playwright e de um Chromium disponível.
Para usar o Chromium do sistema em vez do navegador instalado pelo Playwright:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/app-de-demonstracao/testar-correcoes.cjs
```

## Planejamento do mês

Depois do build com Supabase fictício: `node scripts/app-de-demonstracao/testar-planejamento.cjs` (o cartão no Consultor
abre a mesa; arrastar uma conta para dentro de uma entrada, puxar a borda da fatia, o ajuste, "Montar pra mim", o
Consultor à esquerda na tela larga, Salvar plano, Descartar, a pergunta ao fechar sem salvar, o plano salvo depois de
recarregar, Esc e X; no celular, tocar na conta e depois na entrada, a bandeja presa embaixo e sem
rolagem de lado; nos temas escuro e claro, sem erro na página). Com `FOTOS=pasta`, salva capturas.
`node scripts/app-de-demonstracao/testar-a-receber.cjs`: o interruptor "Contar com quem me deve" (o Rafael da
demonstração vira uma barra, paga conta, a escolha fica salva, desligar tira), no computador e no celular.
`node scripts/app-de-demonstracao/testar-fatura-em-parte.cjs`: a fatura paga em parte entra na mesa só com o que falta.
`node scripts/app-de-demonstracao/testar-cofrinho-no-limite.cjs`: pagar a fatura com o cofrinho num cartão que ainda não está ligado à
caixinha pergunta se o cofrinho vira limite ("Sim" liga o cartão com o limite aprovado; "Não" não pergunta mais).
`node scripts/app-de-demonstracao/testar-limite-conferido.cjs`: conferir o limite com o banco (o PicPay mostra R$ 377 com
300 aprovados e R$ 70,48 no cofrinho: o app aprende 110%), o lembrete depois de guardar no cofrinho, "Agora não", guardar
R$ 10 sobe o limite R$ 11, sem a migração 50 tudo como antes, e o lembrete no celular.
`node scripts/app-de-demonstracao/testar-plano-travado.cjs`: depois de salvar o plano, a entrada lançada fica como "já caiu"
e a conta paga fica como "paga", travada (computador e celular).

## O Kairo redesenhando o Consultor

`node scripts/app-de-demonstracao/testar-kairo-arrancavel.cjs`: o Kairo do topo do Consultor vivo (cumprimenta, vira em 3D
para o ponteiro, cutucadas por região, irrita, vira de costas e o carinho desvira), arrancado (estica, "Plop!", bracinhos, a
seta nossa), tonto de balançar e se recuperando, "Ai!" na borda, foge parado e não foge puxado, cai até o fim da página com a
tela junto, volta para cima (em cinco tombos, os cinco jeitos: escalada, portal, helicóptero, balão, foguete) com curativo,
posto de volta em casa continua tonto até passar, pego subindo reclama e os adereços somem, os cinco jeitos de segurar (pelo
lugar onde pega; a rodinha troca) e as cinco lutas (em rodízio) com as mãos tocando a seta, o apito e o pato que leva o
cursor por 5 s (sem cliques) e devolve onde o mouse está (Esc devolve antes), Esc; no celular, com o dedo; com
animações reduzidas não sai do lugar.
`node scripts/app-de-demonstracao/testar-obra-do-kairo.cjs`: com algo mudado desde a última visita, o Kairo redesenha a
tela depois da abertura do app, sempre dentro da janela (1440 px e 390 px, sem rolagem de lado; no celular a tela rola até a
obra); sem mudança, nada anima; o Atualizar diz "Tudo em dia!" e, com um lançamento posto direto no banco falso ("outro
aparelho"), "Pronto! Achei novidades."; no fim nada fica apagado e o Kairo volta ao topo; com animações reduzidas não há obra.
Com `FOTOS=pasta`, salva capturas.

## O painel do Kairo nas outras telas

`node scripts/app-de-demonstracao/testar-painel-do-kairo.cjs`: o painel em desenhos e quase sem palavras (a nota num anel
em volta do Kairo, três mostradores — atrasado ou "Em dia", o mês em barras com sinal e cor, hoje — e até 3 ações sem
parágrafo, sem repetir o atraso); os valores cabem inteiros, o painel cabe na tela sem rolar; o mostrador do atraso leva até
onde se resolve, "Agora não" tira o conselho, o olho esconde o Kairo e "Consultor" leva ao Consultor. Marina e Diego, em
1440, 390 e 320 px, claro e escuro, sem erro na página. Com `FOTOS=pasta`, salva capturas.

## Dívida paga antes do começo

`node scripts/app-de-demonstracao/testar-divida-paga-antes.cjs`: o caso do cliente da moto (48 × R$ 643,95, começo e 1ª
parcela em 27/11, pagou a 1ª no dia 23): o pagamento desconta, a dívida fica em dia e editar sem mudar o que falta não cria
ajuste de saldo.

## Cairo

`node scripts/app-de-demonstracao/testar-cairo.cjs`: o núcleo novo (`src/cairo`) roda dentro da análise sem erro, em quanto
tempo e sem violar a contagem única (pelo diagnóstico `globalThis.__cairo`, sem dado financeiro), no computador e no celular.

`node scripts/app-de-demonstracao/testar-decisoes.cjs`: no plano de ação do Consultor, o passo que depende de algo mostra, ao
abrir o "por quê", o selo, as premissas e as alternativas; nenhuma economia de R$ 0,00 prometida; sem rolagem de lado no
celular com o porquê aberto; temas escuro e claro, sem erro na página. Com `FOTOS=pasta`, salva capturas.

## Várias contas no mesmo aparelho

Depois do build com Supabase fictício: `node scripts/app-de-demonstracao/testar-contas.cjs` (limpeza de sessões antigas, troca com
senha, isolamento entre abas, recuperação, saída e perfis no PC e no celular).

## Celular (moldura e Início)

Depois do build com Supabase fictício:

```bash
node scripts/app-de-demonstracao/testar-movel.cjs
```

Com a data presa em 16/11/2026, nos três jeitos, em 320, 360, 390 e 430 px e nos temas escuro e claro: sem rolagem de
lado, nada fora da tela, toques do topo, das ações e das abas com 44 px e o fim da tela acima da barra de baixo; a fonte
a 150% e 200%; o topo que desliza (ponto e cor), a conta que abre a conferência, as folhas "Mais", da conta e dos meses,
a busca do topo, os alvos do tutorial e o computador sem nada do celular. (Os antigos `testar-inicio-simples.cjs` e
`testar-inicio-detalhado.cjs` saíram: conferiam a Início dos três jeitos no celular, que deu lugar a esta.)

## Arrasto do topo colorido no celular

```bash
node scripts/app-de-demonstracao/testar-arrasto.cjs
```

Com o processador 4× mais lento, arrasta o topo de cada tela do celular com um dedo simulado: com o dedo na tela, nada além
dos pontos pode mudar (nem a lista de baixo, nem a posição da página); ao soltar, a página troca e encaixa.

## Parcela adiantada (entrada ou conta fixa)

Depois do build com Supabase fictício: `node scripts/app-de-demonstracao/testar-adiantada.cjs` (a mesma entrada fixa lançada
duas vezes em novembro vira a de dezembro, "recebido adiantado"; Desfazer reabre dezembro).

## Cartões redimensionáveis da Início do computador

Depois do build com Supabase fictício: `node scripts/app-de-demonstracao/testar-grade-pc.cjs` (com `FOTOS=pasta` salva
capturas). Faixa do topo verde com o selo do estado, nada sobreposto, puxar o canto (o cartão segue o mouse, a lista ganha
linhas, sem tarefa longa), arrastar troca a ordem, teclado na alça, tamanhos guardados depois de recarregar e a 1000 px.

`node scripts/app-de-demonstracao/testar-arrumar-inicio.cjs [pasta-para-fotos]` (jeito simples, 390 e 1440 px): a folha
"Adicionar cartões" rola até o último cartão, põe dois de uma vez e a Início acende o primeiro que entrou; no celular, o
tamanho P no Contas do mês (2 linhas) e arrastar o último cartão pela alça até o topo (a tela rola sozinha), os dois
guardados depois de recarregar; no computador, nenhum pequeno com a linha toda e o botão de largura, guardado depois de
recarregar.

## Formulário de lançamento

`node scripts/app-de-demonstracao/testar-lancamento.cjs [pasta-para-fotos]`: a Marina ganha corridas de Uber no Pix do Itaú e
uma no cartão Nubank (com a data do vencimento da fatura, depois de todas). Digitar "Uber" abre no Pix, com o Itaú e
Transporte, e a linha "Como você costuma lançar"; "Uber débito" vai no débito; Enter na descrição salva (o Uber novo fica
no Pix); "Mais opções" começa fechado e mostra a conta do mês e o dinheiro guardado ao tocar; no computador as escolhas
cabem sem rolar e a descrição fica na coluna do valor; no celular a descrição aparece sem rolar e o formulário ficou curto.

## Cartões no computador (carteira 3D)

Depois do build com Supabase fictício: `node scripts/app-de-demonstracao/testar-carteira-pc.cjs` (os cartões aparecendo pela
fenda, o cartão saindo com animação, as cinco abas e as setas, trocar de cartão mantendo a aba, Esc e "Guardar na carteira",
a faixa de atraso, a aba lembrada, 1000 px sem rolagem de lado, o jeito simples com 2 abas e Animações: Reduzidas sem voo).
Com `FOTOS=pasta`, salva capturas.

## Revisão rápida

`node scripts/app-de-demonstracao/testar-revisao.cjs [pasta-para-fotos]`: o convite na Início (os dados de demonstração param
semanas antes de hoje, então ele é o do recomeço), os três passos da revisão, os atalhos "de sempre" no formulário, "Revisão
concluída" com a previsão, o que sai até a próxima entrada e o convite da próxima (gravado em `perfis.revisao`), o efeito
depois de lançar com "Corrigir", "Agora não", sem a migração 51 (`semColunas: { perfis: ['revisao'] }`) e o celular.

## A jornada no Consultor

`dados-da-virada.cjs`: o Diego (2026 inteiro, tudo inventado): até julho, salário curto, dívidas crescendo e empréstimo
novo para fechar o mês; em agosto, emprego novo: corta gastos, quita o cheque especial e o empréstimo e começa a guardar.
`node scripts/app-de-demonstracao/testar-jornada.cjs` (relógio em 11/12/2026): o Consultor do Diego abre com o Kairo
comemorando a fase nova (uma vez: fechou, não volta depois de recarregar), a abertura diz "A virada", logo depois vêm as
conquistas ("Você quitou 2 dívidas", o guardado que cresceu), o antes × agora, o mês que vem e os 6 meses (com "Sem
dívidas"), o ponteiro no gráfico mostra o mês e, no celular, o topo abre com o capítulo; a Marina fica em outro capítulo,
sem comemoração e com os blocos em outra ordem. A tela não vira um paredão: de cara, a abertura, o que não pode esperar e
poucos blocos; o resto em "Ver mais do Kairo" (diz o que tem dentro, abre e fecha); as conquistas abrem com as 3 maiores; o
painel do Kairo mostra até 3 ações; no celular, o atalho "Objetivo" abre o "Ver mais" antes de rolar. Em 1440 px e 390 px, sem rolagem de lado e sem erro. Com `FOTOS=pasta`, salva capturas.

## A Análise do ano

`node scripts/app-de-demonstracao/testar-analise-do-ano.cjs` (relógio em 12/12/2026): com a Marina e o Diego, em 1440 px e
390 px. No Consultor, o cartão "A sua Análise de 2026 está pronta."; tocar abre a tela cheia, o Kairo chega pelo túnel e as
cenas passam na seta (abertura no portal, os números, mês a mês, os destaques, o filme do ano, o conselho para 2027 e a
constelação com o número da edição), sem texto quebrado e sem rolagem de lado. A seta para a esquerda volta, "Ver de novo"
conta com outras frases, Esc fecha e o cartão passa a "Rever". O endereço `#/analise-do-ano` abre direto; tocar à direita
avança, segurar pausa e o X fecha e limpa o endereço. Em 1440 px, o Kairo do canto oferece a análise numa das telas e tocar
no balão abre. O Diego tem outra edição (outras cores, outro filme). Em novembro, o cartão diz que abre em dezembro; com
Animações reduzidas, sem túnel e sem avançar sozinha. Com `FOTOS=pasta`, salva capturas de cada cena.
