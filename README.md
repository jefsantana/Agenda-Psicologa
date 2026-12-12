# Atendimentos · Raquel Fróis

App simples para a Raquel lançar as sessões do dia a dia: quem veio, quem faltou,
quem reagendou ou desmarcou, e quem já pagou. Instala no celular Android pelo
Chrome (é um PWA) e usa o mesmo banco do Supabase que já existia.

Telas: **Hoje**, **Agenda**, **Lançar**, **Clientes**, **Histórico da cliente**,
**Recebimentos** e **Resumo do mês**.

Feito com React 18 + Vite 6 + TypeScript + Supabase. Sem dados de pacientes no
código: tudo fica no banco, protegido por RLS.

> O que existia antes neste repositório e continua aqui: o robô de WhatsApp
> (`baileys-agenda/`), os scripts do banco (`supabase/`), os documentos (`docs/`)
> e as automações do GitHub (`.github/`). O app antigo continua no ramo `main`
> até o app novo ser aprovado.

---

## Ver o app com dados de exemplo (sem banco)

```
npm install
npm run dev
```

Sem um `.env.local`, o app abre em **modo demonstração**, com clientes fictícias
guardadas só no navegador. Para forçar a demonstração: `VITE_DEMO=1 npm run dev`.

## Rodar ligado ao Supabase

Copie `.env.example` para `.env.local` e preencha a chave **publicável**
(Painel → Settings → API). Nunca use a chave `service_role` aqui.

```
VITE_SUPABASE_URL=https://soipxtrqzqmilpiblwcr.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
```

## Como o app usa o banco

Nenhuma tabela nova. O app usa as que já existiam:

| Tabela / função | Para quê |
| --- | --- |
| `pacientes` | Clientes (nome, WhatsApp, ativa) |
| `atendimentos` | Cada sessão: dia, hora e situação |
| `lancamentos` | O valor cobrado e se já foi pago |
| `perfis_profissional` | Quem pode entrar (a trava de acesso) |
| `salvar_atendimento()` | Grava a sessão e a cobrança juntas |

Situação da sessão no app → no banco: Aconteceu = `realizado`, Faltou = `falta`
(com ou sem cobrança), Reagendou = `remarcar` (e uma sessão nova `agendado` na
nova data), Desmarcou = `cancelado`, Agendada = `agendado`.

## Publicar

O GitHub Pages publica sozinho a cada envio para o ramo `main`
(`.github/workflows/deploy.yml`), usando os segredos `VITE_SUPABASE_URL` e
`VITE_SUPABASE_PUBLISHABLE_KEY` do repositório. Sem esses segredos o app mostra
"Falta configurar" em vez de abrir.

Para instalar no celular: abrir o endereço no Chrome do Android → menu ⋮ →
**Instalar app** (ou "Adicionar à tela inicial").

## Antes de usar com pacientes reais

1. **Desligar o cadastro público de contas.** Painel → Authentication →
   Providers → Email → desmarcar "Enable signups".
2. **Liberar a conta da Raquel.** O login só mostra dados se a conta tiver uma
   linha em `perfis_profissional` com o mesmo `id` do usuário
   (Authentication → Users). Sem ela, o app mostra "Sua conta ainda não tem acesso".
3. **Senha forte** (12 caracteres ou mais) e, se quiser, "Leaked password
   protection" ligado em Authentication → Policies.
4. **Celular com bloqueio de tela.** O app fica logado no aparelho, como um app de banco.
