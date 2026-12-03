import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { depoisDaAbertura } from '../lib/abertura'
import { semMovimento } from '../lib/tema'
import { tx } from '../lib/textos'
import { Icone } from './Icone'
import { Kairo, type Careta } from './Kairo'
import './obra-do-kairo.css'

/*
 * A obra do Kairo: o Kairo sai do lugar dele no topo da tela, com dois bracinhos, e reconstrói a tela na frente da pessoa.
 * Cada vez ele usa um jeito, em rodízio (código, lápis, tijolos, rolo, mágica, e de novo):
 *   - código: de óculos, digita num notebook; o código do bloco aparece letra por letra num editor (com barra de janela,
 *     números de linha e status), às vezes ele acha um bug e corrige, e o código "compila" no bloco de verdade;
 *   - lápis: contorna a borda do bloco e depois o desenha de cima para baixo, descendo na diagonal, soltando raspas;
 *   - tijolos: de capacete, martela de baixo para cima; a cada martelada ("TOC!") cai uma fileira de tijolos que vira o bloco;
 *   - rolo: de chapéu de jornal, molha o rolo no balde e pinta da esquerda para a direita; a tinta pinga e respinga nele;
 *   - mágica: de chapéu de mago, "Abracadabra!", a varinha abre o bloco num círculo com fumaça e uma chuva de estrelas.
 * Em todos: acena ao sair ("Deixa comigo!"), lê o que mudou com uma lupa, batuca as contas e tem uma ideia (a lâmpada),
 * inclina na direção do voo e solta uma nuvenzinha ao decolar, dá piruetas nos voos longos, reage a cada bloco (pulinho,
 * piscadela, susto, suor no bloco grande, uma frase), fica corado quando está feliz, os olhos seguem o mouse e, no fim,
 * comemora com confete, faz uma reverência e volta para o lugar dele.
 *
 * Dá para mexer com ele: clicar no Kairo faz cócegas (ele reage e volta ao trabalho), e "Pular" (ou Esc) termina na hora.
 *
 * Tudo acontece dentro da tela: só os blocos que a pessoa está vendo entram na obra (os de baixo ficam prontos, ninguém
 * os vê mesmo), a camada é recortada na largura da página (nada sai para o lado) e o Kairo e a fala nunca passam da borda.
 * No celular, ao abrir a aba, a tela rola até a obra se ela estiver lá embaixo. Ela espera a abertura do app sair. Com
 * "Animações reduzidas", nada se mexe: a tela já aparece pronta.
 *
 * Só mexe em `opacity`, `transform` e `clip-path` dos blocos, pela Web Animations API: não troca classe nem a animação de
 * CSS deles (trocar fazia a entrada de cada cartão tocar de novo no fim) e, cancelada, a tela volta exatamente ao que era.
 *
 * Para testar um jeito só: localStorage `opuscash:obra:estilo` = lapis | codigo | tijolos | magia | rolo.
 */
export type FaseDaObra = 'parada' | 'lendo' | 'buscando' | 'contas' | 'montando' | 'pronta'
export const ESTILOS_DA_OBRA = ['lapis', 'codigo', 'tijolos', 'magia', 'rolo'] as const
export type EstiloDaObra = typeof ESTILOS_DA_OBRA[number]
type Modo = 'chega' | 'aceno' | 'voa' | 'le' | 'contas' | 'trabalha' | 'festa' | 'volta'
type Efeito = 'pulo' | 'giro' | 'suor' | 'ideia' | 'susto' | 'reverencia' | 'cocegas'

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

/**
 * O próximo jeito da fila (ou o fixado para testes). Em rodízio, não sorteado: no sorteio, quem recarregava a aba duas ou três
 * vezes podia cair sempre nos mesmos dois. Assim, em cinco vezes seguidas a pessoa vê os cinco, começando pelo do código.
 */
const RODIZIO: EstiloDaObra[] = ['codigo', 'lapis', 'tijolos', 'rolo', 'magia']
let naMemoria: EstiloDaObra | null = null
function escolherEstilo(): EstiloDaObra {
  const valido = (x: string | null): x is EstiloDaObra => ESTILOS_DA_OBRA.includes(x as EstiloDaObra)
  try {
    const fixo = localStorage.getItem('opuscash:obra:estilo')
    if (valido(fixo)) return fixo
  } catch { /* sem armazenamento */ }
  let ultimo: string | null = null
  try { ultimo = localStorage.getItem('opuscash:obra:vez') } catch { /* sem armazenamento */ }
  // sem armazenamento, cada pedido começaria da fila de novo; por isso a posição também fica na memória da aba
  const antes = valido(ultimo) ? ultimo : naMemoria
  const e = antes ? RODIZIO[(RODIZIO.indexOf(antes) + 1) % RODIZIO.length] : RODIZIO[0]
  naMemoria = e
  try { localStorage.setItem('opuscash:obra:vez', e) } catch { /* sem armazenamento */ }
  return e
}

