import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Analise } from '../lib/analise'
import type { Conselho } from '../lib/conselheiro'
import { MESES_NOME, valoresEstaoOcultos } from '../lib/format'
import { falasDaTela, falasDoKairo, humorDe, humorDoTom, type FalaDoKairo } from '../lib/kairo'
import { comentariosDaTela, cumprimento, escolherComentario, nadaDeNovo, type Comentario, type EntradaKairoDiz, type MemoriaDoKairo } from '../lib/kairoDiz'
import { tx } from '../lib/textos'
import { fmtCurto } from '../lib/visuais'
import type { Pagina } from '../pages/contexto'
import { Icone } from './Icone'
import { type Careta } from './Kairo'
import { KairoArrancavel } from './KairoArrancavel'

/** As telas que ele já visitou voando nesta visita ao app: em cada uma, o passeio acontece uma vez só. */
const visitadas = new Set<string>()
/** O que ele já disse sozinho nesta visita: não repete o mesmo assunto de tela em tela. */
const jaFalou = new Set<string>()
let apresentou = false
/** Para não incomodar: no máximo {MAX_PASSEIOS} passeios por visita e um intervalo mínimo entre eles. */
const MAX_PASSEIOS = 3
const INTERVALO_ENTRE_PASSEIOS = 3 * 60 * 1000
let passeios = 0
let ultimoPasseio = 0

/** Quanto tempo ele fica pousado falando antes de voltar para o canto (com o ponteiro em cima, espera). */
const TEMPO_POUSADO = 4800
/**
 * Os jeitos de chegar na tela, em rodízio (um por passeio): o voo reto que estica, a cambalhota no ar, o quique de mola, subir
 * pela beirada de baixo da tela e cair do alto. Assim o passeio não fica igual de tela em tela.
 */
const JEITOS = ['reto', 'cambalhota', 'sobe', 'quique', 'cai'] as const
type Jeito = (typeof JEITOS)[number]
let vezDoJeito = 0
/** E as caras de quem está lendo a tela antes de falar. */
const LENDO: Careta[] = ['pensando', 'curioso', 'desconfiado', 'pensando', 'surpreso']

type Fase = 'parado' | 'indo' | 'pousado' | 'voltando'
interface Ponto { x: number; y: number }
interface Dito { titulo: string; sub: string; oi?: string; f: FalaDoKairo | null; tom: string; careta: Careta; acao?: () => void }

/** O que ele já disse (lib/kairoDiz.ts): no aparelho, por conta, para o mesmo assunto não voltar todo dia. */
const chaveDaMemoria = (id: string) => `opuscash:kairo:ditos:${id}`
function lerMemoria(id: string): MemoriaDoKairo {
  try { const x = JSON.parse(localStorage.getItem(chaveDaMemoria(id)) ?? '{}'); return x && typeof x === 'object' ? x : {} } catch { return {} }
}
function gravarMemoria(id: string, m: MemoriaDoKairo) {
  try { localStorage.setItem(chaveDaMemoria(id), JSON.stringify(m)) } catch { /* sem espaço: ele só repete mais */ }
}
const tomDoComentario = (c: Comentario) => (c.tom === 'ruim' ? 'atencao' : c.tom === 'bom' ? 'bom' : 'info')
const hojeLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/**
 * O Kairo solto, em todas as telas do painel menos a dele (o Consultor, onde ele está no topo). Feito como o assistente
 * do vídeo de referência:
 * - Fica no canto numa pílula ("Kairo"), boiando, com o humor do dinheiro e um número quando a tela aberta tem algo
 *   importante. Passando o ponteiro, ele sorri.
 * - Só quando a tela tem algo importante (ou para se apresentar, na primeira vez), no máximo 3 vezes por visita e com
 *   intervalo de 3 minutos, ele sai do canto voando (esticado na direção do
 *   voo), pousa logo acima do canto, sem cobrir a tela (amassa ao pousar e solta uma ondinha), olha em volta lendo e diz o
 *   que viu num balãozinho: o mais importante da tela, ou que está tudo certo. Na primeira tela, se apresenta. Depois
 *   volta encolhendo para o canto. Tocar nele pousado abre o painel; tocar fora ou rolar a tela o manda de volta.
 * - Tocado no canto, abre o painel: ele grande no topo ("Oi, Marina. Eu sou o Kairo."), a nota e o que ele tem a dizer
 *   sobre a tela aberta (o plano de ação, o conselheiro e os sinais que levam a ela), com o botão que resolve, o
 *   "Agora não" dos conselhos, a análise completa e o Planejar o mês.
 * - Com "Animações reduzidas" ele não voa: só mostra o balão parado no canto quando a tela tem algo importante.
 * - "Esconder o Kairo" tira ele daqui; o interruptor do pé do Consultor traz de volta.
 */
