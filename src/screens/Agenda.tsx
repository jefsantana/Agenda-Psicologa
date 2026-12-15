import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Menu, Voltar } from '../comum';
import type { Atendimento } from '../data/types';
import { IcDir, IcEsq } from '../icones';
import { ir } from '../rotas';
import { useDados } from '../store';
import { deDiaISO, diaISO, hora, inicioDoDia, mesmoDia, nomeMes, pad, primeiroNome, somarDias } from '../util';

/*
 * Agenda em grade semanal, como a folha de papel do Jef:
 * horários à esquerda, segunda a sexta em colunas, uma semana por vez.
 */

const SIGLAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
// O dia inteiro, de 0h a 23h. A grade abre já nas 8h (ou na primeira sessão, se for mais cedo).
const HORA_INI = 0;
const HORA_FIM = 23;
const HORA_ABRIR = 8;

function segundaDe(d: Date): Date {
  const i = inicioDoDia(d);
  const dia = i.getDay();
  return somarDias(i, dia === 0 ? -6 : 1 - dia);
}

function tom(a: Atendimento): string {
  if (a.status === 'realizado') return 'ok';
  if (a.status === 'falta') return 'falta';
  return 'marcada';
}

export function Agenda({ diaSel }: { diaSel: string | null }) {
  const { atendimentos, paciente, cobrir } = useDados();
  const hoje = new Date();
  const sel = diaSel ? deDiaISO(diaSel) : hoje;
  const seg = segundaDe(sel);
  useEffect(() => cobrir(seg), [seg.getTime()]); // eslint-disable-line

  // Sessões da semana (sem as canceladas e as que mudaram de dia).
  const daSemana = useMemo(() => {
    const fim = somarDias(seg, 7);
    return atendimentos
      .filter((a) => {
        const d = new Date(a.inicio);
        return d >= seg && d < fim && a.status !== 'cancelado' && a.status !== 'remarcar';
      })
      .sort((a, b) => a.inicio.localeCompare(b.inicio));
  }, [atendimentos, seg.getTime()]); // eslint-disable-line

  // Segunda a sexta; sábado e domingo só se tiver sessão.
  const dias: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = somarDias(seg, i);
    const fimDeSemana = i >= 5;
    if (!fimDeSemana || daSemana.some((a) => mesmoDia(new Date(a.inicio), d))) dias.push(d);
  }

  // Todas as horas do dia.
  const horas: number[] = [];
  for (let h = HORA_INI; h <= HORA_FIM; h++) horas.push(h);

  // Ao abrir (e ao trocar de semana), começa nas 8h, ou na primeira sessão da semana se for mais cedo.
  const gradeRef = useRef<HTMLDivElement>(null);
  const abrirEm = Math.min(HORA_ABRIR, ...daSemana.map((a) => new Date(a.inicio).getHours()));
  useEffect(() => {
    const alvo = gradeRef.current?.querySelector<HTMLElement>(`[data-hora="${abrirEm}"]`);
    alvo?.scrollIntoView({ block: 'start' });
  }, [seg.getTime()]); // eslint-disable-line

  const celula = (d: Date, h: number) => daSemana.filter((a) => mesmoDia(new Date(a.inicio), d) && new Date(a.inicio).getHours() === h);

  const trocar = (d: Date) => location.replace(`#/agenda?dia=${diaISO(d)}`);
  const sexta = dias.length ? dias[dias.length - 1] : somarDias(seg, 4); // último dia mostrado
  const titulo =
    seg.getMonth() === sexta.getMonth()
      ? `${seg.getDate()} a ${sexta.getDate()} de ${nomeMes(seg.getMonth())}`
      : `${seg.getDate()} de ${nomeMes(seg.getMonth())} a ${sexta.getDate()} de ${nomeMes(sexta.getMonth())}`;

  return (
    <>
      <main className="tela agenda-grade">
        <header className="entre">
          <Voltar />
          <h1 className="agenda-titulo">AGENDA</h1>
          <span style={{ width: 44 }} />
        </header>

        <div className="entre" style={{ gap: 8 }}>
          <button type="button" className="redondo press" aria-label="Semana anterior" onClick={() => trocar(somarDias(seg, -7))}>
            <IcEsq />
          </button>
          <label className="semana-titulo press">
            {titulo}
            <input type="date" aria-label="Ir para outra data" value={diaISO(sel)} onChange={(e) => e.target.value && trocar(deDiaISO(e.target.value))} />
          </label>
          <button type="button" className="redondo press" aria-label="Próxima semana" onClick={() => trocar(somarDias(seg, 7))}>
            <IcDir />
          </button>
        </div>
        {!dias.some((d) => mesmoDia(d, hoje)) && (
          <button type="button" className="link-roxo" style={{ alignSelf: 'center', marginTop: -6 }} onClick={() => trocar(hoje)}>
            Voltar para esta semana
          </button>
        )}

        <div className="grade" ref={gradeRef} style={{ gridTemplateColumns: `46px repeat(${dias.length}, 1fr)` }}>
          <div className="grade-cab hora-cab">HORA</div>
          {dias.map((d) => (
            <div key={diaISO(d)} className={'grade-cab' + (mesmoDia(d, hoje) ? ' hoje' : '')}>
              <b>{SIGLAS[d.getDay()]}</b>
              <span>{d.getDate()}</span>
            </div>
          ))}

          {horas.map((h) => (
            <Linha key={h} h={h}>
              {dias.map((d) => {
                const lista = celula(d, h);
                const hh = `${pad(h)}:00`;
                if (lista.length === 0)
                  return (
                    <button
                      key={diaISO(d)}
                      type="button"
                      className="grade-vazia"
                      aria-label={`Marcar ${SIGLAS[d.getDay()].toLowerCase()} ${d.getDate()} às ${hh}`}
                      onClick={() => ir(`lancar?dia=${diaISO(d)}&hora=${hh}`)}
                    />
                  );
                return (
                  <div key={diaISO(d)} className="grade-cel">
                    {lista.map((a) => {
                      const p = paciente(a.paciente_id);
                      const hr = hora(a.inicio);
                      return (
                        <button key={a.id} type="button" className={'grade-sessao ' + tom(a)} onClick={() => ir(`lancar?at=${a.id}`)}>
                          {primeiroNome(p?.nome ?? 'Cliente')}
                          {!hr.endsWith(':00') && <small>{hr}</small>}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </Linha>
          ))}
        </div>

        <p className="grade-legenda">
          <i className="marcada" /> Marcada <i className="ok" /> Atendida <i className="falta" /> Faltou
        </p>
        <div style={{ height: 70 }} />
      </main>
      <Menu ativo="agenda" />
    </>
  );
}

function Linha({ h, children }: { h: number; children: ReactNode }) {
  return (
    <>
      <div className="grade-hora" data-hora={h}>{pad(h)}:00</div>
      {children}
    </>
  );
}
