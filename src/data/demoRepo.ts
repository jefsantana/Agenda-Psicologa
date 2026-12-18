import type { Atendimento, Convenio, Lancamento, Paciente, Repo } from './types';
import { DURACAO_MIN } from '../util';

// Modo demonstração: dados FICTÍCIOS guardados só neste aparelho.
// Serve para ver o app sem banco. Nenhum dado real fica aqui.

const CHAVE = 'atendimentos-demo-v4';

interface Banco {
  pacientes: Paciente[];
  atendimentos: Omit<Atendimento, 'lancamento'>[];
  lancamentos: Lancamento[];
  convenios: Convenio[];
  logado: boolean;
}

const uid = () =>
  (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));

function semear(): Banco {
  const fict = [
    { nome: 'Ana L.', dia: 5, hora: 8, valor: 180, passo: 7, telefone: '11999990001' },
    { nome: 'Bruno M.', dia: 5, hora: 10, valor: 180, passo: 7, telefone: '11999990002' },
    { nome: 'Carla S.', dia: 5, hora: 14, valor: 180, passo: 14, telefone: '11999990003' },
    { nome: 'Diego R.', dia: 5, hora: 16.5, valor: 200, passo: 7, telefone: '11999990004' },
    { nome: 'Elisa P.', dia: 4, hora: 15, valor: 150, passo: 7, telefone: '11999990005' },
    { nome: 'Fábio T.', dia: 2, hora: 10, valor: 180, passo: 14, telefone: null },
    { nome: 'Gabriela N.', dia: 1, hora: 9, valor: 180, passo: 7, telefone: null },
    { nome: 'Hugo C.', dia: 1, hora: 14, valor: 160, passo: 7, telefone: null },
    { nome: 'Íris V.', dia: 3, hora: 11, valor: 170, passo: 7, telefone: null }
  ];
  const conv: Convenio = { id: uid(), nome: 'Convênio Exemplo', ativo: true, valor_sessao: 120, prazo_repasse_dias: 30 };
  const b: Banco = { pacientes: [], atendimentos: [], lancamentos: [], convenios: [conv], logado: false };
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  fict.forEach((f, i) => {
    const p: Paciente = { id: uid(), nome: f.nome, telefone: null, convenio_id: i === 4 ? conv.id : null, ativo: true };
    b.pacientes.push(p);
    // primeiro dia da semana certa, 8 semanas atrás
    const d = new Date(hoje);
    d.setDate(d.getDate() - 56);
    while (d.getDay() !== f.dia) d.setDate(d.getDate() + 1);
    const doPaciente: Lancamento[] = [];
    for (let k = 0; d.getTime() < hoje.getTime() + 28 * 864e5; k++, d.setDate(d.getDate() + f.passo)) {
      const ini = new Date(d);
      ini.setHours(Math.floor(f.hora), (f.hora % 1) * 60, 0, 0);
      const fim = new Date(ini.getTime() + DURACAO_MIN * 60000);
      const passado = ini.getTime() < hoje.getTime();
      let status: Atendimento['status'] = passado ? 'realizado' : 'agendado';
      if (passado && (k + i) % 9 === 4) status = 'falta';
      if (passado && (k + i) % 11 === 6) status = 'remarcar';
      const cobra = status === 'realizado' || (status === 'falta' && i % 2 === 0);
      const a = {
        id: uid(),
        paciente_id: p.id,
        inicio: ini.toISOString(),
        fim: fim.toISOString(),
        tipo: 'presencial' as const,
        status,
        valor: cobra ? f.valor : null,
        convenio_id: p.convenio_id,
        created_at: ini.toISOString()
      };
      b.atendimentos.push(a);
      if (cobra) {
        const recente = hoje.getTime() - ini.getTime() < 10 * 864e5;
        const l: Lancamento = {
          id: uid(),
          atendimento_id: a.id,
          valor: f.valor,
          vencimento: ini.toISOString().slice(0, 10),
          pago_em: recente ? null : ini.toISOString(),
          forma: i % 3 === 1 ? 'dinheiro' : 'pix'
        };
        b.lancamentos.push(l);
        doPaciente.push(l);
      }
    }
    // Particular paga o pacote inteiro: pacote de 4 fechado há mais de 10 dias está pago,
    // o resto ainda não.
    if (!p.convenio_id) {
      for (let k = 0; k < doPaciente.length; k += 4) {
        const pacote = doPaciente.slice(k, k + 4);
        const ultimo = pacote[pacote.length - 1];
        const pago = pacote.length === 4 && hoje.getTime() - new Date(ultimo.vencimento + 'T12:00:00').getTime() > 10 * 864e5;
        pacote.forEach((l) => (l.pago_em = pago ? new Date(ultimo.vencimento + 'T12:00:00').toISOString() : null));
      }
    }
  });
  return b;
}

function carregar(): Banco {
  const txt = localStorage.getItem(CHAVE);
  if (txt) return JSON.parse(txt) as Banco;
  const b = semear();
  localStorage.setItem(CHAVE, JSON.stringify(b));
  return b;
}
const gravar = (b: Banco) => localStorage.setItem(CHAVE, JSON.stringify(b));

