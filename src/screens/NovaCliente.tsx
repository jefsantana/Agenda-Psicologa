import { useState } from 'react';
import type { Paciente } from '../data/types';
import { useDados } from '../store';

/** Folha para criar ou editar uma cliente. */
export function NovaCliente({ editar, fechar, criada }: { editar?: Paciente; fechar: () => void; criada?: (p: Paciente) => void }) {
  const { repo, recarregar } = useDados();
  const [nome, setNome] = useState(editar?.nome ?? '');
  const [tel, setTel] = useState(editar?.telefone ?? '');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (!nome.trim()) {
      setErro('Escreva o nome da cliente.');
      return;
    }
    setSalvando(true);
    try {
      const p = await repo.salvarPaciente({ id: editar?.id, nome: nome.trim(), telefone: tel.trim() || null });
      await recarregar();
      criada?.(p);
      fechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
      setSalvando(false);
    }
  }

  return (
    <div className="folha-fundo" onClick={fechar}>
      <div className="folha" role="dialog" aria-modal="true" aria-label={editar ? 'Editar cliente' : 'Nova cliente'} onClick={(e) => e.stopPropagation()}>
        <h2 className="titulo-m">{editar ? 'Editar cliente' : 'Nova cliente'}</h2>
        <label className="campo">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus autoComplete="off" placeholder="Ex.: Ana Lima" />
        </label>
        <label className="campo">
          WhatsApp (com DDD)
          <input value={tel} onChange={(e) => setTel(e.target.value)} inputMode="tel" autoComplete="off" placeholder="Ex.: 34 99999-0000" />
        </label>
        {erro && <p className="erro-msg">{erro}</p>}
        <button type="button" className="btn prim press" disabled={salvando} onClick={salvar}>
          {salvando ? 'Salvando…' : 'Salvar'}
        </button>
        <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={fechar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
