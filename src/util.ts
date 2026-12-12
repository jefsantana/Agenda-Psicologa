import type { Atendimento, Paciente } from './data/types';

export const DURACAO_MIN = 50;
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
export const pago = (a: Atendimento) => !!a.lancamento?.pago_em;
export const aReceber = (a: Atendimento) => !!a.lancamento && !a.lancamento.pago_em;

const FORMAS: Record<string, string> = { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão' };
export const nomeForma = (f: string | null) => (f ? FORMAS[f] ?? f : '');

export type Tom = 'ok' | 'roxo' | 'erro' | 'cinza';

/** Etiqueta curta da sessão, com a cor. */
export function etiqueta(a: Atendimento, proxima?: Atendimento | null): { texto: string; tom: Tom } {
  switch (a.status) {
    case 'realizado':
      return pago(a) ? { texto: '✓ Pago', tom: 'ok' } : aReceber(a) ? { texto: 'A receber', tom: 'roxo' } : { texto: 'Aconteceu', tom: 'cinza' };
    case 'falta':
      if (!a.lancamento) return { texto: 'Faltou', tom: 'erro' };
      return pago(a) ? { texto: 'Faltou · pago', tom: 'erro' } : { texto: 'Faltou · cobrar', tom: 'erro' };
    case 'remarcar':
      return { texto: proxima ? `Reagendou p/ ${diaMes(proxima.inicio)}` : 'Reagendou', tom: 'roxo' };
    case 'cancelado':
      return { texto: 'Desmarcou', tom: 'cinza' };
    default:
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
  const v = valorDeSempre(p.id, todas);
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
