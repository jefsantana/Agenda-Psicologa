import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Atendimento, Paciente, Repo, Status } from './data/types';
import { DURACAO_MIN, diaISO, inicioDoDia, juntarDataHora, somarDias } from './util';

interface Dados {
  repo: Repo;
  carregando: boolean;
  erro: string | null;
  pacientes: Paciente[];
  atendimentos: Atendimento[];
  paciente: (id: string) => Paciente | undefined;
  recarregar: () => Promise<void>;
  /** Garante que o período está carregado (para meses antigos). */
  cobrir: (de: Date) => void;
}

const Ctx = createContext<Dados | null>(null);

export function DadosProvider({ repo, children }: { repo: Repo; children: ReactNode }) {
  const [de, setDe] = useState(() => somarDias(inicioDoDia(new Date()), -400));
  const ate = useMemo(() => somarDias(inicioDoDia(new Date()), 400), []);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    try {
      setErro(null);
      const [p, a] = await Promise.all([repo.listarPacientes(), repo.listarAtendimentos(de.toISOString(), ate.toISOString())]);
      setPacientes(p);
      setAtendimentos(a);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui carregar os dados.');
    } finally {
      setCarregando(false);
    }
  }, [repo, de, ate]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const cobrir = useCallback((d: Date) => {
    setDe((atual) => (d < atual ? somarDias(d, -31) : atual));
  }, []);

  const mapa = useMemo(() => new Map(pacientes.map((p) => [p.id, p])), [pacientes]);
  const valor: Dados = {
    repo,
    carregando,
    erro,
    pacientes,
    atendimentos,
    paciente: (id) => mapa.get(id),
    recarregar,
    cobrir
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useDados(): Dados {
  const d = useContext(Ctx);
  if (!d) throw new Error('DadosProvider ausente');
  return d;
}

// ---------- Lançamentos ----------

export type Resultado = 'agendar' | 'ok' | 'falta' | 'reag' | 'desm';
export type Forma = 'pix' | 'dinheiro' | 'cartao';

export interface Lancar {
  atendimento: Atendimento | null;
  pacienteId: string;
  dia: string; // YYYY-MM-DD
  hora: string; // HH:MM
  valor: number | null;
  resultado: Resultado;
  cobrarFalta: boolean;
  pagou: boolean;
  forma: Forma | null;
  novoDia?: string;
  novaHora?: string;
  repetirSemanas?: number;
}

export async function lancar(repo: Repo, l: Lancar): Promise<void> {
  const ini = juntarDataHora(l.dia, l.hora);
  const fim = new Date(ini.getTime() + DURACAO_MIN * 60000);
  const tipo = l.atendimento?.tipo ?? 'presencial';
  const base = { paciente_id: l.pacienteId, inicio: ini.toISOString(), fim: fim.toISOString(), tipo };

  const salvar = (id: string | null, status: Status, valor: number | null, inicio = base.inicio, fimISO = base.fim) =>
    repo.salvarAtendimento({ ...base, id, status, valor, inicio, fim: fimISO });

  const id0 = l.atendimento?.id ?? null;

  switch (l.resultado) {
    case 'agendar': {
      await salvar(id0, 'agendado', null);
      const n = l.repetirSemanas ?? 0;
      for (let i = 1; i < n; i++) {
        const di = somarDias(ini, 7 * i);
        await salvar(null, 'agendado', null, di.toISOString(), new Date(di.getTime() + DURACAO_MIN * 60000).toISOString());
      }
      return;
    }
    case 'ok': {
      if (l.valor === null) throw new Error('Informe o valor da sessão.');
      const id = await salvar(id0, 'realizado', l.valor);
      await repo.marcarPagamento(id, l.pagou ? new Date().toISOString() : null, l.pagou ? l.forma : null);
      return;
    }
    case 'falta': {
      if (l.cobrarFalta && l.valor === null) throw new Error('Informe o valor para cobrar a falta.');
      const id = await salvar(id0, 'falta', l.cobrarFalta ? l.valor : null);
      if (l.cobrarFalta) await repo.marcarPagamento(id, l.pagou ? new Date().toISOString() : null, l.pagou ? l.forma : null);
      return;
    }
    case 'reag': {
      if (!l.novoDia || !l.novaHora) throw new Error('Escolha a nova data e o novo horário.');
      await salvar(id0, 'remarcar', null);
      const ni = juntarDataHora(l.novoDia, l.novaHora);
      await salvar(null, 'agendado', null, ni.toISOString(), new Date(ni.getTime() + DURACAO_MIN * 60000).toISOString());
      return;
    }
    case 'desm':
      await salvar(id0, 'cancelado', null);
      return;
  }
}

/** Botões rápidos da tela Hoje. */
export async function lancarRapido(repo: Repo, a: Atendimento, valor: number, pagou: boolean) {
  const id = await repo.salvarAtendimento({ id: a.id, paciente_id: a.paciente_id, inicio: a.inicio, fim: a.fim, tipo: a.tipo, status: 'realizado', valor });
  await repo.marcarPagamento(id, pagou ? new Date().toISOString() : null, null);
}

/** Volta a sessão para "Agendada" (Desfazer). */
export async function desfazer(repo: Repo, a: Atendimento) {
  await repo.salvarAtendimento({ id: a.id, paciente_id: a.paciente_id, inicio: a.inicio, fim: a.fim, tipo: a.tipo, status: 'agendado', valor: null });
}

export const hojeISO = () => diaISO(new Date());
