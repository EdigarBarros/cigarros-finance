import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as EventoDoPonteiro, type ReactNode } from 'react'
import { Icone } from '../components/Icone'
import { Kairo, type Careta } from '../components/Kairo'
import { fatosDoAno, roteiroDoAno, sementeDoAno, type Cena, type EntradaDoAno, type RoteiroDoAno } from '../lib/analiseDoAno'
import { fmtValor, LOCAL_DAS_DATAS } from '../lib/format'
import type { Firmeza } from '../lib/sinais'
import { useMovimento } from '../lib/tema'
import { tx } from '../lib/textos'
import './analise-do-ano.css'

/*
 * A Análise do ano (lib/analiseDoAno.ts conta o que entra): uma tela cheia, só dela. O Kairo chega girando por um túnel de
 * anéis, a câmera mergulha e, cena a cena, como stories, ele conta o ano da pessoa: cada fato tem um desenho em 3D feito só
 * com CSS (barras que crescem, planetas das categorias em órbita, pilhas de fichas, o presente da maior compra que se abre,
 * a montanha da dívida com a bandeira no mês do salto, a cidade dos meses, a carta do "filme do ano", a estrada para o ano
 * que vem e a constelação final). A paleta, a câmera, as estrelas do fundo, a forma de cada desenho e as frases saem da
 * semente da pessoa: duas análises nunca são iguais, e a mesma pessoa, ao ver de novo, ouve outras frases.
 *
 * Tocar à direita (ou deslizar) avança, à esquerda volta, segurar pausa, Esc fecha; no teclado, as setas e o espaço.
 * Com "Animações reduzidas", nada se mexe: as cenas ficam no desenho final e só mudam quando a pessoa toca.
 */

export interface PropsAnaliseDoAno {
  entrada: EntradaDoAno
  idUsuario: string
  firmeza: Firmeza
  nome: string
  aoFechar: () => void
}

const CHEGADA = 2700
/** Quanto tempo cada cena fica, pelo tamanho do texto. */
const duracao = (c: Cena) => Math.min(12000, Math.max(6500, 4800 + (c.titulo.length + c.fala.length + (c.detalhe?.length ?? 0)) * 42))
const inteiro = new Intl.NumberFormat(LOCAL_DAS_DATAS, { maximumFractionDigits: 0 })

/** Quantas vezes a pessoa já viu a análise deste ano (no aparelho): as frases mudam a cada vez. */
const chaveDaVez = (id: string, ano: number) => `opuscash:analise-do-ano:${id}:${ano}`
function lerVez(id: string, ano: number) {
  try { return Number(localStorage.getItem(chaveDaVez(id, ano))) || 0 } catch { return 0 }
}
function gravarVez(id: string, ano: number, n: number) {
  try { localStorage.setItem(chaveDaVez(id, ano), String(n)) } catch { /* sem espaço: só não lembra */ }
}

