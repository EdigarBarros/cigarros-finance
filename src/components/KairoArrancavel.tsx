import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as PEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { Humor } from '../lib/kairo'
import { tx } from '../lib/textos'
import { Kairo, type Careta } from './Kairo'
import { formaDoBraco, ombro3D, rosto3D } from './bracosDoKairo'
import './kairo-arrancavel.css'

/*
 * O Kairo do topo do Consultor, vivo como num desenho animado (docs/arquitetura-do-painel.md, "O Kairo arrancável").
 *
 * Ele é um corpo só: uma esfera de gelatina que gira em 3D (o rosto anda pela esfera e some de costas) com bracinhos de
 * luvinha presos a pontos da superfície dela. Virado para um lado, um ombro vem para a frente e o braço passa por cima do
 * corpo; o outro sai de trás. Para escalar, ele vira de costas.
 *
 * Ele tem estado, e o estado continua valendo onde quer que ele esteja: tontura, raiva, afeto e cansaço sobem com o que
 * acontece com ele e baixam com o tempo (e com carinho). Tonto continua tonto em casa até se recuperar (cambaleia e
 * sacode a cabeça); bravo fica de cara amarrada e foge mais rápido; com afeto, cora quando o ponteiro chega e leva
 * cutucadas na brincadeira; cansado, escala devagar e cochila antes.
 *
 * A física: molas para tudo (o giro 3D, o corpo que balança em casa, a gelatina que amassa e treme), pêndulo preso no
 * ponteiro, giro com inércia quando arremessado (girar muito deixa tonto), quique nas paredes, rolar no chão e se
 * esborrachar no fim da página. Ela roda num quadro por vez só enquanto há algo se mexendo; parado, nada roda.
 *
 * As reações estão nas funções de cada momento (cutucar, carinho, arrancar, soltar, batida, chegar...). Com "Animações
 * reduzidas" ele não sai do lugar e não se mexe: só troca de cara. `travado` (a obra do Consultor) manda ele para casa.
 */

type Fase = 'casa' | 'puxando' | 'preso' | 'caindo' | 'chao' | 'andando' | 'escalando' | 'subindo' | 'voltando'
type Efeito = 'estrelas' | 'vapor' | 'zzz' | 'poeira' | 'pow' | 'plop' | 'coracoes' | 'ondas'
type Chegada = 'bravo' | 'aliviado' | 'escalou' | 'portal' | 'heli' | 'balao' | 'foguete'
/** O que os braços estão fazendo; a física põe as mãos no lugar a cada quadro. */
type Pose = 'nenhum' | 'aceno' | 'cruzados' | 'agarra' | 'empurra' | 'mole' | 'abana' | 'anda' | 'escala' | 'voa' | 'voaFeliz'
  | 'tapa' | 'segura' | 'espreguica' | 'coca' | 'carinho' | 'limpa' | 'segurado' | 'arma' | 'corda' | 'balao' | 'foguete' | 'apito'
type Vetor = { x: number; y: number }
type Mola = { x: number; v: number }
interface BracoRefs { svg: SVGSVGElement | null; forma: SVGPathElement | null; brilho: SVGPathElement | null; grad: SVGLinearGradientElement | null }
interface CorpoRefs { raiz: HTMLElement | null; giro: HTMLElement | null; kairo: HTMLElement | null; esq: BracoRefs; dir: BracoRefs }

const novoBraco = (): BracoRefs => ({ svg: null, forma: null, brilho: null, grad: null })
const novoCorpo = (): CorpoRefs => ({ raiz: null, giro: null, kairo: null, esq: novoBraco(), dir: novoBraco() })
const limite = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const sorteia = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
const parado = () => document.documentElement.dataset.movimento === 'reduzido'
const mola = (m: Mola, alvo: number, k: number, c: number, dt: number) => { m.v += (k * (alvo - m.x) - c * m.v) * dt; m.x += m.v * dt }
const nova = (x = 0): Mola => ({ x, v: 0 })
const gira = (p: Vetor, graus: number): Vetor => {
  const a = (graus * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }
}
/** A dica "puxe pra segurar" aparece uma vez por visita ao app. */
let jaDeuADica = false

const GRAVIDADE = 2600
const QUEDA_MAX = 2400

/** Como a pessoa segura ele (pelo lugar onde pegou; a rodinha do mouse troca) e como ele luta para se soltar. */
type Pega = 'duasMaos' | 'umaMao' | 'cangote' | 'abracado' | 'bracoEsticado'
type Luta = 'empurrar' | 'sentar' | 'balancar' | 'puxar' | 'morder'
/** Como ele volta para cima depois de cair no fim da página. */
type Subida = 'escalada' | 'portal' | 'helicoptero' | 'balao' | 'foguete'
const PEGAS: Pega[] = ['duasMaos', 'umaMao', 'cangote', 'abracado', 'bracoEsticado']
const LUTAS: Luta[] = ['empurrar', 'sentar', 'balancar', 'puxar', 'morder']
const SUBIDAS: Subida[] = ['escalada', 'portal', 'helicoptero', 'balao', 'foguete']
/** Rodízios por visita ao app: cada vez um jeito; em cinco vezes, os cinco. */
let proximaLuta = 0
let subidasDaVez: Subida[] = []
const proximaSubida = (): Subida => {
  if (!subidasDaVez.length) subidasDaVez = [...SUBIDAS].sort(() => Math.random() - 0.5)
  return subidasDaVez.shift()!
}
/** Pontos da seta (px, com a ponta em 0,0) onde as mãos dele agarram de verdade. */
const SETA = { ponta: { x: 1, y: 3 }, esq: { x: 0.5, y: 10 }, dir: { x: 8, y: 7.5 }, canto: { x: 15, y: 14 }, cabo: { x: 8.5, y: 20 }, base: { x: 0.5, y: 18 } }
/** Onde a pessoa pegou (em raios, a partir do centro): o jeito de segurar. */
const pegaPorLugar = (lx: number, ly: number): [Pega, number] => {
  const lado = lx < 0 ? -1 : 1
  if (Math.hypot(lx, ly) > 0.78) return ['bracoEsticado', lado]
  if (ly < -0.4) return ['cangote', lado]
  if (Math.abs(lx) > 0.42) return ['umaMao', lado]
  if (ly > 0.4) return ['abracado', lado]
  return ['duasMaos', lado]
}
/** O pato que o Kairo chama no apito: vem pelo lado, pega o cursor com o bico, some com ele e depois devolve. */
interface Pato { etapa: 'apito' | 'vem' | 'leva' | 'fora' | 'volta' | 'vai'; t: number; x: number; y: number; lado: number; dir: number; pegouEm: number; passo: number; pegada: number; pe: number }
const PEGADAS = 14
/** Quanto tempo o cursor fica com o pato. */
const PATO_SEGURA = 5000
interface Subindo { jeito: Subida; t: number; etapa: number; dir: number; a: Vetor; b: Vetor; de: Vetor; heli: Vetor; corda: number; bal: number; chama: number; cara: Careta; marca: number }

