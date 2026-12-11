import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { infoCapitulo, jornadaDe, marcaDaFaseNova, type IdCapitulo, type Jornada, type LinhaAntesAgora, type ProjecaoDoMes, type ProjecaoSeisMeses } from '../lib/jornada'
import type { Analise as DadosAnalise } from '../lib/analise'
import { fmtValor, fmtMesAno, mesEAno, MESES_CURTO, MESES_NOME, noMeioDaFrase } from '../lib/format'
import { fmtCurto, useEmVista } from './analiseApoio'
import { Icone } from '../components/Icone'
import { Kairo } from '../components/Kairo'
import { tx } from '../lib/textos'
import './jornada.css'

/**
 * A jornada no Consultor (lib/jornada.ts): o capítulo da vida financeira em que a pessoa está, contado com os números dela.
 * Cada bloco aqui é um "cartão" solto na página (o roteiro de lib/jornada.ts decide a ordem), para o Kairo redesenhar um por
 * um como os outros. A abertura tem um desenho que sai da própria história da pessoa: a serra é a curva do fôlego dela mês a
 * mês, o morro da frente é a dívida, o sol sobe com o fôlego, e as estrelas e o relevo de fundo saem de uma semente da conta.
 * Duas pessoas nunca têm o mesmo desenho.
 */

export function useJornada(a: DadosAnalise) {
  return useMemo(() => jornadaDe(a), [a])
}

const nomeMes = (m: { mes: number }) => noMeioDaFrase(MESES_NOME[m.mes - 1])
const mm = (m: { ano: number; mes: number }) => `${m.ano}-${String(m.mes).padStart(2, '0')}`

// ---------- o desenho da abertura ----------

interface Ceu { ceu: [string, string, string]; serra: [string, string]; longe: string; frente: string; astro: string; lua?: boolean; chuva?: boolean; estrelas: number }
/** As cores de cada capítulo (o desenho tem cor própria, igual no tema claro e no escuro: é uma ilustração). */
const CEUS: Record<IdCapitulo, Ceu> = {
  'primeiros-passos': { ceu: ['#0b1022', '#1c2650', '#3b4c86'], serra: ['#2a3b6b', '#0e1530'], longe: '#24305a', frente: '#0b1128', astro: '#e6ecff', lua: true, estrelas: 46 },
  tempestade: { ceu: ['#0f1328', '#272650', '#4a2d54'], serra: ['#2f3a5e', '#141a2e'], longe: '#272c4c', frente: '#3b1e33', astro: '#c9d4ff', lua: true, chuva: true, estrelas: 6 },
  alerta: { ceu: ['#191d3a', '#5a3a5f', '#d9774b'], serra: ['#3d304d', '#1a1828'], longe: '#4a3650', frente: '#2a1a26', astro: '#ffb067', estrelas: 14 },
  virada: { ceu: ['#10234a', '#6c4aa8', '#ff9b6a'], serra: ['#1f7a7e', '#0f2a3a'], longe: '#4a3d7a', frente: '#2c2140', astro: '#ffd27a', estrelas: 22 },
  reconstrucao: { ceu: ['#0f2240', '#34508f', '#f0a86b'], serra: ['#2a5a74', '#122636'], longe: '#3a4f80', frente: '#1d1f36', astro: '#ffc48a', estrelas: 18 },
  base: { ceu: ['#0c3350', '#1f7aa8', '#8fd3c7'], serra: ['#1d8f7a', '#0d3b3a'], longe: '#2a6f8f', frente: '#0d2f33', astro: '#fff1b8', estrelas: 8 },
  crescimento: { ceu: ['#0d3a3a', '#2a9d72', '#f6d36b'], serra: ['#1f9a6a', '#0b3326'], longe: '#2f7f6a', frente: '#0b2a22', astro: '#ffe28a', estrelas: 6 },
  cruzeiro: { ceu: ['#0e2547', '#2e6db5', '#8ec5ff'], serra: ['#2b5d8f', '#10233d'], longe: '#3a6aa0', frente: '#0f1f38', astro: '#fff3c4', estrelas: 10 },
}

