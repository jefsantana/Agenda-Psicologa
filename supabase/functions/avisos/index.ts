// Avisos no celular da psicóloga. O agendador do banco chama esta função a cada 5 minutos.
// Chaves e senha interna ficam no cofre do banco (Vault); nada de segredo no código.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const TAMANHO_PACOTE = 4;
const ATIVOS = ['agendado', 'aguardando', 'confirmado'];
const OFFSET_MS = 3 * 3600_000; // São Paulo: UTC-3, sem horário de verão.

type Linha = {
  id: string;
  paciente_id: string;
  convenio_id: string | null;
  inicio: string;
  status: string;
  pacientes: { nome: string } | null;
  convenios: { nome: string } | null;
  lancamentos: { valor: number; pago_em: string | null; created_at: string }[] | { valor: number; pago_em: string | null; created_at: string } | null;
};

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const pad = (n: number) => String(n).padStart(2, '0');
const local = (iso: string | number) => new Date(new Date(iso).getTime() - OFFSET_MS);
// Hora do jeito que se fala: 9h, 14h30.
const horaFala = (iso: string) => { const d = local(iso); const m = d.getUTCMinutes(); return `${d.getUTCHours()}h${m ? pad(m) : ''}`; };
const diaSP = (ms: number) => local(ms).toISOString().slice(0, 10);
const primeiro = (n: string | undefined) => (n ?? 'Cliente').trim().split(/\s+/)[0];
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const lanc = (l: Linha) => (Array.isArray(l.lancamentos) ? l.lancamentos[0] : l.lancamentos) ?? null;

async function segredos() {
  const { data, error } = await sb.rpc('push_segredos');
  if (error) throw error;
  let s = data as { token: string; publica: string | null; privada: string | null };
  if (!s.privada) {
    const k = webpush.generateVAPIDKeys();
    const { error: e2 } = await sb.rpc('push_guardar_chaves', { publica: k.publicKey, privada: k.privateKey });
    if (e2) throw e2;
    s = (await sb.rpc('push_segredos')).data;
  }
  return s;
}

async function jaFoi(chave: string) {
  const { data } = await sb.from('push_enviados').select('chave').eq('chave', chave).maybeSingle();
  return !!data;
}

async function enviar(chave: string, titulo: string, texto: string, abrir = '#/hoje'): Promise<number> {
  if (await jaFoi(chave)) return 0;
  const { data: subs } = await sb.from('push_inscricoes').select('id, endpoint, p256dh, auth');
  if (!subs?.length) return 0;
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ titulo, texto, tag: chave, abrir }),
        { TTL: 3600, urgency: 'high' }
      );
      ok++;
    } catch (e) {
      const st = (e as { statusCode?: number }).statusCode;
      if (st === 404 || st === 410) await sb.from('push_inscricoes').delete().eq('id', s.id);
      console.error('falha ao enviar', st);
    }
  }
  await sb.from('push_enviados').upsert({ chave });
  return ok;
}

Deno.serve(async (req) => {
  try {
    const s = await segredos();
    if (!s.token || req.headers.get('x-avisos-token') !== s.token) return new Response('não autorizado', { status: 401 });
    webpush.setVapidDetails('mailto:avisos@atendimentos.app', s.publica!, s.privada!);

    const agora = Date.now();
    const hoje = diaSP(agora);
    const horaLocal = local(agora).getUTCHours();
    const ini = new Date(agora - 400 * 86400_000).toISOString();
    const fim = new Date(agora + 2 * 86400_000).toISOString();
    const { data, error } = await sb
      .from('atendimentos')
      .select('id, paciente_id, convenio_id, inicio, status, pacientes(nome), convenios(nome), lancamentos(valor, pago_em, created_at)')
      .gte('inicio', ini)
      .lt('inicio', fim)
      .order('inicio');
    if (error) throw error;
    const todas = (data ?? []) as unknown as Linha[];
    const feitos: string[] = [];

    // Quantas sessões cobradas a cliente particular já tem no pacote aberto.
    const cobradas = todas.filter((a) => !a.convenio_id && lanc(a)).sort((x, y) => x.inicio.localeCompare(y.inicio));
    const noPacote = new Map<string, number>();
    for (const a of cobradas) noPacote.set(a.paciente_id, ((noPacote.get(a.paciente_id) ?? 0) + 1) % TAMANHO_PACOTE);

    // 1. Sessão chegando: 1 hora antes. Tocar abre a sessão.
    for (const a of todas) {
      const falta = new Date(a.inicio).getTime() - agora;
      if (ATIVOS.includes(a.status) && falta > 0 && falta <= 60 * 60_000) {
        const min = Math.max(1, Math.round(falta / 60_000));
        const quando = min >= 55 ? 'Começa em 1 hora' : `Começa em ${min} min`;
        const tipo = a.convenio_id
          ? (a.convenios?.nome ?? 'Convênio')
          : `Particular, ${(noPacote.get(a.paciente_id) ?? 0) + 1}ª sessão do pacote`;
        if (await enviar(`chegando:${a.id}`, `Sessão com ${primeiro(a.pacientes?.nome)} às ${horaFala(a.inicio)}`, `${quando} · ${tipo}`, `#/lancar?at=${a.id}`)) feitos.push('chegando');
      }
    }

    // 2. Agenda do dia: a partir das 7:00.
    const doDia = todas.filter((a) => diaSP(new Date(a.inicio).getTime()) === hoje && ATIVOS.includes(a.status));
    if (horaLocal >= 7 && horaLocal < 12 && doDia.length) {
      const n = doDia.length;
      const lista = doDia.map((a) => `${horaFala(a.inicio)} ${primeiro(a.pacientes?.nome)}`).join(' · ');
      if (await enviar(`dia:${hoje}`, `Hoje: ${n} ${n === 1 ? 'sessão' : 'sessões'}`, lista)) feitos.push('dia');
    }

    // 3. Pacote fechado: quando a 4ª sessão é lançada.
    const aberto = new Map<string, Linha[]>();
    for (const a of cobradas) {
      const p = aberto.get(a.paciente_id) ?? [];
      p.push(a);
      aberto.set(a.paciente_id, p);
      if (p.length < TAMANHO_PACOTE) continue;
      aberto.delete(a.paciente_id);
      const ls = p.map((x) => lanc(x)!);
      const pago = ls.every((l) => l.pago_em);
      const recente = Math.max(...ls.map((l) => new Date(l.created_at).getTime())) > agora - 86400_000;
      if (!pago && recente) {
        const total = ls.reduce((t, l) => t + Number(l.valor), 0);
        if (await enviar(`pacote:${a.id}`, `${primeiro(a.pacientes?.nome)} fez as 4 sessões`, `Pacote fechado. Já pode receber ${brl(total)}.`, '#/recebimentos')) feitos.push('pacote');
      }
    }

    // 4. Sessão sem lançar: às 20:00.
    if (horaLocal >= 20) {
      const sobrou = doDia.filter((a) => new Date(a.inicio).getTime() < agora);
      if (sobrou.length) {
        const n = sobrou.length;
        const lista = sobrou.map((a) => `${horaFala(a.inicio)} ${primeiro(a.pacientes?.nome)}`).join(' · ');
        if (await enviar(`semlancar:${hoje}`, `Falta lançar ${n} ${n === 1 ? 'sessão' : 'sessões'} de hoje`, lista)) feitos.push('semlancar');
      }
    }

    return new Response(JSON.stringify({ ok: true, feitos }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ ok: false }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
});
