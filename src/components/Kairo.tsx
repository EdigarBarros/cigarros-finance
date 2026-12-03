import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import type { Humor } from '../lib/kairo'
import { tx } from '../lib/textos'
import './kairo.css'

/*
 * O Kairo: o consultor financeiro do OpusCash em pessoa. Uma bolinha macia, de vidro fosco, nas cores da marca (índigo,
 * azul e verde-água, mais clara embaixo e com um halo em volta) e dois olhinhos finos no meio. Sem boca e sem corpo: ele
 * fala pelos olhos e pelo jeito de se mexer.
 *
 * Os olhos são o rosto todo. Cada olho tem um jeito (kairo.css): aberto (o tracinho em pé), feliz (o arquinho ^),
 * fechado (o tracinho deitado) e ponto (a bolinha de quem está lendo ou se espantou). As caretas são combinações:
 *   calmo ıı · feliz ^^ · piscadela ^ı · fechado –– · surpreso •• · preocupado (olhos baixos e inclinados) ·
 *   pensando (pontos, olhando de um lado para o outro) · comemorando (^^ e pulinhos).
 * Tudo muda com transição, então a cara troca de expressão aos poucos, como no vídeo de referência.
 *
 * `vivo` liga o "diretor": de tempos em tempos ele pisca, olha para os lados e faz uma careta que combina com o humor
 * (ver `useVida`). Com "Animações reduzidas" (html[data-movimento=reduzido]) ele fica parado, com a cara do humor.
 */
export type Careta = Humor | 'piscadela' | 'surpreso' | 'fechado'
  // as caretas de desenho animado do Kairo que se arranca do topo (components/KairoArrancavel.tsx)
  | 'irritado' | 'furioso' | 'emburrado' | 'esforco' | 'tonto' | 'zonzo' | 'atordoado' | 'assustado' | 'gritando'
  | 'curioso' | 'desconfiado' | 'cocegas' | 'envergonhado' | 'dormindo' | 'aliviado' | 'sacudindo' | 'oi'
  | 'carinho' | 'apaixonado' | 'dor' | 'chorando' | 'enjoado' | 'cansado' | 'boop' | 'bocejo'
type JeitoDoOlho = 'aberto' | 'feliz' | 'fechado' | 'ponto' | 'xis' | 'espiral' | 'maior' | 'menor' | 'bola' | 'meio' | 'coracao'
type Boca = 'nenhuma' | 'sorriso' | 'riso' | 'o' | 'grito' | 'franze' | 'zigue' | 'dentes' | 'bico'
type Sobrancelha = 'nenhuma' | 'brava' | 'furiosa' | 'triste' | 'alta' | 'reta' | 'desconfiada'

/** O rosto de cada careta: os dois olhos e, nas de desenho animado, a boca, as sobrancelhas e os detalhes. */
interface Rosto { olhos: [JeitoDoOlho, JeitoDoOlho]; boca?: Boca; sobr?: Sobrancelha; bochecha?: boolean; gota?: boolean; veia?: boolean; vermelho?: boolean; verde?: boolean; lagrimas?: boolean }

