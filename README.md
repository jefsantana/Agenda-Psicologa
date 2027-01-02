<div align="center">

<img src="public/icon-512.png" alt="Logo do app Atendimentos" width="112">

# Atendimentos

**A agenda de uma psicóloga, no celular.**

Sessões, horários livres, faltas e o que falta receber, num app que instala no Android e no iPhone.

[**Ver a demonstração**](https://jefsantana.github.io/Agenda-Psicologa/demo/)
<br><sub>Sem conta, com pacientes fictícios.</sub>

![React 18](https://img.shields.io/badge/React-18-820AD1?logo=react&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite-6-820AD1?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-820AD1?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-820AD1?logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-instalável-820AD1?logo=pwa&logoColor=white)

</div>

> [!NOTE]
> Repositório de apresentação. O app é de uso pessoal de uma profissional e não aceita cadastro.

---

## Telas

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/telas/hoje.png" alt="Tela Hoje" width="230"><br><b>Hoje</b><br>O dia e o que falta receber</td>
    <td align="center" width="33%"><img src="docs/telas/agenda.png" alt="Tela Agenda" width="230"><br><b>Agenda</b><br>A semana, das 7h às 21h</td>
    <td align="center" width="33%"><img src="docs/telas/livres.png" alt="Horários livres" width="230"><br><b>Horários livres</b><br>Os vagos de cada dia</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/telas/lancar.png" alt="Tela Lançar" width="230"><br><b>Lançar</b><br>Atendido ou Faltou</td>
    <td align="center"><img src="docs/telas/atencao.png" alt="Aviso de atenção" width="230"><br><b>Atenção</b><br>Confere antes de lançar o que já passou</td>
    <td align="center"><img src="docs/telas/clientes.png" alt="Tela Pacientes" width="230"><br><b>Pacientes</b><br>Por convênio, com a próxima sessão</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/telas/ficha.png" alt="Ficha do paciente" width="230"><br><b>Ficha do paciente</b><br>Valor, próximas sessões e histórico</td>
    <td align="center"><img src="docs/telas/receber.png" alt="Tela Receber" width="230"><br><b>Receber</b><br>Separado por convênio</td>
    <td align="center"><img src="docs/telas/mes.png" alt="Tela Resumo do mês" width="230"><br><b>Resumo do mês</b><br>O total por tipo de paciente</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/telas/convenios.png" alt="Tela Convênios" width="230"><br><b>Convênios</b><br>O valor de cada convênio</td>
    <td align="center"><img src="docs/telas/entrada.png" alt="Tela de entrada" width="230"><br><b>Entrada</b><br>Só a conta da profissional entra</td>
    <td align="center" valign="middle"><b>Avisos no celular</b><br>Sessão chegando e agenda do dia</td>
  </tr>
</table>

<sub>Imagens da demonstração, com pacientes fictícios.</sub>

## O que ele faz

- **Agenda:** semana das 7h às 21h, horários livres e trava de 45 minutos por sessão.
- **Lançar:** Atendido, Faltou ou Mudou o dia, com aviso de lançamento atrasado.
- **Receber:** cada sessão com o seu botão Recebi, separada por particular e por convênio, e o dia em que o dinheiro entrou (dá para corrigir depois).
- **Pacientes:** um quadro por convênio com a próxima sessão de cada um, busca pelo nome e arquivar quem parou de vir.
- **Avisos no celular:** sessão chegando, agenda do dia e sessão sem lançar.

<details>
<summary><b>Tecnologia e como funciona por dentro</b></summary>

### Tecnologia

- **App:** React 18, Vite 6 e TypeScript, instalável como PWA.
- **Dados:** Supabase (Postgres) com RLS em todas as tabelas. Nenhum dado de paciente fica no código.
- **Avisos:** Web Push, enviados por uma função do Supabase que roda a cada 5 minutos.
- **Publicação:** GitHub Pages e Vercel, com o app e a demonstração (`/demo`) publicados a cada envio para o `main`.

### Regras

- Cada sessão dura 45 minutos. O app e o banco não deixam marcar outra pessoa
  dentro desse tempo (regra `atendimentos_sem_conflito`, com `fim_da_sessao()`).
  Falta e dia mudado liberam o horário.
- Particular: sessão avulsa. Cada sessão atendida, ou falta cobrada, já pode
  ser recebida. O valor vem do "Valor por sessão" e pode ser trocado ao lançar.
- Convênio: cobra sessão a sessão, com o valor cadastrado do convênio. Quando
  esse valor muda, as sessões lançadas e ainda a receber passam para o valor
  novo; as já recebidas ficam como estão.
- Falta receber: soma toda sessão lançada e ainda não paga.
- Recebido: entra no mês do dia escolhido em "Quando recebeu?" (Hoje, Ontem ou
  Outro dia), não no dia do toque. Um toque na data do recebido corrige o dia e
  mantém a forma de pagamento.
- Valor da sessão: vem do convênio ou do "Valor por sessão" do paciente
  particular; sem isso, usa o da última sessão.
- Sessão futura só aceita Mudou o dia. Atendido e Faltou aparecem 15 minutos
  antes do horário.
- Sessão marcada que já terminou sem Atendido ou Faltou aparece como
  "Lançamento atrasado".
- Lançar ou marcar num dia ou horário que já passou pede confirmação antes de salvar.
- Os horários livres consideram 7h às 21h e os 45 minutos de cada sessão
  marcada; falta e dia mudado não ocupam horário.
- Na falta, ela escolhe se cobra. A busca pelo nome não liga para acento.
- Paciente arquivado sai da lista e o histórico fica guardado.
- Um toque no horário vazio da agenda marca a sessão, presencial ou online.
- Lançou por engano: um botão apaga a sessão, o valor e o pagamento, sem deixar registro.

Situação no app → no banco: Atendido = `realizado`, Faltou = `falta`, Mudou o
dia = `remarcar` (e uma sessão nova `agendado` no dia novo, ligada em
`remarcacoes`), sessão marcada e ainda não lançada = `agendado`.

### Avisos no celular

| Aviso | Quando | Tocar abre |
| --- | --- | --- |
| Sessão chegando | 1 hora antes | A sessão |
| Agenda do dia | A partir das 7h | Hoje |
| Sessão sem lançar | Às 20h | Hoje |

A função `avisos` (`supabase/functions/avisos`) roda a cada 5 minutos pelo
pg_cron. As chaves de envio ficam no Vault do banco, nunca no código. No iPhone,
os avisos só funcionam com o app adicionado à Tela de Início (iOS 16.4 ou mais novo).

### Acesso

Só entra quem tem uma linha em `perfis_profissional`; a função `eh_psicologa()`
confere isso nas regras de RLS de todas as tabelas. O cadastro de contas novas
fica desligado.

### Banco

| Tabela / função | Para quê |
| --- | --- |
| `pacientes` | Pacientes (`ativo` marca quem foi arquivado) |
| `atendimentos` | Cada sessão: dia, hora, situação e se é presencial ou online |
| `remarcacoes` | Liga a sessão que mudou de dia à sessão nova |
| `lancamentos` | O valor cobrado e se já foi pago |
| `convenios` | Convênios e o valor por sessão |
| `cliente_valores` | Valor por sessão do paciente particular |
| `perfis_profissional` | Quem pode entrar |
| `push_inscricoes`, `push_enviados` | Celulares com avisos ligados e avisos já mandados |
| `salvar_atendimento()` | Grava a sessão e a cobrança juntas |
| `fim_da_sessao()` | Fim da sessão (início + 45 minutos), usado pela trava de horário |

Os scripts de cada mudança estão em `supabase/`.

### Rodar no computador

```
npm install
npm run dev
```

Sem `.env.local`, o app abre em modo demonstração, com dados fictícios. Para
ligar a um banco, copie `.env.example` para `.env.local` e use só a chave
**publicável** do Supabase, nunca a `service_role`.

### Publicar

`.github/workflows/deploy.yml` publica no GitHub Pages a cada envio para o
`main`: o app na raiz e a demonstração em `/demo` (`vite.demo.config.ts`).
A Vercel também publica a cada envio para o `main` (`vercel.json`), com a
demonstração em `/demo`.
`supabase-keepalive.yml` faz uma consulta leve duas vezes por semana para o
projeto grátis não pausar.

</details>
