import { useEffect, useMemo, useState } from 'react';
import type { Atendimento, Paciente } from '../data/types';
import { IcVoltar } from '../icones';
import { voltar } from '../rotas';
import { lancar, mudarHorario, mudarTipo, useDados, type Resultado } from '../store';
import { atrasada, brl, lerValor, valorCampo, dataGrupo, deDiaISO, diaISO, hora, inicioDoDia, juntarDataHora, mesmoDia, paraReceber, pendente, primeiroNome, seEncostam, somarDias, TAMANHO_PACOTE, valorDaCliente } from '../util';
import { NovaCliente } from './NovaCliente';

/*
 * Lançar sessão, uma pergunta por vez (pedido do Jef: simples como para uma criança).
 * Com quem? → Como foi? → (Cobrar a falta? | Para quando? | Cancelar?) → Salvo!
 */

type Passo = 'quem' | 'como' | 'falta' | 'quando' | 'cancelar' | 'apagar' | 'salvo';
type Dia = { dia: string; hora: string };

const horaOk = (h: string) => /^\d{2}:\d{2}$/.test(h);
const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/** "Hoje, sábado 12/12", "Amanhã, domingo 13/12" ou "Sábado 19/12". */
function diaEmPalavras(d: string): string {
  const data = deDiaISO(d);
  const base = `${SEMANA_LONGA[data.getDay()]} ${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}`;
  const dif = Math.round((data.getTime() - inicioDoDia(new Date()).getTime()) / 86400000);
  if (dif === 0) return `Hoje, ${base}`;
  if (dif === 1) return `Amanhã, ${base}`;
  return base.charAt(0).toUpperCase() + base.slice(1);
}
const quandoTxt = (d: string, h: string) => `${dataGrupo(deDiaISO(d))}${h ? ' · ' + h : ''}`;

