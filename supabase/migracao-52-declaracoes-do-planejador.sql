-- Migração 52: o que a pessoa declara e o planejador do Cairo hoje só adivinha (pedidos 1, 2 e 3 de docs/cairo/coordenacao.md).
-- Supabase > SQL Editor > New query > colar > Run. Só acrescenta e pode ser rodada de novo sem problema.
--
-- Nulo sempre quer dizer "a pessoa não disse": o app continua inferindo como hoje.
--   categorias.essencial        true/false: a categoria é gasto essencial (moradia, comida, saúde...).
--   dividas.juros_conhecido     true com juros_mes 0 = "sem juros" confirmado; false = "não sei"; nulo = não disse.
--   dividas.credor_tipo         'instituicao', 'loja' ou 'pessoa'.
--   dividas.antecipacao         'desconto_contratual' ou 'sem_desconto': o que acontece ao adiantar parcelas.
-- Não guarda valores. As tabelas já têm RLS por usuário; as colunas novas seguem a mesma regra.
-- Sem esta migração o app funciona igual.

alter table public.categorias add column if not exists essencial boolean;
alter table public.dividas add column if not exists juros_conhecido boolean;
alter table public.dividas add column if not exists credor_tipo text;
alter table public.dividas add column if not exists antecipacao text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'dividas_credor_tipo_ck') then
    alter table public.dividas add constraint dividas_credor_tipo_ck
      check (credor_tipo is null or credor_tipo in ('instituicao', 'loja', 'pessoa'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'dividas_antecipacao_ck') then
    alter table public.dividas add constraint dividas_antecipacao_ck
      check (antecipacao is null or antecipacao in ('desconto_contratual', 'sem_desconto'));
  end if;
end $$;

notify pgrst, 'reload schema';

-- Reversão (não rodar à toa):
--   alter table public.categorias drop column if exists essencial;
--   alter table public.dividas drop column if exists juros_conhecido, drop column if exists credor_tipo, drop column if exists antecipacao;