export function useObraDoKairo(o: Opcoes) {
  const [pedido, setPedido] = useState<(PedidoDeObra & { n: number; trazer: boolean; estilo: EstiloDaObra }) | null>(null)
  const [fase, setFase] = useState<FaseDaObra>('parada')
  const ocupada = useRef(false)
  const comecar = useCallback((p: PedidoDeObra) => {
    if (ocupada.current) return false
    ocupada.current = true
    // sem movimento não há obra para ver: sem busca, a tela já nasce pronta (nem um quadro de "Refazendo…")
    setFase(semMovimento() && !p.buscar ? 'pronta' : p.lendo ? 'lendo' : p.buscar ? 'buscando' : 'contas')
    const estilo = escolherEstilo()
    setPedido((x) => ({ ...p, n: (x?.n ?? 0) + 1, trazer: Boolean(p.lendo), estilo }))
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
  return { fase, comecar, camada, ocupada: pedido !== null, estilo: pedido?.estilo ?? null }
}

interface Planta { x: number; y: number; w: number; h: number; r: number; estado: 'espera' | 'agora' | 'contorno' | 'feita' }
interface Pos { x: number; y: number; ms: number; modo: Modo; visivel: boolean; inclina: number }
interface Medida { x: number; y: number; w: number; h: number; r: number }
type Particula = 'faisca' | 'poeira' | 'estrela' | 'confete' | 'nuvem' | 'fumaca' | 'gota' | 'lasca' | 'glifo'
interface Part { id: number; x: number; y: number; tipo: Particula; texto?: string; dx?: number; dy?: number }
interface Token { t: string; c: 'tag' | 'attr' | 'str' | 'num' | 'pont' }
interface LinhaDeCodigo { partes: Token[]; n: number; d: number; t: number }
interface Codigo {
  id: number; x: number; y: number; w: number; h: number; r: number; nome: string; linhas: LinhaDeCodigo[]
  estado: 'digitando' | 'erro' | 'corrigido' | 'compilando'; erro: number | null; compacto: boolean
}
interface Caixa { id: number; x: number; y: number; w: number; h: number }

const ESPERA_ABERTURA = 250
const sorteia = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
/** O arquivo do editor de mentirinha (é código, não texto de tela). */
const EXTENSAO = '.tsx' // sem-tx
const GLIFOS = ['{', '}', '<', '/>', ';', '=', '( )', '[ ]']

/** O que cada jeito diz enquanto faz um bloco. */
const FALA_DO_BLOCO: Record<EstiloDaObra, { um: () => string; varios: (i: number, n: number) => string }> = {
  lapis: { um: () => tx('Desenhando a tela…'), varios: (i, n) => tx('Desenhando {0} de {1}…', i, n) },
  codigo: { um: () => tx('Programando a tela…'), varios: (i, n) => tx('Programando {0} de {1}…', i, n) },
  tijolos: { um: () => tx('Construindo a tela…'), varios: (i, n) => tx('Construindo {0} de {1}…', i, n) },
  magia: { um: () => tx('Fazendo mágica…'), varios: (i, n) => tx('Mágica {0} de {1}…', i, n) },
  rolo: { um: () => tx('Pintando a tela…'), varios: (i, n) => tx('Pintando {0} de {1}…', i, n) },
}
const REACOES = () => [tx('Ficou bom!'), tx('Mais um!'), tx('Olha que bonito!'), tx('Caprichei.')]
const COCEGAS = () => [tx('Hihi! Faz cócegas!'), tx('Ei, tô trabalhando!'), tx('Já já fica pronto!')]

/**
 * O "código" de um bloco, para o jeito do notebook: o nome do bloco vira o componente e o que ele mostra (título, um número,
 * gráfico, botão) vira as propriedades. Cada linha cabe na largura do bloco.
 */
function codigoDe(b: HTMLElement, largura: number, linhasQueCabem: number): { nome: string; linhas: LinhaDeCodigo[] } {
  const ignorar = new Set(['cartao', 'vivo', 'vis', 'destaque', 'ao-vivo', 'refazendo'])
  const classe = [...b.classList].find((c) => !ignorar.has(c)) ?? 'cartao'
  const nome = classe.replace(/^(an|vt|pj|vis)-/, '').split('-').filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1)).join('') || 'Cartao' // sem-tx
  const limpo = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()
  const titulo = limpo(b.querySelector('h1, h2, h3, h4, strong, b')?.textContent)
  const numero = limpo(b.textContent).match(/-?R\$\s?[\d.]+,\d{2}|\d+\s?%|\d+\/100/)?.[0]
  const botao = limpo(b.querySelector('button')?.textContent)
  const grafico = b.querySelector('svg:not(.icone), canvas, .vis-barras, .vis-linha')
  const cabe = Math.max(14, Math.floor((largura - 64) / 7.6))
  const linhas: Token[][] = [[{ t: '<', c: 'pont' }, { t: nome, c: 'tag' }, { t: '>', c: 'pont' }]]
  if (titulo) linhas.push([{ t: '  titulo', c: 'attr' }, { t: '=', c: 'pont' }, { t: `"${titulo}"`, c: 'str' }])
  if (numero) linhas.push([{ t: '  valor', c: 'attr' }, { t: '={', c: 'pont' }, { t: numero, c: 'num' }, { t: '}', c: 'pont' }])
  if (grafico) linhas.push([{ t: '  <', c: 'pont' }, { t: 'Grafico', c: 'tag' }, { t: ' />', c: 'pont' }]) // sem-tx
  if (botao) linhas.push([{ t: '  <', c: 'pont' }, { t: 'Botao', c: 'tag' }, { t: '>', c: 'pont' }, { t: botao, c: 'str' }, { t: '</', c: 'pont' }, { t: 'Botao', c: 'tag' }, { t: '>', c: 'pont' }]) // sem-tx
  linhas.push([{ t: '</', c: 'pont' }, { t: nome, c: 'tag' }, { t: '>', c: 'pont' }])
  // o que não cabe na altura: fica o começo e o fim
  const escolhidas = linhas.length <= linhasQueCabem ? linhas
    : linhasQueCabem <= 1 ? [linhas[0]] : [...linhas.slice(0, linhasQueCabem - 1), linhas[linhas.length - 1]]
  // cada linha cortada na largura
  const cortadas = escolhidas.map((l) => {
    let sobra = cabe
    const out: Token[] = []
    for (const p of l) {
      if (sobra <= 0) break
      out.push(p.t.length <= sobra ? p : { ...p, t: p.t.slice(0, Math.max(1, sobra - 1)) + '…' })
      sobra -= p.t.length
    }
    return out
  })
  const total = cortadas.reduce((a, l) => a + l.reduce((b2, p) => b2 + p.t.length, 0), 0)
  // tudo digitado em ~1 s: a velocidade de cada letra sai do total
  const porLetra = Math.max(9, Math.min(26, 950 / Math.max(1, total)))
  let d = 0
  return {
    nome,
    linhas: cortadas.map((partes) => {
      const n = partes.reduce((a, p) => a + p.t.length, 0)
      const t = Math.round(n * porLetra)
      const linha = { partes, n, d: Math.round(d), t }
      d += t + 40
      return linha
    }),
  }
}

