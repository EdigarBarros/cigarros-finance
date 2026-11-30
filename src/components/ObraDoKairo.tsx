import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { depoisDaAbertura } from '../lib/abertura'
import { semMovimento } from '../lib/tema'
import { tx } from '../lib/textos'
import { Kairo } from './Kairo'
import './obra-do-kairo.css'

/*
 * A obra do Kairo: o Kairo sai do lugar dele no topo da tela, com dois bracinhos e um lápis, e redesenha a tela na frente
 * da pessoa. Primeiro ele lê/busca e refaz as contas (os bracinhos batucam e saem sinais de conta das mãos); os blocos à
 * vista viram uma planta tracejada e ele voa de um para o outro, de cima para baixo, desenhando cada um (o bloco aparece
 * de cima para baixo enquanto ele desce pintando, e solta faíscas no fim). No fim ele comemora e volta para o lugar dele.
 *
 * Tudo acontece dentro da tela: só os blocos que a pessoa está vendo entram na obra (os de baixo ficam prontos, ninguém
 * os vê mesmo), a camada é recortada na largura da página (nada sai para o lado) e o Kairo nunca passa da borda. No
 * celular, ao abrir a aba, a tela rola até a obra se ela estiver lá embaixo. Ela espera a abertura do app sair (antes,
 * metade da animação rodava escondida atrás dela). Com "Animações reduzidas", nada se mexe: a tela já aparece pronta.
 *
 * Só mexe em `opacity`, `transform` e `clip-path` dos blocos, pela Web Animations API: não troca classe nem a animação de
 * CSS deles (trocar fazia a entrada de cada cartão tocar de novo no fim) e, cancelada, a tela volta exatamente ao que era.
 */
export type FaseDaObra = 'parada' | 'lendo' | 'buscando' | 'contas' | 'montando' | 'pronta'
type Modo = 'chega' | 'voa' | 'contas' | 'pinta' | 'festa' | 'volta'

export interface PedidoDeObra {
  /** Começa lendo o que mudou (ao abrir a aba depois de uma mudança): os blocos já nascem como planta, sem piscar. */
  lendo?: boolean
  /** Busca os dados de novo antes de redesenhar (o botão Atualizar). */
  buscar?: () => Promise<unknown>
  /** O que ele diz no fim, perguntado só no fim (depois de buscar, ele confere se achou novidade). */
  fim: () => string
}

interface Opcoes {
  /** A página: a camada da obra cobre ela inteira (e é recortada nela). */
  raiz: RefObject<HTMLElement | null>
  /** Os blocos que ele redesenha, de cima para baixo (seletor a partir da raiz). */
  blocos: string
  /** O Kairo parado no topo (sai dali e volta para lá). */
  casa: string
  /** No celular, ao abrir: rola a tela para este elemento ficar no topo, se ele estiver lá embaixo. */
  ancora?: string
}

export function useObraDoKairo(o: Opcoes) {
  const [pedido, setPedido] = useState<(PedidoDeObra & { n: number; trazer: boolean }) | null>(null)
  const [fase, setFase] = useState<FaseDaObra>('parada')
  const ocupada = useRef(false)
  const comecar = useCallback((p: PedidoDeObra) => {
    if (ocupada.current) return false
    ocupada.current = true
    setFase(p.lendo ? 'lendo' : p.buscar ? 'buscando' : 'contas')
    setPedido((x) => ({ ...p, n: (x?.n ?? 0) + 1, trazer: Boolean(p.lendo) }))
    return true
  }, [])
  const terminar = useCallback(() => {
    ocupada.current = false
    setFase('parada')
    setPedido(null)
  }, [])
  const camada: ReactNode = pedido
    ? <CamadaDaObra key={pedido.n} o={o} pedido={pedido} aoFase={setFase} aoFim={terminar} />
    : null
  return { fase, comecar, camada, ocupada: pedido !== null }
}

interface Planta { x: number; y: number; w: number; h: number; r: number; estado: 'espera' | 'agora' | 'feita' }
interface Pos { x: number; y: number; ms: number; modo: Modo; visivel: boolean }

const ESPERA_ABERTURA = 250

