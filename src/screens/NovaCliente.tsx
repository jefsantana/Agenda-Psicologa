import { useState } from 'react';
import type { Paciente } from '../data/types';
import { ir } from '../rotas';
import { lancar, useDados } from '../store';
import { brl, lerValor, valorCampo, deDiaISO, diaISO, juntarDataHora, seEncostam, somarDias, SEMANAS_SEGUIDAS } from '../util';

/** Folha para criar ou editar uma cliente. Na edição, também dá para excluir. */
export function NovaCliente({
  editar,
  fechar,
  criada,
  excluida,
  comAgenda
}: {
  editar?: Paciente;
  fechar: () => void;
  criada?: (p: Paciente, marcadas: { dia: string; hora: string }[]) => void;
  excluida?: () => void;
  /** Mostra os dias das sessões no mesmo cadastro (botão Nova em Clientes). */
  comAgenda?: boolean;
}) {
  const { repo, recarregar, convenios, convenio, atendimentos, quemEstaNoHorario } = useDados();
  const [nome, setNome] = useState(editar?.nome ?? '');
  const [convId, setConvId] = useState<string | null>(editar?.convenio_id ?? null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [dias, setDias] = useState<{ dia: string; hora: string }[]>([]);
  const [valorTxt, setValorTxt] = useState(valorCampo(editar?.valor_sessao));
  const valorNum = lerValor(valorTxt);
  const valorOk = valorNum === null || (Number.isFinite(valorNum) && valorNum >= 0);
  const agenda = comAgenda && !editar;

  // Cada dia novo fica uma semana depois do último, no mesmo horário.
  function maisDias(n: number) {
    setDias((lista) => {
      const nova = [...lista];
      for (let i = 0; i < n; i++) {
        const ultimo = nova[nova.length - 1];
        nova.push(ultimo ? { dia: diaISO(somarDias(deDiaISO(ultimo.dia), 7)), hora: ultimo.hora } : { dia: diaISO(new Date()), hora: '' });
      }
      return nova;
    });
  }
  // O horário do primeiro dia vale para os outros que ainda estavam iguais a ele.
  const mudarDia = (i: number, campo: 'dia' | 'hora', v: string) =>
    setDias((l) => l.map((o, j) => (j === i || (campo === 'hora' && i === 0 && o.hora === l[0].hora) ? { ...o, [campo]: v } : o)));

  // Convênios da lista, mais o atual da cliente se ele tiver sido removido.
  const atual = convenio(editar?.convenio_id);
  const opcoes = convenios.filter((c) => c.ativo || c.id === atual?.id);
  const sessoes = editar ? atendimentos.filter((a) => a.paciente_id === editar.id).length : 0;

  // Trava de horário: ninguém marcado no mesmo horário, nem a mesma hora duas vezes na lista.
  const ocupadoPor = dias.map((d, i) => {
    const quem = quemEstaNoHorario(d.dia, d.hora);
    if (quem) return `${quem.nome} já está das ${quem.hora} às ${quem.ate}. Escolha outro horário.`;
    if (dias.some((x, j) => j < i && seEncostam(x, d))) return 'Esse horário encosta em outro da lista. Cada sessão tem 45 minutos.';
    return null;
  });
  const temChoque = agenda && ocupadoPor.some(Boolean);


  async function salvar() {
    if (!nome.trim()) {
      setErro('Escreva o nome do paciente.');
      return;
    }
    if (agenda && dias.some((d) => !/^\d{2}:\d{2}$/.test(d.hora))) {
      setErro('Escolha o horário de cada dia.');
      return;
    }
    if (convId === null && !valorOk) {
      setErro('O valor por sessão não está certo. Use só números, ex.: 100');
      return;
    }
    if (temChoque) {
      setErro('Tem horário ocupado. Troque antes de salvar.');
      return;
    }
    setSalvando(true);
    if (agenda && dias.length) {
      try {
        await repo.checarHorarios?.(dias.map((d) => ({ inicio: juntarDataHora(d.dia, d.hora) })));
      } catch (e) {
        setSalvando(false);
        setErro(e instanceof Error ? e.message : 'Não consegui conferir os horários.');
        return;
      }
    }
    try {
      const p = await repo.salvarPaciente({ id: editar?.id, nome: nome.trim(), convenio_id: convId, valor_sessao: convId === null && valorOk ? valorNum : null });
      if (agenda && dias.length) {
        await lancar(repo, {
          atendimento: null,
          pacienteId: p.id,
          convenioId: convId,
          dia: dias[0].dia,
          hora: dias[0].hora,
          valor: null,
          resultado: 'agendar',
          cobrarFalta: false,
          outrosDias: dias.slice(1)
        });
      }
      await recarregar();
      criada?.(p, agenda ? dias : []);
      fechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
      setSalvando(false);
    }
  }

  async function excluir() {
    if (!editar) return;
    setSalvando(true);
    setErro(null);
    try {
      await repo.excluirPaciente(editar.id);
      await recarregar();
      fechar();
      excluida?.();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui excluir.');
      setSalvando(false);
    }
  }

  if (confirmar && editar) {
    return (
      <div className="folha-fundo" onClick={() => setConfirmar(false)}>
        <div className="folha" role="alertdialog" aria-modal="true" aria-label="Excluir paciente" onClick={(e) => e.stopPropagation()}>
          <h2 className="titulo-m">Excluir {editar.nome}?</h2>
          <p className="sub">
            {sessoes > 0
              ? `As ${sessoes} ${sessoes === 1 ? 'sessão' : 'sessões'} e as cobranças dele também saem do app. Não dá para desfazer.`
              : 'Ele sai da lista de pacientes. Não dá para desfazer.'}
          </p>
          {erro && <p className="erro-msg">{erro}</p>}
          <button type="button" className="btn perigo press" disabled={salvando} onClick={excluir}>
            {salvando ? 'Excluindo…' : 'Excluir de vez'}
          </button>
          <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={() => setConfirmar(false)}>
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  const escolhido = convId ? convenio(convId) : undefined;

  return (
    <div className="folha-fundo" onClick={fechar}>
      <div className="folha" role="dialog" aria-modal="true" aria-label={editar ? 'Editar paciente' : 'Novo paciente'} onClick={(e) => e.stopPropagation()}>
        <h2 className="titulo-m">{editar ? 'Editar paciente' : 'Novo paciente'}</h2>
        <label className="campo">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus={!editar} autoComplete="off" placeholder="Ex.: Ana Lima" />
        </label>

        <div className="coluna" style={{ gap: 8 }}>
          <span className="rotulo">Atendimento</span>
          <div className="dois grade-conv" style={{ alignItems: 'end' }}>
            <button type="button" className={'chip press' + (convId === null ? ' on' : '')} aria-pressed={convId === null} onClick={() => setConvId(null)}>
              Particular
            </button>
            {convId === null && (
              <label className="campo" style={{ fontSize: 13, gap: 4 }}>
                Valor por sessão (R$)
                <input
                  inputMode="decimal"
                  value={valorTxt}
                  onChange={(e) => setValorTxt(e.target.value)}
                  autoComplete="off"
                  style={{ height: 40 }}
                />
              </label>
            )}
          </div>
          {convId === null && (
            <>
              <p className="detalhe">
                {valorOk && valorNum
                  ? `O próprio paciente paga. Cada sessão é cobrada por si: ${brl(valorNum)} por sessão, e dá para mudar o valor ao lançar.`
                  : 'O próprio paciente paga. Cada sessão é cobrada por si, com o valor que você informar ao lançar.'}
              </p>
            </>
          )}

          <span className="rotulo" style={{ marginTop: 6 }}>Convênios</span>
          {opcoes.length > 0 && (
            <div className="dois grade-conv">
              {opcoes.map((c) => (
                <button key={c.id} type="button" className={'chip press' + (convId === c.id ? ' on' : '')} aria-pressed={convId === c.id} title={c.nome} onClick={() => setConvId(c.id)}>
                  {c.nome}
                </button>
              ))}
            </div>
          )}
          {convId !== null && (
            <p className="detalhe">
              {`Plano de saúde paga. Cada sessão vale ${escolhido?.valor_sessao ? brl(escolhido.valor_sessao) : 'o valor do convênio'}, que você muda em Convênios.`}
            </p>
          )}
          <button
            type="button"
            className="btn link"
            style={{ width: 'auto', alignSelf: 'flex-start', padding: 0 }}
            onClick={() => {
              fechar();
              ir('convenios');
            }}
          >
            + Cadastrar convênio
          </button>
        </div>

        {agenda && (
          <div className="coluna" style={{ gap: 8 }}>
            <span className="rotulo">Sessões</span>
            {dias.map((d, i) => (
              <div key={i} className="outro-dia">
                <label className="campo">
                  Dia
                  <input type="date" value={d.dia} onChange={(e) => e.target.value && mudarDia(i, 'dia', e.target.value)} />
                </label>
                <label className="campo">
                  Horário
                  <input type="time" value={d.hora} onChange={(e) => mudarDia(i, 'hora', e.target.value)} />
                </label>
                <button type="button" className="redondo press" aria-label="Tirar este dia" onClick={() => setDias((l) => l.filter((_, j) => j !== i))}>×</button>
                {ocupadoPor[i] && <p className="detalhe txt-erro" style={{ gridColumn: '1 / -1', margin: 0 }}>{ocupadoPor[i]}</p>}
              </div>
            ))}
            <div className="dois" style={{ gap: 8 }}>
              <button type="button" className="chip press" onClick={() => maisDias(1)}>+ Adicionar dia</button>
              {dias.length < SEMANAS_SEGUIDAS && (
                <button type="button" className="chip press" onClick={() => maisDias(SEMANAS_SEGUIDAS - dias.length)}>+ {SEMANAS_SEGUIDAS} semanas seguidas</button>
              )}
            </div>
          </div>
        )}

        {erro && <p className="erro-msg">{erro}</p>}
        <button type="button" className="btn prim press" disabled={salvando || temChoque} onClick={salvar}>
          {temChoque ? 'Troque o horário ocupado' : salvando ? 'Salvando…' : agenda && dias.length ? `Salvar e marcar ${dias.length} ${dias.length === 1 ? 'sessão' : 'sessões'}` : 'Salvar'}
        </button>
        {editar && (
          <button type="button" className="btn link txt-erro" style={{ justifyContent: 'center' }} onClick={() => setConfirmar(true)}>
            Excluir paciente
          </button>
        )}
        <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={fechar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