export function criarDemoRepo(): Repo {
  const ouvintes = new Set<() => void>();
  const avisar = () => ouvintes.forEach((f) => f());
  return {
    demo: true,
    async usuarioAtual() {
      return carregar().logado ? 'demo' : null;
    },
    async entrar() {
      const b = carregar();
      b.logado = true;
      gravar(b);
      avisar();
    },
    linkDoEmail: () => null,
    limparLink() {},
    async pedirNovaSenha() {},
    async definirSenha() {},
    async cadastrar() {
      const b = carregar();
      b.logado = true;
      gravar(b);
      avisar();
      return true;
    },
    async sair() {
      const b = carregar();
      b.logado = false;
      gravar(b);
      avisar();
    },
    aoMudarLogin(cb) {
      ouvintes.add(cb);
      return () => ouvintes.delete(cb);
    },
    async perfil() {
      return { nome: 'Raquel' };
    },
    async listarPacientes() {
      return [...carregar().pacientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    },
    async salvarPaciente(p) {
      const b = carregar();
      if (p.id) {
        const x = b.pacientes.find((y) => y.id === p.id);
        if (!x) throw new Error('Cliente não encontrada.');
        x.nome = p.nome;
        x.convenio_id = p.convenio_id;
        if (p.valor_sessao !== undefined) x.valor_sessao = p.valor_sessao;
        gravar(b);
        return x;
      }
      const novo: Paciente = { id: uid(), nome: p.nome, telefone: null, convenio_id: p.convenio_id, ativo: true, valor_sessao: p.valor_sessao ?? null };
      b.pacientes.push(novo);
      gravar(b);
      return novo;
    },
    async excluirPaciente(id) {
      const b = carregar();
      const ids = new Set(b.atendimentos.filter((a) => a.paciente_id === id).map((a) => a.id));
      b.atendimentos = b.atendimentos.filter((a) => !ids.has(a.id));
      b.lancamentos = b.lancamentos.filter((l) => !ids.has(l.atendimento_id));
      b.pacientes = b.pacientes.filter((p) => p.id !== id);
      gravar(b);
    },
    async arquivarPaciente(id, arquivar) {
      const b = carregar();
      const p = b.pacientes.find((x) => x.id === id);
      if (p) p.ativo = !arquivar;
      gravar(b);
    },
    async excluirAtendimento(id) {
      const b = carregar();
      b.atendimentos = b.atendimentos.filter((a) => a.id !== id);
      b.lancamentos = b.lancamentos.filter((l) => l.atendimento_id !== id);
      gravar(b);
    },
    async listarConvenios() {
      return [...carregar().convenios].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    },
    async salvarConvenio(c) {
      const b = carregar();
      let x = c.id ? b.convenios.find((y) => y.id === c.id) : undefined;
      if (x) Object.assign(x, c, { ativo: true });
      else {
        x = { id: uid(), ativo: true, nome: c.nome, valor_sessao: c.valor_sessao, prazo_repasse_dias: c.prazo_repasse_dias };
        b.convenios.push(x);
      }
      gravar(b);
      return x;
    },
    async removerConvenio(id) {
      const b = carregar();
      const x = b.convenios.find((y) => y.id === id);
      if (x) x.ativo = false;
      gravar(b);
    },
    async listarAtendimentos(de, ate) {
      const b = carregar();
      return b.atendimentos
        .filter((a) => a.inicio >= de && a.inicio < ate)
        .sort((x, y) => x.inicio.localeCompare(y.inicio))
        .map((a) => ({ ...a, lancamento: b.lancamentos.find((l) => l.atendimento_id === a.id) ?? null }));
    },
    async registrarRemarcacao(r) {
      const b = carregar();
      const x = b.atendimentos.find((y) => y.id === r.de);
      if (x) x.remarcadaPara = r.paraInicio;
      gravar(b);
    },
    async salvarAtendimento(a) {
      const b = carregar();
      let id = a.id;
      if (!id) {
        id = uid();
        b.atendimentos.push({ ...a, id, convenio_id: a.convenio_id ?? null, created_at: new Date().toISOString() });
      } else {
        const x = b.atendimentos.find((y) => y.id === id);
        if (!x) throw new Error('Sessão não encontrada.');
        Object.assign(x, { ...a, id, convenio_id: a.convenio_id ?? null });
      }
      const i = b.lancamentos.findIndex((l) => l.atendimento_id === id);
      if (a.valor === null) {
        if (i >= 0) b.lancamentos.splice(i, 1);
      } else if (i >= 0) {
        b.lancamentos[i].valor = a.valor;
      } else {
        b.lancamentos.push({
          id: uid(),
          atendimento_id: id,
          valor: a.valor,
          vencimento: a.inicio.slice(0, 10),
          pago_em: null,
          forma: null
        });
      }
      gravar(b);
      return id;
    },
    async marcarPagamento(atendimentoId, pagoEm, forma) {
      const b = carregar();
      const l = b.lancamentos.find((x) => x.atendimento_id === atendimentoId);
      if (l) {
        l.pago_em = pagoEm;
        l.forma = forma;
        gravar(b);
      }
    }
  };
}