function CamadaDaObra({ o, pedido, aoFase, aoFim }: {
  o: Opcoes
  pedido: PedidoDeObra & { trazer: boolean }
  aoFase: (f: FaseDaObra) => void
  aoFim: () => void
}) {
  const [plantas, setPlantas] = useState<Planta[]>([])
  const [k, setK] = useState<Pos>({ x: 0, y: 0, ms: 0, modo: 'chega', visivel: false })
  const [fala, setFala] = useState<string | null>(null)
  const [faiscas, setFaiscas] = useState<{ id: number; x: number; y: number }[]>([])
  const [largura, setLargura] = useState(0)
  const [tamanho, setTamanho] = useState(52)
  // a fala anda junto com ele, mas presa do lado de dentro da página (medida a cada frase nova)
  const balao = useRef<HTMLSpanElement>(null)
  const [larguraDaFala, setLarguraDaFala] = useState(180)
  useLayoutEffect(() => { if (balao.current) setLarguraDaFala(balao.current.offsetWidth) }, [fala])

  // tudo roda uma vez por pedido (a camada nasce com uma chave nova a cada pedido)
  useLayoutEffect(() => {
    const raiz = o.raiz.current
    let vivo = true
    const timers: number[] = []
    const animacoes: Animation[] = []
    const espera = (ms: number) => new Promise<void>((r) => { timers.push(window.setTimeout(r, ms)) })
    const fase = (f: FaseDaObra) => { if (vivo) aoFase(f) }
    const acabar = () => { if (vivo) aoFim() }

    // sem movimento: só busca (se for o Atualizar) e pronto
    if (!raiz || semMovimento()) {
      void (async () => {
        try { await pedido.buscar?.() } catch { /* o erro da leitura já aparece no painel */ }
        fase('pronta')
        await espera(pedido.buscar ? 400 : 0)
        acabar()
      })()
      return () => { vivo = false; timers.forEach((t) => window.clearTimeout(t)) }
    }

    const celular = window.matchMedia('(max-width: 900px)').matches
    // o que fica por cima da página: a barra de cima e, no celular, a barra das abas embaixo
    const TOPO = celular ? 72 : 84
    const PE = celular ? 96 : 20
    const K = celular ? 48 : 58
    setTamanho(K)
    const vh = window.innerHeight

    // no celular, ao abrir a aba, a obra (que fica embaixo do topo colorido) vem para a vista
    const ancora = pedido.trazer && o.ancora ? raiz.querySelector<HTMLElement>(o.ancora) : null
    const topoDaAncora = ancora?.getBoundingClientRect().top ?? 0
    const rolar = ancora && topoDaAncora > vh * 0.45 ? Math.round(topoDaAncora - TOPO - 8) : 0

    // os blocos à vista (depois de rolar), de cima para baixo
    const blocos = [...raiz.querySelectorAll<HTMLElement>(o.blocos)].filter((b) => {
      if (getComputedStyle(b).position === 'fixed') return false
      const r = b.getBoundingClientRect()
      return r.height > 8 && r.width > 8 && r.bottom - rolar > TOPO + 24 && r.top - rolar < vh - PE - 24
    }).slice(0, 8)

    // viram planta: somem (na hora, ao abrir a aba; num instante, quando a tela já estava à vista)
    const somem = new Map<HTMLElement, Animation>()
    for (const b of blocos) {
      const a = b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: pedido.lendo ? 0 : 260, easing: 'ease', fill: 'forwards' })
      somem.set(b, a)
    }
    const casa = raiz.querySelector<HTMLElement>(o.casa)
    const casaSome = casa?.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 220, easing: 'ease', fill: 'forwards' })
    if (casaSome) animacoes.push(casaSome)

    const caixa = () => raiz.getBoundingClientRect()
    const raio = (b: HTMLElement) => parseFloat(getComputedStyle(b).borderTopLeftRadius) || 16
    const medir = (b: HTMLElement) => {
      const R = caixa(), r = b.getBoundingClientRect()
      return { x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height, r: raio(b) }
    }
    // a planta já no lugar de quem sumiu (sem um instante em branco entre a abertura e o começo da obra)
    setPlantas(blocos.map((b) => ({ ...medir(b), estado: 'espera' })))
    const W = () => raiz.clientWidth
    // o Kairo (com os bracinhos) nunca passa da borda da página
    const MARGEM = K * 0.95
    const ir = (x: number, y: number, ms: number, modo: Modo) => {
      if (!vivo) return
      const w = W()
      setLargura(w)
      setK({ x: Math.min(Math.max(x, MARGEM), w - MARGEM), y: Math.max(y, K * 0.7), ms, modo, visivel: true })
    }
    const centroDa = (el: HTMLElement | null) => {
      if (!el) return { x: W() / 2, y: Math.max(0, TOPO - caixa().top) + K }
      const R = caixa(), r = el.getBoundingClientRect()
      return { x: r.left - R.left + r.width / 2, y: r.top - R.top + r.height / 2 }
    }
    // a parte da página que está na tela agora, em coordenadas da página
    const vista = () => { const R = caixa(); return { cima: TOPO - R.top, baixo: vh - PE - R.top } }
    let faisca = 0
    const soltarFaiscas = (x: number, y: number) => {
      const id = ++faisca
      setFaiscas((f) => [...f, { id, x, y }])
      timers.push(window.setTimeout(() => vivo && setFaiscas((f) => f.filter((z) => z.id !== id)), 800))
    }

    const rodar = async () => {
      if (rolar) {
        window.scrollBy({ top: rolar, behavior: 'smooth' })
        await espera(520)
      }
      if (!vivo) return
      setPlantas(blocos.map((b) => ({ ...medir(b), estado: 'espera' })))
      // ele sai do lugar dele
      const c0 = centroDa(casa)
      ir(c0.x, c0.y, 0, 'chega')
      await espera(60)
      const v0 = vista()
      const perto = { x: c0.x + (c0.x < W() / 2 ? 70 : -70), y: Math.min(Math.max(c0.y + 26, v0.cima + K), v0.baixo - K) }
      ir(perto.x, perto.y, 620, 'voa')

      if (pedido.lendo) {
        fase('lendo')
        setFala(tx('Lendo o que mudou…'))
        await espera(750)
      }
      if (pedido.buscar) {
        fase('buscando')
        setFala(tx('Buscando novidades…'))
        await Promise.all([pedido.buscar().catch(() => undefined), espera(1000)])
      }
      if (!vivo) return
      fase('contas')
      setFala(tx('Refazendo as contas…'))
      ir(perto.x, perto.y, 300, 'contas')
      await espera(pedido.lendo || pedido.buscar ? 800 : 600)
      if (!vivo) return

      // a busca pode ter trocado os blocos: só os que ainda estão na página
      const vivos = blocos.filter((b) => b.isConnected)
      fase('montando')
      for (let i = 0; i < vivos.length; i++) {
        if (!vivo) return
        const b = vivos[i]
        const p = medir(b)
        setPlantas(blocos.map((x) => ({ ...medir(x), estado: x === b ? 'agora' : vivos.indexOf(x) < i || !x.isConnected ? 'feita' : 'espera' })))
        setFala(vivos.length > 1 ? tx('Desenhando {0} de {1}…', i + 1, vivos.length) : tx('Desenhando a tela…'))
        // voa até o canto de cima do bloco
        const recuo = Math.min(44, p.w * 0.14)
        ir(p.x + recuo, p.y + 6, 360, 'voa')
        await espera(370)
        if (!vivo) return
        // desenha: o bloco aparece de cima para baixo enquanto ele desce pintando, na diagonal, até o fim do que está à vista
        const v = vista()
        const fimVisivel = Math.min(p.y + p.h, v.baixo)
        const parteVisivel = Math.max(0.15, Math.min(1, (fimVisivel - p.y) / p.h))
        const dur = Math.round(Math.min(950, Math.max(520, 340 + (fimVisivel - p.y) * 1)))
        const curva = 'cubic-bezier(.45, 0, .3, 1)'
        somem.get(b)?.cancel()
        const R = p.r
        animacoes.push(b.animate([
          { clipPath: `inset(0 0 100% 0 round ${R}px)`, transform: 'translateY(8px)', offset: 0 },
          { clipPath: `inset(0 0 ${((1 - parteVisivel) * 100).toFixed(1)}% 0 round ${R}px)`, transform: 'translateY(1px)', offset: 0.9 },
          { clipPath: `inset(0 0 0% 0 round ${R}px)`, transform: 'none', offset: 1 },
        ], { duration: dur, easing: curva }))
        const destino = { x: p.x + p.w - recuo, y: fimVisivel - Math.min(K * 0.4, p.h * 0.3) }
        ir(destino.x, destino.y, Math.round(dur * 0.9), 'pinta')
        await espera(Math.round(dur * 0.9))
        soltarFaiscas(Math.min(Math.max(destino.x, MARGEM), W() - MARGEM), destino.y)
        setPlantas((ps) => ps.map((x, j) => (blocos[j] === b ? { ...x, estado: 'feita' } : x)))
      }
      // pronto: comemora e volta para o lugar dele
      if (!vivo) return
      fase('pronta')
      setFala(pedido.fim())
      setK((x) => ({ ...x, ms: 380, modo: 'festa' }))
      await espera(1100)
      if (!vivo) return
      setFala(null)
      const c1 = centroDa(casa)
      ir(c1.x, c1.y, 720, 'volta')
      await espera(640)
      casaSome?.reverse()
      await espera(240)
      setK((x) => ({ ...x, visivel: false }))
      setPlantas([])
      await espera(200)
      acabar()
    }

    const desistir = depoisDaAbertura(() => {
      // a abertura acabou de sair: um respiro antes de começar
      timers.push(window.setTimeout(() => void rodar(), ESPERA_ABERTURA))
    })
    return () => {
      vivo = false
      desistir()
      timers.forEach((t) => window.clearTimeout(t))
      animacoes.forEach((a) => a.cancel())
      somem.forEach((a) => a.cancel())
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const metade = larguraDaFala / 2 + 8
  const falaX = largura ? Math.min(Math.max(k.x, metade), Math.max(metade, largura - metade)) : k.x
  const falaEmbaixo = k.y < 110
  const falaY = falaEmbaixo ? k.y + tamanho / 2 + 16 : k.y - tamanho / 2 - 14
  const mover = { transitionDuration: `${k.ms}ms` }
  return (
    <div className="obra" aria-hidden="true">
      <svg className="obra-plantas">
        <defs>
          <pattern id="obra-grade" width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M18 0H0V18" fill="none" />
          </pattern>
        </defs>
        {plantas.map((p, i) => (
          <g key={i} className={`obra-planta ${p.estado}`} style={{ '--i': i } as CSSProperties}>
            <rect x={p.x + 1} y={p.y + 1} width={Math.max(0, p.w - 2)} height={Math.max(0, p.h - 2)} rx={p.r} className="obra-planta-fundo" />
            <rect x={p.x + 1} y={p.y + 1} width={Math.max(0, p.w - 2)} height={Math.max(0, p.h - 2)} rx={p.r} className="obra-planta-grade" />
            <rect x={p.x + 1} y={p.y + 1} width={Math.max(0, p.w - 2)} height={Math.max(0, p.h - 2)} rx={p.r} className="obra-planta-borda" />
          </g>
        ))}
      </svg>
      {faiscas.map((f) => (
        <span key={f.id} className="obra-faisca" style={{ left: f.x, top: f.y }}>
          {[0, 1, 2, 3, 4, 5].map((j) => <i key={j} style={{ '--a': `${j * 60 + 15}deg` } as CSSProperties} />)}
        </span>
      ))}
      <div className={`obra-kairo ${k.visivel ? 'visivel' : ''} modo-${k.modo}`}
        style={{ '--kt': `${tamanho}px`, ...mover, transform: `translate3d(${k.x - tamanho / 2}px, ${k.y - tamanho / 2}px, 0)` } as CSSProperties}>
        <KairoConstrutor modo={k.modo} tamanho={tamanho} />
      </div>
      {fala && (
        <span className={`obra-fala-trilho modo-${k.modo}`} style={{ ...mover, transform: `translate3d(${falaX}px, ${falaY}px, 0)` }}>
          <span ref={balao} key={fala} className={`obra-fala ${falaEmbaixo ? 'embaixo' : ''}`}>{fala}</span>
        </span>
      )}
    </div>
  )
}