/** Um número da conta (sempre o mesmo para a mesma pessoa). */
function semente(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
/** Sorteio com semente (mulberry32): o mesmo desenho a cada visita. */
function sorteio(seed: number) {
  let t = seed
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}
/** Uma linha suave que passa por todos os pontos (Catmull-Rom em curvas de Bézier). */
function suave(p: [number, number][]) {
  if (p.length < 2) return ''
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], e = p[i + 2] ?? c
    const c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], c2 = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6]
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`
  }
  return d
}
/** Os buracos da série preenchidos pela reta entre os vizinhos (o desenho não tem dente). */
function preencher(xs: (number | null)[]): number[] | null {
  const tem = xs.map((x, i) => (x !== null ? i : -1)).filter((i) => i >= 0)
  if (!tem.length) return null
  return xs.map((x, i) => {
    if (x !== null) return x
    const antes = [...tem].reverse().find((k) => k < i), depois = tem.find((k) => k > i)
    if (antes === undefined) return xs[depois!]!
    if (depois === undefined) return xs[antes]!
    return xs[antes]! + ((xs[depois]! - xs[antes]!) * (i - antes)) / (depois - antes)
  })
}

const L = 1000, A = 320

export function Paisagem({ j, id }: { j: Jornada; id: string }) {
  const uid = useId().replace(/:/g, '')
  const cap = j.capitulo.id
  const c = CEUS[cap]
  const arte = useMemo(() => {
    const r = sorteio(semente(`${id}|${cap}`))
    // a serra: o fôlego de cada mês (com morrinhos sorteados entre um mês e outro, para o relevo ser só desta pessoa)
    const folego = preencher(j.curva.map((p) => p.folego)) ?? Array.from({ length: 6 }, () => 30 + r() * 30)
    const n = folego.length
    const xDe = (i: number) => (n === 1 ? L / 2 : (i / (n - 1)) * L)
    const yDe = (f: number) => A * 0.86 - (f / 100) * A * 0.5
    const serra: [number, number][] = []
    folego.forEach((f, i) => {
      serra.push([xDe(i), yDe(f)])
      if (i < n - 1) serra.push([(xDe(i) + xDe(i + 1)) / 2 + (r() - 0.5) * 18, (yDe(f) + yDe(folego[i + 1])) / 2 - 4 - r() * 16])
    })
    const ponta = serra[serra.length - 1]
    const serraD = `${suave([[-20, serra[0][1] + 6], ...serra, [L + 20, ponta[1] - 2]])} L${L + 20},${A} L-20,${A} Z`
    // ao fundo, uma serra só da semente
    const longe: [number, number][] = Array.from({ length: 9 }, (_, i) => [(i / 8) * (L + 80) - 40, A * (0.42 + r() * 0.2)])
    const longeD = `${suave(longe)} L${L + 40},${A} L-40,${A} Z`
    // na frente, a dívida: um morro escuro que encolhe quando ela cai
    const dividas = preencher(j.curva.map((p) => p.divida))
    const maxDiv = dividas ? Math.max(...dividas) : 0
    let frenteD: string | null = null
    if (dividas && maxDiv > 0) {
      // com morrinhos sorteados entre um mês e outro, como a serra (uma dívida parada não vira um bloco reto)
      const frente: [number, number][] = []
      dividas.forEach((d, i) => {
        frente.push([xDe(i), A - 8 - (d / maxDiv) * A * 0.2])
        if (i < n - 1) frente.push([(xDe(i) + xDe(i + 1)) / 2 + (r() - 0.5) * 20, A - 8 - (((d + dividas[i + 1]) / 2) / maxDiv) * A * 0.2 - 3 - r() * 12])
      })
      frenteD = `${suave([[-20, frente[0][1]], ...frente, [L + 20, frente[frente.length - 1][1]]])} L${L + 20},${A} L-20,${A} Z`
    }
    // o sol (ou a lua): mais alto quanto maior o fôlego de hoje; na virada, nasce sobre o mês em que tudo mudou
    const hoje = folego[n - 1]
    const iVirada = j.transicao ? j.curva.findIndex((p) => p.ano === j.transicao!.em.ano && p.mes === j.transicao!.em.mes) : -1
    const sx = cap === 'virada' && iVirada >= 0 ? Math.min(L * 0.9, xDe(iVirada) + L * 0.06) : L * (0.68 + r() * 0.2)
    const sy = A * 0.62 - (hoje / 100) * A * 0.44
    const raio = c.lua ? 18 + r() * 6 : 26 + (hoje / 100) * 20
    const estrelas = Array.from({ length: c.estrelas }, () => ({ x: r() * L, y: r() * A * 0.5, r: 0.6 + r() * 1.6, d: r() * 4 }))
    const chuva = c.chuva ? Array.from({ length: 34 }, () => ({ x: r() * (L + 120) - 60, y: r() * A * 0.7, h: 14 + r() * 18, d: r() * 1.2 })) : []
    const bandeira = iVirada >= 0 ? { x: xDe(iVirada), y: yDe(folego[iVirada]) } : null
    return { serraD, longeD, frenteD, sx, sy, raio, estrelas, chuva, bandeira, fim: { x: xDe(n - 1), y: yDe(hoje) } }
  }, [j, id, cap, c])

  return (
    <svg className="jn-paisagem" viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-ceu`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.ceu[0]} /><stop offset=".62" stopColor={c.ceu[1]} /><stop offset="1" stopColor={c.ceu[2]} />
        </linearGradient>
        <linearGradient id={`${uid}-serra`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.serra[0]} /><stop offset="1" stopColor={c.serra[1]} />
        </linearGradient>
        <radialGradient id={`${uid}-brilho`}>
          <stop offset="0" stopColor={c.astro} stopOpacity=".55" /><stop offset="1" stopColor={c.astro} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={L} height={A} fill={`url(#${uid}-ceu)`} />
      <g className="jn-estrelas">
        {arte.estrelas.map((e, i) => <circle key={i} cx={e.x} cy={e.y} r={e.r} style={{ '--d': `${e.d}s` } as CSSProperties} />)}
      </g>
      <g className="jn-astro" style={{ '--sobe': `${A * 0.35}px` } as CSSProperties}>
        <circle cx={arte.sx} cy={arte.sy} r={arte.raio * 3.2} fill={`url(#${uid}-brilho)`} />
        <circle cx={arte.sx} cy={arte.sy} r={arte.raio} fill={c.astro} />
        {c.lua && <circle cx={arte.sx + arte.raio * 0.45} cy={arte.sy - arte.raio * 0.2} r={arte.raio * 0.9} fill={c.ceu[1]} opacity=".9" />}
      </g>
      <path className="jn-longe" d={arte.longeD} fill={c.longe} />
      <path className="jn-serra" d={arte.serraD} fill={`url(#${uid}-serra)`} />
      {arte.frenteD && <path className="jn-frente" d={arte.frenteD} fill={c.frente} />}
      {arte.chuva.length > 0 && (
        <g className="jn-chuva">
          {arte.chuva.map((g, i) => <line key={i} x1={g.x} y1={g.y} x2={g.x - g.h * 0.3} y2={g.y + g.h} style={{ '--d': `${g.d}s` } as CSSProperties} />)}
        </g>
      )}
      {arte.bandeira && (
        <g className="jn-bandeira" transform={`translate(${arte.bandeira.x.toFixed(1)} ${arte.bandeira.y.toFixed(1)})`}>
          <line x1="0" y1="0" x2="0" y2="-46" />
          <path d="M0,-46 L26,-38 L0,-30 Z" fill={c.astro} />
        </g>
      )}
      <circle className="jn-agora" cx={arte.fim.x - 8} cy={arte.fim.y} r="6" fill={c.astro} />
    </svg>
  )
}

