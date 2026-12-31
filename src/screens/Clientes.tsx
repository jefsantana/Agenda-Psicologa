import { useState } from 'react';
import { Menu } from '../comum';
import { IcMais } from '../icones';
import { ir } from '../rotas';
import { useDados } from '../store';
import { dataGrupo, hora, pendente } from '../util';
import { NovaCliente } from './NovaCliente';

export function Clientes() {
  const { pacientes, carregando, convenio, atendimentos } = useDados();
  const [busca, setBusca] = useState('');
  const [nova, setNova] = useState(false);
  const [aba, setAba] = useState<'todas' | 'part' | 'conv'>('todas');
  const [verArquivadas, setVerArquivadas] = useState(false);

  const termo = busca.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
  const bate = (p: { nome: string }) => !termo || p.nome.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '').includes(termo);
  // Arquivados saem da lista principal; na busca eles aparecem também.
  const lista = pacientes
    .filter((p) => bate(p) && (p.ativo || !!termo))
    .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const ativasL = pacientes.filter((p) => p.ativo);
  const arquivadas = pacientes.filter((p) => !p.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const ativas = ativasL.length;
  const nPart = ativasL.filter((p) => !p.convenio_id).length;
  const nConv = ativas - nPart;

  // Próxima sessão marcada de cada um (sem falta, mudança de dia ou já lançada).
  const agora = new Date().toISOString();
  const proxima = new Map<string, string>();
  atendimentos
    .filter((a) => a.inicio > agora && pendente(a))
    .forEach((a) => {
      const atual = proxima.get(a.paciente_id);
      if (!atual || a.inicio < atual) proxima.set(a.paciente_id, a.inicio);
    });

  // Grupos: Particular e um para cada convênio, com quantas pessoas.
  const grupos = new Map<string, typeof lista>();
  lista
    .filter((p) => aba === 'todas' || (aba === 'part' ? !p.convenio_id : !!p.convenio_id))
    .forEach((p) => {
      const nomeConv = (convenio(p.convenio_id)?.nome ?? '').replace(/^conv[eê]nio\s+/i, '');
      const g = p.convenio_id ? nomeConv || 'Convênio' : 'Particular';
      grupos.set(g, [...(grupos.get(g) ?? []), p]);
    });
  const nomesGrupos = [...grupos.keys()].sort((a, b) => (a === 'Particular' ? -1 : b === 'Particular' ? 1 : a.localeCompare(b, 'pt-BR')));

  return (
    <>
      <main className="tela">
        <header className="entre">
          <div className="coluna" style={{ gap: 0 }}>
            <h1 className="titulo" style={{ fontSize: 'min(28px, 7.2vw)' }}>Pacientes</h1>
            <span className="sub">{ativas} {ativas === 1 ? 'ativo' : 'ativos'}</span>
          </div>
          <button type="button" className="btn prim press" style={{ width: 'auto', padding: '0 14px', height: 44, whiteSpace: 'nowrap', flexShrink: 0, fontSize: 15 }} onClick={() => setNova(true)}>
            <IcMais /> Novo paciente
          </button>
        </header>
        <input className="busca" type="search" placeholder="Buscar pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar paciente" />
        {carregando && <div className="vazio">Carregando…</div>}
        <div className="abas" role="tablist">
          {([['todas', 'Todos', ativas], ['part', 'Particular', nPart], ['conv', 'Convênio', nConv]] as const).map(([id, rot, n]) => (
            <button key={id} type="button" role="tab" aria-selected={aba === id} className={'aba press' + (aba === id ? ' on' : '')} onClick={() => setAba(id)}>
              {rot} <b>{n}</b>
            </button>
          ))}
        </div>
        <section className="coluna" style={{ gap: 12 }}>
          {nomesGrupos.map((g) => {
            const gente = grupos.get(g)!;
            return (
              <section key={g} className="card-bloco coluna" style={{ gap: 0, padding: '14px 16px 6px' }}>
                <div className="entre" style={{ alignItems: 'flex-start', paddingBottom: 8 }}>
                  <span className="cresce coluna" style={{ gap: 0 }}>
                    <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{g}</h2>
                    <span className="txt-cinza" style={{ fontSize: 13 }}>
                      {gente.length} {gente.length === 1 ? 'paciente' : 'pacientes'}
                    </span>
                  </span>
                </div>
                {gente.map((p) => {
                  const prox = proxima.get(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="entre press"
                      style={{ width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', background: 'none', border: 0, borderTop: '1px solid #EFEFEF', padding: '12px 0', minHeight: 48 }}
                      onClick={() => ir(`cliente/${p.id}`)}
                    >
                      <span className="cresce coluna" style={{ gap: 2, minWidth: 0 }}>
                        <span className="nome" style={{ overflowWrap: 'anywhere' }}>{p.nome}</span>
                        <span className="detalhe">
                          {!p.ativo ? 'Arquivado' : prox ? `Próxima: ${dataGrupo(new Date(prox))} às ${hora(prox)}` : 'Sem sessão marcada'}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </section>
            );
          })}
          {!carregando && nomesGrupos.length === 0 && <p className="vazio">{busca ? 'Ninguém com esse nome.' : aba !== 'todas' && ativas ? 'Ninguém aqui ainda.' : 'Nenhum paciente ainda. Toque em Novo paciente.'}</p>}
        </section>
        {!termo && arquivadas.length > 0 && (
          <section className="coluna" style={{ gap: 6 }}>
            <button type="button" className="btn claro press" onClick={() => setVerArquivadas((v) => !v)}>
              {verArquivadas ? 'Esconder arquivados' : `Ver arquivados (${arquivadas.length})`}
            </button>
            {verArquivadas && arquivadas.map((p) => (
              <button key={p.id} type="button" className="card press" onClick={() => ir(`cliente/${p.id}`)}>
                <span className="cresce coluna" style={{ gap: 0 }}>
                  <span className="nome">{p.nome}</span>
                  <span className="detalhe">Arquivado · toque para ver o histórico ou desarquivar</span>
                </span>
              </button>
            ))}
          </section>
        )}
      </main>
      <Menu ativo="clientes" />
      {nova && <NovaCliente comAgenda fechar={() => setNova(false)} criada={(p) => ir(`cliente/${p.id}`)} />}
    </>
  );
}
