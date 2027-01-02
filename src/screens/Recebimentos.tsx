import { useState } from 'react';
import { Menu } from '../comum';
import { IcDir, IcEsq } from '../icones';
import { receber, useDados } from '../store';
import type { Atendimento } from '../data/types';
import { brl, deDiaISO, diaISO, diaMes, mesCapital, naoPago, nomeForma, pad, paraReceber, somarDias, type Cobranca } from '../util';

export function mesDe(q: URLSearchParams): Date {
  const m = q.get('mes');
  if (m && /^\d{4}-\d{2}$/.test(m)) return new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1);
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
export const chaveMes = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const doMes = (a: Atendimento, mes: Date) => {
  const d = new Date(a.inicio);
  return d.getFullYear() === mes.getFullYear() && d.getMonth() === mes.getMonth();
};

export function NavMes({ mes, rota }: { mes: Date; rota: string }) {
  const mudar = (n: number) => location.replace(`#/${rota}?mes=${chaveMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1))}`);
  return (
    <div className="linha" style={{ gap: 8 }}>
      <button type="button" className="redondo press" aria-label="Mês anterior" onClick={() => mudar(-1)}><IcEsq /></button>
      <span style={{ fontWeight: 600, minWidth: 92, textAlign: 'center' }}>
        {mesCapital(mes.getMonth())}{mes.getFullYear() !== new Date().getFullYear() ? ` ${mes.getFullYear()}` : ''}
      </span>
      <button type="button" className="redondo press" aria-label="Próximo mês" onClick={() => mudar(1)}><IcDir /></button>
    </div>
  );
}

/** Dia em que a cobrança foi recebida (o pagamento mais recente). */
export function pagoEm(c: Cobranca): string | null {
  const ds = c.sessoes.map((a) => a.lancamento?.pago_em).filter((x): x is string => !!x).sort();
  return ds.length ? ds[ds.length - 1] : null;
}
const noMes = (iso: string, mes: Date) => {
  const d = new Date(iso);
  return d.getFullYear() === mes.getFullYear() && d.getMonth() === mes.getMonth();
};

/** Dia escolhido (YYYY-MM-DD) como instante salvo: hoje fica com a hora de agora;
 *  outro dia fica ao meio-dia no horário do aparelho, para nunca cair no dia ou mês vizinho. */
export function instanteDoDia(dia: string): string {
  if (dia === diaISO(new Date())) return new Date().toISOString();
  const d = deDiaISO(dia);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
}
const mesDoDia = (dia: string) => {
  const d = deDiaISO(dia);
  return `${mesCapital(d.getMonth()).toLowerCase()} de ${d.getFullYear()}`;
};

