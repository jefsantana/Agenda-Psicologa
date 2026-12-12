-- 12/12/2026: unimed_lancamentos passa a seguir a mesma trava das outras tabelas.
-- Antes a regra era "true" para qualquer conta logada; com o cadastro aberto no app,
-- uma conta nova (ainda não liberada) conseguiria ler e gravar nela.
alter policy psicologa_acesso_total on public.unimed_lancamentos
  using (public.eh_psicologa())
  with check (public.eh_psicologa());
