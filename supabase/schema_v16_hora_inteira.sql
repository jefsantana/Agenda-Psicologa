-- v16: cada sessão ocupa 1 hora inteira (aplicado em 13/12/2026, a pedido do Jef).
-- Ninguém pode ser marcado dentro da hora de outra sessão ativa.
-- Faltas, canceladas e sessões com o dia mudado (remarcar) deixam o horário livre.
create or replace function public.fim_da_sessao(inicio timestamptz)
returns timestamptz language sql immutable parallel safe
set search_path = ''
as $$ select inicio + interval '60 minutes' $$;

alter table public.atendimentos drop constraint atendimentos_sem_conflito;
alter table public.atendimentos add constraint atendimentos_sem_conflito
  exclude using gist (tstzrange(inicio, public.fim_da_sessao(inicio)) with &&)
  where (status not in ('cancelado','falta','remarcar'));

-- Para desfazer (volta à regra da v15, que usa o fim salvo em cada sessão):
-- alter table public.atendimentos drop constraint atendimentos_sem_conflito;
-- alter table public.atendimentos add constraint atendimentos_sem_conflito
--   exclude using gist (tstzrange(inicio, fim) with &&)
--   where (status not in ('cancelado','falta','remarcar'));
-- drop function public.fim_da_sessao(timestamptz);
