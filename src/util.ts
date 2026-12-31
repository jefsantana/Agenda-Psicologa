import type { Atendimento, Paciente } from './data/types';

/** Cada sessão dura 45 minutos na agenda (a pedido do Jef, 18/12). */
export const DURACAO_MIN = 45;

/** Fim da sessão: início + DURACAO_MIN (as antigas salvas com 1 hora também valem 45 min). */
export const fimDe = (a: { inicio: string }) => new Date(new Date(a.inicio).getTime() + DURACAO_MIN * 60000);
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const DIAS_PLURAL = ['domingos', 'segundas', 'terças', 'quartas', 'quintas', 'sextas', 'sábados'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const pad = (n: number) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' no horário do aparelho. */
export function diaISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function deDiaISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function somarDias(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
export function inicioDoDia(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
export function inicioDoMes(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
export function juntarDataHora(dia: string, hora: string): Date {
  const d = deDiaISO(dia);
  const [h, m] = hora.split(':').map(Number);
  d.setHours(h, m || 0, 0, 0);
  return d;
}

/** Sessão que ocupa o horário. Falta, cancelada e remarcada deixam o horário livre. */
export const ocupaHorario = (a: Atendimento) => a.status !== 'falta' && a.status !== 'cancelado' && a.status !== 'remarcar';

export interface Horario {
  inicio: Date;
  /** Sessão que está sendo mudada (não conta como choque com ela mesma). */
  ignorar?: string | null;
}

/** Sessão que já está nesse horário (as sessões duram DURACAO_MIN). */
export function choqueDeHorario(todas: Atendimento[], h: Horario): Atendimento | undefined {
  const ini = h.inicio.getTime();
  const fim = ini + DURACAO_MIN * 60000;
  // Conta só o início salvo: cada sessão ocupa DURACAO_MIN, mesmo as antigas salvas com outro fim.
  return todas.find((a) => {
    if (a.id === h.ignorar || !ocupaHorario(a)) return false;
    const aIni = new Date(a.inicio).getTime();
    return aIni < fim && aIni + DURACAO_MIN * 60000 > ini;
  });
}

/** Dois horários (dia + hora) a menos de DURACAO_MIN um do outro. */
export function seEncostam(a: { dia: string; hora: string }, b: { dia: string; hora: string }): boolean {
  if (!/^\d{2}:\d{2}$/.test(a.hora) || !/^\d{2}:\d{2}$/.test(b.hora)) return false;
  return Math.abs(juntarDataHora(a.dia, a.hora).getTime() - juntarDataHora(b.dia, b.hora).getTime()) < DURACAO_MIN * 60000;
}

/** Dois horários da mesma lista que se encostam. Devolve o índice do segundo. */
export function repetidoNaLista(lista: Date[]): number {
  for (let i = 0; i < lista.length; i++)
    for (let j = 0; j < i; j++) if (Math.abs(lista[i].getTime() - lista[j].getTime()) < DURACAO_MIN * 60000) return i;
  return -1;
}

export const hora = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const diaMes = (iso: string | Date) => {
  const d = new Date(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
};
export const nomeDia = (d: Date) => DIAS[d.getDay()];
export const nomeMes = (m: number) => MESES[m];
export const mesCapital = (m: number) => MESES[m][0].toUpperCase() + MESES[m].slice(1);
export const dataLonga = (d: Date) => `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
export const dataGrupo = (d: Date) => `${DIAS[d.getDay()]}, ${d.getDate()} ${MESES_CURTOS[d.getMonth()]}`;
export const mesmoDia = (a: Date, b: Date) => diaISO(a) === diaISO(b);

/**
 * Lê um valor digitado: aceita vírgula ou ponto como centavos ("45,45", "45.45"),
 * ponto ou vírgula de milhar ("1.500", "1.500,50", "1,500.50") e "R$".
 * Vazio → null; texto que não é número → NaN.
 */
export function lerValor(txt: string): number | null {
  let t = txt.replace(/R\$/gi, '').replace(/\s/g, '');
  if (!t) return null;
  if (!/^-?[\d.,]+$/.test(t)) return NaN;
  const ultVirgula = t.lastIndexOf(',');
  const ultPonto = t.lastIndexOf('.');
  if (ultVirgula >= 0 && ultPonto >= 0) {
    // os dois aparecem: o último é o dos centavos
    const dec = ultVirgula > ultPonto ? ',' : '.';
    const mil = dec === ',' ? '.' : ',';
    t = t.split(mil).join('').replace(dec, '.');
  } else if (ultVirgula >= 0 || ultPonto >= 0) {
    const sep = ultVirgula >= 0 ? ',' : '.';
    const partes = t.split(sep);
    const fim = partes[partes.length - 1];
    // "1.500" ou "1.500.000" é milhar; "45,45", "45.5", "45," são centavos
    const ehMilhar = partes.length > 2 || (sep === '.' && fim.length === 3);
    t = ehMilhar ? partes.join('') : partes.slice(0, -1).join('') + '.' + fim;
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

/** Valor para pôr num campo de texto: 45.45 → "45,45", 180 → "180". */
export function valorCampo(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '';
  return v % 1 ? v.toFixed(2).replace('.', ',') : String(v);
}

export function brl(v: number): string {
  return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

export function iniciais(nome: string): string {
  const p = nome.replace(/\./g, '').trim().split(/\s+/);
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : (p[0]?.[1] ?? ''))).toUpperCase();
}
export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0];

export function saudacao(d = new Date()): string {
  const h = d.getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

export const pendente = (a: Atendimento) =>
  a.status === 'agendado' || a.status === 'confirmado' || a.status === 'aguardando';
/** Sessão marcada que já terminou e ainda não foi lançada (nem Atendido nem Faltou). */
export const atrasada = (a: Atendimento, agora = new Date()) => pendente(a) && fimDe(a).getTime() < agora.getTime();
export const pago = (a: Atendimento) => !!a.lancamento?.pago_em;
export const aReceber = (a: Atendimento) => !!a.lancamento && !a.lancamento.pago_em;

const FORMAS: Record<string, string> = { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão' };
export const nomeForma = (f: string | null) => (f ? FORMAS[f] ?? f : '');

export type Tom = 'ok' | 'roxo' | 'erro' | 'cinza';

// ---------- Cobranças: pacote de 4 (particular) ou sessão a sessão (convênio) ----------

export const TAMANHO_PACOTE = 4;

export interface Cobranca {
  chave: string;
  paciente_id: string;
  /** Pacote de sessões particulares, ou uma sessão de convênio. */
  tipo: 'pacote' | 'convenio';
  convenio_id: string | null;
  sessoes: Atendimento[];
  valor: number;
  /** Pacote com as 4 sessões, ou sessão de convênio: já dá para receber. */
  fechada: boolean;
  paga: boolean;
  /** Data da última sessão (a que fechou o pacote). */
  data: string;
}

export interface NoPacote {
  pos: number;
  cobranca: Cobranca;
}

/** Junta as sessões cobradas em cobranças. Particular: a cada 4 sessões (falta cobrada conta). Convênio: cada sessão. */
export function montarCobrancas(todas: Atendimento[]): { lista: Cobranca[]; porSessao: Map<string, NoPacote> } {
  const cobradas = todas.filter((a) => a.lancamento).sort((x, y) => x.inicio.localeCompare(y.inicio));
  const lista: Cobranca[] = [];
  const porSessao = new Map<string, NoPacote>();
  const aberto = new Map<string, Cobranca>();
  for (const a of cobradas) {
    if (a.convenio_id) {
      const c: Cobranca = {
        chave: a.id,
        paciente_id: a.paciente_id,
        tipo: 'convenio',
        convenio_id: a.convenio_id,
        sessoes: [a],
        valor: a.lancamento?.valor ?? 0,
        fechada: true,
        paga: !!a.lancamento?.pago_em,
        data: a.inicio
      };
      lista.push(c);
      porSessao.set(a.id, { pos: 1, cobranca: c });
      continue;
    }
    let c = aberto.get(a.paciente_id);
    if (!c) {
      c = { chave: a.id, paciente_id: a.paciente_id, tipo: 'pacote', convenio_id: null, sessoes: [], valor: 0, fechada: false, paga: true, data: a.inicio };
      lista.push(c);
      aberto.set(a.paciente_id, c);
    }
    c.sessoes.push(a);
    c.valor += a.lancamento?.valor ?? 0;
    c.paga = c.paga && !!a.lancamento?.pago_em;
    c.data = a.inicio;
    porSessao.set(a.id, { pos: c.sessoes.length, cobranca: c });
    if (c.sessoes.length >= TAMANHO_PACOTE) {
      c.fechada = true;
      aberto.delete(a.paciente_id);
    }
  }
  // Pacote aberto só conta como pago se tudo já foi pago (pagamento adiantado).
  return { lista, porSessao };
}

/** Quanto da cobrança ainda não foi pago: soma das sessões lançadas sem pagamento. */
export const naoPago = (c: Cobranca) => c.sessoes.reduce((s, a) => s + (a.lancamento && !a.lancamento.pago_em ? a.lancamento.valor : 0), 0);

/** Já dá para receber e ainda não foi pago. */
export const paraReceber = (c: Cobranca) => c.fechada && !c.paga;

/** Etiqueta curta da sessão, com a cor. */
export function etiqueta(a: Atendimento, proxima?: Atendimento | null, pc?: NoPacote): { texto: string; tom: Tom } {
  const emAndamento = pc && pc.cobranca.tipo === 'pacote' && !pc.cobranca.fechada && !pago(a);
  switch (a.status) {
    case 'realizado':
      if (pago(a)) return { texto: '✓ Pago', tom: 'ok' };
      if (emAndamento) return { texto: `Sessão ${pc.pos} de ${TAMANHO_PACOTE}`, tom: 'cinza' };
      return aReceber(a) ? { texto: 'Falta receber', tom: 'roxo' } : { texto: 'Atendido', tom: 'cinza' };
    case 'falta':
      if (!a.lancamento) return { texto: 'Faltou', tom: 'erro' };
      if (pago(a)) return { texto: 'Faltou · pago', tom: 'erro' };
      if (emAndamento) return { texto: `Faltou · ${pc.pos} de ${TAMANHO_PACOTE}`, tom: 'erro' };
      return { texto: 'Faltou · cobrar', tom: 'erro' };
    case 'remarcar':
      if (a.remarcadaPara) return { texto: `Mudou para ${diaMes(a.remarcadaPara)} às ${hora(a.remarcadaPara)}`, tom: 'roxo' };
      return { texto: proxima ? `Mudou para ${diaMes(proxima.inicio)}` : 'Mudou o dia', tom: 'roxo' };
    case 'cancelado':
      return { texto: 'Cancelou', tom: 'cinza' };
    default:
      if (atrasada(a)) return { texto: 'Lançamento atrasado', tom: 'erro' };
      return { texto: 'Agendada', tom: 'cinza' };
  }
}

/** Próxima sessão da mesma cliente depois desta (para mostrar a nova data de um reagendamento). */
export function proximaDaCliente(a: Atendimento, todas: Atendimento[]): Atendimento | null {
  return (
    todas
      .filter((x) => x.paciente_id === a.paciente_id && x.inicio > a.inicio && x.id !== a.id && x.status !== 'remarcar' && x.status !== 'cancelado')
      .sort((x, y) => x.inicio.localeCompare(y.inicio))[0] ?? null
  );
}

/** Último valor cobrado da cliente, para sugerir no lançamento. */
export function valorDeSempre(pacienteId: string, todas: Atendimento[]): number | null {
  const v = todas
    .filter((a) => a.paciente_id === pacienteId && (a.valor ?? a.lancamento?.valor))
    .sort((x, y) => y.inicio.localeCompare(x.inicio))[0];
  return v ? (v.valor ?? v.lancamento?.valor ?? null) : null;
}

/** Valor de uma sessão da cliente: o do cadastro, senão o do convênio, senão o da última sessão. */
export function valorDaCliente(p: Paciente | undefined, conv: { valor_sessao: number | null } | undefined, todas: Atendimento[]): number | null {
  if (!p) return null;
  // Convênio: vale o valor do convênio. Particular: o do cadastro (cada cliente pode ter o seu).
  if (p.convenio_id) return conv?.valor_sessao ?? valorDeSempre(p.id, todas);
  return p.valor_sessao ?? valorDeSempre(p.id, todas);
}

/** "Semanal · sextas · R$ 180", tirado das últimas sessões. */
export function ritmo(p: Paciente, todas: Atendimento[]): string {
  const s = todas
    .filter((a) => a.paciente_id === p.id && a.status !== 'cancelado' && a.status !== 'remarcar')
    .sort((x, y) => y.inicio.localeCompare(x.inicio))
    .slice(0, 6);
  if (s.length === 0) return 'Sem sessões ainda';
  const cont = new Map<number, number>();
  s.forEach((a) => cont.set(new Date(a.inicio).getDay(), (cont.get(new Date(a.inicio).getDay()) ?? 0) + 1));
  const dia = [...cont.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const partes: string[] = [];
  if (s.length >= 2) {
    const gaps = s.slice(0, -1).map((a, i) => (new Date(a.inicio).getTime() - new Date(s[i + 1].inicio).getTime()) / 864e5).sort((a, b) => a - b);
    const med = gaps[Math.floor(gaps.length / 2)];
    partes.push(med <= 9 ? 'Semanal' : med <= 17 ? 'Quinzenal' : 'Mensal');
  }
  partes.push(DIAS_PLURAL[dia]);
  const v = (p.convenio_id ? null : p.valor_sessao) ?? valorDeSempre(p.id, todas);
  if (v) partes.push(brl(v));
  return partes.join(' · ');
}

/** Link do WhatsApp com o lembrete pronto. Ela confere e envia. */
export function linkWhatsApp(p: Paciente, sessao: Atendimento | null): string | null {
  if (!p.telefone) return null;
  let n = p.telefone.replace(/\D/g, '');
  if (n.length === 10 || n.length === 11) n = '55' + n;
  if (n.length < 12) return null;
  let msg = `Olá, ${primeiroNome(p.nome)}! Tudo bem?`;
  if (sessao) {
    const d = new Date(sessao.inicio);
    const amanha = mesmoDia(d, somarDias(new Date(), 1));
    const hoje = mesmoDia(d, new Date());
    const quando = hoje ? 'hoje' : amanha ? 'amanhã' : `${nomeDia(d).toLowerCase()}, ${diaMes(d)},`;
    msg += ` Passando para lembrar da nossa sessão ${quando} às ${hora(sessao.inicio)}. Até lá!`;
  }
  return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
}
