import { useMemo, useState } from 'react';
import { Link, Menu, Pill } from '../comum';
import { IcMais } from '../icones';
import { ir } from '../rotas';
import { LigarAvisos } from '../avisos';
import { desfazer, lancarRapido, mudarHorario, useDados } from '../store';
import type { Atendimento } from '../data/types';
import { atrasada, brl, dataGrupo, dataLonga, deDiaISO, diaISO, diaMes, etiqueta, fimDe, hora, mesmoDia, paraReceber, pendente, primeiroNome, proximaDaCliente, saudacao, TAMANHO_PACOTE, valorDaCliente } from '../util';

export function Hoje({ nome }: { nome: string }) {
  const { atendimentos, paciente, convenio, cobrancas, pacoteDe, totalAReceber, repo, recarregar, carregando, quemEstaNoHorario } = useDados();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);
  // Mudar o dia ali mesmo, no cartão da sessão.
  const [mudando, setMudando] = useState<string | null>(null);
  const [nDia, setNDia] = useState('');
  const [nHora, setNHora] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const agora = new Date();

  const doDia = useMemo(() => atendimentos.filter((a) => mesmoDia(new Date(a.inicio), agora)), [atendimentos]); // eslint-disable-line
  const recebidoHoje = atendimentos
    .filter((a) => a.lancamento?.pago_em && mesmoDia(new Date(a.lancamento.pago_em), agora))
    .reduce((s, a) => s + (a.lancamento?.valor ?? 0), 0);
  // Pacotes que fecharam e ainda não foram recebidos: o aviso do topo.
  const fechados = cobrancas.filter((c) => c.tipo === 'pacote' && paraReceber(c)).sort((a, b) => b.data.localeCompare(a.data));
  const valorDaSessao = (pid: string) => valorDaCliente(paciente(pid), convenio(paciente(pid)?.convenio_id), atendimentos);

  // A sessão em foco: a próxima ainda não lançada (ou a que acabou de ser lançada, para poder desfazer).
  const foco: Atendimento | undefined =
    doDia.find((a) => a.id === ultimo) ??
    doDia.find((a) => pendente(a) && fimDe(a).getTime() + 30 * 60000 > agora.getTime()) ??
    [...doDia].reverse().find(pendente);

  const faltas = doDia.filter((a) => a.status === 'falta').length;
  const reag = doDia.filter((a) => a.status === 'remarcar').length;
  const desm = doDia.filter((a) => a.status === 'cancelado').length;
  const atendidas = doDia.filter((a) => a.status === 'realizado').length;
  const aAtender = doDia.filter(pendente).length;
  // Sessão que já terminou e ainda não foi lançada.
  const semLancar = (a: (typeof doDia)[number]) => atrasada(a, agora);
  // Sessões de outros dias que já passaram e ficaram sem lançar (as de hoje aparecem na lista de hoje).
  const atrasadasAntes = atendimentos
    .filter((a) => atrasada(a, agora) && !mesmoDia(new Date(a.inicio), agora))
    .sort((a, b) => b.inicio.localeCompare(a.inicio));
  const numeros: [number, string][] = [
    [atendidas, atendidas === 1 ? 'atendida' : 'atendidas'],
    [aAtender, 'a atender'],
    ...(faltas ? [[faltas, faltas === 1 ? 'falta' : 'faltas'] as [number, string]] : []),
    ...(reag + desm ? [[reag + desm, 'remarcou ou desmarcou'] as [number, string]] : [])
  ];

  function abrirMudanca(a: Atendimento) {
    setErro(null);
    setAviso(null);
    setMudando(a.id);
    setNDia(diaISO(new Date(a.inicio)));
    setNHora(hora(a.inicio));
  }

  async function salvarMudanca(a: Atendimento) {
    setErro(null);
    if (!/^\d{2}:\d{2}$/.test(nHora)) return setErro('Escolha o horário.');
    setOcupado(true);
    try {
      await mudarHorario(repo, a, nDia, nHora);
      await recarregar();
      setMudando(null);
      setAviso(`Sessão de ${primeiroNome(paciente(a.paciente_id)?.nome ?? 'Cliente')} mudou para ${dataGrupo(deDiaISO(nDia))} às ${nHora}.`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setOcupado(false);
    }
  }

  async function rapido(a: Atendimento) {
    const v = valorDaSessao(a.paciente_id);
    if (!v) {
      ir(`lancar?at=${a.id}&r=ok`);
      return;
    }
    setOcupado(true);
    setErro(null);
    try {
      await lancarRapido(repo, a, v, paciente(a.paciente_id)?.convenio_id ?? null);
      setUltimo(a.id);
      await recarregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setOcupado(false);
    }
  }

  async function voltarAtras(a: Atendimento) {
    setOcupado(true);
    try {
      await desfazer(repo, a);
      setUltimo(null);
      await recarregar();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <main className="tela">
        <header className="coluna" style={{ gap: 2 }}>
          <span className="sub" style={{ color: 'var(--cinza)' }}>{dataLonga(agora)}</span>
          <h1 className="titulo">
            {saudacao(agora)}, <em>{primeiroNome(nome)}</em>
          </h1>
        </header>

        <LigarAvisos repo={repo} />

        <div className="dois" style={{ paddingBottom: 6 }}>
          <div className="stat roxo">
            <span>Recebido hoje</span>
            <strong>{brl(recebidoHoje)}</strong>
          </div>
          <Link to="recebimentos" className="stat lilas">
            <span>Falta receber</span>
            <strong>{brl(totalAReceber)}</strong>
          </Link>
        </div>

        <Link to={`agenda?dia=${diaISO(agora)}`} className="card-bloco agenda-hoje" aria="Abrir a agenda de hoje">
          <span className="entre">
            <span className="coluna" style={{ gap: 0 }}>
              <span style={{ fontSize: 13, color: 'var(--cinza)' }}>Agenda de hoje</span>
              <strong style={{ fontSize: 30, fontWeight: 700 }}>
                {doDia.length} {doDia.length === 1 ? 'sessão' : 'sessões'}
              </strong>
            </span>
          </span>
          <span className={numeros.length === 2 ? 'dois' : numeros.length === 3 ? 'tres' : 'quatro'}>
            {numeros.map(([n, t]) => (
              <span key={t} className="numero"><strong>{n}</strong><span>{t}</span></span>
            ))}
          </span>
        </Link>

        {fechados.map((c) => {
          const nomeP = paciente(c.paciente_id)?.nome ?? 'Cliente';
          return (
            <button key={c.chave} type="button" className="aviso-pacote press" onClick={() => ir('recebimentos')}>
              <span className="cresce coluna" style={{ gap: 0 }}>
                <span className="nome">{nomeP} fez as 4 sessões</span>
                <span className="detalhe">
                  {TAMANHO_PACOTE} sessões até {diaMes(c.data)} · receber <strong>{brl(c.valor)}</strong>
                </span>
              </span>
            </button>
          );
        })}

        {atrasadasAntes.length > 0 && (
          <section className="aviso-atrasado" role="status">
            <strong>
              {atrasadasAntes.length === 1 ? 'Lançamento atrasado' : `${atrasadasAntes.length} lançamentos atrasados`}
            </strong>
            <span className="detalhe">Já passaram e ainda não foram lançadas. Toque para lançar.</span>
            {atrasadasAntes.slice(0, 3).map((a) => (
              <button key={a.id} type="button" className="atrasado-linha press" onClick={() => ir(`lancar?at=${a.id}`)}>
                <span>{primeiroNome(paciente(a.paciente_id)?.nome ?? 'Cliente')}</span>
                <small>{diaMes(a.inicio)} às {hora(a.inicio)}</small>
              </button>
            ))}
            {atrasadasAntes.length > 3 && <span className="detalhe">E mais {atrasadasAntes.length - 3} na Agenda.</span>}
          </section>
        )}

        {erro && <p className="erro-msg">{erro}</p>}
        {aviso && <p className="nota" role="status">✓ {aviso}</p>}
        {carregando && <div className="vazio">Carregando…</div>}

        <section className="coluna" style={{ gap: 6 }}>
          {doDia.map((a) => {
            const p = paciente(a.paciente_id);
            const nomeP = p?.nome ?? 'Cliente';
            const et = etiqueta(a, a.status === 'remarcar' ? proximaDaCliente(a, atendimentos) : null, pacoteDe(a.id));
            if (foco && a.id === foco.id) {
              const v = valorDaSessao(a.paciente_id);
              const t0 = new Date(a.inicio).getTime() - 15 * 60000;
              const eAgora = agora.getTime() >= t0 && agora.getTime() <= fimDe(a).getTime();
              const lancada = !pendente(a);
              const aindaVai = !lancada && agora.getTime() < t0;
              return (
                <div key={a.id} className="destaque">
                  <div className="linha">
                    <span className="cresce coluna" style={{ gap: 0 }}>
                      <span className="nome">{nomeP}</span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--roxo)' }}>
                        {lancada ? 'Lançada' : eAgora ? 'Agora' : semLancar(a) ? 'Lançamento atrasado' : 'Próxima'} · {hora(a.inicio)}
                        {a.tipo === 'online' ? ' · Online' : ''}
                        {v ? ` · ${brl(v)}` : ''}
                      </span>
                    </span>
                    {lancada && <Pill tom={et.tom}>{et.texto}</Pill>}
                  </div>
                  {!lancada && mudando === a.id ? (
                    (() => {
                      const mudou = nDia !== diaISO(new Date(a.inicio)) || nHora !== hora(a.inicio);
                      const choque = mudou && /^\d{2}:\d{2}$/.test(nHora) ? quemEstaNoHorario(nDia, nHora, a.id) : null;
                      return (
                        <div className="mudar-inline">
                          <strong>Novo dia e horário</strong>
                          <div className="dois" style={{ gap: 10 }}>
                            <label className="campo">
                              Dia
                              <input type="date" value={nDia} onChange={(e) => e.target.value && setNDia(e.target.value)} />
                            </label>
                            <label className="campo">
                              Horário
                              <input type="time" value={nHora} onChange={(e) => setNHora(e.target.value)} />
                            </label>
                          </div>
                          {choque && (
                            <p className="detalhe txt-erro" style={{ margin: 0 }}>
                              {choque.pacienteId === a.paciente_id ? `${primeiroNome(nomeP)} já tem sessão nesse horário.` : `${choque.nome} já está das ${choque.hora} às ${choque.ate}. Escolha outro horário.`}
                            </p>
                          )}
                          <button type="button" className="btn prim press" disabled={ocupado || !mudou || !!choque} onClick={() => salvarMudanca(a)}>
                            Salvar
                          </button>
                          <button type="button" className="btn link" onClick={() => setMudando(null)}>
                            Voltar sem mudar
                          </button>
                        </div>
                      );
                    })()
                  ) : !lancada ? (
                    <>
                      {aindaVai ? (
                        <p className="detalhe" style={{ margin: '4px 0 0' }}>Atendido e Faltou aparecem perto do horário.</p>
                      ) : (
                        <button type="button" className="btn prim press" disabled={ocupado} onClick={() => rapido(a)}>
                          Atendido
                        </button>
                      )}
                      <div className={aindaVai ? 'coluna' : 'dois'}>
                        {!aindaVai && (
                          <button type="button" className="btn claro press txt-erro" onClick={() => ir(`lancar?at=${a.id}&r=falta`)}>
                            Faltou
                          </button>
                        )}
                        <button type="button" className="btn claro press txt-roxo" onClick={() => abrirMudanca(a)}>
                          Mudou o dia
                        </button>
                      </div>
                    </>
                  ) : (
                    <button type="button" className="btn link" disabled={ocupado} onClick={() => voltarAtras(a)}>
                      Desfazer
                    </button>
                  )}
                  <button type="button" className="btn claro press txt-erro" disabled={ocupado} onClick={() => ir(`lancar?at=${a.id}&r=apagar`)}>
                    Lançou por engano? Apagar
                  </button>
                </div>
              );
            }
            return (
              <button key={a.id} type="button" className={'card press' + (semLancar(a) ? ' sem-lancar' : '')} onClick={() => ir(`lancar?at=${a.id}`)}>
                <span className="cresce coluna" style={{ gap: 0 }}>
                  <span className="nome">{nomeP}</span>
                  <span className={'detalhe' + (a.status === 'remarcar' || a.status === 'cancelado' ? ' riscado' : '')}>{hora(a.inicio)}{a.tipo === 'online' ? ' · Online' : ''}</span>
                </span>
                {!pendente(a) && <Pill tom={et.tom}>{et.texto}</Pill>}
                {semLancar(a) && <Pill tom="erro">Lançamento atrasado</Pill>}
              </button>
            );
          })}
          {!carregando && doDia.length === 0 && <p className="vazio">Nenhuma sessão marcada para hoje.</p>}
        </section>
        <div style={{ flex: 1 }} />
        <Link to="lancar" className="btn escuro press">
          <IcMais />
          {doDia.length ? 'Lançar outra sessão' : 'Lançar sessão'}
        </Link>
      </main>
      <Menu ativo="hoje" />
    </>
  );
}
