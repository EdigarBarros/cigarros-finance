import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { faturaDoDestino } from '../lib/faturasAPagar'
import { compararRetratos, retratoDe, type Acao, type Analise as DadosAnalise, type EtapaDoPlano, type Mudanca, type Retrato } from '../lib/analise'
import { fmtDataCurta } from '../lib/format'
import { useMovimento } from '../lib/tema'
import { Icone } from '../components/Icone'
import { Kairo, KairoMarca } from '../components/Kairo'
import { KairoArrancavel } from '../components/KairoArrancavel'
import { KairoApresentacao } from '../components/KairoApresentacao'
import { CartaoDoAno } from '../components/CartaoDoAno'
import { falasDoKairo, humorDe } from '../lib/kairo'
import { Interruptor } from '../components/ui'
import { useEmVista, useMaisDoKairo } from './analiseApoio'
import { Agora, JeitoDeFalar, Objetivo, ProximoPasso, SeuPerfil } from './AnaliseTopo'
import { Faixas, Manchete, useTelaViva, type Tela } from './AnaliseTela'
import { useObraDoKairo, type FaseDaObra } from '../components/ObraDoKairo'
import { PerguntaDoMes } from '../components/PerguntaDoMes'
import { CartaoDoPlanejamento, Planejamento } from '../components/Planejamento'
import { DecisaoExplicada } from '../components/DecisaoExplicada'
import { frenteDoRoteiro, roteiroDe, type IdSecao, type Jornada } from '../lib/jornada'
import { AberturaDoCapitulo, AntesEAgora, CelebracaoDaFase, Conquistas, faseParaComemorar, HistoriaEmCapitulos, ProximoCapitulo, ProximoMes, SeisMeses, useJornada } from './Jornada'
import type { Ctx } from './contexto'
import { tx } from '../lib/textos'
import './analise.css'

/**
 * Consultor financeiro: a análise de lib/analise.ts em forma de gráficos, refeita a cada mudança nos dados.
 * A tela é montada pelo capítulo da vida financeira em que a pessoa está (lib/jornada.ts, pages/Jornada.tsx): no topo, a
 * abertura do capítulo com o desenho da história dela; depois, na ordem que o capítulo e o objetivo pedem, as conquistas, o
 * antes × agora, o mês que vem, os próximos 6 meses, o próximo capítulo e os blocos de sempre (perfil, agora, próximo passo,
 * objetivo, manchete e a tela viva, com o desenho e o tamanho que o compositor escolheu: pages/AnaliseTela.tsx; veja
 * docs/arquitetura-do-painel.md, seções 4.7 e 4.7.6). Quando o capítulo muda para melhor, o Kairo comemora uma vez.
 * O jeito de ver muda o quanto aparece:
 * - simples: 2 cartões depois da manchete e "Ver mais", sem abas;
 * - equilibrado: 5 cartões, abas por assunto;
 * - detalhado: todos, o plano de ação inteiro em lista.
 */
export function Analise(c: Ctx) {
  const a = c.analise
  const nivel = c.perfil.detalhe
  const movimento = useMovimento()
  const anoNoTopo = c.analiseDoAno.estado.pronto && !c.analiseDoAno.vista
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
  const j = useJornada(a)
  const festa = useFestaDaFase(c, j, obra.fase === 'parada' || obra.fase === 'pronta', planejando)
  const [mais, setMais] = useMaisDoKairo()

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
    <div ref={raiz} className={`pagina analise obra-raiz an-${nivel} capitulo-${j.capitulo.id} ${movimento === 'reduzido' ? 'parado' : ''}`}>
      {obra.camada}
      <header className="pagina-topo an-cabecalho">
        <CabecalhoDoKairo humor={obra.fase !== 'parada' && obra.fase !== 'pronta' ? 'pensando' : humor} travado={obra.fase !== 'parada' && obra.fase !== 'pronta'}
          sub={nivel === 'simples' ? tx('O que importa hoje, num olhar.') : tx('Uma tela montada para o seu momento, refeita a cada lançamento.')} />
        <BotaoAtualizar obra={obra} />
      </header>
      {/* a Análise do ano pronta e ainda não vista abre a tela; vista ("Rever") ou trancada, fica no fim */}
      {anoNoTopo && <CartaoDoAno a={c.analiseDoAno} />}
      {obra.noTopo && <OQueMudou reanalise={c.reanalise} desdeAVisita={desdeAVisita} max={nivel === 'detalhado' ? 4 : 3} fase={obra.fase} />}
      <SecoesDoConsultor c={c} j={j} tela={tela} irPara={irPara} aoPlanejar={() => setPlanejando(true)} mais={mais} aoMais={setMais}
        depoisDaAbertura={!obra.noTopo && <OQueMudou reanalise={c.reanalise} desdeAVisita={desdeAVisita} max={nivel === 'detalhado' ? 4 : 2} />} />

      {nivel === 'simples' && mais && (
        <button className="vt-mais-detalhe" onClick={c.personalizar}>
          <Icone nome="ano" tamanho={16} /> {tx('Quer ver todos os gráficos? Mudar o jeito de ver')}
        </button>
      )}

      {!anoNoTopo && <CartaoDoAno a={c.analiseDoAno} />}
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
      {festa}
    </div>
  )
}

