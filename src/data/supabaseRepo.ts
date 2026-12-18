import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Atendimento, Convenio, Lancamento, Paciente, Repo, SalvarAtendimento } from './types';

const PAGINA = 1000;

function num(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function remarcadaPara(r: unknown): string | null {
  const lista = (Array.isArray(r) ? r : r ? [r] : []) as { para_inicio: string; criado_em?: string }[];
  if (!lista.length) return null;
  return [...lista].sort((a, b) => (b.criado_em ?? '').localeCompare(a.criado_em ?? ''))[0].para_inicio;
}

function normalizar(row: Record<string, unknown>): Atendimento {
  const l = row.lancamentos as unknown;
  const lanc = (Array.isArray(l) ? l[0] : l) as Lancamento | null | undefined;
  return {
    id: row.id as string,
    paciente_id: row.paciente_id as string,
    inicio: row.inicio as string,
    fim: row.fim as string,
    tipo: row.tipo as Atendimento['tipo'],
    status: row.status as Atendimento['status'],
    valor: num(row.valor),
    convenio_id: (row.convenio_id as string | null) ?? null,
    created_at: row.created_at as string,
    lancamento: lanc ? { ...lanc, valor: num(lanc.valor) ?? 0 } : null,
    remarcadaPara: remarcadaPara(row.remarcacoes)
  };
}

export function criarSupabaseRepo(url: string, chave: string): Repo {
  // Lido antes do Supabase limpar o endereço: o link do e-mail chega no "#".
  // A marca de "criar senha nova" fica guardada na aba: se a página recarregar
  // (por exemplo quando o app se atualiza sozinho), a tela de senha nova continua.
  const MARCA = 'atendimentos-criar-senha';
  const marcar = (sim: boolean) => {
    try {
      if (sim) sessionStorage.setItem(MARCA, '1');
      else sessionStorage.removeItem(MARCA);
    } catch {
      /* navegador sem sessionStorage: segue só com a memória */
    }
  };
  const marcado = () => {
    try {
      return sessionStorage.getItem(MARCA) === '1';
    } catch {
      return false;
    }
  };
  const h = location.hash;
  let link: 'recuperacao' | 'vencido' | null = /[#&]type=recovery/.test(h)
    ? 'recuperacao'
    : /[#&]error_code=/.test(h) || /[#&]error=access_denied/.test(h)
      ? 'vencido'
      : marcado()
        ? 'recuperacao'
        : null;
  if (link === 'recuperacao') marcar(true);
  if (link === 'vencido') history.replaceState(null, '', location.pathname + location.search + '#/hoje');
  const voltarPara = () => location.origin + location.pathname;

  const sb: SupabaseClient = createClient(url, chave, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' }
  });

  const falhou = (e: { message: string; code?: string } | null) => {
    if (!e) return;
    // Regra do banco: duas sessões não podem ocupar o mesmo horário.
    if (e.code === '23P01' || e.message.includes('atendimentos_sem_conflito'))
      throw new Error('Esse horário acabou de ser ocupado por outra sessão. Escolha outro horário.');
    throw new Error(e.message);
  };

  return {
    demo: false,
    linkDoEmail: () => link,
    limparLink() {
      link = null;
      marcar(false);
    },
    async pedirNovaSenha(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: voltarPara() });
      if (error) {
        const m = error.message.toLowerCase();
        const codigo = (error as { code?: string }).code ?? '';
        if (codigo === 'over_email_send_rate_limit' || m.includes('email rate limit'))
          throw new Error('O limite de e-mails desta hora já foi usado. Tente de novo daqui a uma hora e use o link mais novo.');
        if (m.includes('rate') || m.includes('seconds') || m.includes('many')) throw new Error('Já enviamos um link há pouco. Espere um minuto e tente de novo.');
        throw new Error('Não consegui enviar o e-mail.');
      }
    },
    async definirSenha(senha) {
      const { error } = await sb.auth.updateUser({ password: senha });
      if (error) {
        const m = error.message.toLowerCase();
        if (m.includes('different') || m.includes('same')) throw new Error('A senha nova precisa ser diferente da atual.');
        if (m.includes('password')) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        throw new Error('Não consegui trocar a senha. Peça um link novo.');
      }
      link = null;
      marcar(false);
    },
    async usuarioAtual() {
      const { data } = await sb.auth.getSession();
      return data.session?.user.id ?? null;
    },
    async entrar(email, senha) {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) throw new Error('E-mail ou senha não conferem.');
    },
    async cadastrar(email, senha) {
      const { data, error } = await sb.auth.signUp({
        email,
        password: senha,
        options: { emailRedirectTo: voltarPara() }
      });
      if (error) {
        const m = error.message.toLowerCase();
        if (m.includes('not allowed') || m.includes('disabled')) throw new Error('O cadastro de contas está desligado no momento.');
        if (m.includes('already') || m.includes('registered')) throw new Error('Já existe uma conta com este e-mail. Use Entrar.');
        if (m.includes('password')) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        if (m.includes('rate') || m.includes('many')) throw new Error('Muitas tentativas. Espere alguns minutos.');
        throw new Error('Não consegui criar a conta.');
      }
      return !!data.session;
    },
    async sair() {
      link = null;
      marcar(false);
      await sb.auth.signOut();
    },
    aoMudarLogin(cb) {
      const { data } = sb.auth.onAuthStateChange((evento) => {
        if (evento === 'PASSWORD_RECOVERY') {
          link = 'recuperacao';
          marcar(true);
        }
        cb();
      });
      return () => data.subscription.unsubscribe();
    },
    async perfil() {
      const id = await this.usuarioAtual();
      if (!id) return null;
      const { data, error } = await sb
        .from('perfis_profissional')
        .select('nome')
        .eq('id', id)
        .maybeSingle();
      falhou(error);
      return data ? { nome: data.nome as string } : null;
    },
    async listarPacientes() {
      const { data, error } = await sb
        .from('pacientes')
        .select('id, nome, telefone, convenio_id, ativo, created_at')
        .order('nome');
      falhou(error);
      // Valor por sessão (tabela à parte). Se falhar, a lista sai sem o valor, mas sai.
      const vals = await sb.from('cliente_valores').select('paciente_id, valor_sessao');
      const mapa = new Map<string, number | null>(
        vals.error ? [] : ((vals.data ?? []) as { paciente_id: string; valor_sessao: unknown }[]).map((v) => [v.paciente_id, num(v.valor_sessao)])
      );
      return ((data ?? []) as Paciente[]).map((p) => ({ ...p, valor_sessao: mapa.get(p.id) ?? null }));
    },
    async salvarPaciente(p) {
      let salvo: Paciente;
      if (p.id) {
        const { data, error } = await sb
          .from('pacientes')
          .update({ nome: p.nome, convenio_id: p.convenio_id })
          .eq('id', p.id)
          .select('id, nome, telefone, convenio_id, ativo, created_at')
          .single();
        falhou(error);
        salvo = data as Paciente;
      } else {
        const { data, error } = await sb
          .from('pacientes')
          .insert({ nome: p.nome, convenio_id: p.convenio_id, status: 'ativo' })
          .select('id, nome, telefone, convenio_id, ativo, created_at')
          .single();
        falhou(error);
        salvo = data as Paciente;
      }
      // Valor por sessão fica numa tabela à parte (cliente_valores).
      if (p.valor_sessao !== undefined) {
        if (p.valor_sessao === null) {
          const { error } = await sb.from('cliente_valores').delete().eq('paciente_id', salvo.id);
          falhou(error);
        } else {
          const { error } = await sb
            .from('cliente_valores')
            .upsert({ paciente_id: salvo.id, valor_sessao: p.valor_sessao, atualizado_em: new Date().toISOString() }, { onConflict: 'paciente_id' });
          falhou(error);
        }
      }
      return { ...salvo, valor_sessao: p.valor_sessao ?? null };
    },
    async excluirPaciente(id) {
      // As sessões levam junto as cobranças; prontuário vai junto com a cliente.
      const r1 = await sb.from('unimed_lancamentos').delete().eq('paciente_id', id);
      falhou(r1.error);
      const r2 = await sb.from('atendimentos').delete().eq('paciente_id', id);
      falhou(r2.error);
      const r3 = await sb.from('pacientes').delete().eq('id', id);
      falhou(r3.error);
    },
    async arquivarPaciente(id, arquivar) {
      // Usa a coluna ativo que já existe; nada do histórico é apagado.
      const { error } = await sb.from('pacientes').update({ ativo: !arquivar, status: arquivar ? 'inativo' : 'ativo' }).eq('id', id);
      falhou(error);
    },
    async excluirAtendimento(id) {
      // Leva junto o valor (lancamentos) e a ligação de dia mudado (remarcacoes).
      const { error } = await sb.from('atendimentos').delete().eq('id', id);
      falhou(error);
    },
    async listarConvenios() {
      const { data, error } = await sb.from('convenios').select('id, nome, ativo, valor_sessao, prazo_repasse_dias').order('nome');
      falhou(error);
      return ((data ?? []) as Record<string, unknown>[]).map(
        (c) => ({ ...c, valor_sessao: num(c.valor_sessao), prazo_repasse_dias: num(c.prazo_repasse_dias) }) as Convenio
      );
    },
    async salvarConvenio(c) {
      const campos = { nome: c.nome, valor_sessao: c.valor_sessao, prazo_repasse_dias: c.prazo_repasse_dias, ativo: true };
      const q = c.id ? sb.from('convenios').update(campos).eq('id', c.id) : sb.from('convenios').insert(campos);
      const { data, error } = await q.select('id, nome, ativo, valor_sessao, prazo_repasse_dias').single();
      falhou(error);
      const x = data as Record<string, unknown>;
      return { ...x, valor_sessao: num(x.valor_sessao), prazo_repasse_dias: num(x.prazo_repasse_dias) } as Convenio;
    },
    async removerConvenio(id) {
      const { error } = await sb.from('convenios').update({ ativo: false }).eq('id', id);
      falhou(error);
    },
    async listarAtendimentos(de, ate) {
      const todos: Atendimento[] = [];
      const base = 'id, paciente_id, convenio_id, inicio, fim, tipo, status, valor, created_at, lancamentos(id, atendimento_id, valor, vencimento, pago_em, forma)';
      const comRemarcacao = base + ', remarcacoes!remarcacoes_de_atendimento_fkey(para_inicio, criado_em)';
      const buscar = (campos: string, pag: number) =>
        sb.from('atendimentos').select(campos).gte('inicio', de).lt('inicio', ate).order('inicio').range(pag * PAGINA, pag * PAGINA + PAGINA - 1);
      for (let pag = 0; ; pag++) {
        let { data, error } = await buscar(comRemarcacao, pag);
        // Se o histórico de reagendamentos não puder ser lido, a agenda abre mesmo assim, sem ele.
        if (error) ({ data, error } = await buscar(base, pag));
        falhou(error);
        const linhas = (data ?? []) as unknown as Record<string, unknown>[];
        todos.push(...linhas.map(normalizar));
        if (linhas.length < PAGINA) break;
      }
      return todos;
    },
    async salvarAtendimento(a: SalvarAtendimento) {
      const { data, error } = await sb.rpc('salvar_atendimento', {
        p_id: a.id,
        p_paciente_id: a.paciente_id,
        p_inicio: a.inicio,
        p_fim: a.fim,
        p_tipo: a.tipo,
        p_convenio_id: a.convenio_id ?? null,
        p_valor: a.valor,
        p_status: a.status
      });
      falhou(error);
      return data as string;
    },
    async registrarRemarcacao(r) {
      const { error } = await sb
        .from('remarcacoes')
        .insert({ de_atendimento: r.de, para_atendimento: r.para, de_inicio: r.deInicio, para_inicio: r.paraInicio });
      falhou(error);
    },
    async marcarPagamento(atendimentoId, pagoEm, forma) {
      const { error } = await sb
        .from('lancamentos')
        .update({ pago_em: pagoEm, forma })
        .eq('atendimento_id', atendimentoId);
      falhou(error);
    },
    async chaveAvisos() {
      const { data, error } = await sb.rpc('push_chave_publica');
      falhou(error);
      return (data as string | null) ?? null;
    },
    async guardarAvisos(i) {
      const { error } = await sb.from('push_inscricoes').upsert(i, { onConflict: 'endpoint' });
      falhou(error);
    }
  };
}
