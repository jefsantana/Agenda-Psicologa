import { useState } from 'react';
import { Avatar, Pill, Voltar } from '../comum';
import { IcMais, IcZap } from '../icones';
import { ir } from '../rotas';
import { useDados } from '../store';
import { brl, dataGrupo, etiqueta, hora, linkWhatsApp, pendente, proximaDaCliente, ritmo, TAMANHO_PACOTE } from '../util';
import { NovaCliente } from './NovaCliente';

type Filtro = 'tudo' | 'faltas' | 'reag';

export function Historico({ id }: { id: string }) {
  const { paciente, atendimentos, carregando, convenio, cobrancas, deveDe, pacoteDe } = useDados();
  const [filtro, setFiltro] = useState<Filtro>('tudo');
  const [editar, setEditar] = useState(false);
  const p = paciente(id);

  if (!p) {
    return (
      <main className="tela">
        <Voltar padrao="clientes" />
        <p className="vazio">{carregando ? 'Carregando…' : 'Cliente não encontrada.'}</p>
      </main>
    );
  }

  const agora = new Date().toISOString();
  const dela = atendimentos.filter((a) => a.paciente_id === id).sort((a, b) => b.inicio.localeCompare(a.inicio));
  const passadas = dela.filter((a) => a.inicio <= agora || !pendente(a));
  const proxima = dela.filter((a) => a.inicio > agora && pendente(a)).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] ?? null;
  const feitas = dela.filter((a) => a.status === 'realizado').length;
  const faltas = dela.filter((a) => a.status === 'falta').length;
  const reags = dela.filter((a) => a.status === 'remarcar').length;
  const desm = dela.filter((a) => a.status === 'cancelado').length;
  const deve = deveDe(id);
  const conv = convenio(p.convenio_id);
  const aberto = !conv ? cobrancas.find((c) => c.paciente_id === id && c.tipo === 'pacote' && !c.fechada) : undefined;
  const tipoTxt = conv ? `Convênio ${conv.nome}` : `Particular · pacote: ${aberto?.sessoes.length ?? 0} de ${TAMANHO_PACOTE} sessões`;
  const zap = linkWhatsApp(p, proxima);

  const lista = passadas.filter((a) => (filtro === 'faltas' ? a.status === 'falta' : filtro === 'reag' ? a.status === 'remarcar' : true));

  return (
    <main className="tela">
      <header className="entre">
        <Voltar padrao="clientes" />
        <button type="button" className="btn claro press" style={{ width: 'auto', padding: '0 16px' }} onClick={() => setEditar(true)}>
          Editar ou excluir
        </button>
      </header>

      <section className="linha" style={{ gap: 14 }}>
        <Avatar nome={p.nome} grande />
        <div className="coluna cresce" style={{ gap: 2 }}>
          <h1 className="titulo-m">{p.nome}</h1>
          <span className="sub">{tipoTxt}</span>
          <span className="detalhe">{ritmo(p, atendimentos)}</span>
          {deve > 0 && <span className="txt-roxo" style={{ fontSize: 14, fontWeight: 600 }}>A receber: {brl(deve)}</span>}
        </div>
      </section>

      <section className="quatro">
        <div className="mini"><strong>{feitas}</strong><span>sessões</span></div>
        <div className="mini"><strong>{faltas}</strong><span>{faltas === 1 ? 'falta' : 'faltas'}</span></div>
        <div className="mini"><strong>{reags}</strong><span>reagendou</span></div>
        <div className="mini"><strong>{desm}</strong><span>desmarcou</span></div>
      </section>

      {proxima && (
        <div className="card">
          <span className="cresce coluna" style={{ gap: 0 }}>
            <span className="detalhe">Próxima sessão</span>
            <span className="nome">{dataGrupo(new Date(proxima.inicio))} · {hora(proxima.inicio)}</span>
          </span>
          {zap && (
            <a className="btn zap press" style={{ width: 'auto', padding: '0 14px', height: 40 }} href={zap} target="_blank" rel="noopener noreferrer">
              <IcZap /> Lembrar
            </a>
          )}
        </div>
      )}
      {!proxima && zap && (
        <a className="btn zap press" href={zap} target="_blank" rel="noopener noreferrer">
          <IcZap /> Mandar mensagem no WhatsApp
        </a>
      )}

      <div className="chips">
        {([['tudo', 'Tudo'], ['faltas', 'Faltas'], ['reag', 'Reagendamentos']] as [Filtro, string][]).map(([f, rot]) => (
          <button key={f} type="button" className={'chip press' + (filtro === f ? ' on' : '')} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>
            {rot}
          </button>
        ))}
      </div>

      <section className="lista">
        {lista.map((a) => {
          const et = etiqueta(a, a.status === 'remarcar' ? proximaDaCliente(a, atendimentos) : null, pacoteDe(a.id));
          return (
            <button key={a.id} type="button" className="item press" style={{ width: '100%', background: 'none', border: 0, borderTop: '1px solid rgba(255,255,255,.12)', textAlign: 'left', font: 'inherit', color: 'inherit' }} onClick={() => ir(`lancar?at=${a.id}`)}>
              <span className="cresce coluna" style={{ gap: 0 }}>
                <span className="nome" style={{ fontWeight: 500 }}>{dataGrupo(new Date(a.inicio))}</span>
                <span className="detalhe">{hora(a.inicio)}{a.lancamento ? ` · ${brl(a.lancamento.valor)}` : ''}</span>
              </span>
              <Pill tom={et.tom}>{et.texto}</Pill>
            </button>
          );
        })}
        {lista.length === 0 && <p className="vazio" style={{ padding: 16 }}>Nada por aqui ainda.</p>}
      </section>

      <button type="button" className="btn escuro press" onClick={() => ir(`lancar?p=${p.id}`)}>
        <IcMais /> Lançar ou agendar sessão
      </button>

      {editar && <NovaCliente editar={p} fechar={() => setEditar(false)} excluida={() => location.replace('#/clientes')} />}
    </main>
  );
}
