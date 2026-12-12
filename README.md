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

## Criar conta e liberar acesso

A tela de entrada tem **Criar conta**. Qualquer pessoa que abrir o endereço pode
criar uma conta, mas a conta nova **não vê nenhum dado**: o banco só mostra os
atendimentos para quem tem uma linha em `perfis_profissional` (a função
`eh_psicologa()` confere isso em todas as tabelas). A conta nova cai na tela
"Sua conta ainda não tem acesso", e ela mesma não consegue se liberar.

Para liberar alguém: Painel do Supabase → Authentication → Users → copiar o
`id` da pessoa → Table Editor → `perfis_profissional` → Insert row com esse
`id` e o nome. Para tirar o acesso, apague a linha.

Para o cadastro funcionar, deixe ligado em Authentication → Sign In / Providers
→ Email → "Allow new users to sign up". Se "Confirm email" estiver ligado, a
pessoa recebe um e-mail para confirmar antes de entrar; nesse caso adicione o
endereço publicado em Authentication → URL Configuration.

## Antes de usar com pacientes reais

1. **Liberar só quem deve ver os dados**, como explicado acima.
2. **Senha forte** (12 caracteres ou mais) e, se quiser, "Leaked password
   protection" ligado em Authentication → Policies.
3. **Celular com bloqueio de tela.** O app fica logado no aparelho, como um app de banco.

## Publicar na Vercel

O app funciona na raiz de qualquer endereço (caminhos relativos e rotas com `#/`), então a Vercel publica sem ajuste extra. O `vercel.json` já define o build (`npm run build`, pasta `dist`).

1. Na Vercel, importe este repositório (Add New → Project).
2. Em Environment Variables, crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (as mesmas do GitHub Pages; a chave é a publicável, nunca a secreta).
3. No Supabase, em Authentication → URL Configuration → Redirect URLs, adicione o endereço novo com `/**` no final, para a recuperação de senha voltar para ele.
