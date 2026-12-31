import { Menu } from '../comum';
import { ir } from '../rotas';
import { useDados } from '../store';
import { brl, mesCapital } from '../util';
import { doMes, mesDe, NavMes, pagoEm } from './Recebimentos';

export function Resumo({ q, sair }: { q: URLSearchParams; sair: () => void }) {
  const { atendimentos, repo, cobrancas, totalAReceber, paciente, convenio } = useDados();
  const mes = mesDe(q);
  const anterior = new Date(mes.getFullYear(), mes.getMonth() - 1, 1);

  const doM = atendimentos.filter((a) => doMes(a, mes));
  // ateDia: conta só até esse dia do mês (para comparar o mês em andamento com os mesmos dias do anterior).
  const recebidoEm = (m: Date, ateDia = 31) =>
    cobrancas
      .filter((c) => c.paga)
      .filter((c) => {
        const d = new Date(pagoEm(c) as string);
        return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth() && d.getDate() <= ateDia;
      })
      .reduce((s, c) => s + c.valor, 0);
  const hojeD = new Date();
  const mesAtual = mes.getFullYear() === hojeD.getFullYear() && mes.getMonth() === hojeD.getMonth();
  const recebido = recebidoEm(mes);
  const falta = totalAReceber;
  // No mês em andamento, compara com os mesmos dias do mês anterior (1 a hoje).
  const recebidoAnt = recebidoEm(anterior, mesAtual ? hojeD.getDate() : 31);
  const sessoes = doM.filter((a) => a.status === 'realizado').length;
  const faltas = doM.filter((a) => a.status === 'falta').length;
  const clientes = new Set(doM.filter((a) => a.status === 'realizado' || a.status === 'falta').map((a) => a.paciente_id)).size;

  // Atendimentos do mês por tipo: Particular e cada convênio no seu grupo.
  type Linha = { nome: string; sessoes: number; faltas: number; valor: number };
  type Grupo = { nome: string; sessoes: number; faltas: number; valor: number; clientes: Map<string, Linha> };
  const grupos = new Map<string, Grupo>();
  doM.filter((a) => a.status === 'realizado' || a.status === 'falta').forEach((a) => {
    const p = paciente(a.paciente_id);
    const convId = a.convenio_id ?? p?.convenio_id ?? null;
    const chave = convId ?? 'particular';
    const g = grupos.get(chave) ?? { nome: convId ? convenio(convId)?.nome ?? 'Convênio' : 'Particular', sessoes: 0, faltas: 0, valor: 0, clientes: new Map() };
    const l = g.clientes.get(a.paciente_id) ?? { nome: p?.nome ?? 'Paciente', sessoes: 0, faltas: 0, valor: 0 };
    const v = a.lancamento?.valor ?? a.valor ?? 0;
    if (a.status === 'realizado') { g.sessoes++; l.sessoes++; } else { g.faltas++; l.faltas++; }
    g.valor += v; l.valor += v;
    g.clientes.set(a.paciente_id, l);
    grupos.set(chave, g);
  });
  const listaGrupos = [...grupos.entries()]
    .sort(([a], [b]) => (a === 'particular' ? -1 : b === 'particular' ? 1 : 0))
    .map(([, g]) => g);
  const totalMes = listaGrupos.reduce((s, g) => s + g.valor, 0);
  const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  const detalheGrupo = (x: { sessoes: number; faltas: number }) =>
    [contar(x.sessoes, 'sessão', 'sessões'), x.faltas ? contar(x.faltas, 'falta', 'faltas') : ''].filter(Boolean).join(' · ');

  // Por semana do mês (1-7, 8-14, ...).
  const semanas = [0, 0, 0, 0, 0];
  doM.filter((a) => a.lancamento).forEach((a) => {
    const i = Math.min(4, Math.floor((new Date(a.inicio).getDate() - 1) / 7));
    semanas[i] += a.lancamento?.valor ?? 0;
  });
  const usadas = semanas.slice(0, Math.ceil(new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate() / 7));
  const maior = Math.max(1, ...usadas);

  let frase = '';
  if (recebidoAnt > 0 && recebido > 0) {
    const pct = Math.round(((recebido - recebidoAnt) / recebidoAnt) * 100);
    const nomeAnt = mesCapital(anterior.getMonth()).toLowerCase();
    const comparado = mesAtual ? `nos mesmos dias de ${nomeAnt} (1 a ${hojeD.getDate()})` : `em ${nomeAnt}`;
    frase = pct === 0
      ? `Igual ao que entrou ${comparado}.`
      : `${Math.abs(pct)}% ${pct > 0 ? 'a mais' : 'a menos'} que ${comparado}.`;
  }

  return (
    <>
      <main className="tela">
        <header className="entre">
          <h1 className="titulo">Resumo</h1>
          <NavMes mes={mes} rota="mes" />
        </header>

        <div className="grande">
          <span style={{ fontSize: 14, opacity: 0.8 }}>Você recebeu</span>
          <strong style={{ fontSize: 34, fontWeight: 700 }}>{brl(recebido)}</strong>
          <span style={{ fontSize: 14, opacity: 0.8 }}>Ainda falta receber {brl(falta)}</span>
          {frase && <span style={{ fontSize: 13, color: '#D2A5FF' }}>{frase}</span>}
        </div>

        <div className="tres">
          <div className="mini"><strong>{sessoes}</strong><span>sessões feitas</span></div>
          <div className="mini"><strong>{faltas}</strong><span>{faltas === 1 ? 'falta' : 'faltas'}</span></div>
          <div className="mini"><strong>{clientes}</strong><span>{clientes === 1 ? 'paciente' : 'pacientes'}</span></div>
        </div>

        {listaGrupos.map((g) => (
          <section key={g.nome} className="card-bloco coluna" style={{ gap: 10, padding: 16 }}>
            <div className="entre">
              <h2 className="rotulo" style={{ margin: 0 }}>{g.nome}</h2>
              <strong className="valor" style={{ fontSize: 18 }}>{brl(g.valor)}</strong>
            </div>
            <span className="txt-cinza" style={{ fontSize: 14, marginTop: -6 }}>{detalheGrupo(g)}</span>
            {[...g.clientes.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((c) => (
              <div key={c.nome} className="entre" style={{ fontSize: 15, borderTop: '1px solid #EFEFEF', paddingTop: 8 }}>
                <span className="coluna" style={{ gap: 0 }}>
                  <span>{c.nome}</span>
                  <small className="txt-cinza">{detalheGrupo(c)}</small>
                </span>
                <span className="valor" style={{ fontWeight: 600 }}>{brl(c.valor)}</span>
              </div>
            ))}
          </section>
        ))}

        <section className="card-bloco coluna" style={{ gap: 10, padding: 16, borderColor: 'var(--roxo)' }}>
          <h2 className="rotulo" style={{ margin: 0 }}>Total do mês</h2>
          {listaGrupos.length === 0 && <span className="txt-cinza" style={{ fontSize: 14 }}>Nenhum atendimento lançado</span>}
          {listaGrupos.map((g) => (
            <div key={g.nome} className="entre" style={{ fontSize: 15 }}>
              <span className="cresce" style={{ minWidth: 0 }}>{g.nome}</span>
              <span className="valor" style={{ fontWeight: 600 }}>{brl(g.valor)}</span>
            </div>
          ))}
          <div className="entre" style={{ borderTop: '1px solid #EFEFEF', paddingTop: 10, marginTop: 2 }}>
            <span style={{ fontWeight: 600 }}>Total</span>
            <strong className="valor" style={{ fontSize: 24, color: 'var(--roxo)' }}>{brl(totalMes)}</strong>
          </div>
        </section>

        <section className="card-bloco coluna" style={{ gap: 12, padding: 16 }}>
          <h2 className="rotulo">Por semana</h2>
          {usadas.map((v, i) => (
            <div key={i} className="coluna" style={{ gap: 4 }}>
              <div className="entre" style={{ fontSize: 13 }}>
                <span className="txt-cinza">Semana {i + 1}</span>
                <span className="valor" style={{ fontWeight: 600 }}>{brl(v)}</span>
              </div>
              <div className="barra"><div style={{ width: `${(v / maior) * 100}%` }} /></div>
            </div>
          ))}
        </section>

        <button type="button" className="btn claro press" onClick={() => ir('convenios')}>
          Convênios
        </button>

        <div style={{ flex: 1 }} />
        {!repo.demo && (
          <div className="dois">
            <button type="button" className="btn claro press" onClick={() => ir('senha')}>
              Trocar senha
            </button>
            <button type="button" className="btn claro press" onClick={sair}>
              Sair da conta
            </button>
          </div>
        )}
      </main>
      <Menu ativo="mes" />
    </>
  );
}
