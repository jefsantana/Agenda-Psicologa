-- v10: guarda de onde para onde cada sessão foi reagendada (para o histórico da cliente).
-- Tabela nova; não mexe nas que já existem.
create table if not exists public.remarcacoes (
  id uuid primary key default gen_random_uuid(),
  de_atendimento uuid not null references public.atendimentos(id) on delete cascade,
  para_atendimento uuid not null references public.atendimentos(id) on delete cascade,
  de_inicio timestamptz not null,
  para_inicio timestamptz not null,
  criado_em timestamptz not null default now()
);
create index if not exists remarcacoes_de_idx on public.remarcacoes (de_atendimento);
alter table public.remarcacoes enable row level security;
drop policy if exists psicologa_acesso_total on public.remarcacoes;
create policy psicologa_acesso_total on public.remarcacoes
  for all to authenticated using (eh_psicologa()) with check (eh_psicologa());
