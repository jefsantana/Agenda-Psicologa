import { useState } from 'react';
import { Voltar } from '../comum';
import type { Convenio } from '../data/types';
import { IcMais } from '../icones';
import { useDados } from '../store';
import { brl, lerValor, valorCampo } from '../util';

function numero(txt: string): number | null {
  const t = txt.trim();
  if (!t) return null;
  const n = lerValor(t);
  return n !== null && Number.isFinite(n) && n >= 0 ? n : NaN;
}

function Folha({ editar, fechar }: { editar?: Convenio; fechar: () => void }) {
  const { repo, recarregar, pacientes, atendimentos } = useDados();
  const [nome, setNome] = useState(editar?.nome ?? '');
  const [valor, setValor] = useState(valorCampo(editar?.valor_sessao));
  const [prazo, setPrazo] = useState(editar?.prazo_repasse_dias != null ? String(editar.prazo_repasse_dias) : '30');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const usam = editar ? pacientes.filter((p) => p.convenio_id === editar.id).length : 0;

  async function salvar() {
    setErro(null);
    if (!nome.trim()) return setErro('Escreva o nome do convênio.');
    const v = numero(valor);
    const d = numero(prazo);
    if (Number.isNaN(v)) return setErro('O valor não parece certo.');
    if (Number.isNaN(d) || (d !== null && !Number.isInteger(d))) return setErro('Os dias para pagar precisam ser um número inteiro.');
    setSalvando(true);
    try {
      await repo.salvarConvenio({ id: editar?.id, nome: nome.trim(), valor_sessao: v, prazo_repasse_dias: d });
      await recarregar();
      // Valor novo vale para as clientes do convênio: sessões já lançadas e ainda
      // a receber passam para ele. Sessões já recebidas nunca mudam.
      if (editar && v !== null && v !== editar.valor_sessao) {
        const outras = atendimentos.filter((a) => a.convenio_id === editar.id && a.lancamento && !a.lancamento.pago_em && a.lancamento.valor !== v);
        for (const a of outras) {
          await repo.salvarAtendimento({ id: a.id, paciente_id: a.paciente_id, inicio: a.inicio, fim: a.fim, tipo: a.tipo, status: a.status, valor: v, convenio_id: a.convenio_id });
        }
        if (outras.length) await recarregar();
      }
      fechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
      setSalvando(false);
    }
  }

  async function remover() {
    if (!editar) return;
    setSalvando(true);
    try {
      await repo.removerConvenio(editar.id);
      await recarregar();
      fechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui remover.');
      setSalvando(false);
    }
  }

  return (
    <div className="folha-fundo" onClick={fechar}>
      <div className="folha" role="dialog" aria-modal="true" aria-label={editar ? 'Editar convênio' : 'Novo convênio'} onClick={(e) => e.stopPropagation()}>
        {confirmar && editar ? (
          <>
            <h2 className="titulo-m">Remover {editar.nome}?</h2>
            <p className="sub">
              Ele sai da lista para novas clientes.
              {usam > 0 ? ` ${usam === 1 ? 'A cliente que usa' : `As ${usam} clientes que usam`} continua${usam === 1 ? '' : 'm'} com ele até você trocar.` : ''} As sessões antigas não mudam.
            </p>
            {erro && <p className="erro-msg">{erro}</p>}
            <button type="button" className="btn perigo press" disabled={salvando} onClick={remover}>
              {salvando ? 'Removendo…' : 'Remover'}
            </button>
            <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={() => setConfirmar(false)}>
              Cancelar
            </button>
          </>
        ) : (
          <>
            <h2 className="titulo-m">{editar ? 'Editar convênio' : 'Novo convênio'}</h2>
            <label className="campo">
              Nome
              <input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus={!editar} autoComplete="off" placeholder="Ex.: Unimed" />
            </label>
            <div className="dois" style={{ gap: 10 }}>
              <label className="campo">
                Valor da sessão (R$)
                <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="180" />
              </label>
              <label className="campo">
                Paga em (dias)
                <input inputMode="numeric" value={prazo} onChange={(e) => setPrazo(e.target.value)} placeholder="30" />
              </label>
            </div>
            {erro && <p className="erro-msg">{erro}</p>}
            <button type="button" className="btn prim press" disabled={salvando} onClick={salvar}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
            {editar && (
              <button type="button" className="btn link txt-erro" style={{ justifyContent: 'center' }} onClick={() => setConfirmar(true)}>
                Remover convênio
              </button>
            )}
            <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={fechar}>
              Cancelar
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function Convenios() {
  const { convenios, pacientes, carregando } = useDados();
  const [aberta, setAberta] = useState<Convenio | 'novo' | null>(null);
  const ativos = convenios.filter((c) => c.ativo);

  return (
    <main className="tela">
      <header className="entre">
        <div className="linha" style={{ gap: 8 }}>
          <Voltar padrao="mes" />
          <h1 className="titulo-m">Convênios</h1>
        </div>
        <button type="button" className="btn prim press" style={{ width: 'auto', padding: '0 16px', height: 44 }} onClick={() => setAberta('novo')}>
          <IcMais /> Novo
        </button>
      </header>
      <p className="sub">Sessões de convênio ficam a receber uma a uma. Particular recebe a cada 4 sessões.</p>
      {carregando && <div className="vazio">Carregando…</div>}
      <section className="coluna" style={{ gap: 6 }}>
        {ativos.map((c) => {
          const n = pacientes.filter((p) => p.convenio_id === c.id).length;
          const partes = [
            c.valor_sessao != null ? `${brl(c.valor_sessao)} por sessão` : 'Sem valor definido',
            c.prazo_repasse_dias != null ? `paga em ${c.prazo_repasse_dias} dias` : '',
            `${n} ${n === 1 ? 'cliente' : 'clientes'}`
          ].filter(Boolean);
          return (
            <button key={c.id} type="button" className="card press" onClick={() => setAberta(c)}>
              <span className="cresce coluna" style={{ gap: 0 }}>
                <span className="nome">{c.nome}</span>
                <span className="detalhe">{partes.join(' · ')}</span>
              </span>
              <span className="txt-roxo" style={{ fontSize: 14, fontWeight: 600 }}>Editar</span>
            </button>
          );
        })}
        {!carregando && ativos.length === 0 && <p className="vazio">Nenhum convênio ainda. Toque em Novo.</p>}
      </section>
      {aberta && <Folha editar={aberta === 'novo' ? undefined : aberta} fechar={() => setAberta(null)} />}
    </main>
  );
}
