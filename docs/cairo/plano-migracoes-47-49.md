# Plano das migrações 47 a 49 do Cairo (só plano, nada foi alterado)

Escrito em 09/12/2026 a partir de `src/cairo/`, `docs/cairo/{coordenacao,contrato,decisao}.md`, `GPT.md` e do PR #319.

## 1. Onde estamos

- O repositório tem as migrações 02 a 46, depois **50** (limite conferido) e **51** (revisão, já aplicada segundo o GPT.md).
  Os números 47, 48 e 49 continuam livres e reservados ao Cairo. Como todas as migrações do projeto são idempotentes
  ("add if not exists"), rodar 47–49 depois de 50 e 51 não causa problema.
- Nenhuma entrega publicada do Cairo depende das três. O que elas destravam (coordenacao.md, pedidos 1 a 5):
  - 47: reproduzir e avaliar decisões sem vazamento de futuro.
  - 48: prioridade da pessoa entre aparelhos (pedido 4) e declarações (hoje em `perfil.dispensadas`).
  - 49: registro das decisões e calibração com dados reais (pedido 5). Sem ele, faixas e "e se" seguem sem calibração.
- **Lacuna:** os pedidos 1, 2 e 3 (`categorias.essencial`, `dividas.juros_conhecido`, `dividas.credor_tipo`/`antecipacao`)
  precisam de coluna, mas **nenhum número reservado os cobre**. São eles que tiram o planejador do "antecipação
  desconhecida" e do "essencial inferido pelo nome". Proponho a migração **52** só para eles (colunas nulas, risco quase zero).
- **PR #319** (27/11, aberto, só documento): propõe um motor novo em `src/lib/motor/` com 8 etapas. Boa parte virou
  `src/cairo/` (qualidade, aprendizado, cenários, previsão, régua). O que ele ainda traz de útil: critérios de aceite
  (cobertura de 80% entre 75 e 85%, custo ≤ guloso) e as 5 perguntas ao dono. Ele mesmo diz para não fazer merge antes
  da aprovação. Recomendo **fechar sem merge**, aproveitando os critérios de aceite no plano de calibração.

## 2. Princípios (valem para as três)

1. Só acrescentar. Nada de `drop`/`alter type` em coluna existente. Script de reversão escrito junto, mas não aplicado.
2. O app funciona igual sem a migração (padrão da 51): o código detecta a falta da coluna/tabela e cai no comportamento atual.
3. RLS em tudo: cada pessoa só lê e grava as próprias linhas; teste de isolamento no estilo `scripts/invest/isolamento.sh`
   (novo `scripts/cairo/isolamento.sh`).
4. `src/cairo/` continua puro: leitura e gravação só pela ponte `src/lib/cairo.ts`.
5. O dono roda no Supabase. Eu não aplico nada pelo MCP sem ele pedir.

## 3. Migração 47: versão por linha e histórico enxuto

**O que faz**
- Em cada tabela que o motor lê (`lancamentos`, `contas_fixas`, `dividas`, `divida_saldos`, `divida_partes`,
  `divida_conferencias`, `cartoes`, `faturas_pagas`, `faturas_parciais`, `metas`, `meta_movimentos`, `categorias`, `meses`):
  `versao int not null default 1` e `alterado_em timestamptz not null default now()`.
- Gatilho `before update` que soma 1 em `versao` e atualiza `alterado_em` só quando um campo relevante mudou
  (valor, data, tipo, vencimento, juros, saldo, vínculo), para não inflar com edição de descrição.
- Tabela `historico_de_linhas` (`user_id`, `tabela`, `linha_id`, `versao`, `alterado_em`, `op`, `campos jsonb` só com os
  campos relevantes), alimentada pelo mesmo gatilho. Índice por (`user_id`, `tabela`, `linha_id`) e por `alterado_em`.
  Retenção de 18 meses, limpa por função agendada ou chamada no login.

**Para que serve no código:** `revelar(...)` e `trocarFuturo` passam a reconstruir "o que o app sabia no dia D"
(linhas com `alterado_em <= D`), e a régua deixa de depender de mundo sintético para medir vazamento.

**Riscos e cuidados**
- `lancamentos` é a tabela quente e a importação de extrato grava centenas de linhas: gatilho precisa ser leve e testado
  com 5 mil linhas. Se pesar, o histórico só entra para `lancamentos` quando a importação não for em lote.
- `add column ... default` em tabela grande é rápido no Postgres atual, mas confirmar o tamanho de `lancamentos` antes.
- O histórico de dívida já existe em parte (`divida_saldos`, `divida_conferencias`): não duplicar o que elas já guardam.

**Validação:** teste SQL (versão sobe só em mudança relevante), isolamento entre duas contas, tempo de importação antes/depois,
`node scripts/cairo/testar.mjs` com caso "o que se sabia no dia D".

## 4. Migração 48: eventos da pessoa

