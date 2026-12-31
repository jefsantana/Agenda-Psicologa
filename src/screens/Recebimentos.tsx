import { useState } from 'react';
import { Menu } from '../comum';
import { IcDir, IcEsq } from '../icones';
import { receber, useDados } from '../store';
import type { Atendimento } from '../data/types';
import { brl, diaMes, mesCapital, nomeForma, pad, paraReceber, type Cobranca } from '../util';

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

        <section className="coluna" style={{ gap: 8 }}>
          <h2 className="rotulo">Já pode receber</h2>
          {abertos.length === 0 && !carregando && (
            <p className="nota">Nada a receber. Cada sessão atendida aparece aqui até ser marcada como recebida.</p>
          )}
          {abertos.map((c) => {
            const nomeP = paciente(c.paciente_id)?.nome ?? 'Cliente';
            return (
              <div key={c.chave} className="aviso-pacote">
                <span className="cresce coluna" style={{ gap: 0 }}>
                  <span style={{ fontWeight: 600 }}>{nomeP}</span>
                  <span className="detalhe">{titulo(c)}</span>
                  <strong>{brl(c.valor)}</strong>
                </span>
                <button type="button" className="btn prim press" style={{ width: 'auto', padding: '0 16px' }} onClick={() => setEscolher(c)}>
                  Recebi
                </button>
              </div>
            );
          })}
        </section>

        <section className="coluna" style={{ gap: 6 }}>
          <h2 className="rotulo">Recebido em {mesCapital(mes.getMonth()).toLowerCase()}</h2>
          {recebidas.length === 0 && !carregando && <p className="nota">Nada recebido neste mês.</p>}
          {recebidas.length > 0 && <div className="lista">
            {recebidas.map((c) => {
              const nomeP = paciente(c.paciente_id)?.nome ?? 'Cliente';
              const forma = c.sessoes[c.sessoes.length - 1].lancamento?.forma ?? null;
              return (
                <div key={c.chave} className="item">
                  <span className="cresce coluna" style={{ gap: 0 }}>
                    <span style={{ fontWeight: 500 }}>{nomeP}</span>
                    <span className="detalhe">
                      {titulo(c)}
                      {forma ? ` · ${nomeForma(forma)}` : ''}
                    </span>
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
          </div>}
        </section>
      </main>

      {escolher && (
        <div className="folha-fundo" onClick={() => !ocupado && setEscolher(null)}>
          <div className="folha" role="dialog" aria-modal="true" aria-label="Como recebeu" onClick={(e) => e.stopPropagation()}>
            <h2 className="titulo-m">Recebeu de {paciente(escolher.paciente_id)?.nome ?? 'Cliente'}?</h2>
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