// ---------- a abertura ----------

export function AberturaDoCapitulo({ j, id }: { j: Jornada; id: string }) {
  const info = j.capitulo
  const t = j.transicao
  // quanto o fôlego de hoje subiu (ou caiu) desde antes da mudança
  const subiu = t && j.folego !== null ? j.folego - t.folegoAntes : null
  return (
    <section className={`cartao jn-abertura cap-${info.id}`} aria-labelledby="jn-abertura-titulo">
      <div className="jn-arte">
        <Paisagem j={j} id={id} />
        <span className="jn-selo-cap"><Icone nome={info.icone} tamanho={15} /> {tx('Capítulo {0}', j.numero)} · <b>{info.nome}</b></span>
        {j.folego !== null && (
          <span className="jn-folego" title={tx('De 0 a 100: o quanto o seu mês respira. Junta a sobra, o peso das dívidas, o que você guarda e os juros.')}>
            <small>{tx('Fôlego')}</small>
            <b>{j.folego}</b>
            {subiu !== null && Math.abs(subiu) >= 1 && <em className={subiu > 0 ? 'bom' : 'ruim'}><Icone nome={subiu > 0 ? 'sobe' : 'desce'} tamanho={11} /> {subiu > 0 ? `+${subiu}` : subiu}</em>}
          </span>
        )}
        {t && t.recente && <span className="jn-marco-arte"><Icone nome="bandeira" tamanho={13} /> {tx('Mudou em {0}', nomeMes(t.em))}</span>}
      </div>
      <div className="jn-abertura-texto">
        <h2 id="jn-abertura-titulo">{j.titulo}</h2>
        {j.narrativa.map((p, i) => <p key={i}>{p}</p>)}
        {t && (
          <div className="jn-caminho" aria-label={tx('De "{0}" para "{1}"', infoCapitulo(t.de).nome, infoCapitulo(t.para).nome)}>
            <span className={`jn-cap-chip cap-${t.de}`}><Icone nome={infoCapitulo(t.de).icone} tamanho={13} /> {infoCapitulo(t.de).nome}</span>
            <Icone nome="seta" tamanho={14} />
            <span className={`jn-cap-chip cap-${t.para} agora`}><Icone nome={infoCapitulo(t.para).icone} tamanho={13} /> {infoCapitulo(t.para).nome}</span>
          </div>
        )}
        <small className="jn-lido">
          {j.desde && j.historia.length > 1 ? tx('Neste capítulo desde {0}', fmtMesAno(j.desde.ano, j.desde.mes)) + ' · ' : ''}
          {j.mesesLidos === 1 ? tx('Lido em 1 mês da sua história') : tx('Lido em {0} meses da sua história', j.mesesLidos)}
        </small>
      </div>
    </section>
  )
}