**O que faz:** tabela `eventos_da_pessoa`, **só acrescenta linhas**.
- Colunas: `id uuid`, `user_id`, `tipo text` (lista fechada por `check`: `prioridade`, `declaracao`, `aceite`, `recusa`),
  `chave text` (ex.: `prioridade:divida:<id>`, `mes-completo:2026-10`), `valor jsonb` (≤ 2 KB), `relogio bigint`,
  `aparelho text`, `criado_em`.
- `unique (user_id, aparelho, relogio)`. O estado vigente de uma `chave` é o evento de maior (`relogio`, `aparelho`):
  determinístico em qualquer aparelho, sem "o último a gravar apaga o outro".
- RLS com `select` e `insert` apenas; sem `update` nem `delete` para a pessoa. Limite de linhas por dia, como na 43.
- A exclusão de conta precisa apagar a tabela: conferir a função `excluir-conta` e usar `on delete cascade`.

**No código:** relógio lógico = maior relógio visto + 1. A ponte lê os eventos e entrega ao Cairo como `perfil`
declarado. Migração gradual: ler `perfil.dispensadas` **e** eventos, gravar nos dois por um período, depois só eventos.
A primeira tela é "o que pagar primeiro / pode esperar" (alimenta `prioridadePessoa` do planejador).

**Riscos:** crescimento da tabela (mitigar com compactação: guardar só os últimos N por chave, em função separada);
não guardar nada financeiro além da escolha.

## 5. Migração 49: registro de previsões e decisões, parâmetros por valor

**O que faz**
- `decisoes_registradas`: `id text` estável (`plano:escolha:Luz`), `user_id`, `dia`, `versao_contrato`, `decisao jsonb`
  (estado, regra, premissas como códigos), `entradas jsonb` (o que o planejador recebeu, por valor), `resultado jsonb null`.
  Chave única (`user_id`, `id`, `dia`) para gravar de novo sem duplicar. O `resultado` só se preenche depois, por função
  `registrar_resultado(...)`; o resto não muda.
- `previsoes_registradas`: o que o Cairo previu (faixas, horizonte) e depois o realizado, para medir cobertura.
- `parametros_cairo`: parâmetros usados por valor (peso do histórico, limiares), com versão, para reproduzir a decisão.

**Questões que são do dono (não só técnicas)**
- Isso grava **valores financeiros derivados** da pessoa por mais tempo. Está sob RLS e é dela, mas o texto de
  `components/Legal.tsx`/`lib/legal.ts` precisa dizer o que é guardado, para quê e por quanto tempo. Recomendo 18 meses
  e exclusão junto com a conta.
- O GPT.md proíbe registrar dados financeiros reais no repositório. Vale também para a calibração: ela roda no banco, e só
  relatórios agregados e anônimos voltam para o repositório.

**Calibração (critérios herdados do PR #319):** cobertura da faixa de 80% entre 75% e 85%; erro central não maior que a
linha de base; plano com custo ≤ guloso. Só depois disso a tela troca "condicional" por recomendação firme.

## 6. Migração 52 (nova, proposta): declarações que o planejador pede

`categorias.essencial boolean null`, `dividas.juros_conhecido boolean null`, `dividas.credor_tipo text null`,
`dividas.antecipacao text null`, com `check` de valores permitidos. Nulo continua significando "a pessoa não disse", e o app
infere como hoje. Código: `Formularios.tsx` (`FormDivida`), tela de categorias, contrato (`contratual` com taxa 0 só se
confirmado; `natureza: 'essencial'` declarada). Pode ir **primeiro**, porque não depende das outras e já melhora o planejador.

## 7. Ordem sugerida

1. (Opcional, rápida) 52: colunas declaradas + formulários. Dono roda o SQL.
2. 47: versão e histórico, com teste de carga na importação. Dono roda o SQL.
3. 48: eventos + tela de prioridade, leitura dupla com `dispensadas`.
4. 49: registro (depois de atualizar o texto legal), começando a gravar em segundo plano, sem tela.
5. Acumular de 4 a 8 semanas de registros, rodar a calibração, só então trocar a tela, uma capacidade por vez
   (ordem de integração do coordenacao.md, passos 4 e 5).

Cada etapa segue o CLAUDE.md: branch, `tsc -b`, lint, build, testes (`cairo`, `painel`, `decisoes`, integração), app de
demonstração, PR para `claude/practical-mccarthy-qt2qoa`, e aviso de qual SQL rodar. Mudou algo que o app Android precisa
ler (tabelas novas)? Gerar nova versão (versionCode acima de 43) e entregar o `.aab`.

## 8. Decisões que preciso do dono

1. Criar a migração 52 para os pedidos 1 a 3, ou encaixá-los dentro da 47?
2. Pode gravar o registro de decisões (49) com valores por 18 meses, com o texto legal atualizado?
3. Fecho o PR #319 sem merge?
4. Começo pela 52 e pela 47 (recomendado) ou pela 48, que entrega a tela de prioridade primeiro?
