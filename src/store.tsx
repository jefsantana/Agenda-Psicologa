import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Atendimento, Convenio, Paciente, Repo, Status } from './data/types';

/** De quanto em quanto tempo o app busca lançamentos feitos em outro aparelho. */
const BUSCAR_A_CADA_MS = 30000;
import { DURACAO_MIN, choqueDeHorario, diaISO, diaMes, hora, inicioDoDia, juntarDataHora, montarCobrancas, naoPago, pendente, repetidoNaLista, somarDias, type Cobranca, type Horario, type NoPacote } from './util';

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
  /** Nome de quem já está marcada nesse horário, ou null se está livre. */
  quemEstaNoHorario: (dia: string, hora: string, ignorar?: string | null) => { nome: string; hora: string; ate: string; pacienteId: string } | null;
  /** Quantas sessões a cliente ainda tem marcadas daqui para frente. */
  marcadasDe: (pacienteId: string, ignorar?: string | null) => number;
  /** Garante que o período está carregado (para meses antigos). */
  cobrir: (de: Date) => void;
}

const Ctx = createContext<Dados | null>(null);

export function DadosProvider({ repo: repoBase, children }: { repo: Repo; children: ReactNode }) {
  const [de, setDe] = useState(() => somarDias(inicioDoDia(new Date()), -400));
  const ate = useMemo(() => somarDias(inicioDoDia(new Date()), 400), []);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [convenios, setConvenios] = useState<Convenio[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  // Cada busca e cada lançamento ganham um número. Uma busca antiga nunca
  // sobrescreve um lançamento mais novo que já está na tela.
  const buscaAtual = useRef(0);
  const escritas = useRef(0);

  const buscar = useCallback(async (): Promise<void> => {
    const minha = ++buscaAtual.current;
    const escritasAntes = escritas.current;
    try {
      const [p, a, c] = await Promise.all([
        repoBase.listarPacientes(),
        repoBase.listarAtendimentos(de.toISOString(), ate.toISOString()),
        repoBase.listarConvenios()
      ]);
      if (minha !== buscaAtual.current) return;
      if (escritas.current !== escritasAntes) return void buscar();
      setErro(null);
      setPacientes(p);
      setAtendimentos(a);
      setConvenios(c);
    } catch (e) {
      if (minha === buscaAtual.current) setErro(e instanceof Error ? e.message : 'Não consegui carregar os dados.');
    } finally {
      if (minha === buscaAtual.current) setCarregando(false);
    }
  }, [repoBase, de, ate]);

  useEffect(() => {
    void buscar();
  }, [buscar]);

  // Lançamentos feitos em outro aparelho: busca ao voltar para o app e a cada 30 s com ele aberto.
  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void buscar();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('focus', aoVoltar);
    const t = window.setInterval(aoVoltar, BUSCAR_A_CADA_MS);
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar);
      window.removeEventListener('focus', aoVoltar);
      window.clearInterval(t);
    };
  }, [buscar]);

  /** As telas chamam depois de salvar. Os dados já mudaram na tela; isto só confere com o banco, sem esperar. */
  const recarregar = useCallback(async () => {
    void buscar();
  }, [buscar]);

  // O mesmo banco, mas cada gravação já muda os dados na tela na mesma hora.
  const repo = useMemo<Repo>(() => {
    const marcou = () => {
      escritas.current++;
    };
    return {
      ...repoBase,
      async checarHorarios(horarios) {
        if (!horarios.length) return;
        const datas = horarios.map((h) => h.inicio);
        const rep = repetidoNaLista(datas);
        if (rep >= 0) throw new Error(`${cap(quando(datas[rep]))} fica a menos de 45 minutos de outro horário da lista. Troque um deles.`);
        // Busca de novo no banco, para pegar o que foi marcado em outro aparelho.
        const min = Math.min(...datas.map((d) => d.getTime())) - DURACAO_MIN * 60000;
        const max = Math.max(...datas.map((d) => d.getTime())) + DURACAO_MIN * 60000;
        const perto = await repoBase.listarAtendimentos(new Date(min).toISOString(), new Date(max).toISOString());
        const nomes = new Map((await repoBase.listarPacientes()).map((p) => [p.id, p.nome]));
        for (const h of horarios) {
          const c = choqueDeHorario(perto, h);
          if (c) {
            const quem = nomes.get(c.paciente_id) ?? 'outra pessoa';
            throw new Error(`${cap(quando(h.inicio))} pega a sessão de ${quem} (das ${hora(c.inicio)} às ${hora(new Date(new Date(c.inicio).getTime() + DURACAO_MIN * 60000).toISOString())}). Escolha outro horário.`);
          }
        }
      },
      async salvarPaciente(p) {
        const novo = await repoBase.salvarPaciente(p);
        marcou();
        setPacientes((l) => {
          const i = l.findIndex((x) => x.id === novo.id);
          const lista = i >= 0 ? l.map((x) => (x.id === novo.id ? { ...x, ...novo } : x)) : [...l, novo];
          return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
        });
        void buscar();
        return novo;
      },
      async excluirPaciente(id) {
        await repoBase.excluirPaciente(id);
        marcou();
        setPacientes((l) => l.filter((x) => x.id !== id));
        setAtendimentos((l) => l.filter((x) => x.paciente_id !== id));
        void buscar();
      },
      async arquivarPaciente(id, arquivar) {
        await repoBase.arquivarPaciente(id, arquivar);
        marcou();
        setPacientes((l) => l.map((x) => (x.id === id ? { ...x, ativo: !arquivar } : x)));
        void buscar();
      },
      async excluirAtendimento(id) {
        await repoBase.excluirAtendimento(id);
        marcou();
        setAtendimentos((l) => l.filter((x) => x.id !== id));
        void buscar();
      },
      async salvarConvenio(c) {
        const novo = await repoBase.salvarConvenio(c);
        marcou();
        setConvenios((l) => (l.some((x) => x.id === novo.id) ? l.map((x) => (x.id === novo.id ? { ...x, ...novo } : x)) : [...l, novo]));
        void buscar();
        return novo;
      },
      async removerConvenio(id) {
        await repoBase.removerConvenio(id);
        marcou();
        setConvenios((l) => l.filter((x) => x.id !== id));
        void buscar();
      },
      async salvarAtendimento(a) {
        const id = await repoBase.salvarAtendimento(a);
        marcou();
        setAtendimentos((l) => {
          const antes = l.find((x) => x.id === id);
          const conv = a.convenio_id === undefined ? antes?.convenio_id ?? null : a.convenio_id;
          const lanc =
            a.valor === null
              ? null
              : antes?.lancamento
                ? { ...antes.lancamento, valor: a.valor }
                : { id: 'novo-' + id, atendimento_id: id, valor: a.valor, vencimento: a.inicio.slice(0, 10), pago_em: null, forma: null };
          const novo: Atendimento = {
            id,
            paciente_id: a.paciente_id,
            inicio: a.inicio,
            fim: a.fim,
            tipo: a.tipo,
            status: a.status,
            valor: a.valor,
            convenio_id: conv,
            created_at: antes?.created_at ?? new Date().toISOString(),
            lancamento: lanc
          };
          const lista = antes ? l.map((x) => (x.id === id ? novo : x)) : [...l, novo];
          return lista.sort((x, y) => x.inicio.localeCompare(y.inicio));
        });
        void buscar();
        return id;
      },
      async marcarPagamento(atendimentoId, pagoEm, forma) {
        await repoBase.marcarPagamento(atendimentoId, pagoEm, forma);
        marcou();
        setAtendimentos((l) =>
          l.map((x) => (x.id === atendimentoId && x.lancamento ? { ...x, lancamento: { ...x.lancamento, pago_em: pagoEm, forma } } : x))
        );
        void buscar();
      }
    };
  }, [repoBase, buscar]);

  const cobrir = useCallback((d: Date) => {
    setDe((atual) => (d < atual ? somarDias(d, -31) : atual));
  }, []);

  const mapa = useMemo(() => new Map(pacientes.map((p) => [p.id, p])), [pacientes]);
  const mapaConv = useMemo(() => new Map(convenios.map((c) => [c.id, c])), [convenios]);
  const cob = useMemo(() => montarCobrancas(atendimentos), [atendimentos]);
  const devendo = useMemo(() => {
    const m = new Map<string, number>();
    // Falta receber: toda sessão lançada e ainda não paga, também a de pacote em andamento.
    // O aviso de cobrar o particular continua só na 4ª sessão (paraReceber).
    cob.lista.forEach((c) => {
      const v = naoPago(c);
      if (v > 0) m.set(c.paciente_id, (m.get(c.paciente_id) ?? 0) + v);
    });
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
    quemEstaNoHorario: (dia, h, ignorar) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^\d{2}:\d{2}$/.test(h)) return null;
      const c = choqueDeHorario(atendimentos, { inicio: juntarDataHora(dia, h), ignorar });
      return c ? { nome: mapa.get(c.paciente_id)?.nome ?? 'Outra pessoa', hora: hora(c.inicio), ate: hora(new Date(new Date(c.inicio).getTime() + DURACAO_MIN * 60000).toISOString()), pacienteId: c.paciente_id } : null;
    },
    marcadasDe: (pid, ignorar) => {
      const agora = Date.now();
      return atendimentos.filter((a) => a.paciente_id === pid && a.id !== ignorar && pendente(a) && new Date(a.inicio).getTime() >= agora).length;
    },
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
  /** Presencial ou online (sem isso, fica como a sessão já era, ou presencial). */
  tipo?: 'presencial' | 'online';
}

