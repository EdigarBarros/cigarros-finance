-- Migração 54: cada banco pode ter quantas caixinhas a pessoa quiser (pedido do dono em 19/12/2026).
-- Supabase > SQL Editor > New query > colar > Run. Só afrouxa uma regra e pode ser rodada de novo sem problema.
--
-- Os saldos (`meses.caixa`) e a configuração (`bancos.cofres`) já são jsonb e aceitam lugares novos. A única trava era a
-- regra de `lancamentos.guardado_tipo`, que só aceitava 'cc', 'caixinha' e 'reserva'. As caixinhas criadas pela pessoa têm
-- id 'cx-' seguido de letras minúsculas e números (ex.: 'cx-m4k2p9a'). Sem esta migração, guardar ou resgatar numa caixinha
-- nova é recusado pelo banco; as três de sempre continuam funcionando.

alter table public.lancamentos drop constraint if exists lancamentos_guardado_tipo_check;
alter table public.lancamentos add constraint lancamentos_guardado_tipo_check
  check (guardado_tipo is null or guardado_tipo in ('cc', 'caixinha', 'reserva') or guardado_tipo ~ '^cx-[a-z0-9]{1,16}$');

notify pgrst, 'reload schema';
