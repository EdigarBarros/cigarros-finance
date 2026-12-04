import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { faturaDoDestino } from '../lib/faturasAPagar'
import { compararRetratos, retratoDe, type Acao, type Analise as DadosAnalise, type EtapaDoPlano, type Mudanca, type Retrato } from '../lib/analise'
import { fmtDataCurta } from '../lib/format'
import { useMovimento } from '../lib/tema'
import { Icone } from '../components/Icone'
import { Kairo, KairoMarca } from '../components/Kairo'
import { KairoArrancavel } from '../components/KairoArrancavel'
import { KairoApresentacao } from '../components/KairoApresentacao'
import { falasDoKairo, humorDe } from '../lib/kairo'
import { Interruptor } from '../components/ui'
import { useEmVista } from './analiseApoio'
import { Agora, JeitoDeFalar, Objetivo, ProximoPasso, SeuPerfil } from './AnaliseTopo'
import { Faixas, Manchete, useTelaViva, type Tela } from './AnaliseTela'
import { useObraDoKairo, type FaseDaObra } from '../components/ObraDoKairo'
import { PerguntaDoMes } from '../components/PerguntaDoMes'
import { CartaoDoPlanejamento, Planejamento } from '../components/Planejamento'
import { DecisaoExplicada } from '../components/DecisaoExplicada'
import type { Ctx } from './contexto'
import { tx } from '../lib/textos'
import './analise.css'

/**
 * Consultor financeiro: a análise de lib/analise.ts em forma de gráficos, refeita a cada mudança nos dados.
 * No topo, a manchete: a descoberta mais importante de hoje para esta pessoa. Depois, os blocos de sempre (perfil, agora,
 * próximo passo, objetivo) e a tela viva: as outras descobertas, com o desenho e o tamanho que o compositor escolheu
 * (pages/AnaliseTela.tsx; veja docs/arquitetura-do-painel.md, seção 4.7). O jeito de ver muda o quanto aparece:
 * - simples: 2 cartões depois da manchete e "Ver mais", sem abas;
 * - equilibrado: 5 cartões, abas por assunto;
 * - detalhado: todos, o plano de ação inteiro em lista.
 */
