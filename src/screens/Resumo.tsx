import { Menu } from '../comum';
import { ir } from '../rotas';
import { useDados } from '../store';
import { brl, mesCapital } from '../util';
import { useState } from 'react';
import { Abre, doMes, mesDe, NavMes, pagoEm } from './Recebimentos';

export function Resumo({ q, sair }: { q: URLSearchParams; sair: () => void }) {
  const { atendimentos, repo, cobrancas, totalAReceber } = useDados();
  const mes = mesDe(q);
  const [verSemanas, setVerSemanas] = useState(false);
  const anterior = new Date(mes.getFullYear(), mes.getMonth() - 1, 1);

  const doM = atendimentos.filter((a) => doMes(a, mes));
  const recebidoEm = (m: Date) =>
    cobrancas
      .filter((c) => c.paga)
      .filter((c) => {
        const d = new Date(pagoEm(c) as string);
        return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth();
      })
      .reduce((s, c) => s + c.valor, 0);
  const recebido = recebidoEm(mes);
  const falta = totalAReceber;
  const recebidoAnt = recebidoEm(anterior);
  const sessoes = doM.filter((a) => a.status === 'realizado').length;
  const faltas = doM.filter((a) => a.status === 'falta').length;
  const clientes = new Set(doM.filter((a) => a.status === 'realizado' || a.status === 'falta').map((a) => a.paciente_id)).size;

  // Por semana do mês (1-7, 8-14, ...).
  const semanas = [0, 0, 0, 0, 0];
  doM.filter((a) => a.lancamento).forEach((a) => {
    const i = Math.min(4, Math.floor((new Date(a.inicio).getDate() - 1) / 7));
    semanas[i] += a.lancamento?.valor ?? 0;
  });
  const usadas = semanas.slice(0, Math.ceil(new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate() / 7));
  const maior = Math.max(1, ...usadas);

  let frase = '';
  if (recebidoAnt > 0 && recebido > 0) {
    const pct = Math.round(((recebido - recebidoAnt) / recebidoAnt) * 100);
    frase = pct === 0
      ? `Igual a ${mesCapital(anterior.getMonth()).toLowerCase()}.`
      : `${Math.abs(pct)}% ${pct > 0 ? 'a mais' : 'a menos'} que em ${mesCapital(anterior.getMonth()).toLowerCase()}.`;
  }

  return (
    <>
      <main className="tela">
        <header className="entre">
          <h1 className="titulo">Resumo</h1>
          <NavMes mes={mes} rota="mes" />
        </header>

        <div className="grande">
          <span style={{ fontSize: 14, opacity: 0.8 }}>Você recebeu</span>
          <strong style={{ fontSize: 34, fontWeight: 700 }}>{brl(recebido)}</strong>
          <span style={{ fontSize: 14, opacity: 0.8 }}>Ainda falta receber {brl(falta)}</span>
          {frase && <span style={{ fontSize: 13, color: '#D2A5FF' }}>{frase}</span>}
        </div>

        <div className="tres">
          <div className="mini"><strong>{sessoes}</strong><span>sessões feitas</span></div>
          <div className="mini"><strong>{faltas}</strong><span>{faltas === 1 ? 'falta' : 'faltas'}</span></div>
          <div className="mini"><strong>{clientes}</strong><span>{clientes === 1 ? 'cliente' : 'clientes'}</span></div>
        </div>

        <Abre titulo="Por semana" aberto={verSemanas} tocar={() => setVerSemanas(!verSemanas)} />
        {verSemanas && <section className="card-bloco coluna" style={{ gap: 12, padding: 16 }}>
          {usadas.map((v, i) => (
            <div key={i} className="coluna" style={{ gap: 4 }}>
              <div className="entre" style={{ fontSize: 13 }}>
                <span className="txt-cinza">Semana {i + 1}</span>
                <span style={{ fontWeight: 600 }}>{brl(v)}</span>
              </div>
              <div className="barra"><div style={{ width: `${(v / maior) * 100}%` }} /></div>
            </div>
          ))}
        </section>}

        <button type="button" className="btn claro press" onClick={() => ir('convenios')}>
          Convênios
        </button>

        <div style={{ flex: 1 }} />
        {!repo.demo && (
          <div className="dois">
            <button type="button" className="btn claro press" onClick={() => ir('senha')}>
              Trocar senha
            </button>
            <button type="button" className="btn claro press" onClick={sair}>
              Sair da conta
            </button>
          </div>
        )}
      </main>
      <Menu ativo="mes" />
    </>
  );
}
