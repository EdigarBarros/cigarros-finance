-- Migração 47: versão por linha e histórico enxuto, para o Cairo reproduzir "o que o app sabia no dia D".
-- Supabase > SQL Editor > New query > colar > Run. Só acrescenta e pode ser rodada de novo sem problema.
--
-- Em cada tabela que o motor lê: versao (sobe 1 quando muda algo que importa) e alterado_em.
-- Mudar só descrição, nome ou nota não sobe a versão. Cada versão antiga fica em historico_de_linhas
-- (a linha como estava antes), por 18 meses. Sem esta migração o app funciona igual.
-- ATENÇÃO: rode primeiro numa janela tranquila e confira o tempo de uma importação de extrato grande.

create table if not exists public.historico_de_linhas (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  tabela      text not null,
  linha_id    text not null,
  versao      int not null,
  alterado_em timestamptz not null,
  op          text not null check (op in ('update', 'delete')),
  campos      jsonb not null
);
create index if not exists historico_de_linhas_linha_idx on public.historico_de_linhas (user_id, tabela, linha_id);
create index if not exists historico_de_linhas_data_idx on public.historico_de_linhas (alterado_em);

alter table public.historico_de_linhas enable row level security;
drop policy if exists "historico: so leitura do dono" on public.historico_de_linhas;
create policy "historico: so leitura do dono" on public.historico_de_linhas for select using (auth.uid() = user_id);
-- Sem policy de insert/update/delete: só o gatilho (security definer) grava.

create or replace function public.cairo_versionar() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_ignora text[] := array['descricao', 'nome', 'nota', 'notas', 'updated_at', 'alterado_em', 'versao'];
  v_velho jsonb; v_novo jsonb; k text;
begin
  if tg_op = 'DELETE' then
    -- Apagar a conta apaga as linhas em cascata: aí não há mais dono para o histórico.
    if not exists (select 1 from auth.users where id = old.user_id) then return old; end if;
    insert into public.historico_de_linhas (user_id, tabela, linha_id, versao, alterado_em, op, campos)
    values (old.user_id, tg_table_name, coalesce(to_jsonb(old) ->> 'id', (to_jsonb(old) ->> 'ano') || '-' || (to_jsonb(old) ->> 'mes')), coalesce((to_jsonb(old) ->> 'versao')::int, 1),
            coalesce((to_jsonb(old) ->> 'alterado_em')::timestamptz, now()), 'delete', to_jsonb(old) - v_ignora);
    return old;
  end if;
  v_velho := to_jsonb(old) - v_ignora;
  v_novo := to_jsonb(new) - v_ignora;
  if v_velho is distinct from v_novo then
    insert into public.historico_de_linhas (user_id, tabela, linha_id, versao, alterado_em, op, campos)
    values (old.user_id, tg_table_name, coalesce(to_jsonb(old) ->> 'id', (to_jsonb(old) ->> 'ano') || '-' || (to_jsonb(old) ->> 'mes')), old.versao, old.alterado_em, 'update', v_velho);
    new.versao := old.versao + 1;
    new.alterado_em := now();
  else
    new.versao := old.versao;
    new.alterado_em := old.alterado_em;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['lancamentos', 'contas_fixas', 'dividas', 'divida_saldos', 'divida_partes',
    'divida_conferencias', 'cartoes', 'faturas_pagas', 'faturas_parciais', 'metas', 'meta_movimentos',
    'categorias', 'meses'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I add column if not exists versao int not null default 1', t);
      execute format('alter table public.%I add column if not exists alterado_em timestamptz not null default now()', t);
      execute format('drop trigger if exists cairo_versionar on public.%I', t);
      execute format('create trigger cairo_versionar before update or delete on public.%I for each row execute function public.cairo_versionar()', t);
    end if;
  end loop;
end $$;

-- Limpeza do que passou de 18 meses (chamar de vez em quando, ou agendar):
create or replace function public.cairo_limpar_historico() returns void
language sql security definer set search_path = public as $$
  delete from public.historico_de_linhas where alterado_em < now() - interval '18 months';
$$;
revoke all on function public.cairo_limpar_historico() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- Reversão (não rodar à toa): para cada tabela, drop trigger cairo_versionar e drop das colunas versao/alterado_em;
-- depois drop table public.historico_de_linhas e drop function public.cairo_versionar().
