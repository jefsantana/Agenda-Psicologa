import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Menu, Voltar } from '../comum';
import type { Atendimento } from '../data/types';
import { IcDir, IcEsq } from '../icones';
import { ir } from '../rotas';
import { useDados } from '../store';
import { DURACAO_MIN, atrasada, choqueDeHorario, deDiaISO, diaISO, hora, inicioDoDia, mesmoDia, nomeMes, pad, primeiroNome, somarDias } from '../util';

/*
 * Agenda em grade semanal, como a folha de papel do Jef:
 * horários à esquerda, segunda a sexta em colunas, uma semana por vez.
 */

const SIGLAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
// Das 7h às 21h; abre mais linhas só se tiver sessão fora disso.
const HORA_INI = 7;
const HORA_FIM = 21;

function segundaDe(d: Date): Date {
  const i = inicioDoDia(d);
  const dia = i.getDay();
  return somarDias(i, dia === 0 ? -6 : 1 - dia);
}

function tom(a: Atendimento): string {
  if (atrasada(a)) return 'atrasada';
  if (a.status === 'realizado') return 'ok';
  if (a.status === 'falta') return 'falta';
  return 'marcada';
}

export function Agenda({ diaSel }: { diaSel: string | null }) {
  const { atendimentos, paciente, cobrir } = useDados();
  const hoje = new Date();
  const [livreSel, setLivreSel] = useState<string | null>(null);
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

  let hIni = HORA_INI;
  let hFim = HORA_FIM;
  daSemana.forEach((a) => {
    const h = new Date(a.inicio).getHours();
    hIni = Math.min(hIni, h);
    hFim = Math.max(hFim, h);
  });
  const horas: number[] = [];
  for (let h = hIni; h <= hFim; h++) horas.push(h);

  // Tocar no horário (coluna da esquerda) lança ou marca nesse horário: hoje, se hoje está na semana; senão, o primeiro dia mostrado.
  const diaDoHorario = dias.find((d) => mesmoDia(d, hoje)) ?? dias[0] ?? seg;

  // Horários livres de um dia (das 7h às 21h): cada hora cheia e o fim de cada sessão (para encaixar logo depois).
  const diaLivre = (livreSel && dias.find((d) => diaISO(d) === livreSel)) || diaDoHorario;
  function livresDe(d: Date): string[] {
    const minutos = new Set<number>();
    for (let h = HORA_INI; h <= HORA_FIM; h++) minutos.add(h * 60);
    daSemana.forEach((a) => {
      const ini = new Date(a.inicio);
      if (!mesmoDia(ini, d)) return;
      const m = ini.getHours() * 60 + ini.getMinutes() + DURACAO_MIN;
      if (m >= HORA_INI * 60 && m <= HORA_FIM * 60) minutos.add(m);
    });
    return [...minutos]
      .sort((x, y) => x - y)
      .filter((m) => {
        const t = new Date(d);
        t.setHours(Math.floor(m / 60), m % 60, 0, 0);
        return t.getTime() > hoje.getTime() && !choqueDeHorario(atendimentos, { inicio: t });
      })
      .map((m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  }
  const livres = livresDe(diaLivre);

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

        <div className="grade" style={{ gridTemplateColumns: `46px repeat(${dias.length}, minmax(0,1fr))` }}>
          <div className="grade-cab hora-cab">HORA</div>
          {dias.map((d) => (
            <div key={diaISO(d)} className={'grade-cab' + (mesmoDia(d, hoje) ? ' hoje' : '')}>
              <b>{SIGLAS[d.getDay()]}</b>
              <span>{d.getDate()}</span>
            </div>
          ))}

          {horas.map((h) => (
            <Linha key={h} h={h} onToque={() => ir(`lancar?dia=${diaISO(diaDoHorario)}&hora=${pad(h)}:00`)}>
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
                          {(!hr.endsWith(':00') || a.tipo === 'online') && (
                            <small>{[!hr.endsWith(':00') ? hr : '', a.tipo === 'online' ? 'online' : ''].filter(Boolean).join(' · ')}</small>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </Linha>
          ))}
        </div>

        <section className="livres" aria-label="Horários livres">
          <h2 className="rotulo" style={{ margin: 0 }}>Horários livres</h2>
          <div className="livres-dias">
            {dias.map((d) => (
              <button key={diaISO(d)} type="button" className={'chip press' + (mesmoDia(d, diaLivre) ? ' on' : '')} aria-label={`Horários livres de ${SIGLAS[d.getDay()].toLowerCase()} ${d.getDate()}`} onClick={() => setLivreSel(diaISO(d))}>
                <small>{SIGLAS[d.getDay()]}</small>
                <b>{d.getDate()}</b>
              </button>
            ))}
          </div>
          {livres.length ? (
            <div className="livres-horas">
              {livres.map((h) => (
                <button key={h} type="button" className="chip press" aria-label={`Marcar às ${h}`} onClick={() => ir(`lancar?dia=${diaISO(diaLivre)}&hora=${h}`)}>
                  {h}
                </button>
              ))}
            </div>
          ) : (
            <p className="detalhe" style={{ margin: 0 }}>
              {inicioDoDia(diaLivre) < inicioDoDia(hoje) ? 'Esse dia já passou.' : 'Nenhum horário livre nesse dia.'}
            </p>
          )}
          {livres.length > 0 && <p className="detalhe" style={{ margin: 0 }}>Toque num horário para marcar.</p>}
        </section>

        <p className="grade-legenda">
          <span><i className="marcada" /> Marcada</span>
          <span><i className="ok" /> Atendida</span>
          <span><i className="falta" /> Faltou</span>
          <span><i className="atrasada" /> Lançamento atrasado</span>
        </p>
        <div style={{ height: 70 }} />
      </main>
      <Menu ativo="agenda" />
    </>
  );
}

function Linha({ h, children, onToque }: { h: number; children: ReactNode; onToque: () => void }) {
  return (
    <>
      <button type="button" className="grade-hora" aria-label={`Lançar ou marcar às ${pad(h)}:00`} onClick={onToque}>
        {pad(h)}:00
      </button>
      {children}
    </>
  );
}
