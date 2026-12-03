import { createElement, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'

export interface Lente {
  x: number; y: number; w: number; h: number
  /** Para onde andou desde a última medida (-1, 0 ou 1): decide qual borda vai na frente. */
  dx: number; dy: number
}

/*
 * Lente elástica, como nos painéis de referência do dono: a borda que vai na frente corre (0,36 s, saída forte) e a de trás
 * alcança depois (0,55 s, começa e termina devagar), então a lente estica no caminho e encolhe ao chegar. As quatro bordas
 * são propriedades CSS registradas (@property), que o navegador anima. Sem esse recurso (navegador antigo), a lente anda
 * como antes, inteira.
 */
const FRENTE = '.36s cubic-bezier(.215, .61, .355, 1)'
const TRAS = '.55s cubic-bezier(.645, .045, .355, 1)'
const BORDAS = ['--lente-x0', '--lente-x1', '--lente-y0', '--lente-y1'] as const

const elastica = (() => {
  try {
    const css = (globalThis as { CSS?: { registerProperty?: (d: object) => void } }).CSS
    if (!css?.registerProperty) return false
    for (const name of BORDAS) {
      try { css.registerProperty({ name, syntax: '<length>', inherits: false, initialValue: '0px' }) } catch { /* já registrada */ }
    }
    return true
  } catch { return false }
})()

/**
 * Mede o item ativo dentro de um grupo (abas, menu, segmentado) para uma "lente" de vidro
 * deslizar até ele com mola, em vez de o destaque pular de um item para o outro.
 */
export function useLente(ref: RefObject<HTMLElement | null>, seletor: string, chave: unknown, alvos?: string): Lente | null {
  const [lente, setLente] = useState<Lente | null>(null)
  const antes = useRef<Lente | null>(null)
  const ir = (el: HTMLElement | null) => {
    if (!el) { setLente(null); return }
    const a = antes.current
    const x = el.offsetLeft, y = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight
    if (a && a.x === x && a.y === y && a.w === w && a.h === h) return
    const nova = { x, y, w, h, dx: a ? Math.sign(x - a.x) : 0, dy: a ? Math.sign(y - a.y) : 0 }
    antes.current = nova
    setLente(nova)
  }
  // Resposta na hora (`alvos`): ao apertar um dos botões, a lente já sai para ele, antes de a tela nova ser desenhada. Se o
  // clique não acontece (o ponteiro saiu do botão), ela volta para o ativo de verdade.
  useEffect(() => {
    const caixa = ref.current
    if (!caixa || !alvos) return
    let volta = 0
    const apertou = (e: PointerEvent) => {
      if (e.button !== 0) return
      const el = (e.target as Element | null)?.closest<HTMLElement>(alvos)
      if (!el || !caixa.contains(el)) return
      ir(el)
      window.clearTimeout(volta)
      volta = window.setTimeout(() => ir(caixa.querySelector<HTMLElement>(seletor)), 900)
    }
    caixa.addEventListener('pointerdown', apertou)
    return () => { caixa.removeEventListener('pointerdown', apertou); window.clearTimeout(volta) }
  }, [ref, seletor, alvos]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    let quadro = 0, tentativas = 0
    let ro: ResizeObserver | null = null
    // A lente costuma ficar dentro da própria caixa (`LenteDe`): o React roda este efeito antes de ligar o `ref` da caixa,
    // que é a mãe. Sem a caixa ainda, tenta de novo no quadro seguinte; antes, a lente só aparecia no primeiro clique (e
    // surgia no lugar, sem deslizar), como na lista das Configurações.
    const ligar = () => {
      const caixa = ref.current
      if (!caixa) { if (tentativas++ < 10) quadro = requestAnimationFrame(ligar); return }
      const medir = () => ir(caixa.querySelector<HTMLElement>(seletor))
      medir()
      ro = new ResizeObserver(() => { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(medir) })
      ro.observe(caixa)
    }
    ligar()
    return () => { cancelAnimationFrame(quadro); ro?.disconnect() }
  }, [ref, seletor, chave])
  return lente
}

export const estiloLente = (l: Lente): CSSProperties => {
  if (!elastica) return { transform: `translate(${l.x}px, ${l.y}px)`, width: l.w, height: l.h }
  // indo para a direita, a borda direita vai na frente; para baixo, a de baixo; parado no eixo, as duas juntas
  const tx0 = l.dx > 0 ? TRAS : FRENTE, tx1 = l.dx < 0 ? TRAS : FRENTE
  const ty0 = l.dy > 0 ? TRAS : FRENTE, ty1 = l.dy < 0 ? TRAS : FRENTE
  return {
    '--lente-x0': `${l.x}px`, '--lente-x1': `${l.x + l.w}px`, '--lente-y0': `${l.y}px`, '--lente-y1': `${l.y + l.h}px`,
    transform: 'translate(var(--lente-x0), var(--lente-y0))',
    width: 'calc(var(--lente-x1) - var(--lente-x0))',
    height: 'calc(var(--lente-y1) - var(--lente-y0))',
    transition: `--lente-x0 ${tx0}, --lente-x1 ${tx1}, --lente-y0 ${ty0}, --lente-y1 ${ty1}, background-color .2s, box-shadow .2s, opacity .2s`,
  } as CSSProperties
}