export async function lancar(repo: Repo, l: Lancar): Promise<void> {
  const ini = juntarDataHora(l.dia, l.hora);
  const fim = new Date(ini.getTime() + DURACAO_MIN * 60000);
  const tipo = l.tipo ?? l.atendimento?.tipo ?? 'presencial';
  const base = { paciente_id: l.pacienteId, inicio: ini.toISOString(), fim: fim.toISOString(), tipo, convenio_id: l.convenioId };

  const salvar = (id: string | null, status: Status, valor: number | null, inicio = base.inicio, fimISO = base.fim) =>
    repo.salvarAtendimento({ ...base, id, status, valor, inicio, fim: fimISO });

  const id0 = l.atendimento?.id ?? null;

  // Trava: nunca duas pessoas no mesmo horário. Confere tudo antes de salvar qualquer coisa.
  const horarios: Horario[] = [];
  if (l.resultado === 'agendar' || l.resultado === 'ok') horarios.push({ inicio: ini, ignorar: id0 });
  if (l.resultado === 'reag' && l.novoDia && l.novaHora) horarios.push({ inicio: juntarDataHora(l.novoDia, l.novaHora), ignorar: id0 });
  for (const o of l.outrosDias ?? []) horarios.push({ inicio: juntarDataHora(o.dia, o.hora) });
  await repo.checarHorarios?.(horarios);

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
        const novo = await salvar(null, 'agendado', null, ni.toISOString(), new Date(ni.getTime() + DURACAO_MIN * 60000).toISOString());
        // Guarda de onde para onde, para o histórico. Se falhar, a mudança já está feita.
        if (id0) await repo.registrarRemarcacao?.({ de: id0, para: novo, deInicio: base.inicio, paraInicio: ni.toISOString() }).catch(() => undefined);
        return;
      }
      case 'desm':
        await salvar(id0, 'cancelado', null);
        return;
    }
  }
}