export function KairoArrancavel({ humor, tamanho = 58, rotulo, travado = false, careta }: {
  humor: Humor
  /** Uma cara forçada por quem usa (o Kairo flutuante), sobre a que ele faz sozinho. */
  careta?: Careta | null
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
  const [anima, setAnimaR] = useState('')
  const [mira, setMira] = useState<'' | 'seta' | 'dedo'>('')
  const [dica, setDica] = useState(false)
  const [marcas, setMarcas] = useState({ galos: 0, curativos: 0 })
  /** Os adereços presos nele (arma de portal, balão, foguete) e as coisas soltas pela página (portais, helicóptero). */
  const [aderecos, setAderecos] = useState<string[]>([])
  const [mundo, setMundo] = useState<string[]>([])
  const [jeitos, setJeitos] = useState<{ pega?: Pega; luta?: Luta | null; subida?: Subida }>({})
  const mundoEl = useRef<HTMLDivElement>(null)
  const [bloqueio, setBloqueio] = useState(false)

  const casa = useRef<HTMLSpanElement>(null)
  const corpoCasa = useRef<CorpoRefs>(novoCorpo())
  const corpoSolto = useRef<CorpoRefs>(novoCorpo())
  const miraEl = useRef<HTMLDivElement>(null)
  const anel = useRef<SVGCircleElement>(null)

  // tudo o que a física lê e escreve a cada quadro (fora do React)
  const m = useRef({
    fase: 'casa' as Fase, raf: 0, t: 0, timers: [] as number[], fixos: [] as number[],
    // o corpo solto pela página
    p: { x: 0, y: 0 } as Vetor, v: { x: 0, y: 0 } as Vetor, roll: nova(), chao: 0, noChao: false,
    // em casa: o corpo balança em volta do lugar
    offX: nova(), offY: nova(), offAlvo: { x: 0, y: 0 } as Vetor, rollAlvo: 0,
    // o giro 3D, a gelatina e os braços
    yaw: nova(), pitch: nova(), alvoYaw: 0, alvoPitch: 0, giroAte: 0,
    gel: nova(), gelAng: 90, extE: nova(), extD: nova(), maoE: null as Vetor | null, maoD: null as Vetor | null, frente: 0.15,
    pose: 'nenhum' as Pose, poseAte: 0,
    // o ponteiro
    ponteiro: { x: 0, y: 0 } as Vetor, tipo: 'mouse' as string, hist: [] as { t: number; x: number; y: number }[],
    inicio: { x: 0, y: 0 } as Vetor, idPonteiro: -1, segurando: false, apertouEm: 0,
    // preso
    fuga: 0, pegouEm: 0, falouSolta: false, empurrao: { x: 0, y: 0 } as Vetor, sinalX: 0, sinalY: 0, desistiu: false,
    // o que ele sente (vale em qualquer lugar e passa com o tempo)
    sente: { tontura: 0, raiva: 0, afeto: 0, cansaco: 0 }, tEnv: 0,
    tonto: false, recuperando: false, recupDesde: 0, travaRecup: 0, sacudeAte: 0, enjoouFalou: false,
    bateuEm: 0, batidas: [] as number[],
    // a cara: a de uma cena vale até `caraAte`; depois, a do estado
    cara: null as Careta | null, caraAte: 0,
    voo: null as null | { de: Vetor; ctrl: Vetor; t: number; dur: number; atraso: number; chegada: Chegada },
    fase2: 0, alvoX: 0, irAgendado: false,
    // em casa
    cena: false, cenaAte: 0, cliques: [] as number[], ladoSeguidos: 0, ultimoLado: 0, deCostasAte: 0,
    dormindo: false, ultimaAtividade: Date.now(), escondidoEm: 0, sobre: false, sobreDesde: 0, motorAte: 0,
    carinho: { ativo: false, desde: 0, ultimo: 0, t0: 0, dist: 0, rev: 0, dirX: 0, x: 0, y: 0, toque: false },
    circ: { ang: 0, acum: 0, falou: false }, sustoAte: 0, scrollY: 0, scrollT: 0, scrollCalmaAte: 0, proximaVariedade: 0,
    galos: 0, curativos: 0,
    // os jeitos de segurar, de lutar e de subir
    pega: 'duasMaos' as Pega, pegaLado: 1, pegouLocal: { x: 0, y: 0 } as Vetor, luta: null as Luta | null, lutaDesde: 0, quicouEm: 0, agradecido: false,
    maoMundoE: null as Vetor | null, maoMundoD: null as Vetor | null, alcance: 1.8, alcanceSeg: 1.9, rodaEm: 0,
    sub: null as Subindo | null, escala: 1,
    pato: null as Pato | null, patoEm: -Infinity,
  })

  // ---------- pequenos ajudantes ----------
  const setFase = (f: Fase) => { m.current.fase = f; setFaseR(f) }
  const setCara = (c: Careta | null) => { if (m.current.cara !== c) { m.current.cara = c; setCaraR(c) } }
  /** Uma cara de cena, que vale por `ms` (depois volta a cara do estado). */
  const mostrar = (c: Careta | null, ms: number) => { m.current.caraAte = performance.now() + ms; setCara(c) }
  const setAnima = (a: string) => setAnimaR((x) => (x === a ? x : a))
  const setPose = (p: Pose, ms?: number) => { const s = m.current; s.pose = p; s.poseAte = ms ? performance.now() + ms : Infinity; acordarMotor() }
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
  /** Um tranco de gelatina: `a` > 0 estica, < 0 amassa, na direção `ang` (graus). */
  const tranco = (a: number, ang: number) => { const s = m.current; s.gelAng = ang; s.gel.v += a * 30; acordarMotor() }
  const poeAderecos = (k: string, sim: boolean) => setAderecos((xs) => (sim ? (xs.includes(k) ? xs : [...xs, k]) : xs.filter((x) => x !== k)))
  const poeMundo = (k: string, sim: boolean) => setMundo((xs) => (sim ? (xs.includes(k) ? xs : [...xs, k]) : xs.filter((x) => x !== k)))
  /** Põe uma coisa solta (portal, helicóptero) num ponto da página, com escala. */
  const poe = (k: string, x: number, y: number, escala = 1) => {
    const el = mundoEl.current?.querySelector<HTMLElement>(`[data-k="${k}"]`)
    if (el) el.style.transform = `translate3d(${(x - scrollX).toFixed(1)}px, ${(y - scrollY).toFixed(1)}px, 0) scale(${limite(escala, 0, 2).toFixed(3)})`
  }
  /** Uma coisa solta sai de cena com animação (o portal fecha, o helicóptero vai embora) e depois some. */
  const despedir = (k: string, ms = 500) => {
    mundoEl.current?.querySelector(`[data-k="${k}"]`)?.classList.add('saindo')
    sempre(ms, () => poeMundo(k, false))
  }
  const falaDaLuta = (l: Luta) => ({ empurrar: tx('Me solta!'), sentar: tx('Toma!'), balancar: tx('Um... dois...'), puxar: tx('Hnnngh!'), morder: tx('Nhac!') })[l]
  const raio = () => (m.current.fase === 'casa' || m.current.fase === 'puxando' ? R0 : R)
  const solto = () => m.current.fase !== 'casa' && m.current.fase !== 'puxando'
  const mudar = (k: keyof typeof m.current.sente, d: number) => { const se = m.current.sente; se[k] = limite(se[k] + d, 0, k === 'tontura' ? 1.6 : 1) }
  const galo = () => {
    const s = m.current
    if (s.galos >= 3) return
    s.galos++
    setMarcas({ galos: s.galos, curativos: s.curativos })
    // o galo some sozinho depois de um tempo
    sempre(45000, () => { const t = m.current; if (t.galos > 0) { t.galos--; setMarcas({ galos: t.galos, curativos: t.curativos }) } })
  }

  /** O centro do lugar dele no topo, em coordenadas da página. */
  const centroDeCasa = (): Vetor => {
    const r = casa.current?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY } : { x: 80, y: 80 }
  }
  /** O centro do lugar dele na tela (para o ponteiro). */
  const centroNaTela = (): Vetor => {
    const r = casa.current?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 80, y: 80 }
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

  /** Velocidade do ponteiro (px/s) nos últimos instantes. */
  const velPonteiro = (agora: number) => {
    const h = m.current.hist.filter((p) => agora - p.t < 120)
    if (h.length < 2) return 0
    const a = h[0], b = h[h.length - 1]
    return Math.hypot(b.x - a.x, b.y - a.y) / Math.max(0.016, (b.t - a.t) / 1000)
  }

  // ---------- o que ele sente ----------
  /** O tempo passando: a tontura, a raiva e o cansaço baixam; o carinho ajuda. Tonto e calmo, ele se recupera. */
  const envelhecer = (agora: number) => {
    const s = m.current, se = s.sente
    const dt = Math.min(1, Math.max(0, (agora - (s.tEnv || agora)) / 1000))
    s.tEnv = agora
    const carinho = s.carinho.ativo
    const calmo = s.fase === 'casa' || s.fase === 'chao' || (s.fase === 'preso' && velPonteiro(agora) < 120 && Math.hypot(s.v.x, s.v.y) < 160)
    mudar('tontura', -dt * ((calmo ? 0.2 : 0.04) + (carinho ? 0.25 : 0)))
    mudar('raiva', -dt * (0.035 + (carinho ? 0.25 : 0)))
    mudar('afeto', dt * (carinho ? 0.16 : -0.004))
    mudar('cansaco', -dt * (s.fase === 'casa' ? 0.06 : 0.02))
    if (!s.tonto && se.tontura > 0.6) {
      s.tonto = true
      efeito('estrelas')
      acordarMotor()
    }
    if (s.tonto && se.tontura > 1.25 && !s.enjoouFalou) { s.enjoouFalou = true; falar(tx('Acho que vou passar mal...'), 1800) }
    // tonto, calmo e a tontura baixou: cambaleia desnorteado, sacode a cabeça e volta ao normal
    if (s.tonto && !s.recuperando && agora > s.travaRecup && se.tontura < 0.4) {
      s.recuperando = true
      s.recupDesde = agora
      if (s.fase !== 'preso') falar(tx('Tô tonto...'), 1200)
    }
    if (s.recuperando) {
      const t = agora - s.recupDesde
      if (t > 900 && s.sacudeAte < s.recupDesde) { s.sacudeAte = agora + 650; mostrar('sacudindo', 650) }
      if (t > 1600) {
        s.recuperando = false
        s.tonto = false
        s.enjoouFalou = false
        se.tontura = 0
        tirar('estrelas')
        mostrar(s.fase === 'casa' ? 'aliviado' : 'irritado', 700)
        if (s.fase === 'chao') { setPose('limpa', 800); agendarIrParaCasa(950) }
      }
    }
  }

  /** A cara do momento, quando nenhuma cena está mandando: sai da fase e do que ele sente. */
  const caraBase = (agora: number): Careta | null => {
    const s = m.current, se = s.sente
    if (s.recuperando) return 'zonzo'
    if (s.tonto) {
      if (se.tontura > 1.25) return 'enjoado'
      const mexendo = s.fase === 'preso' ? velPonteiro(agora) > 150 : s.fase === 'caindo'
      return mexendo ? 'tonto' : 'zonzo'
    }
    switch (s.fase) {
      case 'preso': {
        if (s.desistiu) return 'cansado'
        // mordendo: abre e fecha a boca (dentes, boca aberta)
        if (s.luta === 'morder') return Math.floor(agora / 140) % 2 ? 'furioso' : 'gritando'
        if (s.luta === 'sentar') return 'irritado'
        if (s.luta) return 'esforco'
        if (velPonteiro(agora) > 1500) return 'assustado'
        if (s.pega === 'cangote') return 'emburrado'
        if (s.pega === 'abracado') return s.agradecido ? 'aliviado' : 'assustado'
        if (s.pega === 'umaMao') return 'furioso'
        return se.raiva > 0.7 || agora - s.pegouEm < 1500 ? 'furioso' : 'irritado'
      }
      case 'subindo': return s.sub?.cara ?? 'feliz'
      case 'caindo': return s.noChao ? 'atordoado' : 'gritando'
      case 'chao': case 'andando': case 'escalando': return se.cansaco > 0.5 ? 'cansado' : 'irritado'
      case 'voltando': return s.voo?.chegada === 'bravo' ? 'furioso' : 'aliviado'
      case 'puxando': return 'esforco'
      default: break
    }
    if (s.dormindo) return 'dormindo'
    if (s.carinho.ativo) return se.afeto > 0.6 ? 'apaixonado' : 'carinho'
    if (agora < s.deCostasAte) return s.sobre ? 'desconfiado' : 'emburrado'
    if (se.raiva > 0.7) return 'irritado'
    if (se.raiva > 0.4) return 'emburrado'
    if (se.cansaco > 0.45) return 'cansado'
    if (s.sobre) {
      if (se.afeto > 0.5 || agora - s.sobreDesde > 2400) return 'envergonhado'
      return se.raiva > 0.2 ? 'desconfiado' : 'curioso'
    }
    return null
  }
  const atualizarCara = (agora: number) => { if (agora >= m.current.caraAte) setCara(caraBase(agora)) }

  // ---------- o motor (um quadro por vez, só enquanto algo se mexe) ----------
  const agitado = (agora: number) => {
    const s = m.current
    if (s.fase !== 'casa' || s.pato) return true
    if (parado()) return false
    if (s.pose !== 'nenhum' || s.extE.x > 0.01 || s.extD.x > 0.01 || s.tonto || s.recuperando || s.carinho.ativo || s.sobre) return true
    if (agora < s.motorAte || agora < s.deCostasAte || agora < s.giroAte) return true
    const e = Math.abs(s.offX.x) + Math.abs(s.offY.x) + Math.abs(s.offX.v) * 0.02 + Math.abs(s.offY.v) * 0.02
      + Math.abs(s.gel.x) * 20 + Math.abs(s.gel.v) + Math.abs(s.roll.x) * 0.2 + Math.abs(s.roll.v) * 0.02
      + Math.abs(s.yaw.x) * 20 + Math.abs(s.yaw.v) * 2 + Math.abs(s.pitch.x) * 20 + Math.abs(s.pitch.v) * 2
    return e > 0.08
  }
  const acordarMotor = () => {
    const s = m.current
    if (s.raf || (s.fase === 'casa' && parado())) return
    s.t = performance.now()
    s.raf = requestAnimationFrame(quadro)
  }
  const quadro = (agora: number) => {
    const s = m.current
    const dt = Math.min(0.033, Math.max(0.001, (agora - s.t) / 1000))
    s.t = agora
    envelhecer(agora)
    switch (s.fase) {
      case 'casa': quadroCasa(agora); if (s.pato) quadroPato(dt); break
      case 'puxando': quadroPuxando(agora); break
      case 'preso': quadroPreso(dt, agora); break
      case 'caindo': quadroCaindo(dt, agora); break
      case 'chao': quadroChao(dt); break
      case 'andando': quadroAndando(dt); break
      case 'escalando': quadroEscalando(dt); break
      case 'subindo': quadroSubindo(dt, agora); break
      case 'voltando': quadroVoltando(dt); break
    }
    molas(dt, agora)
    maos(agora)
    desenhar()
    atualizarCara(agora)
    if (agitado(agora)) s.raf = requestAnimationFrame(quadro)
    else { s.raf = 0; repousar() }
  }
  /** Parou de se mexer em casa: tudo zerado, sem nada rodando. */
  const repousar = () => {
    const s = m.current, c = corpoCasa.current
    s.offX = nova(); s.offY = nova(); s.roll = nova(); s.gel = nova(); s.yaw = nova(); s.pitch = nova()
    if (c.giro) c.giro.style.transform = ''
    if (c.raiz) for (const v of ['--yx', '--yy', '--ys', '--ps', '--ro']) c.raiz.style.removeProperty(v)
    for (const b of [c.esq, c.dir]) if (b.svg) b.svg.style.opacity = '0'
  }

  /** As molas: o giro 3D, a gelatina, os braços saindo e, em casa, o corpo balançando em volta do lugar. */
  const molas = (dt: number, agora: number) => {
    const s = m.current
    let yaw = s.alvoYaw, pitch = s.alvoPitch, rollExtra = 0, offExtra = 0
    if (agora < s.sacudeAte) yaw = Math.sin(agora / 22) * 0.6 // sacudindo a cabeça: rápido, de um lado para o outro
    else if (s.tonto || s.recuperando) {
      // tonto: o corpo cambaleia e a cabeça roda devagar
      const w = agora / 1000
      rollExtra = Math.sin(w * 2.6) * 13
      offExtra = Math.sin(w * 2.6) * 0.1
      yaw += Math.sin(w * 1.7) * 0.4
    }
    mola(s.yaw, yaw, 70, 11, dt)
    mola(s.pitch, pitch, 70, 12, dt)
    mola(s.gel, 0, 520, 10, dt)
    s.gel.x = limite(s.gel.x, -0.45, 0.45)
    mola(s.extE, s.maoE ? 1 : 0, 170, 19, dt)
    mola(s.extD, s.maoD ? 1 : 0, 170, 19, dt)
    if (s.fase === 'casa') {
      mola(s.offX, s.offAlvo.x + offExtra * R0, 170, 11, dt)
      mola(s.offY, s.offAlvo.y, 170, 11, dt)
      mola(s.roll, s.rollAlvo + rollExtra, 140, 10, dt)
    } else if (s.fase === 'chao' && !s.recuperando && !s.tonto) {
      // de pé de novo como um joão-bobo: balança até ficar em pé
      mola(s.roll, Math.round(s.roll.x / 360) * 360, 90, 6, dt)
    } else if (s.fase === 'chao' || s.fase === 'preso') {
      s.roll.x += rollExtra * dt * 0.5
    }
    // a volta inteira acabou: o giro volta para perto de zero sem pular
    if (agora > s.giroAte && Math.abs(s.yaw.x) > Math.PI * 1.5 && Math.abs(s.alvoYaw) < 0.01) s.yaw.x -= Math.sign(s.yaw.x) * Math.PI * 2
  }

  // ---------- em casa ----------
  /** Os alvos de giro em casa: de costas, olhando o ponteiro, ou de frente. */
  const quadroCasa = (agora: number) => {
    const s = m.current, c = s.carinho
    if (agora > s.poseAte) s.pose = 'nenhum'
    if (agora > s.giroAte) {
      if (agora < s.deCostasAte) {
        // de costas, emburrado; com o ponteiro perto, espia por cima do ombro
        const lado = Math.sign(s.yaw.x) || 1
        s.alvoYaw = lado * Math.PI * (s.sobre ? 0.7 : 1)
        s.alvoPitch = 0
      } else if (s.sobre || c.ativo) {
        // ele vira o corpo todo para o ponteiro, de leve
        const o = centroNaTela()
        s.alvoYaw = limite((s.ponteiro.x - o.x) / 260, -0.4, 0.4)
        s.alvoPitch = limite(-(s.ponteiro.y - o.y) / 340, -0.3, 0.3)
      } else { s.alvoYaw = 0; s.alvoPitch = 0 }
    }
    if (agora >= s.deCostasAte && s.deCostasAte > 0) { s.deCostasAte = 0; s.cliques = []; if (s.pose === 'cruzados') s.pose = 'nenhum' }
    if (c.ativo) {
      // o carinho: ele se encosta no ponteiro e ronrona
      if (agora - c.ultimo > 700 && !(c.toque && s.segurando)) terminarCarinho()
      else {
        const o = centroNaTela()
        const dx = s.ponteiro.x - o.x, dy = s.ponteiro.y - o.y, L = Math.hypot(dx, dy) || 1
        s.offAlvo = { x: (dx / L) * R0 * 0.12, y: (dy / L) * R0 * 0.1 }
        s.rollAlvo = limite(dx / 6, -10, 10)
        s.gel.x += Math.sin(agora / 16) * 0.004
        if (agora - c.desde > 1200 && s.sente.afeto > 0.35 && s.pose === 'nenhum') setPose('carinho')
        if (agora - c.desde > 7000 && !s.dormindo) { s.dormindo = true; efeito('zzz'); tirar('coracoes'); falar(tx('Zzz...'), 1500) }
      }
    }
  }

  /** Puxando em casa: ele estica na direção do ponteiro, agarrado no lugar, e sai com um "plop" se puxar demais. */
  const quadroPuxando = (agora: number) => {
    const s = m.current, c = corpoCasa.current
    const o = centroNaTela()
    if (!c.giro) return
    const dx = s.ponteiro.x - o.x, dy = s.ponteiro.y - o.y, L = Math.hypot(dx, dy) || 1
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI
    // quanto mais bravo, mais ele resiste
    const resiste = 1 + s.sente.raiva * 0.5
    const anda = Math.min((L * 0.32) / resiste, R0 * 1.1)
    const estica = 1 + Math.min(0.55, L / 150), afina = 1 - Math.min(0.3, L / 300)
    const treme = Math.sin(agora / 28) * Math.min(2, L / 40)
    c.giro.style.transform = `translate(${((dx / L) * anda + treme).toFixed(1)}px, ${((dy / L) * anda).toFixed(1)}px) rotate(${ang}deg) scale(${estica}, ${afina}) rotate(${-ang}deg)`
    // olha para quem puxa; as mãos agarradas no lugar, do lado de trás do puxão
    s.alvoYaw = limite((dx / L) * 0.6, -0.6, 0.6)
    s.alvoPitch = limite((-dy / L) * 0.35, -0.35, 0.35)
    s.pose = 'agarra'
    const tras = { x: (-dx / L) * R0 * 1.25, y: (-dy / L) * R0 * 1.25 }
    const lado = { x: (-dy / L) * R0 * 0.6, y: (dx / L) * R0 * 0.6 }
    s.maoE = { x: tras.x - lado.x, y: tras.y - lado.y }
    s.maoD = { x: tras.x + lado.x, y: tras.y + lado.y }
    if (L > R0 * 2.7 * resiste) arrancar()
  }

  // ---------- preso no ponteiro ----------
  /**
   * Preso: as mãos dele agarram a seta de verdade (pontos da seta), do jeito que a pessoa pegou (`pega`). Parado, ele
   * luta para se soltar, cada vez de um jeito (`luta`: empurrar, sentar e quicar, balançar, cabo de guerra, morder).
   * Balançar deixa tonto; cansado, desiste.
   */
  const quadroPreso = (dt: number, agora: number) => {
    const s = m.current, se = s.sente
    const sx = scrollX, sy = scrollY, iw = document.documentElement.clientWidth, ih = innerHeight
    // a câmera desce/sobe quando a pessoa leva ele para a beirada de cima ou de baixo
    const borda = 56
    if (s.ponteiro.y > ih - borda) window.scrollBy({ top: (s.ponteiro.y - (ih - borda)) * dt * 14, behavior: 'instant' })
    else if (s.ponteiro.y < borda) window.scrollBy({ top: -(borda - s.ponteiro.y) * dt * 14, behavior: 'instant' })

    const vel = velPonteiro(agora)
    // a força para fugir: parado, ele vai se soltando (mais rápido bravo, mais devagar cansado); puxado e mexido, perde força
    const forca = 0.28 * (1 + se.raiva * 0.6) * (1 - se.cansaco * 0.55)
    if (s.recuperando || s.tonto || s.desistiu) s.fuga = Math.max(0, s.fuga - dt * 0.6)
    else if (agora - s.pegouEm < 900) { /* o susto de ter saído: ainda não luta */ }
    else if (vel < 260) { s.fuga = Math.min(1, s.fuga + dt * forca); mudar('cansaco', dt * 0.05) }
    else s.fuga = Math.max(0, s.fuga - dt * Math.min(1.3, vel / 700))
    if (!s.desistiu && se.cansaco > 0.75 && agora - s.pegouEm > 6000) { s.desistiu = true; falar(tx('Tá bom, você venceu...'), 1800) }
    // começa a lutar (cada luta, um jeito novo, em rodízio) e para quando a pessoa puxa
    if (!s.luta && s.fuga > 0.35 && !s.tonto && !s.desistiu && !s.recuperando) {
      s.luta = LUTAS[proximaLuta++ % LUTAS.length]
      s.lutaDesde = agora
      setJeitos((j) => ({ ...j, luta: s.luta }))
      falar(falaDaLuta(s.luta), 1300)
    }
    if (s.luta && (s.fuga < 0.12 || s.tonto || s.desistiu)) { s.luta = null; setJeitos((j) => ({ ...j, luta: null })) }

    const f = s.fuga, lado = s.pegaLado, t = (agora - s.lutaDesde) / 1000
    const ponta = { x: s.ponteiro.x + sx, y: s.ponteiro.y + sy }
    // a seta se mexe com a luta (empurrada, amassada, sacudida, puxada, mordida)
    const tremor = Math.sin(agora / 32) * f * 4
    let emp: Vetor = { x: 0, y: 0 }
    if (s.luta === 'empurrar') {
      const dx0 = ponta.x - s.p.x, dy0 = ponta.y - s.p.y, L0 = Math.hypot(dx0, dy0) || 1
      emp = { x: (dx0 / L0) * f * 22 + (-dy0 / L0) * tremor, y: (dy0 / L0) * f * 22 + (dx0 / L0) * tremor }
    } else if (s.luta === 'sentar') emp = { x: tremor * 0.5, y: f * 14 * (1 - Math.abs(Math.sin(t * 8))) }
    else if (s.luta === 'balancar') emp = { x: Math.sin(t * 4.2) * f * 16, y: 0 }
    else if (s.luta === 'puxar') emp = { x: lado * f * 9, y: f * 16 }
    else if (s.luta === 'morder') emp = { x: Math.sin(agora / 23) * f * 4, y: Math.cos(agora / 31) * f * 3 }
    s.empurrao = emp
    const seta = { x: ponta.x + emp.x, y: ponta.y + emp.y }
    const esc = s.tipo === 'mouse' ? 1 : 0.7
    /** Um ponto da seta (as mãos vão exatamente nele). */
    const P = (k: keyof typeof SETA, dx = 0, dy = 0): Vetor => ({ x: seta.x + SETA[k].x * esc + dx, y: seta.y + SETA[k].y * esc + dy })
    /** A mão livre (a que não está na seta), perto do corpo. */
    const livre = (lx: number, ly: number): Vetor => ({ x: s.p.x + lx * R, y: s.p.y + ly * R })
    let alvo: Vetor, mE: Vetor | null, mD: Vetor | null, pitch = 0.4, yaw = 0, alcance = 1.9, k = 300, c = 13
    let frente = 0.15
    if (s.tonto || s.desistiu) {
      // mole, pendurado por uma mão
      alvo = { x: seta.x + 4, y: seta.y + R * 1.6 }
      mE = P('esq', 0, 2); mD = livre(0.9, 1.05 + Math.sin(agora / 160) * 0.06); pitch = -0.2
    } else if (s.luta === 'empurrar') {
      alvo = { x: seta.x + 5, y: seta.y + R * 1.3 + f * 10 }
      mE = P('esq'); mD = P('dir'); pitch = 0.5; yaw = Math.sin(agora / 70) * f * 0.35
    } else if (s.luta === 'sentar') {
      // sentado em cima da seta, quicando para amassá-la
      const pulo = Math.abs(Math.sin(t * 8))
      alvo = { x: seta.x + 7, y: seta.y - R * 0.95 - pulo * R * 0.45 }
      mE = P('base', -3, 0); mD = P('canto', 2, 0); pitch = -0.4; k = 520; c = 26
      if (pulo < 0.1 && agora - s.quicouEm > 180) { s.quicouEm = agora; tranco(-0.28, 90) }
    } else if (s.luta === 'balancar') {
      // pendurado pelas duas mãos, balançando o corpo cada vez mais alto
      const w = t * 4.2, amp = R * 1.5 * Math.min(1, 0.4 + f)
      alvo = { x: seta.x + 4 + Math.sin(w) * amp, y: seta.y + R * 1.45 - Math.abs(Math.sin(w)) * R * 0.35 }
      mE = P('esq'); mD = P('dir'); pitch = 0.45; yaw = Math.cos(w) * 0.3
    } else if (s.luta === 'puxar') {
      // cabo de guerra: as duas mãos no cabo da seta, o corpo puxando para trás
      alvo = { x: seta.x + lado * R * 1.2, y: seta.y + R * 1.95 + f * 14 }
      mE = P('cabo'); mD = P('base'); alcance = 2.8; pitch = 0.25; yaw = -lado * 0.3
    } else if (s.luta === 'morder') {
      // morde a ponta da seta
      alvo = { x: seta.x + 4, y: seta.y + R * 0.98 }
      mE = P('esq', 0, 3); mD = P('dir', 1, 4); pitch = 0.7
      if (agora - s.quicouEm > 900) { s.quicouEm = agora; falar(tx('Nhac!'), 600); tranco(0.2, 90) }
    } else if (s.pega === 'umaMao') {
      // por uma mão, com a outra dando soco no ar
      alvo = { x: seta.x + lado * R * 0.6 + 4, y: seta.y + R * 1.6 }
      const segura = P('ponta', 1, 4), punho = livre(-lado * 1.15, -0.25 + Math.sin(agora / 55) * 0.1)
      if (lado > 0) { mE = segura; mD = punho } else { mE = punho; mD = segura }
      pitch = 0.3; yaw = lado * 0.3
    } else if (s.pega === 'cangote') {
      // pego pelo cangote: a seta na cabeça dele, os braços moles
      alvo = { x: seta.x + 2, y: seta.y + R * 0.9 }
      mE = livre(-0.85, 1.05 + Math.sin(agora / 170) * 0.05); mD = livre(0.85, 1.05 + Math.cos(agora / 170) * 0.05); pitch = -0.15
    } else if (s.pega === 'abracado') {
      // abraçado na seta, de lado, como um coala
      alvo = { x: seta.x - lado * R * 0.85 + 6, y: seta.y + R * 0.6 }
      mE = P('cabo', -1, -2); mD = P('esq', 1, 3); yaw = lado * 0.65; pitch = 0.1; frente = 0.55
    } else if (s.pega === 'bracoEsticado') {
      // segurando a seta com um braço só, esticado como gelatina, o corpo lá embaixo
      alvo = { x: seta.x + 3, y: seta.y + R * 2.7 }
      mE = P('ponta', 1, 5); mD = livre(0.9, 0.85); alcance = 3.4; pitch = 0.5
    } else {
      // pendurado pelas duas mãos
      alvo = { x: seta.x + 5, y: seta.y + R * 1.45 }
      mE = P('esq'); mD = P('dir'); pitch = 0.45; yaw = limite(((seta.x - s.p.x) / R) * 0.35, -0.5, 0.5)
    }
    s.v.x += (k * (alvo.x - s.p.x) - c * s.v.x) * dt
    s.v.y += (k * (alvo.y - s.p.y) - c * s.v.y) * dt
    s.p.x += s.v.x * dt
    s.p.y += s.v.y * dt
    paredes(sx, sy, iw, ih, agora, true)

    // balançar deixa tonto: cada vez que ele troca de lado, um pouco mais
    const sgX = Math.abs(s.v.x) > 260 ? Math.sign(s.v.x) : 0
    const sgY = Math.abs(s.v.y) > 320 ? Math.sign(s.v.y) : 0
    if (s.luta !== 'balancar' && s.luta !== 'sentar') {
      if (sgX && s.sinalX && sgX !== s.sinalX) mudar('tontura', 0.1 + Math.min(0.16, Math.abs(s.v.x) / 7000))
      if (sgY && s.sinalY && sgY !== s.sinalY) mudar('tontura', 0.06)
    }
    if (sgX) s.sinalX = sgX
    if (sgY) s.sinalY = sgY

    // o giro: só o quanto ele saiu de onde fica pendurado (o balanço), com atraso de mola; a luta sacode
    let da = Math.atan2(s.p.x - seta.x, s.p.y - seta.y) - Math.atan2(alvo.x - seta.x, alvo.y - seta.y)
    if (da > Math.PI) da -= Math.PI * 2
    if (da < -Math.PI) da += Math.PI * 2
    mola(s.roll, ((-da * 180) / Math.PI) * 0.85 + Math.sin(agora / 45) * f * 9, 160, 9, dt)
    s.alvoPitch = pitch
    s.alvoYaw = yaw
    s.frente = frente
    s.pose = 'segurado'
    s.maoMundoE = mE
    s.maoMundoD = mD
    s.alcanceSeg = alcance

    if (s.fuga > 0.3 && !jaDeuADica) { jaDeuADica = true; setDica(true); sempre(3200, () => setDica(false)) }
    if (s.fuga >= 1) fugir()

    // a seta (nossa, embaixo das mãos dele) e a argola da força
    if (miraEl.current) miraEl.current.style.transform = `translate3d(${(seta.x - sx).toFixed(1)}px, ${(seta.y - sy).toFixed(1)}px, 0)`
    if (anel.current) {
      anel.current.style.strokeDashoffset = String((1 - s.fuga) * 138)
      anel.current.style.stroke = `hsl(${Math.round(140 - s.fuga * 140)} 85% 55%)`
      anel.current.parentElement!.style.opacity = s.fuga > 0.04 ? '1' : '0'
    }
  }

  /** As bordas da janela (e o teto da página, solto): ele amassa, quica, gira com o atrito e vê estrelas se bater forte. */
  const paredes = (sx: number, sy: number, iw: number, ih: number, agora: number, preso: boolean) => {
    const s = m.current
    const esq = sx + R, dir = sx + iw - R
    const cima = preso ? sy + R : R, baixo = preso ? sy + ih - R : Infinity
    const bate = (lado: 'esq' | 'dir' | 'cima' | 'baixo', impacto: number) => {
      if (impacto > 260) tranco(-Math.min(0.42, impacto / 3200), lado === 'esq' || lado === 'dir' ? 0 : 90)
      if (impacto > 520 && agora - s.bateuEm > 350) batida(impacto)
    }
    if (s.p.x < esq) { s.p.x = esq; bate('esq', -s.v.x); s.roll.v += s.v.y * 0.3; s.v.x = Math.abs(s.v.x) * 0.45 }
    if (s.p.x > dir) { s.p.x = dir; bate('dir', s.v.x); s.roll.v -= s.v.y * 0.3; s.v.x = -Math.abs(s.v.x) * 0.45 }
    if (s.p.y < cima) { s.p.y = cima; bate('cima', -s.v.y); s.roll.v -= s.v.x * 0.3; s.v.y = Math.abs(s.v.y) * 0.4 }
    if (s.p.y > baixo) { s.p.y = baixo; bate('baixo', s.v.y); s.roll.v += s.v.x * 0.3; s.v.y = -Math.abs(s.v.y) * 0.4 }
  }

  /** Bateu com força: "Ai!", estrelas, tontura e galo; três batidas seguidas e ele chora. */
  const batida = (impacto: number) => {
    const s = m.current
    const agora = performance.now()
    s.bateuEm = agora
    mudar('tontura', impacto > 1100 ? 0.45 : 0.25)
    mudar('raiva', 0.12)
    efeito('pow', 500)
    if (!s.tonto) efeito('estrelas', 1600)
    if (impacto > 1000) galo()
    s.batidas = [...s.batidas.filter((t) => agora - t < 15000), agora]
    if (s.batidas.length >= 3) {
      s.batidas = []
      mudar('afeto', -0.1)
      mostrar('chorando', 2600)
      falar(tx('Buááá!'), 1800)
      return
    }
    mostrar('atordoado', 380)
    falar(sorteia([tx('Ai!'), tx('Ui!'), tx('Ai!')]), 900)
  }

  // ---------- solto no ar e no chão ----------
  /** Solto no ar: gravidade, giro com inércia, paredes, a câmera junto, e o chão no fim da página (onde rola). */
  const quadroCaindo = (dt: number, agora: number) => {
    const s = m.current
    const sx = scrollX, sy = scrollY, iw = document.documentElement.clientWidth, ih = innerHeight
    if (!s.noChao) {
      s.v.y = Math.min(QUEDA_MAX, s.v.y + GRAVIDADE * dt)
      s.v.x *= 1 - 0.35 * dt
      s.roll.v *= 1 - 0.5 * dt
    } else {
      // rolando no chão: o atrito freia e o giro acompanha a distância (sem escorregar)
      s.v.x *= 1 - 2.6 * dt
      s.v.y = 0
      s.roll.v = (s.v.x / R) * 57.3
    }
    s.p.x += s.v.x * dt
    s.p.y += s.v.y * dt
    s.roll.x += s.roll.v * dt
    // girar muito deixa tonto: cada volta inteira, um pouco mais
    if (!s.noChao) mudar('tontura', ((Math.abs(s.roll.v) * dt) / 360) * 0.12)
    paredes(sx, sy, iw, ih, agora, false)
    s.alvoPitch = s.noChao ? 0 : -0.25
    s.alvoYaw = 0
    s.pose = s.noChao ? 'nenhum' : s.tonto ? 'mole' : 'abana'
    if (s.p.y >= s.chao) { s.p.y = s.chao; if (!s.noChao) aterrissar(s.v.y) }
    if (s.noChao && Math.abs(s.v.x) < 14) pousou()
    camera(s.p.y, dt, 0.52, 9)
  }

  const aterrissar = (impacto: number) => {
    const s = m.current
    tranco(-Math.min(0.42, impacto / 3000), 90)
    if (impacto > 1100) return esborrachar()
    if (impacto > 280) {
      // quica
      s.v.y = -impacto * 0.38
      s.v.x *= 0.75
      if (impacto > 650) { mostrar('atordoado', 300); falar(tx('Ai!'), 800); mudar('raiva', 0.05) }
      return
    }
    // já perto do chão: rola até parar
    s.noChao = true
    s.v.y = 0
  }

  /** Parou de rolar: fica em pé balançando (joão-bobo) e, se não estiver tonto, vai para casa. */
  const pousou = () => {
    const s = m.current
    s.noChao = false
    s.v = { x: 0, y: 0 }
    s.roll.v = 0
    s.roll.x = ((s.roll.x % 360) + 540) % 360 - 180
    setFase('chao')
    if (!s.tonto) {
      mostrar('irritado', 900)
      falar(tx('Hmpf!'), 1100)
      agendarIrParaCasa(1100)
    }
  }

  /** Se esborrachou no chão: vira panqueca, levanta zonzo, cambaleia, sacode a cabeça, se limpa e vai embora. */
  const esborrachar = () => {
    const s = m.current
    s.v = { x: 0, y: 0 }
    s.roll = nova()
    s.noChao = false
    setFase('chao')
    s.sente.tontura = Math.max(s.sente.tontura, 0.85)
    s.tonto = true
    s.travaRecup = performance.now() + 1700
    mudar('raiva', 0.25)
    mostrar('atordoado', 1300)
    efeito('poeira', 900)
    efeito('estrelas')
    galo()
    setAnima('esborracha')
    falar(tx('Ai!'), 900)
    depois(1150, () => setAnima('levanta'))
    depois(1600, () => setAnima(''))
    // a recuperação (zonzo, sacode a cabeça) vem do envelhecer; depois dela ele se limpa e vai para casa
  }

  const quadroChao = (dt: number) => {
    const s = m.current
    s.alvoYaw = 0
    s.alvoPitch = 0
    camera(s.p.y, dt, 0.62)
  }

  const agendarIrParaCasa = (ms: number) => {
    const s = m.current
    if (s.irAgendado) return
    s.irAgendado = true
    depois(ms, () => { m.current.irAgendado = false; irParaCasa() })
  }

  /**
   * De volta para cima, de um dos cinco jeitos (em rodízio): escalando (anda de perfil e escala de costas), pela arma de
   * portal, de helicóptero, de balão ou de foguete.
   */
  const irParaCasa = () => {
    const s = m.current
    if (s.fase !== 'chao' || s.tonto) return
    s.fase2 = 0
    if (s.sente.cansaco > 0.5) falar(tx('Ufa... ufa...'), 1400)
    const jeito = proximaSubida()
    setJeitos((j) => ({ ...j, subida: jeito }))
    if (jeito === 'escalada') {
      s.alvoX = centroDeCasa().x
      setFase(Math.abs(s.alvoX - s.p.x) > 24 ? 'andando' : 'escalando')
      return
    }
    // o lado com mais espaço (para o portal no chão)
    const dir = innerWidth / 2 - (s.p.x - scrollX) >= 0 ? 1 : -1
    s.sub = { jeito, t: 0, etapa: 0, dir, a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, de: { x: 0, y: 0 }, heli: { x: 0, y: 0 }, corda: 0, bal: 0, chama: 0, cara: 'feliz', marca: 0 }
    s.v = { x: 0, y: 0 }
    setFase('subindo')
  }

  const quadroAndando = (dt: number) => {
    const s = m.current
    const dx = s.alvoX - s.p.x, dir = Math.sign(dx) || 1
    const passo = dir * Math.min(Math.abs(dx), 300 * (1 - s.sente.cansaco * 0.4) * dt)
    s.p.x += passo
    s.fase2 += dt * 11
    const pulo = Math.abs(Math.sin(s.fase2))
    s.p.y = s.chao - pulo * R * 0.45
    // de perfil, virado para onde vai
    s.alvoYaw = dir * 1.15
    s.alvoPitch = 0
    mola(s.roll, dir * 6 + Math.sin(s.fase2 * 2) * 3, 200, 14, dt)
    s.pose = 'anda'
    camera(s.p.y, dt, 0.62)
    if (Math.abs(dx) < 2) { s.p.y = s.chao; s.fase2 = 0; setFase('escalando') }
  }

  const quadroEscalando = (dt: number) => {
    const s = m.current
    const alvo = centroDeCasa()
    const falta = s.p.y - alvo.y
    // cansado, sobe mais devagar
    const vel = Math.max(600, falta / 3.2) * (1 - s.sente.cansaco * 0.45)
    s.fase2 += dt * 12 * (1 - s.sente.cansaco * 0.3)
    // sobe aos puxões: rápido quando a mão puxa, devagar quando troca de mão
    const puxao = 0.45 + 0.55 * Math.abs(Math.sin(s.fase2))
    s.p.y -= Math.min(falta, vel * puxao * dt)
    s.p.x += (alvo.x - s.p.x) * Math.min(1, dt * 4)
    // de costas para quem vê, agarrado na página
    s.alvoYaw = (Math.sign(s.yaw.x) || 1) * Math.PI
    s.alvoPitch = 0
    mola(s.roll, Math.sin(s.fase2) * 9, 200, 14, dt)
    s.pose = 'escala'
    mudar('cansaco', dt * 0.05)
    camera(s.p.y, dt, 0.45, 8)
    // o último pulinho para dentro do lugar (virando de frente no ar)
    if (falta < R * 1.6) voarPara(alvo, 'escalou', 0.5, -R * 2)
  }

  /** Voa até casa numa curva (fugindo bravo, ou voltando aliviado / depois de escalar). */
  const voarPara = (alvo: Vetor, chegada: Chegada, dur?: number, altura?: number, atraso = 0) => {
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
      // o tranco de ter se soltado: voa um pouco para trás, girando, antes de virar para casa
      v.atraso -= dt
      s.v.x *= 1 - 5 * dt
      s.v.y *= 1 - 5 * dt
      s.p.x += s.v.x * dt
      s.p.y += s.v.y * dt
      s.roll.x += 900 * dt
      if (v.atraso <= 0) { v.de = { ...s.p }; v.ctrl = { x: v.ctrl.x, y: Math.min(v.ctrl.y, s.p.y - 80) }; s.roll.x = ((s.roll.x % 360) + 540) % 360 - 180 }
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
    mola(s.roll, limite(s.v.x * 0.02, -20, 20), 150, 14, dt)
    s.alvoYaw = v.chegada === 'bravo' ? limite(s.v.x / 1200, -0.7, 0.7) : 0
    s.alvoPitch = 0
    s.pose = v.chegada === 'bravo' ? 'voa' : 'voaFeliz'
    camera(s.p.y, dt, 0.4, 10)
    if (v.t >= 1) chegar(v.chegada)
  }

  // ---------- os outros jeitos de subir ----------
  const quadroSubindo = (dt: number, agora: number) => {
    const s = m.current, u = s.sub
    if (!u) return
    u.t += dt
    const casa = centroDeCasa()
    s.alvoPitch = 0
    if (u.jeito === 'portal') subirDePortal(dt, u, casa)
    else if (u.jeito === 'helicoptero') subirDeHelicoptero(dt, u, casa)
    else if (u.jeito === 'balao') subirDeBalao(dt, u, casa, agora)
    else subirDeFoguete(dt, u, casa, agora)
  }
  const suave = (x: number) => { const k = limite(x, 0, 1); return 1 - (1 - k) * (1 - k) }

  /** Arma de portal: atira no chão, pula no portal azul e cai do portal laranja em cima de casa (a câmera vai junto, de uma vez). */
  const subirDePortal = (dt: number, u: Subindo, casa: Vetor) => {
    const s = m.current
    if (u.etapa === 0) {
      u.etapa = 1
      poeAderecos('arma', true)
      u.cara = 'piscadela'
      // o portal no chão, um pouco à frente dele (acima da borda de baixo, para aparecer)
      u.a = { x: s.p.x + u.dir * R * 2.6, y: s.chao + R * 0.6 }
      s.pose = 'arma'
      corpoSolto.current.raiz?.style.setProperty('--dir', String(u.dir))
    }
    if (u.etapa <= 2) { s.alvoYaw = u.dir * 0.7; camera(s.p.y, dt, 0.62) }
    if (u.etapa === 1 && u.t > 0.55) {
      u.etapa = 2
      u.de = { x: s.p.x + u.dir * R * 1.4, y: s.p.y }
      falar(tx('Pew!'), 700)
      tranco(0.15, 0)
      poeMundo('tiro', true)
      poeMundo('portalA', true)
    }
    if (u.etapa === 2) {
      const k = limite((u.t - 0.55) / 0.25, 0, 1)
      poe('tiro', u.de.x + (u.a.x - u.de.x) * k, u.de.y + (u.a.y - u.de.y) * k)
      poe('portalA', u.a.x, u.a.y, suave((u.t - 0.8) / 0.3))
      if (u.t > 0.8) poeMundo('tiro', false)
      if (u.t > 1.15) { u.etapa = 3; poeAderecos('arma', false); u.de = { ...s.p }; s.pose = 'voaFeliz'; falar(tx('Até já!'), 900) }
    }
    if (u.etapa === 3) {
      // um pulinho para dentro do portal, encolhendo
      const k = limite((u.t - 1.15) / 0.5, 0, 1)
      s.p = { x: u.de.x + (u.a.x - u.de.x) * k, y: u.de.y + (u.a.y - R * 0.2 - u.de.y) * k - Math.sin(k * Math.PI) * R * 1.6 }
      s.escala = 1 - k * 0.92
      s.alvoYaw = 0
      poe('portalA', u.a.x, u.a.y, 1)
      if (k >= 1) {
        u.etapa = 4
        u.marca = u.t
        s.escala = 0
        u.b = { x: casa.x, y: casa.y - R * 2.6 }
        // a câmera vai lá para cima de uma vez
        window.scrollTo({ top: Math.max(0, casa.y - innerHeight * 0.38), behavior: 'instant' })
        poeMundo('portalB', true)
        s.p = { ...u.b }
        s.v = { x: 0, y: 0 }
      }
    }
    if (u.etapa >= 4) poe('portalA', u.a.x, u.a.y, 1 - suave((u.t - u.marca) / 0.3))
    if (u.etapa === 4) {
      poe('portalB', u.b.x, u.b.y, suave((u.t - u.marca) / 0.3))
      s.p = { ...u.b }
      if (u.t - u.marca > 0.32) { u.etapa = 5; s.escala = 0.3; poeMundo('portalA', false) }
    }
    if (u.etapa === 5) {
      // cai do portal laranja direto no lugar dele
      poe('portalB', u.b.x, u.b.y, 1)
      s.escala = Math.min(1, s.escala + dt * 5)
      s.v.y += GRAVIDADE * 0.8 * dt
      s.p.y += s.v.y * dt
      s.p.x += (casa.x - s.p.x) * Math.min(1, dt * 8)
      if (s.p.y >= casa.y) { s.p = { ...casa }; s.escala = 1; despedir('portalB', 400); chegar('portal') }
    }
  }

  /** Helicóptero: chama um táxi, o helicóptero desce a corda, ele agarra e é levado até em cima (a câmera acompanha). */
  const subirDeHelicoptero = (dt: number, u: Subindo, casa: Vetor) => {
    const s = m.current
    const ponta = () => ({ x: u.heli.x, y: u.heli.y + u.corda })
    if (u.etapa === 0) {
      u.etapa = 1
      u.heli = { x: s.p.x + R * 0.4, y: scrollY - 90 }
      poeMundo('heli', true)
      falar(tx('Táxi!'), 1000)
      u.cara = 'oi'
      s.pose = 'aceno'
    }
    if (u.etapa === 1) {
      camera(s.p.y, dt, 0.62)
      if (u.t > 0.6) u.etapa = 2
    }
    if (u.etapa === 2) {
      // desce até em cima dele e solta a corda
      const hx = s.p.x + R * 0.2, hy = s.p.y - R * 3.4
      u.heli.x += (hx - u.heli.x) * Math.min(1, dt * 3)
      u.heli.y += (hy - u.heli.y) * Math.min(1, dt * 3)
      u.corda = Math.min(R * 2.1, u.corda + dt * R * 3)
      s.alvoPitch = 0.4
      camera(s.p.y, dt, 0.62)
      if (Math.abs(hy - u.heli.y) < 8 && u.corda >= R * 2.1) { u.etapa = 3; u.marca = u.t; s.pose = 'corda'; u.cara = 'feliz' }
    }
    if (u.etapa === 3) {
      s.alvoPitch = 0.4
      camera(s.p.y, dt, 0.62)
      if (u.t - u.marca > 0.35) u.etapa = 4
    }
    if (u.etapa === 4 || u.etapa === 5) {
      // sobe pendurado na corda (balançando), até em cima de casa
      const hx = casa.x + R * 0.2, hy = casa.y - R * 3.4
      const dx = hx - u.heli.x, dy = hy - u.heli.y, dist = Math.hypot(dx, dy) || 1
      const vel = Math.min(dist / dt, limite(dist / 2.2, 700, 1700))
      u.heli.x += (dx / dist) * vel * dt
      u.heli.y += (dy / dist) * vel * dt
      if (u.etapa === 5) u.corda = Math.min((casa.y - u.heli.y) - R * 1.1, u.corda + dt * R * 2.2)
      const pt = ponta()
      const alvo = { x: pt.x, y: pt.y + R * 1.15 }
      s.v.x += (120 * (alvo.x - s.p.x) - 8 * s.v.x) * dt
      s.v.y += (220 * (alvo.y - s.p.y) - 18 * s.v.y) * dt
      s.p.x += s.v.x * dt
      s.p.y += s.v.y * dt
      mola(s.roll, limite(-s.v.x * 0.03, -25, 25), 120, 10, dt)
      // ele mais embaixo na tela, para o helicóptero caber em cima
      camera(s.p.y, dt, 0.72, 10)
      if (u.etapa === 4 && dist < 6) u.etapa = 5
      if (u.etapa === 5 && Math.hypot(s.p.x - casa.x, s.p.y - casa.y) < 8) {
        s.p = { ...casa }
        despedir('heli', 1300)
        chegar('heli')
        return
      }
    }
    poe('heli', u.heli.x, u.heli.y)
    const corda = mundoEl.current?.querySelector<HTMLElement>('[data-k="corda"]')
    if (corda) corda.style.height = `${u.corda.toFixed(1)}px`
  }

  /** Balão: enche o balão em três sopros, flutua até em cima de casa e o balão estoura. */
  const subirDeBalao = (dt: number, u: Subindo, casa: Vetor, agora: number) => {
    const s = m.current
    if (u.etapa === 0) {
      u.etapa = 1
      poeAderecos('balao', true)
      s.pose = 'balao'
      u.cara = 'esforco'
      falar(tx('Fuuu!'), 1200)
    }
    if (u.etapa === 1) {
      // três sopros
      const sopro = u.t / 0.45, n = Math.floor(sopro)
      if (n > u.marca && n < 3) { u.marca = n; tranco(0.12, 90) }
      u.bal = Math.min(1, (Math.min(n, 3) + suave(sopro - n)) / 3)
      camera(s.p.y, dt, 0.62)
      if (u.t > 1.4) { u.etapa = 2; u.bal = 1; u.cara = 'feliz'; s.v = { x: 0, y: 0 } }
    }
    if (u.etapa === 2) {
      // sobe flutuando (mais rápido quando a página é comprida)
      s.v.y = Math.max(-Math.max(850, (s.p.y - casa.y) / 3.5), s.v.y - dt * 900)
      s.p.y += s.v.y * dt
      s.p.x += (casa.x - s.p.x) * Math.min(1, dt * 1.2) + Math.sin(agora / 420) * 0.6
      mola(s.roll, Math.sin(agora / 500) * 8, 80, 8, dt)
      camera(s.p.y, dt, 0.5, 8)
      if (s.p.y <= casa.y - R * 1.3) {
        // pop!
        u.etapa = 3
        poeAderecos('balao', false)
        efeito('pow', 500)
        falar(tx('Pop!'), 800)
        u.cara = 'surpreso'
        s.pose = 'abana'
        s.v = { x: 0, y: 0 }
      }
    }
    if (u.etapa === 3) {
      s.v.y += GRAVIDADE * dt
      s.p.y += s.v.y * dt
      s.p.x += (casa.x - s.p.x) * Math.min(1, dt * 8)
      if (s.p.y >= casa.y) { s.p = { ...casa }; chegar('balao'); return }
    }
    corpoSolto.current.raiz?.style.setProperty('--bal', u.bal.toFixed(3))
  }

  /** Foguete: contagem regressiva, decola com fogo (a câmera sobe junto), o motor apaga em cima e ele cai em casa. */
  const subirDeFoguete = (dt: number, u: Subindo, casa: Vetor, agora: number) => {
    const s = m.current
    const conta = [tx('3...'), tx('2...'), tx('1...')]
    if (u.etapa === 0) {
      u.etapa = 1
      poeAderecos('foguete', true)
      s.pose = 'foguete'
      u.cara = 'piscadela'
      falar(conta[0], 450)
      tranco(0.1, 90)
    }
    if (u.etapa >= 1 && u.etapa <= 3) {
      u.chama = 0.25 + Math.sin(agora / 30) * 0.05
      camera(s.p.y, dt, 0.62)
      if (u.etapa < 3 && u.t > 0.45 * u.etapa) { falar(conta[u.etapa], 450); u.etapa++; tranco(0.1, 90) }
      if (u.etapa === 3 && u.t > 1.35) { u.etapa = 4; falar(tx('Decolar!'), 900); u.cara = 'cocegas'; efeito('poeira', 800); tranco(-0.3, 90) }
    }
    if (u.etapa === 4) {
      s.v.y = Math.max(-2600, s.v.y - 3400 * dt)
      s.p.y += s.v.y * dt
      s.p.x += (casa.x - s.p.x) * Math.min(1, dt * 2.5)
      u.chama = 1 + Math.sin(agora / 25) * 0.15
      mola(s.roll, Math.sin(agora / 60) * 4, 200, 14, dt)
      camera(s.p.y, dt, 0.6, 12)
      if (s.p.y < casa.y - R * 1.8) { u.etapa = 5; u.chama = 0; s.v.y = Math.max(s.v.y, -500); falar(tx('Opa...'), 900); u.cara = 'assustado' }
    }
    if (u.etapa === 5) {
      s.v.y += GRAVIDADE * dt
      s.p.y += s.v.y * dt
      if (s.p.y < R * 0.6) { s.p.y = R * 0.6; s.v.y = Math.max(0, s.v.y) }
      s.p.x += (casa.x - s.p.x) * Math.min(1, dt * 8)
      if (s.v.y > 0 && s.p.y >= casa.y) { s.p = { ...casa }; poeAderecos('foguete', false); chegar('foguete'); return }
    }
    corpoSolto.current.raiz?.style.setProperty('--chama', u.chama.toFixed(3))
  }

  // ---------- os braços ----------
  /** Onde as mãos querem estar (perto do corpo, em px, sem o giro do corpo), conforme o que ele está fazendo. */
  const maos = (agora: number) => {
    const s = m.current, r = raio()
    if (s.fase === 'casa' && agora > s.poseAte) s.pose = 'nenhum'
    const local = (mundo: Vetor, centro: Vetor) => gira({ x: mundo.x - centro.x, y: mundo.y - centro.y }, -s.roll.x)
    const ate = (p: Vetor, max: number) => { const L = Math.hypot(p.x, p.y); return L > max ? { x: (p.x / L) * max, y: (p.y / L) * max } : p }
    let e: Vetor | null = null, d: Vetor | null = null
    s.frente = 0.15
    switch (s.pose) {
      case 'aceno': d = { x: r * 1.25, y: -r * 1.0 + Math.sin(agora / 70) * r * 0.22 }; break
      case 'cruzados': e = { x: r * 0.4, y: r * 0.62 }; d = { x: -r * 0.38, y: r * 0.5 }; s.frente = 0.6; break
      case 'agarra': return // quadroPuxando já pôs as mãos
      case 'empurra': {
        const seta = local({ x: s.ponteiro.x + scrollX + s.empurrao.x, y: s.ponteiro.y + scrollY + s.empurrao.y }, s.p)
        e = { x: seta.x - r * 0.32, y: seta.y + r * 0.3 }; d = { x: seta.x + r * 0.55, y: seta.y + r * 0.42 }; break
      }
      case 'mole': e = { x: -r * 0.85, y: r * 1.05 + Math.sin(agora / 160) * 4 }; d = { x: r * 0.85, y: r * 1.05 + Math.cos(agora / 160) * 4 }; break
      case 'abana': { const w = agora / 55; e = { x: -r * 1.15, y: -r * (0.9 + Math.sin(w) * 0.45) }; d = { x: r * 1.15, y: -r * (0.9 + Math.sin(w + 2) * 0.45) }; break }
      case 'anda': { const sw = Math.sin(s.fase2) * r * 0.5; e = { x: sw, y: r * 0.95 }; d = { x: -sw, y: r * 0.95 }; break }
      case 'escala': { const a = Math.sin(s.fase2); e = { x: -r * 0.72, y: -r * (1.15 + a * 0.35) }; d = { x: r * 0.72, y: -r * (1.15 - a * 0.35) }; break }
      case 'voa': { const dir = Math.sign(s.v.x) || 1; e = { x: -dir * r * 1.25, y: r * 0.2 }; d = { x: -dir * r * 1.1, y: -r * 0.3 }; break }
      case 'voaFeliz': e = { x: -r * 0.8, y: -r * 1.15 }; d = { x: r * 0.8, y: -r * 1.15 }; break
      case 'segura': e = { x: -r * 1.3, y: r * 0.35 }; d = { x: r * 1.3, y: r * 0.35 }; break
      case 'espreguica': e = { x: -r * 0.45, y: -r * 1.65 }; d = { x: r * 0.45, y: -r * 1.65 }; break
      case 'coca': d = { x: r * 0.15 + Math.sin(agora / 50) * r * 0.08, y: -r * 1.02 }; s.frente = 0.3; break
      case 'limpa': d = { x: r * 0.15 + Math.sin(agora / 60) * r * 0.35, y: r * 0.35 }; s.frente = 0.6; break
      case 'segurado':
        // as mãos exatamente nos pontos da seta (ou soltas, perto do corpo)
        e = s.maoMundoE ? local(s.maoMundoE, s.p) : null
        d = s.maoMundoD ? local(s.maoMundoD, s.p) : null
        break
      case 'arma': d = { x: (s.sub?.dir ?? 1) * r * 1.3, y: -r * 0.05 }; s.frente = 0.5; break
      case 'corda': {
        const u = s.sub
        if (u) { const l = local({ x: u.heli.x, y: u.heli.y + u.corda }, s.p); e = { x: l.x - 3, y: l.y }; d = { x: l.x + 3, y: l.y + 7 } }
        break
      }
      case 'balao': d = { x: r * 0.3, y: -r * 1.3 }; break
      case 'foguete': e = { x: -r * 0.95, y: r * 0.8 }; d = { x: r * 0.95, y: r * 0.8 }; break
      case 'apito': d = { x: r * 0.14, y: r * 0.34 }; s.frente = 0.75; break // o apito na boca
      case 'tapa': case 'carinho': {
        const o = s.fase === 'casa' ? centroNaTela() : { x: s.p.x - scrollX, y: s.p.y - scrollY }
        const alvo = ate(local({ x: s.ponteiro.x, y: s.ponteiro.y }, o), r * 1.6)
        if (alvo.x < 0) e = alvo; else d = alvo
        s.frente = 0.45
        break
      }
      default: break
    }
    s.maoE = e
    s.maoD = d
    s.alcance = s.pose === 'segurado' ? s.alcanceSeg : 1.8
  }

  /** Desenha os dois braços: ombro na esfera girada em 3D, na frente ou atrás do corpo, a mão onde ele quer. */
  const desenharBracos = (c: CorpoRefs, r: number) => {
    const s = m.current
    const ombros = [ombro3D(-1, s.yaw.x, s.pitch.x, s.frente), ombro3D(1, s.yaw.x, s.pitch.x, s.frente)]
    // cada mão vai para o ombro do mesmo lado da tela (de costas, os lados trocam e os braços não se cruzam)
    const alvos = [s.maoE, s.maoD]
    const ordem = ombros[0].x <= ombros[1].x ? [0, 1] : [1, 0]
    const exts = [s.extE.x, s.extD.x]
    ;[c.esq, c.dir].forEach((b, i) => {
      if (!b.svg) return
      const o = ombros[ordem[i]]
      const alvo = alvos[i] ?? alvos[i === 0 ? 1 : 0] ?? null
      const ext = exts[i]
      if (ext < 0.02 || !alvo) { b.svg.style.opacity = '0'; return }
      const S = { x: o.x * r * 0.86, y: o.y * r * 0.86 }
      let H = { x: S.x + (alvo.x - S.x) * ext, y: S.y + (alvo.y - S.y) * ext }
      const dx = H.x - S.x, dy = H.y - S.y, L = Math.hypot(dx, dy) || 1, max = r * s.alcance
      if (L > max) H = { x: S.x + (dx / L) * max, y: S.y + (dy / L) * max }
      // o cotovelo puxa para fora do corpo
      const n = { x: -dy / L, y: dx / L }, meio = { x: (S.x + H.x) / 2, y: (S.y + H.y) / 2 }
      const curva = (n.x * meio.x + n.y * meio.y >= 0 ? 1 : -1) * r * 0.2
      const f = formaDoBraco(S, H, curva, r, (S.x < 0 ? -1 : 1) * (o.z >= 0 ? 1 : -1))
      b.forma?.setAttribute('d', f.d)
      b.brilho?.setAttribute('d', f.brilho)
      // a base nasce do corpo: some no ombro e aparece ao longo do braço
      if (b.grad) {
        const Lf = Math.min(L, r * 0.5)
        b.grad.setAttribute('x1', S.x.toFixed(1)); b.grad.setAttribute('y1', S.y.toFixed(1))
        b.grad.setAttribute('x2', (S.x + (dx / L) * Lf).toFixed(1)); b.grad.setAttribute('y2', (S.y + (dy / L) * Lf).toFixed(1))
      }
      b.svg.style.zIndex = o.z >= -0.05 ? '2' : '0'
      // a mão direita segura os adereços (arma de portal, balão)
      if (i === 1 && c.raiz) { c.raiz.style.setProperty('--hx', `${H.x.toFixed(1)}px`); c.raiz.style.setProperty('--hy', `${H.y.toFixed(1)}px`) }
      b.svg.style.opacity = String(Math.min(1, ext * 3))
    })
  }

  /** Um quadro desenhado: corpo (posição, giro, gelatina), rosto em 3D, olhos e braços. */
  const desenhar = () => {
    const s = m.current
    const fora = solto()
    const c = fora ? corpoSolto.current : corpoCasa.current
    const r = fora ? R : R0
    if (!c.giro) return
    const g = s.gel.x
    const gelT = `rotate(${s.gelAng}deg) scale(${(1 + g).toFixed(3)}, ${(1 - g * 0.85).toFixed(3)}) rotate(${-s.gelAng}deg)`
    if (fora) {
      const ator = c.raiz?.parentElement
      if (ator) ator.style.transform = `translate3d(${(s.p.x - scrollX - R).toFixed(1)}px, ${(s.p.y - scrollY - R).toFixed(1)}px, 0) scale(${s.escala.toFixed(3)})`
      const vel = Math.hypot(s.v.x, s.v.y)
      const estica = s.fase === 'chao' || s.noChao ? 0 : Math.min(0.22, vel / 5000)
      const ang = (Math.atan2(s.v.y, s.v.x) * 180) / Math.PI
      c.giro.style.transform = `rotate(${s.roll.x.toFixed(1)}deg) rotate(${(ang - s.roll.x).toFixed(1)}deg) scale(${1 + estica}, ${1 - estica * 0.7}) rotate(${(s.roll.x - ang).toFixed(1)}deg) ${gelT}`
    } else if (s.fase === 'casa') {
      c.giro.style.transform = `translate(${s.offX.x.toFixed(1)}px, ${s.offY.x.toFixed(1)}px) rotate(${s.roll.x.toFixed(1)}deg) ${gelT}`
    }
    // o rosto anda pela esfera girada
    if (c.raiz) {
      const f = rosto3D(s.yaw.x, s.pitch.x)
      c.raiz.style.setProperty('--yx', f.x.toFixed(2))
      c.raiz.style.setProperty('--yy', f.y.toFixed(2))
      c.raiz.style.setProperty('--ys', f.sx.toFixed(3))
      c.raiz.style.setProperty('--ps', f.sy.toFixed(3))
      c.raiz.style.setProperty('--ro', f.opacidade.toFixed(2))
    }
    // os olhos (solto): para o ponteiro quando preso; para onde vai quando voa
    if (fora && c.kairo) {
      let ox = 0, oy = 0
      const vel = Math.hypot(s.v.x, s.v.y)
      if (s.fase === 'preso') { const dx = s.ponteiro.x + scrollX - s.p.x, dy = s.ponteiro.y + scrollY - s.p.y, L = Math.hypot(dx, dy) || 1; ox = (dx / L) * 6; oy = (dy / L) * 5 }
      else if (vel > 200) { ox = (s.v.x / vel) * 6; oy = (s.v.y / vel) * 5 }
      c.kairo.style.setProperty('--px', `${ox.toFixed(1)}px`)
      c.kairo.style.setProperty('--py', `${oy.toFixed(1)}px`)
    }
    desenharBracos(c, r)
  }

  // ---------- as transições ----------
  /** Saiu do lugar com um "plop": agora ele é um Kairo solto, preso no ponteiro. */
  const arrancar = () => {
    const s = m.current
    const o = centroNaTela()
    const dx = s.ponteiro.x - o.x, dy = s.ponteiro.y - o.y, L = Math.hypot(dx, dy) || 1
    s.p = { x: o.x + (dx / L) * R0 * 1.1 + scrollX, y: o.y + (dy / L) * R0 * 1.1 + scrollY }
    s.v = { x: (dx / L) * 900, y: (dy / L) * 900 }
    if (corpoCasa.current.giro) corpoCasa.current.giro.style.transform = ''
    mudar('raiva', 0.3)
    const [pega, lado] = pegaPorLugar(s.pegouLocal.x, s.pegouLocal.y)
    pegar(pega, lado)
    efeito('plop', 700)
    falar(tx('Ei!'), 900)
    tranco(0.35, (Math.atan2(dy, dx) * 180) / Math.PI)
  }

  /** Começa a segurar (vindo de casa ou pegando ele de novo no ar, no chão, andando ou escalando). */
  const pegar = (pega: Pega = 'duasMaos', lado = 1) => {
    const s = m.current
    limpar()
    s.pega = pega
    s.pegaLado = lado
    s.luta = null
    s.agradecido = false
    s.escala = 1
    // o que estava acontecendo para: adereços somem, portais fecham, o helicóptero vai embora
    if (s.sub) { s.sub = null; setAderecos([]); for (const k of ['portalA', 'portalB', 'tiro', 'heli']) despedir(k, 500) }
    setJeitos((j) => ({ ...j, pega, luta: null }))
    s.irAgendado = false
    s.pegouEm = performance.now()
    s.fuga = 0
    s.falouSolta = false
    s.desistiu = false
    s.noChao = false
    s.voo = null
    s.roll.x = ((s.roll.x % 360) + 540) % 360 - 180
    // a recuperação para no meio (continua tonto), e volta quando ele se acalmar
    if (s.recuperando) { s.recuperando = false; s.sacudeAte = 0 }
    s.dormindo = false
    setAnima('')
    setFase('preso')
    mostrar('assustado', 220)
    tirar('zzz')
    setMira(s.tipo === 'mouse' ? 'seta' : 'dedo')
    document.documentElement.classList.add('ka-segurando')
    acordarMotor()
  }

  /** Soltou o ponteiro: perto de casa ele volta (aliviado, mas do jeito que estava); longe, cai. */
  const soltar = () => {
    const s = m.current
    soltarMira(false)
    s.luta = null
    setJeitos((j) => ({ ...j, luta: null }))
    const h = centroDeCasa()
    // levou ele (ou a seta) até o lugar dele: volta para casa
    const seta = { x: s.ponteiro.x + scrollX, y: s.ponteiro.y + scrollY }
    if (Math.min(Math.hypot(s.p.x - h.x, s.p.y - h.y), Math.hypot(seta.x - h.x, seta.y - h.y)) < R * 1.6) {
      voarPara(h, 'aliviado', 0.35, -20)
      return
    }
    s.v = { x: limite(s.v.x, -2600, 2600), y: limite(s.v.y, -2600, 2600) }
    // arremessado de lado, sai girando
    s.roll.v = limite(s.roll.v + s.v.x * 0.35, -1100, 1100)
    s.chao = piso()
    s.noChao = false
    setFase('caindo')
    if (s.chao - s.p.y > innerHeight * 0.5 && !s.tonto) falar(tx('Socorrooo!'), 1600)
  }

  /** Conseguiu se soltar: empurra a seta com raiva e volta voando para casa. */
  const fugir = () => {
    const s = m.current
    const dx = s.ponteiro.x + scrollX - s.p.x, dy = s.ponteiro.y + scrollY - s.p.y, L = Math.hypot(dx, dy) || 1
    const lado = s.pegaLado
    switch (s.luta) {
      case 'sentar': soltarMira(true, { x: 0, y: 90 }); s.v = { x: 0, y: -1000 }; break // amassou a seta e pulou
      case 'balancar': soltarMira(true, { x: -Math.sign(s.v.x || 1) * 50, y: -30 }); s.v = { x: s.v.x * 1.6, y: Math.min(s.v.y, 0) - 500 }; break // soltou no alto do balanço
      case 'puxar': soltarMira(true, { x: -lado * 60, y: -60 }); s.v = { x: lado * 500, y: 700 }; s.roll.v = lado * 700; break // a seta escapou da mão dele
      case 'morder': soltarMira(true, { x: (dx / L) * 90, y: (dy / L) * 90 }); s.v = { x: lado * 350, y: -550 }; break // a seta largou de dor
      default: soltarMira(true, { x: (dx / L) * 70, y: (dy / L) * 70 }); s.v = { x: (-dx / L) * 650, y: (-dy / L) * 650 }
    }
    s.luta = null
    setJeitos((j) => ({ ...j, luta: null }))
    mudar('cansaco', 0.15)
    mudar('raiva', 0.15)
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
      sempre(420, () => { setMira(''); document.documentElement.classList.remove('ka-segurando') })
    } else {
      setMira('')
      document.documentElement.classList.remove('ka-segurando')
    }
  }

  /** Chegou em casa: do jeito que estava (tonto continua tonto), com a cara de como chegou. */
  const chegar = (como: Chegada) => {
    const s = m.current
    s.voo = null
    s.v = { x: 0, y: 0 }
    s.fuga = 0
    s.offX = nova(); s.offY = nova(); s.offAlvo = { x: 0, y: 0 }; s.rollAlvo = 0
    s.roll.x = ((s.roll.x % 360) + 540) % 360 - 180
    setFase('casa')
    tirar('pow')
    tranco(-0.3, 90)
    const subiu = como !== 'bravo' && como !== 'aliviado'
    s.escala = 1
    s.sub = null
    setAderecos([])
    if (subiu && s.galos > 0) {
      // o galo vira curativo
      s.curativos = Math.min(3, s.curativos + s.galos)
      s.galos = 0
      setMarcas({ galos: 0, curativos: s.curativos })
      sempre(40000, () => { const t = m.current; t.curativos = 0; setMarcas({ galos: t.galos, curativos: 0 }) })
    }
    if (s.tonto) { acordarMotor(); return } // tonto, continua tonto em casa até passar
    if (como === 'aliviado') {
      mostrar(s.sente.raiva > 0.5 ? 'emburrado' : 'aliviado', 1300)
      falar(tx('Ufa!'), 1300)
      return
    }
    if (como === 'portal') { mostrar('piscadela', 1200); falar(tx('Prontinho!'), 1300); return }
    if (como === 'heli') { mostrar('feliz', 1200); falar(tx('Valeu!'), 1300); return }
    if (como === 'balao') { mostrar('surpreso', 500); falar(tx('Ops!'), 1000); depois(500, () => mostrar('aliviado', 900)); return }
    if (como === 'foguete') { tranco(-0.42, 90); efeito('poeira', 800); mostrar('atordoado', 700); falar(tx('Pouso perfeito!'), 1400); return }
    // emburrado, de braços cruzados, virado para o outro lado (o do ponteiro, não)
    const o = centroNaTela()
    s.alvoYaw = (s.ponteiro.x > o.x ? -1 : 1) * 0.65
    s.giroAte = performance.now() + 3800
    setPose('cruzados', 4000)
    mostrar('emburrado', 3800)
    if (como === 'bravo') efeito('vapor', 2600)
    falar(como === 'escalou' && s.sente.cansaco > 0.5 ? tx('Ufa... ufa...') : tx('Hmpf!'), 1500)
    depois(700, () => setAnima('bufa'))
    depois(2300, () => setAnima(''))
  }

  /** Volta para casa na hora, sem cena (a obra começou, Esc...). O que ele sente continua. */
  const paraCasaJa = () => {
    const s = m.current
    if (s.pato) { s.pato = null; s.cena = false; setBloqueio(false); poeMundo('pato', false); document.documentElement.classList.remove('ka-sem-ponteiro') }
    limpar()
    cancelAnimationFrame(s.raf)
    s.raf = 0
    s.voo = null
    s.fuga = 0
    s.noChao = false
    s.irAgendado = false
    s.pose = 'nenhum'
    s.sub = null
    s.escala = 1
    setAderecos([])
    setMundo([])
    if (corpoCasa.current.giro) corpoCasa.current.giro.style.transform = ''
    setMira('')
    setDica(false)
    document.documentElement.classList.remove('ka-segurando', 'ka-arrastando')
    setFase('casa')
    setAnima('')
    s.caraAte = 0
    repousar()
  }

  // ---------- reações em casa ----------
  type Passo = { em: number; cara?: Careta | null; caraMs?: number; pose?: Pose; poseMs?: number; anima?: string; fala?: string; efeito?: Efeito; tira?: Efeito; yaw?: number; pitch?: number; giroMs?: number }
  /** Uma cena curta em casa: cara, braços, giro 3D, animação do corpo e o que ele diz. Termina sozinha. */
  const cena = (passos: Passo[], fim: number) => {
    const s = m.current
    if (s.fase !== 'casa') return
    limpar()
    s.cena = true
    s.cenaAte = performance.now() + fim
    for (const p of passos) depois(p.em, () => {
      const t = m.current
      if (t.fase !== 'casa') return
      if (p.cara !== undefined) mostrar(p.cara, p.caraMs ?? fim - p.em)
      if (p.pose) setPose(p.pose, p.poseMs ?? fim - p.em)
      if (p.anima !== undefined) setAnima(p.anima)
      if (p.fala) falar(p.fala, 1500)
      if (p.efeito) efeito(p.efeito)
      if (p.tira) tirar(p.tira)
      if (p.yaw !== undefined || p.pitch !== undefined) {
        t.alvoYaw = p.yaw ?? 0
        t.alvoPitch = p.pitch ?? 0
        t.giroAte = performance.now() + (p.giroMs ?? fim - p.em)
        acordarMotor()
      }
    })
    depois(fim, () => { const t = m.current; t.cena = false; if (t.fase === 'casa') setAnima('') })
  }

  /** Uma volta inteira em 3D (no mesmo lugar). */
  const darUmaVolta = (dir = 1, ms = 900) => {
    const s = m.current
    s.alvoYaw = s.yaw.x + dir * Math.PI * 2
    s.giroAte = performance.now() + ms
    sempre(ms, () => { const t = m.current; if (performance.now() >= t.giroAte - 5) t.alvoYaw = 0 })
    acordarMotor()
  }

  const cumprimentar = () => {
    const jeito = sorteia(['aceno', 'pulo', 'espreguica'] as const)
    if (jeito === 'aceno') cena([{ em: 0, cara: 'oi', pose: 'aceno', yaw: -0.45, anima: 'quica', fala: tx('Oi!') }], 2000)
    else if (jeito === 'pulo') {
      cena([{ em: 0, cara: 'surpreso', caraMs: 250 }, { em: 250, cara: 'cocegas', caraMs: 1100, fala: tx('Oi!') }, { em: 1350, cara: 'feliz', caraMs: 600 }], 1900)
      sempre(250, () => { const s = m.current; s.offY.v = -R0 * 13; tranco(0.3, 90); darUmaVolta(1, 900) })
    } else cena([{ em: 0, cara: 'bocejo', pose: 'espreguica', poseMs: 1250, anima: 'espreguica' }, { em: 1250, cara: 'oi', pose: 'aceno', yaw: -0.45, anima: '', fala: tx('Oi!') }], 2900)
  }

  /** Uma cutucada: depende de onde (cabeça, olho, barriga, lado, galo) e de quantas vieram antes. */
  const cutucar = (px: number, py: number) => {
    const s = m.current, se = s.sente
    const o = centroNaTela()
    const lx = (px - o.x - s.offX.x) / R0, ly = (py - o.y - s.offY.x) / R0
    const agora = Date.now()
    s.cliques = [...s.cliques.filter((t) => agora - t < 4500), agora]
    const n = s.cliques.length
    const brincando = se.afeto > 0.55 && n <= 3
    if (!brincando) mudar('raiva', 0.06)
    // a física: o corpo é empurrado para longe do dedo e amassa
    const L = Math.hypot(lx, ly) || 1
    s.offX.v += (-lx / L) * R0 * 7
    s.offY.v += (-ly / L) * R0 * 7
    tranco(-0.24, (Math.atan2(ly, lx) * 180) / Math.PI)
    if (parado()) { mostrar(brincando ? 'cocegas' : 'irritado', 900); return }
    if (s.pato) return
    if (performance.now() < s.deCostasAte) {
      // cutucado de costas: às vezes perde a paciência e chama o pato
      if (podeChamarPato() && Math.random() < 0.5) return chamarPato()
      s.deCostasAte += 2500
      mostrar('emburrado', 800)
      falar(tx('Hmpf!'), 1000)
      return
    }
    if (n >= 10) return virarDeCostas()
    if (n >= 7 && podeChamarPato() && Math.random() < 0.4) return chamarPato()
    if (n >= 7) return cena([{ em: 0, cara: 'furioso', anima: 'bufa', fala: tx('Chega!'), efeito: 'vapor', pose: 'tapa', poseMs: 380 }, { em: 1800, tira: 'vapor' }], 2200)
    if (se.raiva > 0.8 && n >= 3) return cena([{ em: 0, cara: 'furioso', pose: 'tapa', poseMs: 380, fala: tx('Sai!') }], 1200)
    if (n >= 4) return cena([{ em: 0, cara: 'irritado', anima: 'treme', fala: tx('Para com isso!') }], 1400)
    const zona = s.galos > 0 && Math.hypot(lx + 0.46, ly + 0.86) < 0.45 ? 'galo'
      : ly < -0.5 ? 'cabeca' : ly > 0.45 ? 'barriga' : Math.abs(lx) > 0.55 ? 'lado' : 'olho'
    if (zona !== 'lado') s.ladoSeguidos = 0
    switch (zona) {
      case 'galo':
        mudar('raiva', 0.1)
        tranco(-0.35, 90)
        return cena([{ em: 0, cara: 'dor', pose: 'coca', fala: tx('Ai! Bem no galo!') }], 1300)
      case 'cabeca':
        // amassa de cima para baixo, como quem levou um "plim"
        tranco(-0.4, 90)
        s.offY.v += R0 * 6
        return cena([{ em: 0, cara: brincando ? 'boop' : 'sacudindo', caraMs: 500, fala: brincando ? tx('Boop!') : sorteia([tx('Plim!'), tx('Ei!')]) }, { em: 500, cara: 'irritado', caraMs: 500 }], 1000)
      case 'olho':
        return cena([{ em: 0, cara: brincando ? 'boop' : 'dor', pose: brincando ? undefined : 'coca', fala: brincando ? tx('Boop!') : tx('Ai, meu olho!') }], 1100)
      case 'barriga':
        mudar('afeto', 0.05)
        mudar('raiva', -0.06)
        return cena([{ em: 0, cara: 'cocegas', anima: 'ri', fala: n === 1 ? tx('Hihi!') : tx('Hahaha, para!') }], 1100)
      case 'lado': {
        // empurrado de lado, ele gira e vira para ver quem foi; três seguidas e ele roda inteiro
        const lado = Math.sign(lx) || 1
        s.roll.v += -lado * 260
        s.ladoSeguidos = agora - s.ultimoLado < 1800 ? s.ladoSeguidos + 1 : 1
        s.ultimoLado = agora
        if (s.ladoSeguidos >= 3) {
          s.ladoSeguidos = 0
          mudar('tontura', 0.35)
          darUmaVolta(-lado, 1000)
          return cena([{ em: 0, cara: 'tonto', caraMs: 1000, fala: tx('Uééé!') }], 1200)
        }
        return cena([{ em: 0, cara: 'curioso', yaw: lado * 0.55, giroMs: 900, fala: tx('Hm?') }], 1000)
      }
    }
  }

  // ---------- o pato ----------
  /** Só com mouse, sem animações reduzidas e no máximo uma vez a cada minuto e meio. */
  const podeChamarPato = () => {
    const s = m.current
    return !parado() && !s.pato && s.tipo === 'mouse' && performance.now() - s.patoEm > 90000 && matchMedia('(pointer: fine)').matches
  }
  const patoEl = () => mundoEl.current?.querySelector<HTMLElement>('[data-k="pato"]') ?? null
  /** O "Quém!" do pato, num balãozinho em cima dele. */
  const falaPato = (t: string) => {
    const f = patoEl()?.querySelector<HTMLElement>('.ka-pato-fala')
    if (!f) return
    f.textContent = t
    f.classList.remove('mostra')
    void f.offsetWidth
    f.classList.add('mostra')
  }

  /** Encheram demais o saco: ele saca um apito e chama o pato, que rouba o cursor por uns segundos. */
  const chamarPato = () => {
    const s = m.current
    limpar()
    s.cena = true
    s.patoEm = performance.now()
    s.cliques = []
    s.deCostasAte = 0
    s.giroAte = 0
    s.alvoYaw = 0
    s.pato = { etapa: 'apito', t: 0, x: 0, y: 0, lado: 1, dir: 1, pegouEm: 0, passo: 0, pegada: 0, pe: 1 }
    mostrar('piscadela', 700)
    falar(tx('Ah, é? Então toma.'), 1300)
    setPose('apito', 1500)
    poeAderecos('apito', true)
    depois(700, () => { mostrar('esforco', 800); falar(tx('PRIIIII!'), 1100); efeito('ondas', 900); tranco(0.25, 0) })
    acordarMotor()
  }

  const quadroPato = (dt: number) => {
    const s = m.current, p = s.pato
    if (!p) return
    p.t += dt
    const iw = document.documentElement.clientWidth, ih = innerHeight
    const alvo = s.ponteiro
    /** Anda até um ponto da tela; devolve quanto falta. O bico dele é o ponto (0,0). */
    const andar = (vel: number, ax: number, ay: number) => {
      const dx = ax - p.x, dy = ay - p.y, L = Math.hypot(dx, dy) || 1
      const passo = Math.min(L, vel * dt)
      p.x += (dx / L) * passo
      p.y += (dy / L) * passo
      if (Math.abs(dx) > 2) p.dir = Math.sign(dx)
      // a cada passo, uma pegadinha no chão (pé esquerdo, pé direito)
      p.passo += passo
      if (p.passo > 22) { p.passo = 0; pegada(p.x - p.dir * 34, p.y + 40 + p.pe * 3, Math.atan2(dy, dx)); p.pe = -p.pe }
      return L
    }
    if (p.etapa === 'apito') {
      if (p.t > 1.5) {
        poeAderecos('apito', false)
        // entra pelo lado da tela mais perto do cursor
        p.lado = alvo.x < iw / 2 ? -1 : 1
        p.x = p.lado < 0 ? -70 : iw + 70
        p.y = limite(alvo.y, 40, ih - 50)
        p.dir = -p.lado
        p.etapa = 'vem'
        p.t = 0
        poeMundo('pato', true)
        sempre(60, () => falaPato(tx('Quém!')))
        mostrar('piscadela', 2500)
      }
      return
    }
    if (p.etapa === 'vem') {
      // persegue o cursor (se a pessoa foge, ele acelera)
      const L = andar(p.t > 3 ? 950 : 560, alvo.x, alvo.y)
      if (L < 14 || p.t > 9) pegarCursor()
    } else if (p.etapa === 'leva') {
      if (andar(760, p.lado < 0 ? -110 : iw + 110, p.y) < 4) { p.etapa = 'fora'; p.t = 0 }
    } else if (p.etapa === 'fora') {
      if (performance.now() - p.pegouEm > PATO_SEGURA) voltarPato()
    } else if (p.etapa === 'volta') {
      // traz a seta até onde o mouse de verdade está
      if (andar(700, alvo.x, alvo.y) < 6) devolverCursor()
    } else if (p.etapa === 'vai') {
      if (andar(620, p.lado < 0 ? -110 : iw + 110, p.y) < 4) { s.pato = null; s.cena = false; poeMundo('pato', false) }
    }
    const el = patoEl()
    if (el) {
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`
      el.style.setProperty('--vira', String(p.dir))
    }
  }

  /** Deixa uma pegada (as pegadas são reaproveitadas em rodízio e somem sozinhas). */
  const pegada = (x: number, y: number, ang: number) => {
    const p = m.current.pato
    const el = mundoEl.current?.querySelectorAll<HTMLElement>('.ka-pegada')[p ? p.pegada++ % PEGADAS : 0]
    if (!el) return
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(ang * 180) / Math.PI + 90}deg)`
    el.classList.remove('marca')
    void el.offsetWidth
    el.classList.add('marca')
  }

  /** O pato pega a seta com o bico: o cursor de verdade some e os cliques param. */
  const pegarCursor = () => {
    const s = m.current, p = s.pato
    if (!p) return
    p.etapa = 'leva'
    p.t = 0
    p.pegouEm = performance.now()
    // foge pelo lado mais perto
    p.lado = p.x < document.documentElement.clientWidth / 2 ? -1 : 1
    document.documentElement.classList.add('ka-sem-ponteiro')
    setBloqueio(true)
    patoEl()?.classList.add('com-seta')
    falaPato(tx('Quém!'))
    mostrar('cocegas', 1700)
    falar(tx('Bem feito!'), 1400)
    depois(1700, () => { mostrar('piscadela', 1800); falar(tx('Quem mandou me encher o saco?'), 1800) })
    depois(3600, () => { falar(tx('Agora eu cuido de você.'), 1500); setPose('cruzados', 1800); mostrar('piscadela', 1800) })
  }

  /** Acabou o tempo (ou Esc): o pato volta com a seta. */
  const voltarPato = () => {
    const s = m.current, p = s.pato
    if (!p || p.etapa === 'volta' || p.etapa === 'vai') return
    p.etapa = 'volta'
    p.t = 0
    if (p.x > -100 && p.x < document.documentElement.clientWidth + 100) return
    falaPato(tx('Quém!'))
  }

  /** O pato solta a seta onde o mouse está: o cursor de verdade aparece ali mesmo, e o pato vai embora. */
  const devolverCursor = () => {
    const s = m.current, p = s.pato
    if (!p) return
    p.etapa = 'vai'
    p.lado = p.x < document.documentElement.clientWidth / 2 ? -1 : 1
    document.documentElement.classList.remove('ka-sem-ponteiro')
    setBloqueio(false)
    patoEl()?.classList.remove('com-seta')
    falaPato(tx('Quém!'))
    mudar('raiva', -0.6)
    mostrar('emburrado', 1600)
    falar(tx('Toma de volta. E se comporta!'), 1800)
  }

  /** Cutucado demais: vira de costas, de braços cruzados, e não fala mais com você (até um carinho ou o tempo). */
  const virarDeCostas = () => {
    const s = m.current
    s.cliques = []
    s.deCostasAte = performance.now() + 7000
    mudar('raiva', 0.2)
    setPose('cruzados', 7000)
    falar(tx('Não falo mais com você.'), 2000)
    acordarMotor()
  }

  const iniciarCarinho = (toque: boolean) => {
    const s = m.current, c = s.carinho, se = s.sente
    if (parado()) return
    if (se.raiva > 0.75 && !toque) {
      // bravo demais: dá um tapa na mão ("não me toca!"), e fica um pouco menos bravo
      mudar('raiva', -0.15)
      c.dist = 0; c.rev = 0
      cena([{ em: 0, cara: 'furioso', pose: 'tapa', poseMs: 380, fala: tx('Não me toca!') }], 1000)
      return
    }
    c.ativo = true
    c.toque = toque
    c.desde = performance.now()
    c.ultimo = c.desde
    s.caraAte = 0
    if (performance.now() < s.deCostasAte) {
      // de costas, emburrado: o carinho faz ele desvirar e desculpar
      s.deCostasAte = 0
      s.pose = 'nenhum'
      falar(tx('...tá bom.'), 1500)
    }
    efeito('coracoes')
    acordarMotor()
  }

  const terminarCarinho = () => {
    const s = m.current, c = s.carinho
    if (!c.ativo) return
    c.ativo = false
    c.dist = 0; c.rev = 0
    s.offAlvo = { x: 0, y: 0 }
    s.rollAlvo = 0
    if (s.pose === 'carinho') s.pose = 'nenhum'
    tirar('coracoes')
    const durou = performance.now() - c.desde
    if (s.dormindo) return
    if (durou > 1500) { mostrar('carinho', 900); falar(s.sente.afeto > 0.5 ? tx('Mais!') : tx('Hmm...'), 1200) }
  }

  /** O mouse passando por cima dele, de um lado para o outro, é carinho. */
  const passouPorCima = (e: PEvent) => {
    const s = m.current, c = s.carinho
    if (e.pointerType !== 'mouse' || e.buttons || s.fase !== 'casa' || s.pato) return
    const agora = performance.now()
    if (agora - c.ultimo > 450) { c.dist = 0; c.rev = 0; c.t0 = agora; c.dirX = 0; c.x = e.clientX; c.y = e.clientY }
    const dx = e.clientX - c.x, dy = e.clientY - c.y
    c.dist += Math.hypot(dx, dy)
    const dir = Math.abs(dx) > 1.5 ? Math.sign(dx) : 0
    if (dir && c.dirX && dir !== c.dirX) c.rev++
    if (dir) c.dirX = dir
    c.x = e.clientX; c.y = e.clientY
    c.ultimo = agora
    if (!c.ativo && c.rev >= 2 && c.dist > 60 && agora - c.t0 < 1800) iniciarCarinho(false)
  }

  const pular = () => {
    const s = m.current
    if (s.fase !== 'casa' || parado()) return
    if (s.sente.raiva > 0.5 || performance.now() < s.deCostasAte) return
    s.offY.v = -R0 * 14
    tranco(0.32, 90)
    darUmaVolta(Math.random() < 0.5 ? -1 : 1, 900)
    cena([{ em: 0, cara: 'cocegas', fala: tx('Iupi!') }], 1000)
  }

  const acordar = () => {
    const s = m.current
    if (!s.dormindo) return
    s.dormindo = false
    tirar('zzz')
    s.offY.v = -R0 * 10
    tranco(0.3, 90)
    cena([{ em: 0, cara: 'assustado', fala: tx('Hã?!'), caraMs: 900 }, { em: 900, cara: 'piscadela', caraMs: 700 }], 1600)
  }

  /** De vez em quando, parado em casa, ele faz alguma coisa: olha em volta, se espreguiça, coça a cabeça, acena... */
  const variedade = () => {
    const s = m.current, se = s.sente
    if (se.raiva > 0.45) return cena([{ em: 0, cara: 'emburrado', efeito: 'vapor' }, { em: 1500, tira: 'vapor' }], 1800)
    const o = centroNaTela()
    const perto = Math.hypot(s.ponteiro.x - o.x, s.ponteiro.y - o.y) < 420
    const jeitos = ['olha', 'espreguica', 'coca', 'le'] as string[]
    if (perto && se.afeto > 0.3) jeitos.push('acena', 'acena')
    switch (sorteia(jeitos)) {
      case 'olha': return cena([{ em: 0, cara: 'curioso', yaw: -0.75, pitch: 0.1, giroMs: 900 }, { em: 900, yaw: 0.75, pitch: -0.1, giroMs: 900 }, { em: 1800, yaw: 0, giroMs: 300 }], 2100)
      case 'espreguica': return cena([{ em: 0, cara: 'bocejo', pose: 'espreguica', anima: 'espreguica' }], 1400)
      case 'coca': return cena([{ em: 0, cara: 'pensando', pose: 'coca', yaw: 0.25, fala: tx('Hmm...') }], 1600)
      case 'le': return cena([{ em: 0, cara: 'pensando', yaw: 0.85, pitch: -0.05 }], 1700)
      case 'acena': return cena([{ em: 0, cara: 'oi', pose: 'aceno', yaw: -0.45 }], 1500)
    }
  }

  // ---------- o ponteiro ----------
  const anotar = (e: PointerEvent | PEvent) => {
    const s = m.current
    s.ponteiro = { x: e.clientX, y: e.clientY }
    const agora = performance.now()
    s.hist.push({ t: agora, x: e.clientX, y: e.clientY })
    while (s.hist.length > 12 || (s.hist.length && agora - s.hist[0].t > 200)) s.hist.shift()
  }

  const apertou = (e: PEvent, foraDeCasa: boolean) => {
    const s = m.current
    if (e.button !== 0 || travado || s.pato) return
    e.preventDefault()
    s.tipo = e.pointerType
    s.idPonteiro = e.pointerId
    s.hist = []
    anotar(e)
    s.inicio = { x: e.clientX, y: e.clientY }
    s.apertouEm = performance.now()
    s.segurando = true
    if (foraDeCasa) {
      if (parado()) return
      // pegou de novo: a reação depende do que ele estava fazendo
      const antes = s.fase, chegada = s.voo?.chegada, caindo = antes === 'caindo' && !s.noChao
      const [pega, lado] = caindo ? ['abracado' as Pega, 1] : antes === 'voltando' && chegada === 'bravo' ? ['bracoEsticado' as Pega, 1]
        : pegaPorLugar((e.clientX + scrollX - s.p.x) / R, (e.clientY + scrollY - s.p.y) / R)
      pegar(pega, lado)
      if (caindo) { s.agradecido = true; falar(tx('Ufa, me pegou!'), 1300); mudar('raiva', -0.15); mudar('afeto', 0.1); mostrar('aliviado', 700) }
      else if (antes === 'escalando' || antes === 'andando') { falar(tx('Ei! Eu tava quase lá!'), 1400); mudar('raiva', 0.2); mostrar('furioso', 900) }
      else if (antes === 'subindo') { falar(tx('Ei! Eu tava indo!'), 1400); mudar('raiva', 0.2); mostrar('furioso', 900) }
      else if (antes === 'voltando' && chegada === 'bravo') { falar(tx('ME SOLTA!'), 1300); mudar('raiva', 0.3); mostrar('furioso', 900) }
      else if (antes === 'chao') { falar(tx('Me deixa levantar!'), 1300); mudar('raiva', 0.15); mostrar('irritado', 900) }
      else { falar(sorteia([tx('Ei!'), tx('De novo não!'), tx('Me solta!')]), 1100); mostrar('furioso', 700) }
      return
    }
    if (s.dormindo) acordar()
    // onde pegou decide o jeito de segurar, se ele sair do lugar
    const o = centroNaTela()
    s.pegouLocal = { x: (e.clientX - o.x - s.offX.x) / R0, y: (e.clientY - o.y - s.offY.x) / R0 }
    // segurou sem arrastar: primeiro desconfia, depois relaxa (carinho de quem segura)
    depois(500, () => { const t = m.current; if (t.segurando && t.fase === 'casa') mostrar('desconfiado', 700) })
    depois(1100, () => { const t = m.current; if (t.segurando && t.fase === 'casa') iniciarCarinho(true) })
  }

  useEffect(() => {
    const mexeu = (e: PointerEvent) => {
      const s = m.current
      s.ultimaAtividade = Date.now()
      if (s.dormindo && !s.carinho.ativo) acordar()
      if (!s.segurando) {
        s.ponteiro = { x: e.clientX, y: e.clientY }
        if (s.fase === 'casa' && e.pointerType === 'mouse' && !s.pato) reparar(e)
        return
      }
      if (e.pointerId !== s.idPonteiro) return
      anotar(e)
      if (s.fase === 'casa' && !parado() && Math.hypot(e.clientX - s.inicio.x, e.clientY - s.inicio.y) > 6) {
        limpar()
        if (s.carinho.ativo) terminarCarinho()
        s.cena = false
        setFase('puxando')
        mostrar('esforco', 200)
        tirar('zzz')
        s.dormindo = false
        document.documentElement.classList.add('ka-arrastando')
        acordarMotor()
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
        if (corpoCasa.current.giro) corpoCasa.current.giro.style.transform = ''
        s.pose = 'nenhum'
        setFase('casa')
        s.offY.v = R0 * 4
        tranco(-0.35, 90)
        mudar('raiva', 0.1)
        cena([{ em: 0, cara: 'irritado', fala: tx('Hmpf!') }], 1300)
        return
      }
      if (s.fase === 'casa') {
        if (s.carinho.toque && s.carinho.ativo) return terminarCarinho()
        limpar()
        if (performance.now() - s.apertouEm < 450) cutucar(e.clientX, e.clientY)
        else s.caraAte = 0
      }
    }
    const tecla = (e: KeyboardEvent) => {
      m.current.ultimaAtividade = Date.now()
      if (m.current.dormindo) acordar()
      if (e.key === 'Escape' && m.current.pato) voltarPato()
      if (e.key === 'Escape' && m.current.fase === 'preso') { m.current.segurando = false; document.documentElement.classList.remove('ka-arrastando'); soltar() }
    }
    /** Rolar rápido: em casa, ele se segura nas bordas do lugar ("Calma!"). */
    const rolou = () => {
      const s = m.current
      s.ultimaAtividade = Date.now()
      const agora = performance.now(), y = scrollY
      const vel = Math.abs(y - s.scrollY) / Math.max(0.016, (agora - s.scrollT) / 1000)
      s.scrollY = y; s.scrollT = agora
      if (s.fase !== 'casa' || s.cena || parado() || agora < s.scrollCalmaAte || vel < 2200) return
      const r = casa.current?.getBoundingClientRect()
      if (!r || r.bottom < 0 || r.top > innerHeight) return
      s.scrollCalmaAte = agora + 5000
      tranco(0.25, 90)
      cena([{ em: 0, cara: 'assustado', pose: 'segura', fala: tx('Calma!') }, { em: 1100, cara: 'aliviado', caraMs: 500 }], 1600)
    }
    /** A rodinha do mouse, segurando ele: troca o jeito de segurar. */
    const roda = (e: WheelEvent) => {
      const s = m.current
      if (s.fase !== 'preso' || !s.segurando) return
      e.preventDefault()
      const agora = performance.now()
      if (agora - s.rodaEm < 280) return
      s.rodaEm = agora
      const i = PEGAS.indexOf(s.pega)
      s.pega = PEGAS[(i + (e.deltaY > 0 ? 1 : PEGAS.length - 1)) % PEGAS.length]
      s.luta = null
      s.fuga = Math.max(0, s.fuga - 0.2)
      tranco(0.25, 90)
      setJeitos((j) => ({ ...j, pega: s.pega, luta: null }))
    }
    window.addEventListener('wheel', roda, { passive: false })
    window.addEventListener('pointermove', mexeu, { passive: false })
    window.addEventListener('pointerup', largou)
    window.addEventListener('pointercancel', largou)
    window.addEventListener('keydown', tecla)
    window.addEventListener('scroll', rolou, { passive: true })
    return () => {
      window.removeEventListener('wheel', roda)
      window.removeEventListener('pointermove', mexeu)
      window.removeEventListener('pointerup', largou)
      window.removeEventListener('pointercancel', largou)
      window.removeEventListener('keydown', tecla)
      window.removeEventListener('scroll', rolou)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /** O ponteiro solto pela tela, em casa: ele se assusta se vier rápido demais e fica tonto se rodar em volta dele. */
  const reparar = (e: PointerEvent) => {
    const s = m.current
    if (parado()) return
    const o = centroNaTela()
    const dx = e.clientX - o.x, dy = e.clientY - o.y, d = Math.hypot(dx, dy)
    const agora = performance.now()
    // vindo rápido na direção dele: se encolhe
    const h = s.hist
    s.hist = [...h.filter((p) => agora - p.t < 120), { t: agora, x: e.clientX, y: e.clientY }]
    if (d < 150 && !s.sobre && agora > s.sustoAte && s.hist.length > 2) {
      const a = s.hist[0], dA = Math.hypot(a.x - o.x, a.y - o.y)
      const radial = (dA - d) / Math.max(0.016, (agora - a.t) / 1000)
      if (radial > 1600) {
        s.sustoAte = agora + 3000
        s.offY.v += R0 * 6
        tranco(-0.3, 90)
        cena([{ em: 0, cara: 'assustado', fala: tx('Opa!') }], 600)
      }
    }
    // rodando em volta dele: os olhos seguem e ele fica tonto
    if (d < 230 && d > R0 * 1.2) {
      const ang = Math.atan2(dy, dx)
      let da = ang - s.circ.ang
      if (da > Math.PI) da -= Math.PI * 2
      if (da < -Math.PI) da += Math.PI * 2
      s.circ.ang = ang
      if (Math.abs(da) < 1) s.circ.acum += da
      if (Math.abs(s.circ.acum) > Math.PI * 2.5) {
        s.circ.acum = 0
        mudar('tontura', 0.45)
        acordarMotor()
        if (!s.circ.falou) { s.circ.falou = true; falar(tx('Para de rodar!'), 1400) }
      }
    } else s.circ.acum *= 0.9
  }

  // ---------- a vida em casa: chegar, cochilar, a aba voltar, o tempo passar ----------
  useEffect(() => {
    let t = 0
    const tentar = (n = 0) => {
      if (document.querySelector('.abertura') && n < 20) { t = window.setTimeout(() => tentar(n + 1), 400); return }
      if (!travado && !parado() && m.current.fase === 'casa') cumprimentar()
    }
    t = window.setTimeout(() => tentar(), 650)
    m.current.proximaVariedade = performance.now() + 20000 + Math.random() * 15000
    // com o motor parado, o tempo passa assim (o que ele sente, a cara, o sono, as manias)
    const vida = window.setInterval(() => {
      const s = m.current, agora = performance.now()
      if (s.raf) return
      envelhecer(agora)
      atualizarCara(agora)
      if (s.fase !== 'casa' || document.hidden) return
      if (s.tonto) return acordarMotor()
      if (s.cena || s.segurando || s.carinho.ativo || s.dormindo) return
      const parada = Date.now() - s.ultimaAtividade
      if (parada > (s.sente.cansaco > 0.4 ? 20000 : 45000)) {
        s.dormindo = true
        efeito('zzz')
        return
      }
      if (agora > s.proximaVariedade && parada < 60000 && !parado()) {
        s.proximaVariedade = agora + 18000 + Math.random() * 17000
        variedade()
      }
    }, 500)
    const visivel = () => {
      const s = m.current
      if (document.hidden) { s.escondidoEm = Date.now(); return }
      s.ultimaAtividade = Date.now()
      if (s.fase === 'casa' && s.escondidoEm && Date.now() - s.escondidoEm > 8000 && !parado()) {
        s.dormindo = false
        tirar('zzz')
        cena([{ em: 0, cara: 'surpreso', caraMs: 450 }, { em: 450, cara: 'oi', pose: 'aceno', yaw: -0.45, anima: 'quica', fala: tx('Você voltou!') }], 2300)
      }
    }
    document.addEventListener('visibilitychange', visivel)
    return () => {
      window.clearTimeout(t)
      window.clearInterval(vida)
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
    document.documentElement.classList.remove('ka-segurando', 'ka-arrastando', 'ka-sem-ponteiro')
  }, [])

  const fora = fase !== 'casa' && fase !== 'puxando'
  const corpo = (refs: CorpoRefs, raioDoCorpo: number, soltoAgora: boolean) => (
    <Corpo refs={refs} raio={raioDoCorpo} humor={humor} careta={careta ?? cara} anima={soltoAgora || fase === 'casa' ? anima : ''} efeitos={efeitos}
      marcas={marcas} aderecos={aderecos} fala={fala} solto={soltoAgora} rotulo={soltoAgora ? undefined : rotulo}
      aoApertar={(e) => apertou(e, soltoAgora)} aoMexer={passouPorCima} aoPular={pular}
      aoEntrar={() => { const s = m.current; s.sobre = true; s.sobreDesde = performance.now(); acordarMotor() }}
      aoSair={() => { m.current.sobre = false }} />
  )

  return (
    <span ref={casa} className={`ka-casa ${fora ? 'vazia' : ''}`} data-fase={fase} data-pega={jeitos.pega} data-luta={jeitos.luta ?? ''} data-subida={jeitos.subida} style={{ '--k': `${tamanho}px` } as CSSProperties}>
      {fora ? <span className="ka-buraco" aria-hidden="true" /> : corpo(corpoCasa.current, R0, false)}
      {efeitos.includes('plop') && <span className="ka-plop" aria-hidden="true"><i /><b>{tx('Plop!')}</b></span>}
      {fora && createPortal(
        <div className="ka-ator" style={{ '--k': `${tamSolto}px` } as CSSProperties}>{corpo(corpoSolto.current, R, true)}</div>, document.body)}
      {mundo.length > 0 && createPortal(
        <div ref={mundoEl} className="ka-pela-pagina" aria-hidden="true">
          {mundo.includes('portalA') && <i data-k="portalA" className="ka-portal azul" />}
          {mundo.includes('portalB') && <i data-k="portalB" className="ka-portal laranja" />}
          {mundo.includes('tiro') && <i data-k="tiro" className="ka-tiro" />}
          {mundo.includes('pato') && Array.from({ length: PEGADAS }, (_, i) => <i key={`pe${i}`} className="ka-pegada" />)}
          {mundo.includes('pato') && (
            <span data-k="pato" className="ka-pato">
              <svg className="ka-pato-corpo" viewBox="-70 -22 76 68" width="76" height="68">
                <defs>
                  <radialGradient id="ka-pato-pena" cx="0.4" cy="0.3" r="0.8">
                    <stop offset="0" stopColor="#c9ffe6" /><stop offset="0.45" stopColor="#5ff0b4" /><stop offset="1" stopColor="#12b57f" />
                  </radialGradient>
                </defs>
                <g className="ka-pato-pernas">
                  <path className="ka-pato-perna" d="M-40 28 L-42 40 L-48 41" /><path className="ka-pato-perna dois" d="M-31 28 L-29 40 L-35 41" />
                </g>
                <path d="M-56 12 L-67 2 L-58 20Z" fill="#12b57f" />
                <ellipse cx="-36" cy="16" rx="23" ry="15" fill="url(#ka-pato-pena)" />
                <ellipse className="ka-pato-asa" cx="-39" cy="15" rx="12" ry="7" fill="#22c98e" />
                <path d="M-22 6 Q-24 -2 -18 -8" stroke="url(#ka-pato-pena)" strokeWidth="11" strokeLinecap="round" fill="none" />
                <circle cx="-15" cy="-6" r="11" fill="url(#ka-pato-pena)" />
                <path d="M-9 -8 Q-2 -6 0 0 Q-4 3 -10 0Z" fill="#ff9a3d" stroke="#e07a1f" strokeWidth="1" />
                <circle cx="-14" cy="-9" r="2.4" fill="#0d1652" /><circle cx="-13.3" cy="-9.8" r=".8" fill="#fff" />
                <ellipse cx="-17" cy="-3" rx="2.6" ry="1.6" fill="#ff7aa8" opacity=".6" />
              </svg>
              <svg className="ka-pato-seta" viewBox="-1 -1 16 22"><path d="M0 0 L0 17 L4.4 12.8 L7.4 19.6 L10.2 18.4 L7.3 11.8 L13 11.8 Z" /></svg>
              <span className="ka-pato-fala" />
            </span>
          )}
          {mundo.includes('heli') && (
            <span data-k="heli" className="ka-heli">
              <i data-k="corda" className="ka-corda" />
              <svg viewBox="0 0 100 60" className="ka-heli-corpo">
                <rect className="ka-heli-rotor" x="8" y="2" width="70" height="4" rx="2" />
                <rect x="40" y="5" width="6" height="8" rx="2" fill="#17228f" />
                <path d="M62 30 L95 26 L95 31 L62 38Z" fill="#2a45e3" />
                <rect className="ka-heli-cauda" x="90" y="16" width="4" height="22" rx="2" />
                <ellipse cx="43" cy="30" rx="26" ry="17" fill="#3553ec" />
                <ellipse cx="34" cy="27" rx="12" ry="9" fill="#bfe9ff" opacity=".9" />
                <path d="M22 50 H62 M30 46 V50 M54 46 V50" stroke="#17228f" strokeWidth="3" strokeLinecap="round" fill="none" />
              </svg>
            </span>
          )}
        </div>, document.body)}
      {bloqueio && createPortal(<div className="ka-bloqueio" aria-hidden="true" />, document.body)}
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

/** O Kairo com braços, marcas, efeitos e balão: o mesmo desenho em casa e solto pela página. */
function Corpo({ refs, raio, humor, careta, anima, efeitos, marcas, aderecos, fala, solto, rotulo, aoApertar, aoMexer, aoPular, aoEntrar, aoSair }: {
  refs: CorpoRefs
  raio: number
  humor: Humor
  careta: Careta | null
  anima: string
  efeitos: Efeito[]
  marcas: { galos: number; curativos: number }
  aderecos: string[]
  fala: { t: string; k: number } | null
  solto: boolean
  rotulo?: string
  aoApertar: (e: PEvent) => void
  aoMexer: (e: PEvent) => void
  aoPular: () => void
  aoEntrar: () => void
  aoSair: () => void
}) {
  const r = raio
  const raiz = useRef<HTMLSpanElement>(null)
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const tem = (e: Efeito) => efeitos.includes(e)
  const umBraco = (lado: 'esq' | 'dir') => {
    const b = refs[lado]
    return (
      <svg ref={(el) => { b.svg = el }} className="ka-bracos" data-lado={lado} viewBox={`${-r * 2} ${-r * 2} ${r * 4} ${r * 4}`} aria-hidden="true">
        <defs>
          <linearGradient ref={(el) => { b.grad = el }} id={`${id}${lado}g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" /><stop offset="1" stopColor="#fff" />
          </linearGradient>
          <mask id={`${id}${lado}m`} maskUnits="userSpaceOnUse" x={-r * 2} y={-r * 2} width={r * 4} height={r * 4}>
            <rect x={-r * 2} y={-r * 2} width={r * 4} height={r * 4} fill={`url(#${id}${lado}g)`} />
          </mask>
        </defs>
        <g mask={`url(#${id}${lado}m)`}>
          <path ref={(el) => { b.forma = el }} className="ka-braco" fill={`url(#${id}vidro)`} />
          <path ref={(el) => { b.brilho = el }} className="ka-braco-brilho" />
        </g>
      </svg>
    )
  }
  return (
    <span ref={(el) => { raiz.current = el; refs.raiz = el }} className={`ka-corpo ${solto ? 'solto' : ''}`}>
      {/* o vidro dos braços: o azul do corpo perto do ombro, clareando para a mão */}
      <svg className="ka-defs" aria-hidden="true" width="0" height="0">
        <defs>
          <radialGradient id={`${id}vidro`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={r * 1.8}>
            <stop offset="0.3" stopColor="#2a45e3" /><stop offset="0.68" stopColor="#4a70f6" /><stop offset="1" stopColor="#9db8ff" />
          </radialGradient>
        </defs>
      </svg>
      <span className="ka-giro" ref={(el) => { refs.giro = el }}>
        <span className={`ka-anima ${anima ? `ka-${anima}` : ''}`}
          onPointerDown={aoApertar} onPointerMove={aoMexer} onDoubleClick={aoPular}
          onPointerEnter={(e) => e.pointerType === 'mouse' && aoEntrar()} onPointerLeave={(e) => e.pointerType === 'mouse' && aoSair()}>
          {umBraco('esq')}
          <span ref={(el) => { refs.kairo = el?.querySelector('.kairo') ?? null }} className="ka-bola">
            <Kairo humor={humor} careta={careta} tamanho={r * 2} vivo flutua={!solto} sombra={!solto} segue={!solto} rotulo={rotulo} />
          </span>
          {umBraco('dir')}
          {aderecos.includes('arma') && <span className="ka-arma" aria-hidden="true"><i /></span>}
          {aderecos.includes('apito') && <span className="ka-apito" aria-hidden="true"><i /></span>}
          {aderecos.includes('balao') && <span className="ka-balao" aria-hidden="true"><i /><b /></span>}
          {aderecos.includes('foguete') && <span className="ka-foguete" aria-hidden="true"><b /><i /></span>}
          {Array.from({ length: marcas.galos }, (_, i) => <span key={`g${i}`} className="ka-galo" data-i={i} aria-hidden="true" />)}
          {Array.from({ length: marcas.curativos }, (_, i) => <span key={`c${i}`} className="ka-curativo" data-i={i} aria-hidden="true" />)}
        </span>
      </span>
      <span className="ka-efeitos" aria-hidden="true">
        {tem('estrelas') && <span className="ka-estrelas"><i /><i /><i /></span>}
        {tem('vapor') && <span className="ka-vapor"><i /><i /><i /><i /></span>}
        {tem('zzz') && <span className="ka-zzz"><i>z</i><i>z</i><i>Z</i></span>}
        {tem('poeira') && <span className="ka-poeira"><i /><i /><i /><i /><i /></span>}
        {tem('pow') && <span className="ka-pow"><i /><i /><i /><i /><i /><i /></span>}
        {tem('coracoes') && <span className="ka-coracoes"><i /><i /><i /></span>}
        {tem('ondas') && <span className="ka-ondas"><i /><i /><i /></span>}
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