const ROSTOS: Record<Careta, Rosto> = {
  calmo: { olhos: ['aberto', 'aberto'] },
  feliz: { olhos: ['feliz', 'feliz'] },
  comemorando: { olhos: ['feliz', 'feliz'] },
  piscadela: { olhos: ['feliz', 'aberto'] },
  fechado: { olhos: ['fechado', 'fechado'] },
  surpreso: { olhos: ['ponto', 'ponto'] },
  pensando: { olhos: ['ponto', 'ponto'] },
  preocupado: { olhos: ['aberto', 'aberto'] },
  irritado: { olhos: ['aberto', 'aberto'], boca: 'franze', sobr: 'brava' },
  furioso: { olhos: ['aberto', 'aberto'], boca: 'dentes', sobr: 'furiosa', veia: true, vermelho: true },
  emburrado: { olhos: ['meio', 'meio'], boca: 'bico', sobr: 'reta', veia: true },
  esforco: { olhos: ['maior', 'menor'], boca: 'dentes', bochecha: true, gota: true },
  tonto: { olhos: ['espiral', 'espiral'], boca: 'zigue' },
  zonzo: { olhos: ['espiral', 'ponto'], boca: 'zigue', sobr: 'triste' },
  atordoado: { olhos: ['xis', 'xis'], boca: 'o' },
  assustado: { olhos: ['bola', 'bola'], boca: 'o', sobr: 'alta', gota: true },
  gritando: { olhos: ['bola', 'bola'], boca: 'grito', sobr: 'alta', gota: true },
  curioso: { olhos: ['aberto', 'ponto'], sobr: 'desconfiada' },
  desconfiado: { olhos: ['meio', 'aberto'], boca: 'bico', sobr: 'desconfiada' },
  cocegas: { olhos: ['feliz', 'feliz'], boca: 'riso', bochecha: true },
  envergonhado: { olhos: ['feliz', 'feliz'], boca: 'sorriso', bochecha: true },
  dormindo: { olhos: ['fechado', 'fechado'], boca: 'o' },
  aliviado: { olhos: ['fechado', 'fechado'], boca: 'sorriso', gota: true },
  sacudindo: { olhos: ['maior', 'menor'], boca: 'zigue' },
  oi: { olhos: ['feliz', 'feliz'], boca: 'riso' },
  carinho: { olhos: ['feliz', 'feliz'], boca: 'sorriso', bochecha: true },
  apaixonado: { olhos: ['coracao', 'coracao'], boca: 'sorriso', bochecha: true },
  dor: { olhos: ['maior', 'aberto'], boca: 'franze', sobr: 'triste', gota: true },
  chorando: { olhos: ['fechado', 'fechado'], boca: 'grito', sobr: 'triste', lagrimas: true },
  enjoado: { olhos: ['espiral', 'espiral'], boca: 'zigue', sobr: 'triste', verde: true, gota: true },
  cansado: { olhos: ['meio', 'meio'], boca: 'o', sobr: 'triste', gota: true },
  boop: { olhos: ['fechado', 'fechado'], boca: 'sorriso', bochecha: true },
  bocejo: { olhos: ['fechado', 'fechado'], boca: 'grito', sobr: 'alta' },
}

