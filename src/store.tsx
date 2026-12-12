import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Atendimento, Convenio, Paciente, Repo, Status } from './data/types';
import { DURACAO_MIN, diaISO, inicioDoDia, juntarDataHora, montarCobrancas, paraReceber, somarDias, type Cobranca, type NoPacote } from './util';

interface Dados {
  repo: Repo;
  carregando: boolean;
  erro: string | null;
  pacientes: Paciente[];
  atendimentos: Atendimento[];
  convenios: Convenio[];
  paciente: (id: string) => Paciente | undefined;
  convenio: (id: string | null | undefined) => Convenio | undefined;
  /** Pacotes (particular) e sessões de convênio. */
  cobrancas: Cobranca[];
  pacoteDe: (atendimentoId: string) => NoPacote | undefined;
  /** Quanto a cliente deve (só o que já dá para receber). */
  deveDe: (pacienteId: string) => number;
  totalAReceber: number;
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
  const [convenios, setConvenios] = useState<Convenio[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    try {
      setErro(null);
      const [p, a, c] = await Promise.all([
        repo.listarPacientes(),
        repo.listarAtendimentos(de.toISOString(), ate.toISOString()),
        repo.listarConvenios()
      ]);
      setPacientes(p);
      setAtendimentos(a);
      setConvenios(c);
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
  const mapaConv = useMemo(() => new Map(convenios.map((c) => [c.id, c])), [convenios]);
  const cob = useMemo(() => montarCobrancas(atendimentos), [atendimentos]);
  const devendo = useMemo(() => {
    const m = new Map<string, number>();
    cob.lista.filter(paraReceber).forEach((c) => m.set(c.paciente_id, (m.get(c.paciente_id) ?? 0) + c.valor));
    return m;
  }, [cob]);
  const valor: Dados = {
    repo,
    carregando,
    erro,
    pacientes,
    atendimentos,
    convenios,
    paciente: (id) => mapa.get(id),
    convenio: (id) => (id ? mapaConv.get(id) : undefined),
    cobrancas: cob.lista,
    pacoteDe: (id) => cob.porSessao.get(id),
    deveDe: (id) => devendo.get(id) ?? 0,
    totalAReceber: [...devendo.values()].reduce((s, v) => s + v, 0),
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
  convenioId: string | null;
  dia: string; // YYYY-MM-DD
  hora: string; // HH:MM
  valor: number | null;
  resultado: Resultado;
  cobrarFalta: boolean;
  novoDia?: string;
  novaHora?: string;
  /** Outros dias para agendar da mesma cliente (YYYY-MM-DD e HH:MM). */
  outrosDias?: { dia: string; hora: string }[];
}

export async function lancar(repo: Repo, l: Lancar): Promise<void> {
  const ini = juntarDataHora(l.dia, l.hora);
  const fim = new Date(ini.getTime() + DURACAO_MIN * 60000);
  const tipo = l.atendimento?.tipo ?? 'presencial';
  const base = { paciente_id: l.pacienteId, inicio: ini.toISOString(), fim: fim.toISOString(), tipo, convenio_id: l.convenioId };

  const salvar = (id: string | null, status: Status, valor: number | null, inicio = base.inicio, fimISO = base.fim) =>
    repo.salvarAtendimento({ ...base, id, status, valor, inicio, fim: fimISO });

  const id0 = l.atendimento?.id ?? null;

  await lancarPrincipal();
  // Outros dias pedidos na mesma tela: cada um vira uma sessão marcada.
  for (const o of l.outrosDias ?? []) {
    const di = juntarDataHora(o.dia, o.hora);
    await salvar(null, 'agendado', null, di.toISOString(), new Date(di.getTime() + DURACAO_MIN * 60000).toISOString());
  }

  async function lancarPrincipal() {
    switch (l.resultado) {
      case 'agendar':
        await salvar(id0, 'agendado', null);
        return;
      case 'ok':
        if (l.valor === null) throw new Error('Informe o valor da sessão.');
        // O pagamento é marcado em Recebimentos, quando o pacote fecha (ou o convênio paga).
        await salvar(id0, 'realizado', l.valor);
        return;
      case 'falta':
        if (l.cobrarFalta && l.valor === null) throw new Error('Informe o valor para cobrar a falta.');
        await salvar(id0, 'falta', l.cobrarFalta ? l.valor : null);
        return;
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
}

/** Botões rápidos da tela Hoje. */
export async function lancarRapido(repo: Repo, a: Atendimento, valor: number, convenioId: string | null) {
  await repo.salvarAtendimento({ id: a.id, paciente_id: a.paciente_id, inicio: a.inicio, fim: a.fim, tipo: a.tipo, status: 'realizado', valor, convenio_id: convenioId });
}

/** Marca (ou desmarca) como recebido todas as sessões de um pacote ou a sessão do convênio. */
export async function receber(repo: Repo, c: Cobranca, pagoEm: string | null, forma: string | null) {
  for (const a of c.sessoes) await repo.marcarPagamento(a.id, pagoEm, pagoEm ? forma : null);
}

/** Volta a sessão para "Agendada" (Desfazer). */
export async function desfazer(repo: Repo, a: Atendimento) {
  await repo.salvarAtendimento({ id: a.id, paciente_id: a.paciente_id, inicio: a.inicio, fim: a.fim, tipo: a.tipo, status: 'agendado', valor: null, convenio_id: a.convenio_id });
}

export const hojeISO = () => diaISO(new Date());
