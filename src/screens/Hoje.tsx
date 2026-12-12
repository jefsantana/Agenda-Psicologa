import { useMemo, useState } from 'react';
import { Avatar, Link, Menu, Pill } from '../comum';
import { IcMais } from '../icones';
import { ir } from '../rotas';
import { desfazer, lancarRapido, useDados } from '../store';
import type { Atendimento } from '../data/types';
import { brl, dataLonga, diaISO, diaMes, etiqueta, hora, mesmoDia, paraReceber, pendente, primeiroNome, proximaDaCliente, saudacao, TAMANHO_PACOTE, valorDeSempre } from '../util';

export function Hoje({ nome }: { nome: string }) {
  const { atendimentos, paciente, convenio, cobrancas, pacoteDe, totalAReceber, repo, recarregar, carregando } = useDados();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [verLancadas, setVerLancadas] = useState(false);
  const [outro, setOutro] = useState<string | null>(null);
  const agora = new Date();

  const doDia = useMemo(() => atendimentos.filter((a) => mesmoDia(new Date(a.inicio), agora)), [atendimentos]); // eslint-disable-line
  const recebidoHoje = atendimentos
    .filter((a) => a.lancamento?.pago_em && mesmoDia(new Date(a.lancamento.pago_em), agora))
    .reduce((s, a) => s + (a.lancamento?.valor ?? 0), 0);
  // Pacotes que fecharam e ainda não foram recebidos: o aviso do topo.
  const fechados = cobrancas.filter((c) => c.tipo === 'pacote' && paraReceber(c)).sort((a, b) => b.data.localeCompare(a.data));
  const valorDaSessao = (pid: string) => convenio(paciente(pid)?.convenio_id)?.valor_sessao ?? valorDeSempre(pid, atendimentos);

  // A sessão em foco: a próxima ainda não lançada (ou a que acabou de ser lançada, para poder desfazer).
  const foco: Atendimento | undefined =
    doDia.find((a) => a.id === ultimo) ??
    doDia.find((a) => pendente(a) && new Date(a.fim).getTime() + 30 * 60000 > agora.getTime()) ??
    [...doDia].reverse().find(pendente);

  const faltas = doDia.filter((a) => a.status === 'falta').length;
  const reag = doDia.filter((a) => a.status === 'remarcar').length;
  const desm = doDia.filter((a) => a.status === 'cancelado').length;
  const atendidas = doDia.filter((a) => a.status === 'realizado').length;
  const aAtender = doDia.filter(pendente).length;
  const numeros: [number, string][] = [
    [atendidas, atendidas === 1 ? 'atendida' : 'atendidas'],
    [aAtender, 'a atender'],
    ...(faltas ? [[faltas, faltas === 1 ? 'falta' : 'faltas'] as [number, string]] : []),
    ...(reag + desm ? [[reag + desm, 'remarcou ou desmarcou'] as [number, string]] : [])
  ];
  const visiveis = doDia.filter((a) => pendente(a) || a.id === foco?.id);
  const lancadas = doDia.length - visiveis.length;
  const proxima = [...doDia].sort((x, y) => x.inicio.localeCompare(y.inicio)).find((a) => pendente(a) && new Date(a.fim).getTime() > agora.getTime());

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

        <div className="dois" style={{ paddingBottom: 6 }}>
          <div className="stat roxo">
            <span>Recebido hoje</span>
            <strong>{brl(recebidoHoje)}</strong>
          </div>
          <Link to="recebimentos" className="stat lilas">
            <span>A receber</span>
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
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--roxo)' }}>ver agenda ›</span>
          </span>
          <span className={numeros.length === 2 ? 'dois' : numeros.length === 3 ? 'tres' : 'quatro'}>
            {numeros.map(([n, t]) => (
              <span key={t} className="numero"><strong>{n}</strong><span>{t}</span></span>
            ))}
          </span>
          {proxima && (
            <span style={{ fontSize: 14, color: 'var(--texto-2)' }}>
              Próxima: {hora(proxima.inicio)} · {paciente(proxima.paciente_id)?.nome ?? 'Cliente'}
            </span>
          )}
        </Link>

        {fechados.map((c) => {
          const nomeP = paciente(c.paciente_id)?.nome ?? 'Cliente';
          return (
            <button key={c.chave} type="button" className="aviso-pacote press" onClick={() => ir('recebimentos')}>
              <Avatar nome={nomeP} />
              <span className="cresce coluna" style={{ gap: 0 }}>
                <span className="nome">Pacote de {nomeP} fechou</span>
                <span className="detalhe">
                  {TAMANHO_PACOTE} sessões até {diaMes(c.data)} · receber <strong>{brl(c.valor)}</strong>
                </span>
              </span>
            </button>
          );
        })}

        {erro && <p className="erro-msg">{erro}</p>}
        {carregando && <div className="vazio">Carregando…</div>}

        <section className="coluna" style={{ gap: 6 }}>
          {(verLancadas ? doDia : visiveis).map((a) => {
            const p = paciente(a.paciente_id);
            const nomeP = p?.nome ?? 'Cliente';
            const et = etiqueta(a, a.status === 'remarcar' ? proximaDaCliente(a, atendimentos) : null, pacoteDe(a.id));
            if (foco && a.id === foco.id) {
              const v = valorDaSessao(a.paciente_id);
              const t0 = new Date(a.inicio).getTime() - 15 * 60000;
              const eAgora = agora.getTime() >= t0 && agora.getTime() <= new Date(a.fim).getTime();
              const lancada = !pendente(a);
              return (
                <div key={a.id} className="destaque">
                  <div className="linha">
                    <Avatar nome={nomeP} />
                    <span className="cresce coluna" style={{ gap: 0 }}>
                      <span className="nome">{nomeP}</span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--roxo)' }}>
                        {eAgora ? 'Agora' : 'Próxima'} · {hora(a.inicio)}
                        {v ? ` · ${brl(v)}` : ''}
                      </span>
                    </span>
                    {lancada && <Pill tom={et.tom}>{et.texto}</Pill>}
                  </div>
                  {!lancada ? (
                    <>
                      <button type="button" className="btn prim press" disabled={ocupado} onClick={() => rapido(a)}>
                        Atendido
                      </button>
                      {outro !== a.id ? (
                        <button type="button" className="btn claro press" onClick={() => setOutro(a.id)}>
                          Outro: faltou, reagendar ou desmarcou
                        </button>
                      ) : (
                      <div className="tres">
                        <button type="button" className="btn claro press txt-erro" onClick={() => ir(`lancar?at=${a.id}&r=falta`)}>
                          Faltou
                        </button>
                        <button type="button" className="btn claro press txt-roxo" onClick={() => ir(`lancar?at=${a.id}&r=reag`)}>
                          Reagendar
                        </button>
                        <button type="button" className="btn claro press" onClick={() => ir(`lancar?at=${a.id}&r=desm`)}>
                          Desmarcou
                        </button>
                      </div>
                      )}
                    </>
                  ) : (
                    <button type="button" className="btn link" disabled={ocupado} onClick={() => voltarAtras(a)}>
                      Desfazer
                    </button>
                  )}
                </div>
              );
            }
            return (
              <button key={a.id} type="button" className="card press" onClick={() => ir(`lancar?at=${a.id}`)}>
                <Avatar nome={nomeP} />
                <span className="cresce coluna" style={{ gap: 0 }}>
                  <span className="nome">{nomeP}</span>
                  <span className={'detalhe' + (a.status === 'remarcar' || a.status === 'cancelado' ? ' riscado' : '')}>{hora(a.inicio)}</span>
                </span>
                <Pill tom={et.tom}>{et.texto}</Pill>
              </button>
            );
          })}
          {lancadas > 0 && (
            <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={() => setVerLancadas(!verLancadas)}>
              {verLancadas ? 'Esconder as já lançadas' : `Ver ${lancadas === 1 ? 'a 1 já lançada' : `as ${lancadas} já lançadas`}`}
            </button>
          )}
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
