import { useState } from 'react';
import { Avatar, Menu } from '../comum';
import { IcDir, IcEsq } from '../icones';
import { ir } from '../rotas';
import { receber, useDados } from '../store';
import type { Atendimento } from '../data/types';
import { brl, diaMes, mesCapital, nomeForma, pad, paraReceber, TAMANHO_PACOTE, type Cobranca } from '../util';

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

/** Título que abre e fecha uma lista. */
export function Abre({ titulo, aberto, tocar }: { titulo: string; aberto: boolean; tocar: () => void }) {
  return (
    <button type="button" className="abre press" aria-expanded={aberto} onClick={tocar}>
      <span>{titulo}</span>
      <span aria-hidden="true">{aberto ? '▴' : '▾'}</span>
    </button>
  );
}

export function Recebimentos({ q }: { q: URLSearchParams }) {
  const { cobrancas, paciente, convenio, repo, recarregar, carregando, totalAReceber } = useDados();
  const [escolher, setEscolher] = useState<Cobranca | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [abrir, setAbrir] = useState<'' | 'andamento' | 'recebido'>('');
  const mes = mesDe(q);

  const abertos = cobrancas.filter(paraReceber).sort((a, b) => a.data.localeCompare(b.data));
  const andamento = cobrancas.filter((c) => c.tipo === 'pacote' && !c.fechada).sort((a, b) => b.sessoes.length - a.sessoes.length);
  const recebidas = cobrancas
    .filter((c) => c.paga && pagoEm(c) && noMes(pagoEm(c) as string, mes))
    .sort((a, b) => (pagoEm(b) ?? '').localeCompare(pagoEm(a) ?? ''));
  const recebidoMes = recebidas.reduce((s, c) => s + c.valor, 0);

  const titulo = (c: Cobranca) => {
    if (c.tipo === 'convenio') return `Sessão de ${diaMes(c.data)} · ${convenio(c.convenio_id)?.nome ?? 'Convênio'}`;
    const ini = c.sessoes[0].inicio;
    return `Pacote de ${c.sessoes.length} sessões · ${diaMes(ini)} a ${diaMes(c.data)}`;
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
          <h1 className="titulo">Recebimentos</h1>
          <NavMes mes={mes} rota="recebimentos" />
        </header>

        <div className="dois">
          <div className="stat roxo"><span>Recebido no mês</span><strong>{brl(recebidoMes)}</strong></div>
          <div className="stat lilas"><span>Para receber</span><strong>{brl(totalAReceber)}</strong></div>
        </div>

        {erro && <p className="erro-msg">{erro}</p>}
        {carregando && <div className="vazio">Carregando…</div>}

        <section className="coluna" style={{ gap: 8 }}>
          <h2 className="rotulo">Para receber agora</h2>
          {abertos.length === 0 && !carregando && (
            <p className="nota">Nenhum pacote fechado. O aviso aparece aqui e no Hoje quando uma cliente completa {TAMANHO_PACOTE} sessões.</p>
          )}
          {abertos.map((c) => {
            const nomeP = paciente(c.paciente_id)?.nome ?? 'Cliente';
            return (
              <div key={c.chave} className="aviso-pacote">
                <Avatar nome={nomeP} />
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

        {andamento.length > 0 && (
          <section className="coluna" style={{ gap: 6 }}>
            <Abre titulo={`Pacotes em andamento (${andamento.length})`} aberto={abrir === 'andamento'} tocar={() => setAbrir(abrir === 'andamento' ? '' : 'andamento')} />
            {abrir === 'andamento' && <div className="lista">
              {andamento.map((c) => {
                const nomeP = paciente(c.paciente_id)?.nome ?? 'Cliente';
                return (
                  <button key={c.chave} type="button" className="item press" style={{ width: '100%', textAlign: 'left', font: 'inherit', background: 'none', border: 0, borderTop: '1px solid #EFEFEF', color: 'inherit' }} onClick={() => ir(`cliente/${c.paciente_id}`)}>
                    <Avatar nome={nomeP} />
                    <span className="cresce coluna" style={{ gap: 4 }}>
                      <span style={{ fontWeight: 500 }}>{nomeP}</span>
                      <span className="detalhe">
                        {c.sessoes.length} de {TAMANHO_PACOTE} sessões · {brl(c.valor)} até agora{c.paga ? ' · já pago' : ''}
                      </span>
                      <span className="barra"><span style={{ display: 'block', height: '100%', width: `${(c.sessoes.length / TAMANHO_PACOTE) * 100}%` }} /></span>
                    </span>
                  </button>
                );
              })}
            </div>}
          </section>
        )}

        <section className="coluna" style={{ gap: 6 }}>
          <Abre titulo={`Recebido em ${mesCapital(mes.getMonth()).toLowerCase()} (${recebidas.length})`} aberto={abrir === 'recebido'} tocar={() => setAbrir(abrir === 'recebido' ? '' : 'recebido')} />
          {abrir === 'recebido' && recebidas.length === 0 && !carregando && <p className="nota">Nada recebido neste mês.</p>}
          {abrir === 'recebido' && recebidas.length > 0 && <div className="lista">
            {recebidas.map((c) => {
              const nomeP = paciente(c.paciente_id)?.nome ?? 'Cliente';
              const forma = c.sessoes[c.sessoes.length - 1].lancamento?.forma ?? null;
              return (
                <div key={c.chave} className="item">
                  <Avatar nome={nomeP} />
                  <span className="cresce coluna" style={{ gap: 0 }}>
                    <span style={{ fontWeight: 500 }}>{nomeP}</span>
                    <span className="detalhe">
                      {c.tipo === 'pacote' && !c.fechada ? `Adiantado · ${c.sessoes.length} de ${TAMANHO_PACOTE}` : titulo(c)}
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
