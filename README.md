<div align="center">

<img src="public/icon-512.png" alt="Logo do app Atendimentos" width="112">

# Atendimentos

**A agenda de uma psicóloga, no celular.**

Marca as sessões, lança quem veio e quem faltou, avisa quando o pacote de
sessões fecha e mostra o que falta receber. Instala como app no Android e no iPhone.

[**Ver a demonstração**](https://jefsantana.github.io/Agenda-Psicologa/demo/)
<br><sub>Abre direto, sem conta, com clientes fictícios guardados só no seu navegador.</sub>

![React 18](https://img.shields.io/badge/React-18-820AD1?logo=react&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite-6-820AD1?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-820AD1?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-820AD1?logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-instalável-820AD1?logo=pwa&logoColor=white)

</div>

> [!NOTE]
> Este repositório é uma **apresentação**. O app foi feito sob medida para o
> consultório de uma profissional e é de **uso pessoal**: não é um produto aberto,
> não aceita cadastro e não guarda dados de outras pessoas. Para conhecer como ele
> funciona, use a [demonstração](https://jefsantana.github.io/Agenda-Psicologa/demo/).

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
    <td align="center"><img src="docs/telas/entrada.png" alt="Tela de entrada" width="230"><br><b>Entrada</b><br>Só a conta da profissional entra. Quem visita usa a demonstração</td>
    <td align="center" valign="middle"><b>Convênios</b><br>Nome e valor por sessão de cada convênio. Abre pelo botão Convênios, no fim da tela Mês</td>
  </tr>
</table>

<sub>Imagens da demonstração, com clientes fictícios.</sub>

## O que ele faz

- **Agenda da semana** em grade, como a folha de papel: um toque no horário vazio marca a sessão.
- **Lançar em poucos toques:** Atendido, Faltou, Mudou o dia ou Cancelou. Na falta, ela escolhe se cobra.
- **Pacote de 4 sessões** para particular: o app avisa quando fecha e o valor vai para Receber.
- **Convênio** cobrado sessão a sessão, com o valor de cada convênio.
- **Trava de horário:** cada sessão dura 1 hora e o app não deixa marcar duas pessoas na mesma hora.
- **Resumo do mês** separado em particular e cada convênio, com o total.
- **Avisos no celular:** sessão chegando, agenda do dia, pacote fechado e sessão sem lançar.

## Tecnologia

- **App:** React 18, Vite 6 e TypeScript, instalável como PWA.
- **Dados:** Supabase (Postgres) com RLS em todas as tabelas. Nenhum dado de paciente fica no código.
- **Avisos:** Web Push, enviados por uma função do Supabase que roda a cada 5 minutos.
- **Publicação:** GitHub Pages, com o app e a demonstração (`/demo`) publicados a cada envio para o `main`.

Detalhes técnicos em [docs/NOTAS-TECNICAS.md](docs/NOTAS-TECNICAS.md).
