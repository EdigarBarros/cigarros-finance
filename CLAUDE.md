# OpusCash: como trabalhar neste repositório

## Trabalho compartilhado com GPT/Codex

Antes de analisar ou alterar o projeto, leia também [`GPT.md`](GPT.md). Ele registra o trabalho feito pelo
GPT/Codex: alterações, problemas identificados, evidências, validações e pendências. Considere esse histórico
para continuar o trabalho sem desfazer mudanças intencionais nem repetir investigações já concluídas.
Confira o código atual: um problema registrado como pendente não significa que já foi corrigido.
Quando resolver uma pendência desse documento, atualize seu estado e registre como foi validada.

## Publicar (combinado com o dono do projeto)

Toda alteração pedida vai direto para o site, sem perguntar antes:

1. Desenvolva no branch da sessão, rode `npx tsc -b`, `npm run lint` e o build, e teste no app de demonstração
   (`scripts/app-de-demonstracao/`).
2. Commit e push no branch da sessão.
3. Abra o PR com base em **`claude/practical-mccarthy-qt2qoa`** (é o branch de produção da Vercel, não o `main`) e faça o
   merge (squash).
4. Acompanhe o deploy na Vercel (projeto `cigarros-finance`) até ficar `READY` e confira em
   `https://www.opuscash.com.br/versao.json` que o commit publicado é o novo.

O app Android (`android/`, Capacitor) leva o código do site dentro dele e **não** recebe o que vai para o site. Mudou tela,
texto ou banco de um jeito que o app precise? Gere a versão nova do app (README → App Android), aumentando o `versionCode`,
entregue o `.aab` assinado ao dono e diga que ele precisa enviar à loja.

Antes do merge, confira se o branch de produção andou (outra sessão pode ter publicado) e traga as mudanças para o seu
branch. Mudanças no banco (arquivos em `supabase/`) não se aplicam sozinhas: avise quais migrações rodar no Supabase.

## Novidades (pop-up depois de uma atualização)

O pop-up "Novidade" é publicado pelo dono no painel de suporte (tela Novidades); não é parte do seu trabalho. Se a mudança
for algo novo que a pessoa vê, no fim só ofereça um rascunho pronto (não publique): um `insert` em `public.novidades` com
`titulo`, até 4 `itens` (ícone do `components/Icone.tsx` + até 40 letras, em `pt`, `en` e `es`), `icone`, `cor` e `tela`,
sem `publicada_em`. Ele revisa e publica pelo painel.

## Onde está cada coisa

- `README.md`: o que o app faz e como colocar no ar.
- `docs/arquitetura-do-painel.md`: a lógica de cada tela e o guia de linguagem (textos sem jargão, botões com verbo).
- Início (seção 4.0.3 do mesmo documento): estado do mês, previsão explicada, comparação com o mês anterior e contas
  atrasadas/próximas saem de funções puras (`lib/situacaoDoMes.ts`, `lib/previsao.ts`, `lib/comparacao.ts`,
  `lib/paraFazer.ts`). Mexeu nelas? Rode `node scripts/painel/testar.mjs`.
- Cairo (motor financeiro novo, `src/cairo/`): dois Claudes trabalham nele em paralelo. Leia
  [`docs/cairo/contrato.md`](docs/cairo/contrato.md) e [`docs/cairo/coordenacao.md`](docs/cairo/coordenacao.md) antes de
  mexer (quem é dono de cada pasta, migrações reservadas, ordem de integração). `src/cairo/` não importa `src/lib`, React nem
  Supabase; a ponte é `src/lib/cairo.ts`. Mexeu no Cairo, em `qualidade/meses.ts`, `fatos/movimentos.ts` ou na ponte? Rode
  `node scripts/cairo/testar.mjs` e `node scripts/painel/testar.mjs`; no app de demonstração, `testar-cairo.cjs`.
