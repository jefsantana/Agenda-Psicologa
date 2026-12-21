import { useState } from 'react';
import { Avatar, Pill, Voltar } from '../comum';
import { IcMais, IcZap } from '../icones';
import { ir } from '../rotas';
import { useDados } from '../store';
import { brl, dataGrupo, etiqueta, hora, linkWhatsApp, pendente, proximaDaCliente, TAMANHO_PACOTE } from '../util';
import { NovaCliente } from './NovaCliente';


export function Historico({ id }: { id: string }) {
  const { paciente, atendimentos, carregando, convenio, cobrancas, deveDe, pacoteDe, repo } = useDados();
  const [editar, setEditar] = useState(false);
  const [arquivando, setArquivando] = useState(false);
  const [erroArq, setErroArq] = useState<string | null>(null);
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
  const futuras = dela.filter((a) => a.inicio > agora && pendente(a)).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const proxima = futuras[0] ?? null;
  const outrasMarcadas = futuras.slice(1);
  const feitas = dela.filter((a) => a.status === 'realizado').length;
  const faltas = dela.filter((a) => a.status === 'falta').length;
  const deve = deveDe(id);
  const conv = convenio(p.convenio_id);
  const aberto = !conv ? cobrancas.find((c) => c.paciente_id === id && c.tipo === 'pacote' && !c.fechada) : undefined;
  const fechadoSemPagar = !conv && !aberto?.sessoes.length && cobrancas.some((c) => c.paciente_id === id && c.tipo === 'pacote' && c.fechada && !c.paga);
  const tipoTxt = conv
    ? (/^conv[êe]nio/i.test(conv.nome) ? conv.nome : `Convênio ${conv.nome}`) + (conv.valor_sessao != null ? ` · ${brl(conv.valor_sessao)} por sessão` : '')
    : fechadoSemPagar
      ? `Particular · fez as ${TAMANHO_PACOTE} sessões do pacote`
      : `Particular · ${aberto?.sessoes.length ?? 0} de ${TAMANHO_PACOTE} sessões feitas`;
  const zap = linkWhatsApp(p, proxima);

  const lista = passadas;

  async function arquivar(sim: boolean) {
    setArquivando(true);
    setErroArq(null);
    try {
      await repo.arquivarPaciente(id, sim);
    } catch (e) {
      setErroArq(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setArquivando(false);
    }
  }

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
          {deve > 0 && <span className="txt-roxo" style={{ fontSize: 14, fontWeight: 600 }}>Falta receber: {brl(deve)}</span>}
        </div>
      </section>

      {!p.ativo && (
        <div className="aviso-arquivada" role="status">
          <strong>Cliente arquivada</strong>
          <span className="detalhe">Não aparece na lista principal nem no Lançar. O histórico continua aqui.</span>
          {futuras.length > 0 && (
            <span className="detalhe txt-erro">
              {p.nome.split(' ')[0]} ainda tem {futuras.length} {futuras.length === 1 ? 'sessão marcada' : 'sessões marcadas'} na agenda. Se não vem mais, apague ou mude cada uma.
            </span>
          )}
          <button type="button" className="btn prim press" disabled={arquivando} onClick={() => arquivar(false)}>
            Desarquivar
          </button>
        </div>
      )}

      <section className="dois">
        <div className="mini"><strong>{feitas}</strong><span>sessões</span></div>
        <div className="mini"><strong>{faltas}</strong><span>{faltas === 1 ? 'falta' : 'faltas'}</span></div>
      </section>

      {proxima && (
        <div className="card">
          <span className="cresce coluna" style={{ gap: 0 }}>
            <span className="detalhe">Próxima sessão</span>
            <span className="nome">{dataGrupo(new Date(proxima.inicio))} · {hora(proxima.inicio)}{proxima.tipo === 'online' ? ' · Online' : ''}</span>
            <button type="button" className="link-roxo" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => ir(`lancar?at=${proxima.id}`)}>
              Mudar o dia ou o horário
            </button>
          </span>
          {zap && (
            <a className="btn zap press" style={{ width: 'auto', padding: '0 14px', height: 40 }} href={zap} target="_blank" rel="noopener noreferrer">
              <IcZap /> Lembrar
            </a>
          )}
        </div>
      )}
      {outrasMarcadas.length > 0 && (
        <section className="lista">
          <p className="detalhe" style={{ margin: 0, padding: '10px 14px 4px' }}>
            Também {outrasMarcadas.length === 1 ? 'marcada' : `marcadas (${outrasMarcadas.length})`} · toque para mudar o dia ou o horário
          </p>
          {outrasMarcadas.map((a) => (
            <button key={a.id} type="button" className="item press" style={{ width: '100%', background: 'none', border: 0, borderTop: '1px solid #EFEFEF', textAlign: 'left', font: 'inherit', color: 'inherit' }} onClick={() => ir(`lancar?at=${a.id}`)}>
              <span className="cresce coluna" style={{ gap: 0 }}>
                <span className="nome" style={{ fontWeight: 500 }}>{dataGrupo(new Date(a.inicio))}</span>
                <span className="detalhe">{hora(a.inicio)}{a.tipo === 'online' ? ' · Online' : ''}</span>
              </span>
              <Pill tom="roxo">Marcada</Pill>
            </button>
          ))}
        </section>
      )}
      {!proxima && zap && (
        <a className="btn zap press" href={zap} target="_blank" rel="noopener noreferrer">
          <IcZap /> Mandar mensagem no WhatsApp
        </a>
      )}

      <section className="lista">
        {lista.map((a) => {
          const et = etiqueta(a, a.status === 'remarcar' ? proximaDaCliente(a, atendimentos) : null, pacoteDe(a.id));
          return (
            <button key={a.id} type="button" className="item press" style={{ width: '100%', background: 'none', border: 0, borderTop: '1px solid #EFEFEF', textAlign: 'left', font: 'inherit', color: 'inherit' }} onClick={() => ir(`lancar?at=${a.id}`)}>
              <span className="cresce coluna" style={{ gap: 0 }}>
                <span className="nome" style={{ fontWeight: 500 }}>{dataGrupo(new Date(a.inicio))}</span>
                <span className="detalhe">{hora(a.inicio)}{a.tipo === 'online' ? ' · Online' : ''}{a.lancamento ? ` · ${brl(a.lancamento.valor)}` : ''}</span>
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

      {p.ativo && (
        <button type="button" className="btn claro press" disabled={arquivando} onClick={() => arquivar(true)}>
          Arquivar cliente (parou de vir)
        </button>
      )}
      {erroArq && <p className="erro-msg" role="alert">{erroArq}</p>}

      {editar && <NovaCliente editar={p} fechar={() => setEditar(false)} excluida={() => location.replace('#/clientes')} />}
    </main>
  );
}