type Tipo = 'presencial' | 'online';
/** Presencial ou online: dois botões lado a lado. */
function TipoEscolha({ valor, mudar, desligado }: { valor: Tipo; mudar: (t: Tipo) => void; desligado?: boolean }) {
  return (
    <div className="coluna" style={{ gap: 6 }}>
      <span className="rotulo" style={{ margin: 0 }}>A sessão vai ser</span>
      <div className="dois" style={{ gap: 8 }} role="group" aria-label="Presencial ou online">
        {(['presencial', 'online'] as const).map((t) => (
          <button key={t} type="button" className={'chip press' + (valor === t ? ' on' : '')} aria-pressed={valor === t} disabled={desligado} onClick={() => mudar(t)}>
            {t === 'presencial' ? 'Presencial' : 'Online'}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Lancar({ q }: { q: URLSearchParams }) {
  const { atendimentos, pacientes, paciente, convenio, cobrancas, repo, recarregar, carregando, quemEstaNoHorario, marcadasDe } = useDados();
  const at = q.get('at') ? atendimentos.find((a) => a.id === q.get('at')) ?? null : null;
  const hoje = new Date();
  const diaInicial = q.get('dia') ?? (at ? diaISO(new Date(at.inicio)) : diaISO(hoje));
  const r = q.get('r');
  // A cliente tem sessão marcada (ainda sem lançar) nesse dia?
  const temSessaoNoDia = (pid: string, d: string) =>
    atendimentos.some((a) => a.paciente_id === pid && pendente(a) && mesmoDia(new Date(a.inicio), deDiaISO(d)));

  const passoInicial = (): Passo => {
    if (!q.get('at') && !q.get('p')) return 'quem';
    if (r === 'falta') return 'falta';
    if (r === 'reag') return q.get('at') ? 'como' : 'quando';
    if (r === 'desm') return 'como'; // "Cancelou" saiu do app; link antigo abre a sessão.
    if (r === 'apagar') return q.get('at') ? 'apagar' : 'como';
    if (q.get('p') && !carregando && !temSessaoNoDia(q.get('p')!, diaInicial)) return 'quando';
    return 'como';
  };

  const [passo, setPasso] = useState<Passo>(passoInicial);
  const [historia, setHistoria] = useState<Passo[]>([]);
  const [pacienteId, setPacienteId] = useState<string | null>(at?.paciente_id ?? q.get('p'));
  const [dia, setDia] = useState(diaInicial);
  const [horaS, setHora] = useState(at ? hora(at.inicio) : q.get('hora') ?? '');
  const [valor, setValor] = useState('');
  const [trocar, setTrocar] = useState(false);
  const [corrigir, setCorrigir] = useState(false);
  const [modoQuando, setModoQuando] = useState<'agendar' | 'reag'>(r === 'reag' ? 'reag' : 'agendar');
  const [novoDia, setNovoDia] = useState(() =>
    passoInicial() === 'quando' && r !== 'reag' ? diaInicial : diaISO(somarDias(deDiaISO(diaInicial), 7))
  );
  const [novaHora, setNovaHora] = useState(at ? hora(at.inicio) : '');
  const [outros, setOutros] = useState<Dia[]>([]);
  // Dia e horário da sessão marcada, para trocar ali mesmo.
  const [movDia, setMovDia] = useState(at ? diaISO(new Date(at.inicio)) : diaInicial);
  const [movHora, setMovHora] = useState(at ? hora(at.inicio) : '');
  const [tipoS, setTipoS] = useState<Tipo>(at?.tipo ?? 'presencial');
  const [busca, setBusca] = useState('');
  const [feito, setFeito] = useState<{ res: Resultado; texto: string; ultimo: Dia } | null>(null);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const ir = (p: Passo) => {
    setErro(null);
    setHistoria((h) => [...h, passo]);
    setPasso(p);
  };
  const atras = () => {
    setErro(null);
    if (passo === 'salvo' || historia.length === 0) return voltar('hoje');
    setPasso(historia[historia.length - 1]);
    setHistoria((h) => h.slice(0, -1));
  };

  // Quando a sessão chega do banco depois da tela abrir.
  useEffect(() => {
    if (!at) return;
    setPacienteId(at.paciente_id);
    setDia(diaISO(new Date(at.inicio)));
    setHora(hora(at.inicio));
    setNovaHora(hora(at.inicio));
    setNovoDia(diaLivre(diaISO(new Date(at.inicio)), hora(at.inicio), at.id));
    setMovDia(diaISO(new Date(at.inicio)));
    setMovHora(hora(at.inicio));
    setTipoS(at.tipo ?? 'presencial');
  }, [at?.id]); // eslint-disable-line

  // Valor: o da sessão, ou o de sempre da cliente (ou do convênio).
  useEffect(() => {
    if (!pacienteId) return;
    const p = paciente(pacienteId);
    const v = at?.lancamento?.valor ?? at?.valor ?? valorDaCliente(p, convenio(p?.convenio_id), atendimentos);
    setValor(v ? valorCampo(v) : '');
  }, [pacienteId, at?.id]); // eslint-disable-line

  // Sessão marcada dessa cliente nesse dia (para não lançar duas vezes).
  const marcada: Atendimento | null = useMemo(() => {
    if (at) return at;
    if (!pacienteId) return null;
    return atendimentos.find((a) => a.paciente_id === pacienteId && pendente(a) && mesmoDia(new Date(a.inicio), deDiaISO(dia))) ?? null;
  }, [at, pacienteId, dia, atendimentos]);

  useEffect(() => {
    if (marcada && !at) {
      setHora(hora(marcada.inicio));
      setNovaHora(hora(marcada.inicio));
      setMovDia(diaISO(new Date(marcada.inicio)));
      setMovHora(hora(marcada.inicio));
      setTipoS(marcada.tipo ?? 'presencial');
    }
  }, [marcada?.id]); // eslint-disable-line

  // Sessão aberta que já foi lançada: mostra o que foi e só muda com "Corrigir".
  const jaLancada: string | null = !at || pendente(at)
    ? null
    : at.status === 'realizado' ? 'Atendido'
    : at.status === 'falta' ? (at.valor != null ? 'Faltou, cobrada' : 'Faltou, sem cobrança')
    : at.status === 'remarcar' ? (at.remarcadaPara ? `Mudou para ${dataGrupo(new Date(at.remarcadaPara))} às ${hora(at.remarcadaPara)}` : 'Mudou o dia')
    : at.status === 'cancelado' ? 'Cancelou'
    : null;
  const escolhida = pacienteId ? paciente(pacienteId) : undefined;
  const nome = escolhida ? primeiroNome(escolhida.nome) : '';
  const conv = convenio(escolhida?.convenio_id);
  const futuro = deDiaISO(dia) > inicioDoDia(hoje);
  const valorNum = lerValor(valor);

  // Com quem? Quem tem sessão no dia aparece primeiro, com o horário.
  const doDia = atendimentos
    .filter((a) => mesmoDia(new Date(a.inicio), deDiaISO(dia)) && a.status !== 'cancelado')
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  // Busca pelo nome (sem ligar para acento ou maiúscula).
  const semAcento = (t: string) => t.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
  const termo = semAcento(busca.trim());
  const bate = (p: Paciente) => !termo || semAcento(p.nome).includes(termo);
  const primeiras: { p: Paciente; h: string }[] = [];
  doDia.forEach((a) => {
    const p = paciente(a.paciente_id);
    if (p && bate(p) && !primeiras.some((x) => x.p.id === p.id)) primeiras.push({ p, h: hora(a.inicio) });
  });
  const resto = pacientes.filter((p) => p.ativo && bate(p) && !primeiras.some((x) => x.p.id === p.id)).sort((a, b) => a.nome.localeCompare(b.nome));

  function escolher(p: Paciente) {
    setPacienteId(p.id);
    // Sem sessão marcada nesse dia (ou dia no futuro): vai direto para marcar.
    if (futuro || !temSessaoNoDia(p.id, dia)) {
      setModoQuando('agendar');
      setNovoDia(dia);
      setNovaHora(q.get('hora') ?? '');
      ir('quando');
    } else ir('como');
  }

  // Outros dias: uma semana depois do último, no mesmo horário.
  function maisDias(n: number) {
    setOutros((lista) => {
      const nova = [...lista];
      for (let i = 0; i < n; i++) {
        const ultimo = nova.length ? nova[nova.length - 1] : { dia: novoDia, hora: novaHora };
        nova.push({ dia: diaISO(somarDias(deDiaISO(ultimo.dia), 7)), hora: ultimo.hora });
      }
      return nova;
    });
  }
  const mudarOutro = (i: number, campo: keyof Dia, v: string) => setOutros((l) => l.map((o, j) => (j === i ? { ...o, [campo]: v } : o)));
  const tirarOutro = (i: number) => setOutros((l) => l.filter((_, j) => j !== i));
  const jaTem = (d: string, ignorar?: string) =>
    !!pacienteId && atendimentos.some((a) => a.paciente_id === pacienteId && a.id !== ignorar && pendente(a) && mesmoDia(new Date(a.inicio), deDiaISO(d)));

  // Sugestão para "Mudou o dia": uma semana depois, ou o próximo dia livre nesse horário.
  const diaLivre = (d: string, h: string, ignorar: string | null) => {
    for (let n = 7; n < 21; n++) {
      const x = diaISO(somarDias(deDiaISO(d), n));
      if (!quemEstaNoHorario(x, h, ignorar) && !jaTem(x, ignorar ?? undefined)) return x;
    }
    return diaISO(somarDias(deDiaISO(d), 7));
  };

  // Trava de horário: quem já está marcada em cada linha, e linhas repetidas entre si.
  const linhasQuando = [{ dia: novoDia, hora: novaHora, ignorar: marcada?.id ?? null }, ...outros.map((o) => ({ ...o, ignorar: null }))];
  const ocupadoPor = linhasQuando.map((l, i) => {
    const quem = quemEstaNoHorario(l.dia, l.hora, l.ignorar);
    if (quem) return quem.pacienteId === pacienteId ? `${nome} já tem sessão nesse horário.` : `${quem.nome} já está das ${quem.hora} às ${quem.ate}. Escolha outro horário.`;
    if (linhasQuando.some((x, j) => j < i && seEncostam(x, l))) return 'Esse horário encosta em outro da lista. Cada sessão tem 45 minutos.';
    return null;
  });
  const temChoque = ocupadoPor.some(Boolean);

  // Aviso (não trava): a cliente fica com mais de 4 sessões marcadas.
  const jaMarcadas = pacienteId ? marcadasDe(pacienteId, modoQuando === 'reag' ? marcada?.id ?? null : null) : 0;
  const ficaCom = jaMarcadas + linhasQuando.length;
  const avisoMuitas =
    ficaCom > TAMANHO_PACOTE && (modoQuando === 'agendar' || outros.length > 0)
      ? jaMarcadas >= TAMANHO_PACOTE
        ? `${nome} já tem ${jaMarcadas} sessões marcadas.`
        : `Com estas, ${nome} fica com ${ficaCom} sessões marcadas.`
      : null;

  async function salvar(res: Resultado, cobrar = true) {
    setErro(null);
    if (!pacienteId) return setErro('Escolha a pessoa.');
    const precisaValor = res === 'ok' || (res === 'falta' && cobrar);
    // Sessão marcada: Atendido e Faltou usam o dia e o horário que estão à vista no cartão.
    const diaUso = podeMudar ? movDia : dia;
    const horaUso = podeMudar ? movHora : horaS;
    if (res !== 'agendar' && !horaOk(horaUso)) {
      setTrocar(true);
      if (passo !== 'como') setPasso('como');
      return setErro('Falta o horário da sessão.');
    }
    if (precisaValor && (valorNum === null || !Number.isFinite(valorNum) || valorNum < 0)) {
      setTrocar(true);
      if (passo !== 'como') setPasso('como');
      return setErro('Falta o valor da sessão.');
    }
    if ((res === 'agendar' || res === 'reag') && !horaOk(novaHora)) return setErro('Escolha o horário.');
    if (outros.some((o) => !horaOk(o.hora))) return setErro('Escolha o horário de cada dia.');
    setSalvando(true);
    try {
      const agendar = res === 'agendar';
      await lancar(repo, {
        atendimento: agendar ? null : marcada,
        pacienteId,
        convenioId: escolhida?.convenio_id ?? null,
        dia: agendar ? novoDia : diaUso,
        hora: agendar ? novaHora : horaUso,
        valor: precisaValor ? valorNum : null,
        resultado: res,
        cobrarFalta: cobrar,
        novoDia,
        novaHora,
        outrosDias: agendar || res === 'reag' ? outros : [],
        // Sessão já marcada sendo lançada fica como era; marcar, mudar o dia ou lançar sem marcação usa a escolha.
        tipo: marcada && !agendar && res !== 'reag' ? undefined : tipoS
      });
      await recarregar();
      const todos = res === 'agendar' || res === 'reag' ? [{ dia: novoDia, hora: novaHora }, ...outros] : [];
      const ultimo = todos.length ? todos[todos.length - 1] : { dia: diaUso, hora: horaUso };
      const textos: Record<Resultado, string> = {
        ok: `Sessão de ${nome} atendida.`,
        falta: cobrar ? `Falta de ${nome}, cobrada.` : `Falta de ${nome}, sem cobrança.`,
        desm: `Sessão de ${nome} cancelada.`,
        reag: `Sessão de ${nome} mudou para ${quandoTxt(novoDia, novaHora)}.`,
        agendar: (todos.length > 1 ? `${todos.length} sessões de ${nome} marcadas` : `Sessão de ${nome} marcada para ${quandoTxt(novoDia, novaHora)}`) + (tipoS === 'online' ? ', online.' : '.')
      };
      if (todos.length > 1 && res === 'reag') textos.reag += ` E mais ${todos.length - 1} marcadas.`;
      setFeito({ res, texto: textos[res], ultimo });
      setOutros([]);
      setHistoria([]);
      setPasso('salvo');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setSalvando(false);
    }
  }

  // Dia ou horário que já passou, sem sessão marcada: o normal é lançar como atendido.
  const novoEHoje = mesmoDia(deDiaISO(novoDia), hoje);
  const passadoSemSessao =
    modoQuando === 'agendar' && !marcada && !feito && !!pacienteId && outros.length === 0 &&
    (deDiaISO(novoDia).getTime() < inicioDoDia(hoje).getTime() || (novoEHoje && horaOk(novaHora) && juntarDataHora(novoDia, novaHora).getTime() < Date.now()));
  // Aviso de Atenção antes de salvar uma sessão de hoje ou de um dia que já passou.
  const [atencao, setAtencao] = useState<null | 'ok' | 'marcar'>(null);
  const precisaAtencao =
    modoQuando === 'agendar' && [novoDia, ...outros.map((o) => o.dia)].some((d) => deDiaISO(d).getTime() <= inicioDoDia(hoje).getTime());
  const [lancarOk, setLancarOk] = useState(false);
  function lancarAtendidoNoDia() {
    if (!horaOk(novaHora || horaS)) return setErro('Escolha o horário.');
    setDia(novoDia);
    setHora(novaHora || horaS);
    setLancarOk(true);
  }
  useEffect(() => {
    if (lancarOk && dia === novoDia) {
      setLancarOk(false);
      salvar('ok');
    }
  }, [lancarOk, dia, horaS]); // eslint-disable-line

  // Próxima semana com o horário livre (pula semanas já ocupadas, até 8).
  function proximaLivre(base: { dia: string; hora: string }): string {
    let d = somarDias(deDiaISO(base.dia), 7);
    for (let i = 0; i < 8 && quemEstaNoHorario(diaISO(d), base.hora); i++) d = somarDias(d, 7);
    return diaISO(d);
  }

  // Base da próxima: a sessão mais adiante da cliente (a lançada agora ou uma já marcada depois dela).
  function baseDaProxima(ultimo: { dia: string; hora: string }): { dia: string; hora: string } {
    let base = ultimo;
    let fim = juntarDataHora(ultimo.dia, ultimo.hora).getTime();
    for (const a of atendimentos) {
      if (a.paciente_id !== pacienteId || !pendente(a)) continue;
      const t = new Date(a.inicio).getTime();
      if (t > fim) { fim = t; base = { dia: diaISO(new Date(a.inicio)), hora: hora(a.inicio) }; }
    }
    return base;
  }

  function marcarProxima() {
    const base = baseDaProxima(feito?.ultimo ?? { dia, hora: horaS });
    setModoQuando('agendar');
    setNovoDia(proximaLivre(base));
    setNovaHora(base.hora);
    setOutros([]);
    setPasso('quando');
  }

  // Pacote da cliente agora (depois de salvar).
  let pacoteTxt = '';
  if (escolhida && !conv && feito && ['ok', 'falta'].includes(feito.res)) {
    const aberto = cobrancas.find((c) => c.paciente_id === escolhida.id && c.tipo === 'pacote' && !c.fechada);
    const pronto = cobrancas.find((c) => c.paciente_id === escolhida.id && c.tipo === 'pacote' && paraReceber(c));
    if (aberto) pacoteTxt = `${nome} já fez ${aberto.sessoes.length} de ${TAMANHO_PACOTE} sessões.`;
    else if (pronto) pacoteTxt = `${nome} fez as ${TAMANHO_PACOTE} sessões! Já pode receber ${brl(pronto.valor)}.`;
  }

  // Sessão marcada que ainda não começou: só dá para mudar o dia.
  const aindaVai = !!marcada && pendente(marcada) && new Date(marcada.inicio).getTime() - 15 * 60000 > Date.now();

  // Sessão marcada e ainda não lançada: dia e horário ficam à vista para trocar.
  const podeMudar = !!marcada && pendente(marcada) && !jaLancada;
  const mudou = podeMudar && (movDia !== diaISO(new Date(marcada!.inicio)) || movHora !== hora(marcada!.inicio));
  const choqueMov = podeMudar && mudou && horaOk(movHora) ? quemEstaNoHorario(movDia, movHora, marcada!.id) : null;
  const avisoMov = choqueMov
    ? choqueMov.pacienteId === pacienteId ? `${nome} já tem sessão nesse horário.` : `${choqueMov.nome} já está das ${choqueMov.hora} às ${choqueMov.ate}. Escolha outro horário.`
    : null;

  async function salvarMudanca() {
    if (!marcada) return;
    setErro(null);
    if (!horaOk(movHora)) return setErro('Escolha o horário.');
    setSalvando(true);
    try {
      await mudarHorario(repo, marcada, movDia, movHora);
      await recarregar();
      setFeito({ res: 'reag', texto: `Sessão de ${nome} mudou para ${quandoTxt(movDia, movHora)}.`, ultimo: { dia: movDia, hora: movHora } });
      setHistoria([]);
      setPasso('salvo');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
    } finally {
      setSalvando(false);
    }
  }

  async function apagarSessao() {
    if (!at) return;
    setSalvando(true);
    setErro(null);
    try {
      await repo.excluirAtendimento(at.id);
      voltar('hoje');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui apagar a sessão.');
    } finally {
      setSalvando(false);
    }
  }

  if (q.get('at') && !at && carregando) return <main className="tela"><div className="vazio">Carregando…</div></main>;

  const titulo: Record<Passo, string> = {
    quem: 'Com quem?',
    como: aindaVai ? 'Sessão marcada' : 'Como foi?',
    falta: 'Cobrar a falta?',
    quando: modoQuando === 'reag' ? 'Para quando?' : passadoSemSessao ? 'Lançar' : 'Agendar',
    cancelar: 'Cancelar a sessão?',
    apagar: 'Apagar esta sessão?',
    salvo: 'Salvo!'
  };
  const sub: Partial<Record<Passo, string>> = {
    como: escolhida?.nome,
    falta: `${nome} faltou`,
    quando: modoQuando === 'reag' ? `Nova data para ${nome}` : passadoSemSessao ? (novoEHoje ? `Sessão de ${nome} hoje, num horário que já passou.` : `Sessão de ${nome} num dia que já passou.`) : `Sessões de ${nome}. Pode marcar vários dias.`,
    cancelar: escolhida ? `${nome} · ${quandoTxt(dia, horaS)}` : '',
    apagar: at ? `${nome} · ${quandoTxt(diaISO(new Date(at.inicio)), hora(at.inicio))}` : ''
  };

  return (
    <main className="tela passo-a-passo">
      <header className="linha" style={{ gap: 10 }}>
        <button type="button" className="voltar press" aria-label="Voltar" onClick={atras}>
          <IcVoltar />
        </button>
      </header>
      <div className="coluna" style={{ gap: 4 }}>
        <h1 className="pergunta">{titulo[passo]}</h1>
        {sub[passo] && <p className="pergunta-sub">{sub[passo]}</p>}
      </div>

      {passo === 'quem' && (
        <section className="coluna" style={{ gap: 12 }}>
          <input className="busca" type="search" placeholder="Buscar pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar cliente pelo nome" />
          {termo && primeiras.length === 0 && resto.length === 0 && <p className="vazio">Ninguém com esse nome. Toque em Nova pessoa para cadastrar.</p>}
          {primeiras.map(({ p, h }) => (
            <button key={p.id} type="button" className="grande-btn press" onClick={() => escolher(p)}>
              <span>{p.nome}</span>
              <small>{h}</small>
            </button>
          ))}
          {primeiras.length > 0 && resto.length > 0 && <h2 className="rotulo" style={{ marginTop: 8 }}>Outras pessoas</h2>}
          {resto.map((p) => (
            <button key={p.id} type="button" className="grande-btn press" onClick={() => escolher(p)}>
              <span>{p.nome}</span>
            </button>
          ))}
          <button type="button" className="grande-btn press txt-roxo" onClick={() => setCriando(true)}>
            <span>+ Nova pessoa</span>
          </button>
        </section>
      )}

      {passo === 'como' && (
        <section className="coluna" style={{ gap: 12 }}>
          {at && atrasada(at) && (
            <div className="aviso-atrasado" role="status">
              <strong>Lançamento atrasado</strong>
              <span className="detalhe">Essa sessão já passou e ainda não foi lançada. Escolha Atendido ou Faltou.</span>
            </div>
          )}
          {podeMudar && (
            <div className="mudar-card">
              <strong>Dia e horário</strong>
              <div className="dois" style={{ gap: 10 }}>
                <label className="campo">
                  Dia
                  <input type="date" value={movDia} onChange={(e) => e.target.value && setMovDia(e.target.value)} />
                </label>
                <label className="campo">
                  Horário
                  <input type="time" value={movHora} onChange={(e) => setMovHora(e.target.value)} />
                </label>
              </div>
              <p className="detalhe" style={{ margin: 0 }}>{diaEmPalavras(movDia)}{movHora ? ` · ${movHora}` : ''}</p>
              <TipoEscolha
                valor={tipoS}
                desligado={salvando}
                mudar={async (t) => {
                  if (!marcada || t === tipoS) return;
                  setTipoS(t);
                  setSalvando(true);
                  setErro(null);
                  try {
                    await mudarTipo(repo, marcada, t);
                  } catch (e) {
                    setTipoS(marcada.tipo ?? 'presencial');
                    setErro(e instanceof Error ? e.message : 'Não consegui salvar.');
                  } finally {
                    setSalvando(false);
                  }
                }}
              />
              {avisoMov && <p className="detalhe txt-erro" style={{ margin: 0 }}>{avisoMov}</p>}
              {mudou ? (
                <button type="button" className="grande-btn roxo press" disabled={salvando || !!avisoMov || !horaOk(movHora)} onClick={salvarMudanca}>
                  <span>Salvar novo dia e horário</span>
                </button>
              ) : (
                <p className="detalhe" style={{ margin: 0 }}>Para mudar, troque o dia ou o horário acima.</p>
              )}
            </div>
          )}

          {podeMudar ? (
            !aindaVai && (
              trocar || !valor ? (
                <label className="campo">
                  Valor (R$)
                  <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="180" />
                </label>
              ) : (
                <p className="resumo-linha" style={{ marginTop: 0 }}>
                  Valor: {brl(valorNum !== null && Number.isFinite(valorNum) ? valorNum : 0)}{' '}
                  <button type="button" className="link-roxo" onClick={() => setTrocar(true)}>Trocar</button>
                </p>
              )
            )
          ) : trocar || !horaOk(horaS) || !valor ? (
            <div className="tres campos-sessao" style={{ gap: 10 }}>
              <label className="campo">
                Dia
                <input type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} />
              </label>
              <label className="campo">
                Horário
                <input type="time" value={horaS} onChange={(e) => setHora(e.target.value)} />
              </label>
              <label className="campo">
                Valor (R$)
                <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="180" />
              </label>
            </div>
          ) : (
            <p className="resumo-linha" style={{ marginTop: 0 }}>
              {mesmoDia(deDiaISO(dia), hoje) ? 'Hoje' : dataGrupo(deDiaISO(dia))} · {horaS} · {brl(valorNum !== null && Number.isFinite(valorNum) ? valorNum : 0)}{' '}
              <button type="button" className="link-roxo" onClick={() => setTrocar(true)}>Trocar</button>
            </p>
          )}

          {jaLancada && !corrigir ? (
            <>
              <div className="aviso-pacote" role="status">
                <span style={{ fontSize: 22 }}>✓</span>
                <div>
                  <strong>Já lançada: {jaLancada}</strong>
                  <div className="detalhe">Se lançou errado, toque em Corrigir.</div>
                </div>
              </div>
              <button type="button" className="grande-btn press txt-roxo" onClick={() => setCorrigir(true)}>
                <span>Corrigir</span>
              </button>
            </>
          ) : (
            <>
              {aindaVai ? (
                <p className="detalhe" role="note">Atendido e Faltou aparecem perto do horário.</p>
              ) : (
              <button type="button" className="grande-btn verde press" disabled={salvando} onClick={() => salvar('ok')}>
                <span>Atendido</span>
                <i className="bola">✓</i>
              </button>
              )}
              {marcada && !aindaVai && (
                <button type="button" className="grande-btn vermelho press" disabled={salvando} onClick={() => ir('falta')}>
                  <span>Faltou</span>
                  <i className="bola">!</i>
                </button>
              )}
              {marcada && !podeMudar && (marcada.status === 'realizado' || marcada.status === 'falta') && (
                <button type="button" className="grande-btn press" onClick={() => { setModoQuando('reag'); setNovoDia(diaLivre(dia, horaS, marcada?.id ?? null)); setNovaHora(horaS); setOutros([]); ir('quando'); }}>
                  <span>Mudou o dia</span>
                  <i className="bola cinza">→</i>
                </button>
              )}
            </>
          )}

          {at && (
            <button type="button" className="grande-btn press txt-erro" style={{ marginTop: 6 }} onClick={() => ir('apagar')}>
              <span>Lançou por engano? Apagar</span>
              <i className="bola vermelha">×</i>
            </button>
          )}
        </section>
      )}

      {passo === 'apagar' && at && (
        <section className="coluna" style={{ gap: 12 }}>
          <p className="detalhe" style={{ margin: 0 }}>
            A sessão sai da agenda, do histórico e dos valores, como se nunca tivesse sido lançada. Não dá para desfazer.
          </p>
          <button type="button" className="grande-btn vermelho press" disabled={salvando} onClick={apagarSessao}>
            <span>Sim, apagar</span>
          </button>
          <button type="button" className="grande-btn press" onClick={atras}>
            <span>Não, voltar</span>
          </button>
        </section>
      )}

      {passo === 'falta' && (
        <section className="coluna" style={{ gap: 12 }}>
          <button type="button" className="grande-btn roxo press" disabled={salvando} onClick={() => salvar('falta', true)}>
            <span>Sim, cobrar</span>
          </button>
          <button type="button" className="grande-btn press" disabled={salvando} onClick={() => salvar('falta', false)}>
            <span>Não cobrar</span>
          </button>
        </section>
      )}

      {passo === 'cancelar' && (
        <section className="coluna" style={{ gap: 12 }}>
          <button type="button" className="grande-btn vermelho press" disabled={salvando} onClick={() => salvar('desm')}>
            <span>Sim, cancelou</span>
          </button>
          <button type="button" className="grande-btn press" onClick={atras}>
            <span>Não, voltar</span>
          </button>
        </section>
      )}

      {passo === 'quando' && (
        <section className="coluna" style={{ gap: 12 }}>
          <div className="dois" style={{ gap: 10 }}>
            <label className="campo">
              Dia
              <input type="date" value={novoDia} onChange={(e) => e.target.value && setNovoDia(e.target.value)} />
            </label>
            <label className="campo">
              Horário
              <input type="time" value={novaHora} onChange={(e) => { setNovaHora(e.target.value); if (horaOk(e.target.value) && erro === 'Escolha o horário.') setErro(null); }} />
            </label>
          </div>
          <p className="resumo-linha" style={{ margin: 0 }}>{diaEmPalavras(novoDia)}{novaHora ? ` · ${novaHora}` : ''}</p>
          <TipoEscolha valor={tipoS} mudar={setTipoS} />
          {ocupadoPor[0] ? <p className="detalhe txt-erro">{ocupadoPor[0]}</p> : jaTem(novoDia, marcada?.id) && <p className="detalhe txt-erro">{nome} já tem sessão nesse dia.</p>}

          {modoQuando === 'agendar' && outros.map((o, i) => (
            <div key={i} className="coluna" style={{ gap: 4 }}>
              <div className="outro-dia">
                <label className="campo">
                  Dia
                  <input type="date" value={o.dia} onChange={(e) => e.target.value && mudarOutro(i, 'dia', e.target.value)} />
                </label>
                <label className="campo">
                  Horário
                  <input type="time" value={o.hora} onChange={(e) => mudarOutro(i, 'hora', e.target.value)} />
                </label>
                <button type="button" className="redondo press" aria-label="Tirar este dia" onClick={() => tirarOutro(i)}>×</button>
              </div>
              {ocupadoPor[i + 1] ? <p className="detalhe txt-erro">{ocupadoPor[i + 1]}</p> : (jaTem(o.dia) || o.dia === novoDia || outros.some((x, j) => j < i && x.dia === o.dia)) && (
                <p className="detalhe txt-erro">{nome} já tem sessão nesse dia.</p>
              )}
            </div>
          ))}

          {modoQuando === 'agendar' && (
            <div className="dois" style={{ gap: 8 }}>
              <button type="button" className="chip press" onClick={() => maisDias(1)}>+ Adicionar dia</button>
              {linhasQuando.length < TAMANHO_PACOTE && (
                <button type="button" className="chip press" onClick={() => maisDias(TAMANHO_PACOTE - linhasQuando.length)}>+ {TAMANHO_PACOTE} semanas seguidas</button>
              )}
            </div>
          )}

          {avisoMuitas && !temChoque && (
            <div className="aviso-pacote" role="status">
              <span style={{ fontSize: 22 }}>⚠️</span>
              <div>
                <strong>{avisoMuitas}</strong>
                <div className="detalhe">Se quiser, pode marcar mesmo assim.</div>
              </div>
            </div>
          )}

          {passadoSemSessao && (
            <button type="button" className="grande-btn roxo empilhado press" disabled={salvando || temChoque} onClick={() => (precisaAtencao ? setAtencao('ok') : lancarAtendidoNoDia())} style={{ marginTop: 8 }}>
              <span>{temChoque ? 'Horário ocupado' : salvando ? 'Salvando…' : 'Atendido'}</span>
              <small>{temChoque ? 'Troque o horário acima para lançar' : `Lançar a sessão de ${quandoTxt(novoDia, novaHora || horaS)} como feita`}</small>
            </button>
          )}

          <button type="button" className={passadoSemSessao ? 'grande-btn press' : 'grande-btn roxo press'} disabled={salvando || temChoque} onClick={() => (precisaAtencao ? setAtencao('marcar') : salvar(modoQuando))} style={{ marginTop: 8 }}>
            <span>{temChoque && !passadoSemSessao ? 'Troque o horário ocupado' : salvando ? 'Salvando…' : avisoMuitas ? 'Marcar mesmo assim' : outros.length ? `Marcar ${outros.length + 1} sessões` : passadoSemSessao ? 'Só marcar, sem lançar' : 'Marcar'}</span>
          </button>

          {atencao && (
            <div className="folha-fundo" onClick={() => setAtencao(null)}>
              <div className="folha" role="alertdialog" aria-modal="true" aria-label="Atenção" onClick={(e) => e.stopPropagation()}>
                <h2 className="titulo-m atencao-tit">⚠️ Atenção</h2>
                <p className="sub" style={{ margin: 0 }}>
                  {novoEHoje
                    ? `Você está lançando uma sessão de hoje: ${quandoTxt(novoDia, novaHora || horaS)}.`
                    : deDiaISO(novoDia).getTime() < inicioDoDia(hoje).getTime()
                      ? `Você está lançando uma sessão num dia que já passou: ${quandoTxt(novoDia, novaHora || horaS)}.`
                      : 'Um dos dias da lista é hoje ou já passou.'}
                </p>
                <p className="sub" style={{ margin: 0 }}>
                  {atencao === 'ok' ? `A sessão de ${nome} vai entrar como atendida.` : `A sessão de ${nome} vai ficar marcada, sem lançar.`} Confira antes de continuar.
                </p>
                <button
                  type="button"
                  className="btn prim press"
                  disabled={salvando}
                  onClick={() => {
                    const acao = atencao;
                    setAtencao(null);
                    if (acao === 'ok') lancarAtendidoNoDia();
                    else void salvar(modoQuando);
                  }}
                >
                  Confirmar
                </button>
                <button type="button" className="btn claro press" onClick={() => setAtencao(null)}>
                  Voltar
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {passo === 'salvo' && feito && (
        <section className="coluna" style={{ gap: 14, alignItems: 'stretch' }}>
          <div className="feito-icone">✓</div>
          <p className="feito-txt">{feito.texto}</p>
          {pacoteTxt && <p className="feito-pacote">{pacoteTxt}</p>}
          {feito.res === 'ok' && (
            <button type="button" className="grande-btn roxo empilhado press" onClick={marcarProxima} style={{ marginTop: 10 }}>
              <span>Marcar a próxima</span>
              <small>{(() => { const b = baseDaProxima(feito.ultimo); return quandoTxt(proximaLivre(b), b.hora); })()}</small>
            </button>
          )}
          <button type="button" className="grande-btn press" onClick={() => voltar('hoje')}>
            <span>Pronto, voltar</span>
          </button>
        </section>
      )}

      {erro && <p className="erro-msg" role="alert">{erro}</p>}

      {criando && (
        <NovaCliente
          comAgenda
          fechar={() => setCriando(false)}
          criada={(p, marcadas) => {
            setCriando(false);
            if (!marcadas.length) return escolher(p);
            // Cadastrou e já marcou os dias: vai direto para "Salvo!".
            setPacienteId(p.id);
            const n = primeiroNome(p.nome);
            const ultimo = marcadas[marcadas.length - 1];
            setFeito({
              res: 'agendar',
              texto: marcadas.length > 1 ? `Cadastro de ${n} salvo, com ${marcadas.length} sessões marcadas.` : `Cadastro de ${n} salvo, com sessão marcada para ${quandoTxt(ultimo.dia, ultimo.hora)}.`,
              ultimo
            });
            setHistoria([]);
            setPasso('salvo');
          }}
        />
      )}
    </main>
  );
}
