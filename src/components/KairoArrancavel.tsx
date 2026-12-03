import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as PEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { Humor } from '../lib/kairo'
import { tx } from '../lib/textos'
import { Kairo, type Careta } from './Kairo'
import { formaDoBraco, jeitoDoBraco, OMBRO_ATRAS, type JeitoDoBraco } from './bracosDoKairo'
import './kairo-arrancavel.css'

/*
 * O Kairo do topo do Consultor, vivo como num desenho animado. Ele continua sendo o Kairo de sempre (components/Kairo.tsx)
 * quando ninguém mexe, mas reage a tudo:
 *
 * Em casa (no topo da aba)
 * - Ao entrar na aba ele cumprimenta: acena com um bracinho, dá um pulo ou se espreguiça e diz "Oi!".
 * - Com o ponteiro em cima, desconfia ("o que você vai fazer?"); se o ponteiro fica, ele fica sem graça e cora.
 * - Um clique faz cócegas; cliques demais irritam; mais ainda, ele fica vermelho e solta fumaça.
 * - Parado muito tempo (ninguém mexe no app), ele cochila (Zzz) e acorda num susto quando a pessoa volta a mexer.
 * - Voltando para a aba depois de um tempo fora, ele se espanta e dá oi.
 *
 * Arrancado
 * - Puxar com o ponteiro (ou o dedo) estica o Kairo para fora do lugar; ele se agarra fazendo força (>_<). Puxando mais,
 *   ele sai com um "plop" e fica furioso.
 * - Preso no ponteiro, ele balança como um pêndulo, mostra os bracinhos e empurra a seta (desenhada por nós, no lugar do
 *   ponteiro) para se soltar. A argola em volta da seta mostra quanto falta para ele fugir: puxar e mexer o ponteiro
 *   segura; deixar parado, ele vai se soltando. Se conseguir, ele empurra a seta com raiva e volta voando para o lugar,
 *   emburrado, de braços cruzados e soltando fumaça.
 * - Balançar de um lado para o outro deixa ele tonto (olhos em espiral, estrelinhas). Parou de balançar, ele cambaleia
 *   desnorteado e sacode a cabeça bem rápido para voltar ao normal.
 * - Batido com força na borda da janela, ele amassa contra a parede, vê estrelas, diz "Ai!" e ganha um galo.
 * - Solto no ar, ele cai gritando (a tela acompanha a queda), quica nas paredes e se esborracha no fim da página. Depois
 *   levanta zonzo, sacode a cabeça, anda até embaixo do lugar dele e escala a página de volta (a tela acompanha), com um
 *   curativo no galo. Solto perto de casa, ele só volta aliviado.
 *
 * A física corre num quadro por vez só enquanto ele está fora de casa (ou sendo puxado); parado, tudo é CSS. Com
 * "Animações reduzidas" ele não sai do lugar: só troca de cara. `travado` (a obra do Consultor redesenhando a tela) manda
 * ele para casa e não deixa arrancar.
 */

type Fase = 'casa' | 'puxando' | 'preso' | 'caindo' | 'chao' | 'andando' | 'escalando' | 'voltando'
type Efeito = 'estrelas' | 'vapor' | 'zzz' | 'galo' | 'curativo' | 'poeira' | 'pow' | 'plop'
type Pose = 'nenhum' | 'aceno' | 'cruzados' | 'livre'
type Vetor = { x: number; y: number }
interface Braco { forma: SVGPathElement | null; brilho: SVGPathElement | null }
interface CorpoRefs { giro: HTMLElement | null; kairo: HTMLElement | null; esq: Braco; dir: Braco }

const novoCorpo = (): CorpoRefs => ({ giro: null, kairo: null, esq: { forma: null, brilho: null }, dir: { forma: null, brilho: null } })
/** O jeito dos braços (lido uma vez da página: `?bracos=` troca enquanto o dono escolhe). */
let jeitoAtual: JeitoDoBraco | null = null
const jeito = () => (jeitoAtual ??= jeitoDoBraco())
const limite = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const sorteia = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
const parado = () => document.documentElement.dataset.movimento === 'reduzido'
/** A dica "puxe pra segurar" aparece uma vez por visita ao app. */
let jaDeuADica = false

const GRAVIDADE = 2600
const QUEDA_MAX = 2400