- Decisões do Cairo (custos, quitação, planejador de pagamentos, parcela nova; `src/lib/decisoes/`, `lib/planejador.ts`):
  [`docs/cairo/decisao.md`](docs/cairo/decisao.md). Mexeu? Rode `node scripts/decisoes/testar.mjs` (e `avaliar` para o placar
  por consequências), `node scripts/cairo/integracao/testar.mjs` e, no app de demonstração, `testar-decisoes.cjs`.
  Desconto de quitar e de adiantar sai só do juro do contrato; o do atraso nunca entra nessa conta.
- Revisão rápida e o efeito de cada lançamento (seção 4.26 do mesmo documento): `lib/revisao.ts` e `lib/deSempre.ts` (puros),
  `components/Revisao.tsx`. Mexeu? Rode `node scripts/painel/testar.mjs` e, no app de demonstração, `testar-revisao.cjs`.
  Sem Open Finance: nada ali pode adivinhar o que falta lançar nem contar pendências que o app não conhece.
- Jornada (seção 4.7.6 do mesmo documento): o capítulo da vida financeira que monta o Consultor de cada pessoa sai de
  `lib/trajetoria.ts` e `lib/jornada.ts` (puros); a tela é `pages/Jornada.tsx`. Mexeu? Rode `node scripts/painel/testar.mjs`
  e, no app de demonstração, `testar-jornada.cjs`.
- Kairo nas telas e Análise do ano (seções 4.7.2 e 4.7.7 do mesmo documento): `lib/kairoDiz.ts`, `lib/naHora.ts` e
  `lib/analiseDoAno.ts` (puros); a tela é `pages/AnaliseDoAno.tsx`. Mexeu? Rode `node scripts/painel/testar.mjs` e, no app de
  demonstração, `testar-analise-do-ano.cjs` e `testar-painel-do-kairo.cjs`. Nada ali inventa fato: só o que os números sustentam.
- Invest (seção 4.22 do mesmo documento): o motor fica em `src/lib/invest/` (puro) e tem testes próprios. Mexeu em conta
  de carteira, rentabilidade, importação ou saldo? Rode `node scripts/invest/testar.mjs` e, se mexeu na migração,
  `scripts/invest/isolamento.sh`.

## Idiomas

Inglês e espanhol têm tradução nossa; os outros idiomas vêm do tradutor do Google (`src/lib/idioma.ts`).

- O app inteiro tem tradução nossa (página inicial, login, assinatura e todo o painel), menos as páginas legais
  (`components/Legal.tsx`, `lib/legal.ts`), que ainda usam o Google.
- Todo texto de tela novo passa por `tx('texto em português')` e ganha as versões `en` e `es` em
  `src/i18n/traducoes.json`. Valores entram por posição: `tx('Faltam {0} dias', n)`. Escreva a frase inteira em cada
  caso (`n === 1 ? tx('1 conta') : tx('{0} contas', n)`), nunca juntando pedaços (`${n} ${'conta'}s atrasada`).
- Meses e datas: use `MESES_NOME`, `fmtDataCurta`, `fmtDataLonga`, `fmtMesAno` e `LOCAL_DAS_DATAS` de `lib/format.ts`
  (já saem no idioma). `MESES` fica em português maiúsculo de propósito: é como a planilha de importação escreve.
- Não passe por `tx` o que vira dado ou serve para reconhecer dado (nomes de bancos e categorias em `lib/rotulos.ts`,
  `lib/categorias.ts`, `lib/bancos.ts`, leitura de extrato e planilha). Linha com `// sem-tx` o script não toca. Para tirar os textos de uma tela inteira: `node scripts/traducao/extrair.cjs <arquivo>`
  (confira a lista que ele imprime). `node scripts/traducao/extrair.cjs --faltando` mostra o que está sem tradução.
- Para conferir antes de trocar: `--simular`. Para tirar da lista o que ninguém usa mais:
  `node scripts/traducao/extrair.cjs --limpar $(grep -rl "tx(" src --include=*.ts --include=*.tsx)`.