/** Sorteio repetível (mulberry32): a mesma semente desenha sempre o mesmo céu. */
function sorteio(semente: number) {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function AnaliseDoAno({ entrada, idUsuario, firmeza, nome, aoFechar }: PropsAnaliseDoAno) {
  const parado = useMovimento() === 'reduzido'
  const fatos = useMemo(() => fatosDoAno(entrada), [entrada])
  const semente = useMemo(() => sementeDoAno(idUsuario, fatos), [idUsuario, fatos])
  const [vez, setVez] = useState(() => lerVez(idUsuario, fatos.ano))
  const contou = useRef(false)
  useEffect(() => {
    if (contou.current) return
    contou.current = true
    gravarVez(idUsuario, fatos.ano, vez + 1)
  }, [idUsuario, fatos.ano, vez])
  const r = useMemo(() => roteiroDoAno(fatos, { firmeza, semente, vez, nome }), [fatos, firmeza, semente, vez, nome])

  const [chegando, setChegando] = useState(!parado)
  const [i, setI] = useState(0)
  const [pausa, setPausa] = useState(false)
  const [volta, setVolta] = useState(false)
  const fechar = useRef<HTMLButtonElement>(null)
  const mundo = useRef<HTMLDivElement>(null)
  const cena = r.cenas[Math.min(i, r.cenas.length - 1)]
  const ultima = i === r.cenas.length - 1

  const ir = (n: number) => {
    if (n < 0 || n >= r.cenas.length) return
    setVolta(n < i)
    setI(n)
  }
  const proxima = () => ir(i + 1)
  const anterior = () => ir(i - 1)
  const deNovo = () => {
    gravarVez(idUsuario, fatos.ano, vez + 2)
    setVez(vez + 1)
    setVolta(false)
    setI(0)
    setPausa(false)
  }

  // a chegada: o Kairo atravessa o túnel e a primeira cena aparece
  useEffect(() => {
    if (!chegando) return
    const t = window.setTimeout(() => setChegando(false), CHEGADA)
    return () => window.clearTimeout(t)
  }, [chegando])

  // a tela é só dela: sem rolar o que está atrás, o foco no fechar e, ao sair, de volta onde estava
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    const rolagem = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    fechar.current?.focus()
    return () => { document.body.style.overflow = rolagem; antes?.focus?.() }
  }, [])

  // teclado: setas, espaço e Esc (a escuta é refeita a cada cena, com a cena atual)
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); aoFechar() }
      else if (chegando) return
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (i < r.cenas.length - 1) { setVolta(false); setI(i + 1) } }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (i > 0) { setVolta(true); setI(i - 1) } }
      else if (e.key === ' ' && !(e.target as HTMLElement)?.closest?.('button')) { e.preventDefault(); setPausa((p) => !p) }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [i, chegando, r.cenas.length, aoFechar])

  // tocar, deslizar e segurar
  const toque = useRef<{ x: number; y: number; segurou: boolean; timer: number } | null>(null)
  const aoApertar = (e: EventoDoPonteiro<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return
    const timer = window.setTimeout(() => { if (toque.current) { toque.current.segurou = true; setPausa(true) } }, 260)
    toque.current = { x: e.clientX, y: e.clientY, segurou: false, timer }
  }
  const aoSoltar = (e: EventoDoPonteiro<HTMLDivElement>) => {
    const t = toque.current
    toque.current = null
    if (!t) return
    window.clearTimeout(t.timer)
    if (t.segurou) { setPausa(false); return }
    if (chegando) { setChegando(false); return }
    const dx = e.clientX - t.x, dy = e.clientY - t.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? proxima() : anterior()
    if (Math.abs(dy) > 50) return
    const largura = (e.currentTarget as HTMLElement).clientWidth || window.innerWidth
    if (e.clientX < largura * 0.3) anterior()
    else proxima()
  }
  // a câmera acompanha o ponteiro (no computador): o mundo inclina de leve, sem redesenhar a tela
  const aoMover = (e: EventoDoPonteiro<HTMLDivElement>) => {
    if (parado || e.pointerType !== 'mouse' || !mundo.current) return
    const x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5
    mundo.current.style.setProperty('--px', `${(x * 10).toFixed(2)}deg`)
    mundo.current.style.setProperty('--py', `${(-y * 8).toFixed(2)}deg`)
  }

  const estilo = {
    '--a': r.paleta.a, '--b': r.paleta.b, '--c': r.paleta.c, '--ad-fundo': r.paleta.fundo,
    '--giro': `${r.giro}deg`, '--angulo': `${r.angulo}deg`, '--volta': `${i * 9 + r.angulo}deg`,
  } as CSSProperties

  return (
    <div className={`ad ${parado ? 'parado' : ''} ${chegando ? 'chegando' : ''} ${pausa ? 'pausado' : ''}`} style={estilo}
      role="dialog" aria-modal="true" aria-label={tx('Análise de {0}', r.ano)}
      onPointerDown={aoApertar} onPointerUp={aoSoltar} onPointerCancel={() => { toque.current = null; setPausa(false) }} onPointerMove={aoMover}
      onContextMenu={(e) => e.preventDefault()}>
      <Ceu semente={r.semente} rapido={chegando} />

      <header className="ad-topo">
        <div className="ad-progresso" aria-hidden="true">
          {r.cenas.map((c, k) => (
            <span key={c.id} className={k < i ? 'cheia' : k === i && !chegando ? 'agora' : ''}>
              {k === i && !chegando && (
                <i key={`${i}-${vez}`} style={{ animationDuration: `${duracao(c)}ms` }}
                  onAnimationEnd={() => { if (!ultima && !parado) proxima() }} />
              )}
            </span>
          ))}
        </div>
        <div className="ad-botoes">
          {!chegando && !parado && (
            <button className="ad-botao" onClick={() => setPausa(!pausa)} aria-label={pausa ? tx('Continuar') : tx('Pausar')}>
              <span className={pausa ? 'ad-icone-tocar' : 'ad-icone-pausa'} />
            </button>
          )}
          <button ref={fechar} className="ad-botao" onClick={aoFechar} aria-label={tx('Fechar')}><Icone nome="fechar" tamanho={18} /></button>
        </div>
      </header>

      {chegando ? (
        <Chegada ano={r.ano} />
      ) : (
        <div className="ad-mundo" ref={mundo}>
          <div className="ad-camera">
            <section key={`${i}-${vez}`} className={`ad-cena cena-${cena.visual} v${cena.variante} t-${cena.tom} ${volta ? 'volta' : ''}`}>
              <p className="ad-rotulo">{cena.rotulo}</p>
              <div className="ad-visual" aria-hidden="true"><Desenho c={cena} r={r} /></div>
              <div className="ad-texto">
                {cena.numero && <Numero n={cena.numero} parado={parado} />}
                <h2 className="ad-titulo">{cena.titulo}</h2>
                {cena.detalhe && <p className="ad-detalhe">{cena.detalhe}</p>}
              </div>
              <div className={`ad-narrador t-${cena.tom}`}>
                <span className="ad-narrador-kairo"><Kairo careta={cena.cara as Careta} tamanho={56} vivo={!parado} /></span>
                <p className="ad-fala">{cena.fala}</p>
              </div>
              {ultima && (
                <div className="ad-fim-acoes">
                  <button className="ad-acao" onClick={deNovo}><Icone nome="atualizar" tamanho={17} /> {tx('Ver de novo')}</button>
                  <button className="ad-acao primaria" onClick={aoFechar}><Icone nome="check" tamanho={17} /> {tx('Fechar')}</button>
                </div>
              )}
            </section>
          </div>
          <button className="ad-seta esq" onClick={anterior} disabled={i === 0} aria-label={tx('Anterior')}><Icone nome="esq" tamanho={22} /></button>
          <button className="ad-seta dir" onClick={proxima} disabled={ultima} aria-label={tx('Próxima')}><Icone nome="dir" tamanho={22} /></button>
        </div>
      )}
      {pausa && <p className="ad-pausa">{tx('Pausado')}</p>}
      {/* para quem usa leitor de tela: o que a cena diz */}
      <p className="ad-leitor" aria-live="polite">{chegando ? '' : `${cena.rotulo}. ${cena.titulo} ${cena.detalhe ?? ''} ${cena.fala}`}</p>
    </div>
  )
}

