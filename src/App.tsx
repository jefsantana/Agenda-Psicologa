import { useCallback, useEffect, useState } from 'react';
import { repo, semConfiguracao } from './data/repo';
import type { Perfil, Repo } from './data/types';
import { useRota } from './rotas';
import { DadosProvider } from './store';
import { Agenda } from './screens/Agenda';
import { Clientes } from './screens/Clientes';
import { Historico } from './screens/Historico';
import { Hoje } from './screens/Hoje';
import { Lancar } from './screens/Lancar';
import { Recebimentos } from './screens/Recebimentos';
import { Resumo } from './screens/Resumo';

function Logo() {
  return <img className="logo" src="./icon-192.png" alt="" width={72} height={72} />;
}

function Aviso({ titulo, texto, acao }: { titulo: string; texto: string; acao?: { rotulo: string; fazer: () => void } }) {
  return (
    <main className="login">
      <Logo />
      <h1 className="titulo-m">{titulo}</h1>
      <p className="sub">{texto}</p>
      {acao && (
        <button type="button" className="btn claro press" onClick={acao.fazer}>
          {acao.rotulo}
        </button>
      )}
    </main>
  );
}

function Entrar({ repo }: { repo: Repo }) {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [indo, setIndo] = useState(false);
  const criar = modo === 'criar';

  function trocar() {
    setModo(criar ? 'entrar' : 'criar');
    setErro(null);
    setAviso(null);
    setSenha('');
    setSenha2('');
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    if (criar) {
      if (senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.');
      if (senha !== senha2) return setErro('As duas senhas não são iguais.');
    }
    setIndo(true);
    try {
      if (criar) {
        const entrou = await repo.cadastrar(email.trim(), senha);
        if (!entrou) {
          setAviso('Conta criada. Abra o e-mail que enviamos e toque no link para confirmar. Depois volte aqui e entre.');
          setModo('entrar');
          setSenha('');
          setSenha2('');
        }
      } else {
        await repo.entrar(email.trim(), senha);
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não consegui continuar.');
    } finally {
      setIndo(false);
    }
  }

  return (
    <form className="login" onSubmit={enviar}>
      <Logo />
      <div className="coluna" style={{ gap: 2 }}>
        <h1 className="titulo">{criar ? 'Criar conta' : 'Atendimentos'}</h1>
        <span className="sub">{criar ? 'Use seu e-mail e escolha uma senha.' : 'Entre com seu e-mail e senha.'}</span>
      </div>
      <label className="campo">
        E-mail
        <input type="email" autoComplete={criar ? 'email' : 'username'} value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="campo">
        Senha
        <input type="password" autoComplete={criar ? 'new-password' : 'current-password'} value={senha} onChange={(e) => setSenha(e.target.value)} required minLength={criar ? 8 : undefined} />
      </label>
      {criar && (
        <label className="campo">
          Repita a senha
          <input type="password" autoComplete="new-password" value={senha2} onChange={(e) => setSenha2(e.target.value)} required />
        </label>
      )}
      {criar && <p className="nota">Por segurança, a conta nova só vê os atendimentos depois de liberada.</p>}
      {aviso && <p className="nota" role="status">{aviso}</p>}
      {erro && <p className="erro-msg" role="alert">{erro}</p>}
      <button type="submit" className="btn prim press" disabled={indo}>
        {indo ? 'Aguarde…' : criar ? 'Criar conta' : 'Entrar'}
      </button>
      <button type="button" className="btn link" style={{ justifyContent: 'center' }} onClick={trocar}>
        {criar ? 'Já tenho conta. Entrar' : 'Não tem conta? Criar conta'}
      </button>
    </form>
  );
}

function Telas({ nome, sair }: { nome: string; sair: () => void }) {
  const rota = useRota();
  switch (rota.nome) {
    case 'agenda':
      return <Agenda diaSel={rota.q.get('dia')} />;
    case 'lancar':
      return <Lancar key={rota.q.toString()} q={rota.q} />;
    case 'clientes':
      return <Clientes />;
    case 'cliente':
      return <Historico id={rota.id ?? ''} />;
    case 'recebimentos':
      return <Recebimentos q={rota.q} />;
    case 'mes':
      return <Resumo q={rota.q} sair={sair} />;
    default:
      return <Hoje nome={nome} />;
  }
}

type Estado = { fase: 'carregando' } | { fase: 'fora' } | { fase: 'sem-acesso' } | { fase: 'dentro'; perfil: Perfil } | { fase: 'erro'; msg: string };

export function App() {
  const [estado, setEstado] = useState<Estado>({ fase: 'carregando' });

  const checar = useCallback(async () => {
    if (!repo) return;
    try {
      const u = await repo.usuarioAtual();
      if (!u) return setEstado({ fase: 'fora' });
      const p = await repo.perfil();
      setEstado(p ? { fase: 'dentro', perfil: p } : { fase: 'sem-acesso' });
    } catch (e) {
      setEstado({ fase: 'erro', msg: e instanceof Error ? e.message : 'Sem conexão.' });
    }
  }, []);

  useEffect(() => {
    if (!repo) return;
    checar();
    return repo.aoMudarLogin(checar);
  }, [checar]);

  const r = repo;
  if (semConfiguracao || !r) {
    return <Aviso titulo="Falta configurar" texto="Este endereço do app ainda não tem a ligação com o banco de dados. Quem publicou o app precisa preencher as chaves." />;
  }
  const sair = () => void r.sair();

  let tela;
  switch (estado.fase) {
    case 'carregando':
      tela = <main className="login"><Logo /><p className="sub">Abrindo…</p></main>;
      break;
    case 'fora':
      tela = <Entrar repo={r} />;
      break;
    case 'sem-acesso':
      tela = <Aviso titulo="Sua conta ainda não tem acesso" texto="O login deu certo, mas esta conta ainda não foi liberada para ver os atendimentos. Peça a liberação para quem cuida do app." acao={{ rotulo: 'Sair', fazer: sair }} />;
      break;
    case 'erro':
      tela = <Aviso titulo="Não consegui abrir" texto={estado.msg} acao={{ rotulo: 'Tentar de novo', fazer: checar }} />;
      break;
    case 'dentro':
      tela = (
        <DadosProvider repo={r}>
          <Telas nome={estado.perfil.nome ?? 'Raquel'} sair={sair} />
        </DadosProvider>
      );
  }

  return (
    <div className="app">
      {r.demo && <div className="aviso-demo">Demonstração com dados fictícios</div>}
      {tela}
    </div>
  );
}