// ---------- conquistas ----------

const TITULO_CONQUISTAS: Partial<Record<IdCapitulo, () => string>> = {
  virada: () => tx('Olha o que você fez'),
  tempestade: () => tx('O que já está a seu favor'),
  alerta: () => tx('O que continua a seu favor'),
}

/** Quantas conquistas de cara (as maiores: vêm ordenadas pela força); o resto em "Ver mais". */
const CONQUISTAS_NA_FRENTE = 3

export function Conquistas({ j }: { j: Jornada }) {
  const [ref, vivo] = useEmVista<HTMLElement>()
  const [todas, setTodas] = useState(false)
  const titulo = TITULO_CONQUISTAS[j.capitulo.id]?.() ?? tx('Suas conquistas')
  const vistas = todas ? j.conquistas : j.conquistas.slice(0, CONQUISTAS_NA_FRENTE)
  const resto = j.conquistas.length - vistas.length
  return (
    <section ref={ref} className={`cartao jn-conquistas cap-${j.capitulo.id} ${vivo ? 'vivo' : ''}`}>
      <header className="vis-cab"><h3><Icone nome="estrela" tamanho={17} /> {titulo}</h3></header>
      <ul className="jn-conq-lista">
        {vistas.map((x, i) => (
          <li key={x.id} className={i === 0 && vistas.length > 2 ? 'maior' : ''} style={{ '--i': i } as CSSProperties}>
            <span className="jn-conq-icone"><Icone nome={x.icone} tamanho={18} /></span>
            {/* um número que o título já diz ("Você quitou uma dívida") não se repete */}
            {/\D/.test(x.valor) && <span className="jn-conq-valor">{x.valor}</span>}
            <strong>{x.titulo}</strong>
            <small>{x.frase}</small>
          </li>
        ))}
      </ul>
      {resto > 0 && (
        <button className="link jn-conq-mais" onClick={() => setTodas(true)}>
          {resto === 1 ? tx('Ver mais 1 conquista') : tx('Ver mais {0} conquistas', resto)}
        </button>
      )}
    </section>
  )
}

// ---------- antes × agora ----------

function fmtLinha(l: LinhaAntesAgora, v: number) {
  return l.formato === 'pontos' ? String(Math.round(v)) : fmtValor(v)
}