/** O fundo: estrelas que vêm na direção de quem olha (na chegada, em velocidade de dobra). Cada pessoa tem o seu céu. */
function Ceu({ semente, rapido }: { semente: number; rapido: boolean }) {
  const estrelas = useMemo(() => {
    const s = sorteio(semente ^ 0x5bd1e995)
    return Array.from({ length: 42 }, () => ({ x: (s() - 0.5) * 140, y: (s() - 0.5) * 140, atraso: -s() * 9, tam: 1 + s() * 2.4, cor: Math.floor(s() * 3) }))
  }, [semente])
  return (
    <div className={`ad-ceu ${rapido ? 'rapido' : ''}`} aria-hidden="true">
      <span className="ad-nebulosa" />
      {estrelas.map((e, k) => (
        <i key={k} className={`ad-estrela c${e.cor}`} style={{ '--x': `${e.x}vmax`, '--y': `${e.y}vmax`, '--atraso': `${e.atraso}s`, '--tam': `${e.tam}px` } as CSSProperties} />
      ))}
    </div>
  )
}

/** A chegada: os anéis do túnel vêm para a frente, o Kairo gira duas vezes e atravessa a tela. */
function Chegada({ ano }: { ano: number }) {
  return (
    <div className="ad-chegada">
      <div className="ad-tunel" aria-hidden="true">
        {Array.from({ length: 7 }, (_, k) => <i key={k} style={{ '--k': k } as CSSProperties} />)}
      </div>
      <div className="ad-kairo-giro"><Kairo careta="comemorando" tamanho={120} /></div>
      <p className="ad-chegada-texto">{tx('Abrindo o seu {0}…', ano)}</p>
      <span className="ad-clarao" aria-hidden="true" />
    </div>
  )
}

