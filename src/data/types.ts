export type Status =
  | 'agendado'
  | 'aguardando'
  | 'confirmado'
  | 'remarcar'
  | 'realizado'
  | 'falta'
  | 'cancelado';

export interface Paciente {
  id: string;
  nome: string;
  telefone: string | null;
  /** Vazio = particular (pacote de 4 sessões). Preenchido = convênio. */
  convenio_id: string | null;
  ativo: boolean;
  created_at?: string;
  /** Valor de cada sessão dessa cliente (pacote particular = 4 × valor). */
  valor_sessao?: number | null;
}

export interface Convenio {
  id: string;
  nome: string;
  ativo: boolean;
  valor_sessao: number | null;
  /** Dias até o convênio pagar a sessão. */
  prazo_repasse_dias: number | null;
}

export interface Lancamento {
  id: string;
  atendimento_id: string;
  valor: number;
  vencimento: string;
  pago_em: string | null;
  forma: string | null;
}

export interface Atendimento {
  id: string;
  paciente_id: string;
  inicio: string;
  fim: string;
  tipo: 'presencial' | 'online';
  status: Status;
  valor: number | null;
  convenio_id: string | null;
  created_at: string;
  lancamento: Lancamento | null;
  /** Se a sessão foi reagendada: o novo dia e horário (ISO). */
  remarcadaPara?: string | null;
}

export interface SalvarAtendimento {
  id: string | null;
  paciente_id: string;
  inicio: string;
  fim: string;
  tipo: 'presencial' | 'online';
  valor: number | null;
  status: Status;
  convenio_id?: string | null;
}

export interface Perfil {
  nome: string;
}

/** O que o app precisa do banco. Há duas versões: Supabase e demonstração (dados fictícios). */
export interface Repo {
  demo: boolean;
  usuarioAtual(): Promise<string | null>;
  entrar(email: string, senha: string): Promise<void>;
  /** Cria a conta. Devolve true se já entrou; false se precisa confirmar o e-mail. A conta nova só vê dados depois de liberada. */
  cadastrar(email: string, senha: string): Promise<boolean>;
  sair(): Promise<void>;
  /** Manda o e-mail com o link para criar uma senha nova. */
  pedirNovaSenha(email: string): Promise<void>;
  /** Troca a senha da conta que está logada (inclusive pelo link de recuperação). */
  definirSenha(senha: string): Promise<void>;
  /** O que veio no link do e-mail ao abrir o app: recuperação de senha, link vencido ou nada. */
  linkDoEmail(): 'recuperacao' | 'vencido' | null;
  /** Marca que o aviso do link já foi tratado. */
  limparLink(): void;
  aoMudarLogin(cb: () => void): () => void;
  perfil(): Promise<Perfil | null>;
  listarPacientes(): Promise<Paciente[]>;
  salvarPaciente(p: { id?: string; nome: string; convenio_id: string | null; valor_sessao?: number | null }): Promise<Paciente>;
  /** Apaga a cliente e todas as sessões e cobranças dela. Não dá para desfazer. */
  excluirPaciente(id: string): Promise<void>;
  /** Arquiva (sai da lista principal, histórico fica) ou desarquiva a cliente. */
  arquivarPaciente(id: string, arquivar: boolean): Promise<void>;
  /** Apaga uma sessão lançada por engano, com o valor e o pagamento dela. Não fica no histórico. */
  excluirAtendimento(id: string): Promise<void>;
  listarConvenios(): Promise<Convenio[]>;
  salvarConvenio(c: { id?: string; nome: string; valor_sessao: number | null; prazo_repasse_dias: number | null }): Promise<Convenio>;
  /** Tira o convênio da lista (fica guardado no histórico das sessões antigas). */
  removerConvenio(id: string): Promise<void>;
  listarAtendimentos(de: string, ate: string): Promise<Atendimento[]>;
  salvarAtendimento(a: SalvarAtendimento): Promise<string>;
  /** Confere no banco se os horários estão livres. Dá erro dizendo quem já está lá. */
  checarHorarios?(horarios: { inicio: Date; ignorar?: string | null }[]): Promise<void>;
  /** Guarda de onde para onde a sessão foi reagendada (aparece no histórico da cliente). */
  registrarRemarcacao?(r: { de: string; para: string; deInicio: string; paraInicio: string }): Promise<void>;
  marcarPagamento(atendimentoId: string, pagoEm: string | null, forma: string | null): Promise<void>;
  /** Chave pública para ligar os avisos no celular. */
  chaveAvisos?(): Promise<string | null>;
  /** Guarda o celular que aceitou receber avisos. */
  guardarAvisos?(inscricao: { endpoint: string; p256dh: string; auth: string }): Promise<void>;
}
