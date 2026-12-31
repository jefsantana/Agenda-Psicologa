import { useState } from 'react';
import { Menu } from '../comum';
import { IcDir, IcEsq } from '../icones';
import { receber, useDados } from '../store';
import type { Atendimento } from '../data/types';
import { brl, diaMes, mesCapital, naoPago, nomeForma, pad, paraReceber, type Cobranca } from '../util';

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

export function Recebimentos({ q }: { q: URLSearchParams }) {
  const { cobrancas, paciente, convenio, repo, recarregar, carregando, totalAReceber } = useDados();
  const [escolher, setEscolher] = useState<Cobranca | null>(null);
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
    c.tipo === 'convenio' ? (convenio(c.convenio_id)?.nome ?? '').replace(/^conv[eê]nio\s+/i, '') || 'Convênio' : 'Particular';
  const quando = (c: Cobranca) => `${c.sessoes[0]?.status === 'falta' ? 'Falta de ' : ''}${diaMes(c.data)}`;
  const nomeDe = (c: Cobranca) => paciente(c.paciente_id)?.nome ?? 'Paciente';

  /** Particular primeiro, depois um quadro por convênio; dentro, clientes em ordem alfabética. */
  function agrupar(lista: Cobranca[]) {
    const g = new Map<string, Map<string, Cobranca[]>>();
    lista.forEach((c) => {
      const o = origem(c);
      const porCliente = g.get(o) ?? new Map<string, Cobranca[]>();
      porCliente.set(c.paciente_id, [...(porCliente.get(c.paciente_id) ?? []), c]);
      g.set(o, porCliente);
    });
    return [...g.entries()]
      .sort(([a], [b]) => (a === 'Particular' ? -1 : b === 'Particular' ? 1 : a.localeCompare(b, 'pt-BR')))
      .map(([nome, porCliente]) => ({
        nome,
        clientes: [...porCliente.values()].map((cs) => [...cs].sort((a, b) => a.data.localeCompare(b.data))).sort((a, b) => nomeDe(a[0]).localeCompare(nomeDe(b[0]), 'pt-BR')),
      }));
  }
  const gruposAbertos = agrupar(abertos);
  const gruposRecebidos = agrupar(recebidas);

  async function marcar(c: Cobranca, forma: string | null) {
    setOcupado(true);
    setErro(null);
    try {
      await receber(repo, c, forma ? new Date().toISOString() : null, forma);
      await recarregar();
      setEscolher(null);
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

        <section className="coluna" style={{ gap: 12 }}>
          <h2 className="rotulo">Já pode receber</h2>
          {abertos.length === 0 && !carregando && (
            <p className="nota">Nada a receber. Cada sessão atendida aparece aqui até ser marcada como recebida.</p>
          )}
          {gruposAbertos.map((g) => {
            const total = g.clientes.flat().reduce((t, c) => t + naoPago(c), 0);
            return (
              <section key={g.nome} className="card-bloco coluna quadro-rec">
                <div className="entre quadro-tit">
                  <span className="cresce coluna" style={{ gap: 0, minWidth: 0 }}>
                    <h3>{g.nome}</h3>
                    <span className="txt-cinza">{g.clientes.length} {g.clientes.length === 1 ? 'paciente' : 'pacientes'}</span>
                  </span>
                  <span className="coluna" style={{ gap: 0, alignItems: 'flex-end' }}>
                    <strong className="valor txt-roxo">{brl(total)}</strong>
                    <span className="txt-cinza">a receber</span>
                  </span>
                </div>
                {g.clientes.map((cs) => (
                  <div key={cs[0].paciente_id} className="cliente-rec">
                    <span className="nome">{nomeDe(cs[0])}</span>
                    {cs.map((c) => (
                      <div key={c.chave} className="entre sessao-rec">
                        <span className="cresce">
                          {quando(c)} · <strong className="valor">{brl(c.valor)}</strong>
                        </span>
                        <button type="button" className="btn prim press" onClick={() => setEscolher(c)} aria-label={`Recebi de ${nomeDe(c)}, ${quando(c)}`}>
                          Recebi
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </section>
            );
          })}
        </section>

        <section className="coluna" style={{ gap: 12 }}>
          <h2 className="rotulo">Recebido em {mesCapital(mes.getMonth()).toLowerCase()}</h2>
          {recebidas.length === 0 && !carregando && <p className="nota">Nada recebido neste mês.</p>}
          {gruposRecebidos.map((g) => {
            const total = g.clientes.flat().reduce((t, c) => t + c.valor, 0);
            return (
              <section key={g.nome} className="card-bloco coluna quadro-rec">
                <div className="entre quadro-tit">
                  <span className="cresce coluna" style={{ gap: 0, minWidth: 0 }}>
                    <h3>{g.nome}</h3>
                    <span className="txt-cinza">{g.clientes.length} {g.clientes.length === 1 ? 'paciente' : 'pacientes'}</span>
                  </span>
                  <span className="coluna" style={{ gap: 0, alignItems: 'flex-end' }}>
                    <strong className="valor">{brl(total)}</strong>
                    <span className="txt-cinza">recebido</span>
                  </span>
                </div>
                {g.clientes.map((cs) => (
                  <div key={cs[0].paciente_id} className="cliente-rec">
                    <span className="nome">{nomeDe(cs[0])}</span>
                    {cs.map((c) => {
                      const forma = c.sessoes[c.sessoes.length - 1].lancamento?.forma ?? null;
                      return (
                        <div key={c.chave} className="entre sessao-rec">
                          <span className="cresce">
                            {quando(c)} · <strong className="valor">{brl(c.valor)}</strong>
                            {forma ? <span className="txt-cinza"> · {nomeForma(forma)}</span> : null}
                          </span>
                          <button type="button" className="btn link desfazer" disabled={ocupado} onClick={() => marcar(c, null)}>
                            Desfazer
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </section>
            );
          })}
        </section>
      </main>

      {escolher && (
        <div className="folha-fundo" onClick={() => !ocupado && setEscolher(null)}>
          <div className="folha" role="dialog" aria-modal="true" aria-label="Como recebeu" onClick={(e) => e.stopPropagation()}>
            <h2 className="titulo-m">Recebeu de {paciente(escolher.paciente_id)?.nome ?? 'Paciente'}?</h2>
            <p className="sub">{titulo(escolher)} · {brl(escolher.valor)}. Como foi pago?</p>
            {erro && <p className="erro-msg">{erro}</p>}
            {(['pix', 'dinheiro', 'cartao'] as const).map((f) => (
              <button key={f} type="button" className="btn claro press" disabled={ocupado} onClick={() => marcar(escolher, f)}>
                {nomeForma(f)}
              </button>
            ))}
            <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={() => setEscolher(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      <Menu ativo="recebimentos" />
    </>
  );
}