export function KairoFlutuante({ pagina, nome, a, conselhos, vistas, irPara, aoDispensar, aoPlanejar, aoEsconder, dados, idUsuario = '', aoAbrirAno }: {
  pagina: Pagina
  /** O que ele lê para comentar a tela (lib/kairoDiz.ts): lançamentos, dívidas, metas, contas do mês, a análise do ano. */
  dados?: Omit<EntradaKairoDiz, 'a' | 'hojeIso'>
  /** Para a memória do que ele já disse ficar separada por conta. */
  idUsuario?: string
  /** Abre a Análise do ano (quando ela está pronta, ele conta em qualquer tela). */
  aoAbrirAno?: () => void
  /** O primeiro nome da pessoa, para ele cumprimentar. */
  nome: string
  a: Analise | null
  conselhos: Conselho[]
  /** perfil.dispensadas: a fase nova já vista no Consultor deixa de ser fixa aqui. */
  vistas: readonly string[]
  irPara: (p: Pagina) => void
  aoDispensar: (idConselho: string) => void
  aoPlanejar: () => void
  aoEsconder: () => void
}) {
  const todas = useMemo(() => falasDoKairo(a, conselhos, vistas), [a, conselhos, vistas])
  const { daqui, deOutras } = useMemo(() => falasDaTela(pagina, todas), [pagina, todas])
  const fixas = deOutras.filter((f) => f.fixa)
  const outras = deOutras.filter((f) => !f.fixa)
  const importantes = daqui.filter((f) => f.tom === 'urgente' || f.tom === 'atencao').length
  const humorBase = humorDe(a, daqui.length ? daqui : todas)

  const [aberto, setAberto] = useState(false)
  const [sobre, setSobre] = useState(false)
  const painel = useRef<HTMLDivElement>(null)
  const doca = useRef<HTMLButtonElement>(null)
  const balaoVoador = useRef<HTMLButtonElement>(null)

  // ---------- o passeio: voa até a tela, lê, fala e volta ----------
  const [fase, setFase] = useState<Fase>('parado')
  const [pos, setPos] = useState<Ponto>({ x: 0, y: 0 })
  const [de, setDe] = useState<Ponto>({ x: 0, y: 0 })
  const [careta, setCareta] = useState<Careta | null>(null)
  const [fala, setFala] = useState<Dito | null>(null)
  const timers = useRef<number[]>([])
  const sobreOVoador = useRef(false)
  const limpar = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = [] }
  const depois = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)) }

  const centroDaDoca = (): Ponto => {
    const r = doca.current?.querySelector('.kairo')?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth - 50, y: innerHeight - 50 }
  }
  const voltar = () => {
    limpar()
    setFala(null)
    setCareta(null)
    setFase((f) => (f === 'parado' ? f : 'voltando'))
    setDe(pos)
    setPos(centroDaDoca())
    depois(850, () => setFase('parado'))
  }

  // o que dizer ao pousar nesta tela: o importante desta tela (ou a fase nova, que ele conta em qualquer tela até a pessoa ver
  // no Consultor); sem nada importante, um comentário da tela (lib/kairoDiz.ts), sem repetir o que já disse nos últimos dias
  const primeira = daqui.find((f) => (f.tom === 'urgente' || f.tom === 'atencao') && !jaFalou.has(f.id))
    ?? [...daqui, ...deOutras].find((f) => f.fixa && !jaFalou.has(f.id))
  const oQueDizer = (): Dito | null => {
    const memoria = lerMemoria(idUsuario)
    const conhece = Object.keys(memoria).length > 0
    const hojeIso = hojeLocal()
    const semente = Math.floor(Math.random() * 1e6)
    const oi = !apresentou ? cumprimento(nome, new Date().getHours(), false, semente) : undefined
    if (!apresentou && !conhece) {
      gravarMemoria(idUsuario, { ...memoria, oi: { em: hojeIso, n: 1 } })
      return { titulo: cumprimento(nome, 0, true, 0), sub: tx('Estou de olho nos seus números.'), f: null, tom: 'bom', careta: 'feliz' }
    }
    if (primeira) return { titulo: primeira.titulo, sub: tx('Toque em mim para ver o que fazer'), oi, f: primeira, tom: primeira.tom, careta: humorDoTom(primeira.tom) }
    if (!a) return null
    const lista = dados ? comentariosDaTela(pagina, { ...dados, a, hojeIso }) : []
    const r = escolherComentario(lista, memoria, hojeIso, semente, nadaDeNovo(a.firmeza))
    if (!r) return null
    gravarMemoria(idUsuario, r.memoria)
    const doAno = r.c.id.startsWith('ano:analise') && aoAbrirAno
    return { titulo: r.texto, sub: doAno ? tx('Toque para abrir') : '', oi, f: null, tom: tomDoComentario(r.c), careta: r.c.cara, acao: doAno ? aoAbrirAno : undefined }
  }
  const [jeito, setJeito] = useState<Jeito>('reto')

  useEffect(() => {
    if (aberto || visitadas.has(pagina)) return
    let t = 0
    const tentar = () => {
      // a abertura do app (components/Abertura.tsx) ainda na tela: espera ela sair
      if (document.querySelector('.abertura')) { t = window.setTimeout(tentar, 400); return }
      if (visitadas.has(pagina)) return
      visitadas.add(pagina)
      // menos invasivo: só passeia se tem algo importante (ou para se apresentar), respeitando o limite e o intervalo.
      // O resto do tempo ele fica quieto no canto, com o número no ponto.
      // (o limite vem antes: escolher o que dizer grava na memória que ele já disse aquilo)
      if (apresentou && (passeios >= MAX_PASSEIOS || Date.now() - ultimoPasseio < INTERVALO_ENTRE_PASSEIOS)) return
      const dito = oQueDizer()
      if (!dito) return
      passeios++; ultimoPasseio = Date.now()
      if (dito.f) jaFalou.add(dito.f.id)
      if (document.documentElement.dataset.movimento === 'reduzido') {
        // sem voo: o balão parado no canto, só para se apresentar ou quando a tela tem algo importante
        if (dito.f || dito.acao || !apresentou) { apresentou = true; setFala(dito); depois(TEMPO_POUSADO + 2000, () => setFala(null)) }
        return
      }
      apresentou = true
      // se ainda estava pousado na tela de antes, o relógio daquele voo não manda mais nele
      limpar()
      const alvo = alvoDaTela(centroDaDoca())
      const j = JEITOS[vezDoJeito % JEITOS.length]
      const lendo = LENDO[vezDoJeito % LENDO.length]
      vezDoJeito++
      // de onde ele sai: da pílula, de baixo da tela (sobe) ou de cima (cai)
      const inicio = j === 'sobe' ? { x: alvo.x, y: innerHeight + 60 } : j === 'cai' ? { x: alvo.x, y: -60 } : centroDaDoca()
      setJeito(j)
      setDe(inicio); setPos(inicio); setFase('indo'); setCareta(j === 'cai' ? 'assustado' : j === 'sobe' ? 'curioso' : 'surpreso')
      requestAnimationFrame(() => requestAnimationFrame(() => setPos(alvo)))
      // pousa, olha em volta lendo e fala com a cara do que achou
      depois(1000, () => setFase('pousado'))
      depois(1500, () => setCareta(lendo))
      depois(2500, () => { setCareta(dito.careta); setFala(dito) })
      // depois da primeira cara, ele volta a viver sozinho (pisca, olha em volta) com o humor do que disse
      depois(3700, () => setCareta(null))
      depois(2500 + TEMPO_POUSADO, () => { if (!sobreOVoador.current) voltar() })
    }
    t = window.setTimeout(tentar, 900)
    return () => window.clearTimeout(t)
  }, [pagina, aberto]) // eslint-disable-line react-hooks/exhaustive-deps

  // o balão fica centrado no Kairo; perto da borda, desliza para dentro da tela. Mede onde o Kairo está de verdade agora
  // (se o voo ainda não acabou, refaz quando acabar), então não depende de quanto o app demorou para carregar
  useLayoutEffect(() => {
    const el = balaoVoador.current, voador = el?.parentElement
    if (!el || !voador) return
    const ajustar = () => {
      const margem = 8, w = el.offsetWidth, x = voador.getBoundingClientRect().left, esq = x - w / 2
      const dx = Math.max(margem - esq, 0) - Math.max(esq + w - (document.documentElement.clientWidth - margem), 0)
      el.style.setProperty('--dx', `${dx}px`)
    }
    ajustar()
    voador.addEventListener('transitionend', ajustar)
    return () => voador.removeEventListener('transitionend', ajustar)
  }, [fala, fase])

  // trocar de tela, rolar ou tocar fora no meio do passeio: ele volta para o canto
  useEffect(() => () => limpar(), [])
  useEffect(() => {
    if (fase === 'parado' || fase === 'voltando') return
    const sair = () => voltar()
    const fora = (e: PointerEvent) => { if (!(e.target as Element).closest?.('.kairo-voador')) voltar() }
    window.addEventListener('wheel', sair, { passive: true })
    window.addEventListener('touchmove', sair, { passive: true })
    window.addEventListener('pointerdown', fora)
    window.addEventListener('hashchange', sair)
    return () => {
      window.removeEventListener('wheel', sair); window.removeEventListener('touchmove', sair)
      window.removeEventListener('pointerdown', fora); window.removeEventListener('hashchange', sair)
    }
  }, [fase]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- o painel ----------
  useEffect(() => {
    if (!aberto) return
    painel.current?.focus()
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); doca.current?.focus() } }
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Node
      if (!painel.current?.contains(alvo) && !doca.current?.contains(alvo)) setAberto(false)
    }
    window.addEventListener('keydown', tecla)
    window.addEventListener('pointerdown', fora)
    return () => { window.removeEventListener('keydown', tecla); window.removeEventListener('pointerdown', fora) }
  }, [aberto])

  const abrir = () => { if (fase !== 'parado') voltar(); setFala(null); setAberto((x) => !x) }
  const irA = (p: Pagina) => { setAberto(false); irPara(p) }
  const ir = (f: FalaDoKairo) => irA(f.destino as Pagina)
  // o que está atrasado vira mostrador (o número e a cor dizem tudo): a fala dele não se repete na lista
  const atraso = todas.find((f) => f.id === 'plano:atrasos')
  const mostraVitais = Boolean(a && (a.temFluxo || a.atrasoTotal > 0.009))
  const acoes = [...fixas, ...daqui, ...outras].filter((f) => !(mostraVitais && f.id === 'plano:atrasos')).slice(0, 3)
  const voando = fase !== 'parado'
  const humorDaDoca = fala?.f ? humorDoTom(fala.f.tom) : humorBase
  // a bolinha estica na direção do voo, como uma gota
  const angulo = Math.atan2(pos.y - de.y, pos.x - de.x)
  const grande = innerWidth < 601 ? 62 : 78

  return (
    <div className={`kairo-solto ${aberto ? 'aberto' : ''}`}>
      {fala && !voando && !aberto && (
        <div className={`kairo-balao ${fala.tom}`} role="status" aria-live="polite">
          <button className="kairo-balao-texto" onClick={fala.acao ? () => { setFala(null); fala.acao!() } : fala.f ? abrir : () => setFala(null)}>
            {fala.oi && <small className="kairo-oi">{fala.oi}</small>}
            <b>{fala.titulo}</b>
            {fala.sub && <span>{fala.sub}</span>}
          </button>
          <button className="kairo-balao-fechar" onClick={() => setFala(null)} aria-label={tx('Fechar')}><Icone nome="fechar" tamanho={13} /></button>
        </div>
      )}

      {aberto && (
        <div className="kairo-painel" ref={painel} tabIndex={-1} role="dialog" aria-label={tx('Kairo')}>
          <button className="kairo-painel-fechar" onClick={() => setAberto(false)} aria-label={tx('Fechar')}><Icone nome="fechar" tamanho={16} /></button>
          {/* a nota em anel, com ele dentro: quanto mais cheio, melhor */}
          <header className={`kairo-painel-cab tom-${a?.nota != null ? a.tom : 'nenhum'}`}>
            <AnelDaNota nota={a?.nota ?? null}>
              <KairoArrancavel humor={humorBase} tamanho={62} travado />
            </AnelDaNota>
            {a?.nota != null ? (
              <span className="kairo-painel-nota" aria-label={tx('Nota {0} · {1}', a.nota, a.rotulo)}>
                <span className="kairo-painel-numero"><b>{a.nota}</b><small>/100</small></span>
                <span className="kairo-painel-rotulo">{a.rotulo}</span>
              </span>
            ) : <span className="kairo-painel-nota"><span className="kairo-painel-rotulo">{tx('Ainda aprendendo com os seus lançamentos')}</span></span>}
          </header>

          {a && mostraVitais && <Vitais a={a} atraso={(atraso?.destino as Pagina | undefined) ?? 'contas'} aoIr={irA} />}

          {acoes.length ? (
            <ul className="kairo-painel-falas">
              {acoes.map((f, i) => <Fala key={f.id} f={f} i={i} aoIr={ir} aoDispensar={aoDispensar} />)}
            </ul>
          ) : <p className="kairo-painel-vazio"><Icone nome="check" tamanho={16} /> {tx('Nesta tela, nada pede atenção agora.')}</p>}

          <footer className="kairo-painel-pe">
            <button className="btn primario" onClick={() => irA('analise')}><Icone nome="kairo" tamanho={17} /> {tx('Kairo')}</button>
            {a?.quadros && <button className="btn" onClick={() => { setAberto(false); aoPlanejar() }}><Icone nome="calendario" tamanho={17} /> {tx('Planejar')}</button>}
            <button className="kairo-esconder" onClick={() => { setAberto(false); aoEsconder() }} aria-label={tx('Esconder o Kairo')} title={tx('Esconder o Kairo')}>
              <Icone nome="olho-fechado" tamanho={17} />
            </button>
          </footer>
        </div>
      )}

      {/* no canto: a pílula com ele dentro (vazia enquanto ele passeia) */}
      <button ref={doca} className={`kairo-doca ${voando ? 'fora' : ''}`} onClick={abrir} aria-expanded={aberto}
        onPointerEnter={() => setSobre(true)} onPointerLeave={() => setSobre(false)}
        aria-label={importantes ? (importantes === 1 ? tx('Kairo: 1 coisa para ver nesta tela') : tx('Kairo: {0} coisas para ver nesta tela', importantes)) : tx('Falar com o Kairo')}
        title={tx('Kairo')}>
        <KairoArrancavel humor={humorDaDoca} careta={sobre || aberto ? 'feliz' : null} tamanho={34} travado />
        <span className="kairo-doca-nome">Kairo</span>
        {importantes > 0 && !aberto && <b className="kairo-ponto" aria-hidden="true">{importantes}</b>}
      </button>

      {/* o Kairo que voa pela tela */}
      {voando && (
        <div className={`kairo-voador ${fase} j-${jeito}`} style={{ '--x': `${pos.x}px`, '--y': `${pos.y}px`, '--ang': `${angulo}rad`, '--g': `${grande}px` } as CSSProperties}
          onPointerEnter={() => { sobreOVoador.current = true }}
          onPointerLeave={() => { sobreOVoador.current = false }}>
          <button className="kairo-voador-bola" onClick={abrir} aria-label={tx('Falar com o Kairo')}>
            <span className="kairo-voador-estica"><KairoArrancavel humor={fala ? (fala.f ? humorDoTom(fala.f.tom) : 'feliz') : humorBase} careta={careta} tamanho={grande} travado /></span>
            {fase === 'pousado' && <span className="kairo-onda" aria-hidden="true" />}
          </button>
          {fala && fase === 'pousado' && (
            <button ref={balaoVoador} className={`kairo-voador-fala ${fala.tom}`} onClick={fala.acao ? () => { voltar(); fala.acao!() } : fala.f ? abrir : voltar} role="status" aria-live="polite">
              {fala.oi && <small className="kairo-oi">{fala.oi}</small>}
              <b>{fala.titulo}</b>
              {fala.sub && <span>{fala.sub}</span>}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** Onde ele pousa: logo acima do canto onde mora, sem cobrir o conteúdo da tela. */
function alvoDaTela(doca: Ponto): Ponto {
  const largura = innerWidth, altura = innerHeight
  return { x: Math.max(150, Math.min(largura - 150, doca.x)), y: Math.max(170, Math.min(altura - 150, doca.y - 90)) }
}

/** Valor curto para os mostradores: até mil, sem centavos ("R$ 408"); acima, compacto ("R$ 2,1 mil"). */
const curto = (n: number) => fmtCurto(Math.abs(n) < 1000 ? Math.round(n) : n)

/** A nota de 0 a 100 num anel em volta do Kairo. */
function AnelDaNota({ nota, children }: { nota: number | null; children: ReactNode }) {
  const p = nota === null ? 0 : Math.max(0, Math.min(100, nota))
  return (
    <span className="kairo-anel">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="kairo-anel-fundo" cx="50" cy="50" r="44" />
        {p > 0 && <circle className="kairo-anel-cheio" cx="50" cy="50" r="44" pathLength={100} strokeDasharray={`${p} 100`} transform="rotate(-90 50 50)" />}
      </svg>
      {children}
    </span>
  )
}

/**
 * Três mostradores, num olhar e quase sem palavras: o que está atrasado (ou "Em dia"), como o mês deve fechar (entra × sai
 * em barras e o resultado com sinal e cor) e quanto dá para gastar hoje (a barra do dia). Cada um leva até onde se resolve.
 */
function Vitais({ a, atraso, aoIr }: { a: Analise; atraso: Pagina; aoIr: (p: Pagina) => void }) {
  const itens: ReactNode[] = []
  const atrasado = a.atrasoTotal > 0.009
  itens.push(
    <button key="atraso" className={`kairo-vital tom-${atrasado ? 'ruim' : 'bom'}`} onClick={() => aoIr(atrasado ? atraso : 'contas')}
      aria-label={atrasado ? `${tx('Atrasado')}: ${curto(a.atrasoTotal)}` : tx('Nada atrasado')}>
      <span className="kairo-vital-desenho"><span className="kairo-vital-ic"><Icone nome={atrasado ? 'relogio' : 'check'} tamanho={15} /></span></span>
      <b>{atrasado ? curto(a.atrasoTotal) : tx('Em dia')}</b>
      <small>{atrasado ? tx('Atrasado') : tx('Contas')}</small>
    </button>,
  )
  const m = a.mes
  if (m) {
    const sobra = m.resultadoPrevisto >= 0
    const maior = Math.max(1, m.entradasPrevistas, m.saidasPrevistas)
    const valor = curto(Math.abs(m.resultadoPrevisto))
    const mes = MESES_NOME[a.hoje.mes - 1]
    itens.push(
      <button key="mes" className={`kairo-vital tom-${sobra ? 'bom' : 'ruim'}`} onClick={() => aoIr('analise')}
        aria-label={`${mes}: ${sobra ? tx('Deve sobrar') : tx('Pode faltar')} ${valor}`}>
        <span className="kairo-vital-desenho kairo-vital-barras" aria-hidden="true">
          <i className="entra" style={{ '--w': m.entradasPrevistas / maior } as CSSProperties} />
          <i className="sai" style={{ '--w': m.saidasPrevistas / maior } as CSSProperties} />
        </span>
        <b>{valoresEstaoOcultos() ? valor : `${sobra ? '+' : '−'}${valor}`}</b>
        <small>{mes}</small>
      </button>,
    )
  }
  const h = a.plano?.hoje
  if (h) {
    const cheio = h.pode > 0 ? Math.min(1, h.gastou / h.pode) : 1
    const tom = h.pode <= 0 || h.resta < 0 ? 'ruim' : cheio >= 0.8 ? 'medio' : 'bom'
    itens.push(
      <button key="hoje" className={`kairo-vital tom-${tom}`} onClick={() => aoIr('analise')}
        aria-label={`${tx('Hoje você pode gastar')} ${curto(Math.max(0, h.pode))}`}>
        <span className="kairo-vital-desenho kairo-vital-dia" aria-hidden="true"><i style={{ '--w': cheio } as CSSProperties} /></span>
        <b>{curto(Math.max(0, h.pode))}</b>
        <small>{tx('Hoje')}</small>
      </button>,
    )
  }
  return <div className="kairo-vitais" style={{ '--n': itens.length } as CSSProperties}>{itens}</div>
}

/** Uma ação no painel: o ícone na cor da urgência, o título curto e a seta; o toque leva até onde se resolve. */
function Fala({ f, i, aoIr, aoDispensar }: { f: FalaDoKairo; i: number; aoIr: (f: FalaDoKairo) => void; aoDispensar: (id: string) => void }) {
  return (
    <li className={`kairo-fala ${f.tom}`} style={{ '--i': i } as CSSProperties}>
      <button className="kairo-fala-ir" onClick={() => aoIr(f)} title={f.botao || undefined}>
        <span className="kairo-fala-ic" aria-hidden="true"><Icone nome={f.icone} tamanho={17} /></span>
        <b>{f.titulo.replace(/\.$/, '')}</b>
        <Icone nome="dir" tamanho={16} />
      </button>
      {f.origem === 'conselho' && (
        <button className="kairo-fala-nao" onClick={() => aoDispensar(f.idOrigem)} aria-label={tx('Agora não')} title={tx('Agora não')}>
          <Icone nome="fechar" tamanho={13} />
        </button>
      )}
    </li>
  )
}