export function Kairo({ humor = 'calmo', careta, olhar, tamanho = 40, vivo, flutua, segue, sombra, rotulo, className = '' }: {
  humor?: Humor
  /** Uma careta forçada por quem usa (o Kairo solto sorri quando o ponteiro passa, por exemplo). Vale sobre o humor. */
  careta?: Careta | null
  /** Para onde os olhos apontam, em unidades do desenho (x, y), quando quem usa decide (ex.: olhar para um cartão). */
  olhar?: [number, number] | null
  tamanho?: number
  /** Pisca, olha em volta e faz caretas sozinho. */
  vivo?: boolean
  /** Sobe e desce devagar, como se boiasse. */
  flutua?: boolean
  /** Os olhos seguem o ponteiro (onde ele aparece grande ou solto na tela). */
  segue?: boolean
  /** A sombra embaixo (quando ele está "no ar"). */
  sombra?: boolean
  /** Sem rótulo, o desenho é decorativo (o texto ao lado já diz quem fala). */
  rotulo?: string
  className?: string
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const raiz = useRef<HTMLSpanElement>(null)
  useOlharQueSegue(raiz, !!segue)
  const vida = useVida(humor, !!vivo)
  const cara: Careta = careta ?? vida.careta ?? humor
  const rosto = ROSTOS[cara] ?? ROSTOS.calmo
  // pisca só com os olhos de tracinho (os de desenho animado já dizem tudo)
  const piscavel = rosto.olhos[0] === 'aberto' || rosto.olhos[0] === 'ponto' || rosto.olhos[0] === 'meio'
  const [esq, dir] = vida.piscando && piscavel ? ['fechado', 'fechado'] as const : rosto.olhos
  const g = (n: string) => `k${id}${n}`
  const estilo = { '--k': `${tamanho}px`, '--ox': `${(olhar ?? vida.olhar)[0]}px`, '--oy': `${(olhar ?? vida.olhar)[1]}px` } as CSSProperties
  return (
    <span ref={raiz} className={`kairo k-${humor} c-${cara} ${flutua ? 'flutua' : ''} ${sombra ? 'com-sombra' : ''} ${className}`}
      style={estilo} role={rotulo ? 'img' : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true}>
      <span className="k-mola">
        <svg viewBox="0 0 100 100" className="k-corpo">
          <defs>
            <linearGradient id={g('base')} x1="0.1" y1="0.92" x2="0.9" y2="0.08">
              <stop offset="0" stopColor="#6c3cf3" />
              <stop offset="0.34" stopColor="#2a45e3" />
              <stop offset="0.66" stopColor="#1468e6" />
              <stop offset="1" stopColor="#2ce39c" />
            </linearGradient>
            {/* embaixo ele "acende": a luz que atravessa o vidro */}
            <radialGradient id={g('baixo')} cx="0.5" cy="1.08" r="0.62">
              <stop offset="0" stopColor="#5ff6ff" stopOpacity="1" />
              <stop offset="0.55" stopColor="#3fd6ff" stopOpacity="0.55" />
              <stop offset="1" stopColor="#3fd6ff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={g('verde')} cx="0.9" cy="0.2" r="0.55">
              <stop offset="0" stopColor="#50f5ad" stopOpacity="0.75" />
              <stop offset="1" stopColor="#50f5ad" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={g('miolo')} cx="0.46" cy="0.42" r="0.5">
              <stop offset="0" stopColor="#1b2fc4" stopOpacity="0.55" />
              <stop offset="1" stopColor="#1b2fc4" stopOpacity="0" />
            </radialGradient>
            {/* a raiva: ele fica vermelho de baixo para cima */}
            <radialGradient id={g('raiva')} cx="0.5" cy="0.95" r="0.85">
              <stop offset="0" stopColor="#ff3b5c" stopOpacity="0.95" />
              <stop offset="0.6" stopColor="#ff4f6a" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ff4f6a" stopOpacity="0" />
            </radialGradient>
            {/* enjoado: um verde que sobe */}
            <radialGradient id={g('enjoo')} cx="0.5" cy="0.7" r="0.8">
              <stop offset="0" stopColor="#7dff6a" stopOpacity="0.9" />
              <stop offset="1" stopColor="#7dff6a" stopOpacity="0" />
            </radialGradient>
            {/* a borda macia, mais clara, de vidro fosco */}
            <radialGradient id={g('borda')} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0.78" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="0.96" stopColor="#d9e4ff" stopOpacity="0.32" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0.45" />
            </radialGradient>
            <radialGradient id={g('brilho')} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="47" fill={`url(#${g('base')})`} />
          <circle cx="50" cy="50" r="47" fill={`url(#${g('miolo')})`} />
          <circle cx="50" cy="50" r="47" fill={`url(#${g('verde')})`} />
          <circle cx="50" cy="50" r="47" fill={`url(#${g('baixo')})`} />
          <circle className="k-raiva" cx="50" cy="50" r="47" fill={`url(#${g('raiva')})`} data-on={rosto.vermelho ? '' : undefined} />
          <circle className="k-enjoo" cx="50" cy="50" r="47" fill={`url(#${g('enjoo')})`} data-on={rosto.verde ? '' : undefined} />
          <circle cx="50" cy="50" r="47" fill={`url(#${g('borda')})`} />
          <ellipse className="k-reflexo" cx="40" cy="22" rx="26" ry="13" transform="rotate(-18 40 22)" fill={`url(#${g('brilho')})`} />
          {/* o rosto em 3D: quando ele gira (--yx, --yy, --ys, --ps, --ro, do KairoArrancavel), o rosto anda pela esfera e some de costas */}
          <g className="k-rosto">
          <g className="k-olhos">
            <g className="k-bochechas" data-on={rosto.bochecha ? '' : undefined}>
              <ellipse cx="29" cy="62" rx="7" ry="4" /><ellipse cx="71" cy="62" rx="7" ry="4" />
            </g>
            <g className="k-sobrs" data-s={rosto.sobr ?? 'nenhuma'}>
              <rect className="k-sobr k-sobr-esq" x="32" y="31" width="15" height="4" rx="2" />
              <rect className="k-sobr k-sobr-dir" x="53" y="31" width="15" height="4" rx="2" />
            </g>
            <Olho jeito={esq} x={40} lado="esq" />
            <Olho jeito={dir} x={60} lado="dir" />
            <BocaDoKairo boca={rosto.boca ?? 'nenhuma'} />
            <g className="k-lagrimas" data-on={rosto.lagrimas ? '' : undefined}>
              <path d="M36 56 q-2 8 -1 16 q1 6 3 10" /><path d="M64 56 q2 8 1 16 q-1 6 -3 10" />
            </g>
          </g>
          </g>
          <path className="k-gota" data-on={rosto.gota ? '' : undefined} d="M80 22 C80 22 74 31 74 35 a6 6 0 0 0 12 0 C86 31 80 22 80 22Z" />
          <g className="k-veia" data-on={rosto.veia ? '' : undefined} transform="translate(77 20)">
            <path d="M-9 -3 q4 0 6 -6 M3 -9 q0 4 6 6 M9 3 q-4 0 -6 6 M-3 9 q0 -4 -6 -6" />
          </g>
        </svg>
      </span>
    </span>
  )
}

/**
 * Um olho: o tracinho (aberto, fechado, ponto e meio, por escala) e o arquinho (feliz), que trocam com transição; e os
 * de desenho animado, que aparecem só quando pedidos: o X (atordoado), a espiral (tonto), o > e o < (apertado de
 * esforço) e a bola com pupila (susto).
 */
function Olho({ jeito, x, lado }: { jeito: JeitoDoOlho; x: number; lado: 'esq' | 'dir' }) {
  return (
    <g className={`k-olho k-${lado}`} data-jeito={jeito}>
      <rect className="k-traco" x={x - 3.4} y={41.5} width={6.8} height={19} rx={3.4} />
      <path className="k-arco" d={`M${x - 6} ${53} Q${x} ${43.5} ${x + 6} ${53}`} />
      <path className="k-xis k-extra" d={`M${x - 5} ${46} L${x + 5} ${56} M${x + 5} ${46} L${x - 5} ${56}`} />
      <path className="k-espiral k-extra" d={`M${x} ${51} m0 -1 a1.2 1.2 0 1 1 -1.2 1.4 a2.6 2.6 0 1 1 3.4 2.4 a4.2 4.2 0 1 1 -6.2 -4.6 a6 6 0 1 1 9.4 2`} />
      <path className="k-chevron k-extra" d={lado === 'esq' ? `M${x - 4.5} ${45} L${x + 4} ${51} L${x - 4.5} ${57}` : `M${x + 4.5} ${45} L${x - 4} ${51} L${x + 4.5} ${57}`} />
      <path className="k-coracao k-extra" d={`M${x} ${57} C${x - 9} ${51} ${x - 7} ${43} ${x - 3} ${44} C${x - 1} ${44.4} ${x} ${46} ${x} ${47} C${x} ${46} ${x + 1} ${44.4} ${x + 3} ${44} C${x + 7} ${43} ${x + 9} ${51} ${x} ${57}Z`} />
      <g className="k-bola k-extra">
        <circle cx={x} cy={51} r={7.6} fill="#fff" />
        <circle className="k-pupila" cx={x} cy={52} r={3.4} fill="#0d1652" />
        <circle cx={x + 1.4} cy={50.4} r={1.1} fill="#fff" />
      </g>
    </g>
  )
}

/** A boca: o Kairo de sempre não tem; ela aparece nas caretas de desenho animado (sorriso, riso, O, grito, bico...). */
function BocaDoKairo({ boca }: { boca: Boca }) {
  return (
    <g className="k-boca" data-boca={boca}>
      <path data-b="sorriso" d="M44 66 Q50 71.5 56 66" />
      <path data-b="riso" className="k-cheia" d="M42.5 64.5 Q50 63.5 57.5 64.5 Q56 74 50 74 Q44 74 42.5 64.5Z" />
      <ellipse data-b="o" className="k-cheia" cx="50" cy="68" rx="3.2" ry="4" />
      <ellipse data-b="grito" className="k-cheia" cx="50" cy="69" rx="6" ry="8" />
      <path data-b="franze" d="M44.5 70 Q50 65.5 55.5 70" />
      <path data-b="zigue" d="M41 68 q2.25 -3.2 4.5 0 t4.5 0 t4.5 0 t4.5 0" />
      <g data-b="dentes"><rect x="41" y="64" width="18" height="8" rx="3" fill="#fff" /><path d="M41 68 H59 M47 64 V72 M53 64 V72" stroke="#7a88d9" strokeWidth="1" /></g>
      <path data-b="bico" d="M46 68.5 Q49 66.5 51 68.5 Q53 70.5 55 68.5" />
    </g>
  )
}

/**
 * O diretor: o que faz o Kairo parecer vivo. Pisca a cada poucos segundos (às vezes duas vezes seguidas), olha para um
 * lado e para o outro e, de vez em quando, faz uma careta que combina com o humor (feliz pisca o olho; calmo se espanta,
 * sorri ou pisca; preocupado se espanta; pensando procura com os olhos).
 */
function useVida(humor: Humor, ligado: boolean) {
  const [estado, setEstado] = useState<{ piscando: boolean; olhar: [number, number]; careta: Careta | null }>({ piscando: false, olhar: [0, 0], careta: null })
  useEffect(() => {
    if (!ligado) return
    let vivo = true
    const timers: number[] = []
    const depois = (ms: number, f: () => void) => { timers.push(window.setTimeout(() => vivo && f(), ms)) }
    const mudar = (p: Partial<typeof estado>) => setEstado((e) => ({ ...e, ...p }))
    const parado = () => document.documentElement.dataset.movimento === 'reduzido' || document.hidden
    const sorteia = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
    const OLHARES: [number, number][] = [[-8, 0], [8, 0], [-6, -4], [6, -4], [0, 3], [-4, 2]]
    const proximo = () => depois(humor === 'pensando' ? 900 + Math.random() * 900 : 1500 + Math.random() * 2600, passo)
    const passo = () => {
      if (parado()) { mudar({ piscando: false, olhar: [0, 0], careta: null }); return proximo() }
      const r = Math.random()
      if (humor === 'pensando') {
        mudar({ olhar: sorteia(OLHARES) })
        if (r < 0.25) { mudar({ piscando: true }); depois(130, () => mudar({ piscando: false })) }
        return proximo()
      }
      if (r < 0.45) {
        // piscar (às vezes duas vezes)
        mudar({ piscando: true })
        depois(120, () => mudar({ piscando: false }))
        if (Math.random() < 0.3) { depois(260, () => mudar({ piscando: true })); depois(380, () => mudar({ piscando: false })) }
      } else if (r < 0.8) {
        // olhar em volta e voltar
        mudar({ olhar: sorteia(OLHARES) })
        depois(700 + Math.random() * 900, () => mudar({ olhar: Math.random() < 0.4 ? sorteia(OLHARES) : [0, 0] }))
        depois(1900, () => mudar({ olhar: [0, 0] }))
      } else {
        // uma careta rápida
        const caretas: Careta[] = humor === 'feliz' || humor === 'comemorando' ? ['piscadela', 'fechado']
          : humor === 'preocupado' ? ['surpreso', 'fechado'] : ['piscadela', 'surpreso', 'feliz']
        mudar({ careta: sorteia(caretas) })
        depois(900 + Math.random() * 600, () => mudar({ careta: null }))
      }
      proximo()
    }
    proximo()
    return () => { vivo = false; timers.forEach((t) => window.clearTimeout(t)) }
  }, [humor, ligado])
  return ligado ? estado : { piscando: false, olhar: [0, 0] as [number, number], careta: null }
}

/** Os olhos acompanham o ponteiro, de leve. Um quadro por vez, nada com movimento reduzido. */
function useOlharQueSegue(raiz: React.RefObject<HTMLSpanElement | null>, ligado: boolean) {
  useEffect(() => {
    const el = raiz.current
    if (!ligado || !el || !window.matchMedia('(pointer: fine)').matches) return
    let quadro = 0
    let volta = 0
    const mover = (e: PointerEvent) => {
      if (quadro || document.documentElement.dataset.movimento === 'reduzido') return
      quadro = requestAnimationFrame(() => {
        quadro = 0
        const r = el.getBoundingClientRect()
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
        const d = Math.hypot(dx, dy) || 1
        const f = Math.min(1, d / 220)
        el.style.setProperty('--px', `${((dx / d) * 7 * f).toFixed(2)}px`)
        el.style.setProperty('--py', `${((dy / d) * 5 * f).toFixed(2)}px`)
        // parado um tempo, o olhar volta para a frente
        window.clearTimeout(volta)
        volta = window.setTimeout(() => { el.style.setProperty('--px', '0px'); el.style.setProperty('--py', '0px') }, 2200)
      })
    }
    window.addEventListener('pointermove', mover, { passive: true })
    return () => { window.removeEventListener('pointermove', mover); cancelAnimationFrame(quadro); window.clearTimeout(volta) }
  }, [raiz, ligado])
}

/** O nome com a marca: "Kairo", com o pingo do i virando uma bolinha, e "seu consultor financeiro" embaixo. */
export function KairoMarca({ sub = true }: { sub?: boolean }) {
  return (
    <span className="kairo-marca">
      <span className="kairo-nome" aria-label="Kairo">Ka<span className="kairo-i">ı<i aria-hidden="true" /></span>ro</span>
      {sub && <small>{tx('Seu consultor financeiro')}</small>}
    </span>
  )
}
