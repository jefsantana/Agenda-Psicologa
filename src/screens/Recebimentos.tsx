import { useState } from 'react';
import { Avatar, Menu } from '../comum';
import { IcCheck, IcDir, IcEsq } from '../icones';
import { ir } from '../rotas';
import { useDados } from '../store';
import type { Atendimento } from '../data/types';
import { aReceber, brl, dataGrupo, diaISO, hora, mesCapital, nomeForma, pad } from '../util';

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

export function Recebimentos({ q }: { q: URLSearchParams }) {
  const { atendimentos, paciente, repo, recarregar, carregando } = useDados();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const mes = mesDe(q);

  const cobradas = atendimentos.filter((a) => a.lancamento && doMes(a, mes)).sort((a, b) => b.inicio.localeCompare(a.inicio));
  const recebido = cobradas.filter((a) => a.lancamento?.pago_em).reduce((s, a) => s + (a.lancamento?.valor ?? 0), 0);
  const falta = cobradas.filter(aReceber).reduce((s, a) => s + (a.lancamento?.valor ?? 0), 0);

  // Quem deve (em qualquer mês), para cobrar.
  const devendo = new Map<string, number>();
  atendimentos.filter(aReceber).forEach((a) => devendo.set(a.paciente_id, (devendo.get(a.paciente_id) ?? 0) + (a.lancamento?.valor ?? 0)));

  const grupos = new Map<string, Atendimento[]>();
  cobradas.forEach((a) => {
    const k = diaISO(new Date(a.inicio));
    grupos.set(k, [...(grupos.get(k) ?? []), a]);
  });

  async function alternar(a: Atendimento) {
    setOcupado(a.id);
    setErro(null);
    try {
      const pagoAgora = !a.lancamento?.pago_em;
      await repo.marcarPagamento(a.id, pagoAgora ? new Date().toISOString() : null, pagoAgora ? a.lancamento?.forma ?? 'pix' : null);
      await recarregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setOcupado(null);
    }
  }

  return (
    <>
      <main className="tela">
        <header className="entre">
          <h1 className="titulo">Recebimentos</h1>
          <NavMes mes={mes} rota="recebimentos" />
        </header>

        <div className="dois">
          <div className="stat roxo"><span>Já recebido</span><strong>{brl(recebido)}</strong></div>
          <div className="stat lilas"><span>Falta receber</span><strong>{brl(falta)}</strong></div>
        </div>

        {devendo.size > 0 && (
          <section className="coluna" style={{ gap: 6 }}>
            <h2 className="rotulo">Quem está devendo</h2>
            <div className="chips">
              {[...devendo.entries()].sort((a, b) => b[1] - a[1]).map(([pid, v]) => (
                <button key={pid} type="button" className="chip press" onClick={() => ir(`cliente/${pid}`)}>
                  {paciente(pid)?.nome ?? 'Cliente'} · <b>{brl(v)}</b>
                </button>
              ))}
            </div>
          </section>
        )}

        {erro && <p className="erro-msg">{erro}</p>}
        {carregando && <div className="vazio">Carregando…</div>}

        {grupos.size > 0 && (
          <section className="lista">
            {[...grupos.entries()].map(([dia, itens]) => (
              <div key={dia}>
                <div className="grupo-dia">{dataGrupo(new Date(itens[0].inicio))}</div>
                {itens.map((a) => {
                  const nomeP = paciente(a.paciente_id)?.nome ?? 'Cliente';
                  const pg = !!a.lancamento?.pago_em;
                  return (
                    <div key={a.id} className="item">
                      <Avatar nome={nomeP} />
                      <span className="cresce coluna" style={{ gap: 0 }}>
                        <span className="nome" style={{ fontWeight: 500 }}>{nomeP}</span>
                        <span className="detalhe">
                          {a.status === 'falta' ? 'Falta cobrada' : 'Sessão'} · {hora(a.inicio)}
                          {pg && a.lancamento?.forma ? ` · ${nomeForma(a.lancamento.forma)}` : ''}
                        </span>
                      </span>
                      <span style={{ fontWeight: 600, color: pg ? 'var(--texto)' : 'var(--roxo)' }}>{brl(a.lancamento?.valor ?? 0)}</span>
                      <button
                        type="button"
                        className={'circulo press' + (pg ? ' on' : '')}
                        aria-label={pg ? `Desmarcar pagamento de ${nomeP}` : `Marcar ${nomeP} como pago`}
                        aria-pressed={pg}
                        disabled={ocupado === a.id}
                        onClick={() => alternar(a)}
                      >
                        {pg && <IcCheck />}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </section>
        )}
        {!carregando && grupos.size === 0 && <p className="vazio">Nada cobrado neste mês.</p>}
        <p className="nota centro">Toque no círculo quando o dinheiro cair.</p>
      </main>
      <Menu ativo="recebimentos" />
    </>
  );
}
