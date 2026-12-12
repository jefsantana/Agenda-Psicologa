import { useEffect, useMemo } from 'react';
import { Link, Menu, Voltar } from '../comum';
import { IcDir, IcEsq, IcMais, IcZap } from '../icones';
import { ir } from '../rotas';
import { useDados } from '../store';
import { deDiaISO, diaISO, etiqueta, hora, inicioDoMes, linkWhatsApp, mesCapital, mesmoDia, nomeDia, pendente, proximaDaCliente } from '../util';

export function Agenda({ diaSel }: { diaSel: string | null }) {
  const { atendimentos, paciente, pacoteDe, cobrir } = useDados();
  const hoje = new Date();
  const sel = diaSel ? deDiaISO(diaSel) : hoje;
  const mes = inicioDoMes(sel);
  useEffect(() => cobrir(mes), [mes.getTime()]); // eslint-disable-line

  const porDia = useMemo(() => {
    const m = new Map<string, number>();
    atendimentos.forEach((a) => {
      if (a.status === 'cancelado' || a.status === 'remarcar') return;
      const k = diaISO(new Date(a.inicio));
      m.set(k, (m.get(k) ?? 0) + 1);
    });
    return m;
  }, [atendimentos]);

  const celulas: (Date | null)[] = [];
  for (let i = 0; i < mes.getDay(); i++) celulas.push(null);
  const ultimo = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= ultimo; d++) celulas.push(new Date(mes.getFullYear(), mes.getMonth(), d));

  const lista = atendimentos.filter((a) => mesmoDia(new Date(a.inicio), sel));
  const trocar = (d: Date) => location.replace(`#/agenda?dia=${diaISO(d)}`);
  const mudarMes = (n: number) => trocar(new Date(mes.getFullYear(), mes.getMonth() + n, 1));

  return (
    <>
      <main className="tela">
        <header className="entre">
          <div className="linha">
            <Voltar />
            <h1 className="titulo-m">
              {mesCapital(mes.getMonth())} <em style={{ fontWeight: 500 }}>{mes.getFullYear()}</em>
            </h1>
          </div>
          <div className="linha" style={{ gap: 6 }}>
            <button type="button" className="redondo press" aria-label="Mês anterior" onClick={() => mudarMes(-1)}>
              <IcEsq />
            </button>
            <button type="button" className="redondo press" aria-label="Próximo mês" onClick={() => mudarMes(1)}>
              <IcDir />
            </button>
          </div>
        </header>

        <section className="card-bloco mes">
          <div className="semana" aria-hidden="true">
            {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((l, i) => (
              <span key={i}>{l}</span>
            ))}
          </div>
          <div className="dias">
            {celulas.map((d, i) =>
              d ? (
                <button
                  key={i}
                  type="button"
                  className={'dia' + (mesmoDia(d, sel) ? ' sel' : '') + (mesmoDia(d, hoje) ? ' hoje' : '')}
                  aria-label={`${d.getDate()} de ${mesCapital(d.getMonth()).toLowerCase()}${porDia.get(diaISO(d)) ? `, ${porDia.get(diaISO(d))} sessões` : ''}`}
                  aria-pressed={mesmoDia(d, sel)}
                  onClick={() => trocar(d)}
                >
                  <span className="n">{d.getDate()}</span>
                  <span className={'ponto' + (porDia.get(diaISO(d)) && !mesmoDia(d, sel) ? ' tem' : '')} />
                </button>
              ) : (
                <span key={i} />
              )
            )}
          </div>
        </section>

        <section className="coluna">
          <div className="entre" style={{ padding: '0 4px', alignItems: 'baseline' }}>
            <h2 style={{ fontSize: 17, fontWeight: 600 }}>
              {mesmoDia(sel, hoje) ? 'Hoje, ' : ''}
              {nomeDia(sel)}, {sel.getDate()}/{String(sel.getMonth() + 1).padStart(2, '0')}
            </h2>
            <span className="detalhe">{lista.length ? `${lista.length} ${lista.length === 1 ? 'sessão' : 'sessões'}` : ''}</span>
          </div>
          {lista.length === 0 && <p className="vazio">Nenhuma sessão neste dia.</p>}
          <div className="coluna" style={{ gap: 6 }}>
            {lista.map((a) => {
              const p = paciente(a.paciente_id);
              const et = etiqueta(a, a.status === 'remarcar' ? proximaDaCliente(a, atendimentos) : null, pacoteDe(a.id));
              const zap = p && pendente(a) && new Date(a.inicio) >= new Date(new Date().setHours(0, 0, 0, 0)) ? linkWhatsApp(p, a) : null;
              return (
                <div key={a.id} className="card">
                  <button type="button" className="linha cresce" style={{ border: 'none', background: 'none', padding: 0, textAlign: 'left', minHeight: 44 }} onClick={() => ir(`lancar?at=${a.id}`)}>
                    <span style={{ width: 44, fontSize: 14, fontWeight: 600, color: 'var(--cinza)' }} className={a.status === 'remarcar' || a.status === 'cancelado' ? 'riscado' : ''}>
                      {hora(a.inicio)}
                    </span>
                    <span className="nome cresce">{p?.nome ?? 'Cliente'}</span>
                    <span className={'txt-' + et.tom} style={{ fontSize: 13, fontWeight: 600 }}>
                      {et.texto}
                    </span>
                  </button>
                  {zap && (
                    <a href={zap} target="_blank" rel="noreferrer" className="redondo" style={{ color: '#1E9E47', flex: 'none' }} aria-label={`Lembrar ${p?.nome} no WhatsApp`}>
                      <IcZap />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        <div style={{ height: 70 }} />
      </main>
      <Link to={`lancar?dia=${diaISO(sel)}`} className="fab press" aria="Lançar sessão neste dia">
        <IcMais t={24} />
      </Link>
      <Menu ativo="" />
    </>
  );
}