/** Posição da lente durante um arraste (o dedo leva a lente): grava as bordas, para ela sair dali com a animação ao soltar. */
export function porLente(el: HTMLElement, x: number, y: number, w: number, h: number) {
  el.style.transform = `translate(${x}px, ${y}px)`
  el.style.width = `${w}px`
  el.style.height = `${h}px`
  if (!elastica) return
  el.style.setProperty('--lente-x0', `${x}px`); el.style.setProperty('--lente-x1', `${x + w}px`)
  el.style.setProperty('--lente-y0', `${y}px`); el.style.setProperty('--lente-y1', `${y + h}px`)
}

/**
 * A lente como componente à parte: medir e mover a lente redesenha só ela, não a tela inteira que a contém (no painel,
 * isso fazia o clique no menu esperar o painel todo ser redesenhado antes de a lente sair do lugar).
 */
export function LenteDe({ caixa, seletor, chave, className, alvos }: {
  caixa: RefObject<HTMLElement | null>; seletor: string; chave: unknown; className: string
  /** Botões que levam a lente na hora em que são apertados (os que mudam o item ativo). */
  alvos?: string
}) {
  const l = useLente(caixa, seletor, chave, alvos)
  return l ? createElement('span', { className, 'aria-hidden': true, style: estiloLente(l) }) : null
}

/** Ponto de uma curva cubic-bezier(x1, y1, x2, y2) no tempo t (0 a 1): acha o parâmetro pela coordenada x e devolve y. */
function curva(x1: number, y1: number, x2: number, y2: number) {
  const b = (a1: number, a2: number, s: number) => 3 * a1 * s * (1 - s) ** 2 + 3 * a2 * s * s * (1 - s) + s ** 3
  return (t: number) => {
    let lo = 0, hi = 1, s = t
    for (let i = 0; i < 24; i++) { s = (lo + hi) / 2; if (b(x1, x2, s) < t) lo = s; else hi = s }
    return b(y1, y2, s)
  }
}
const frente = curva(.215, .61, .355, 1) // .36 s
const tras = curva(.645, .045, .355, 1) // .55 s
const DURACAO = 550

/**
 * A mesma lente elástica, mas animada só com `transform` (na placa de vídeo). A comum anima largura e altura por variáveis
 * de CSS, que dependem do processador: numa janela que desenha muita coisa ao trocar de seção (as Configurações), ela
 * parava no meio do caminho. Esta anda lisa mesmo com a tela nova sendo montada. Caixa em `position: relative`.
 */
export function LenteComposta({ caixa, seletor, chave, className, alvos }: {
  caixa: RefObject<HTMLElement | null>; seletor: string; chave: unknown; className: string; alvos?: string
}) {
  const l = useLente(caixa, seletor, chave, alvos)
  const el = useRef<HTMLSpanElement | null>(null)
  const ultima = useRef<Lente | null>(null)
  useLayoutEffect(() => {
    const e = el.current, c = caixa.current
    const antes = ultima.current
    ultima.current = l
    if (!e || !c || !l || !antes) return
    // de onde a lente está agora na tela (pode estar no meio de uma ida anterior)
    const re = e.getBoundingClientRect(), rc = c.getBoundingClientRect()
    const anim = e.getAnimations()
    const de = anim.length
      ? { x: re.left - rc.left - c.clientLeft + c.scrollLeft, y: re.top - rc.top - c.clientTop + c.scrollTop, w: re.width, h: re.height }
      : { x: antes.x, y: antes.y, w: antes.w, h: antes.h }
    anim.forEach((a) => a.cancel())
    if (document.documentElement.dataset.movimento === 'reduzido' || typeof e.animate !== 'function') return
    if (de.x === l.x && de.y === l.y && de.w === l.w && de.h === l.h) return
    // indo para baixo (ou para a direita), a borda de baixo (direita) vai na frente e a de cima (esquerda) vem atrás
    const quadros: Keyframe[] = []
    for (let i = 0; i <= 20; i++) {
      const ms = (i / 20) * DURACAO
      const f = frente(Math.min(1, ms / 360)), t = tras(ms / DURACAO)
      let x0 = de.x + (l.x - de.x) * (l.x > de.x ? t : f), x1 = de.x + de.w + (l.x + l.w - de.x - de.w) * (l.x < de.x ? t : f)
      let y0 = de.y + (l.y - de.y) * (l.y > de.y ? t : f), y1 = de.y + de.h + (l.y + l.h - de.y - de.h) * (l.y < de.y ? t : f)
      // estica no máximo 1,5 vez: mais que isso, a borda e o canto arredondado esticados junto ficavam grossos
      const maxH = 1.5 * Math.max(de.h, l.h), maxW = 1.5 * Math.max(de.w, l.w)
      if (y1 - y0 > maxH) { if (l.y > de.y) y0 = y1 - maxH; else y1 = y0 + maxH }
      if (x1 - x0 > maxW) { if (l.x > de.x) x0 = x1 - maxW; else x1 = x0 + maxW }
      quadros.push({ transform: `translate(${x0 - l.x}px, ${y0 - l.y}px) scale(${(x1 - x0) / l.w}, ${(y1 - y0) / l.h})` })
    }
    e.animate(quadros, { duration: DURACAO, easing: 'linear' })
  }, [l, caixa])
  return l ? createElement('span', {
    ref: el, className, 'aria-hidden': true,
    style: { transform: 'none', left: l.x, top: l.y, width: l.w, height: l.h, transformOrigin: '0 0', transition: 'none' },
  }) : null
}
