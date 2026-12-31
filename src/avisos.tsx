import { useEffect, useState } from 'react';
import type { Repo } from './data/types';

// Avisos no celular (notificações). A psicóloga liga uma vez; o servidor manda nos horários certos.
type Estado = 'carregando' | 'escondido' | 'pedir' | 'bloqueado' | 'ligando' | 'ligado';

const suporta = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function bytes(base64: string): Uint8Array {
  const b = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

async function inscrever(repo: Repo, pedir: boolean): Promise<boolean> {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    if (!pedir) return false;
    const chave = await repo.chaveAvisos?.();
    if (!chave) throw new Error('Os avisos ainda não estão prontos no servidor.');
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) as BufferSource });
  }
  const j = sub.toJSON();
  if (!j.endpoint || !j.keys?.p256dh || !j.keys?.auth) throw new Error('O celular não aceitou os avisos.');
  await repo.guardarAvisos?.({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
  return true;
}

export function LigarAvisos({ repo }: { repo: Repo }) {
  const [estado, setEstado] = useState<Estado>('carregando');
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (repo.demo || !suporta() || !repo.guardarAvisos) return setEstado('escondido');
    if (Notification.permission === 'denied') return setEstado('bloqueado');
    if (Notification.permission !== 'granted') return setEstado('pedir');
    // Já aceitou: confere que o servidor tem este celular guardado.
    inscrever(repo, false)
      .then((ok) => setEstado(ok ? 'escondido' : 'pedir'))
      .catch(() => setEstado('pedir'));
  }, [repo]);

  async function ligar() {
    setErro(null);
    setEstado('ligando');
    try {
      const p = await Notification.requestPermission();
      if (p !== 'granted') return setEstado(p === 'denied' ? 'bloqueado' : 'pedir');
      await inscrever(repo, true);
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('Avisos ligados', { body: 'Você vai receber os avisos da agenda aqui.', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'teste' });
      setEstado('ligado');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui ligar os avisos.');
      setEstado('pedir');
    }
  }

  if (estado === 'carregando' || estado === 'escondido') return null;
  if (estado === 'ligado')
    return (
      <div className="aviso-pacote" role="status">
        <span style={{ fontSize: 22 }}>🔔</span>
        <span className="cresce"><strong>Avisos ligados.</strong></span>
      </div>
    );
  if (estado === 'bloqueado')
    return (
      <div className="aviso-pacote" role="status">
        <span style={{ fontSize: 22 }}>🔕</span>
        <span className="cresce coluna" style={{ gap: 2 }}>
          <strong>Os avisos estão bloqueados</strong>
          <span className="detalhe">No celular, segure o ícone do app, toque em Informações do app, depois em Notificações, e ligue.</span>
        </span>
      </div>
    );
  return (
    <button type="button" className="aviso-pacote press" onClick={ligar} disabled={estado === 'ligando'}>
      <span style={{ fontSize: 22 }}>🔔</span>
      <span className="cresce coluna" style={{ gap: 2 }}>
        <strong>{estado === 'ligando' ? 'Ligando…' : 'Ligar avisos no celular'}</strong>
        <span className="detalhe">1 hora antes de cada sessão, a agenda às 7h, pacote fechado e sessão sem lançar às 20h.</span>
        {erro && <span className="detalhe txt-erro">{erro}</span>}
      </span>
    </button>
  );
}
