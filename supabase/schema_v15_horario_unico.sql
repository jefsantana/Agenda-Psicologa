-- v15: regra de horário único (aplicada em 13/12/2026).
-- Duas sessões não podem ocupar o mesmo horário.
-- Falta, cancelada e com o dia mudado ('remarcar') deixam o horário livre.
-- A regra já existia desde a v2, mas 'remarcar' ainda ocupava o horário.
alter table public.atendimentos drop constraint atendimentos_sem_conflito;
alter table public.atendimentos
  add constraint atendimentos_sem_conflito
  exclude using gist (tstzrange(inicio, fim) with &&)
  where (status not in ('cancelado', 'falta', 'remarcar'));

-- Para desfazer (volta à regra da v2):
-- alter table public.atendimentos drop constraint atendimentos_sem_conflito;
-- alter table public.atendimentos add constraint atendimentos_sem_conflito
--   exclude using gist (tstzrange(inicio, fim) with &&) where (status not in ('cancelado', 'falta'));