/**
 * O Kairo de obra: a bolinha de sempre com dois bracinhos macios (mãozinhas brancas) e um lápis na mão direita. Cada modo
 * mexe os braços de um jeito: voando, eles balançam; nas contas, batucam (e saem sinais de conta); pintando, o braço do
 * lápis vai e vem; na festa, os dois sobem.
 */
export function KairoConstrutor({ modo, tamanho }: { modo: Modo; tamanho: number }) {
  const humor = modo === 'festa' ? 'comemorando' : modo === 'contas' ? 'pensando' : 'feliz'
  // pintando, ele olha para o que desenha (para baixo e para o lado do lápis)
  const olhar: [number, number] | null = modo === 'pinta' ? [5, 4] : modo === 'voa' ? [4, 0] : null
  return (
    <span className={`kairo-construtor modo-${modo}`} style={{ '--kt': `${tamanho}px` } as CSSProperties}>
      {/* o desenho vai de 0 a 180; a bolinha ocupa de 40 a 140 (os ombros ficam escondidos atrás dela) */}
      <svg className="kc-bracos" viewBox="0 0 180 180">
        <g className="kc-braco kc-esq">
          <path d="M52 104 Q34 118 18 106" />
          <circle cx="18" cy="106" r="10" />
        </g>
        <g className="kc-braco kc-dir">
          <path d="M128 104 Q146 118 162 106" />
          <g className="kc-lapis">
            <rect x="157" y="106" width="10" height="26" rx="2" />
            <path d="M157 131 L162 143 L167 131 Z" />
          </g>
          <circle cx="162" cy="106" r="10" />
        </g>
      </svg>
      <Kairo humor={humor} olhar={olhar} tamanho={tamanho} vivo={modo !== 'pinta'} />
      {modo === 'contas' && (
        <span className="kc-contas">
          {['+', '%', '−', '=', '÷'].map((s, i) => <i key={i} style={{ '--i': i } as CSSProperties}>{s}</i>)}
        </span>
      )}
    </span>
  )
}
