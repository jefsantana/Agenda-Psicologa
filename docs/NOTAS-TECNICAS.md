# Notas técnicas

Detalhes de como o app funciona por dentro. A apresentação está no [README](../README.md).

## Regras

- Cada sessão dura 1 hora. O app e o banco não deixam marcar duas pessoas no
  mesmo horário (regra `atendimentos_sem_conflito`, com `fim_da_sessao()`).
  Falta, cancelamento e dia mudado liberam o horário.
- Particular: pacote de 4 sessões. Recebe depois da 4ª. Falta cobrada conta no
  pacote; falta sem cobrança não conta.
- Convênio: cobra sessão a sessão, com o valor cadastrado do convênio.
- Valor da sessão: vem do convênio ou do "Valor por sessão" da cliente
  particular; sem isso, usa o da última sessão.
- Sessão futura só aceita Mudou o dia ou Cancelou. Atendido e Faltou aparecem
  15 minutos antes do horário.
- O app avisa, sem travar, quando a cliente fica com mais de 4 sessões marcadas.

Situação no app → no banco: Atendido = `realizado`, Faltou = `falta`, Mudou o
dia = `remarcar` (e uma sessão nova `agendado` no dia novo), Cancelou =
`cancelado`, sessão marcada e ainda não lançada = `agendado`.

## Avisos no celular

| Aviso | Quando | Tocar abre |
| --- | --- | --- |
| Sessão chegando | 1 hora antes | A sessão |
| Agenda do dia | A partir das 7h | Hoje |
| Pacote fechado | Quando a 4ª sessão é lançada | Receber |
| Sessão sem lançar | Às 20h | Hoje |

A função `avisos` (`supabase/functions/avisos`) roda a cada 5 minutos pelo
pg_cron. As chaves de envio ficam no Vault do banco, nunca no código. No iPhone,
os avisos só funcionam com o app adicionado à Tela de Início (iOS 16.4 ou mais novo).

## Acesso

Só entra quem tem uma linha em `perfis_profissional`; a função `eh_psicologa()`
confere isso nas regras de RLS de todas as tabelas. O cadastro de contas novas
fica desligado.

## Banco

| Tabela / função | Para quê |
| --- | --- |
| `pacientes` | Clientes |
| `atendimentos` | Cada sessão: dia, hora e situação |
| `lancamentos` | O valor cobrado e se já foi pago |
| `convenios` | Convênios e o valor por sessão |
| `cliente_valores` | Valor por sessão da cliente particular |
| `perfis_profissional` | Quem pode entrar |
| `push_inscricoes`, `push_enviados` | Celulares com avisos ligados e avisos já mandados |
| `salvar_atendimento()` | Grava a sessão e a cobrança juntas |

Os scripts de cada mudança estão em `supabase/`.

## Rodar no computador

```
npm install
npm run dev
```

Sem `.env.local`, o app abre em modo demonstração, com dados fictícios. Para
ligar a um banco, copie `.env.example` para `.env.local` e use só a chave
**publicável** do Supabase, nunca a `service_role`.

## Publicar

`.github/workflows/deploy.yml` publica no GitHub Pages a cada envio para o
`main`: o app na raiz e a demonstração em `/demo` (`vite.demo.config.ts`).
`supabase-keepalive.yml` faz uma consulta leve duas vezes por semana para o
projeto grátis não pausar.