/**
 * Os blocos do Consultor na ordem do roteiro (lib/jornada.ts, roteiroDe): o capítulo monta o esqueleto, o objetivo puxa para
 * cima o que o aproxima dele e só entra o bloco que tem números. A mesma tela no computador e no celular.
 */
export function SecoesDoConsultor({ c, j, tela, irPara, aoPlanejar, depoisDaAbertura, mais, aoMais }: {
  c: Ctx; j: Jornada; tela: Tela; irPara: Ctx['irPara']; aoPlanejar: () => void; depoisDaAbertura: ReactNode
  /** "Ver mais do Kairo" aberto: quem monta a tela guarda, para os atalhos (o Plano, o Objetivo) abrirem antes de rolar. */
  mais: boolean; aoMais: (v: boolean) => void
}) {
  const a = c.analise
  const nivel = c.perfil.detalhe
  // a pergunta do mês só ocupa lugar quando há um mês para perguntar (o mesmo critério de components/PerguntaDoMes.tsx)
  // (respondida, ela continua no lugar enquanto a tela está aberta, para mostrar o "Anotado")
  const perguntaAberta = Boolean(a.cairo?.qualidade.meses.some((m) => m.pergunta && !m.declarado))
  const [houvePergunta, setHouvePergunta] = useState(perguntaAberta)
  if (perguntaAberta && !houvePergunta) setHouvePergunta(true)
  const temPergunta = perguntaAberta || houvePergunta
  const roteiro = useMemo(() => roteiroDe(j, { objetivo: c.memoria.objetivo, temPlanejamento: Boolean(a.quadros?.este), temPergunta, nivel }), [j, c.memoria.objetivo, a.quadros, temPergunta, nivel])
  // de cara, só o que importa para o momento; o resto fica em "Ver mais do Kairo" (lib/jornada.ts, frenteDoRoteiro)
  const urgente = a.acoes.some((x) => x.urgencia === 'urgente')
  const { frente, depois } = useMemo(() => {
    // a manchete e a vitrine só existem com descobertas: sem elas, nem contam
    const tem = (s: IdSecao) => (s === 'manchete' ? tela.tela.pecas.length > 0 : s === 'faixas' ? tela.tela.pecas.length > 1 || tela.tela.escondidos.length > 0 : true)
    return frenteDoRoteiro(roteiro.filter(tem), { nivel, urgente })
  }, [roteiro, nivel, urgente, tela.tela])
  const ir = (x: { destino?: Parameters<Ctx['irPara']>[0] }) => x.destino && c.irPara(x.destino)
  const secao = (id: IdSecao): ReactNode => {
    switch (id) {
      case 'abertura': return <AberturaDoCapitulo j={j} id={c.idUsuario} />
      case 'conquistas': return <Conquistas j={j} />
      case 'antes-agora': return <AntesEAgora j={j} />
      case 'proximo-mes': return <ProximoMes j={j} />
      case 'seis-meses': return <SeisMeses j={j} hoje={a.hoje} />
      case 'proximo-capitulo': return <ProximoCapitulo j={j} />
      case 'historia': return <HistoriaEmCapitulos j={j} />
      // o plano de pagamentos que a pessoa monta: o Consultor segue as decisões dela
      case 'planejamento': return <CartaoDoPlanejamento a={a} planejamento={c.planejamento} aoAbrir={aoPlanejar} />
      case 'pergunta': return <PerguntaDoMes meses={a.cairo?.qualidade.meses} aoResponder={c.responderMes} />
      case 'manchete': return <Manchete t={tela} aoIr={ir} />
      case 'perfil': return <SeuPerfil a={a} nivel={nivel} />
      case 'agora': return <Agora a={a} nivel={nivel} />
      case 'passo': return nivel === 'detalhado' ? <PlanoDeAcao a={a} aoIr={irPara} /> : <ProximoPasso a={a} aoIr={irPara} />
      case 'objetivo': return <Objetivo a={a} memoria={c.memoria} nivel={nivel} aoEscolher={c.escolherObjetivo} />
      case 'firmeza': return <JeitoDeFalar a={a} aoEscolher={c.escolherFirmeza} />
      case 'faixas': return <Faixas t={tela} aoIr={ir} nivel={nivel} naFrente={DESCOBERTAS_NA_FRENTE[nivel]} />
    }
  }
  return (
    <>
      {frente.map((id, i) => (
        <Fragment key={id}>
          {secao(id)}
          {i === 0 && depoisDaAbertura}
        </Fragment>
      ))}
      {depois.length > 0 && <MaisDoKairo ids={depois} aberto={mais} aoMudar={aoMais} />}
      {mais && depois.map((id) => <Fragment key={id}>{secao(id)}</Fragment>)}
    </>
  )
}

