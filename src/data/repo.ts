import { criarDemoRepo } from './demoRepo';
import { criarSupabaseRepo } from './supabaseRepo';
import type { Repo } from './types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const chave = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

/** Demonstração só quando pedida (VITE_DEMO=1) ou no computador sem .env.local. */
const demo = import.meta.env.VITE_DEMO === '1' || (import.meta.env.DEV && (!url || !chave));

/** Versão publicada sem as chaves: o app avisa em vez de abrir com dados de exemplo. */
export const semConfiguracao = !demo && (!url || !chave);

export const repo: Repo | null = demo
  ? criarDemoRepo()
  : semConfiguracao
    ? null
    : criarSupabaseRepo(url!, chave!);
