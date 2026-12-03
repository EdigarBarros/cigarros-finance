import { noAppAndroid } from '../lib/appAndroid'
import { excluirConta, type Assinatura } from '../lib/assinatura'
import { sairDeTodosOsAparelhos } from '../lib/contas'
import { startTransition, useRef, useState } from 'react'
import type { Sugestao } from '../lib/adaptacao'
import { reduzirFoto } from '../lib/foto'
import { MOEDAS } from '../lib/moedas'
import { DETALHES, MODULOS } from '../lib/perfil'
import { definirMovimento, definirTema, useMovimento, useTema, type Movimento, type PreferenciaTema } from '../lib/tema'
import type { Categoria, Modulo, Perfil, SaldoInicial } from '../lib/types'
import { LenteComposta } from '../lib/useLente'
import { Bandeira } from './Bandeira'
import { PreviaDetalhe, PreviaTema } from './Previas'
import { Selo } from './Categorias'
import { PARTES_ZERAR, type EscolhaZerar, type ParteZerar } from '../lib/zerar'
import { Icone } from './Icone'
import { SecaoAssinatura } from './SecaoAssinatura'
import { CartaoAcao, Interruptor, Modal, Opcao } from './ui'
import { fmtValor, mesEAno } from '../lib/format'
import { tx } from '../lib/textos'
import { textoDoErro } from '../lib/textoDoErro'

type Secao = 'perfil' | 'aparencia' | 'painel' | 'categorias' | 'dados' | 'assinatura' | 'conta'
const SECOES: { id: Secao; nome: string; icone: string; sub: string }[] = [
  { id: 'perfil', nome: tx('Perfil'), icone: 'carteira', sub: tx('Seu nome e as moedas que você usa') },
  { id: 'aparencia', nome: tx('Aparência'), icone: 'sol', sub: tx('Tema e animações') },
  { id: 'painel', nome: tx('Painel'), icone: 'ajustes', sub: tx('O que aparece e o jeito de ver') },
  { id: 'categorias', nome: tx('Categorias'), icone: 'lista', sub: tx('Onde cada lançamento se encaixa') },
  { id: 'dados', nome: tx('Dados'), icone: 'exportar', sub: tx('Backup, planilha e começar de novo') },
  { id: 'assinatura', nome: tx('Assinatura'), icone: 'cartao', sub: tx('Quanto tempo falta e como você paga') },
  { id: 'conta', nome: tx('Conta'), icone: 'sair', sub: tx('Sua sessão neste aparelho') },
]

