-- Migração 48: os eventos da pessoa (prioridade do que pagar primeiro, declarações, aceites e recusas) do Cairo.
-- Supabase > SQL Editor > New query > colar > Run. Só acrescenta e pode ser rodada de novo sem problema.
--
-- Só acrescenta linhas: nada é editado nem apagado pela pessoa. Cada aparelho grava com um relógio lógico (relogio) que só sobe;
-- o valor vigente de uma chave é o evento de maior (relogio, aparelho), igual em qualquer aparelho. Assim dois aparelhos
-- não se apagam, como acontecia no último-a-gravar-vence.
--   tipo   'prioridade' | 'declaracao' | 'aceite' | 'recusa'
--   chave  o que o evento diz (ex.: 'prioridade:divida:<id>', 'mes-completo:2026-10'), até 120 letras
--   valor  o conteúdo (até 2 KB): uma escolha, nunca um lançamento nem um valor em dinheiro além do que a pessoa decidiu
-- Sem esta migração o app funciona igual (as declarações ficam em perfil.dispensadas).

create table if not exists public.eventos_da_pessoa (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  tipo       text not null check (tipo in ('prioridade', 'declaracao', 'aceite', 'recusa')),
  chave      text not null check (char_length(chave) between 1 and 120),
  valor      jsonb not null default '{}'::jsonb check (pg_column_size(valor) <= 2048),
  relogio    bigint not null check (relogio >= 0),
  aparelho   text not null check (char_length(aparelho) between 1 and 40),
  criado_em  timestamptz not null default now(),
  unique (user_id, aparelho, relogio)
);
create index if not exists eventos_da_pessoa_chave_idx on public.eventos_da_pessoa (user_id, chave, relogio desc);

alter table public.eventos_da_pessoa enable row level security;
drop policy if exists "eventos: o dono le" on public.eventos_da_pessoa;
create policy "eventos: o dono le" on public.eventos_da_pessoa for select using (auth.uid() = user_id);
drop policy if exists "eventos: o dono acrescenta" on public.eventos_da_pessoa;
create policy "eventos: o dono acrescenta" on public.eventos_da_pessoa for insert with check (auth.uid() = user_id);
-- Sem policy de update nem delete: ninguém reescreve o que a pessoa disse.

-- Teto de gravações por dia, para um aparelho com defeito não encher o banco.
create or replace function public.cairo_limite_de_eventos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.eventos_da_pessoa where user_id = new.user_id and criado_em > now() - interval '1 day') >= 2000 then
    raise exception 'limite diário de eventos atingido' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists cairo_limite_de_eventos on public.eventos_da_pessoa;
create trigger cairo_limite_de_eventos before insert on public.eventos_da_pessoa
  for each row execute function public.cairo_limite_de_eventos();

-- O valor vigente de cada chave (maior relogio; em empate, o aparelho de nome maior).
create or replace view public.eventos_vigentes with (security_invoker = true) as
  select distinct on (user_id, chave) id, user_id, tipo, chave, valor, relogio, aparelho, criado_em
  from public.eventos_da_pessoa
  order by user_id, chave, relogio desc, aparelho desc;

-- Compactação: fica com os 20 mais recentes de cada chave da própria pessoa (chamada pelo app de vez em quando).
create or replace function public.cairo_compactar_eventos() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with ordem as (
    select id, row_number() over (partition by chave order by relogio desc, aparelho desc) as r
    from public.eventos_da_pessoa where user_id = auth.uid()
  ), apagadas as (
    delete from public.eventos_da_pessoa e using ordem o where e.id = o.id and o.r > 20 returning 1
  ) select count(*) into n from apagadas;
  return n;
end $$;
revoke all on function public.cairo_compactar_eventos() from public, anon;
grant execute on function public.cairo_compactar_eventos() to authenticated;

notify pgrst, 'reload schema';

-- Reversão (não rodar à toa): drop view public.eventos_vigentes; drop table public.eventos_da_pessoa;
--   drop function public.cairo_limite_de_eventos(); drop function public.cairo_compactar_eventos();
