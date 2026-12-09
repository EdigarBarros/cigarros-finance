-- Migração 51: a revisão rápida (lib/revisao.ts, components/Revisao.tsx).
-- Supabase > SQL Editor > New query > colar > Run. Só acrescenta e pode ser rodada de novo sem problema.
--
-- perfis.revisao (jsonb): a última revisão do mês e o convite para a próxima.
--   v              versão do formato (1)
--   em             quando a última revisão foi concluída (data e hora)
--   confirmouTudo  a pessoa confirmou que não faltava lançar nada até ali
--   recomeco       a revisão recomeçou de hoje (o que veio antes não foi conferido)
--   frequencia     de quanto em quanto tempo o convite aparece na Início: 'diaria', 'dias3', 'semanal' ou 'nunca'
--   adiadoAte      "Agora não": o convite só volta depois deste dia (AAAA-MM-DD)
--   mudou          quando mudou (o aparelho e o banco ficam com a mais recente)
-- Não guarda valores nem lançamentos. Sem esta migração o app funciona igual: a revisão fica guardada só no aparelho.
-- A tabela perfis já tem RLS (cada pessoa só lê e grava a própria linha); a coluna nova segue a mesma regra.

alter table public.perfis add column if not exists revisao jsonb;

notify pgrst, 'reload schema';
