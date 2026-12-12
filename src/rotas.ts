import { useEffect, useState } from 'react';

export interface Rota {
  nome: string;
  id?: string;
  q: URLSearchParams;
}

function ler(): Rota {
  const h = location.hash.replace(/^#\/?/, '');
  const [caminho, busca] = h.split('?');
  const partes = caminho.split('/').filter(Boolean);
  return { nome: partes[0] || 'hoje', id: partes[1], q: new URLSearchParams(busca ?? '') };
}

export function useRota(): Rota {
  const [r, setR] = useState(ler);
  useEffect(() => {
    const f = () => {
      setR(ler());
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}

let passos = 0;

export function ir(caminho: string) {
  passos++;
  location.hash = '#/' + caminho.replace(/^\//, '');
}

/** Volta para a tela anterior; se o app abriu direto nesta tela, vai para o padrão. */
export function voltar(padrao = 'hoje') {
  if (passos > 0) {
    passos--;
    history.back();
  } else {
    location.replace('#/' + padrao);
  }
}
