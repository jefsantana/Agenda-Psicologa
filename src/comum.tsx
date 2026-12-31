import type { MouseEvent, ReactNode } from 'react';
import { ir, voltar } from './rotas';
import { IcClientes, IcAgenda, IcHoje, IcMes, IcReceb, IcVoltar } from './icones';
import type { Tom } from './util';
import { iniciais } from './util';

export function Link({ to, className, children, aria }: { to: string; className?: string; children: ReactNode; aria?: string }) {
  return (
    <a
      href={'#/' + to}
      className={className}
      aria-label={aria}
      onClick={(e: MouseEvent) => {
        e.preventDefault();
        ir(to);
      }}
    >
      {children}
    </a>
  );
}

export function Menu({ ativo }: { ativo: 'hoje' | 'agenda' | 'clientes' | 'recebimentos' | 'mes' | '' }) {
  const it = (id: typeof ativo, rot: string, ic: ReactNode) => (
    <a
      href={'#/' + id}
      className={ativo === id ? 'ativo' : ''}
      aria-current={ativo === id ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault();
        location.replace('#/' + id);
      }}
    >
      {ic}
      {rot}
    </a>
  );
  return (
    <nav className="menu" aria-label="Menu">
      {it('hoje', 'Hoje', <IcHoje />)}
      {it('agenda', 'Agenda', <IcAgenda />)}
      {it('clientes', 'Pacientes', <IcClientes />)}
      {it('recebimentos', 'Receber', <IcReceb />)}
      {it('mes', 'Mês', <IcMes />)}
    </nav>
  );
}

export function Voltar({ padrao = 'hoje' }: { padrao?: string }) {
  return (
    <button type="button" className="voltar press" aria-label="Voltar" onClick={() => voltar(padrao)}>
      <IcVoltar />
    </button>
  );
}

export const Avatar = ({ nome, grande }: { nome: string; grande?: boolean }) => (
  <span className={'avatar' + (grande ? ' g' : '')} aria-hidden="true">
    {iniciais(nome)}
  </span>
);

export const Pill = ({ tom, children }: { tom: Tom; children: ReactNode }) => <span className={'pill ' + tom}>{children}</span>;

export function Carregando() {
  return <div className="vazio">Carregando…</div>;
}