function CamadaDaObra({ o, pedido, aoFase, aoFim }: {
  o: Opcoes
  pedido: PedidoDeObra & { trazer: boolean; estilo: EstiloDaObra }
  aoFase: (f: FaseDaObra) => void
  aoFim: () => void
}) {
  const estilo = pedido.estilo
  const [plantas, setPlantas] = useState<Planta[]>([])
  const [k, setK] = useState<Pos>({ x: 0, y: 0, ms: 0, modo: 'chega', visivel: false, inclina: 0 })
  const [careta, setCareta] = useState<Careta | null>(null)
  const [efeito, setEfeito] = useState<{ nome: Efeito; n: number } | null>(null)
  const [fala, setFala] = useState<string | null>(null)
  const [particulas, setParticulas] = useState<Part[]>([])
  const [codigos, setCodigos] = useState<Codigo[]>([])
  const [borda, setBorda] = useState<{ id: number; x0: number; x1: number; y: number; h: number; dur: number } | null>(null)
  const [ondas, setOndas] = useState<{ id: number; x: number; y: number }[]>([])
  const [fileiras, setFileiras] = useState<(Caixa & { ms: number })[]>([])
  const [onomatos, setOnomatos] = useState<{ id: number; x: number; y: number; texto: string }[]>([])
  const [chuvas, setChuvas] = useState<Caixa[]>([])
  const [balde, setBalde] = useState<{ id: number; x: number; y: number } | null>(null)
  const [respingo, setRespingo] = useState(false)
  const [largura, setLargura] = useState(0)
  const [tamanho, setTamanho] = useState(52)
  // as interações: cócegas (clicar nele) e pular (o botão ou Esc); quem faz é a obra, que sabe em que pé está
  const cocegas = useRef<() => void>(() => {})
  const pular = useRef<() => void>(() => {})
  // a fala anda junto com ele, mas presa do lado de dentro da página (medida a cada frase nova)
  const balao = useRef<HTMLSpanElement>(null)
  const [larguraDaFala, setLarguraDaFala] = useState(180)
  useLayoutEffect(() => { if (balao.current) setLarguraDaFala(balao.current.offsetWidth) }, [fala])
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') pular.current() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  // tudo roda uma vez por pedido (a camada nasce com uma chave nova a cada pedido)
  useLayoutEffect(() => {
    const raiz = o.raiz.current
    let vivo = true
    const timers: number[] = []
    const animacoes: Animation[] = []
    const espera = (ms: number) => new Promise<void>((r) => { timers.push(window.setTimeout(r, ms)) })
    const depois = (ms: number, f: () => void) => { timers.push(window.setTimeout(() => { if (vivo) f() }, ms)) }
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
    // apagado, o bloco também sai do alcance do teclado e do leitor de tela (`inert`): o Tab não pode cair num botão que
    // ninguém vê. Volta como era quando o bloco reaparece, quando a obra é pulada ou quando ela acaba.
    const somem = new Map<HTMLElement, Animation>()
    const eraInerte = new Map<HTMLElement, boolean>()
    const devolver = (b: HTMLElement) => {
      if (!eraInerte.has(b)) return
      b.inert = eraInerte.get(b)!
      eraInerte.delete(b)
    }
    for (const b of blocos) {
      const a = b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: pedido.lendo ? 0 : 260, easing: 'ease', fill: 'forwards' })
      somem.set(b, a)
      eraInerte.set(b, b.inert)
      b.inert = true
    }
    const casa = raiz.querySelector<HTMLElement>(o.casa)
    const casaSome = casa?.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 220, easing: 'ease', fill: 'forwards' })
    if (casaSome) animacoes.push(casaSome)

    const caixa = () => raiz.getBoundingClientRect()
    const raio = (b: HTMLElement) => parseFloat(getComputedStyle(b).borderTopLeftRadius) || 16
    const medir = (b: HTMLElement): Medida => {
      const R = caixa(), r = b.getBoundingClientRect()
      return { x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height, r: raio(b) }
    }
    // a planta já no lugar de quem sumiu (sem um instante em branco entre a abertura e o começo da obra)
    setPlantas(blocos.map((b) => ({ ...medir(b), estado: 'espera' })))
    const W = () => raiz.clientWidth
    // o Kairo (com os bracinhos e o que ele segura) nunca passa da borda da página
    const MARGEM = K * 1.05
    const prender = (x: number, y: number) => ({ x: Math.min(Math.max(x, MARGEM), W() - MARGEM), y: Math.max(y, K * 0.8) })
    let onde = { x: 0, y: 0 }
    const ir = (x: number, y: number, ms: number, modo: Modo) => {
      if (!vivo) return
      setLargura(W())
      const novo = prender(x, y)
      // voando, ele inclina para o lado para onde vai (e se endireita ao chegar)
      const voando = modo === 'voa' || modo === 'volta' || modo === 'aceno'
      const inclina = voando && ms > 0 ? Math.max(-16, Math.min(16, (novo.x - onde.x) / 18)) : 0
      onde = novo
      setK({ ...novo, ms, modo, visivel: true, inclina })
      if (inclina) depois(Math.max(120, ms * 0.7), () => setK((p) => ({ ...p, inclina: 0 })))
    }
    const modo = (m: Modo) => { if (vivo) setK((x) => ({ ...x, ms: 0, modo: m, inclina: 0 })) }
    let nEfeito = 0
    const efeitoJa = (nome: Efeito) => { if (vivo) setEfeito({ nome, n: ++nEfeito }) }
    const cara = (c: Careta | null, ms?: number) => {
      if (!vivo) return
      setCareta(c)
      if (ms) depois(ms, () => setCareta(null))
    }
    let falaAtual: string | null = null
    const falar = (f: string | null) => { if (!vivo) return; falaAtual = f; setFala(f) }
    const centroDa = (el: HTMLElement | null) => {
      if (!el) return { x: W() / 2, y: Math.max(0, TOPO - caixa().top) + K }
      const R = caixa(), r = el.getBoundingClientRect()
      return { x: r.left - R.left + r.width / 2, y: r.top - R.top + r.height / 2 }
    }
    // a parte da página que está na tela agora, em coordenadas da página
    const vista = () => { const R = caixa(); return { cima: TOPO - R.top, baixo: vh - PE - R.top } }
    let nId = 0
    const soltar = (tipo: Particula, x: number, y: number, extra?: Partial<Part>) => {
      const id = ++nId
      const p = tipo === 'glifo' || tipo === 'gota' ? { x, y } : prender(x, y)
      setParticulas((f) => [...f, { id, x: p.x, y: p.y, tipo, ...extra }])
      depois(tipo === 'confete' ? 1400 : tipo === 'fumaca' ? 1300 : 950, () => setParticulas((f) => f.filter((z) => z.id !== id)))
    }
    const onomato = (texto: string, x: number, y: number) => {
      const id = ++nId
      setOnomatos((os) => [...os, { id, x, y, texto }])
      depois(650, () => setOnomatos((os) => os.filter((z) => z.id !== id)))
    }
    const mostrar = (b: HTMLElement) => { somem.get(b)?.cancel(); devolver(b) }
    const animar = (b: HTMLElement, quadros: Keyframe[], opcoes: KeyframeAnimationOptions) => { animacoes.push(b.animate(quadros, opcoes)) }
    /** Um tapinha no bloco pronto: ele balança de leve, como quem confere se ficou firme. */
    const tapinha = (b: HTMLElement) => animar(b, [{ transform: 'none' }, { transform: 'scale(1.012)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' })
    /** Voa até um ponto: nuvenzinha na decolagem, inclinado; um voo longo ganha uma pirueta. */
    const voarAte = async (x: number, y: number) => {
      const longe = Math.hypot(x - onde.x, y - onde.y) > 320
      if (Math.hypot(x - onde.x, y - onde.y) > 60) soltar('nuvem', onde.x, onde.y + K * 0.35)
      ir(x, y, longe ? 480 : 360, 'voa')
      if (longe && Math.random() < 0.7) efeitoJa('giro')
      await espera(longe ? 490 : 370)
    }
    const parteVista = (p: Medida) => {
      const v = vista()
      const cima = Math.max(p.y, v.cima), baixo = Math.min(p.y + p.h, v.baixo)
      return { cima, baixo, altura: Math.max(20, baixo - cima), fim: Math.min(p.y + p.h, v.baixo) }
    }

    // ---------- as interações ----------
    let rindo = false
    cocegas.current = () => {
      if (!vivo || rindo) return
      rindo = true
      const antes = falaAtual
      efeitoJa('cocegas')
      cara('feliz', 900)
      setFala(sorteia(COCEGAS()))
      soltar('faisca', onde.x, onde.y)
      depois(900, () => { rindo = false; setFala(falaAtual === antes ? antes : falaAtual) })
    }
    let buscando: Promise<unknown> | null = null
    let pulou = false
    pular.current = () => {
      if (!vivo || pulou) return
      pulou = true
      timers.forEach((t) => window.clearTimeout(t))
      animacoes.forEach((a) => a.cancel())
      somem.forEach((a) => a.cancel())
      blocos.forEach(devolver)
      setPlantas([]); setCodigos([]); setFileiras([]); setChuvas([]); setBorda(null); setBalde(null); setFala(null)
      setK((x) => ({ ...x, visivel: false }))
      fase('pronta')
      // se ele estava buscando, espera a busca (e a mudança que ela trouxer) antes de liberar
      void (async () => {
        if (buscando) { await buscando.catch(() => undefined); await new Promise((r) => window.setTimeout(r, 400)) }
        acabar()
      })()
    }

    // ---------- os cinco jeitos de fazer um bloco ----------
    let bugMostrado = false
    let molhouRolo = false
    let disseAbracadabra = false
    const construir: Record<EstiloDaObra, (b: HTMLElement, p: Medida, i: number) => Promise<void>> = {
      // o lápis: contorna a borda e depois desenha de cima para baixo, descendo na diagonal
      lapis: async (b, p, i) => {
        const recuo = Math.min(44, p.w * 0.14)
        await voarAte(p.x + recuo, p.y + 6)
        if (!vivo) return
        // o contorno: passa pela borda de cima, da esquerda para a direita
        setPlantas((ps) => ps.map((x, j) => (blocos[j] === b ? { ...x, estado: 'contorno' } : x)))
        ir(p.x + p.w - recuo, p.y + 6, 420, 'trabalha')
        cara('fechado', 200)
        for (let s = 0; s < 3; s++) depois(80 + s * 120, () => soltar('lasca', onde.x + K * 0.6, onde.y + K * 0.7))
        await espera(430)
        if (!vivo) return
        setPlantas((ps) => ps.map((x, j) => (blocos[j] === b ? { ...x, estado: 'agora' } : x)))
        const fimVisivel = parteVista(p).fim
        const parte = Math.max(0.15, Math.min(1, (fimVisivel - p.y) / p.h))
        const dur = Math.round(Math.min(950, Math.max(520, 340 + (fimVisivel - p.y))))
        mostrar(b)
        animar(b, [
          { clipPath: `inset(0 0 100% 0 round ${p.r}px)`, transform: 'translateY(8px)', offset: 0 },
          { clipPath: `inset(0 0 ${((1 - parte) * 100).toFixed(1)}% 0 round ${p.r}px)`, transform: 'translateY(1px)', offset: 0.9 },
          { clipPath: `inset(0 0 0% 0 round ${p.r}px)`, transform: 'none', offset: 1 },
        ], { duration: dur, easing: 'cubic-bezier(.45, 0, .3, 1)' })
        cara(null)
        // agora na diagonal, voltando para a esquerda (num bloco) ou para a direita (no outro), soltando raspas
        const paraEsquerda = i % 2 === 0
        ir(paraEsquerda ? p.x + recuo : p.x + p.w - recuo, fimVisivel - Math.min(K * 0.4, p.h * 0.3), Math.round(dur * 0.9), 'trabalha')
        for (let s = 1; s < 5; s++) depois((dur * s) / 5, () => soltar('lasca', onde.x + K * 0.5, onde.y + K * 0.6))
        depois(dur * 0.45, () => cara('surpreso', 220))
        await espera(Math.round(dur * 0.9))
      },
      // o notebook: o código aparece letra por letra no lugar do bloco e "compila" no bloco de verdade
      codigo: async (b, p) => {
        const vis = parteVista(p)
        // ele fica no canto de cima, um pouco para fora do editor (para não sumir no fundo escuro)
        await voarAte(p.x + p.w - Math.min(56, p.w * 0.16), Math.max(p.y - K * 0.05, vis.cima + K * 0.55))
        if (!vivo) return
        const compacto = Math.min(p.h, vis.fim - p.y) < 96
        const cabem = Math.max(1, Math.floor((Math.min(p.h, vis.fim - p.y) - (compacto ? 22 : 64)) / 19))
        const { nome, linhas } = codigoDe(b, p.w, cabem)
        const id = ++nId
        // um bug por obra, numa linha do meio, quando o bloco tem pelo menos três linhas
        const erro = !bugMostrado && linhas.length >= 3 ? 1 : null
        setCodigos((cs) => [...cs, { id, ...p, nome, linhas, estado: 'digitando', erro, compacto }])
        modo('trabalha')
        cara('pensando')
        const ultimo = linhas[linhas.length - 1]
        const total = ultimo.d + ultimo.t
        // os símbolos pulam do teclado para o editor enquanto ele digita
        for (let s = 0; s * 230 < total; s++) {
          depois(s * 230, () => soltar('glifo', onde.x - K * 0.1, onde.y + K * 0.5, { texto: sorteia(GLIFOS), dx: -40 - Math.random() * 90, dy: -10 + Math.random() * 40 }))
        }
        await espera(total + 180)
        if (!vivo) return
        if (erro !== null) {
          // achou um bug: susto, "Ops!", e corrige
          bugMostrado = true
          setCodigos((cs) => cs.map((c) => (c.id === id ? { ...c, estado: 'erro' } : c)))
          efeitoJa('susto')
          cara('surpreso')
          falar(tx('Ops, um bug!'))
          await espera(650)
          if (!vivo) return
          setCodigos((cs) => cs.map((c) => (c.id === id ? { ...c, estado: 'corrigido' } : c)))
          cara('piscadela', 400)
          falar(tx('Corrigido!'))
          await espera(450)
          if (!vivo) return
        }
        // compila: o código some num brilho e o bloco aparece no lugar
        cara('feliz', 500)
        setCodigos((cs) => cs.map((c) => (c.id === id ? { ...c, estado: 'compilando' } : c)))
        await espera(compacto ? 120 : 320)
        if (!vivo) return
        mostrar(b)
        animar(b, [
          { opacity: 0, transform: 'scale(.985)', clipPath: `inset(0 0 0 0 round ${p.r}px)` },
          { opacity: 1, transform: 'none', clipPath: `inset(0 0 0 0 round ${p.r}px)` },
        ], { duration: 420, easing: 'ease-out' })
        depois(480, () => setCodigos((cs) => cs.filter((c) => c.id !== id)))
        await espera(360)
      },
      // os tijolos: martelando de baixo para cima; a cada martelada cai uma fileira de tijolos que vira o bloco
      tijolos: async (b, p) => {
        const vis = parteVista(p)
        const recuo = Math.min(48, p.w * 0.15)
        await voarAte(p.x + p.w - recuo, vis.fim - K * 0.45)
        if (!vivo) return
        const n = Math.max(2, Math.min(6, Math.round((vis.fim - p.y) / 46)))
        const dur = Math.max(680, Math.min(1400, n * 250))
        const passoMs = dur / n
        const comeca = ((vis.fim - p.y) / p.h) * 100
        mostrar(b)
        animar(b, [
          { clipPath: `inset(${comeca.toFixed(1)}% 0 0 0 round ${p.r}px)` },
          { clipPath: `inset(0% 0 0 0 round ${p.r}px)` },
        ], { duration: dur, easing: `steps(${n}, end)` })
        modo('trabalha')
        cara('fechado', 160)
        const passo = (vis.fim - p.y) / n
        for (let j = 0; j < n; j++) {
          const yFileira = vis.fim - (j + 1) * passo
          const x = p.x + p.w - recuo - (j % 2) * Math.min(90, p.w * 0.25)
          // a fileira de tijolos cai antes de o bloco aparecer nela
          depois(passoMs * j + 30, () => {
            const id = ++nId
            setFileiras((fs) => [...fs, { id, x: p.x, y: yFileira, w: p.w, h: passo, ms: passoMs + 260 }])
            depois(passoMs + 320, () => setFileiras((fs) => fs.filter((f) => f.id !== id)))
          })
          // e a martelada: sobe junto, "TOC!", poeira
          depois(passoMs * (j + 1) - 40, () => {
            ir(x, Math.max(yFileira + K * 0.2, p.y + K * 0.3), 160, 'trabalha')
            onomato(j % 2 ? tx('TUM!') : tx('TOC!'), x - K * 0.9, yFileira + passo * 0.3)
            soltar('poeira', x - K * 0.6, yFileira + passo * 0.5)
          })
        }
        await espera(dur)
      },
      // a mágica: "Abracadabra!", a varinha abre o bloco num círculo, com fumaça e chuva de estrelas
      magia: async (b, p) => {
        const vis = parteVista(p)
        const cx = p.x + p.w * 0.5, cy = (vis.cima + vis.fim) / 2
        await voarAte(cx - Math.min(130, p.w * 0.28), cy - K * 0.15)
        if (!vivo) return
        modo('trabalha')
        cara('piscadela')
        if (!disseAbracadabra) { disseAbracadabra = true; falar(tx('Abracadabra!')) }
        await espera(380)
        if (!vivo) return
        const ponta = { x: onde.x + K * 0.85, y: onde.y - K * 0.55 }
        const ox = Math.min(Math.max(ponta.x - p.x, 0), p.w), oy = Math.min(Math.max(ponta.y - p.y, 0), p.h)
        const R = Math.hypot(Math.max(ox, p.w - ox), Math.max(oy, p.h - oy)) + 4
        setOndas((os) => [...os, { id: ++nId, x: ponta.x, y: ponta.y }])
        soltar('fumaca', ponta.x, ponta.y)
        soltar('estrela', ponta.x, ponta.y)
        onomato(tx('PLIM!'), ponta.x + 10, ponta.y - 24)
        mostrar(b)
        const dur = 760
        animar(b, [
          { clipPath: `circle(0px at ${ox}px ${oy}px)`, opacity: 0.3, transform: 'scale(.98)' },
          { clipPath: `circle(${(R * 0.35).toFixed(0)}px at ${ox}px ${oy}px)`, opacity: 1, transform: 'scale(.99)', offset: 0.3 },
          { clipPath: `circle(${R.toFixed(0)}px at ${ox}px ${oy}px)`, opacity: 1, transform: 'none' },
        ], { duration: dur, easing: 'cubic-bezier(.3, 0, .2, 1)' })
        depois(dur * 0.5, () => soltar('estrela', p.x + p.w * 0.7, cy))
        // depois, uma chuva de estrelas sobre o bloco novo
        depois(dur * 0.6, () => {
          const id = ++nId
          setChuvas((cs) => [...cs, { id, x: p.x, y: vis.cima, w: p.w, h: vis.fim - vis.cima }])
          depois(1200, () => setChuvas((cs) => cs.filter((c) => c.id !== id)))
        })
        await espera(dur * 0.85)
        cara(null)
      },
      // o rolo: molha no balde (no primeiro bloco), pinta da esquerda para a direita, a tinta pinga e respinga nele
      rolo: async (b, p) => {
        const vis = parteVista(p)
        const ym = (vis.cima + vis.fim) / 2
        if (!molhouRolo) {
          molhouRolo = true
          const bx = p.x + Math.max(K * 0.9, 40), by = vis.fim - 26
          setBalde({ id: ++nId, x: bx, y: by })
          await voarAte(bx + K * 0.15, by - K * 0.75)
          if (!vivo) return
          // mergulha o rolo e tira
          modo('trabalha')
          ir(bx + K * 0.15, by - K * 0.45, 180, 'trabalha')
          await espera(200)
          for (let s = 0; s < 3; s++) soltar('gota', bx + (s - 1) * 10, by - 18, { dx: (s - 1) * 16, dy: -26 })
          cara('feliz', 300)
          ir(bx + K * 0.15, by - K * 0.8, 180, 'trabalha')
          await espera(220)
          depois(300, () => setBalde(null))
        }
        await voarAte(p.x + K * 0.3, ym)
        if (!vivo) return
        const dur = Math.round(Math.max(650, Math.min(1150, 480 + p.w * 0.45)))
        mostrar(b)
        animar(b, [
          { clipPath: `inset(0 100% 0 0 round ${p.r}px)` },
          { clipPath: `inset(0 0% 0 0 round ${p.r}px)` },
        ], { duration: dur, easing: 'cubic-bezier(.45, 0, .55, 1)' })
        setBorda({ id: ++nId, x0: p.x, x1: p.x + p.w, y: vis.cima, h: vis.fim - vis.cima, dur })
        cara('fechado', 200)
        ir(p.x + p.w - K * 0.3, ym, dur, 'trabalha')
        // a tinta pinga da beirada molhada
        for (let s = 1; s < 6; s++) {
          depois((dur * s) / 6, () => soltar('gota', p.x + (p.w * s) / 6, vis.cima + Math.random() * (vis.fim - vis.cima), { dx: 0, dy: 34 }))
        }
        // e respinga nele (fica até o fim)
        depois(dur * 0.55, () => { cara('surpreso', 300); setRespingo(true) })
        await espera(dur)
        setBorda(null)
      },
    }

    const rodar = async () => {
      if (rolar) {
        window.scrollBy({ top: rolar, behavior: 'smooth' })
        await espera(520)
      }
      if (!vivo) return
      setPlantas(blocos.map((b) => ({ ...medir(b), estado: 'espera' })))
      // ele sai do lugar dele e acena
      const c0 = centroDa(casa)
      ir(c0.x, c0.y, 0, 'chega')
      cara('piscadela')
      await espera(80)
      const v0 = vista()
      const perto = { x: c0.x + (c0.x < W() / 2 ? 80 : -80), y: Math.min(Math.max(c0.y + 30, v0.cima + K), v0.baixo - K) }
      ir(perto.x, perto.y, 560, 'aceno')
      falar(tx('Deixa comigo!'))
      await espera(700)
      cara(null)
      if (!vivo) return

      if (pedido.lendo) {
        // com a lupa, passa por cima do "o que mudou" lendo
        fase('lendo')
        falar(tx('Lendo o que mudou…'))
        const cartao = raiz.querySelector<HTMLElement>('.an-mudou')
        if (cartao) {
          const m = medir(cartao)
          ir(m.x + Math.min(90, m.w * 0.2), m.y + Math.min(m.h * 0.5, 60), 380, 'le')
          await espera(400)
          ir(m.x + m.w - Math.min(90, m.w * 0.2), m.y + Math.min(m.h * 0.5, 60), 650, 'le')
          cara('surpreso', 300)
          await espera(650)
        } else {
          modo('le')
          await espera(750)
        }
      }
      if (pedido.buscar) {
        fase('buscando')
        falar(tx('Buscando novidades…'))
        modo('le')
        buscando = pedido.buscar()
        await Promise.all([buscando.catch(() => undefined), espera(1000)])
        buscando = null
      }
      if (!vivo) return
      fase('contas')
      falar(estilo === 'codigo' ? tx('Escrevendo o código…') : tx('Refazendo as contas…'))
      modo('contas')
      await espera(pedido.lendo || pedido.buscar ? 700 : 500)
      // a ideia!
      efeitoJa('ideia')
      cara('surpreso', 280)
      await espera(380)
      if (!vivo) return

      // a busca pode ter trocado os blocos: só os que ainda estão na página
      const vivos = blocos.filter((b) => b.isConnected)
      fase('montando')
      const reacoes = REACOES()
      for (let i = 0; i < vivos.length; i++) {
        if (!vivo) return
        const b = vivos[i]
        const p = medir(b)
        setPlantas(blocos.map((x) => ({ ...medir(x), estado: x === b ? 'agora' : vivos.indexOf(x) < i || !x.isConnected ? 'feita' : 'espera' })))
        falar(vivos.length > 1 ? FALA_DO_BLOCO[estilo].varios(i + 1, vivos.length) : FALA_DO_BLOCO[estilo].um())
        await construir[estilo](b, p, i)
        if (!vivo) return
        // pronto o bloco: um tapinha nele, faíscas e uma reação (no grande, ele enxuga o suor)
        tapinha(b)
        soltar(estilo === 'magia' ? 'estrela' : 'faisca', onde.x, onde.y)
        setPlantas((ps) => ps.map((x, j) => (blocos[j] === b ? { ...x, estado: 'feita' } : x)))
        if (p.h > 260 && Math.random() < 0.8) {
          efeitoJa('suor')
          cara('fechado', 500)
          falar(tx('Esse deu trabalho!'))
        } else {
          efeitoJa(sorteia<Efeito>(['pulo', 'pulo', 'susto']))
          cara(sorteia<Careta>(['feliz', 'piscadela', 'feliz']), 420)
          if (i < vivos.length - 1 && Math.random() < 0.6) falar(sorteia(reacoes))
        }
        modo('voa')
        await espera(160)
      }
      // pronto: comemora com confete, faz uma reverência e volta para o lugar dele
      if (!vivo) return
      fase('pronta')
      falar(pedido.fim())
      setK((x) => ({ ...x, ms: 380, modo: 'festa', inclina: 0 }))
      cara('comemorando')
      soltar('confete', onde.x, onde.y - K * 0.3)
      depois(380, () => soltar('confete', onde.x, onde.y - K * 0.3))
      await espera(1100)
      if (!vivo) return
      modo('aceno')
      efeitoJa('reverencia')
      cara('feliz')
      await espera(520)
      if (!vivo) return
      falar(null)
      cara('piscadela')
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
      blocos.forEach(devolver)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const metade = larguraDaFala / 2 + 8
  const falaX = largura ? Math.min(Math.max(k.x, metade), Math.max(metade, largura - metade)) : k.x
  const falaEmbaixo = k.y < 120
  const falaY = falaEmbaixo ? k.y + tamanho / 2 + 18 : k.y - tamanho / 2 - (estilo === 'codigo' ? 14 : 26)
  const mover = { transitionDuration: `${k.ms}ms` }
  return (
    <>
      <div className={`obra jeito-${estilo}`} aria-hidden="true">
        <svg className="obra-plantas">
          <defs>
            <pattern id="obra-grade" width="18" height="18" patternUnits="userSpaceOnUse">
              <path d="M18 0H0V18" fill="none" />
            </pattern>
            <pattern id="obra-tijolo" width="44" height="22" patternUnits="userSpaceOnUse">
              <path d="M0 0H44M0 11H44M0 22H44M22 0V11M0 11V22M44 11V22" fill="none" />
            </pattern>
          </defs>
          {plantas.map((p, i) => (
            <g key={i} className={`obra-planta ${p.estado}`} style={{ '--i': i } as CSSProperties}>
              <rect x={p.x + 1} y={p.y + 1} width={Math.max(0, p.w - 2)} height={Math.max(0, p.h - 2)} rx={p.r} className="obra-planta-fundo" />
              <rect x={p.x + 1} y={p.y + 1} width={Math.max(0, p.w - 2)} height={Math.max(0, p.h - 2)} rx={p.r} className="obra-planta-grade"
                fill={estilo === 'tijolos' ? 'url(#obra-tijolo)' : 'url(#obra-grade)'} />
              <rect x={p.x + 1} y={p.y + 1} width={Math.max(0, p.w - 2)} height={Math.max(0, p.h - 2)} rx={p.r} className="obra-planta-borda" />
              <rect x={p.x + 1} y={p.y + 1} width={Math.max(0, p.w - 2)} height={Math.max(0, p.h - 2)} rx={p.r} className="obra-planta-traco" pathLength={1} />
            </g>
          ))}
        </svg>
        {codigos.map((c) => (
          <div key={c.id} className={`obra-codigo ${c.estado} ${c.compacto ? 'compacto' : ''}`} style={{ left: c.x, top: c.y, width: c.w, height: c.h, borderRadius: c.r }}>
            {!c.compacto && (
              <div className="obra-cod-barra">
                <i /><i /><i />
                <span>{c.nome + EXTENSAO}</span>
              </div>
            )}
            <div className="obra-cod-corpo">
              {c.linhas.map((l, i) => (
                <span key={i} className={`obra-cod-fila ${c.erro === i ? 'com-erro' : ''}`}>
                  <b>{i + 1}</b>
                  <span className="obra-cod-linha" style={{ '--n': l.n, '--d': `${l.d}ms`, '--t': `${l.t}ms` } as CSSProperties}>
                    {l.partes.map((p, j) => <span key={j} className={`cod-${p.c}`}>{p.t}</span>)}
                  </span>
                </span>
              ))}
            </div>
            {!c.compacto && (
              <div className="obra-cod-status">
                {c.estado === 'erro' ? tx('1 problema') : c.estado === 'corrigido' ? tx('Corrigido') : c.estado === 'compilando' ? tx('Compilando…') : tx('Digitando…')}
              </div>
            )}
          </div>
        ))}
        {fileiras.map((f) => (
          <span key={f.id} className="obra-fileira" style={{ left: f.x, top: f.y, width: f.w, height: f.h, animationDuration: `${f.ms}ms` }} />
        ))}
        {chuvas.map((c) => (
          <span key={c.id} className="obra-chuva" style={{ left: c.x, top: c.y, width: c.w, height: c.h }}>
            {Array.from({ length: 12 }, (_, j) => <i key={j} style={{ '--x': `${(j * 37) % 100}%`, '--d': `${(j * 83) % 500}ms` } as CSSProperties} />)}
          </span>
        ))}
        {balde && (
          <span key={balde.id} className="obra-balde" style={{ left: balde.x, top: balde.y }}>
            <i className="alca" /><i className="lata" /><i className="tinta" />
          </span>
        )}
        {borda && (
          <span key={borda.id} className="obra-tinta"
            style={{ left: 0, top: borda.y, height: borda.h, '--x0': `${borda.x0}px`, '--x1': `${borda.x1}px`, animationDuration: `${borda.dur}ms` } as CSSProperties} />
        )}
        {ondas.map((w) => <span key={w.id} className="obra-onda" style={{ left: w.x, top: w.y }} />)}
        {particulas.map((f) => (
          <span key={f.id} className={`obra-particula ${f.tipo}`} style={{ left: f.x, top: f.y, '--dx': `${f.dx ?? 0}px`, '--dy': `${f.dy ?? 0}px` } as CSSProperties}>
            {f.texto ? <i>{f.texto}</i> : Array.from({ length: f.tipo === 'confete' ? 14 : f.tipo === 'gota' ? 1 : f.tipo === 'lasca' ? 4 : f.tipo === 'nuvem' ? 5 : 6 }, (_, j) => (
              <i key={j} style={{ '--a': `${j * (f.tipo === 'confete' ? 360 / 14 : f.tipo === 'nuvem' ? 72 : 60) + 15}deg`, '--j': j } as CSSProperties} />
            ))}
          </span>
        ))}
        {onomatos.map((w) => <span key={w.id} className="obra-onomato" style={{ left: w.x, top: w.y }}>{w.texto}</span>)}
        <div className={`obra-kairo ${k.visivel ? 'visivel' : ''} modo-${k.modo}`}
          style={{ '--kt': `${tamanho}px`, ...mover, transform: `translate3d(${k.x - tamanho / 2}px, ${k.y - tamanho / 2}px, 0)` } as CSSProperties}>
          <span className="obra-inclina" style={{ rotate: `${k.inclina}deg` }} onClick={() => cocegas.current()}>
            <KairoConstrutor modo={k.modo} estilo={estilo} tamanho={tamanho} careta={careta} efeito={efeito} respingo={respingo} />
          </span>
        </div>
        {fala && (
          <span className={`obra-fala-trilho modo-${k.modo}`} style={{ ...mover, transform: `translate3d(${falaX}px, ${falaY}px, 0)` }}>
            <span ref={balao} key={fala} className={`obra-fala ${falaEmbaixo ? 'embaixo' : ''}`}>{fala}</span>
          </span>
        )}
      </div>
      <button type="button" className="obra-pular" onClick={() => pular.current()} title={tx('Pular a animação (Esc)')}>
        {tx('Pular')} <Icone nome="dir" tamanho={14} />
      </button>
    </>
  )
}

/**
 * O Kairo de obra: a bolinha de sempre com dois bracinhos macios (mãozinhas brancas) e o que cada jeito pede: óculos e
 * notebook (as mãos no teclado, digitando); lápis; capacete e martelo; chapéu de jornal e rolo de tinta; chapéu de mago e
 * varinha. Lendo, segura uma lupa. Cada modo mexe os braços de um jeito (voando, balançam; nas contas, batucam; trabalhando,
 * a ferramenta vai e vem; acenando, tchau; na festa, os dois sobem) e os efeitos são de uma vez só (pulinho, pirueta, suor,
 * a lâmpada da ideia, susto, reverência, cócegas). Feliz, fica corado; os olhos seguem o mouse quando não está trabalhando.
 */
export function KairoConstrutor({ modo, estilo, tamanho, careta, efeito, respingo }: {
  modo: Modo
  estilo: EstiloDaObra
  tamanho: number
  careta?: Careta | null
  efeito?: { nome: Efeito; n: number } | null
  respingo?: boolean
}) {
  const humor = modo === 'festa' ? 'comemorando' : modo === 'contas' ? 'pensando' : 'feliz'
  // trabalhando ou lendo, ele olha para o que faz
  const olhar: [number, number] | null = modo === 'trabalha'
    ? (estilo === 'codigo' ? [0, 6] : estilo === 'magia' ? [6, -4] : estilo === 'tijolos' ? [-6, 2] : [5, 4])
    : modo === 'le' ? [6, 3] : modo === 'voa' ? [4, 0] : null
  const corado = modo === 'festa' || careta === 'feliz' || careta === 'comemorando' || careta === 'piscadela'
  const digitando = estilo === 'codigo' && (modo === 'trabalha' || modo === 'contas')
  return (
    <span className={`kairo-construtor modo-${modo} estilo-${estilo} ${digitando ? 'digitando' : ''} ${corado ? 'corado' : ''}`}
      style={{ '--kt': `${tamanho}px` } as CSSProperties}>
      <i className="kc-sombra" />
      <span key={efeito?.n ?? 0} className={`kc-efeito ${efeito ? `ef-${efeito.nome}` : ''}`}>
        {/* o desenho vai de 0 a 180; a bolinha ocupa de 40 a 140 (os ombros ficam escondidos atrás dela) */}
        <svg className="kc-bracos" viewBox="0 0 180 180">
          <g className="kc-braco kc-esq">
            <path d="M52 104 Q34 118 18 106" />
            <circle cx="18" cy="106" r="10" />
          </g>
          <g className="kc-braco kc-dir">
            <path d="M128 104 Q146 118 162 106" />
            <g className="kc-ferramenta">
              {modo === 'le' ? (
                <g className="kc-lupa">
                  <path d="M162 106 L168 90" className="cabo" />
                  <circle cx="172" cy="78" r="14" className="vidro" />
                  <path d="M164 72 a10 10 0 0 1 8 -6" className="brilho" />
                </g>
              ) : (
                <>
                  {estilo === 'lapis' && (
                    <g className="kc-lapis">
                      <rect x="157" y="106" width="10" height="26" rx="2" />
                      <path d="M157 131 L162 143 L167 131 Z" />
                    </g>
                  )}
                  {estilo === 'tijolos' && (
                    <g className="kc-martelo">
                      <rect x="158" y="72" width="8" height="40" rx="3" className="cabo" />
                      <rect x="144" y="62" width="36" height="15" rx="3" className="cabeca" />
                    </g>
                  )}
                  {estilo === 'magia' && (
                    <g className="kc-varinha">
                      <path d="M160 110 L178 70" />
                      <path className="ponta" d="M178 58 L181 66 L189 67 L183 72 L185 80 L178 76 L171 80 L173 72 L167 67 L175 66 Z" />
                    </g>
                  )}
                  {estilo === 'rolo' && (
                    <g className="kc-rolo">
                      <path d="M162 106 L162 92 L176 92 L176 76" className="cabo" />
                      <rect x="168" y="38" width="16" height="40" rx="7" className="rolo" />
                    </g>
                  )}
                </>
              )}
            </g>
            <circle cx="162" cy="106" r="10" />
          </g>
        </svg>
        <Kairo humor={humor} careta={careta} olhar={olhar} tamanho={tamanho} vivo={modo !== 'trabalha'} segue={modo !== 'trabalha' && modo !== 'le'} />
        {/* o que fica na frente dele: bochechas, respingo, o chapéu de cada jeito e, no código, os óculos e o notebook */}
        <svg className="kc-frente" viewBox="0 0 180 180">
          <g className="kc-bochechas">
            <ellipse cx="66" cy="106" rx="8" ry="4.5" />
            <ellipse cx="114" cy="106" rx="8" ry="4.5" />
          </g>
          {respingo && <path className="kc-respingo" d="M112 116 q6 -6 10 0 q4 6 -2 9 q-7 3 -9 -3 z" />}
          {estilo === 'tijolos' && (
            <g className="kc-capacete">
              <path d="M54 64 Q54 30 90 28 Q126 30 126 64 Z" className="casco" />
              <rect x="86" y="28" width="8" height="34" rx="3" className="friso" />
              <rect x="44" y="58" width="92" height="9" rx="4.5" className="aba" />
            </g>
          )}
          {estilo === 'magia' && (
            <g className="kc-chapeu-mago">
              <path d="M60 60 L104 4 L120 60 Z" className="cone" />
              <ellipse cx="90" cy="60" rx="42" ry="8" className="aba" />
              <path d="M95 34 l2 5 5 .4 -4 3 1.4 5 -4.4 -2.8 -4.4 2.8 1.4 -5 -4 -3 5 -.4z" className="estrela" />
              <circle cx="104" cy="5" r="4" className="estrela" />
            </g>
          )}
          {estilo === 'rolo' && (
            <g className="kc-chapeu-jornal">
              <path d="M52 62 L90 20 L128 62 Z" className="papel" />
              <path d="M72 48 H108 M78 40 H102 M66 55 H114" className="letras" />
              <rect x="50" y="57" width="80" height="8" rx="2" className="faixa" />
            </g>
          )}
          {estilo === 'codigo' && (
            <>
              <g className="kc-oculos">
                <circle cx="80" cy="91" r="12" />
                <circle cx="100" cy="91" r="12" />
                <path d="M92 90 H88 M68 89 L52 84 M112 89 L128 84" className="haste" />
              </g>
              <g className="kc-notebook">
                <path d="M60 114 H120 L124 144 H56 Z" className="tampa" />
                <circle cx="90" cy="129" r="5" className="logo" />
                <path d="M36 144 H144 L154 154 H26 Z" className="base" />
                <path d="M44 148 H136" className="teclas" />
                <circle cx="66" cy="148" r="9" className="mao mao-esq" />
                <circle cx="114" cy="148" r="9" className="mao mao-dir" />
              </g>
            </>
          )}
        </svg>
        {modo === 'contas' && (
          <span className="kc-contas">
            {(estilo === 'codigo' ? ['{', '}', ';', '<', '/>'] : ['+', '%', '−', '=', '÷']).map((s, i) => <i key={i} style={{ '--i': i } as CSSProperties}>{s}</i>)}
          </span>
        )}
        {efeito?.nome === 'suor' && <i className="kc-suor" />}
        {efeito?.nome === 'ideia' && (
          <span className="kc-ideia">
            <svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z" /></svg>
          </span>
        )}
      </span>
    </span>
  )
}
