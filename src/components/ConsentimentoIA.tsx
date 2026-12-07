import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fmtDataLonga } from '../lib/format'
import { ENDERECO_DO_MCP } from '../lib/ia'
import { tx } from '../lib/textos'
import { Icone } from './Icone'
import { Marca } from './Marca'
import './ia.css'


type Pedido = { id: string; app: string; site: string | null; volta: string }
type Conectada = { clientId: string; app: string; desde: string }
type Estado =
  | { tela: 'carregando' }
  | { tela: 'pedido'; pedido: Pedido; codigo: string | null }
  | { tela: 'lista'; conectadas: Conectada[] }
  | { tela: 'erro'; texto: string }

const dominio = (url?: string | null) => {
  try { return url ? new URL(url).host : null } catch { return null }
}

/**
 * Conectar o OpusCash a uma IA (Claude, ChatGPT ou qualquer app que fale MCP; veja supabase/functions/mcp).
 * O app de IA abre o login do Supabase, que manda para cá com `authorization_id`. A pessoa já entrou (o App.tsx mostra o
 * login antes), vê qual app pede, e aprova ou recusa. Quem tem código do celular cadastrado (os administradores do painel)
 * digita o código antes de aprovar: assim a IA também passa pela confirmação que o painel exige.
 * Sem `authorization_id` (/ia), mostra as IAs conectadas, com o botão de desconectar.
 */
