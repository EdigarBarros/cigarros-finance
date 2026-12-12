-- Migração 53: caixinhas que rendem, dinheiro preso e o banco principal (tela Dinheiro guardado).
-- Supabase > SQL Editor > New query > colar > Run. Só acrescenta e pode ser rodada de novo sem problema.
--
--   bancos.principal  true no banco que a pessoa mais usa (o Itaú de quem gira tudo no Itaú): os lançamentos já vêm nele,
--                     e guardar e resgatar saem e voltam para ele. No máximo um por pessoa (índice abaixo).
--   bancos.cofres     como cada lugar do banco funciona, por tipo ('cc' conta, 'caixinha', 'reserva'), em JSON:
--                       nome      "Cofrinhos", "Caixinha Turbo" (opcional)
--                       rende     'nao' | 'cdi' | 'mes' | 'ano' | 'aprender' (null = a pessoa não disse)
--                       taxa      com 'cdi': % do CDI (100); 'mes': % ao mês; 'ano': % ao ano
--                       resgate   'livre' | 'parte' | 'preso' (null = não disse)
--                       preso     com 'parte': quanto fica preso
--                       presoAte  preso até este dia (AAAA-MM-DD), opcional
--                       leituras  [[dia, valor, quando foi digitado em ms], ...]: o valor que o app do banco mostrava,
--                                 de onde o app aprende quanto o dinheiro rende quando a pessoa não sabe a taxa
-- Os saldos continuam em public.meses (caixa), como antes. Sem esta migração o app guarda isso só no aparelho.
-- As colunas ficam sob as políticas que já existem em public.bancos (só o dono, com acesso).

alter table public.bancos add column if not exists principal boolean not null default false;
alter table public.bancos add column if not exists cofres jsonb;
alter table public.bancos drop constraint if exists bancos_cofres_check;
alter table public.bancos add constraint bancos_cofres_check
  check (cofres is null or (jsonb_typeof(cofres) = 'object' and pg_column_size(cofres) <= 65536));
create unique index if not exists bancos_um_principal on public.bancos (user_id) where principal;

notify pgrst, 'reload schema';

-- Reversão (não rodar à toa):
--   drop index if exists public.bancos_um_principal;
--   alter table public.bancos drop constraint if exists bancos_cofres_check;
--   alter table public.bancos drop column if exists cofres, drop column if exists principal;
