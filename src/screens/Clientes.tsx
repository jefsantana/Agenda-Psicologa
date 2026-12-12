import { useMemo, useState } from 'react';
import { Avatar, Menu, Pill } from '../comum';
import { IcMais } from '../icones';
import { ir } from '../rotas';
import { useDados } from '../store';
import { aReceber, brl, ritmo } from '../util';
import { NovaCliente } from './NovaCliente';

export function Clientes() {
  const { pacientes, atendimentos, carregando } = useDados();
  const [busca, setBusca] = useState('');
  const [nova, setNova] = useState(false);

  const devendo = useMemo(() => {
    const m = new Map<string, number>();
    atendimentos.filter(aReceber).forEach((a) => m.set(a.paciente_id, (m.get(a.paciente_id) ?? 0) + (a.lancamento?.valor ?? 0)));
    return m;
  }, [atendimentos]);

  const termo = busca.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
  const lista = pacientes
    .filter((p) => !termo || p.nome.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '').includes(termo))
    .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const ativas = pacientes.filter((p) => p.ativo).length;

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
        <section className="coluna" style={{ gap: 6 }}>
          {lista.map((p) => {
            const deve = devendo.get(p.id) ?? 0;
            return (
              <button key={p.id} type="button" className="card press" onClick={() => ir(`cliente/${p.id}`)}>
                <Avatar nome={p.nome} />
                <span className="cresce coluna" style={{ gap: 0 }}>
                  <span className="nome">{p.nome}</span>
                  <span className="detalhe">{p.ativo ? ritmo(p, atendimentos) : 'Inativa'}</span>
                </span>
                {deve > 0 ? <Pill tom="roxo">{brl(deve)}</Pill> : p.ativo ? <Pill tom="ok">Em dia</Pill> : null}
              </button>
            );
          })}
          {!carregando && lista.length === 0 && <p className="vazio">{busca ? 'Ninguém com esse nome.' : 'Nenhuma cliente ainda. Toque em Nova.'}</p>}
        </section>
      </main>
      <Menu ativo="clientes" />
      {nova && <NovaCliente fechar={() => setNova(false)} criada={(p) => ir(`cliente/${p.id}`)} />}
    </>
  );
}
