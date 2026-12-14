<div align="center">

<img src="public/icon-512.png" alt="Logo do app Atendimentos" width="112">

# Atendimentos

**A agenda do consultório da Raquel Fróis, no celular.**

Marca as sessões, lança quem veio e quem faltou, avisa quando o pacote fecha
e mostra o que falta receber. Simples de usar e instala como app no Android e no iPhone.

[**Abrir o app**](https://jefsantana.github.io/Agenda-Psicologa/) ·
[**Ver a demonstração**](https://jefsantana.github.io/Agenda-Psicologa/demo/) (sem conta, dados fictícios)

![React 18](https://img.shields.io/badge/React-18-820AD1?logo=react&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite-6-820AD1?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-820AD1?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-820AD1?logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-instalável-820AD1?logo=pwa&logoColor=white)

</div>

---

## Telas

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/telas/hoje.png" alt="Tela Hoje" width="230"><br><b>Hoje</b><br>O dia, a próxima sessão e os pacotes que já dá para receber</td>
    <td align="center" width="33%"><img src="docs/telas/agenda.png" alt="Tela Agenda" width="230"><br><b>Agenda</b><br>A semana em grade, como a folha de papel. Tocar no vazio marca</td>
    <td align="center" width="33%"><img src="docs/telas/lancar.png" alt="Tela Lançar" width="230"><br><b>Lançar</b><br>Como foi? Atendido, Faltou, Mudou o dia ou Cancelou</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/telas/clientes.png" alt="Tela Clientes" width="230"><br><b>Clientes</b><br>Particular e convênio separados, com o que falta receber</td>
    <td align="center"><img src="docs/telas/ficha.png" alt="Ficha da cliente" width="230"><br><b>Ficha da cliente</b><br>Pacote, próximas sessões e histórico</td>
    <td align="center"><img src="docs/telas/receber.png" alt="Tela Receber" width="230"><br><b>Receber</b><br>Pacotes fechados com o botão Recebi e os que ainda estão em andamento</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/telas/mes.png" alt="Tela Mês" width="230"><br><b>Mês</b><br>Particular e cada convênio separados, com o total do mês</td>
    <td align="center"><img src="docs/telas/entrada.png" alt="Tela de entrada" width="230"><br><b>Entrada</b><br>E-mail e senha, ou a demonstração sem conta</td>
    <td align="center" valign="middle"><b>Convênios</b><br>Nome e valor por sessão de cada convênio. Abre pelo botão Convênios, no fim da tela Mês</td>
  </tr>
</table>

<sub>Imagens da demonstração, com clientes fictícios.</sub>

Feito com React 18, Vite 6, TypeScript e Supabase. Nenhum dado de paciente fica
no código: tudo fica no banco, protegido por RLS.

## Regras do consultório

- **Cada sessão dura 1 hora.** O app e o banco não deixam marcar duas pessoas no
  mesmo horário (regra `atendimentos_sem_conflito`). Falta, cancelamento e dia
  mudado liberam o horário.
- **Particular:** pacote de 4 sessões. Recebe depois da 4ª, e o app avisa. Falta
  cobrada conta no pacote; falta sem cobrança não conta.
- **Convênio:** cobra sessão a sessão, com o valor da tela Convênios.
- **Valor da sessão:** vem do convênio ou do campo "Valor por sessão" da cliente
  particular; sem isso, usa o da última sessão.
- **Sessão futura** só aceita Mudou o dia ou Cancelou. Atendido e Faltou
  aparecem 15 minutos antes do horário.
- O app avisa, sem travar, quando a cliente fica com mais de 4 sessões marcadas.

Situação no app → no banco: Atendido = `realizado`, Faltou = `falta` (com ou sem
cobrança), Mudou o dia = `remarcar` (e uma sessão nova `agendado` no dia novo),
Cancelou = `cancelado`, sessão marcada e ainda não lançada = `agendado`.

## Avisos no celular

A Raquel liga em **Hoje → Ligar avisos no celular**. São 4 avisos:

| Aviso | Quando | Tocar abre |
| --- | --- | --- |
| Sessão chegando ("Sessão com Lúcia às 9h", "Começa em 1 hora · Particular, 2ª sessão do pacote") | 1 hora antes | A sessão |
| Agenda do dia | A partir das 7h | Hoje |
| Pacote fechado | Quando a 4ª sessão é lançada | Receber |
| Sessão sem lançar | Às 20h | Hoje |

Como funciona: a função de servidor `avisos` (`supabase/functions/avisos`) roda a
cada 5 minutos pelo agendador do banco (pg_cron, job `avisos-no-celular`). As
chaves dos avisos ficam no cofre do banco (Vault), nunca no código. Para
desligar: `select cron.unschedule('avisos-no-celular');`

**No iPhone:** os avisos só funcionam com o app adicionado à Tela de Início
(iOS 16.4 ou mais novo). O iPhone sempre mostra a linha "from" + nome do app, e
não dá para tirar. O nome e o ícone ficam gravados no dia em que o app é
adicionado: para trocar, apague o ícone, adicione de novo e ligue os avisos de novo.

## Instalar no celular

- **Android:** abrir o endereço no Chrome → menu ⋮ → **Instalar app**.
- **iPhone:** abrir o endereço no Safari → **Compartilhar → Adicionar à Tela de Início**.

Se o app mudar de endereço (por exemplo, para a Vercel), instale de novo pelo
endereço novo e ligue os avisos de novo.

## Acesso

Só entra quem tem uma linha em `perfis_profissional` (a função `eh_psicologa()`
confere isso em todas as tabelas). Hoje a única conta liberada é a da Raquel.

O cadastro de contas novas está **desligado** no Supabase (Authentication → Sign
In / Providers → Email → "Allow new users to sign up"). O botão "Criar conta"
continua na tela, mas não cria conta enquanto isso estiver desligado. Mesmo com
o cadastro ligado, conta nova não vê nenhum dado até ganhar a linha em
`perfis_profissional`.

Para liberar alguém: Painel do Supabase → Authentication → Users → copiar o `id`
→ Table Editor → `perfis_profissional` → Insert row com esse `id` e o nome.
Para tirar o acesso, apague a linha.

Senha esquecida: "Esqueci a senha" na tela de entrada. No plano grátis, o
Supabase manda no máximo 2 e-mails por hora.

## Banco (Supabase, projeto raquel-frois-agenda)

| Tabela / função | Para quê |
| --- | --- |
| `pacientes` | Clientes (nome, ativa) |
| `atendimentos` | Cada sessão: dia, hora e situação |
| `lancamentos` | O valor cobrado e se já foi pago |
| `convenios` | Convênios e o valor por sessão |
| `cliente_valores` | Valor por sessão da cliente particular |
| `perfis_profissional` | Quem pode entrar |
| `push_inscricoes`, `push_enviados` | Celulares com avisos ligados e avisos já mandados |
| `salvar_atendimento()` | Grava a sessão e a cobrança juntas |
| `fim_da_sessao()` | Fim da hora da sessão, usado na trava de horário |

Os scripts de cada mudança estão em `supabase/` (`schema_v*.sql`).

## Rodar no computador

```
npm install
npm run dev
```

Sem `.env.local`, o app abre em **modo demonstração**. Para ligar ao banco,
copie `.env.example` para `.env.local` e preencha a chave **publicável**
(Painel → Settings → API). Nunca use a chave `service_role` aqui.

## Publicar

O GitHub Pages publica sozinho a cada envio para o ramo `main`
(`.github/workflows/deploy.yml`): o app na raiz e a demonstração em `/demo`
(`vite.demo.config.ts`). Usa os segredos `VITE_SUPABASE_URL` e
`VITE_SUPABASE_PUBLISHABLE_KEY` do repositório.

O `.github/workflows/supabase-keepalive.yml` faz uma consulta leve duas vezes por
semana para o Supabase grátis não pausar o projeto.

### Vercel (preparado, ainda não importado)

O `vercel.json` já define o build (`npm run build`, pasta `dist`).

1. Na Vercel, importe este repositório (Add New → Project).
2. Em Environment Variables, crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (a chave publicável, nunca a secreta).
3. No Supabase, em Authentication → URL Configuration → Redirect URLs, adicione o endereço novo com `/**` no final.

## App antigo

O app antigo saiu do `main` em 12/12/2026 (commit `f501ed3`). Em 14/12/2026
saíram também o robô de WhatsApp (`baileys-agenda/`) e os documentos antigos
(`docs/gates/`, `PRODUCT.md`, `REVIEW.md`). Tudo continua no histórico do Git.

Os 7 ramos antigos de setembro de 2026 ainda existem no GitHub, porque não deu
para apagá-los pela automação. Para apagar: no GitHub, abra o repositório →
**Branches** → lixeira ao lado de cada um. São todos, menos `main` e `app-novo`:
`audit/responsividade-mobile`, `feature/feriado-destaque-dashboard`,
`feature/feriados-brasilapi`, `feature/feriados-calendario`,
`feature/pwa-instalavel`, `fix/responsividade-mobile-v2` e `redesign-v6-tema`.

As tabelas antigas do banco (prontuários, evoluções, anexos, tarefas, mensagens
do robô) ficaram como estavam.