export function Analise(c: Ctx) {
  const a = c.analise
  const nivel = c.perfil.detalhe
  const movimento = useMovimento()
  const desdeAVisita = useDesdeAUltimaVisita(c.idUsuario, a)
  const tela = useTelaViva(c, a)
  const [planejando, setPlanejando] = useState(false)
  // os passos do plano que falam do Planejamento (destino 'analise') abrem a mesa em vez de navegar
  const irPara: Ctx['irPara'] = (p) => (p === 'analise' ? setPlanejando(true) : c.irPara(p))
  // o Kairo redesenha a tela (ao abrir depois de uma mudança, quando algo muda com a aba aberta e no botão Atualizar)
  const raiz = useRef<HTMLDivElement>(null)
  const obra = useRedesenho(c, desdeAVisita, tela, { raiz, blocos: BLOCOS_DO_CONSULTOR, casa: '.an-cabecalho .kairo', pausada: planejando }) // sem-tx
  // o atalho "Planejar o mês" de outra tela (a Início) abre a mesa assim que o Consultor monta
  usePlanejarAoAbrir(c, setPlanejando)
  const humor = useHumorDoKairo(c)

  if (c.contaNova) {
    return (
      <div className="pagina analise">
        <header className="pagina-topo an-cabecalho"><CabecalhoDoKairo humor="calmo" semBola sub={tx('Ele começa a pensar no primeiro lançamento.')} /></header>
        <section className="cartao an-vazio an-apresenta">
          <KairoApresentacao />
          <h2>{tx('O Kairo começa no primeiro lançamento')}</h2>
          <p>{tx('Lance o que entra e o que sai. A cada lançamento, os gráficos se refazem sozinhos.')}</p>
          <div className="an-vazio-acoes">
            <button className="btn primario" onClick={() => c.novoLancamento('saida')}><Icone nome="mais" tamanho={16} /> {tx('Fazer o primeiro lançamento')}</button>
            <button className="btn" onClick={c.importarExtrato}><Icone nome="relatorio" tamanho={16} /> {tx('Importar extrato')}</button>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div ref={raiz} className={`pagina analise obra-raiz an-${nivel} ${movimento === 'reduzido' ? 'parado' : ''}`}>
      {obra.camada}
      <header className="pagina-topo an-cabecalho">
        <CabecalhoDoKairo humor={obra.fase !== 'parada' && obra.fase !== 'pronta' ? 'pensando' : humor} travado={obra.fase !== 'parada' && obra.fase !== 'pronta'}
          sub={nivel === 'simples' ? tx('O que importa hoje, num olhar.') : tx('Uma tela montada para você, refeita a cada lançamento.')} />
        <BotaoAtualizar obra={obra} />
      </header>
      {obra.noTopo && <OQueMudou reanalise={c.reanalise} desdeAVisita={desdeAVisita} max={nivel === 'detalhado' ? 4 : 3} fase={obra.fase} />}
      {/* o plano de pagamentos que a pessoa monta vem primeiro: o Consultor segue as decisões dela */}
      <CartaoDoPlanejamento a={a} planejamento={c.planejamento} aoAbrir={() => setPlanejando(true)} />
      <PerguntaDoMes meses={a.cairo?.qualidade.meses} aoResponder={c.responderMes} />
      <Manchete t={tela} aoIr={(x) => x.destino && c.irPara(x.destino)} />
      <SeuPerfil a={a} nivel={nivel} />
      {!obra.noTopo && <OQueMudou reanalise={c.reanalise} desdeAVisita={desdeAVisita} max={nivel === 'detalhado' ? 4 : 2} />}
      <Agora a={a} nivel={nivel} />
      {nivel === 'detalhado' ? <PlanoDeAcao a={a} aoIr={irPara} /> : <ProximoPasso a={a} aoIr={irPara} />}
      <Objetivo a={a} memoria={c.memoria} nivel={nivel} aoEscolher={c.escolherObjetivo} />
      <JeitoDeFalar a={a} aoEscolher={c.escolherFirmeza} />

      <Faixas t={tela} aoIr={(x) => x.destino && c.irPara(x.destino)} nivel={nivel} />

      {nivel === 'simples' && (
        <button className="vt-mais-detalhe" onClick={c.personalizar}>
          <Icone nome="ano" tamanho={16} /> {tx('Quer ver todos os gráficos? Mudar o jeito de ver')}
        </button>
      )}

      <footer className="an-rodape">
        <label className="an-avisos">
          <Interruptor ligado={c.avisosDaAnalise} aoMudar={c.mudarAvisosDaAnalise} rotulo={tx('Avisar quando a análise mudar')} />
          <span>{tx('Avisar quando a análise mudar')}</span>
        </label>
        <InterruptorDoKairo c={c} />
        <p>{tx('Orientações de educação financeira, feitas com o que você lançou. Não é recomendação de investimento.')}</p>
      </footer>
      {planejando && (
        <Planejamento a={a} planejamento={c.planejamento} salvar={c.salvarPlanejamento} aoFechar={() => setPlanejando(false)}
          aoLancarEntrada={() => { setPlanejando(false); c.novoLancamento('entrada') }}
          faturaDe={(d) => faturaDoDestino(c.faturasAPagar, d)}
          aoPagarFatura={(chave) => { setPlanejando(false); c.pagarFatura(chave, undefined, () => setPlanejando(true)) }} />
      )}
    </div>
  )
}

/**
 * No detalhado: o plano de ação inteiro, em etapas (lib/analise.ts decide a etapa de cada passo): o que não espera, o que
 * vem em seguida e o que fica para quando der, cada uma numa coluna no computador. O que só pede para a pessoa informar
 * algo vai num rodapé, sem número. O "porquê" de cada passo abre ao tocar.
 */
export function PlanoDeAcao({ a, aoIr }: { a: DadosAnalise; aoIr: Ctx['irPara'] }) {
  const [aberto, setAberto] = useState<string | null>(null)
  const [tudo, setTudo] = useState(false)
  const [ref, vivo] = useEmVista<HTMLElement>()
  if (!a.acoes.length) {
    return (
      <section className="cartao an-agora nivel-tudo-certo">
        <span className="an-agora-icone"><Icone nome="check" tamanho={24} /></span>
        <strong>{tx('Nada pedindo ação agora.')}</strong>
      </section>
    )
  }
  const etapaDe = (x: Acao): EtapaDoPlano => x.etapa ?? (x.urgencia === 'urgente' ? 'agora' : x.urgencia === 'importante' ? 'seguida' : 'depois')
  const dados = a.acoes.filter((x) => etapaDe(x) === 'dados')
  const etapas = ETAPAS.map((e) => ({ ...e, passos: a.acoes.filter((x) => etapaDe(x) === e.id) })).filter((e) => e.passos.length)
  const passos = a.acoes.length - dados.length
  let n = 0
  return (
    <section ref={ref} className={`cartao an-plano ${vivo ? 'vivo' : ''}`}>
      <header className="vis-cab">
        <h3><Icone nome="ideia" tamanho={17} /> {tx('Seu plano de ação')}</h3>
        <span className="an-plano-conta">{passos === 1 ? tx('1 passo') : tx('{0} passos', passos)}</span>
      </header>
      {passos > 0 && (
        <div className="an-plano-etapas" style={{ '--colunas': etapas.length } as CSSProperties}>
          {etapas.map((e) => {
            // Muitos passos cansam: o "quando der" mostra 3 e esconde o resto atrás de um botão.
            const visiveis = e.id === 'depois' && !tudo ? e.passos.slice(0, MAX_QUANDO_DER) : e.passos
            const escondidos = e.passos.length - visiveis.length
            return (
              <div key={e.id} className={`an-plano-etapa etapa-${e.id}`}>
                <div className="an-plano-etapa-cab">
                  <Icone nome={e.icone} tamanho={15} />
                  <strong>{e.nome()}</strong>
                  <span>{e.dica()}</span>
                </div>
                <ol>
                  {visiveis.map((x) => {
                    const i = n++
                    return (
                      <li key={x.id} className={aberto === x.id ? 'aberto' : ''} style={{ '--i': i } as CSSProperties}>
                        <span className="an-plano-n">{i + 1}</span>
                        <button className="an-plano-texto" onClick={() => setAberto(aberto === x.id ? null : x.id)} aria-expanded={aberto === x.id}>
                          <strong>{x.titulo}</strong>
                          {x.impacto && <small className="an-plano-ganho">{x.impacto}</small>}
                          {aberto === x.id && <span className="an-plano-porque">{x.porque}<DecisaoExplicada d={x.decisao} /></span>}
                        </button>
                        <button className="an-plano-ir" onClick={() => aoIr(x.destino)}>
                          <span>{x.botao}</span> <Icone nome="seta" tamanho={14} />
                        </button>
                      </li>
                    )
                  })}
                </ol>
                {escondidos > 0 && (
                  <button className="link an-plano-mais" onClick={() => setTudo(true)}>
                    {escondidos === 1 ? tx('Ver mais 1 passo') : tx('Ver mais {0} passos', escondidos)}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
      {dados.length > 0 && (
        <div className="an-plano-dados">
          <span><Icone nome="lista" tamanho={14} /> {tx('Para o plano ficar mais certo')}</span>
          <ul>
            {dados.map((x) => (
              <li key={x.id}>
                <button onClick={() => aoIr(x.destino)} title={x.porque}>{x.titulo} <Icone nome="seta" tamanho={13} /></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

const MAX_QUANDO_DER = 3
const ETAPAS: { id: Exclude<EtapaDoPlano, 'dados'>; nome: () => string; dica: () => string; icone: string }[] = [
  { id: 'agora', nome: () => tx('Agora'), dica: () => tx('Não dá para esperar'), icone: 'relogio' },
  { id: 'seguida', nome: () => tx('Em seguida'), dica: () => tx('Muda o seu mês'), icone: 'seta' },
  { id: 'depois', nome: () => tx('Quando der'), dica: () => tx('Melhora com o tempo'), icone: 'estrela' },
]


/**
 * O que a última mudança fez com a análise ou, sem mudança nesta visita, o que mudou desde a anterior. O retrato da visita
 * fica no navegador (só números), para comparar na próxima.
 */
export function useDesdeAUltimaVisita(id: string, a: DadosAnalise) {
  const chave = `opuscash:analise:${id}`
  const [antes] = useState<Retrato | null>(() => {
    try { return JSON.parse(localStorage.getItem(chave) ?? 'null') as Retrato | null } catch { return null }
  })
  const agora = useRef(a)
  useEffect(() => { agora.current = a }, [a])
  useEffect(() => {
    const guardar = () => { try { localStorage.setItem(chave, JSON.stringify(retratoDe(agora.current))) } catch { /* sem armazenamento */ } }
    window.addEventListener('pagehide', guardar)
    return () => { guardar(); window.removeEventListener('pagehide', guardar) }
  }, [chave])
  return useMemo(() => (antes ? { em: antes.em, mudancas: compararRetratos(antes, retratoDe(a)) } : null), [antes, a])
}

/** O que o Kairo redesenha no Consultor, de cima para baixo: cada bloco da página e cada cartão da tela viva. */
const blocosDe = (dentro: string) => [
  `${dentro} > :not(.obra, .an-cabecalho, .an-kairo-faixa, .an-mudou.ao-vivo, .an-feed-area, .an-rodape)`, // sem-tx
  `${dentro} > .an-feed-area > .an-feed-cab`, `${dentro} > .an-feed-area > .an-tela > *`, // sem-tx
].join(', ')
export const BLOCOS_DO_CONSULTOR = blocosDe(':scope')
/** No celular, só a tela que o Consultor montou (o topo colorido e as ações não mudam). */
export const BLOCOS_DO_CONSULTOR_MOVEL = blocosDe(':scope > .consultor-movel-tela') // sem-tx

/**
 * Quando o Kairo redesenha o Consultor (components/ObraDoKairo.tsx):
 * - ao abrir a aba depois de uma mudança feita em outra tela (um lançamento, uma dívida, uma conta paga), uma vez por
 *   mudança; ou, na primeira visita da sessão, quando algo mudou desde a anterior. O cartão "o que mudou" vem para o topo e
 *   conta, junto com o Kairo, o que ele está fazendo. Quem chegou pelo "Planejar o mês" vai direto para a mesa, sem obra;
 * - quando uma mudança acontece com a aba aberta (respondeu a pergunta do mês, lançou pelo atalho): ele redesenha só o que
 *   está na tela, sem mudar nada de lugar. Com a mesa do planejamento aberta ou a aba escondida, não: o botão Atualizar
 *   ganha um ponto de "novidade" e a pessoa redesenha quando quiser;
 * - no botão Atualizar: ele lê tudo do banco de novo (o que foi lançado em outro aparelho entra), passa a usar o que
 *   aprendeu do jeito da pessoa nesta visita e redesenha. No fim diz se achou novidade ou se estava tudo em dia.
 * A abertura do app passa primeiro (antes, a montagem rodava escondida atrás dela).
 */
let reanaliseVista = 0
let visitaMontada = false
export function useRedesenho(c: Pick<Ctx, 'reanalise' | 'contaNova' | 'planejarAoAbrir' | 'atualizarDados'>, desdeAVisita: { mudancas: Mudanca[] } | null, tela: Tela,
  o: { raiz: RefObject<HTMLElement | null>; blocos: string; casa: string; ancora?: string; pausada: boolean }) {
  const [noTopo] = useState(() => !c.contaNova && !c.planejarAoAbrir && (c.reanalise?.mudancas.length
    ? c.reanalise.em.getTime() > reanaliseVista
    : !visitaMontada && !!desdeAVisita?.mudancas.length))
  const obra = useObraDoKairo({ raiz: o.raiz, blocos: o.blocos, casa: o.casa, ancora: o.ancora })
  const [pendente, setPendente] = useState(false)
  const ultima = useRef(c.reanalise)
  useEffect(() => { ultima.current = c.reanalise }, [c.reanalise])

  // ao abrir
  useEffect(() => {
    if (c.reanalise) reanaliseVista = Math.max(reanaliseVista, c.reanalise.em.getTime())
    visitaMontada = true
    if (noTopo) obra.comecar({ lendo: true, fim: () => tx('Pronto, tela nova!') })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // uma mudança com a aba aberta
  useEffect(() => {
    const em = c.reanalise?.mudancas.length ? c.reanalise.em.getTime() : 0
    if (em <= reanaliseVista) return
    reanaliseVista = em
    // a obra em andamento já mostra a mudança (ex.: ela veio do próprio Atualizar)
    if (obra.ocupada) return
    if (o.pausada || document.hidden) { setPendente(true); return }
    obra.comecar({ fim: () => tx('Pronto, redesenhei com a mudança!') })
  }, [c.reanalise]) // eslint-disable-line react-hooks/exhaustive-deps

  const atualizar = () => {
    const antes = ultima.current?.em.getTime() ?? 0
    const comecou = obra.comecar({
      buscar: async () => {
        await c.atualizarDados()
        tela.refazer()
      },
      fim: () => ((ultima.current?.em.getTime() ?? 0) > antes ? tx('Pronto! Achei novidades.') : tx('Tudo em dia!')),
    })
    if (comecou) setPendente(false)
  }
  return { ...obra, noTopo, pendente, atualizar }
}

/** O botão Atualizar: busca de novo e o Kairo redesenha. Ganha um ponto quando há mudança que a tela ainda não mostrou. */
export function BotaoAtualizar({ obra, compacto }: { obra: { ocupada: boolean; pendente: boolean; atualizar: () => void }; compacto?: boolean }) {
  const rotulo = obra.ocupada ? tx('Atualizando…') : tx('Atualizar')
  return (
    <button className={`btn an-atualizar ${compacto ? 'compacto' : ''} ${obra.ocupada ? 'girando' : ''}`} onClick={obra.atualizar} disabled={obra.ocupada}
      aria-label={compacto ? rotulo : undefined} title={tx('Buscar os dados de novo e redesenhar a tela')}>
      <Icone nome="atualizar" tamanho={16} />
      {!compacto && <span>{rotulo}</span>}
      {obra.pendente && !obra.ocupada && <i className="an-atualizar-ponto" aria-label={tx('Há novidades')} />}
    </button>
  )
}

/**
 * Só aparece quando algo mudou de fato. Cabeçalho (o selo, o título, quando e a nota de → para) e as mudanças em blocos,
 * com a seta subindo ou descendo. Com `fase` (a obra do Kairo ao abrir a aba, useRedesenho acima), fica no topo: o título diz
 * "Refazendo sua tela…" enquanto ele redesenha e, pronto, "Refiz sua tela" e a lista aparece.
 */
export function OQueMudou({ reanalise, desdeAVisita, max, fase }: { reanalise: Ctx['reanalise']; desdeAVisita: { em: string; mudancas: Mudanca[] } | null; max: number; fase?: FaseDaObra }) {
  const aoVivo = fase !== undefined
  // enquanto o Kairo redesenha, o título diz o que ele está fazendo; pronto, aparece a lista do que mudou
  const refazendo = aoVivo && fase !== 'parada' && fase !== 'pronta'
  const lista = reanalise?.mudancas.length ? reanalise.mudancas : desdeAVisita?.mudancas ?? []
  if (!lista.length) return null
  const quando = reanalise?.mudancas.length ? tx('Agora há pouco') : tx('Desde {0}', fmtDataCurta(desdeAVisita!.em.slice(0, 10)))
  const nota = reanalise?.mudancas.length && reanalise.nota !== null && reanalise.notaAntes !== null && reanalise.nota !== reanalise.notaAntes
    ? { de: reanalise.notaAntes, para: reanalise.nota } : null
  const mostradas = lista.slice(0, max)
  const resto = lista.length - mostradas.length
  return (
    <section className={`cartao an-mudou ${aoVivo ? 'ao-vivo' : ''} ${refazendo ? 'refazendo' : ''}`} aria-label={refazendo ? tx('Refazendo sua tela…') : aoVivo ? tx('Refiz sua tela') : tx('O que mudou')}>
      <header className="an-mudou-cab">
        <span className="an-mudou-selo" aria-hidden="true">{aoVivo ? <Kairo humor={refazendo ? 'pensando' : 'feliz'} tamanho={30} /> : <Icone nome="historico" tamanho={18} />}</span>
        {/* ao vivo, a troca "Refazendo…" → "Refiz" é anunciada a quem usa leitor de tela */}
        <span className="an-mudou-textos" aria-live={aoVivo ? 'polite' : undefined}>
          {aoVivo ? <b key={refazendo ? 'a' : 'b'} className="an-mudou-titulo">{refazendo ? tx('Refazendo sua tela…') : tx('Refiz sua tela')}</b> : <b>{tx('O que mudou')}</b>}
          <small>{quando}{lista.length > 1 && ` · ${lista.length === 1 ? tx('1 mudança') : tx('{0} mudanças', lista.length)}`}</small>
        </span>
        {nota && (
          <span className={`an-mudou-nota ${nota.para > nota.de ? 'bom' : 'ruim'}`}>
            <small>{tx('Nota')}</small> {nota.de} <Icone nome="seta" tamanho={12} /> <b>{nota.para}</b>
          </span>
        )}
      </header>
      <ul className="an-mudou-lista">
        {mostradas.map((m, i) => (
          <li key={i} className={m.tom} style={{ '--i': i } as CSSProperties}>
            <span className="an-mudou-seta"><Icone nome={m.tom === 'bom' ? 'sobe' : m.tom === 'ruim' ? 'desce' : 'seta'} tamanho={14} /></span>
            <span className="an-mudou-texto">{m.texto}</span>
          </li>
        ))}
        {resto > 0 && <li className="an-mudou-mais" style={{ '--i': mostradas.length } as CSSProperties}>{tx('+{0}', resto)}</li>}
      </ul>
    </section>
  )
}

/** Quando outra tela pediu o Planejar o mês (o atalho da Início), abre a mesa assim que o Consultor aparece. */
export function usePlanejarAoAbrir(c: Pick<Ctx, 'planejarAoAbrir' | 'planejamentoAberto'>, abrir: (v: boolean) => void) {
  useEffect(() => {
    if (!c.planejarAoAbrir) return
    abrir(true)
    c.planejamentoAberto()
  }, [c.planejarAoAbrir]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** O humor do Kairo com o que ele sabe agora (o mesmo do Kairo solto nas outras telas). */
export function useHumorDoKairo(c: Pick<Ctx, 'analise' | 'conselhos'>) {
  return useMemo(() => humorDe(c.analise, falasDoKairo(c.analise, c.conselhos)), [c.analise, c.conselhos])
}

/** O topo da aba: o Kairo em pessoa, com o humor do dinheiro, o nome e a frase do jeito de ver. */
export function CabecalhoDoKairo({ humor, sub, semBola, travado }: { humor: ReturnType<typeof humorDe>; sub: string; semBola?: boolean; travado?: boolean }) {
  return (
    <div className="an-kairo-cab">
      {/* ele reage a tudo e dá para arrancá-lo do lugar (components/KairoArrancavel.tsx) */}
      {!semBola && <KairoArrancavel humor={humor} tamanho={58} travado={travado} rotulo={tx('Kairo, seu consultor financeiro')} />}
      <div>
        <h1><KairoMarca /></h1>
        <p className="sub">{sub}</p>
      </div>
    </div>
  )
}

/** No pé da aba: o Kairo solto nas outras telas (quem escondeu traz de volta por aqui). */
export function InterruptorDoKairo({ c }: { c: Pick<Ctx, 'kairoVisivel' | 'mudarKairo'> }) {
  return (
    <label className="an-avisos">
      <Interruptor ligado={c.kairoVisivel} aoMudar={c.mudarKairo} rotulo={tx('Mostrar o Kairo nas outras telas')} />
      <span>{tx('Mostrar o Kairo nas outras telas')}</span>
    </label>
  )
}