/** No Consultor, quantas descobertas do "Montado para você" antes de "Ver mais" (até o detalhado começa por poucas). */
const DESCOBERTAS_NA_FRENTE = { simples: 2, equilibrado: 4, detalhado: 6 } as const

/** O nome de cada bloco, para o "Ver mais do Kairo" dizer o que tem dentro. */
const NOME_DA_SECAO: Record<IdSecao, () => string> = {
  abertura: () => tx('Seu capítulo'), conquistas: () => tx('Suas conquistas'), 'antes-agora': () => tx('Antes × agora'),
  'proximo-mes': () => tx('O mês que vem'), 'seis-meses': () => tx('Daqui a 6 meses'), 'proximo-capitulo': () => tx('O próximo capítulo'),
  historia: () => tx('Sua história'), planejamento: () => tx('Planejar o mês'), pergunta: () => tx('A pergunta do mês'),
  manchete: () => tx('Destaque de hoje'), perfil: () => tx('Seu perfil'), agora: () => tx('Sua nota e o mês'),
  passo: () => tx('Seu plano de ação'), objetivo: () => tx('Seu objetivo'), firmeza: () => tx('Como eu falo com você'), faixas: () => tx('Montado para você'),
}

/**
 * A porta para o resto do Consultor: fechada, diz o que tem dentro (os 3 primeiros nomes e quantos mais); aberta, os blocos
 * aparecem logo abaixo, na ordem do roteiro, e o botão vira "Mostrar menos".
 */
function MaisDoKairo({ ids, aberto, aoMudar }: { ids: IdSecao[]; aberto: boolean; aoMudar: (v: boolean) => void }) {
  const nomes = ids.slice(0, 3).map((id) => NOME_DA_SECAO[id]())
  const resto = ids.length - nomes.length
  return (
    <div className={`an-mais-kairo ${aberto ? 'aberto' : ''}`}>
      <button className="an-mais-kairo-botao" onClick={() => aoMudar(!aberto)} aria-expanded={aberto}>
        <span className="an-mais-kairo-ic" aria-hidden="true"><Icone nome={aberto ? 'cima' : 'abaixo'} tamanho={17} /></span>
        <span className="an-mais-kairo-textos">
          <b>{aberto ? tx('Mostrar menos') : tx('Ver mais do Kairo')}</b>
          {!aberto && <small>{resto > 0 ? tx('{0} e mais {1}', nomes.join(' · '), resto) : nomes.join(' · ')}</small>}
        </span>
      </button>
    </div>
  )
}

/**
 * A comemoração da fase nova (pages/Jornada.tsx): uma vez por mudança de capítulo para melhor, quando a tela está pronta
 * (depois do redesenho do Kairo) e sem a mesa do planejamento aberta. Fechou, fica marcada no perfil.
 */
export function useFestaDaFase(c: Pick<Ctx, 'perfil' | 'faseVista' | 'contaNova'>, j: Jornada, pronta: boolean, ocupada: boolean) {
  const marca = faseParaComemorar(j)
  const [fechada, setFechada] = useState<string | null>(null)
  if (!marca || c.contaNova || !pronta || ocupada || fechada === marca || c.perfil.dispensadas.includes(marca)) return null
  return <CelebracaoDaFase j={j} aoFechar={() => { setFechada(marca); c.faseVista(marca) }} />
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
  const todasAsEtapas = ETAPAS.map((e) => ({ ...e, passos: a.acoes.filter((x) => etapaDe(x) === e.id) })).filter((e) => e.passos.length)
  const passos = a.acoes.length - dados.length
  // Muitos passos cansam: de cara, até MAX_PASSOS, na ordem das etapas; o que não espera (Agora) aparece sempre inteiro
  const etapas = todasAsEtapas.map((e, k) => {
    const antes = todasAsEtapas.slice(0, k).reduce((t, x) => t + x.passos.length, 0)
    const visiveis = tudo || e.id === 'agora' ? e.passos : e.passos.slice(0, Math.max(0, MAX_PASSOS - antes))
    return { ...e, visiveis }
  }).filter((e) => e.visiveis.length)
  const escondidos = passos - etapas.reduce((t, e) => t + e.visiveis.length, 0)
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
            const visiveis = e.visiveis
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
              </div>
            )
          })}
        </div>
      )}
      {escondidos > 0 && (
        <button className="link an-plano-mais" onClick={() => setTudo(true)}>
          {escondidos === 1 ? tx('Ver mais 1 passo') : tx('Ver mais {0} passos', escondidos)}
        </button>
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

const MAX_PASSOS = 4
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
  `${dentro} > :not(.obra, .an-cabecalho, .an-kairo-faixa, .an-mudou.ao-vivo, .an-feed-area, .an-mais-kairo, .an-rodape, .vt-mais-detalhe)`, // sem-tx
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
      {!semBola && <KairoArrancavel humor={humor} tamanho={58} travado={travado} rotulo={tx('Kairo')} />}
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
