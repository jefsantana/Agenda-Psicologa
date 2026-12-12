import { useState } from 'react';
import type { Paciente } from '../data/types';
import { ir } from '../rotas';
import { useDados } from '../store';
import { brl, TAMANHO_PACOTE } from '../util';

/** Folha para criar ou editar uma cliente. Na edição, também dá para excluir. */
export function NovaCliente({
  editar,
  fechar,
  criada,
  excluida
}: {
  editar?: Paciente;
  fechar: () => void;
  criada?: (p: Paciente) => void;
  excluida?: () => void;
}) {
  const { repo, recarregar, convenios, convenio, atendimentos } = useDados();
  const [nome, setNome] = useState(editar?.nome ?? '');
  const [convId, setConvId] = useState<string | null>(editar?.convenio_id ?? null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  // Convênios da lista, mais o atual da cliente se ele tiver sido removido.
  const atual = convenio(editar?.convenio_id);
  const opcoes = convenios.filter((c) => c.ativo || c.id === atual?.id);
  const sessoes = editar ? atendimentos.filter((a) => a.paciente_id === editar.id).length : 0;

  async function salvar() {
    if (!nome.trim()) {
      setErro('Escreva o nome da cliente.');
      return;
    }
    setSalvando(true);
    try {
      const p = await repo.salvarPaciente({ id: editar?.id, nome: nome.trim(), convenio_id: convId });
      await recarregar();
      criada?.(p);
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
        <div className="folha" role="alertdialog" aria-modal="true" aria-label="Excluir cliente" onClick={(e) => e.stopPropagation()}>
          <h2 className="titulo-m">Excluir {editar.nome}?</h2>
          <p className="sub">
            {sessoes > 0
              ? `As ${sessoes} ${sessoes === 1 ? 'sessão' : 'sessões'} e as cobranças dela também saem do app. Não dá para desfazer.`
              : 'Ela sai da lista de clientes. Não dá para desfazer.'}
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
      <div className="folha" role="dialog" aria-modal="true" aria-label={editar ? 'Editar cliente' : 'Nova cliente'} onClick={(e) => e.stopPropagation()}>
        <h2 className="titulo-m">{editar ? 'Editar cliente' : 'Nova cliente'}</h2>
        <label className="campo">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus={!editar} autoComplete="off" placeholder="Ex.: Ana Lima" />
        </label>

        <div className="coluna" style={{ gap: 8 }}>
          <span className="rotulo">Atendimento</span>
          <div className="chips">
            <button type="button" className={'chip press' + (convId === null ? ' on' : '')} aria-pressed={convId === null} onClick={() => setConvId(null)}>
              Particular
            </button>
            {opcoes.map((c) => (
              <button key={c.id} type="button" className={'chip press' + (convId === c.id ? ' on' : '')} aria-pressed={convId === c.id} onClick={() => setConvId(c.id)}>
                {c.nome}
              </button>
            ))}
          </div>
          <p className="detalhe">
            {convId === null
              ? `Recebe a cada ${TAMANHO_PACOTE} sessões. O app avisa quando o pacote fechar.`
              : `Convênio: cada sessão fica a receber${escolhido?.valor_sessao ? ` (${brl(escolhido.valor_sessao)})` : ''}.`}
          </p>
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

        {erro && <p className="erro-msg">{erro}</p>}
        <button type="button" className="btn prim press" disabled={salvando} onClick={salvar}>
          {salvando ? 'Salvando…' : 'Salvar'}
        </button>
        {editar && (
          <button type="button" className="btn link txt-erro" style={{ justifyContent: 'center' }} onClick={() => setConfirmar(true)}>
            Excluir cliente
          </button>
        )}
        <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={fechar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
