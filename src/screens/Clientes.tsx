import { useState } from 'react';
import { Menu, Pill } from '../comum';
import { IcMais } from '../icones';
import { ir } from '../rotas';
import { useDados } from '../store';
import { brl } from '../util';
import { NovaCliente } from './NovaCliente';

export function Clientes() {
  const { pacientes, carregando, deveDe, convenio } = useDados();
  const [busca, setBusca] = useState('');
  const [nova, setNova] = useState(false);
  const [aba, setAba] = useState<'todas' | 'part' | 'conv'>('todas');
  const [verArquivadas, setVerArquivadas] = useState(false);

  const termo = busca.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
  const bate = (p: { nome: string }) => !termo || p.nome.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '').includes(termo);
  // Arquivadas saem da lista principal; na busca elas aparecem também.
  const lista = pacientes
    .filter((p) => bate(p) && (p.ativo || !!termo))
    .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const ativasL = pacientes.filter((p) => p.ativo);
  const arquivadas = pacientes.filter((p) => !p.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const ativas = ativasL.length;
  const nPart = ativasL.filter((p) => !p.convenio_id).length;
  const nConv = ativas - nPart;

  // Grupos: Particular e um para cada convênio, com quantas pessoas.
  const grupos = new Map<string, typeof lista>();
  lista
    .filter((p) => aba === 'todas' || (aba === 'part' ? !p.convenio_id : !!p.convenio_id))
    .forEach((p) => {
      const nomeConv = (convenio(p.convenio_id)?.nome ?? '').replace(/^conv[eê]nio\s+/i, '');
      const g = p.convenio_id ? `Convênio ${nomeConv}`.trim() : 'Particular';
      grupos.set(g, [...(grupos.get(g) ?? []), p]);
    });
  const nomesGrupos = [...grupos.keys()].sort((a, b) => (a === 'Particular' ? -1 : b === 'Particular' ? 1 : a.localeCompare(b, 'pt-BR')));

  return (
    <>
      <main className="tela">
        <header className="entre">
          <div className="coluna" style={{ gap: 0 }}>
            <h1 className="titulo">Clientes</h1>
            <span className="sub">{ativas} {ativas === 1 ? 'ativa' : 'ativas'}</span>
          </div>
          <button type="button" className="btn prim press" style={{ width: 'auto', padding: '0 16px', height: 44 }} onClick={() => setNova(true)}>
            <IcMais /> Nova
          </button>
        </header>
        <input className="busca" type="search" placeholder="Buscar pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar cliente" />
        {carregando && <div className="vazio">Carregando…</div>}
        <div className="abas" role="tablist">
          {([['todas', 'Todas', ativas], ['part', 'Particular', nPart], ['conv', 'Convênio', nConv]] as const).map(([id, rot, n]) => (
            <button key={id} type="button" role="tab" aria-selected={aba === id} className={'aba press' + (aba === id ? ' on' : '')} onClick={() => setAba(id)}>
              {rot} <b>{n}</b>
            </button>
          ))}
        </div>
        <section className="coluna" style={{ gap: 6 }}>
          {nomesGrupos.map((g) => (
            <div key={g} className="coluna" style={{ gap: 6 }}>
              <h2 className="rotulo grupo-tit">
                {g} <span>{grupos.get(g)!.length}</span>
              </h2>
              {grupos.get(g)!.map((p) => {
                const deve = deveDe(p.id);
                return (
                  <button key={p.id} type="button" className="card press" onClick={() => ir(`cliente/${p.id}`)}>
                    <span className="cresce coluna" style={{ gap: 0 }}>
                      <span className="nome">{p.nome}</span>
                      {!p.ativo && <span className="detalhe">Arquivada</span>}
                    </span>
                    {deve > 0 && <Pill tom="roxo">{brl(deve)}</Pill>}
                  </button>
                );
              })}
            </div>
          ))}
          {!carregando && nomesGrupos.length === 0 && <p className="vazio">{busca ? 'Ninguém com esse nome.' : aba !== 'todas' && ativas ? 'Ninguém aqui ainda.' : 'Nenhuma cliente ainda. Toque em Nova.'}</p>}
        </section>
        {!termo && arquivadas.length > 0 && (
          <section className="coluna" style={{ gap: 6 }}>
            <button type="button" className="btn claro press" onClick={() => setVerArquivadas((v) => !v)}>
              {verArquivadas ? 'Esconder arquivadas' : `Ver arquivadas (${arquivadas.length})`}
            </button>
            {verArquivadas && arquivadas.map((p) => (
              <button key={p.id} type="button" className="card press" onClick={() => ir(`cliente/${p.id}`)}>
                <span className="cresce coluna" style={{ gap: 0 }}>
                  <span className="nome">{p.nome}</span>
                  <span className="detalhe">Arquivada · toque para ver o histórico ou desarquivar</span>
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
