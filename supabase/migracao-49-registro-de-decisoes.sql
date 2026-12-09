-- Migração 49: o registro do que o Cairo previu e recomendou, para avaliar e calibrar com a vida real.
-- Supabase > SQL Editor > New query > colar > Run. Só acrescenta e pode ser rodada de novo sem problema.
--
-- ATENÇÃO: isto guarda, por até 18 meses, os números que o Cairo usou em cada decisão (valores de contas, saldos e
-- previsões da própria pessoa). Só rode depois de publicar o texto da Política de privacidade que diz isso
-- (rascunho em docs/cairo/texto-legal-registro-de-decisoes.md).
--
--   decisoes_registradas    uma linha por decisão mostrada e por dia: a decisão (estado, regra, premissas como códigos),
--                           as entradas por valor e, depois, o que aconteceu (resultado). Só o resultado se preenche depois,
--                           pela função registrar_resultado; o resto nunca muda.
--   previsoes_registradas   o que foi previsto (faixas) e, depois, o que aconteceu (realizado).
--   parametros_cairo        os parâmetros usados, por valor, para reproduzir a decisão.
-- Cada pessoa só lê e grava as próprias linhas. Apagam-se com a conta e depois de 18 meses.
-- Sem esta migração o app funciona igual: nada é registrado.

create table if not exists public.decisoes_registradas (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users on delete cascade,
  decisao_id      text not null check (char_length(decisao_id) between 1 and 160),
  dia             date not null,
  versao_contrato text not null check (char_length(versao_contrato) <= 20),
  decisao         jsonb not null check (pg_column_size(decisao) <= 8192),
  entradas        jsonb not null check (pg_column_size(entradas) <= 32768),
  resultado       jsonb check (resultado is null or pg_column_size(resultado) <= 4096),
  resultado_em    timestamptz,
  criado_em       timestamptz not null default now(),
  unique (user_id, decisao_id, dia)
);
create index if not exists decisoes_registradas_data_idx on public.decisoes_registradas (criado_em);

create table if not exists public.previsoes_registradas (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users on delete cascade,
  previsao_id     text not null check (char_length(previsao_id) between 1 and 160),
  dia             date not null,
  alvo            date not null,
  versao_contrato text not null check (char_length(versao_contrato) <= 20),
  previsao        jsonb not null check (pg_column_size(previsao) <= 8192),
  realizado       jsonb check (realizado is null or pg_column_size(realizado) <= 4096),
  realizado_em    timestamptz,
  criado_em       timestamptz not null default now(),
  unique (user_id, previsao_id, dia)
);
create index if not exists previsoes_registradas_data_idx on public.previsoes_registradas (criado_em);

create table if not exists public.parametros_cairo (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  hash        text not null check (char_length(hash) between 8 and 80),
  parametros  jsonb not null check (pg_column_size(parametros) <= 8192),
  criado_em   timestamptz not null default now(),
  primary key (user_id, hash)
);

do $$
declare t text;
begin
  foreach t in array array['decisoes_registradas', 'previsoes_registradas', 'parametros_cairo'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "registro: o dono le" on public.%I', t);
    execute format('create policy "registro: o dono le" on public.%I for select using (auth.uid() = user_id)', t);
    execute format('drop policy if exists "registro: o dono acrescenta" on public.%I', t);
    execute format('create policy "registro: o dono acrescenta" on public.%I for insert with check (auth.uid() = user_id)', t);
  end loop;
end $$;
-- Sem policy de update nem delete.

-- Teto de gravações por dia (um app com defeito não enche o banco).
create or replace function public.cairo_limite_de_registros() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.decisoes_registradas where user_id = new.user_id and criado_em > now() - interval '1 day') >= 500
     and tg_table_name = 'decisoes_registradas' then
    raise exception 'limite diário de registros atingido' using errcode = 'P0001';
  end if;
  if (select count(*) from public.previsoes_registradas where user_id = new.user_id and criado_em > now() - interval '1 day') >= 500
     and tg_table_name = 'previsoes_registradas' then
    raise exception 'limite diário de registros atingido' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists cairo_limite_de_registros on public.decisoes_registradas;
create trigger cairo_limite_de_registros before insert on public.decisoes_registradas
  for each row execute function public.cairo_limite_de_registros();
drop trigger if exists cairo_limite_de_registros on public.previsoes_registradas;
create trigger cairo_limite_de_registros before insert on public.previsoes_registradas
  for each row execute function public.cairo_limite_de_registros();

-- O que aconteceu: só preenche o que ainda está vazio, e só da própria pessoa.
create or replace function public.registrar_resultado(p_decisao_id text, p_dia date, p_resultado jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.decisoes_registradas set resultado = p_resultado, resultado_em = now()
  where user_id = auth.uid() and decisao_id = p_decisao_id and dia = p_dia and resultado is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.registrar_resultado(text, date, jsonb) from public, anon;
grant execute on function public.registrar_resultado(text, date, jsonb) to authenticated;

create or replace function public.registrar_realizado(p_previsao_id text, p_dia date, p_realizado jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.previsoes_registradas set realizado = p_realizado, realizado_em = now()
  where user_id = auth.uid() and previsao_id = p_previsao_id and dia = p_dia and realizado is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.registrar_realizado(text, date, jsonb) from public, anon;
grant execute on function public.registrar_realizado(text, date, jsonb) to authenticated;

-- Limpeza do que passou de 18 meses (chamar de vez em quando, ou agendar).
create or replace function public.cairo_limpar_registros() returns void
language sql security definer set search_path = public as $$
  delete from public.decisoes_registradas where criado_em < now() - interval '18 months';
  delete from public.previsoes_registradas where criado_em < now() - interval '18 months';
  delete from public.parametros_cairo where criado_em < now() - interval '18 months';
$$;
revoke all on function public.cairo_limpar_registros() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- Reversão (não rodar à toa): drop table public.decisoes_registradas, public.previsoes_registradas, public.parametros_cairo;
--   drop function public.registrar_resultado(text, date, jsonb), public.registrar_realizado(text, date, jsonb),
--   public.cairo_limite_de_registros(), public.cairo_limpar_registros();