export function Recebimentos({ q }: { q: URLSearchParams }) {
  const { cobrancas, paciente, convenio, repo, recarregar, carregando, totalAReceber } = useDados();
  const [escolher, setEscolher] = useState<Cobranca | null>(null);
  // Corrigir a data de algo já recebido (mantém a forma de pagamento).
  const [corrigir, setCorrigir] = useState<Cobranca | null>(null);
  const [dia, setDia] = useState(diaISO(new Date()));
  const [outroDia, setOutroDia] = useState(false);
  const hoje = diaISO(new Date());
  const ontem = diaISO(somarDias(new Date(), -1));
  const abrirRecebi = (c: Cobranca) => { setDia(hoje); setOutroDia(false); setErro(null); setEscolher(c); };
  const abrirCorrigir = (c: Cobranca) => {
    const d = diaISO(new Date(pagoEm(c) as string));
    setDia(d); setOutroDia(d !== hoje && d !== ontem); setErro(null); setCorrigir(c);
  };
  const fechar = () => { setEscolher(null); setCorrigir(null); };
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const mes = mesDe(q);

  const abertos = cobrancas.filter(paraReceber).sort((a, b) => a.data.localeCompare(b.data));
  const recebidas = cobrancas
    .filter((c) => c.paga && pagoEm(c) && noMes(pagoEm(c) as string, mes))
    .sort((a, b) => (pagoEm(b) ?? '').localeCompare(pagoEm(a) ?? ''));
  const recebidoMes = recebidas.reduce((s, c) => s + c.valor, 0);

  const titulo = (c: Cobranca) => {
    const tipo = c.tipo === 'convenio' ? convenio(c.convenio_id)?.nome ?? 'Convênio' : 'Particular';
    return `${c.sessoes[0]?.status === 'falta' ? 'Falta' : 'Sessão'} de ${diaMes(c.data)} · ${tipo}`;
  };

  const origem = (c: Cobranca) =>
    c.tipo === 'convenio' ? convenio(c.convenio_id)?.nome ?? 'Convênio' : 'Particular';
  const nomeDe = (c: Cobranca) => paciente(c.paciente_id)?.nome ?? 'Paciente';

  /** Particular primeiro, depois um grupo por convênio; dentro, pacientes em ordem alfabética e, do mesmo paciente, por data. */
  function agrupar(lista: Cobranca[]) {
    const g = new Map<string, Cobranca[]>();
    lista.forEach((c) => g.set(origem(c), [...(g.get(origem(c)) ?? []), c]));
    return [...g.entries()]
      .sort(([a], [b]) => (a === 'Particular' ? -1 : b === 'Particular' ? 1 : a.localeCompare(b, 'pt-BR')))
      .map(([nome, cs]) => ({
        nome,
        cobrancas: [...cs].sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), 'pt-BR') || a.data.localeCompare(b.data)),
      }));
  }

  async function marcar(c: Cobranca, forma: string | null, manterData = false) {
    if ((forma || manterData) && (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia > hoje)) {
      setErro('Escolha um dia até hoje.');
      return;
    }
    setOcupado(true);
    setErro(null);
    try {
      await receber(repo, c, forma || manterData ? instanteDoDia(dia) : null, forma);
      await recarregar();
      fechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <main className="tela">
        <header className="entre">
          <h1 className="titulo">Receber</h1>
          <NavMes mes={mes} rota="recebimentos" />
        </header>

        <div className="dois">
          <div className="stat roxo"><span>Recebido no mês</span><strong>{brl(recebidoMes)}</strong></div>
          <div className="stat lilas"><span>Falta receber</span><strong>{brl(totalAReceber)}</strong></div>
        </div>

        {erro && <p className="erro-msg">{erro}</p>}
        {carregando && <div className="vazio">Carregando…</div>}

        <section className="coluna" style={{ gap: 8 }}>
          <h2 className="rotulo">Já pode receber</h2>
          {abertos.length === 0 && !carregando && (
            <p className="nota">Nada a receber. Cada sessão atendida aparece aqui até ser marcada como recebida.</p>
          )}
          {agrupar(abertos).map((g) => (
            <div key={g.nome} className="coluna" style={{ gap: 8 }}>
              <div className="entre grupo-rec">
                <h3>{g.nome}</h3>
                <span className="valor"><strong className="txt-roxo">{brl(g.cobrancas.reduce((t, c) => t + naoPago(c), 0))}</strong> a receber</span>
              </div>
              {g.cobrancas.map((c) => {
                const nomeP = nomeDe(c);
                return (
                  <div key={c.chave} className="aviso-pacote">
                    <span className="cresce coluna" style={{ gap: 0 }}>
                      <span style={{ fontWeight: 600 }}>{nomeP}</span>
                      <span className="detalhe">{titulo(c)}</span>
                      <strong>{brl(c.valor)}</strong>
                    </span>
                    <button type="button" className="btn prim press" style={{ width: 'auto', padding: '0 16px' }} onClick={() => abrirRecebi(c)}>
                      Recebi
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </section>

        <section className="coluna" style={{ gap: 6 }}>
          <h2 className="rotulo">Recebido em {mesCapital(mes.getMonth()).toLowerCase()}</h2>
          {recebidas.length === 0 && !carregando && <p className="nota">Nada recebido neste mês.</p>}
          {agrupar(recebidas).map((g) => (
            <div key={g.nome} className="coluna" style={{ gap: 6 }}>
              <div className="entre grupo-rec">
                <h3>{g.nome}</h3>
                <span className="valor"><strong>{brl(g.cobrancas.reduce((t, c) => t + c.valor, 0))}</strong> recebido</span>
              </div>
              <div className="lista">
                {g.cobrancas.map((c) => {
                  const nomeP = nomeDe(c);
                  const forma = c.sessoes[c.sessoes.length - 1].lancamento?.forma ?? null;
                  return (
                    <div key={c.chave} className="item">
                      <span className="cresce coluna" style={{ gap: 0 }}>
                        <span style={{ fontWeight: 500 }}>{nomeP}</span>
                        <span className="detalhe">
                          {titulo(c)}
                          {forma ? ` · ${nomeForma(forma)}` : ''}
                        </span>
                        <button type="button" className="link-roxo" style={{ alignSelf: 'flex-start', fontSize: 13, padding: '6px 0 2px' }} disabled={ocupado} onClick={() => abrirCorrigir(c)}>
                          Recebido em {diaMes(pagoEm(c) as string)} · mudar
                        </button>
                      </span>
                      <span className="coluna" style={{ gap: 0, alignItems: 'flex-end' }}>
                        <span style={{ fontWeight: 600 }}>{brl(c.valor)}</span>
                        <button type="button" className="btn link" style={{ width: 'auto', height: 'auto', padding: 0, fontSize: 13 }} disabled={ocupado} onClick={() => marcar(c, null)}>
                          Desfazer
                        </button>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      </main>

      {(escolher || corrigir) && (() => {
        const c = (escolher ?? corrigir)!;
        const formaAtual = c.sessoes[c.sessoes.length - 1].lancamento?.forma ?? null;
        const opcoes: [string, string][] = [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['outro', 'Outro dia']];
        const marcada = outroDia ? 'outro' : dia === hoje ? 'hoje' : dia === ontem ? 'ontem' : 'outro';
        return (
          <div className="folha-fundo" onClick={() => !ocupado && fechar()}>
            <div className="folha" role="dialog" aria-modal="true" aria-label={corrigir ? 'Mudar a data do recebimento' : 'Como recebeu'} onClick={(e) => e.stopPropagation()}>
              <h2 className="titulo-m">{corrigir ? 'Quando recebeu?' : `Recebeu de ${paciente(c.paciente_id)?.nome ?? 'Paciente'}?`}</h2>
              <p className="sub">{corrigir ? `${paciente(c.paciente_id)?.nome ?? 'Paciente'} · ` : ''}{titulo(c)} · {brl(c.valor)}</p>
              {!corrigir && <span className="rotulo">Quando recebeu?</span>}
              <div className="tres">
                {opcoes.map(([id, rot]) => (
                  <button
                    key={id}
                    type="button"
                    className={'chip press' + (marcada === id ? ' on' : '')}
                    aria-pressed={marcada === id}
                    onClick={() => {
                      if (id === 'hoje') { setDia(hoje); setOutroDia(false); }
                      else if (id === 'ontem') { setDia(ontem); setOutroDia(false); }
                      else setOutroDia(true);
                    }}
                  >
                    {rot}
                  </button>
                ))}
              </div>
              {outroDia && (
                <label className="campo">
                  Dia do recebimento
                  <input type="date" value={dia} max={hoje} onChange={(e) => e.target.value && setDia(e.target.value)} />
                </label>
              )}
              <p className="aviso-mes">Vai entrar em <strong>{mesDoDia(dia)}</strong>.</p>
              {erro && <p className="erro-msg">{erro}</p>}
              {corrigir ? (
                <button type="button" className="btn prim press" disabled={ocupado} onClick={() => marcar(c, formaAtual, true)}>
                  Salvar data
                </button>
              ) : (
                <>
                  <span className="rotulo">Como foi pago?</span>
                  {(['pix', 'dinheiro', 'cartao'] as const).map((f) => (
                    <button key={f} type="button" className="btn claro press" disabled={ocupado} onClick={() => marcar(c, f)}>
                      {nomeForma(f)}
                    </button>
                  ))}
                </>
              )}
              <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={fechar}>
                Cancelar
              </button>
            </div>
          </div>
        );
      })()}
      <Menu ativo="recebimentos" />
    </>
  );
}
