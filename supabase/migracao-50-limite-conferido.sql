-- Migração 50: conferir o limite do cartão com o banco (quanto a caixinha vale de limite).
-- Supabase > SQL Editor > New query > colar > Run. Só acrescenta e pode ser rodada de novo sem problema.
--
-- Em alguns bancos o dinheiro do cofrinho vira mais limite do que o valor guardado (no PicPay, R$ 50 viram R$ 55).
--   garantia_fator          quanto de limite cada R$ 1 da caixinha vira (1 = um para um). Aprendido em "Conferi com o banco".
--   limite_conferido_em     quando a pessoa conferiu o limite com o banco pela última vez (para lembrar de conferir de novo).
--   limite_conferido_valor  o limite máximo que o banco mostrava nessa conferência.
-- Sem esta migração o app funciona como antes: a caixinha vale um para um e o botão de conferir não aparece.
-- As colunas ficam sob as políticas que já existem em public.cartoes (só o dono, com acesso).

alter table public.cartoes add column if not exists garantia_fator numeric(6, 4) not null default 1;
alter table public.cartoes drop constraint if exists cartoes_garantia_fator_check;
alter table public.cartoes add constraint cartoes_garantia_fator_check check (garantia_fator > 0 and garantia_fator <= 3);
alter table public.cartoes add column if not exists limite_conferido_em timestamptz;
alter table public.cartoes add column if not exists limite_conferido_valor numeric(14, 2) check (limite_conferido_valor is null or limite_conferido_valor >= 0);

notify pgrst, 'reload schema';