/** O número grande conta de zero até o valor. */
function Numero({ n, parado }: { n: NonNullable<Cena['numero']>; parado: boolean }) {
  const [contado, setV] = useState(0)
  useEffect(() => {
    if (parado) return
    let quadro = 0
    const inicio = performance.now() + 450
    const passo = (agora: number) => {
      const t = Math.min(1, Math.max(0, (agora - inicio) / 1500))
      setV(n.valor * (1 - Math.pow(1 - t, 3)))
      if (t < 1) quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [n.valor, parado])
  const v = parado ? n.valor : contado
  const texto = n.tipo === 'moeda' ? fmtValor(v) : n.tipo === 'pct' ? `${Math.round(v * 100)}%` : inteiro.format(Math.round(v))
  return <p className="ad-numero">{texto}</p>
}

// ---------- os desenhos ----------

/** Uma caixa em 3D (6 faces) de largura, altura e profundidade em px. */
function Cubo({ w, h, d, cor, className = '', children }: { w: number; h: number; d: number; cor?: string; className?: string; children?: ReactNode }) {
  return (
    <div className={`ad-cubo ${className}`} style={{ '--w': `${w}px`, '--h': `${h}px`, '--d': `${d}px`, ...(cor ? { '--cor': cor } : {}) } as CSSProperties}>
      <i className="f-frente">{children}</i><i className="f-tras" /><i className="f-dir" /><i className="f-esq" /><i className="f-topo" /><i className="f-base" />
    </div>
  )
}

function Desenho({ c, r }: { c: Cena; r: RoteiroDoAno }) {
  switch (c.visual) {
    case 'portal': return <Portal ano={r.ano} />
    case 'moedas': return <TresPilhas dados={c.dados} />
    case 'colunas': return <Barras dados={c.dados} jeito="sobra" />
    case 'montanha': return <Barras dados={c.dados} jeito="montanha" />
    case 'foguete': return <Barras dados={c.dados} jeito="sobe" />
    case 'queda': return <Barras dados={c.dados} jeito="desce" />
    case 'pico': return <Barras dados={c.dados} jeito="pico" />
    case 'orbita': return <Orbita dados={c.dados} />
    case 'pilha': return <Pilha n={c.numero ? Math.min(22, 7 + Math.round(Math.log10(Math.max(10, c.numero.valor)) * 3)) : 12} />
    case 'presente': return <Presente />
    case 'semana': return <Semana dados={c.dados} />
    case 'trofeu': return <Trofeu dados={c.dados} semente={r.semente} />
    case 'cartao': return <CartaoDeCredito codigo={r.codigo} />
    case 'cofre': return <Cofre />
    case 'alvo': return <Alvo />
    case 'balao': return <Baloes dados={c.dados} semente={r.semente} />
    case 'calendario': return <Cidade dados={c.dados} />
    case 'carta': return <Carta icone={r.arquetipo.icone} ano={r.ano} />
    case 'estrada': return <Estrada ano={r.ano + 1} />
    case 'constelacao': return <Constelacao dados={c.dados} semente={r.semente} />
  }
}

function Portal({ ano }: { ano: number }) {
  return (
    <div className="ad-portal">
      <i className="ad-aro a1" /><i className="ad-aro a2" /><i className="ad-aro a3" />
      <b className="ad-ano" data-ano={ano}>{ano}</b>
    </div>
  )
}

/** Barras em 3D: o mês a mês (azul para cima, vermelho para baixo), a montanha da dívida e o antes e depois. */
function Barras({ dados, jeito }: { dados: Cena['dados']; jeito: 'sobra' | 'montanha' | 'sobe' | 'desce' | 'pico' }) {
  const max = Math.max(1, ...dados.map((d) => Math.abs(d.valor)))
  const n = dados.length
  const largura = n > 7 ? 17 : 46
  const passo = n > 7 ? 25 : 96
  const temNegativo = dados.some((d) => d.valor < 0)
  const alto = temNegativo ? 104 : 150
  return (
    <div className={`ad-barras j-${jeito} ${temNegativo ? 'com-neg' : ''}`}>
      <span className="ad-chao" />
      {dados.map((d, k) => {
        const h = Math.max(3, (Math.abs(d.valor) / max) * alto)
        const neg = d.valor < 0
        return (
          <div key={k} className={`ad-barra ${neg ? 'neg' : ''} ${d.destaque ? 'destaque' : ''}`}
            style={{ '--x': `${(k - (n - 1) / 2) * passo}px`, '--atraso': `${180 + k * 70}ms`, '--alto': `${h}px`, '--frac': Math.abs(d.valor) / max } as CSSProperties}>
            <div className="ad-barra-corpo"><Cubo w={largura} h={h} d={largura} /></div>
            <span className="ad-barra-rot">{d.rotulo}</span>
            {d.destaque && (jeito === 'montanha' || jeito === 'pico') && <span className="ad-bandeira"><Icone nome={jeito === 'pico' ? 'alerta' : 'bandeira'} tamanho={22} /></span>}
          </div>
        )
      })}
      {(jeito === 'sobe' || jeito === 'desce') && <span className="ad-seta3d"><Icone nome={jeito === 'sobe' ? 'sobe' : 'desce'} tamanho={34} /></span>}
    </div>
  )
}

/** As categorias: a campeã no meio, as outras em órbita (o tamanho do planeta é o gasto) e, embaixo, quem é quem. */
const COR_DO_PLANETA = ['a', 'b', 'c']
function Orbita({ dados }: { dados: Cena['dados'] }) {
  const [sol, ...outros] = dados
  const max = sol?.valor || 1
  return (
    <>
      <div className="ad-orbita">
        <div className="ad-anel">
          {outros.map((d, k) => (
            <div key={k} className="ad-braco" style={{ '--ang': `${(k * 360) / Math.max(1, outros.length)}deg` } as CSSProperties}>
              <span className="ad-planeta" style={{ '--tam': `${20 + Math.sqrt(d.valor / max) * 34}px`, '--cor-p': `var(--${COR_DO_PLANETA[k % 3]})` } as CSSProperties} />
            </div>
          ))}
        </div>
        {sol && <div className="ad-sol"><span>{sol.rotulo}</span></div>}
      </div>
      <div className="ad-legenda">
        {outros.map((d, k) => <span key={k} style={{ '--cor-p': `var(--${COR_DO_PLANETA[k % 3]})`, '--k': k } as CSSProperties}><i />{d.rotulo}</span>)}
      </div>
    </>
  )
}

/** Uma pilha de fichas que caem uma a uma. */
function Pilha({ n, cor }: { n: number; cor?: string }) {
  return (
    <div className="ad-pilha" style={cor ? ({ '--cor-m': cor } as CSSProperties) : undefined}>
      {Array.from({ length: n }, (_, k) => <i key={k} className="ad-ficha" style={{ '--k': k } as CSSProperties} />)}
    </div>
  )
}

function TresPilhas({ dados }: { dados: Cena['dados'] }) {
  const max = Math.max(1, ...dados.map((d) => d.valor))
  return (
    <div className="ad-tres">
      {dados.map((d, k) => (
        <div key={k} className={`ad-tres-col ${d.destaque ? 'destaque' : ''}`} style={{ '--col': k } as CSSProperties}>
          <Pilha n={Math.max(2, Math.round((d.valor / max) * 16))} cor={`var(--${['b', 'a', 'c'][k]})`} />
          <span>{d.rotulo}</span>
        </div>
      ))}
    </div>
  )
}

/** A maior compra: uma caixa de presente que se abre e deixa sair luz. */
function Presente() {
  return (
    <div className="ad-presente">
      <span className="ad-luz" />
      <div className="ad-gira">
        <div className="ad-caixa"><Cubo w={120} h={96} d={120} /></div>
        <div className="ad-tampa"><Cubo w={132} h={24} d={132} /></div>
      </div>
    </div>
  )
}

/** Os dias da semana num carrossel que para no dia mais caro. */
function Semana({ dados }: { dados: Cena['dados'] }) {
  const max = Math.max(1, ...dados.map((d) => d.valor))
  const alvo = Math.max(0, dados.findIndex((d) => d.destaque))
  return (
    <div className="ad-carrossel-palco">
      <div className="ad-carrossel" style={{ '--alvo': `${(-alvo * 360) / 7}deg` } as CSSProperties}>
        {dados.map((d, k) => (
          <div key={k} className={`ad-painel ${d.destaque ? 'destaque' : ''}`} style={{ '--k': k } as CSSProperties}>
            <span className="ad-painel-barra" style={{ '--parte': d.valor / max } as CSSProperties} />
            <b>{d.rotulo}</b>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Dívida quitada: a medalha gira e chove confete. */
function Trofeu({ dados, semente }: { dados: Cena['dados']; semente: number }) {
  const confete = useMemo(() => {
    const s = sorteio(semente ^ 0x27d4eb2f)
    return Array.from({ length: 26 }, () => ({ x: (s() - 0.5) * 320, atraso: s() * 1.6, giro: s() * 720, cor: Math.floor(s() * 3) }))
  }, [semente])
  return (
    <div className="ad-trofeu">
      {confete.map((c, k) => <i key={k} className={`ad-confete c${c.cor}`} style={{ '--x': `${c.x}px`, '--atraso': `${c.atraso}s`, '--giro': `${c.giro}deg` } as CSSProperties} />)}
      <div className="ad-medalha"><span className="ad-medalha-frente"><Icone nome="check" tamanho={54} /></span><span className="ad-medalha-verso"><Icone nome="estrela" tamanho={50} /></span></div>
      <div className="ad-fitas">{dados.slice(0, 3).map((d, k) => <span key={k} style={{ '--k': k } as CSSProperties}>{d.rotulo}</span>)}</div>
    </div>
  )
}

function CartaoDeCredito({ codigo }: { codigo: string }) {
  return (
    <div className="ad-cartao-palco">
      <div className="ad-cartao">
        <div className="ad-cartao-frente">
          <span className="ad-chip" />
          <Icone nome="cartao" tamanho={22} />
          <b>•••• {codigo.replace(/\W/g, '').slice(-4)}</b>
          <small>OpusCash</small>
        </div>
        <div className="ad-cartao-verso"><span className="ad-tarja" /></div>
      </div>
    </div>
  )
}

/** O que foi guardado: o cofre com o segredo girando e fichas caindo dentro. */
function Cofre() {
  return (
    <div className="ad-cofre">
      {[0, 1, 2].map((k) => <i key={k} className="ad-ficha-cai" style={{ '--k': k } as CSSProperties} />)}
      <div className="ad-cofre-corpo">
        <Cubo w={140} h={124} d={110}><span className="ad-segredo"><i /></span></Cubo>
      </div>
    </div>
  )
}

/** As metas: o alvo inclinado e o dardo que acerta o meio. */
function Alvo() {
  return (
    <div className="ad-alvo">
      <div className="ad-alvo-discos">{[0, 1, 2, 3].map((k) => <i key={k} style={{ '--k': k } as CSSProperties} />)}</div>
      <span className="ad-dardo" />
    </div>
  )
}

/** As promessas: balões no ar; os das promessas não cumpridas estouram. */
function Baloes({ dados, semente }: { dados: Cena['dados']; semente: number }) {
  const total = dados.reduce((t, d) => t + d.valor, 0) || 1
  const escala = Math.min(1, 12 / total)
  const baloes = useMemo(() => {
    const s = sorteio(semente ^ 0x1b873593)
    const lista: { tipo: number; x: number; y: number; z: number; atraso: number }[] = []
    dados.forEach((d, tipo) => {
      const n = d.valor > 0 ? Math.max(1, Math.round(d.valor * escala)) : 0
      for (let k = 0; k < n; k++) lista.push({ tipo, x: (s() - 0.5) * 260, y: (s() - 0.5) * 120, z: (s() - 0.5) * 220, atraso: s() * 0.8 })
    })
    return lista
  }, [dados, semente, escala])
  return (
    <div className="ad-baloes">
      {baloes.map((b, k) => (
        <i key={k} className={`ad-balao b${b.tipo}`} style={{ '--x': `${b.x}px`, '--y': `${b.y}px`, '--z': `${b.z}px`, '--atraso': `${b.atraso}s` } as CSSProperties} />
      ))}
    </div>
  )
}

/** A constância: os 12 meses como uma cidade; cada prédio cresce com os lançamentos do mês. */
function Cidade({ dados }: { dados: Cena['dados'] }) {
  const max = Math.max(1, ...dados.map((d) => d.valor))
  return (
    <div className="ad-cidade-palco">
      <div className="ad-cidade">
        {dados.map((d, k) => {
          const alto = 6 + (d.valor / max) * 92
          return (
            <div key={k} className={`ad-predio ${d.destaque ? 'destaque' : ''}`} style={{ '--col': k % 4, '--lin': Math.floor(k / 4), '--atraso': `${150 + k * 60}ms` } as CSSProperties}>
              <div className="ad-predio-corpo" style={{ '--alto': `${alto}px` } as CSSProperties}><Cubo w={40} h={40} d={alto} /></div>
              <span>{d.rotulo}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** O filme do ano: a carta vira e mostra o título. */
function Carta({ icone, ano }: { icone: string; ano: number }) {
  return (
    <div className="ad-carta-palco">
      <div className="ad-carta">
        <div className="ad-carta-verso"><Kairo careta="piscadela" tamanho={74} /></div>
        <div className="ad-carta-frente"><Icone nome={icone} tamanho={58} /><b>{ano}</b></div>
      </div>
    </div>
  )
}

/** Para o ano que vem: a estrada até a placa. */
function Estrada({ ano }: { ano: number }) {
  return (
    <div className="ad-estrada-palco">
      <div className="ad-estrada"><i className="ad-faixa" /></div>
      <span className="ad-placa">{ano}</span>
    </div>
  )
}

/** A constelação do fim: cada mês é uma estrela (maior quanto mais sobrou), num desenho que só esta pessoa tem. */
function Constelacao({ dados, semente }: { dados: Cena['dados']; semente: number }) {
  const max = Math.max(1, ...dados.map((d) => Math.abs(d.valor)))
  const pontos = useMemo(() => {
    const s = sorteio(semente ^ 0x85ebca6b)
    return dados.map((d, k) => {
      const ang = (k / dados.length) * Math.PI * 2 + (s() - 0.5) * 0.9
      const raio = 55 + s() * 70
      return { x: 160 + Math.cos(ang) * raio * 1.15, y: 130 + Math.sin(ang) * raio * 0.85, r: d.valor > 0 ? 2.5 + (d.valor / max) * 6.5 : 1.6, d }
    })
  }, [dados, semente, max])
  const caminho = pontos.map((p, k) => `${k ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  return (
    <div className="ad-constelacao">
      <svg viewBox="0 0 320 260">
        <path d={caminho} className="ad-linha" />
        {pontos.map((p, k) => (
          <g key={k} className={`ad-astro ${p.d.destaque ? 'destaque' : ''} ${p.d.valor < 0 ? 'neg' : ''}`} style={{ '--k': k } as CSSProperties}>
            <circle cx={p.x} cy={p.y} r={p.r * 2.6} className="ad-brilho" />
            <circle cx={p.x} cy={p.y} r={p.r} />
            <text x={p.x} y={p.y + p.r + 12}>{p.d.rotulo}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}
