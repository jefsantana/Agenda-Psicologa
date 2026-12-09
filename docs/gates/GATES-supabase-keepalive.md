# GATES — Supabase keep-alive

Escopo: o projeto Supabase da agenda foi pausado por inatividade (plano grátis) e o app parou.
Workflow agendado faz uma consulta leve 2x por semana para manter o banco ativo.

- [x] G1: workflow existe com agendamento
  CHECK: grep -c "cron:" .github/workflows/supabase-keepalive.yml
  EXPECT: 1
- [x] G2: consulta usada pelo workflow responde 200 com a chave publicável
  CHECK: curl -s -o /dev/null -w '%{http_code}' -H "apikey: $KEY" "$URL/rest/v1/feriados?select=data&limit=1"
  EXPECT: 200
