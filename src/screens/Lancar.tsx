import { useEffect, useMemo, useState } from 'react';
import { Voltar } from '../comum';
import type { Atendimento, Paciente } from '../data/types';
import { voltar } from '../rotas';
import { lancar, useDados, type Forma, type Resultado } from '../store';
import { brl, deDiaISO, diaISO, hora, inicioDoDia, mesmoDia, pendente, somarDias, valorDeSempre } from '../util';
import { NovaCliente } from './NovaCliente';

const RESULTADOS: [Resultado, string][] = [
  ['ok', 'Aconteceu'],
  ['falta', 'Faltou'],
  ['reag', 'Reagendou'],
  ['desm', 'Desmarcou']
];

function resultadoDe(a: Atendimento): Resultado {
  switch (a.status) {
    case 'realizado': return 'ok';
    case 'falta': return 'falta';
    case 'remarcar': return 'reag';
    case 'cancelado': return 'desm';
    default: return new Date(a.inicio) > somarDias(inicioDoDia(new Date()), 1) ? 'agendar' : 'ok';
  }
}

export function Lancar({ q }: { q: URLSearchParams }) {
  const { atendimentos, pacientes, paciente, repo, recarregar, carregando } = useDados();
  const at = q.get('at') ? atendimentos.find((a) => a.id === q.get('at')) ?? null : null;
  const hoje = new Date();
  const diaInicial = q.get('dia') ?? (at ? diaISO(new Date(at.inicio)) : diaISO(hoje));

  const [pacienteId, setPacienteId] = useState<string | null>(at?.paciente_id ?? q.get('p'));
  const [dia, setDia] = useState(diaInicial);
  const [horaS, setHora] = useState(at ? hora(at.inicio) : '');
  const [valor, setValor] = useState<string>('');
  const futuro = deDiaISO(dia) > inicioDoDia(hoje);
  const [resultado, setResultado] = useState<Resultado>(() =>
    (q.get('r') as Resultado) ?? (at ? resultadoDe(at) : deDiaISO(diaInicial) > inicioDoDia(hoje) ? 'agendar' : 'ok')
  );
  const [cobrar, setCobrar] = useState(at?.status === 'falta' ? !!at.lancamento : true);
  const [pagou, setPagou] = useState(at ? !!at.lancamento?.pago_em : false);
  const [forma, setForma] = useState<Forma>(((at?.lancamento?.forma as Forma) ?? 'pix'));
  const [novoDia, setNovoDia] = useState(diaISO(somarDias(deDiaISO(diaInicial), 7)));
  const [novaHora, setNovaHora] = useState(at ? hora(at.inicio) : '');
  const [repetir, setRepetir] = useState(1);
  const [verTodas, setVerTodas] = useState(false);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  // Quando a sessão chega do banco depois da tela abrir.
  useEffect(() => {
    if (!at) return;
    setPacienteId(at.paciente_id);
    setHora(hora(at.inicio));
    setNovaHora(hora(at.inicio));
    if (!q.get('r')) setResultado(resultadoDe(at));
    setPagou(!!at.lancamento?.pago_em);
    if (at.status === 'falta') setCobrar(!!at.lancamento);
  }, [at?.id]); // eslint-disable-line

  // Valor: o da sessão, ou o de sempre da cliente.
  useEffect(() => {
    if (!pacienteId) return;
    const v = at?.lancamento?.valor ?? at?.valor ?? valorDeSempre(pacienteId, atendimentos);
    setValor(v ? String(v) : '');
  }, [pacienteId, at?.id]); // eslint-disable-line

  // Sessão marcada dessa cliente nesse dia (para não lançar duas vezes).
  const marcada: Atendimento | null = useMemo(() => {
    if (at) return at;
    if (!pacienteId) return null;
    return atendimentos.find((a) => a.paciente_id === pacienteId && pendente(a) && mesmoDia(new Date(a.inicio), deDiaISO(dia))) ?? null;
  }, [at, pacienteId, dia, atendimentos]);

  useEffect(() => {
    if (marcada && !at) setHora(hora(marcada.inicio));
  }, [marcada?.id]); // eslint-disable-line

  // Clientes sugeridas: as do dia escolhido primeiro.
  const doDia = atendimentos.filter((a) => mesmoDia(new Date(a.inicio), deDiaISO(dia)) && a.status !== 'cancelado');
  const sugeridas: Paciente[] = [];
  doDia.forEach((a) => {
    const p = paciente(a.paciente_id);
    if (p && !sugeridas.includes(p)) sugeridas.push(p);
  });
  const escolhida = pacienteId ? paciente(pacienteId) : undefined;
  if (escolhida && !sugeridas.includes(escolhida)) sugeridas.unshift(escolhida);
  const chips = verTodas || sugeridas.length === 0 ? pacientes.filter((p) => p.ativo || p.id === pacienteId) : sugeridas;

  const vSempre = pacienteId ? valorDeSempre(pacienteId, atendimentos) : null;
  let dica = 'Escolha a cliente.';
  if (escolhida) {
    const partes: string[] = [];
    if (marcada) partes.push(`Sessão ${mesmoDia(new Date(marcada.inicio), hoje) ? 'de hoje' : 'marcada'} às ${hora(marcada.inicio)}.`);
    if (marcada && !pendente(marcada) && !at) partes.push('Já foi lançada.');
    partes.push(vSempre ? `Valor de sempre: ${brl(vSempre)}.` : 'Primeira sessão: informe o valor.');
    dica = partes.join(' ');
  }

  const conflito =
    resultado === 'reag' && pacienteId
      ? atendimentos.find((a) => a.paciente_id === pacienteId && a.id !== marcada?.id && pendente(a) && mesmoDia(new Date(a.inicio), deDiaISO(novoDia))) ?? null
      : null;
  const mostraPagamento = resultado === 'ok' || (resultado === 'falta' && cobrar);
  const notas: Record<Resultado, string> = {
    agendar: repetir > 1 ? `Marca ${repetir} sessões, uma por semana.` : 'Fica marcada na agenda.',
    ok: 'Fica no histórico como sessão feita.',
    falta: cobrar ? 'Fica no histórico como falta cobrada.' : 'Fica no histórico como falta, sem cobrança.',
    reag: 'A sessão muda para a nova data. O histórico guarda a data antiga.',
    desm: 'Fica no histórico como desmarcada, sem cobrança.'
  };

  async function salvar() {
    setErro(null);
    if (!pacienteId) return setErro('Escolha a cliente.');
    if (!/^\d{2}:\d{2}$/.test(horaS)) return setErro('Informe o horário.');
    const num = valor.trim() ? Number(valor.replace(/\./g, '').replace(',', '.')) : null;
    if (num !== null && (!Number.isFinite(num) || num < 0)) return setErro('O valor não parece certo.');
    if (resultado === 'reag' && !/^\d{2}:\d{2}$/.test(novaHora)) return setErro('Informe o novo horário.');
    setSalvando(true);
    try {
      await lancar(repo, {
        atendimento: marcada,
        pacienteId,
        dia,
        hora: horaS,
        valor: num,
        resultado,
        cobrarFalta: cobrar,
        pagou,
        forma: pagou ? forma : null,
        novoDia,
        novaHora,
        repetirSemanas: repetir
      });
      await recarregar();
      voltar('hoje');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
      setSalvando(false);
    }
  }

  if (q.get('at') && !at && carregando) return <main className="tela"><div className="vazio">Carregando…</div></main>;

  return (
    <main className="tela" style={{ gap: 16 }}>
      <header className="linha" style={{ gap: 8 }}>
        <Voltar />
        <h1 className="titulo-m">
          {resultado === 'agendar' ? 'Agendar' : 'Lançar'} <em>sessão</em>
        </h1>
      </header>

      <section className="coluna">
        <h2 className="rotulo">Quem?</h2>
        <div className="chips">
          {chips.map((p) => (
            <button key={p.id} type="button" className={'chip press' + (p.id === pacienteId ? ' on' : '')} aria-pressed={p.id === pacienteId} disabled={!!at} onClick={() => setPacienteId(p.id)}>
              {p.nome}
            </button>
          ))}
          {!at && !verTodas && sugeridas.length > 0 && pacientes.length > sugeridas.length && (
            <button type="button" className="chip press" onClick={() => setVerTodas(true)}>
              + Outra
            </button>
          )}
          {!at && (
            <button type="button" className="chip press txt-roxo" onClick={() => setCriando(true)}>
              + Nova cliente
            </button>
          )}
        </div>
        <p className="detalhe">{dica}</p>
      </section>

      <section className="tres" style={{ gap: 10 }}>
        <label className="campo">
          Dia
          <input type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} />
        </label>
        <label className="campo">
          Horário
          <input type="time" value={horaS} onChange={(e) => setHora(e.target.value)} />
        </label>
        <label className="campo">
          Valor (R$)
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="180" />
        </label>
      </section>

      <section className="coluna">
        <h2 className="rotulo">O que aconteceu?</h2>
        <div className="dois" style={{ gap: 8 }}>
          {RESULTADOS.map(([id, rot]) => (
            <button key={id} type="button" className={'opcao press' + (resultado === id ? ' on' : '')} aria-pressed={resultado === id} onClick={() => setResultado(id)}>
              {rot}
            </button>
          ))}
        </div>
        <button type="button" className={'opcao press' + (resultado === 'agendar' ? ' on' : '')} aria-pressed={resultado === 'agendar'} onClick={() => setResultado('agendar')}>
          {futuro ? 'Só agendar' : 'Ainda vai acontecer (só agendar)'}
        </button>
      </section>

      {resultado === 'falta' && (
        <section className="coluna">
          <h2 className="rotulo">Cobrar a falta?</h2>
          <div className="dois" style={{ gap: 8 }}>
            <button type="button" className={'chip press' + (cobrar ? ' on' : '')} onClick={() => setCobrar(true)}>Sim, cobrar</button>
            <button type="button" className={'chip press' + (!cobrar ? ' on' : '')} onClick={() => setCobrar(false)}>Não cobrar</button>
          </div>
        </section>
      )}

      {mostraPagamento && (
        <section className="coluna">
          <h2 className="rotulo">Pagamento</h2>
          <div className="dois" style={{ gap: 8 }}>
            <button type="button" className={'opcao press' + (pagou ? ' on' : '')} onClick={() => setPagou(true)}>Já pagou</button>
            <button type="button" className={'opcao press' + (!pagou ? ' on' : '')} onClick={() => setPagou(false)}>Paga depois</button>
          </div>
          {pagou && (
            <div className="chips">
              {([['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['cartao', 'Cartão']] as [Forma, string][]).map(([id, rot]) => (
                <button key={id} type="button" className={'chip press' + (forma === id ? ' on' : '')} onClick={() => setForma(id)}>
                  {rot}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {resultado === 'reag' && (
        <section className="dois" style={{ gap: 10 }}>
          <label className="campo">
            Nova data
            <input type="date" value={novoDia} onChange={(e) => e.target.value && setNovoDia(e.target.value)} />
          </label>
          <label className="campo">
            Novo horário
            <input type="time" value={novaHora} onChange={(e) => setNovaHora(e.target.value)} />
          </label>
        </section>
      )}

      {resultado === 'reag' && conflito && (
        <p className="erro-msg">Essa cliente já tem sessão em {novoDia.split('-').reverse().slice(0, 2).join('/')} às {hora(conflito.inicio)}. Confira a nova data.</p>
      )}

      {resultado === 'agendar' && !marcada && (
        <label className="campo">
          Repetir toda semana
          <select value={repetir} onChange={(e) => setRepetir(Number(e.target.value))}>
            <option value={1}>Não, só esta</option>
            <option value={4}>Por 4 semanas</option>
            <option value={8}>Por 8 semanas</option>
            <option value={12}>Por 12 semanas</option>
          </select>
        </label>
      )}

      <p className="nota">{notas[resultado]}</p>
      {erro && <p className="erro-msg" role="alert">{erro}</p>}

      <button type="button" className="btn escuro press" disabled={salvando} onClick={salvar}>
        {salvando ? 'Salvando…' : 'Salvar'}
      </button>

      {criando && <NovaCliente fechar={() => setCriando(false)} criada={(p) => setPacienteId(p.id)} />}
    </main>
  );
}