/** Configurações em tela cheia: menu de seções à esquerda e cartões à direita. Cada mudança vale na hora. */
export function Configuracoes({ perfil, email, categorias, foto, aoMudarFoto, aoMudar, aoRefazer, aoCategorias, aoBackup, aoImportar, aoExtrato, aoOrganizar, aoZerar, aoSair, aoExcluirConta, aoFechar, assinatura, confirmandoPagamento, aoSuporte, aoTour, saldoInicial, aoSaldoInicial, secaoInicial = 'perfil' }: {
  /** Seção que abre primeiro ("Personalizar" abre direto em Painel). */
  secaoInicial?: Secao
  perfil: Perfil; email: string; aoMudar: (p: Perfil) => void; aoRefazer: () => void; aoCategorias: () => void
  /** Para mostrar as categorias na seção Categorias. */
  categorias?: Categoria[]
  /** Foto de perfil (data URL) e como trocá-la (null tira a foto). */
  foto?: string | null
  aoMudarFoto?: (f: string | null) => void
  aoBackup: () => Promise<unknown>; aoImportar: () => void
  /** Importar extrato do banco e organizar os nomes dos lançamentos. */
  aoExtrato?: () => void; aoOrganizar?: () => void
  /** Abre a confirmação de zerar os dados. */
  aoZerar: () => void; aoSair: () => void; aoExcluirConta?: () => void
  aoFechar: () => void
  /** Situação da assinatura (null quando não há cobrança nesta conta). */
  assinatura?: Assinatura | null
  /** Acabou de voltar da página de pagamento: o app ainda está conferindo se o pagamento já foi registrado. */
  confirmandoPagamento?: boolean
  /** Abre o pedido de ajuda do suporte (a aba Assinatura oferece "Falar com o suporte"). */
  aoSuporte?: () => void
  /** Abre o tutorial guiado do painel. */
  aoTour?: () => void
  /** O ponto de partida do saldo de um mês para o outro e como abrir o formulário dele. */
  saldoInicial?: SaldoInicial | null
  aoSaldoInicial?: () => void
}) {
  // no app da Play Store não há assinatura para gerenciar (lib/appAndroid.ts), e conta sem cobrança não tem o que mostrar
  const comAssinatura = Boolean(assinatura) && !noAppAndroid
  const secoes = SECOES.filter((x) => x.id !== 'assinatura' || comAssinatura)
  const [secao, setSecao] = useState<Secao>(secaoInicial === 'assinatura' && !comAssinatura ? 'perfil' : secaoInicial)
  const [nome, setNome] = useState(perfil.nome)
  // o backup mostra o andamento e o erro aqui mesmo: o aviso geral fica por trás desta janela
  const [backup, setBackup] = useState<{ ocupado?: boolean; erro?: string }>({})
  // "Sair de todos os aparelhos" pede um segundo toque antes de encerrar
  const [todos, setTodos] = useState<'' | 'confirmar' | 'saindo' | 'erro'>('')
  const baixarBackup = async () => {
    if (backup.ocupado) return
    setBackup({ ocupado: true })
    try { await aoBackup(); setBackup({}) } catch (e) { setBackup({ erro: textoDoErro(e) }) }
  }
  const { preferencia } = useTema()
  const movimento = useMovimento()
  const nav = useRef<HTMLElement>(null)
  const ligar = (m: Modulo, v: boolean) => aoMudar({ ...perfil, modulos: { ...perfil.modulos, [m]: v } })
  const alternarMoeda = (m: string) => {
    const moedas = perfil.moedas.includes(m) ? perfil.moedas.filter((x) => x !== m) : [...perfil.moedas, m]
    aoMudar({ ...perfil, moedas, modulos: { ...perfil.modulos, moedas: moedas.length > 0 } })
  }
  const escolherPrincipal = (moeda: string) => {
    const moedas = perfil.moedas.filter((x) => x !== moeda)
    aoMudar({ ...perfil, moeda, moedas, modulos: { ...perfil.modulos, moedas: perfil.modulos.moedas && moedas.length > 0 } })
  }
  const salvarNome = () => { if (nome.trim() !== perfil.nome) aoMudar({ ...perfil, nome: nome.trim() }) }
  const fechar = () => { salvarNome(); aoFechar() }
  const iniciais = (nome.trim() || email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('')
  const info = secoes.find((x) => x.id === secao)!
  const trocarTema = (t: PreferenciaTema, e: React.MouseEvent) => definirTema(t, { x: e.clientX, y: e.clientY })

  return (
    <Modal titulo={tx('Configurações')} aoFechar={fechar} tamanho="grande">
      <div className="config">
        <aside className="config-lado">
          <div className="config-quem">
            <span className="config-avatar">{foto ? <img src={foto} alt="" /> : iniciais || '?'}</span>
            <span><strong>{nome.trim() || tx('Você')}</strong><small>{email}</small></span>
          </div>
          <nav className="config-nav" aria-label={tx('Seções')} ref={nav}>
            {/* a seção nova é montada em segundo plano (startTransition): o item acende e a lente sai na hora do clique */}
            <LenteComposta caixa={nav} seletor="button.ativo" chave={secao} className="config-lente" alvos="button" />
            {secoes.map((x) => (
              <button key={x.id} type="button" className={secao === x.id ? 'ativo' : ''} onClick={() => { salvarNome(); startTransition(() => setSecao(x.id)) }}>
                <Icone nome={x.icone} tamanho={18} /><span>{x.nome}</span>
              </button>
            ))}
          </nav>
        </aside>

        <div className="config-conteudo" key={secao}>
          <header className="config-cab">
            <h3>{info.nome}</h3>
            <p>{info.sub}</p>
          </header>

          {secao === 'perfil' && (
            <>
              <section className="cfg-cartao cfg-voce">
                <FotoPerfil foto={foto ?? null} iniciais={iniciais} aoMudar={aoMudarFoto} />
                <label className="campo">
                  <span className="campo-rotulo">{tx('Como quer ser chamado')}</span>
                  <input value={nome} onChange={(e) => setNome(e.target.value)} onBlur={salvarNome} placeholder={tx('Seu nome ou apelido')} maxLength={40} />
                </label>
              </section>
              <section className="cfg-bloco">
                <h4>{tx('Moeda principal')} <small>{tx('todos os totais aparecem nela; o que já foi lançado não é convertido')}</small></h4>
                <div className="cfg-moedas" role="radiogroup" aria-label={tx('Moeda principal')}>
                  {MOEDAS.map((m) => (
                    <button key={m.codigo} type="button" role="radio" aria-checked={perfil.moeda === m.codigo}
                      className={`cfg-moeda ${perfil.moeda === m.codigo ? 'ativo' : ''}`} onClick={() => escolherPrincipal(m.codigo)}>
                      <Bandeira moeda={m.codigo} tamanho={34} />
                      <span><strong>{m.codigo}</strong><small>{m.nome}</small></span>
                      <i className="cfg-marca"><Icone nome="check" tamanho={12} /></i>
                    </button>
                  ))}
                </div>
              </section>
              <section className="cfg-bloco">
                <h4>{tx('Outras moedas que você usa')} <small>{tx('toque para ligar ou desligar; o painel mostra quanto valem na sua moeda')}</small></h4>
                <div className="cfg-moedas" role="group" aria-label={tx('Outras moedas')}>
                  {MOEDAS.filter((x) => x.codigo !== perfil.moeda).map((m) => (
                    <button key={m.codigo} type="button" role="checkbox" aria-checked={perfil.moedas.includes(m.codigo)}
                      className={`cfg-moeda multipla ${perfil.moedas.includes(m.codigo) ? 'ativo' : ''}`} onClick={() => alternarMoeda(m.codigo)}>
                      <Bandeira moeda={m.codigo} tamanho={34} />
                      <span><strong>{m.codigo}</strong><small>{m.nome}</small></span>
                      <i className="cfg-marca"><Icone nome="check" tamanho={12} /></i>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {secao === 'aparencia' && (
            <>
              <section className="cfg-bloco">
                <h4>{tx('Tema')}</h4>
                <div className="cfg-escolhas tres" role="radiogroup" aria-label={tx('Tema')}>
                  {([['sistema', tx('Automático'), 'auto', tx('Segue o seu aparelho')], ['claro', tx('Claro'), 'claro', tx('Fundo claro, ótimo de dia')], ['escuro', tx('Escuro'), 'escuro', tx('Descansa os olhos à noite')]] as const).map(([id, rotulo, previa, texto]) => (
                    <button key={id} type="button" role="radio" aria-checked={preferencia === id}
                      className={`cfg-escolha ${preferencia === id ? 'ativo' : ''}`} onClick={(e) => trocarTema(id, e)}>
                      <PreviaTema tema={previa} />
                      <span className="cfg-escolha-texto"><strong>{rotulo}</strong><small>{texto}</small></span>
                      <i className="cfg-marca"><Icone nome="check" tamanho={12} /></i>
                    </button>
                  ))}
                </div>
              </section>
              <section className="cfg-bloco">
                <h4>{tx('Animações')}</h4>
                <div className="cfg-escolhas dois" role="radiogroup" aria-label={tx('Animações')}>
                  {([['completo', tx('Completas'), tx('Blocos que surgem, números que contam e o tema que se espalha')], ['reduzido', tx('Reduzidas'), tx('Tudo aparece direto, sem movimento')]] as const).map(([id, rotulo, texto]) => (
                    <button key={id} type="button" role="radio" aria-checked={movimento === id}
                      className={`cfg-escolha ${movimento === id ? 'ativo' : ''}`} onClick={() => definirMovimento(id as Movimento)}>
                      <span className={`previa-movimento ${id}`} aria-hidden="true"><i /><i /><i /><i /><i /></span>
                      <span className="cfg-escolha-texto"><strong>{rotulo}</strong><small>{texto}</small></span>
                      <i className="cfg-marca"><Icone nome="check" tamanho={12} /></i>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {secao === 'painel' && (
            <>
              <section className="cfg-bloco">
                <h4>{tx('Jeito de ver')}</h4>
                <div className="cfg-escolhas tres" role="radiogroup" aria-label={tx('Jeito de ver')}>
                  {DETALHES.map((d) => (
                    <button key={d.id} type="button" role="radio" aria-checked={perfil.detalhe === d.id}
                      className={`cfg-escolha ${perfil.detalhe === d.id ? 'ativo' : ''}`} onClick={() => aoMudar({ ...perfil, detalhe: d.id })}>
                      <PreviaDetalhe nivel={d.id} />
                      <span className="cfg-escolha-texto"><strong>{d.nome}</strong><small>{d.descricao}</small></span>
                      <i className="cfg-marca"><Icone nome="check" tamanho={12} /></i>
                    </button>
                  ))}
                </div>
              </section>
              {aoSaldoInicial && (
                <section className="cfg-bloco">
                  <h4>
                    {tx('Saldo de um mês para o outro')}
                    <small>
                      {saldoInicial
                        ? tx('Começa em {0} com {1}. Cada mês começa com o que sobrou do anterior.', mesEAno(Number(saldoInicial.mes.slice(0, 4)), Number(saldoInicial.mes.slice(5, 7))), `${saldoInicial.valor < 0 ? '− ' : ''}${fmtValor(Math.abs(saldoInicial.valor))}`)
                        : tx('Diga quanto você tinha no começo de um mês e veja, em cada mês, com quanto ele começou e com quanto fechou.')}
                    </small>
                  </h4>
                  <button type="button" className="btn cfg-saldo-btn" onClick={aoSaldoInicial}>
                    <Icone nome={saldoInicial ? 'lapis' : 'mais'} tamanho={16} />{saldoInicial ? tx('Mudar o ponto de partida') : tx('Informar o saldo')}
                  </button>
                </section>
              )}
              <section className="cfg-bloco">
                <h4>{tx('O que aparece no seu painel')} <small>{tx('entradas e saídas estão sempre ligadas: são a base de tudo')}</small></h4>
                <div className="cfg-modulos">
                  {MODULOS.map((m) => (
                    <div key={m.id} className={`cfg-modulo ${perfil.modulos[m.id] ? 'ligado' : ''}`}>
                      <span className="cfg-modulo-icone"><Icone nome={m.icone} /></span>
                      <Interruptor rotulo={m.nome} ligado={perfil.modulos[m.id]} aoMudar={(v) => ligar(m.id, v)} />
                      <strong>{m.nome}</strong>
                      <small>{m.descricao}</small>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {secao === 'categorias' && (
            <section className="cfg-cartao cfg-categorias">
              <div className="cfg-selos">
                {(categorias ?? []).slice(0, 18).map((c) => (
                  <span key={c.id} className="cfg-selo" title={c.nome}><Selo c={c} tamanho={44} /><small>{c.nome}</small></span>
                ))}
              </div>
              <button type="button" className="btn primario" onClick={aoCategorias}><Icone nome="ajustes" tamanho={16} /> {tx('Editar categorias')}</button>
            </section>
          )}

          {secao === 'dados' && (
            <div className="cfg-acoes">
              <CartaoAcao icone="exportar" titulo={backup.ocupado ? tx('Preparando o backup…') : tx('Baixar backup')} texto={tx('Um arquivo com todos os seus dados, para guardar com você.')} aoClicar={baixarBackup} />
              {backup.erro && <p className="form-erro" role="alert">{tx('Não consegui gerar o backup: {0}', backup.erro)}</p>}
              {aoExtrato && <CartaoAcao icone="relatorio" titulo={tx('Importar extrato')} texto={tx('PDF, CSV, Excel, Word ou OFX do seu banco. Arruma os nomes e mostra tudo antes de gravar.')} aoClicar={aoExtrato} />}
              {aoOrganizar && <CartaoAcao icone="lapis" titulo={tx('Organizar nomes')} texto={tx('Tira CPF, CNPJ, códigos e texto de banco dos nomes dos lançamentos que você já tem.')} aoClicar={aoOrganizar} />}
              <CartaoAcao icone="importar" titulo={tx('Importar planilha')} texto={tx('Traz os meses de uma planilha (.xlsx). Pede confirmação antes.')} aoClicar={aoImportar} />
              <CartaoAcao icone="lixeira" titulo={tx('Zerar dados')} texto={tx('Escolha o que apagar: tudo, entradas, saídas, dívidas, cartões e mais.')} aoClicar={aoZerar} perigo />
            </div>
          )}

          {secao === 'assinatura' && assinatura && <SecaoAssinatura assinatura={assinatura} moeda={perfil.moeda} confirmando={confirmandoPagamento} aoSuporte={aoSuporte} />}

          {secao === 'conta' && (
            <>
              <section className="cfg-cartao cfg-voce">
                <span className="config-avatar grande">{foto ? <img src={foto} alt="" /> : iniciais || '?'}</span>
                <span className="cfg-conta"><small>{tx('Você entrou como')}</small><strong className="config-email">{email || tx('sem e-mail')}</strong></span>
              </section>
              <div className="cfg-acoes">
                {aoTour && <CartaoAcao icone="ideia" titulo={tx('Ver o tutorial')} texto={tx('Um passeio rápido pelo painel, mostrando onde fica cada coisa e como ligar mais abas.')} aoClicar={aoTour} />}
                <CartaoAcao icone="ajustes" titulo={tx('Refazer as perguntas')} texto={tx('Responda de novo as perguntas iniciais para reajustar o painel.')} aoClicar={aoRefazer} />
                <CartaoAcao icone="sair" titulo={tx('Sair')} texto={tx('Encerra o login neste aparelho e volta para a escolha de contas.')} aoClicar={aoSair} />
                <CartaoAcao icone="escudo" titulo={todos === 'confirmar' ? tx('Toque de novo para sair de todos') : tx('Sair de todos os aparelhos')}
                  texto={todos === 'erro' ? tx('Não deu certo. Confira a internet e tente de novo.')
                    : todos === 'confirmar' ? tx('A senha vai ser pedida em todo lugar, inclusive aqui.')
                    : tx('Perdeu o celular ou entrou num aparelho de outra pessoa? Encerra o login em todos.')}
                  ocupado={todos === 'saindo'} perigo={todos === 'confirmar'}
                  aoClicar={() => {
                    if (todos !== 'confirmar') { setTodos('confirmar'); return }
                    setTodos('saindo')
                    void sairDeTodosOsAparelhos().then((ok) => { if (!ok) setTodos('erro') }).catch(() => setTodos('erro'))
                  }} />
                {aoExcluirConta && <CartaoAcao icone="lixeira" titulo={tx('Excluir minha conta')} texto={tx('Apaga seu login e todos os seus dados de vez e cancela a assinatura.')} aoClicar={aoExcluirConta} perigo />}
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}

/**
 * Confirmação de zerar os dados. É a única ação que não tem volta, então pede três coisas: escolher e entender o
 * que será apagado, ter a chance de baixar o backup e digitar ZERAR.
 */
export function ZerarDados({ contagem, aoBaixarBackup, aoZerar, aoFechar }: {
  contagem: Partial<Record<ParteZerar, number>>
  aoBaixarBackup: () => Promise<unknown>; aoZerar: (escolha: EscolhaZerar) => Promise<void>; aoFechar: () => void
}) {
  const [escolha, setEscolha] = useState<EscolhaZerar>({})
  const [texto, setTexto] = useState('')
  const [baixou, setBaixou] = useState(false)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const algum = PARTES_ZERAR.some((x) => escolha[x.id])
  // a palavra de confirmação muda com o idioma (RESET, BORRAR)
  const pode = algum && texto.trim().toUpperCase() === tx('ZERAR') && !ocupado
  const marcadas = PARTES_ZERAR.filter((x) => x.id !== 'tudo' && escolha[x.id])

  const alternar = (id: ParteZerar) => setEscolha((e) => ({ ...e, [id]: !e[id] }))
  const baixar = async () => {
    setOcupado(tx('Gerando backup…'))
    try { await aoBaixarBackup(); setBaixou(true) } catch (e) { setErro(textoDoErro(e)) }
    setOcupado(null)
  }
  const zerar = async () => {
    setOcupado(tx('Apagando…'))
    setErro(null)
    try { await aoZerar(escolha) } catch (e) {
      setErro(tx('Não deu para apagar tudo: {0}. Tente de novo.', textoDoErro(e)))
      setOcupado(null)
    }
  }
  const quanto = (id: ParteZerar) => (contagem[id] ? ` (${contagem[id]})` : '')

  return (
    <Modal titulo={tx('Zerar dados')} aoFechar={() => !ocupado && aoFechar()}>
      <div className="form">
        <p className="zerar-texto">{tx('Escolha o que apagar.')} <b>{tx('Não tem como desfazer.')}</b></p>
        <div className="opcoes">
          {PARTES_ZERAR.map((x) => {
            const ativo = Boolean(escolha[x.id] || (escolha.tudo && x.id !== 'tudo'))
            return (
              <Opcao key={x.id} multipla ativo={ativo} aoClicar={() => !(escolha.tudo && x.id !== 'tudo') && alternar(x.id)}
                titulo={x.nome + (x.id === 'tudo' ? '' : quanto(x.id))} texto={x.texto} />
            )
          })}
        </div>
        <p className="zerar-texto" aria-live="polite">
          {escolha.tudo
            ? <>{tx('Vai apagar')} <b>{tx('tudo')}</b>{tx(': lançamentos, dívidas, cartões, contas fixas, metas, saldos, bancos e categorias. As perguntas iniciais aparecem de novo.')}</>
            : marcadas.length
              ? <>{tx('Vai apagar:')} <b>{marcadas.map((x) => x.nome.toLowerCase()).join(', ')}</b>{tx('. O resto fica como está.')}</>
              : tx('Marque o que quer apagar.')}
        </p>
        <button type="button" className="btn" onClick={baixar} disabled={Boolean(ocupado)}>
          <Icone nome="exportar" tamanho={16} /> {baixou ? tx('Backup baixado ✓') : tx('Baixar backup antes (recomendado)')}
        </button>
        <label className="campo">
          <span className="campo-rotulo">{tx('Para confirmar, digite')} <b>{tx('ZERAR')}</b></span>
          {/* no celular o teclado cobre o botão: o "Ir" do teclado também confirma, e o botão sobe para a vista */}
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={tx('ZERAR')} autoComplete="off" autoCapitalize="characters" enterKeyHint="go"
            onFocus={(e) => { const alvo = e.currentTarget; setTimeout(() => alvo.closest('.form')?.querySelector('.form-acoes')?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 350) }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              if (pode) zerar()
              else if (!algum) setErro(tx('Marque o que quer apagar.'))
            }} />
        </label>
        {erro && <p className="form-erro">{erro}</p>}
        <div className="form-acoes">
          <span className="espaco" />
          <button type="button" className="btn" onClick={aoFechar} disabled={Boolean(ocupado)}>{tx('Cancelar')}</button>
          <button type="button" className="btn perigo-forte" disabled={!pode} onClick={zerar}>{ocupado ?? tx('Zerar dados')}</button>
        </div>
      </div>
    </Modal>
  )
}

/** Sugestão tirada do uso ("Começou a investir?"), com aceitar e recusar. */
/**
 * Sugestão de recurso (ligar um módulo, mudar o jeito de ver): uma faixa fina, sempre depois das informações do mês e dos
 * avisos financeiros, para não disputar o olhar com eles. O "x" dispensa de vez (fica no perfil, em `dispensadas`).
 */
export function CartaoSugestao({ s, aoAceitar, aoRecusar }: { s: Sugestao; aoAceitar: () => void; aoRecusar: () => void }) {
  return (
    <section className="sugestao" aria-label={tx('Sugestão')}>
      <span className="sugestao-icone" aria-hidden="true"><Icone nome={s.icone} tamanho={18} /></span>
      <div className="sugestao-texto">
        <strong>{s.titulo}</strong>
        <p>{s.texto}</p>
      </div>
      <div className="sugestao-acoes">
        <button className="btn primario" onClick={aoAceitar}>{s.botao}</button>
        <button className="icone-btn sugestao-fechar" onClick={aoRecusar} aria-label={tx('Dispensar sugestão')} title={tx('Dispensar sugestão')}><Icone nome="fechar" tamanho={16} /></button>
      </div>
    </section>
  )
}

/**
 * "Acompanhe mais": cada módulo desligado é um bloco com ícone, que liga com um toque (dá para tirar depois).
 * É elástico: na Início ele cresce para preencher a sobra da coluna, e os blocos crescem junto.
 */
export function CartaoAcompanhar({ perfil, aoLigar, aoPersonalizar }: {
  perfil: Perfil; aoLigar: (m: Modulo) => void; aoPersonalizar: () => void
}) {
  const desligados = MODULOS.filter((m) => !perfil.modulos[m.id] || (m.id === 'moedas' && !perfil.moedas.length))
  return (
    <section className="bloco acompanhar">
      <header className="bloco-cab">
        <h2>{desligados.length ? tx('Acompanhe mais') : tx('Seu painel')}</h2>
        <button className="link" onClick={aoPersonalizar}><Icone nome="ajustes" tamanho={15} /> {tx('Personalizar')}</button>
      </header>
      <div className="acompanhar-grade">
        {desligados.map((m) => (
          // Para outras moedas falta escolher quais: liga e abre os ajustes já na lista de moedas.
          <button key={m.id} className="acompanhar-item" onClick={() => { aoLigar(m.id); if (m.id === 'moedas') aoPersonalizar() }} title={m.descricao}>
            <span className="acompanhar-icone"><Icone nome={m.icone} /></span>
            <span>{m.nome}</span>
            <i className="acompanhar-mais" aria-hidden="true"><Icone nome="mais" tamanho={12} /></i>
          </button>
        ))}
        {!desligados.length && (
          <button className="acompanhar-item" onClick={aoPersonalizar}>
            <span className="acompanhar-icone"><Icone nome="check" /></span>
            <span>{tx('Tudo ligado')}</span>
          </button>
        )}
      </div>
    </section>
  )
}

/**
 * Avatar grande com a foto (ou as iniciais) e o botão de câmera para trocar. A imagem escolhida é recortada no
 * quadrado do meio e reduzida no próprio aparelho antes de ser guardada.
 */
export function FotoPerfil({ foto, iniciais, aoMudar }: { foto: string | null; iniciais: string; aoMudar?: (f: string | null) => void }) {
  const entrada = useRef<HTMLInputElement>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [lendo, setLendo] = useState(false)
  const escolher = async (f: File | undefined) => {
    if (!f || !aoMudar) return
    setErro(null)
    setLendo(true)
    try {
      aoMudar(await reduzirFoto(f))
    } catch (e) {
      setErro(textoDoErro(e))
    } finally {
      setLendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }
  return (
    <div className="cfg-foto">
      <button type="button" className={`config-avatar grande cfg-foto-botao ${lendo ? 'lendo' : ''}`} onClick={() => entrada.current?.click()}
        disabled={!aoMudar} aria-label={foto ? tx('Trocar foto de perfil') : tx('Pôr foto de perfil')}>
        {foto ? <img key={foto.slice(-24)} src={foto} alt="" /> : iniciais || '?'}
        <span className="cfg-foto-camera" aria-hidden="true"><Icone nome="camera" tamanho={15} /></span>
      </button>
      <input ref={entrada} type="file" accept="image/*" hidden onChange={(e) => void escolher(e.target.files?.[0])} />
      <span className="cfg-foto-acoes">
        <button type="button" className="link" onClick={() => entrada.current?.click()} disabled={!aoMudar}>{foto ? tx('Trocar foto') : tx('Pôr foto')}</button>
        {foto && aoMudar && <button type="button" className="link perigo" onClick={() => aoMudar(null)}>{tx('Tirar')}</button>}
      </span>
      {erro && <small className="form-erro">{erro}</small>}
    </div>
  )
}

/**
 * Termos de ciência que a pessoa precisa marcar para excluir a conta. Cada item é um consentimento separado e informado
 * (LGPD, Lei 13.709/2018). As referências valem para o que o OpusCash faz de fato; ver a Política de privacidade (seções 5 e 6).
 */
const CIENCIAS: { chave: string; texto: React.ReactNode }[] = [
  {
    chave: 'definitivo',
    texto: <>{tx('Sei que a exclusão é')} <b>{tx('definitiva e não tem como desfazer')}</b>{tx(': meu login e todos os meus dados (lançamentos, categorias, bancos, cartões, dívidas, metas, contas do mês e foto) serão apagados.')}</>,
  },
  {
    chave: 'assinatura',
    texto: <>{tx('Sei que minha')} <b>{tx('assinatura será cancelada')}</b> {tx('e que não há reembolso proporcional do período já iniciado, salvo quando a lei exigir (como o direito de arrependimento de 7 dias do Código de Defesa do Consumidor) ou nos casos previstos nos Termos de uso.')}</>,
  },
  {
    chave: 'registros',
    texto: <>{tx('Sei que')} <b>{tx('alguns registros continuam depois da exclusão')}</b>{tx(': os de cobrança no Stripe, mantidos quando a lei exigir (art. 16 da LGPD), e a identificação irreversível do cartão, guardada junto do código interno da conta (sem e-mail nem nome) só para impedir que o teste grátis se repita (prevenção a abusos, legítimo interesse).')}</>,
  },
  {
    chave: 'termos',
    texto: <>{tx('Li e concordo com os')} <a href="#/termos" target="_blank" rel="noopener noreferrer">{tx('Termos de uso')}</a> {tx('e com a')} <a href="#/privacidade" target="_blank" rel="noopener noreferrer">{tx('Política de privacidade')}</a>{tx(', e peço, de forma livre e informada, a eliminação dos meus dados pessoais (art. 18, inciso VI, da LGPD, Lei 13.709/2018).')}</>,
  },
]

/** Excluir a conta de vez (login, dados e assinatura). Pede o aceite de cada termo de ciência e oferece o backup antes. */
export function ExcluirContaModal({ email, aoBaixarBackup, aoFechar }: { email: string; aoBaixarBackup: () => Promise<unknown>; aoFechar: () => void }) {
  const [aceites, setAceites] = useState<Record<string, boolean>>({})
  const [senha, setSenha] = useState('')
  const [baixou, setBaixou] = useState(false)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const pode = CIENCIAS.every((c) => aceites[c.chave]) && senha.length > 0 && !ocupado

  const baixar = async () => {
    setOcupado(tx('Gerando backup…'))
    try { await aoBaixarBackup(); setBaixou(true) } catch (e) { setErro(textoDoErro(e)) }
    setOcupado(null)
  }
  const excluir = async () => {
    setOcupado(tx('Excluindo…')); setErro(null)
    try {
      const msg = await excluirConta(email, senha)
      if (msg) setErro(msg)
    } catch (e) {
      setErro(textoDoErro(e))
    } finally {
      setSenha('')
      setOcupado(null)
    }
  }

  return (
    <Modal titulo={tx('Excluir minha conta')} aoFechar={() => !ocupado && aoFechar()}>
      <div className="form">
        <p className="zerar-texto">{tx('Você está pedindo para apagar a conta')} <b>{email}</b>{tx('. Leia e marque cada item para confirmar que está ciente.')}</p>
        <div className="exc-direitos">
          <strong><Icone nome="escudo" tamanho={16} /> {tx('Seus direitos continuam valendo')}</strong>
          <p>{tx('Antes de excluir, você pode levar uma cópia dos seus dados (portabilidade, art. 18, inciso V, da LGPD). Se tiver qualquer dúvida ou pedido sobre seus dados, fale com o suporte, pelo e-mail que aparece na Política de privacidade. Também é possível reclamar à Autoridade Nacional de Proteção de Dados (ANPD).')}</p>
        </div>
        <button type="button" className="btn" onClick={baixar} disabled={Boolean(ocupado)}>
          <Icone nome="exportar" tamanho={16} /> {baixou ? tx('Backup baixado ✓') : tx('Baixar backup antes (recomendado)')}
        </button>
        <div className="exc-ciencias" role="group" aria-label={tx('Termos de ciência')}>
          {CIENCIAS.map((c) => (
            <label key={c.chave} className={`exc-ciencia ${aceites[c.chave] ? 'marcada' : ''}`}>
              <input type="checkbox" checked={Boolean(aceites[c.chave])} disabled={Boolean(ocupado)}
                onChange={(e) => setAceites({ ...aceites, [c.chave]: e.target.checked })} />
              <span>{c.texto}</span>
            </label>
          ))}
        </div>
        <label>
          {tx('Senha')}
          <input type="password" autoComplete="current-password" value={senha} disabled={Boolean(ocupado)}
            onChange={(e) => setSenha(e.target.value)} />
        </label>
        {erro && <p className="form-erro" role="alert">{erro}</p>}
        <div className="form-acoes">
          <span className="espaco" />
          <button type="button" className="btn" onClick={aoFechar} disabled={Boolean(ocupado)}>{tx('Cancelar')}</button>
          <button type="button" className="btn perigo-forte" disabled={!pode} onClick={excluir}>{ocupado ?? tx('Excluir para sempre')}</button>
        </div>
      </div>
    </Modal>
  )
}