/** Muda o dia e o horário de uma sessão marcada (ainda não lançada). A antiga fica como "Mudou o dia" no histórico. */
export async function mudarHorario(repo: Repo, a: Atendimento, dia: string, h: string): Promise<void> {
  const antes = new Date(a.inicio);
  await lancar(repo, {
    atendimento: a,
    pacienteId: a.paciente_id,
    convenioId: a.convenio_id,
    dia: diaISO(antes),
    hora: hora(a.inicio),
    valor: null,
    resultado: 'reag',
    cobrarFalta: false,
    novoDia: dia,
    novaHora: h,
    outrosDias: []
  });
}

/** Troca presencial/online de uma sessão marcada (ainda sem lançar). */
export async function mudarTipo(repo: Repo, a: Atendimento, tipo: 'presencial' | 'online') {
  await repo.salvarAtendimento({ id: a.id, paciente_id: a.paciente_id, inicio: a.inicio, fim: a.fim, tipo, status: a.status, valor: a.lancamento?.valor ?? null, convenio_id: a.convenio_id });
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

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** "seg 14/12 às 10:00" */
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
function quando(d: Date): string {
  return `${SEMANA[d.getDay()]} ${diaMes(d)} às ${hora(d.toISOString())}`;
}

export const hojeISO = () => diaISO(new Date());