export function AntesEAgora({ j }: { j: Jornada }) {
  const [ref, vivo] = useEmVista<HTMLElement>()
  const t = j.transicao!
  const linhas = j.antesEAgora ?? []
  return (
    <section ref={ref} className={`cartao jn-antes ${vivo ? 'vivo' : ''}`}>
      <header className="vis-cab">
        <h3><Icone nome="trocar" tamanho={17} /> {tx('Antes × agora')}</h3>
        <small className="jn-sub">{tx('Antes e depois de {0}', nomeMes(t.em))}</small>
      </header>
      <table className="jn-antes-tabela">
        <thead>
          <tr><th scope="col"><span className="jn-vh">{tx('O quê')}</span></th><th scope="col">{tx('Antes')}</th><th scope="col"><span className="jn-vh">{tx('para')}</span></th><th scope="col">{tx('Agora')}</th><th scope="col"><span className="jn-vh">{tx('Ficou')}</span></th></tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => {
            const mudou = Math.abs(l.agora - l.antes) > (l.formato === 'pontos' ? 0.5 : 0.009)
            const melhor = !mudou ? null : l.melhor === 'sobe' ? l.agora > l.antes : l.agora < l.antes
            return (
              <tr key={l.id} style={{ '--i': i } as CSSProperties} className={melhor === null ? 'igual' : melhor ? 'melhor' : 'pior'}>
                <th scope="row"><Icone nome={l.icone} tamanho={15} /> {l.rotulo}</th>
                <td className="jn-antes-v">{fmtLinha(l, l.antes)}</td>
                <td className="jn-antes-seta" aria-hidden="true"><Icone nome="seta" tamanho={13} /></td>
                <td className="jn-agora-v">{fmtLinha(l, l.agora)}</td>
                <td className="jn-antes-veredito">
                  {melhor === null ? <span>{tx('Igual')}</span> : melhor
                    ? <span><Icone nome="check" tamanho={12} /> {tx('Melhorou')}</span>
                    : <span><Icone nome="alerta" tamanho={12} /> {tx('Piorou')}</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

// ---------- o mês que vem ----------

function fonteDoMes(p: ProjecaoDoMes) {
  if (p.fonte === 'cenarios') return tx('Feito com {0} cenários do Cairo: a renda que costuma entrar, as contas marcadas e o seu dia a dia de verdade.', p.cenarios)
  if (p.fonte === 'cenarios-com-media') return tx('Feito com {0} cenários do Cairo e a renda dos seus últimos meses.', p.cenarios)
  return tx('Feito com a média dos seus últimos meses e as parcelas marcadas.')
}

export function ProximoMes({ j }: { j: Jornada }) {
  const [ref, vivo] = useEmVista<HTMLElement>()
  const p = j.proximoMes!
  const falta = p.sobra < 0
  const nome = MESES_NOME[p.mes - 1]
  return (
    <section ref={ref} className={`cartao jn-prox ${vivo ? 'vivo' : ''}`}>
      <header className="vis-cab">
        <h3><Icone nome="calendario" tamanho={17} /> {tx('Como deve ser {0}', noMeioDaFrase(nome))}</h3>
      </header>
      <div className="jn-conta" role="group" aria-label={tx('A conta do mês que vem')}>
        <div><small>{tx('Entra')}</small><b>{fmtValor(p.entra)}</b></div>
        <span className="jn-op" aria-hidden="true">−</span>
        <div><small>{tx('Contas e parcelas')}</small><b>{fmtValor(p.compromissos)}</b></div>
        <span className="jn-op" aria-hidden="true">−</span>
        <div><small>{tx('Dia a dia')}</small><b>{fmtValor(p.diaADia)}</b></div>
        <span className="jn-op" aria-hidden="true">=</span>
        <div className={`jn-resultado ${falta ? 'ruim' : 'bom'}`}><small>{falta ? tx('Falta') : tx('Sobra')}</small><b>{fmtValor(Math.abs(p.sobra))}</b></div>
      </div>
      {p.faixa && <FaixaDoMes p={p} />}
      {p.extraDividas > 0.5 && (
        <p className="jn-extra">
          <Icone nome="acordo" tamanho={15} />
          <span>{p.ficaComVoce >= 0
            ? tx('Você tem posto {0} a mais nas dívidas. Se continuar, ficam {1} com você.', fmtValor(p.extraDividas), fmtValor(p.ficaComVoce))
            : tx('Você tem posto {0} a mais nas dívidas. Se continuar, faltam {1}.', fmtValor(p.extraDividas), fmtValor(-p.ficaComVoce))}</span>
        </p>
      )}
      {p.mudancas.length > 0 && (
        <ul className="jn-mudancas">
          {p.mudancas.map((m, i) => <li key={i} className={m.tom}><Icone nome={m.icone} tamanho={14} /> {m.texto}</li>)}
        </ul>
      )}
      <small className="jn-fonte">{fonteDoMes(p)}</small>
    </section>
  )
}

/** Entre um mês puxado e um mês bom: a faixa, o ponto do meio e o zero. */
function FaixaDoMes({ p }: { p: ProjecaoDoMes }) {
  const [f0, f1] = p.faixa!
  const min = Math.min(f0, p.sobra, 0), max = Math.max(f1, p.sobra, 0)
  const folga = (max - min) * 0.08 || 1
  const de = min - folga, ate = max + folga
  const x = (v: number) => `${(((v - de) / (ate - de)) * 100).toFixed(2)}%`
  return (
    <div className="jn-faixa" role="img" aria-label={tx('Num mês puxado, {0}; num mês bom, {1}.', fmtValor(f0), fmtValor(f1))}>
      <div className="jn-faixa-trilho">
        {min < 0 && <i className="jn-faixa-zero" style={{ left: x(0) }} />}
        <i className="jn-faixa-banda" style={{ left: x(f0), width: `calc(${x(f1)} - ${x(f0)})` }} />
        <i className={`jn-faixa-ponto ${p.sobra < 0 ? 'ruim' : 'bom'}`} style={{ left: x(p.sobra) }} />
      </div>
      <div className="jn-faixa-rotulos">
        <span><small>{tx('Mês puxado')}</small> {fmtValor(f0)}</span>
        <span><small>{tx('Mês bom')}</small> {fmtValor(f1)}</span>
      </div>
    </div>
  )
}

// ---------- os próximos 6 meses ----------

function useLargura<T extends Element>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    setW(el.getBoundingClientRect().width)
    if (typeof ResizeObserver === 'undefined') return
    const o = new ResizeObserver(([e]) => setW(e.contentRect.width))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  return [ref, w] as const
}

export function SeisMeses({ j, hoje }: { j: Jornada; hoje: { ano: number; mes: number } }) {
  const [ref, vivo] = useEmVista<HTMLElement>()
  const s = j.seisMeses!
  return (
    <section ref={ref} className={`cartao jn-seis ${vivo ? 'vivo' : ''}`}>
      <header className="vis-cab">
        <h3><Icone nome="bussola" tamanho={17} /> {tx('Daqui a 6 meses')}</h3>
      </header>
      <p className="jn-seis-frase">{s.frase}</p>
      <GraficoSeisMeses s={s} hoje={hoje} />
      {s.marcos.length > 0 && (
        <ol className="jn-marcos">
          {s.marcos.map((m, i) => (
            <li key={m.id} className={m.tom} style={{ '--i': i } as CSSProperties}>
              <span className="jn-marco-quando">{fmtMesAno(m.ano, m.mes)}</span>
              <span className="jn-marco-icone"><Icone nome={m.icone} tamanho={14} /></span>
              <span>{m.titulo}</span>
            </li>
          ))}
        </ol>
      )}
      <small className="jn-fonte">
        {s.base.desdeAVirada
          ? tx('No ritmo dos {0} meses depois da mudança: entram {1}, saem {2} fora as dívidas e vão {3} para elas por mês.', s.base.meses, fmtValor(s.base.renda), fmtValor(s.base.gastos), fmtValor(s.base.paraDividas))
          : tx('No ritmo dos seus últimos {0} meses: entram {1}, saem {2} fora as dívidas e vão {3} para elas por mês.', s.base.meses, fmtValor(s.base.renda), fmtValor(s.base.gastos), fmtValor(s.base.paraDividas))}
        {' '}{tx('A faixa mostra o quanto os seus meses costumam variar.')}
      </small>
    </section>
  )
}

function GraficoSeisMeses({ s, hoje }: { s: ProjecaoSeisMeses; hoje: { ano: number; mes: number } }) {
  const [caixa, w] = useLargura<HTMLDivElement>()
  const [foco, setFoco] = useState<number | null>(null)
  const temDivida = s.dividaHoje !== null && s.dividaHoje > 0.5
  const nomeDinheiro = s.sabeGuardado ? tx('Guardado') : tx('Sobra somada')
  // o ponto de partida (hoje) e os 6 meses
  const pontos = [{ ...hoje, divida: s.dividaHoje, dinheiro: s.dinheiroHoje, faixa: [s.dinheiroHoje, s.dinheiroHoje] as [number, number], sobra: null as number | null }, ...s.pontos]
  const H = 200, topo = 18, base = 28, esq = 8, dir = 74
  const valores = pontos.flatMap((p) => [p.dinheiro, p.faixa[0], p.faixa[1], ...(temDivida && p.divida !== null ? [p.divida] : [])])
  const min = Math.min(0, ...valores), max = Math.max(1, ...valores)
  const largura = Math.max(260, w)
  const x = (i: number) => esq + (i / (pontos.length - 1)) * (largura - esq - dir)
  const y = (v: number) => topo + (1 - (v - min) / (max - min)) * (H - topo - base)
  const linha = (f: (p: (typeof pontos)[number]) => number | null) => pontos.map((p, i) => { const v = f(p); return v === null ? '' : `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}` }).join(' ')
  const banda = `${pontos.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.faixa[1]).toFixed(1)}`).join(' ')} ${[...pontos].reverse().map((p, k) => `L${x(pontos.length - 1 - k).toFixed(1)},${y(p.faixa[0]).toFixed(1)}`).join(' ')} Z`
  const ultimo = pontos[pontos.length - 1]
  const marcosNoMes = (p: { ano: number; mes: number }) => s.marcos.filter((m) => m.ano === p.ano && m.mes === p.mes)
  const mover = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    let melhor = 0
    pontos.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(melhor) - px)) melhor = i })
    setFoco(melhor)
  }
  const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') { setFoco((f) => Math.min(pontos.length - 1, (f ?? -1) + 1)); e.preventDefault() }
    if (e.key === 'ArrowLeft') { setFoco((f) => Math.max(0, (f ?? pontos.length) - 1)); e.preventDefault() }
  }
  const pf = foco !== null ? pontos[foco] : null
  return (
    <div className="jn-grafico">
      <ul className="jn-legenda">
        <li className="dinheiro"><i /> {nomeDinheiro}</li>
        {temDivida && <li className="divida"><i /> {tx('Dívidas')}</li>}
      </ul>
      <div ref={caixa} className="jn-grafico-caixa" tabIndex={0} onKeyDown={teclas} onBlur={() => setFoco(null)}
        role="img" aria-label={s.frase}>
        {w > 0 && (
          <svg width={largura} height={H} onPointerMove={mover} onPointerLeave={() => setFoco(null)}>
            {min < 0 && <line className="jn-g-zero" x1={esq} x2={largura - dir} y1={y(0)} y2={y(0)} />}
            {pontos.map((p, i) => marcosNoMes(p).length > 0 && <line key={`m${i}`} className="jn-g-marco" x1={x(i)} x2={x(i)} y1={topo - 6} y2={H - base} />)}
            <path className="jn-g-banda" d={banda} />
            {temDivida && <path className="jn-g-divida" d={linha((p) => p.divida)} />}
            <path className="jn-g-dinheiro" d={linha((p) => p.dinheiro)} pathLength={1} />
            {pontos.map((p, i) => marcosNoMes(p).length > 0 && (
              <circle key={`b${i}`} className="jn-g-marco-ponto" cx={x(i)} cy={topo - 6} r="4.5" />
            ))}
            {/* os nomes nas pontas das linhas (quando ficam longe um do outro) */}
            <text className="jn-g-fim dinheiro" x={x(pontos.length - 1) + 8} y={y(ultimo.dinheiro) + 4}>{fmtCurto(ultimo.dinheiro)}</text>
            {temDivida && ultimo.divida !== null && Math.abs(y(ultimo.divida) - y(ultimo.dinheiro)) > 14 && (
              <text className="jn-g-fim divida" x={x(pontos.length - 1) + 8} y={y(ultimo.divida) + 4}>{fmtCurto(ultimo.divida)}</text>
            )}
            {pontos.map((p, i) => (
              <text key={`x${i}`} className="jn-g-mes" x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === pontos.length - 1 ? 'end' : 'middle'}>
                {i === 0 ? tx('Hoje') : MESES_CURTO[p.mes - 1]}
              </text>
            ))}
            {foco !== null && (
              <g className="jn-g-foco">
                <line x1={x(foco)} x2={x(foco)} y1={topo} y2={H - base} />
                <circle cx={x(foco)} cy={y(pontos[foco].dinheiro)} r="5" className="dinheiro" />
                {temDivida && pontos[foco].divida !== null && <circle cx={x(foco)} cy={y(pontos[foco].divida!)} r="5" className="divida" />}
              </g>
            )}
          </svg>
        )}
        {pf && foco !== null && (
          <div className={`jn-g-dica ${x(foco) > largura / 2 ? 'esq' : ''}`} style={{ left: x(foco) }}>
            <b>{foco === 0 ? tx('Hoje') : mesEAno(pf.ano, pf.mes, true)}</b>
            <span><i className="dinheiro" /> {nomeDinheiro}: {fmtValor(pf.dinheiro)}</span>
            {temDivida && pf.divida !== null && <span><i className="divida" /> {tx('Dívidas')}: {fmtValor(pf.divida)}</span>}
            {pf.sobra !== null && <span>{pf.sobra >= 0 ? tx('Sobra no mês: {0}', fmtValor(pf.sobra)) : tx('Falta no mês: {0}', fmtValor(-pf.sobra))}</span>}
            {marcosNoMes(pf).map((m) => <span key={m.id} className="jn-g-dica-marco"><Icone nome={m.icone} tamanho={12} /> {m.titulo}</span>)}
          </div>
        )}
      </div>
      <details className="jn-tabela">
        <summary>{tx('Ver os números')}</summary>
        {/* numa tela estreita a tabela rola por dentro, sem empurrar a página */}
        <div className="jn-tabela-rolo">
          <table>
            <thead><tr><th scope="col">{tx('Mês')}</th><th scope="col">{nomeDinheiro}</th>{temDivida && <th scope="col">{tx('Dívidas')}</th>}<th scope="col">{tx('Sobra no mês')}</th></tr></thead>
            <tbody>
              {pontos.map((p, i) => (
                <tr key={i}>
                  <th scope="row">{i === 0 ? tx('Hoje') : fmtMesAno(p.ano, p.mes)}</th>
                  <td>{fmtValor(p.dinheiro)}</td>
                  {temDivida && <td>{p.divida !== null ? fmtValor(p.divida) : '—'}</td>}
                  <td>{p.sobra !== null ? fmtValor(p.sobra) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

// ---------- o próximo capítulo ----------

export function ProximoCapitulo({ j }: { j: Jornada }) {
  const [ref, vivo] = useEmVista<HTMLElement>()
  const p = j.proximo!
  const info = infoCapitulo(p.capitulo)
  const mesmo = p.capitulo === j.capitulo.id
  return (
    <section ref={ref} className={`cartao jn-proximo cap-${p.capitulo} ${vivo ? 'vivo' : ''}`}>
      <small className="jn-proximo-rot">{mesmo ? tx('Para seguir neste capítulo') : tx('O próximo capítulo')}</small>
      <h3><span className="jn-proximo-icone"><Icone nome={info.icone} tamanho={18} /></span> {info.nome}</h3>
      <p>{p.falta}</p>
      {p.progresso !== null && (
        <div className="jn-progresso" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.progresso * 100)} aria-label={tx('Quanto do caminho já foi feito')}>
          <i style={{ '--p': p.progresso } as CSSProperties} />
        </div>
      )}
      <div className="jn-proximo-pe">
        {p.progresso !== null && <span>{tx('{0}% do caminho', Math.round(p.progresso * 100))}</span>}
        {p.quando && <span><Icone nome="calendario" tamanho={13} /> {tx('No ritmo de agora: {0}', mesEAno(p.quando.ano, p.quando.mes))}</span>}
      </div>
    </section>
  )
}

// ---------- a história em capítulos ----------

export function HistoriaEmCapitulos({ j }: { j: Jornada }) {
  const [ref, vivo] = useEmVista<HTMLElement>()
  const pts = j.curva.map((p, i) => ({ i, f: p.folego })).filter((p) => p.f !== null) as { i: number; f: number }[]
  const n = j.curva.length
  const chave = (m: { ano: number; mes: number }) => m.ano * 12 + m.mes
  const total = Math.max(1, chave(j.curva[n - 1]) - chave(j.curva[0]) + 1)
  const linha = pts.length >= 2 ? pts.map((p, k) => `${k === 0 ? 'M' : 'L'}${((p.i / Math.max(1, n - 1)) * 100).toFixed(2)},${(40 - (p.f / 100) * 36).toFixed(2)}`).join(' ') : ''
  return (
    <section ref={ref} className={`cartao jn-historia ${vivo ? 'vivo' : ''}`}>
      <header className="vis-cab"><h3><Icone nome="historico" tamanho={17} /> {tx('Sua história até aqui')}</h3></header>
      {linha && (
        <svg className="jn-hist-curva" viewBox="0 0 100 42" preserveAspectRatio="none" aria-hidden="true">
          <path d={linha} vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <ol className="jn-hist-faixa">
        {j.historia.map((h, i) => {
          const meses = chave(h.ate) - chave(h.de) + 1
          const info = infoCapitulo(h.capitulo)
          return (
            <li key={i} className={`cap-${h.capitulo} ${i === j.historia.length - 1 ? 'agora' : ''}`} style={{ '--peso': meses / total, '--i': i } as CSSProperties}>
              <span className="jn-hist-nome"><Icone nome={info.icone} tamanho={13} /> {info.nome}</span>
              <small>{h.de.ano === h.ate.ano && h.de.mes === h.ate.mes ? fmtMesAno(h.de.ano, h.de.mes) : tx('{0} a {1}', fmtMesAno(h.de.ano, h.de.mes), fmtMesAno(h.ate.ano, h.ate.mes))}</small>
              <small>{tx('Fôlego {0}', h.folego)}</small>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

// ---------- a comemoração da fase nova ----------

/** A marca da fase nova (em perfil.dispensadas) e se ela merece a comemoração: mudou há pouco, para melhor. */
export function faseParaComemorar(j: Jornada): string | null {
  return marcaDaFaseNova({ id: j.capitulo.id, transicao: j.transicao })
}

const CORES_DO_CONFETE = ['#2ad4a0', '#4ea3ff', '#ffd27a', '#ff9b6a', '#8b7cf6', '#ff6b81']

export function CelebracaoDaFase({ j, aoFechar }: { j: Jornada; aoFechar: () => void }) {
  const botao = useRef<HTMLButtonElement>(null)
  const t = j.transicao!
  useEffect(() => {
    botao.current?.focus()
    const tecla = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') aoFechar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar])
  const confete = useMemo(() => {
    const r = sorteio(semente(mm(t.em)))
    return Array.from({ length: 28 }, (_, i) => ({ x: r() * 100, d: r() * 0.9, g: (r() - 0.5) * 540, c: CORES_DO_CONFETE[i % CORES_DO_CONFETE.length], w: 6 + r() * 6 }))
  }, [t.em])
  return (
    <div className="jn-festa-fundo" role="presentation" onClick={aoFechar}>
      <div className={`jn-festa cap-${j.capitulo.id}`} role="dialog" aria-modal="true" aria-labelledby="jn-festa-titulo" onClick={(e) => e.stopPropagation()}>
        <div className="jn-confete" aria-hidden="true">
          {confete.map((c, i) => <i key={i} style={{ left: `${c.x}%`, '--d': `${c.d}s`, '--g': `${c.g}deg`, background: c.c, width: c.w, height: c.w * 0.45 } as CSSProperties} />)}
        </div>
        <Kairo humor="comemorando" tamanho={84} vivo />
        <small className="jn-festa-rot">{tx('Capítulo {0}', j.numero)}</small>
        <h2 id="jn-festa-titulo">{tx('Você entrou numa nova fase')}</h2>
        <p>{tx('De "{0}" para "{1}". Percebi a mudança nos seus números de {2} para cá.', infoCapitulo(t.de).nome, infoCapitulo(t.para).nome, nomeMes(t.em))}</p>
        {j.conquistas.length > 0 && (
          <ul className="jn-festa-lista">
            {j.conquistas.slice(0, 3).map((x, i) => (
              <li key={x.id} style={{ '--i': i } as CSSProperties}><Icone nome={x.icone} tamanho={16} /> <span>{x.titulo}</span>{/\D/.test(x.valor) && <b>{x.valor}</b>}</li>
            ))}
          </ul>
        )}
        {j.seisMeses?.frase && <p className="jn-festa-futuro">{j.seisMeses.frase}</p>}
        <button ref={botao} className="btn primario" onClick={aoFechar}>{tx('Ver a minha tela nova')}</button>
      </div>
    </div>
  )
}
