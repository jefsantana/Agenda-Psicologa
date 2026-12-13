const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
export const IcHoje = () => (<svg width="24" height="24" viewBox="0 0 24 24" {...P}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>);
export const IcClientes = () => (<svg width="24" height="24" viewBox="0 0 24 24" {...P}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7" /><path d="M18 14.3c2.1.7 3.5 2.6 3.5 5.7" /></svg>);
export const IcReceb = () => (<svg width="24" height="24" viewBox="0 0 24 24" {...P}><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M3 10h18" /><circle cx="16.5" cy="15" r="1.2" /></svg>);
export const IcAgenda = () => (<svg width="24" height="24" viewBox="0 0 24 24" {...P}><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17" /><path d="M8 3v4M16 3v4" /></svg>);
export const IcMes = () => (<svg width="24" height="24" viewBox="0 0 24 24" {...P}><path d="M5 20V11" /><path d="M12 20V5" /><path d="M19 20v-6" /></svg>);
export const IcMais = ({ t = 20 }: { t?: number }) => (<svg width={t} height={t} viewBox="0 0 24 24" {...P} strokeWidth={2.5}><path d="M12 5v14M5 12h14" /></svg>);
export const IcVoltar = () => (<svg width="24" height="24" viewBox="0 0 24 24" {...P} strokeWidth={2.2}><path d="M15 5l-7 7 7 7" /></svg>);
export const IcEsq = () => (<svg width="18" height="18" viewBox="0 0 24 24" {...P}><path d="M15 6l-6 6 6 6" /></svg>);
export const IcDir = () => (<svg width="18" height="18" viewBox="0 0 24 24" {...P}><path d="M9 6l6 6-6 6" /></svg>);
export const IcCheck = () => (<svg width="16" height="16" viewBox="0 0 24 24" {...P} strokeWidth={3}><path d="M5 12l5 5 9-10" /></svg>);
export const IcZap = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.7-1.2 2.2 2.2 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z" /></svg>
);
