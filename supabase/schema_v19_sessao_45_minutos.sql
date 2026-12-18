-- v19: cada sessão ocupa 45 minutos (aplicado em 18/12/2026, a pedido do Jef).
-- Ninguém pode ser marcado dentro dos 45 minutos de outra sessão ativa.
-- Falta e sessões com o dia mudado (remarcar) deixam o horário livre.
-- Não muda nenhum dado salvo: a regra olha só o início de cada sessão.
create or replace function public.fim_da_sessao(inicio timestamptz)
returns timestamptz language sql immutable parallel safe
set search_path = ''
as $$ select inicio + interval '45 minutes' $$;

-- A função entra no índice da regra, então a regra é recriada para usar o novo tempo.
alter table public.atendimentos drop constraint atendimentos_sem_conflito;
alter table public.atendimentos add constraint atendimentos_sem_conflito
  exclude using gist (tstzrange(inicio, public.fim_da_sessao(inicio)) with &&)
  where (status not in ('cancelado','falta','remarcar'));

-- Para voltar a 1 hora: troque '45 minutes' por '60 minutes' e rode o arquivo de novo.
