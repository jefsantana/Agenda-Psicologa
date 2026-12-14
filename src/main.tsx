import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilo.css';

// Ao tocar num aviso com o app já aberto, vai para a tela do aviso.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    const abrir = e.data && e.data.abrir;
    if (typeof abrir === 'string' && abrir.startsWith('#/')) location.hash = abrir.slice(1);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
