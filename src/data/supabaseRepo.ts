import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Atendimento, Lancamento, Paciente, Repo, SalvarAtendimento } from './types';

const PAGINA = 1000;

function num(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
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
    created_at: row.created_at as string,
    lancamento: lanc ? { ...lanc, valor: num(lanc.valor) ?? 0 } : null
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

  const falhou = (e: { message: string } | null) => {
    if (e) throw new Error(e.message);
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
        .select('id, nome, telefone, ativo, created_at')
        .order('nome');
      falhou(error);
      return (data ?? []) as Paciente[];
    },
    async salvarPaciente(p) {
      if (p.id) {
        const { data, error } = await sb
          .from('pacientes')
          .update({ nome: p.nome, telefone: p.telefone })
          .eq('id', p.id)
          .select('id, nome, telefone, ativo, created_at')
          .single();
        falhou(error);
        return data as Paciente;
      }
      const { data, error } = await sb
        .from('pacientes')
        .insert({ nome: p.nome, telefone: p.telefone, status: 'ativo' })
        .select('id, nome, telefone, ativo, created_at')
        .single();
      falhou(error);
      return data as Paciente;
    },
    async listarAtendimentos(de, ate) {
      const todos: Atendimento[] = [];
      for (let pag = 0; ; pag++) {
        const { data, error } = await sb
          .from('atendimentos')
          .select('id, paciente_id, inicio, fim, tipo, status, valor, created_at, lancamentos(id, atendimento_id, valor, vencimento, pago_em, forma)')
          .gte('inicio', de)
          .lt('inicio', ate)
          .order('inicio')
          .range(pag * PAGINA, pag * PAGINA + PAGINA - 1);
        falhou(error);
        const linhas = (data ?? []) as Record<string, unknown>[];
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
        p_convenio_id: null,
        p_valor: a.valor,
        p_status: a.status
      });
      falhou(error);
      return data as string;
    },
    async marcarPagamento(atendimentoId, pagoEm, forma) {
      const { error } = await sb
        .from('lancamentos')
        .update({ pago_em: pagoEm, forma })
        .eq('atendimento_id', atendimentoId);
      falhou(error);
    }
  };
}