export function ConsentimentoIA() {
  const [estado, setEstado] = useState<Estado>({ tela: 'carregando' })
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const id = new URLSearchParams(location.search).get('authorization_id')

  const carregarLista = async () => {
    const { data, error } = await supabase.auth.oauth.listGrants()
    if (error) { setEstado({ tela: 'erro', texto: tx('Não foi possível ver as IAs conectadas agora. Tente de novo.') }); return }
    setEstado({
      tela: 'lista',
      conectadas: (data ?? []).map((g) => ({ clientId: g.client.id, app: g.client.name || dominio(g.client.uri) || tx('App de IA'), desde: g.granted_at })),
    })
  }

  useEffect(() => {
    if (!id) { void carregarLista(); return }
    void (async () => {
      const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id)
      if (error || !data) {
        setEstado({ tela: 'erro', texto: tx('Este pedido de conexão venceu ou não existe. Volte à IA e conecte de novo.') })
        return
      }
      // já aprovado antes: volta direto para a IA
      if (!('authorization_id' in data)) {
        if (typeof data.redirect_url === 'string' && data.redirect_url) location.replace(data.redirect_url)
        else setEstado({ tela: 'erro', texto: tx('Este pedido de conexão venceu ou não existe. Volte à IA e conecte de novo.') })
        return
      }
      // código do celular: só para quem cadastrou (administradores do painel) e ainda não digitou nesta sessão
      // (se não der para saber, segue sem: a função admin do painel continua exigindo o código do lado do servidor)
      let codigo: string | null = null
      try {
        const [{ data: nivel }, { data: fatores }] = await Promise.all([
          supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
          supabase.auth.mfa.listFactors(),
        ])
        const totp = fatores?.totp?.find((f) => f.status === 'verified')
        if (totp && nivel?.currentLevel !== 'aal2') codigo = totp.id
      } catch { /* sem código: a pessoa ainda aprova; o painel recusa pela IA sem o código */ }
      setEstado({
        tela: 'pedido', codigo,
        pedido: { id: data.authorization_id, app: data.client.name || dominio(data.client.uri) || tx('App de IA'), site: dominio(data.client.uri), volta: dominio(data.redirect_uri) ?? '' },
      })
    })()
  }, [id])

  const decidir = async (aprovar: boolean, pedido: Pedido) => {
    setOcupado(true); setAviso('')
    const { data, error } = aprovar
      ? await supabase.auth.oauth.approveAuthorization(pedido.id, { skipBrowserRedirect: true })
      : await supabase.auth.oauth.denyAuthorization(pedido.id, { skipBrowserRedirect: true })
    if (error || !data?.redirect_url) { setOcupado(false); setAviso(tx('Não deu certo. Tente de novo.')); return }
    location.replace(data.redirect_url)
  }

  const confirmarCodigo = async (fatorId: string, codigo: string) => {
    setOcupado(true); setAviso('')
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fatorId, code: codigo.replace(/\D/g, '') })
    setOcupado(false)
    if (error) { setAviso(tx('Código errado ou vencido. Veja o código novo no app e tente de novo.')); return }
    setEstado((e) => (e.tela === 'pedido' ? { ...e, codigo: null } : e))
  }

  const desconectar = async (c: Conectada) => {
    setOcupado(true); setAviso('')
    const { error } = await supabase.auth.oauth.revokeGrant({ clientId: c.clientId })
    setOcupado(false)
    if (error) { setAviso(tx('Não foi possível desconectar agora. Tente de novo.')); return }
    await carregarLista()
  }

  return (
    <div className="en ia-tela" style={{ display: 'grid' }}>
      <div className="en-form ativo ia-cartao">
        <Marca grande />
        {estado.tela === 'carregando' && <span className="en-girando ia-girando" aria-label={tx('Aguarde')} />}

        {estado.tela === 'erro' && <>
          <h1>{tx('Conectar com IA')}</h1>
          <p className="en-aviso" role="alert">{estado.texto}</p>
          <a className="en-botao" href="/">{tx('Ir para o OpusCash')} <Icone nome="seta" tamanho={17} /></a>
        </>}

        {estado.tela === 'pedido' && estado.codigo && (
          <FormCodigo ocupado={ocupado} aoEnviar={(c) => void confirmarCodigo(estado.codigo!, c)} />
        )}

        {estado.tela === 'pedido' && !estado.codigo && <>
          <h1>{tx('Conectar {0} ao seu OpusCash?', estado.pedido.app)}</h1>
          {estado.pedido.site && <p className="en-sub" translate="no">{estado.pedido.site}</p>}
          <ul className="ia-pode">
            <li><Icone nome="olho" tamanho={18} /> {tx('Ver seus lançamentos, contas fixas, cartões, dívidas e metas')}</li>
            <li><Icone nome="lapis" tamanho={18} /> {tx('Registrar, mudar e apagar lançamentos quando você pedir')}</li>
            <li><Icone nome="escudo" tamanho={18} /> {tx('Nunca vê sua senha. Você pode desconectar quando quiser no menu da conta.')}</li>
          </ul>
          <p className="ia-volta">{tx('Depois de aprovar, você volta para {0}.', estado.pedido.volta)}</p>
          <button type="button" className="en-botao" disabled={ocupado} onClick={() => void decidir(true, estado.pedido)}>
            {ocupado ? <span className="en-girando" aria-label={tx('Aguarde')} /> : <>{tx('Conectar')} <Icone nome="check" tamanho={17} /></>}
          </button>
          <button type="button" className="ia-recusar" disabled={ocupado} onClick={() => void decidir(false, estado.pedido)}>{tx('Recusar')}</button>
        </>}

        {estado.tela === 'lista' && <>
          <h1>{tx('IAs conectadas')}</h1>
          <p className="en-sub">{tx('Apps de IA que podem usar sua conta. Para conectar uma, adicione o endereço abaixo como conector (MCP) no app de IA.')}</p>
          <code className="ia-endereco" translate="no">{ENDERECO_DO_MCP}</code>
          {estado.conectadas.length === 0 && <p className="ia-vazio">{tx('Nenhuma IA conectada.')}</p>}
          {estado.conectadas.map((c) => (
            <div key={c.clientId} className="ia-linha">
              <span><b translate="no">{c.app}</b><small>{tx('Desde {0}', fmtDataLonga(c.desde.slice(0, 10)))}</small></span>
              <button type="button" className="ia-recusar" disabled={ocupado} onClick={() => void desconectar(c)}>{tx('Desconectar')}</button>
            </div>
          ))}
          <a className="ia-recusar" href="/">{tx('Voltar ao OpusCash')}</a>
        </>}

        {aviso && <p className="en-aviso" role="alert">{aviso}</p>}
      </div>
    </div>
  )
}

function FormCodigo({ ocupado, aoEnviar }: { ocupado: boolean; aoEnviar: (codigo: string) => void }) {
  const [codigo, setCodigo] = useState('')
  return (
    <form className="ia-codigo" onSubmit={(e) => { e.preventDefault(); aoEnviar(codigo) }}>
      <h1>{tx('Digite o código do celular')}</h1>
      <p className="en-sub">{tx('Sua conta usa código de confirmação. Abra o app autenticador e digite os 6 números.')}</p>
      <input className="ia-campo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus
        value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} aria-label={tx('Código')} />
      <button className="en-botao" disabled={ocupado || codigo.length !== 6}>
        {ocupado ? <span className="en-girando" aria-label={tx('Aguarde')} /> : <>{tx('Confirmar código')} <Icone nome="seta" tamanho={17} /></>}
      </button>
    </form>
  )
}