export function KairoArrancavel({ humor, tamanho = 58, rotulo, travado = false }: {
  humor: Humor
  tamanho?: number
  rotulo?: string
  /** A obra do Consultor está rodando: ele volta para casa e não deixa arrancar. */
  travado?: boolean
}) {
  const R0 = tamanho / 2
  const tamSolto = Math.round(tamanho * 1.25)
  const R = tamSolto / 2

  const [fase, setFaseR] = useState<Fase>('casa')
  const [cara, setCaraR] = useState<Careta | null>(null)
  const [efeitos, setEfeitos] = useState<Efeito[]>([])
  const [fala, setFala] = useState<{ t: string; k: number } | null>(null)
  const [pose, setPoseR] = useState<Pose>('nenhum')
  const [anima, setAnimaR] = useState('')
  const [olharDeLado, setOlharDeLado] = useState(false)
  const [mira, setMira] = useState<'' | 'seta' | 'dedo'>('')
  const [dica, setDica] = useState(false)

  const casa = useRef<HTMLSpanElement>(null)
  const corpoCasa = useRef<CorpoRefs>(novoCorpo())
  const corpoSolto = useRef<CorpoRefs>(novoCorpo())
  const miraEl = useRef<HTMLDivElement>(null)
  const anel = useRef<SVGCircleElement>(null)

  // tudo o que a física lê e escreve a cada quadro (fora do React)
  const m = useRef({
    fase: 'casa' as Fase, raf: 0, t: 0, timers: [] as number[], fixos: [] as number[],
    p: { x: 0, y: 0 } as Vetor, v: { x: 0, y: 0 } as Vetor, rot: 0,
    ponteiro: { x: 0, y: 0 } as Vetor, tipo: 'mouse' as string, hist: [] as { t: number; x: number; y: number }[],
    inicio: { x: 0, y: 0 } as Vetor, apertouEm: 0, idPonteiro: -1, segurando: false,
    fuga: 0, tontura: 0, sinalX: 0, sinalY: 0, pegouEm: 0, recuperando: false, tonto: false, falouSolta: false,
    empurrao: { x: 0, y: 0 } as Vetor, bateuEm: 0, chao: 0, cara: null as Careta | null, caraEm: 0,
    voo: null as null | { de: Vetor; ctrl: Vetor; t: number; dur: number; atraso: number; chegada: 'bravo' | 'aliviado' | 'escalou' },
    fase2: 0, alvoX: 0, reagindo: false, cliques: [] as number[], dormindo: false, ultimaAtividade: Date.now(), escondidoEm: 0,
    poseAtual: 'nenhum' as Pose, sobre: false,
  })

  // ---------- pequenos ajudantes de estado ----------
  const setFase = (f: Fase) => { m.current.fase = f; setFaseR(f) }
  const setCara = (c: Careta | null) => { if (m.current.cara !== c) { m.current.cara = c; m.current.caraEm = performance.now(); setCaraR(c) } }
  const setPose = (p: Pose) => { if (m.current.poseAtual !== p) { m.current.poseAtual = p; setPoseR(p) } }
  const setAnima = (a: string) => setAnimaR((x) => (x === a ? x : a))
  const falar = (t: string, ms = 1600) => {
    const k = Math.random()
    setFala({ t, k })
    sempre(ms, () => setFala((f) => (f?.k === k ? null : f)))
  }
  const efeito = (e: Efeito, ms?: number) => {
    setEfeitos((xs) => (xs.includes(e) ? xs : [...xs, e]))
    if (ms) sempre(ms, () => tirar(e))
  }
  const tirar = (e: Efeito) => setEfeitos((xs) => (xs.includes(e) ? xs.filter((x) => x !== e) : xs))
  const depois = (ms: number, f: () => void) => { m.current.timers.push(window.setTimeout(f, ms)) }
  /** O que some sozinho (balão, efeito curto): nem uma cena nova cancela. */
  const sempre = (ms: number, f: () => void) => { m.current.fixos.push(window.setTimeout(f, ms)) }
  const limpar = () => { m.current.timers.forEach((t) => window.clearTimeout(t)); m.current.timers = [] }

  /** O centro do lugar dele no topo, em coordenadas da página. */
  const centroDeCasa = (): Vetor => {
    const r = casa.current?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY } : { x: 80, y: 80 }
  }

  /** O chão: o fim da página (acima da barra de abas do celular, se houver). */
  const piso = () => {
    let extra = 0
    const abas = document.querySelector<HTMLElement>('.abas-movel')
    if (abas && getComputedStyle(abas).position === 'fixed') {
      const r = abas.getBoundingClientRect()
      if (r.height) extra = innerHeight - r.top + 6
    }
    return document.documentElement.scrollHeight - extra - R
  }

  /** A câmera: rola a página para ele ficar à vista (com folga), sem nunca sair da janela. */
  const camera = (y: number, dt: number, frac = 0.5, forca = 6) => {
    const ih = innerHeight
    const max = Math.max(0, document.documentElement.scrollHeight - ih)
    const sy = scrollY
    let novo = sy + (limite(y - ih * frac, 0, max) - sy) * Math.min(1, dt * forca)
    novo = limite(novo, y + R + 12 - ih, y - R - 12)
    novo = limite(novo, 0, max)
    if (Math.abs(novo - sy) > 0.5) window.scrollTo({ top: novo, behavior: 'instant' })
  }

  // ---------- os braços (desenhados à mão a cada quadro) ----------
  const braco = (b: Braco, s: Vetor, h: Vetor, curva: number, raio: number, lado: number) => {
    const f = formaDoBraco(jeito(), s, h, curva, raio, lado)
    b.forma?.setAttribute('d', f.d)
    b.brilho?.setAttribute('d', f.brilho)
  }
  /** Os dois braços: ombros na borda do corpo (girados com ele) e mãos onde ele quer pôr, sem passar do comprimento. */
  const bracos = (c: CorpoRefs, raio: number, rot: number, maoE: Vetor, maoD: Vetor, abre = 50) => {
    const giro = (rot * Math.PI) / 180
    const ombro = (lado: number) => {
      // o ombro fica do lado da mão, a `abre` graus do rumo dela
      const alvo = lado < 0 ? maoE : maoD
      const rumo = Math.atan2(alvo.y, alvo.x)
      const a = rumo + lado * ((abre * Math.PI) / 180) * (Math.cos(rumo) < 0 ? -1 : 1) * 0.5 + giro * 0.2
      // o ombro fica por dentro do corpo: o braço sai de trás da silhueta
      return { x: Math.cos(a) * raio * OMBRO_ATRAS, y: Math.sin(a) * raio * OMBRO_ATRAS }
    }
    const alcance = (s: Vetor, h: Vetor) => {
      const dx = h.x - s.x, dy = h.y - s.y, L = Math.hypot(dx, dy), max = raio * 1.75
      return L > max ? { x: s.x + (dx / L) * max, y: s.y + (dy / L) * max } : h
    }
    const sE = ombro(-1), sD = ombro(1)
    braco(c.esq, sE, alcance(sE, maoE), raio * 0.22, raio, -1)
    braco(c.dir, sD, alcance(sD, maoD), -raio * 0.22, raio, 1)
  }

  // ---------- um quadro ----------
  const quadro = (agora: number) => {
    const s = m.current
    const dt = Math.min(0.033, Math.max(0.001, (agora - s.t) / 1000))
    s.t = agora
    switch (s.fase) {
      case 'puxando': quadroPuxando(); break
      case 'preso': quadroPreso(dt, agora); break
      case 'caindo': quadroCaindo(dt, agora); break
      case 'chao': camera(s.p.y, dt, 0.62); break
      case 'andando': quadroAndando(dt); break
      case 'escalando': quadroEscalando(dt); break
      case 'voltando': quadroVoltando(dt); break
      default: break
    }
    if (s.fase !== 'casa' && s.fase !== 'puxando') desenharSolto(agora)
    s.raf = s.fase === 'casa' ? 0 : requestAnimationFrame(quadro)
  }
  const ligarMotor = () => {
    const s = m.current
    if (!s.raf) { s.t = performance.now(); s.raf = requestAnimationFrame(quadro) }
  }

  /** Puxando em casa: ele estica na direção do ponteiro, agarrado no lugar, e sai com um "plop" se puxar demais. */
  const quadroPuxando = () => {
    const s = m.current, c = corpoCasa.current
    const r = casa.current?.getBoundingClientRect()
    if (!r || !c.giro) return
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const dx = s.ponteiro.x - cx, dy = s.ponteiro.y - cy, L = Math.hypot(dx, dy) || 1
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI
    const anda = Math.min(L * 0.32, R0 * 1.1)
    const estica = 1 + Math.min(0.55, L / 150), afina = 1 - Math.min(0.3, L / 300)
    const treme = Math.sin(performance.now() / 28) * Math.min(2, L / 40)
    c.giro.style.transform = `translate(${((dx / L) * anda + treme).toFixed(1)}px, ${((dy / L) * anda).toFixed(1)}px) rotate(${ang}deg) scale(${estica}, ${afina}) rotate(${-ang}deg)`
    // as mãos agarradas no lugar, do lado de trás do puxão
    const tras = { x: (-dx / L) * R0 * 1.15, y: (-dy / L) * R0 * 1.15 }
    const lado = { x: (-dy / L) * R0 * 0.55, y: (dx / L) * R0 * 0.55 }
    bracos(c, R0, 0, { x: tras.x - lado.x, y: tras.y - lado.y }, { x: tras.x + lado.x, y: tras.y + lado.y }, 70)
    if (L > R0 * 2.7) arrancar()
  }

  /** Velocidade do ponteiro (px/s) nos últimos instantes. */
  const velPonteiro = (agora: number) => {
    const h = m.current.hist.filter((p) => agora - p.t < 120)
    if (h.length < 2) return 0
    const a = h[0], b = h[h.length - 1]
    return Math.hypot(b.x - a.x, b.y - a.y) / Math.max(0.016, (b.t - a.t) / 1000)
  }

  /** Preso no ponteiro: pendura embaixo da seta como um pêndulo, luta para se soltar e fica tonto se balançado. */
  const quadroPreso = (dt: number, agora: number) => {
    const s = m.current
    const sx = scrollX, sy = scrollY, iw = document.documentElement.clientWidth, ih = innerHeight
    // a câmera desce/sobe quando a pessoa leva ele para a beirada de cima ou de baixo
    const borda = 56
    if (s.ponteiro.y > ih - borda) window.scrollBy({ top: (s.ponteiro.y - (ih - borda)) * dt * 14, behavior: 'instant' })
    else if (s.ponteiro.y < borda) window.scrollBy({ top: -(borda - s.ponteiro.y) * dt * 14, behavior: 'instant' })

    const vel = velPonteiro(agora)
    // a luta: parado, ele vai se soltando; puxado e mexido, ele perde força
    if (s.recuperando || s.tonto) s.fuga = Math.max(0, s.fuga - dt * 0.6)
    else if (agora - s.pegouEm < 900) { /* o susto de ter saído: ainda não luta */ }
    else if (vel < 260) s.fuga = Math.min(1, s.fuga + dt * 0.34)
    else s.fuga = Math.max(0, s.fuga - dt * Math.min(1.3, vel / 700))

    const ponta = { x: s.ponteiro.x + sx, y: s.ponteiro.y + sy }
    const dx0 = ponta.x - s.p.x, dy0 = ponta.y - s.p.y, L0 = Math.hypot(dx0, dy0) || 1
    const tremor = Math.sin(agora / 32) * s.fuga * 5
    s.empurrao = { x: (dx0 / L0) * s.fuga * 22 + (-dy0 / L0) * tremor, y: (dy0 / L0) * s.fuga * 22 + (dx0 / L0) * tremor }
    const seta = { x: ponta.x + s.empurrao.x, y: ponta.y + s.empurrao.y }

    // a mola até embaixo da seta (pouco amortecida: ele balança)
    // pendurado um pouco abaixo da seta: os bracinhos esticados para cima, segurando e empurrando
    const alvo = { x: seta.x, y: seta.y + R * 1.4 + s.fuga * 10 }
    const k = 300, c = 13
    s.v.x += (k * (alvo.x - s.p.x) - c * s.v.x) * dt
    s.v.y += (k * (alvo.y - s.p.y) - c * s.v.y) * dt
    s.p.x += s.v.x * dt
    s.p.y += s.v.y * dt
    paredes(sx, sy, iw, ih, agora, true)

    // balançar deixa tonto: cada vez que ele troca de lado, um pouco mais
    const sgX = Math.abs(s.v.x) > 260 ? Math.sign(s.v.x) : 0
    const sgY = Math.abs(s.v.y) > 320 ? Math.sign(s.v.y) : 0
    if (sgX && s.sinalX && sgX !== s.sinalX) s.tontura = Math.min(1.6, s.tontura + 0.1 + Math.min(0.16, Math.abs(s.v.x) / 7000))
    if (sgY && s.sinalY && sgY !== s.sinalY) s.tontura = Math.min(1.6, s.tontura + 0.06)
    if (sgX) s.sinalX = sgX
    if (sgY) s.sinalY = sgY
    s.tontura = Math.max(0, s.tontura - dt * (s.tonto ? 0.05 : 0.1))
    if (!s.tonto && s.tontura > 0.6) { s.tonto = true; efeito('estrelas') }
    // tonto e a pessoa parou de balançar: ele se recupera (cambaleia e sacode a cabeça)
    if (s.tonto && !s.recuperando && vel < 90 && Math.hypot(s.v.x, s.v.y) < 120) recuperar(false)

    // o giro: inclinado pela corda (da seta até ele), com a luta sacudindo
    const ang = Math.atan2(s.p.x - seta.x, s.p.y - seta.y)
    s.rot = (-ang * 180) / Math.PI * 0.85 + Math.sin(agora / 45) * s.fuga * 9

    // a cara
    if (!s.recuperando && agora - s.caraEm > 220) {
      const quer: Careta = s.tonto ? 'tonto' : s.fuga > 0.5 ? 'esforco' : vel > 1500 ? 'assustado' : agora - s.pegouEm < 1500 ? 'furioso' : 'irritado'
      setCara(quer)
    }
    if (s.fuga > 0.5 && !s.falouSolta) { s.falouSolta = true; falar(tx('Me solta!'), 1500) }
    if (s.fuga < 0.2) s.falouSolta = false
    if (s.fuga > 0.3 && !jaDeuADica) { jaDeuADica = true; setDica(true); depois(3200, () => setDica(false)) }
    if (s.fuga >= 1) fugir()

    // a seta (nossa) e a argola da força
    if (miraEl.current) miraEl.current.style.transform = `translate3d(${(seta.x - sx).toFixed(1)}px, ${(seta.y - sy).toFixed(1)}px, 0)`
    if (anel.current) {
      anel.current.style.strokeDashoffset = String((1 - s.fuga) * 138)
      anel.current.style.stroke = `hsl(${Math.round(140 - s.fuga * 140)} 85% 55%)`
      anel.current.parentElement!.style.opacity = s.fuga > 0.04 ? '1' : '0'
    }
  }

  /** As bordas da janela (e o teto e o chão da página, solto): ele amassa, quica e vê estrelas se bater forte. */
  const paredes = (sx: number, sy: number, iw: number, ih: number, agora: number, preso: boolean) => {
    const s = m.current
    const esq = sx + R, dir = sx + iw - R
    const cima = preso ? sy + R : R, baixo = preso ? sy + ih - R : Infinity
    const bate = (lado: 'esq' | 'dir' | 'cima' | 'baixo', impacto: number) => {
      if (impacto > 520 && agora - s.bateuEm > 350) batida(lado, impacto)
    }
    if (s.p.x < esq) { s.p.x = esq; bate('esq', -s.v.x); s.v.x = Math.abs(s.v.x) * 0.45 }
    if (s.p.x > dir) { s.p.x = dir; bate('dir', s.v.x); s.v.x = -Math.abs(s.v.x) * 0.45 }
    if (s.p.y < cima) { s.p.y = cima; bate('cima', -s.v.y); s.v.y = Math.abs(s.v.y) * 0.4 }
    if (s.p.y > baixo) { s.p.y = baixo; bate('baixo', s.v.y); s.v.y = -Math.abs(s.v.y) * 0.4 }
  }

  /** Bateu na parede: amassa contra ela, "Ai!", estrelas e um galo se foi forte. */
  const batida = (lado: 'esq' | 'dir' | 'cima' | 'baixo', impacto: number) => {
    const s = m.current
    s.bateuEm = performance.now()
    s.tontura = Math.min(1.6, s.tontura + (impacto > 1100 ? 0.45 : 0.25))
    const g = corpoSolto.current.giro?.parentElement
    if (g) {
      g.dataset.lado = lado
      g.classList.remove('ka-amassa')
      void g.offsetWidth
      g.classList.add('ka-amassa')
    }
    efeito('pow', 500)
    efeito('estrelas', s.tonto ? undefined : 1600)
    if (impacto > 1000) efeito('galo')
    setCara('atordoado')
    s.caraEm = performance.now() + 380
    falar(sorteia([tx('Ai!'), tx('Ui!'), tx('Ai!')]), 900)
  }

  /** Solto no ar: gravidade, paredes, a câmera junto, e o chão no fim da página. */
  const quadroCaindo = (dt: number, agora: number) => {
    const s = m.current
    const sx = scrollX, sy = scrollY, iw = document.documentElement.clientWidth, ih = innerHeight
    s.v.y = Math.min(QUEDA_MAX, s.v.y + GRAVIDADE * dt)
    s.v.x *= 1 - 0.35 * dt
    s.p.x += s.v.x * dt
    s.p.y += s.v.y * dt
    paredes(sx, sy, iw, ih, agora, false)
    s.rot += (limite(s.v.x * 0.02, -28, 28) + Math.sin(agora / 70) * 6 - s.rot) * Math.min(1, dt * 8)
    s.tontura = Math.max(0, s.tontura - dt * 0.08)
    if (s.p.y >= s.chao) { s.p.y = s.chao; aterrissar(s.v.y) }
    camera(s.p.y, dt, 0.52, 9)
  }

  const aterrissar = (impacto: number) => {
    const s = m.current
    const g = corpoSolto.current.giro?.parentElement
    if (impacto > 1000) return esborrachar()
    if (impacto > 320) {
      // quica, com um "Ai!"
      s.v.y = -impacto * 0.36
      s.v.x *= 0.7
      if (g) { g.dataset.lado = 'baixo'; g.classList.remove('ka-amassa'); void g.offsetWidth; g.classList.add('ka-amassa') }
      if (impacto > 600) { setCara('atordoado'); s.caraEm = performance.now() + 300; falar(tx('Ai!'), 800) }
      return
    }
    // pousou de leve
    s.v = { x: 0, y: 0 }
    s.rot = 0
    setFase('chao')
    setPose('nenhum')
    if (s.tonto || s.tontura > 0.5) { recuperar(true) } else {
      setCara('irritado')
      falar(tx('Hmpf!'), 1100)
      depois(900, () => irParaCasa())
    }
  }

  /** Se esborrachou no chão: vira panqueca, levanta zonzo, cambaleia, sacode a cabeça e vai embora escalando. */
  const esborrachar = () => {
    const s = m.current
    s.v = { x: 0, y: 0 }
    s.rot = 0
    setFase('chao')
    setPose('nenhum')
    setCara('atordoado')
    efeito('poeira', 900)
    efeito('estrelas')
    efeito('galo')
    setAnima('esborracha')
    falar(tx('Ai!'), 900)
    s.recuperando = true
    depois(1150, () => { setAnima('levanta'); setCara('zonzo') })
    depois(1550, () => { setAnima('cambaleia'); falar(tx('Tô tonto...'), 1400) })
    depois(3000, () => { setAnima('sacode'); setCara('sacudindo') })
    depois(3700, () => {
      setAnima('')
      tirar('estrelas')
      setCara('irritado')
      s.recuperando = false
      s.tonto = false
      s.tontura = 0
    })
    depois(4100, () => irParaCasa())
  }

  /** Tonto: cambaleia desnorteado e sacode a cabeça bem rápido para voltar ao normal (preso ou no chão). */
  const recuperar = (noChao: boolean) => {
    const s = m.current
    s.recuperando = true
    setCara('zonzo')
    setAnima('cambaleia')
    falar(tx('Tô tonto...'), 1300)
    depois(1400, () => { setAnima('sacode'); setCara('sacudindo') })
    depois(2050, () => {
      setAnima('')
      tirar('estrelas')
      s.tonto = false
      s.tontura = 0
      s.recuperando = false
      setCara('irritado')
      s.caraEm = performance.now() + 600
    })
    if (noChao) depois(2500, () => irParaCasa())
  }

  /** De volta para casa a pé: anda pelo chão até embaixo do lugar e escala a página. */
  const irParaCasa = () => {
    const s = m.current
    if (s.fase !== 'chao') return
    s.alvoX = centroDeCasa().x
    s.fase2 = 0
    setPose('livre')
    setCara('irritado')
    setFase(Math.abs(s.alvoX - s.p.x) > 24 ? 'andando' : 'escalando')
  }

  const quadroAndando = (dt: number) => {
    const s = m.current
    const dx = s.alvoX - s.p.x
    const passo = Math.sign(dx) * Math.min(Math.abs(dx), 300 * dt)
    s.p.x += passo
    s.fase2 += dt * 11
    const pulo = Math.abs(Math.sin(s.fase2))
    s.p.y = s.chao - pulo * R * 0.45
    s.rot = Math.sign(dx) * 6 + Math.sin(s.fase2 * 2) * 3
    camera(s.p.y, dt, 0.62)
    const c = corpoSolto.current
    bracos(c, R, s.rot, { x: -R * 1.05, y: R * 0.2 + Math.sin(s.fase2) * R * 0.3 }, { x: R * 1.05, y: R * 0.2 - Math.sin(s.fase2) * R * 0.3 })
    if (Math.abs(dx) < 2) { s.p.y = s.chao; s.fase2 = 0; setFase('escalando') }
  }

  const quadroEscalando = (dt: number) => {
    const s = m.current
    const alvo = centroDeCasa()
    const falta = s.p.y - alvo.y
    const vel = Math.max(600, falta / 4)
    s.fase2 += dt * 12
    // sobe aos puxões: rápido quando a mão puxa, devagar quando troca de mão
    const puxao = 0.45 + 0.55 * Math.abs(Math.sin(s.fase2))
    s.p.y -= Math.min(falta, vel * puxao * dt)
    s.p.x += (alvo.x - s.p.x) * Math.min(1, dt * 4)
    s.rot = Math.sin(s.fase2) * 9
    camera(s.p.y, dt, 0.45, 8)
    const c = corpoSolto.current
    const a = Math.sin(s.fase2), b = Math.sin(s.fase2 + Math.PI)
    bracos(c, R, s.rot, { x: -R * 0.75, y: -R * (1.05 + a * 0.35) }, { x: R * 0.75, y: -R * (1.05 + b * 0.35) }, 30)
    if (falta < R * 1.6) {
      // o último pulinho para dentro do lugar
      voarPara(alvo, 'escalou', 0.42, -R * 2)
    }
  }

  /** Voa até casa numa curva (fugindo bravo, ou voltando aliviado / depois de escalar). */
  const voarPara = (alvo: Vetor, chegada: 'bravo' | 'aliviado' | 'escalou', dur?: number, altura?: number, atraso = 0) => {
    const s = m.current
    const dist = Math.hypot(alvo.x - s.p.x, alvo.y - s.p.y)
    const de = { ...s.p }
    const ctrl = { x: (de.x + alvo.x) / 2, y: Math.min(de.y, alvo.y) + (altura ?? -Math.min(260, 80 + dist * 0.25)) }
    s.voo = { de, ctrl, t: 0, dur: dur ?? limite(dist / 1500, 0.55, 1.25), atraso, chegada }
    setFase('voltando')
  }

  const quadroVoltando = (dt: number) => {
    const s = m.current, v = s.voo
    if (!v) return
    if (v.atraso > 0) {
      // o tranco de ter se soltado: voa um pouco para trás antes de virar para casa
      v.atraso -= dt
      s.v.x *= 1 - 5 * dt
      s.v.y *= 1 - 5 * dt
      s.p.x += s.v.x * dt
      s.p.y += s.v.y * dt
      s.rot += 900 * dt
      if (v.atraso <= 0) { v.de = { ...s.p }; v.ctrl = { x: v.ctrl.x, y: Math.min(v.ctrl.y, s.p.y - 80) } }
      return
    }
    const alvo = centroDeCasa()
    v.t = Math.min(1, v.t + dt / v.dur)
    const t = v.t < 0.5 ? 2 * v.t * v.t : 1 - Math.pow(-2 * v.t + 2, 2) / 2
    const u = 1 - t
    const nx = u * u * v.de.x + 2 * u * t * v.ctrl.x + t * t * alvo.x
    const ny = u * u * v.de.y + 2 * u * t * v.ctrl.y + t * t * alvo.y
    s.v = { x: (nx - s.p.x) / dt, y: (ny - s.p.y) / dt }
    s.p = { x: nx, y: ny }
    s.rot = v.chegada === 'bravo' ? s.rot * (1 - Math.min(1, dt * 6)) + limite(s.v.x * 0.02, -20, 20) * Math.min(1, dt * 6) : limite(s.v.x * 0.015, -15, 15)
    camera(s.p.y, dt, 0.4, 10)
    if (v.t >= 1) chegar(v.chegada)
  }

  /** Desenha o Kairo solto: posição, giro, estica-e-amassa pela velocidade, olhos e braços. */
  const desenharSolto = (agora: number) => {
    const s = m.current, c = corpoSolto.current
    const ator = c.giro?.parentElement?.parentElement
    if (!ator || !c.giro) return
    ator.style.transform = `translate3d(${(s.p.x - scrollX - R).toFixed(1)}px, ${(s.p.y - scrollY - R).toFixed(1)}px, 0)`
    const vel = Math.hypot(s.v.x, s.v.y)
    const estica = s.fase === 'chao' ? 0 : Math.min(0.22, vel / 5000)
    const ang = (Math.atan2(s.v.y, s.v.x) * 180) / Math.PI
    c.giro.style.transform = `rotate(${s.rot.toFixed(1)}deg) rotate(${(ang - s.rot).toFixed(1)}deg) scale(${1 + estica}, ${1 - estica * 0.7}) rotate(${(s.rot - ang).toFixed(1)}deg)`
    // os olhos: para o ponteiro quando preso; para onde vai quando voa
    if (c.kairo) {
      let ox = 0, oy = 0
      if (s.fase === 'preso') { const dx = s.ponteiro.x + scrollX - s.p.x, dy = s.ponteiro.y + scrollY - s.p.y, L = Math.hypot(dx, dy) || 1; ox = (dx / L) * 6; oy = (dy / L) * 5 }
      else if (vel > 200) { ox = (s.v.x / vel) * 6; oy = (s.v.y / vel) * 5 }
      else if (s.fase === 'escalando') { oy = -5 }
      c.kairo.style.setProperty('--px', `${ox.toFixed(1)}px`)
      c.kairo.style.setProperty('--py', `${oy.toFixed(1)}px`)
    }
    // os braços
    if (s.poseAtual !== 'livre') return
    if (s.fase === 'preso') {
      // as mãos na seta, empurrando
      const sx = s.ponteiro.x + scrollX + s.empurrao.x - s.p.x, sy = s.ponteiro.y + scrollY + s.empurrao.y - s.p.y
      if (s.tonto) bracos(c, R, s.rot, { x: -R * 0.9, y: R * 0.95 + Math.sin(agora / 160) * 4 }, { x: R * 0.9, y: R * 0.95 + Math.cos(agora / 160) * 4 })
      // uma mão de cada lado da seta (a ponta e o corpo dela), para os dois bracinhos aparecerem empurrando
      else bracos(c, R, s.rot, { x: sx - R * 0.32, y: sy + R * 0.3 }, { x: sx + R * 0.55, y: sy + R * 0.42 }, 70)
    } else if (s.fase === 'caindo') {
      // abanando os braços para cima, desesperado
      const w = agora / 55
      bracos(c, R, s.rot, { x: -R * 1.15, y: -R * (0.9 + Math.sin(w) * 0.45) }, { x: R * 1.15, y: -R * (0.9 + Math.sin(w + 2) * 0.45) })
    } else if (s.fase === 'voltando') {
      const bravo = s.voo?.chegada === 'bravo'
      if (bravo) bracos(c, R, s.rot, { x: -R * 1.2, y: R * 0.1 }, { x: R * 1.2, y: R * 0.1 })
      else bracos(c, R, s.rot, { x: -R * 0.8, y: -R * 1.15 }, { x: R * 0.8, y: -R * 1.15 })
    }
  }

  // ---------- as transições ----------
  /** Saiu do lugar com um "plop": agora ele é um Kairo solto, preso no ponteiro. */
  const arrancar = () => {
    const s = m.current
    const r = casa.current!.getBoundingClientRect()
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const dx = s.ponteiro.x - cx, dy = s.ponteiro.y - cy, L = Math.hypot(dx, dy) || 1
    s.p = { x: cx + (dx / L) * R0 * 1.1 + scrollX, y: cy + (dy / L) * R0 * 1.1 + scrollY }
    s.v = { x: (dx / L) * 900, y: (dy / L) * 900 }
    if (corpoCasa.current.giro) corpoCasa.current.giro.style.transform = ''
    // pegar() limpa os temporizadores: o que vem depois dele
    pegar()
    efeito('plop', 700)
    falar(tx('Ei!'), 900)
  }

  /** Começa a segurar (vindo de casa ou pegando ele de novo no ar ou no chão). */
  const pegar = () => {
    const s = m.current
    limpar()
    s.pegouEm = performance.now()
    s.fuga = 0
    s.falouSolta = false
    s.recuperando = false
    s.voo = null
    setAnima('')
    setFase('preso')
    setPose('livre')
    setCara('assustado')
    s.caraEm = performance.now() + 200
    tirar('zzz')
    setMira(s.tipo === 'mouse' ? 'seta' : 'dedo')
    document.documentElement.classList.add('ka-segurando')
    ligarMotor()
  }

  /** Soltou o ponteiro: perto de casa ele volta aliviado; longe, cai. */
  const soltar = () => {
    const s = m.current
    soltarMira(false)
    if (s.recuperando) {
      // soltou no meio da recuperação: cai tonto e se recupera no chão
      limpar()
      setAnima('')
      s.recuperando = false
      s.tonto = true
    }
    const h = centroDeCasa()
    if (Math.hypot(s.p.x - h.x, s.p.y - h.y) < R * 1.6) {
      setCara('aliviado')
      voarPara(h, 'aliviado', 0.35, -20)
      return
    }
    s.v = { x: limite(s.v.x, -2600, 2600), y: limite(s.v.y, -2600, 2600) }
    s.chao = piso()
    setFase('caindo')
    setPose('livre')
    setCara(s.tonto ? 'tonto' : 'gritando')
    if (s.chao - s.p.y > innerHeight * 0.5) falar(tx('Socorrooo!'), 1600)
  }

  /** Conseguiu se soltar: empurra a seta com raiva e volta voando para casa. */
  const fugir = () => {
    const s = m.current
    const dx = s.ponteiro.x + scrollX - s.p.x, dy = s.ponteiro.y + scrollY - s.p.y, L = Math.hypot(dx, dy) || 1
    soltarMira(true, { x: (dx / L) * 70, y: (dy / L) * 70 })
    s.v = { x: (-dx / L) * 650, y: (-dy / L) * 650 }
    setCara('furioso')
    efeito('vapor')
    falar(tx('Hmpf!'), 1300)
    voarPara(centroDeCasa(), 'bravo', undefined, undefined, 0.24)
  }

  /** A seta nossa vai embora (empurrada, se ele fugiu) e o ponteiro de verdade volta. */
  const soltarMira = (empurrada: boolean, para?: Vetor) => {
    const s = m.current
    s.segurando = false
    setDica(false)
    document.documentElement.classList.remove('ka-arrastando')
    if (empurrada && miraEl.current && para) {
      miraEl.current.style.setProperty('--vx', `${para.x}px`)
      miraEl.current.style.setProperty('--vy', `${para.y}px`)
      miraEl.current.classList.add('voa')
      depois(420, () => { setMira(''); document.documentElement.classList.remove('ka-segurando') })
    } else {
      setMira('')
      document.documentElement.classList.remove('ka-segurando')
    }
  }

  /** Chegou em casa: cada jeito de chegar tem a sua cara. */
  const chegar = (como: 'bravo' | 'aliviado' | 'escalou') => {
    const s = m.current
    s.voo = null
    s.v = { x: 0, y: 0 }
    s.rot = 0
    s.tontura = 0
    s.tonto = false
    s.fuga = 0
    setFase('casa')
    setAnima('boing')
    s.reagindo = true
    tirar('estrelas')
    tirar('pow')
    if (como === 'aliviado') {
      setPose('nenhum')
      setCara('aliviado')
      falar(tx('Ufa!'), 1300)
      depois(1500, () => { setCara(null); setAnima(''); s.reagindo = false })
      return
    }
    // emburrado, de braços cruzados, olhando para o outro lado
    setPose('cruzados')
    setCara('emburrado')
    setOlharDeLado(true)
    if (como === 'bravo') efeito('vapor', 2600)
    else { tirar('galo'); efeito('curativo', 30000) }
    falar(tx('Hmpf!'), 1500)
    depois(700, () => setAnima('bufa'))
    depois(3800, () => { setCara('irritado'); setOlharDeLado(false); setAnima('') })
    depois(4300, () => setPose('nenhum'))
    depois(5600, () => { tirar('vapor'); setCara(null); s.reagindo = false })
  }

  /** Volta para casa na hora, sem cena (a obra começou, a tela mudou, Esc...). */
  const paraCasaJa = () => {
    const s = m.current
    limpar()
    cancelAnimationFrame(s.raf)
    s.raf = 0
    s.voo = null
    s.recuperando = false
    s.tonto = false
    s.tontura = 0
    s.fuga = 0
    s.reagindo = false
    if (corpoCasa.current.giro) corpoCasa.current.giro.style.transform = ''
    setMira('')
    setDica(false)
    document.documentElement.classList.remove('ka-segurando')
    setFase('casa')
    setPose('nenhum')
    setCara(null)
    setAnima('')
    setOlharDeLado(false)
    setEfeitos((xs) => xs.filter((x) => x === 'curativo'))
  }

  // ---------- reações em casa ----------
  /** Uma cena curta em casa: cara, braços, animação do corpo e o que ele diz. Termina sozinha. */
  const cena = (passos: { em: number; cara?: Careta | null; pose?: Pose; anima?: string; fala?: string; efeito?: Efeito; tira?: Efeito }[], fim: number) => {
    const s = m.current
    if (s.fase !== 'casa') return
    limpar()
    s.reagindo = true
    for (const p of passos) depois(p.em, () => {
      if (m.current.fase !== 'casa') return
      if (p.cara !== undefined) setCara(p.cara)
      if (p.pose) setPose(p.pose)
      if (p.anima !== undefined) setAnima(p.anima)
      if (p.fala) falar(p.fala, 1500)
      if (p.efeito) efeito(p.efeito)
      if (p.tira) tirar(p.tira)
    })
    depois(fim, () => {
      if (m.current.fase !== 'casa') return
      setCara(null); setPose('nenhum'); setAnima(''); s.reagindo = false
      if (s.sobre) setCara('desconfiado')
    })
  }

  const cumprimentar = () => {
    const jeito = sorteia(['aceno', 'pulo', 'espreguica'] as const)
    if (jeito === 'aceno') cena([{ em: 0, cara: 'oi', pose: 'aceno', anima: 'quica', fala: tx('Oi!') }], 2000)
    else if (jeito === 'pulo') cena([{ em: 0, cara: 'surpreso' }, { em: 250, cara: 'cocegas', anima: 'pulo', fala: tx('Oi!') }, { em: 1300, cara: 'feliz', anima: '' }], 1900)
    else cena([{ em: 0, cara: 'fechado', anima: 'espreguica' }, { em: 1250, cara: 'oi', pose: 'aceno', anima: '', fala: tx('Oi!') }], 2900)
  }

  // ---------- o ponteiro ----------
  const anotar = (e: PointerEvent | PEvent) => {
    const s = m.current
    s.ponteiro = { x: e.clientX, y: e.clientY }
    const agora = performance.now()
    s.hist.push({ t: agora, x: e.clientX, y: e.clientY })
    while (s.hist.length > 12 || (s.hist.length && agora - s.hist[0].t > 200)) s.hist.shift()
  }

  const apertou = (e: PEvent, solto: boolean) => {
    const s = m.current
    if (e.button !== 0 || travado) return
    e.preventDefault()
    s.tipo = e.pointerType
    s.idPonteiro = e.pointerId
    s.hist = []
    anotar(e)
    s.inicio = { x: e.clientX, y: e.clientY }
    s.apertouEm = performance.now()
    s.segurando = true
    if (solto) {
      // pegou de novo no ar, no chão ou escalando
      if (parado()) return
      pegar()
      falar(sorteia([tx('Ei!'), tx('De novo não!'), tx('Me solta!')]), 1100)
      setCara('furioso')
      return
    }
    if (s.dormindo) acordar()
    // segurou sem mexer: ele se assusta ("o que você vai fazer?")
    depois(480, () => { if (m.current.segurando && m.current.fase === 'casa') { setCara('assustado'); s.reagindo = true } })
  }

  const cocegas = () => {
    const s = m.current
    const agora = Date.now()
    s.cliques = [...s.cliques.filter((t) => agora - t < 3500), agora]
    const n = s.cliques.length
    if (n >= 7) cena([{ em: 0, cara: 'furioso', anima: 'bufa', fala: tx('Chega!'), efeito: 'vapor' }, { em: 1800, tira: 'vapor' }], 2200)
    else if (n >= 4) cena([{ em: 0, cara: 'irritado', anima: 'treme', fala: tx('Para com isso!') }], 1400)
    else cena([{ em: 0, cara: 'cocegas', anima: 'ri', fala: n === 1 ? tx('Hihi!') : undefined }], 1000)
  }

  const acordar = () => {
    const s = m.current
    if (!s.dormindo) return
    s.dormindo = false
    tirar('zzz')
    cena([{ em: 0, cara: 'assustado', anima: 'susto', fala: tx('Hã?!') }, { em: 900, cara: 'piscadela', anima: '' }], 1600)
  }

  useEffect(() => {
    const mexeu = (e: PointerEvent) => {
      const s = m.current
      s.ultimaAtividade = Date.now()
      if (s.dormindo) acordar()
      if (!s.segurando || e.pointerId !== s.idPonteiro) return
      anotar(e)
      if (s.fase === 'casa' && !parado() && Math.hypot(e.clientX - s.inicio.x, e.clientY - s.inicio.y) > 6) {
        limpar()
        s.reagindo = true
        setFase('puxando')
        setCara('esforco')
        setPose('livre')
        setOlharDeLado(false)
        tirar('zzz')
        document.documentElement.classList.add('ka-arrastando')
        ligarMotor()
      }
      if (s.fase === 'puxando' || s.fase === 'preso') e.preventDefault()
    }
    const largou = (e: PointerEvent) => {
      const s = m.current
      if (!s.segurando || e.pointerId !== s.idPonteiro) return
      s.segurando = false
      document.documentElement.classList.remove('ka-arrastando')
      if (s.fase === 'preso') return soltar()
      if (s.fase === 'puxando') {
        // não puxou o bastante: volta para o lugar com um "boing", bravo
        cancelAnimationFrame(s.raf)
        s.raf = 0
        if (corpoCasa.current.giro) corpoCasa.current.giro.style.transform = ''
        setFase('casa')
        setPose('nenhum')
        cena([{ em: 0, cara: 'irritado', anima: 'boing', fala: tx('Hmpf!') }], 1500)
        return
      }
      if (s.fase === 'casa') cocegas()
    }
    const tecla = (e: KeyboardEvent) => {
      m.current.ultimaAtividade = Date.now()
      if (m.current.dormindo) acordar()
      if (e.key === 'Escape' && m.current.fase === 'preso') { m.current.segurando = false; document.documentElement.classList.remove('ka-arrastando'); soltar() }
    }
    const rolou = () => { m.current.ultimaAtividade = Date.now() }
    window.addEventListener('pointermove', mexeu, { passive: false })
    window.addEventListener('pointerup', largou)
    window.addEventListener('pointercancel', largou)
    window.addEventListener('keydown', tecla)
    window.addEventListener('scroll', rolou, { passive: true })
    return () => {
      window.removeEventListener('pointermove', mexeu)
      window.removeEventListener('pointerup', largou)
      window.removeEventListener('pointercancel', largou)
      window.removeEventListener('keydown', tecla)
      window.removeEventListener('scroll', rolou)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- a vida em casa: chegar, cochilar, a aba voltar ----------
  useEffect(() => {
    let t = 0
    const tentar = (n = 0) => {
      if (document.querySelector('.abertura') && n < 20) { t = window.setTimeout(() => tentar(n + 1), 400); return }
      if (!travado && !parado() && m.current.fase === 'casa') cumprimentar()
    }
    t = window.setTimeout(() => tentar(), 650)
    const sono = window.setInterval(() => {
      const s = m.current
      if (s.fase !== 'casa' || s.reagindo || s.dormindo || s.segurando || document.hidden) return
      if (Date.now() - s.ultimaAtividade > 45000) {
        s.dormindo = true
        setCara('dormindo')
        efeito('zzz')
      }
    }, 2000)
    const visivel = () => {
      const s = m.current
      if (document.hidden) { s.escondidoEm = Date.now(); return }
      s.ultimaAtividade = Date.now()
      if (s.fase === 'casa' && s.escondidoEm && Date.now() - s.escondidoEm > 8000 && !parado()) {
        s.dormindo = false
        tirar('zzz')
        cena([{ em: 0, cara: 'surpreso' }, { em: 450, cara: 'oi', pose: 'aceno', anima: 'quica', fala: tx('Você voltou!') }], 2300)
      }
    }
    document.addEventListener('visibilitychange', visivel)
    return () => {
      window.clearTimeout(t)
      window.clearInterval(sono)
      document.removeEventListener('visibilitychange', visivel)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // a obra começou: para casa, já
  useEffect(() => { if (travado && m.current.fase !== 'casa') paraCasaJa() }, [travado]) // eslint-disable-line react-hooks/exhaustive-deps

  // saiu da tela: nada fica rodando nem preso no documento
  useEffect(() => () => {
    const s = m.current
    cancelAnimationFrame(s.raf)
    s.timers.forEach((x) => window.clearTimeout(x))
    s.fixos.forEach((x) => window.clearTimeout(x))
    document.documentElement.classList.remove('ka-segurando', 'ka-arrastando')
  }, [])

  const fora = fase !== 'casa' && fase !== 'puxando'
  const corpo = (refs: CorpoRefs, raio: number, solto: boolean) => (
    <Corpo refs={refs} raio={raio} humor={humor} careta={cara} pose={pose} anima={solto || fase === 'casa' ? anima : ''} efeitos={efeitos}
      fala={fala} olhar={olharDeLado ? [-9, 1] : null} solto={solto} rotulo={solto ? undefined : rotulo}
      aoApertar={(e) => apertou(e, solto)}
      aoEntrar={() => { m.current.sobre = true; if (m.current.fase === 'casa' && !m.current.reagindo && !m.current.dormindo) { setCara('desconfiado'); depois(2400, () => { if (m.current.sobre && m.current.fase === 'casa' && !m.current.reagindo) setCara('envergonhado') }) } }}
      aoSair={() => { m.current.sobre = false; if (m.current.fase === 'casa' && !m.current.reagindo && !m.current.dormindo) setCara(null) }} />
  )

  return (
    <span ref={casa} className={`ka-casa ${fora ? 'vazia' : ''}`} data-fase={fase} style={{ '--k': `${tamanho}px` } as CSSProperties}>
      {fora ? <span className="ka-buraco" aria-hidden="true" /> : corpo(corpoCasa.current, R0, false)}
      {efeitos.includes('plop') && <span className="ka-plop" aria-hidden="true"><i /><b>{tx('Plop!')}</b></span>}
      {fora && createPortal(
        <div className="ka-ator" style={{ '--k': `${tamSolto}px` } as CSSProperties}>{corpo(corpoSolto.current, R, true)}</div>, document.body)}
      {mira && createPortal(
        <div ref={miraEl} className={`ka-mira ${mira}`} aria-hidden="true">
          <svg className="ka-anel" viewBox="-26 -26 52 52"><circle r="22" className="ka-anel-fundo" /><circle ref={anel} r="22" className="ka-anel-forca" /></svg>
          {mira === 'seta' && (
            <svg className="ka-seta" viewBox="-1 -1 16 22"><path d="M0 0 L0 17 L4.4 12.8 L7.4 19.6 L10.2 18.4 L7.3 11.8 L13 11.8 Z" /></svg>
          )}
          {dica && <span className="ka-dica">{tx('Puxe pra ele não fugir!')}</span>}
        </div>, document.body)}
    </span>
  )
}

/** O Kairo com braços, efeitos e balão: o mesmo desenho em casa e solto pela página. */
function Corpo({ refs, raio, humor, careta, pose, anima, efeitos, fala, olhar, solto, rotulo, aoApertar, aoEntrar, aoSair }: {
  refs: CorpoRefs
  raio: number
  humor: Humor
  careta: Careta | null
  pose: Pose
  anima: string
  efeitos: Efeito[]
  fala: { t: string; k: number } | null
  olhar: [number, number] | null
  solto: boolean
  rotulo?: string
  aoApertar: (e: PEvent) => void
  aoEntrar: () => void
  aoSair: () => void
}) {
  const r = raio
  const raiz = useRef<HTMLSpanElement>(null)
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const tem = (e: Efeito) => efeitos.includes(e)
  const j = jeito()
  // as poses paradas (em casa); a "livre" é desenhada pela física a cada quadro
  const fixo = (s: [number, number], h: [number, number], curva: number, lado: number) =>
    formaDoBraco(j, { x: s[0], y: s[1] }, { x: h[0], y: h[1] }, curva, r, lado)
  const poses: Record<'aceno' | 'cruzados', { esq: ReturnType<typeof fixo>; dir: ReturnType<typeof fixo> }> = {
    // acenando: o esquerdo solto do lado, o direito para cima (saindo de trás do corpo)
    aceno: { esq: fixo([-r * 0.45, r * 0.3], [-r * 1.2, r * 0.85], r * 0.18, -1), dir: fixo([r * 0.4, -r * 0.3], [r * 1.35, -r * 1.05], -r * 0.25, 1) },
    // cruzados na frente, embaixo da boca (para o bico de emburrado aparecer), saindo dos lados
    cruzados: { esq: fixo([-r * 0.9, r * 0.42], [r * 0.42, r * 0.8], -r * 0.3, -1), dir: fixo([r * 0.9, r * 0.36], [-r * 0.38, r * 0.68], r * 0.3, 1) },
  }
  const p = pose === 'aceno' || pose === 'cruzados' ? poses[pose] : null
  const umBraco = (lado: 'esq' | 'dir') => {
    const f = p?.[lado]
    const b = refs[lado]
    return (
      <g className={`ka-braco-${lado}`}>
        <path ref={(el) => { b.forma = el }} className="ka-braco" d={f?.d} fill={`url(#${id}${j})`} />
        <path ref={(el) => { b.brilho = el }} className="ka-braco-brilho" d={f?.brilho} />
      </g>
    )
  }
  return (
    <span ref={raiz} className={`ka-corpo ${solto ? 'solto' : ''}`} data-pose={pose}>
      <span className="ka-giro" ref={(el) => { refs.giro = el }}>
        <span className={`ka-anima ${anima ? `ka-${anima}` : ''}`}
          onPointerDown={aoApertar} onPointerEnter={(e) => e.pointerType === 'mouse' && aoEntrar()} onPointerLeave={(e) => e.pointerType === 'mouse' && aoSair()}>
          <span ref={(el) => { refs.kairo = el?.querySelector('.kairo') ?? null }} className="ka-bola">
            <Kairo humor={humor} careta={careta} olhar={olhar} tamanho={r * 2} vivo flutua={!solto} sombra={!solto} segue={!solto} rotulo={rotulo} />
          </span>
          {tem('galo') && <span className="ka-galo" aria-hidden="true" />}
          {tem('curativo') && <span className="ka-curativo" aria-hidden="true" />}
        </span>
      </span>
      <svg className="ka-bracos" data-jeito={j} viewBox={`${-r * 2} ${-r * 2} ${r * 4} ${r * 4}`} aria-hidden="true">
        <defs>
          {/* o mesmo degradê do corpo (Kairo.tsx), no mesmo lugar: o braço tem a cor do pedaço de onde sai */}
          {/* o azul do corpo perto do ombro, clareando para a ponta como a borda de vidro dele */}
          <radialGradient id={`${id}massinha`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={r * 1.8}>
            <stop offset="0.3" stopColor="#2440dc" /><stop offset="0.7" stopColor="#3f63f2" /><stop offset="1" stopColor="#7ea2ff" />
          </radialGradient>
          <radialGradient id={`${id}luvinha`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={r * 1.8}>
            <stop offset="0.3" stopColor="#2a45e3" /><stop offset="0.68" stopColor="#4a70f6" /><stop offset="1" stopColor="#9db8ff" />
          </radialGradient>
          {/* a luz da barriga: fraca perto do corpo, forte na ponta */}
          <radialGradient id={`${id}luz`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={r * 1.9}>
            <stop offset="0.25" stopColor="#3fd6ff" stopOpacity="0.15" /><stop offset="0.5" stopColor="#3fd6ff" stopOpacity="0.7" />
            <stop offset="0.75" stopColor="#5ff6ff" stopOpacity="0.95" /><stop offset="1" stopColor="#b9ffe0" />
          </radialGradient>
        </defs>
        {umBraco('esq')}
        {umBraco('dir')}
      </svg>
      <span className="ka-efeitos" aria-hidden="true">
        {tem('estrelas') && <span className="ka-estrelas"><i /><i /><i /></span>}
        {tem('vapor') && <span className="ka-vapor"><i /><i /><i /><i /></span>}
        {tem('zzz') && <span className="ka-zzz"><i>z</i><i>z</i><i>Z</i></span>}
        {tem('poeira') && <span className="ka-poeira"><i /><i /><i /><i /><i /></span>}
        {tem('pow') && <span className="ka-pow"><i /><i /><i /><i /><i /><i /></span>}
      </span>
      {/* em casa, o balão fica por cima da barra do topo (que cobriria o que sai acima dele) */}
      {fala && (solto ? <span key={fala.k} className="ka-fala" role="status">{fala.t}</span> : <FalaPorCima key={fala.k} ancora={raiz} texto={fala.t} />)}
    </span>
  )
}

/** O balão de casa, solto por cima da página (fixo), acompanhando o Kairo quando a tela rola. */
function FalaPorCima({ ancora, texto }: { ancora: RefObject<HTMLElement | null>; texto: string }) {
  const el = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const por = () => {
      const a = ancora.current, f = el.current
      if (!a || !f) return
      const r = a.getBoundingClientRect()
      f.style.left = `${r.left + r.width / 2}px`
      f.style.top = `${r.top}px`
    }
    por()
    window.addEventListener('scroll', por, { passive: true })
    window.addEventListener('resize', por)
    return () => { window.removeEventListener('scroll', por); window.removeEventListener('resize', por) }
  }, [ancora])
  return createPortal(<span ref={el} className="ka-fala por-cima" role="status">{texto}</span>, document.body)
}
