import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Cópia de exemplo do app, publicada em /demo: dados fictícios só no navegador,
// sem banco e sem instalar no celular (sem PWA). Gerada com VITE_DEMO=1.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist/demo', emptyOutDir: true }
});
