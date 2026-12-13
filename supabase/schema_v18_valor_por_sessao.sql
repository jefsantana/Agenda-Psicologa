-- v18: valor por sessão de cada cliente (pedido do Jef, 13/12).
-- Tabela nova, sem mexer em pacientes. Pacote particular = 4 × valor.
create table public.cliente_valores (
  paciente_id uuid primary key references public.pacientes(id) on delete cascade,
  valor_sessao numeric(10,2) not null check (valor_sessao >= 0),
  atualizado_em timestamptz not null default now()
);
alter table public.cliente_valores enable row level security;
create policy psicologa_acesso_total on public.cliente_valores for all to authenticated using (public.eh_psicologa()) with check (public.eh_psicologa());
revoke all on public.cliente_valores from anon;
grant select, insert, update, delete on public.cliente_valores to authenticated;
-- Desfazer: drop table public.cliente_valores;
