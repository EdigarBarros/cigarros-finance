/**
 * A análise de um período (pedido do dono, 02/12/2026): a pessoa liga "Analisar período" no calendário de Lançamentos,
 * escolhe o primeiro e o último dia (tocando no calendário ou nos campos de data, que passam de um mês para o outro) e a
 * análise sai na hora: quanto entrou, quanto gastou (na conta e no cartão), o que sobrou, e o que o Kairo viu no período
 * (comparação com os dias de antes, para onde foi o dinheiro, maior gasto, dívidas feitas e pagas, empréstimos, o guardado,
 * o que ainda vai cair no cartão e os meses que parecem mal lançados).
 *
 * As contas saem de `lib/periodo.ts` (com a regra de cada lançamento do Cairo). Aqui só se escreve.
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as EventoDoPonteiro } from 'react'
import { Icone } from '../../components/Icone'
import { Kairo } from '../../components/Kairo'
import { Numero } from '../../components/Numero'
import { fmtDataCurta, fmtDataLonga, fmtValor, LOCAL_DAS_DATAS, MESES_NOME } from '../../lib/format'
import { GASTO_PEQUENO, diasNoPeriodo, somarDias, type AnaliseDoPeriodo, type MovimentoDoPeriodo } from '../../lib/periodo'
import { SEM_CATEGORIA } from '../../lib/categorias'
import { tx } from '../../lib/textos'
import { useMovimento } from '../../lib/tema'
import type { LeituraDoCairo } from '../../cairo'
import type { Humor } from '../../lib/kairo'
import './periodo.css'

interface Achado { id: string; icone: string; texto: string; tom?: 'bom' | 'ruim' | 'atencao' }

const pct = (n: number) => `${Math.round(n * 100)}%`
/** "2,3" vezes; de 10 para cima, sem casa ("36"). */
const vezes = (n: number) => (n >= 10 ? String(Math.round(n)) : n.toFixed(1).replace('.', ','))

export function AnaliseDoPeriodo({ a, escolhendoFim, ano, hoje, limites, cairo, aoMudar, aoFechar }: {
  a: AnaliseDoPeriodo
  /** A pessoa tocou no primeiro dia e ainda falta o último. */
  escolhendoFim: boolean
  /** O ano aberto (datas de outro ano levam o ano junto). */
  ano: number
  hoje: string
  limites: { min: string; max: string }
  /** A leitura do Cairo (qualidade dos meses e avisos de contagem); null se ele falhou. */
  cairo: LeituraDoCairo | null
  aoMudar: (p: { de: string; ate: string }) => void
  aoFechar: () => void
}) {
  const data = (iso: string) => (Number(iso.slice(0, 4)) === ano ? fmtDataLonga(iso) : `${fmtDataCurta(iso)} ${iso.slice(0, 4)}`)
  const umDia = a.de === a.ate
  const titulo = umDia ? data(a.de) : tx('De {0} a {1}', data(a.de), data(a.ate))
  const falta = a.resultado < 0
  const semNada = a.lancamentos === 0 && a.agendado.n === 0 && !a.dividas.novas.length

  // atalhos: só os que cabem no que o app tem carregado
  const inicioMes = `${hoje.slice(0, 8)}01`
  const mesPassado = new Date(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 2, 1)
  const iniPassado = `${mesPassado.getFullYear()}-${String(mesPassado.getMonth() + 1).padStart(2, '0')}-01`
  const atalhos = [
    { id: '7', nome: tx('Últimos 7 dias'), de: somarDias(hoje, -6), ate: hoje },
    { id: '30', nome: tx('Últimos 30 dias'), de: somarDias(hoje, -29), ate: hoje },
    { id: 'mes', nome: tx('Este mês'), de: inicioMes, ate: hoje },
    { id: 'passado', nome: tx('Mês passado'), de: iniPassado, ate: somarDias(inicioMes, -1) },
    { id: 'ano', nome: tx('Este ano'), de: `${hoje.slice(0, 4)}-01-01`, ate: hoje },
  ].filter((x) => x.de >= limites.min && x.ate <= limites.max)

  const achados = escolhendoFim || semNada ? [] : oQueOKairoViu(a, cairo, data)
  const topo = a.categorias.slice(0, 5)
  const maiorCat = topo[0]?.total ?? 0
  // a cara do Kairo acompanha o resultado do período
  const humor: Humor = escolhendoFim || a.ateContado === null || semNada ? 'pensando'
    : falta ? 'preocupado' : a.guardouDaRenda !== null && a.guardouDaRenda >= 0.2 ? 'comemorando' : a.resultado > 0 ? 'feliz' : 'calmo'
  // a chave refaz os desenhos (e as animações deles) quando o período muda
  const chave = `${a.de}:${a.ate}`
  // cada tamanho de período tem os seus quadros: o curto e o médio se comparam com o normal da pessoa; o médio e o longo
  // mostram os dias da semana; o longo, como cada mês terminou
  const meses = new Set(a.serie.map((d) => d.data.slice(0, 7))).size
  const paineis = escolhendoFim || semNada || a.ateContado === null ? [] : [
    ...(a.tamanho !== 'longo' && a.normal && a.normal.variavelPorDia > 0 && a.gastou > 0 ? ['normal' as const] : []),
    ...((a.tamanho === 'medio' && a.diasContados >= 14) || a.tamanho === 'longo' ? ['semana' as const] : []),
    ...(a.tamanho === 'longo' && meses >= 2 ? ['mes' as const] : []),
  ]

  return (
    <section className="cartao apd" aria-label={tx('Análise do período')}>
      <header className="apd-cab">
        <span className="apd-icone"><Kairo humor={humor} tamanho={40} vivo /></span>
        <span className="apd-titulo">
          <small>{tx('Análise do período')}</small>
          <strong>{titulo}</strong>
          <small>{a.dias === 1 ? tx('1 dia') : tx('{0} dias', a.dias)}{a.ateContado && a.ateContado < a.ate ? ' · ' + tx('contado até hoje') : ''}</small>
        </span>
        <button className="icone-btn" onClick={aoFechar} aria-label={tx('Fechar a análise')} title={tx('Fechar a análise')}><Icone nome="fechar" tamanho={16} /></button>
      </header>

      <div className="apd-datas">
        <label>
          <span>{tx('De')}</span>
          <input type="date" value={a.de} min={limites.min} max={limites.max} onChange={(e) => e.target.value && aoMudar({ de: e.target.value, ate: a.ate })} />
        </label>
        <label>
          <span>{tx('Até')}</span>
          <input type="date" value={a.ate} min={limites.min} max={limites.max} onChange={(e) => e.target.value && aoMudar({ de: a.de, ate: e.target.value })} />
        </label>
        <div className="apd-atalhos">
          {atalhos.map((x) => (
            <button key={x.id} type="button" className={`apd-atalho ${x.de === a.de && x.ate === a.ate ? 'ativo' : ''}`} onClick={() => aoMudar({ de: x.de, ate: x.ate })}>{x.nome}</button>
          ))}
        </div>
      </div>

      {escolhendoFim ? (
        <p className="apd-dica"><Icone nome="calendario" tamanho={16} /> {tx('Agora toque no último dia do período no calendário.')}</p>
      ) : a.ateContado === null ? (
        <p className="apd-dica"><Icone nome="relogio" tamanho={16} /> {a.agendado.n
          ? tx('Esse período ainda não chegou. Já está marcado: entra {0} e sai {1}.', fmtValor(a.agendado.entra), fmtValor(a.agendado.sai))
          : tx('Esse período ainda não chegou e não há nada marcado para ele.')}</p>
      ) : semNada ? (
        <p className="apd-dica"><Icone nome="info" tamanho={16} /> {tx('Nada lançado nesse período.')}</p>
      ) : (
        <>
          <div className="apd-topo">
            {(a.entrou > 0 || a.gastou > 0) && <Balanca key={chave} entrou={a.entrou} gastou={a.gastou} />}
            <div className="apd-numeros">
              <span className="apd-num entra">
                <small><Icone nome="receber" tamanho={14} /> {tx('Entrou')}</small>
                <b><Numero valor={a.entrou} formato={fmtValor} duracao={900} /></b>
              </span>
              <span className="apd-num sai">
                <small><Icone nome="enviar" tamanho={14} /> {tx('Gastou')}</small>
                <b><Numero valor={a.gastou} formato={fmtValor} duracao={900} /></b>
                {a.gastouNoCartao > 0 && (
                  <span className="apd-num-partes" role="img" aria-label={tx('{0} na conta · {1} no cartão', fmtValor(a.gastouNaConta), fmtValor(a.gastouNoCartao))}>
                    <i className="na-conta" style={{ flexGrow: a.gastouNaConta }} /><i className="no-cartao" style={{ flexGrow: a.gastouNoCartao }} />
                  </span>
                )}
                {a.gastouNoCartao > 0 && <em>{tx('{0} na conta · {1} no cartão', fmtValor(a.gastouNaConta), fmtValor(a.gastouNoCartao))}</em>}
              </span>
              <span className={`apd-num ${falta ? 'falta' : 'entra'} apd-resultado`}>
                <small><Icone nome={falta ? 'desce' : 'sobe'} tamanho={14} /> {falta ? tx('Faltou') : tx('Sobrou')}</small>
                <b><Numero valor={Math.abs(a.resultado)} formato={fmtValor} duracao={900} /></b>
                {a.guardouDaRenda !== null && !falta && a.resultado > 0 && (
                  <>
                    <span className="apd-num-medidor" role="img" aria-label={tx('{0} do que entrou', pct(a.guardouDaRenda))}><i style={{ '--p': Math.min(1, a.guardouDaRenda) } as CSSProperties} /></span>
                    <em>{tx('{0} do que entrou', pct(a.guardouDaRenda))}</em>
                  </>
                )}
              </span>
            </div>
          </div>

          {a.serie.length > 1 && (a.gastou > 0 || a.entrou > 0) && <GraficoDoPeriodo key={chave} a={a} data={data} />}

          {(topo.length > 0 || paineis.length > 0) && (
            <div className="apd-par">
              {topo.length > 0 && (
                <div className="apd-cats">
                  <h4>{tx('Para onde foi')}</h4>
                  <div className="apd-cats-corpo">
                    <Rosca key={chave} a={a} />
                    <div className="apd-cats-lista">
                      {topo.map((k, i) => (
                        <div key={k.id} className="apd-cat" style={{ '--c': k.cor || SEM_CATEGORIA.cor, '--p': maiorCat ? k.total / maiorCat : 0, '--i': i } as CSSProperties}>
                          <span className="apd-cat-nome"><i className="apd-cat-ponto" />{k.id === 'sem' ? SEM_CATEGORIA.nome : k.nome}</span>
                          <span className="apd-cat-valor">{fmtValor(k.total)}<small>{a.gastou ? pct(k.total / a.gastou) : ''}</small></span>
                          <span className="apd-cat-barra"><i /></span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {paineis.map((p) => <div key={`${p}:${chave}`} className="apd-painel">{p === 'normal' ? <ComOSeuNormal a={a} /> : p === 'semana' ? <DiasDaSemana a={a} /> : <MesAMes a={a} />}</div>)}
            </div>
          )}

          {achados.length > 0 && (
            <div className="apd-achados">
              <h4>{tx('O que o Kairo viu')}</h4>
              <ul>
                {achados.map((x, i) => (
                  <li key={x.id} className={x.tom ?? ''} style={{ animationDelay: `${300 + i * 60}ms` }}>
                    <span className="apd-achado-ic"><Icone nome={x.icone} tamanho={15} /></span>
                    <span>{x.texto}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

        </>
      )}
    </section>
  )
}

/**
 * A balança: o que entrou num prato (moedas verdes), o que foi gasto no outro (vermelhas). O braço pende para o lado mais
 * pesado, balançando um pouco antes de parar; as moedas caem uma a uma. Desenho só: os números estão ao lado.
 */
function Balanca({ entrou, gastou }: { entrou: number; gastou: number }) {
  const maior = Math.max(entrou, gastou, 0.01)
  // até 14 graus, positivo quando o lado do gasto desce; a diferença é ampliada (17% já inclina uns 7 graus) e qualquer
  // diferença de verdade (1% ou mais) inclina pelo menos 3, para se ver de longe para que lado pendeu
  const dif = (gastou - entrou) / maior
  const ang = Math.abs(dif) < 0.01 ? 0 : Math.sign(dif) * Math.max(3, Math.min(14, Math.abs(dif) * 40))
  const moedas = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.round((v / maior) * 6)))
  // puxar um prato gira o braço no pino (o outro prato sobe); ao soltar, o braço balança e volta ao ângulo do resultado.
  // É uma mola simulada quadro a quadro: puxar de novo no meio do balanço continua dali, sem pular.
  const desenho = useRef<SVGSVGElement>(null)
  const braco = useRef({ extra: 0, vel: 0, alvo: 0, segurando: false, quadro: 0 })
  useEffect(() => () => cancelAnimationFrame(braco.current.quadro), [])
  const extraDe = (lado: 'entra' | 'sai', p: number) => (lado === 'sai' ? 1 : -1) * (p / PUXAO_MAXIMO) * INCLINA_DO_PUXAO
  const mexer = () => {
    const b = braco.current
    if (b.quadro) return
    let antes = -1
    const passo = (agora: number) => {
      const dt = antes < 0 ? 0 : Math.min(0.033, Math.max(0, (agora - antes) / 1000))
      antes = agora
      // segurando, o braço segue a mão sem balançar; solto, balança e vai assentando
      const [k, c] = b.segurando ? [500, 45] : [160, 6.5]
      b.vel += (-k * (b.extra - b.alvo) - c * b.vel) * dt
      b.extra += b.vel * dt
      const parou = !b.segurando && Math.abs(b.extra - b.alvo) < 0.02 && Math.abs(b.vel) < 0.05
      if (parou) { b.extra = b.alvo; b.vel = 0 }
      const a = Math.max(-INCLINA_MAXIMA, Math.min(INCLINA_MAXIMA, ang + b.extra))
      const el = desenho.current
      el?.style.setProperty('--ang', `${a}deg`)
      el?.style.setProperty('--dy', `${descida(a)}px`)
      el?.style.setProperty('--dy-esq', `${-descida(a)}px`)
      b.quadro = parou ? 0 : requestAnimationFrame(passo)
    }
    b.quadro = requestAnimationFrame(passo)
  }
  const puxar = (lado: 'entra' | 'sai') => (p: number) => { braco.current.alvo = extraDe(lado, p); braco.current.segurando = true; mexer() }
  const soltar = () => { braco.current.alvo = 0; braco.current.segurando = false; mexer() }
  const dy = descida(ang)
  return (
    <svg ref={desenho} className="apd-balanca-desenho" viewBox="0 0 220 168" role="img" aria-label={tx('Entrou {0} e gastou {1}', fmtValor(entrou), fmtValor(gastou))}
      style={{ '--ang': `${ang}deg`, '--dy': `${dy}px`, '--dy-esq': `${-dy}px` } as CSSProperties}>
      {/* o pé e a coluna */}
      <path className="apd-bal-pe" d="M78 160 Q110 146 142 160 Z" />
      <rect className="apd-bal-coluna" x="106" y="40" width="8" height="114" rx="4" />
      {/* o braço, que gira no topo da coluna */}
      <g className="apd-bal-braco">
        <rect x={110 - BRACO - 4} y="36" width={BRACO * 2 + 8} height="7" rx="3.5" />
      </g>
      <circle className="apd-bal-pino" cx="110" cy="39" r="7" />
      {/* os pratos ficam de pé: só sobem e descem com a ponta do braço */}
      <Prato x={110 - BRACO} lado="entra" moedas={moedas(entrou)} aoPuxar={puxar('entra')} aoSoltar={soltar} />
      <Prato x={110 + BRACO} lado="sai" moedas={moedas(gastou)} aoPuxar={puxar('sai')} aoSoltar={soltar} />
    </svg>
  )
}

/** Meio comprimento do braço da balança (do pino à ponta, onde pendura o prato). */
const BRACO = 74
/** Quanto a ponta do braço desce (positivo) ou sobe, com o braço girado em `a` graus. */
const descida = (a: number) => Math.sin((a * Math.PI) / 180) * BRACO
/** O quanto o puxão máximo gira o braço, e o limite do giro somado ao do resultado. */
const INCLINA_DO_PUXAO = 18
const INCLINA_MAXIMA = 26
/** Quanto o prato desce, no máximo, quando é puxado (em unidades do desenho). */
const PUXAO_MAXIMO = 26
/** Quanto do puxão estica os fios (o resto vira giro do braço). */
const ESTICA = 0.4
/** Comprimento dos fios, da ponta do braço até o prato. */
const FIO = 56

/** Gravidade das moedas, em unidades do desenho por segundo ao quadrado. */
const GRAVIDADE = 1400

/** Uma moeda no ar: altura acima do seu lugar na pilha, velocidade (para cima é positivo), espera para sair e amassado. */
interface MoedaNoAr { h: number; vel: number; espera: number; saida: number; giro: number; amassa: number }

/**
 * Um prato da balança, que funciona como estilingue: puxado para baixo (mouse ou dedo), gira o braço (a `Balanca` cuida
 * disso: o outro prato sobe), os fios esticam um pouco e as moedas se apertam. Ao soltar, o prato volta com mola e as
 * moedas encostadas nele pulam (mais alto quanto mais puxado) e caem de volta empilhadas, a de baixo primeiro.
 * Tudo é física simulada quadro a quadro (mola e gravidade): puxar de novo com moedas no ar não as faz pular de lugar;
 * as que estão no ar seguem caindo, e só as que já pousaram pulam outra vez. Com animações reduzidas, o prato não se mexe.
 */
function Prato({ x, lado, moedas, aoPuxar, aoSoltar }: {
  x: number; lado: 'entra' | 'sai'; moedas: number; aoPuxar: (puxao: number) => void; aoSoltar: () => void
}) {
  const parado = useMovimento() === 'reduzido'
  const mola = useRef<SVGGElement>(null)
  const fios = useRef<SVGPathElement>(null)
  const pecas = useRef<(SVGGElement | null)[]>([])
  const arrasto = useRef<{ y0: number; escala: number; puxao: number } | null>(null)
  const pega = useRef<SVGRectElement>(null)
  const fisica = useRef({ desce: 0, vel: 0, alvo: 0, segurando: false, quadro: 0, moedas: [] as MoedaNoAr[] })
  useEffect(() => () => cancelAnimationFrame(fisica.current.quadro), [])
  // no celular, o dedo no prato não rola a página (o touch-action não vale dentro de um SVG no Chrome)
  useEffect(() => {
    const el = pega.current
    if (!el) return
    const segurar = (e: TouchEvent) => e.preventDefault()
    el.addEventListener('touchstart', segurar, { passive: false })
    return () => el.removeEventListener('touchstart', segurar)
  }, [parado])

  const moedaNoAr = (i: number) => (fisica.current.moedas[i] ??= { h: 0, vel: 0, espera: 0, saida: 0, giro: 0, amassa: 0 })
  const mexer = () => {
    const f = fisica.current
    if (f.quadro) return
    let antes = -1
    const passo = (agora: number) => {
      const dt = antes < 0 ? 0 : Math.min(0.033, Math.max(0, (agora - antes) / 1000))
      antes = agora
      // o prato: segurando, segue a mão; solto, passa do lugar para cima e volta, como mola
      const [k, c] = f.segurando ? [900, 60] : [700, 14]
      f.vel += (-k * (f.desce - f.alvo) - c * f.vel) * dt
      f.desce += f.vel * dt
      let mexendo = f.segurando || Math.abs(f.desce - f.alvo) > 0.02 || Math.abs(f.vel) > 0.05
      if (!mexendo) { f.desce = f.alvo; f.vel = 0 }
      if (mola.current) {
        mola.current.style.transform = `translateY(${f.desce}px)`
        mola.current.style.setProperty('--aperto', `${Math.max(0, f.desce) * 0.225}px`)
      }
      if (fios.current) fios.current.style.transform = `scaleY(${(FIO + f.desce) / FIO})`
      // as moedas: cada uma por si, com gravidade; pousa no seu lugar da pilha e quica um pouco
      for (let i = 0; i < moedas; i++) {
        const m = moedaNoAr(i)
        if (m.espera > 0) {
          m.espera -= dt
          if (m.espera <= 0) { m.espera = 0; m.vel = m.saida }
        }
        if (m.h > 0 || m.vel > 0) {
          m.vel -= GRAVIDADE * dt
          m.h += m.vel * dt
          if (m.h <= 0) {
            const batida = -m.vel
            m.h = 0
            m.vel = batida > 90 ? batida * 0.25 : 0
            m.amassa = Math.max(m.amassa, Math.min(1, batida / 450))
          }
        }
        if (m.amassa > 0) m.amassa = Math.max(0, m.amassa - dt * 7)
        if (m.h > 0 || m.vel !== 0 || m.espera > 0 || m.amassa > 0) mexendo = true
        // gira para um lado subindo e para o outro caindo, e endireita ao pousar
        const rot = m.h > 0 && m.saida ? m.giro * Math.max(-1, Math.min(1, m.vel / m.saida)) : 0
        const el = pecas.current[i]
        if (el) el.style.transform = `translateY(${-m.h}px) rotate(${rot}deg) scale(${1 + 0.12 * m.amassa}, ${1 - 0.28 * m.amassa})`
      }
      f.quadro = mexendo ? requestAnimationFrame(passo) : 0
    }
    f.quadro = requestAnimationFrame(passo)
  }

  const pegar = (e: EventoDoPonteiro<SVGRectElement>) => {
    if (parado || e.button > 0) return
    const svg = e.currentTarget.ownerSVGElement
    if (!svg) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    // o desenho tem 168 de altura: quantos pixels da tela valem uma unidade dele
    arrasto.current = { y0: e.clientY, escala: svg.getBoundingClientRect().height / 168 || 1, puxao: 0 }
    fisica.current.segurando = true
    mexer()
  }
  const puxar = (e: EventoDoPonteiro<SVGRectElement>) => {
    const a = arrasto.current
    if (!a) return
    const d = Math.max(0, (e.clientY - a.y0) / a.escala)
    // como um elástico: cede fácil no começo e endurece perto do máximo
    a.puxao = PUXAO_MAXIMO * (1 - Math.exp(-d / PUXAO_MAXIMO))
    fisica.current.alvo = a.puxao * ESTICA
    aoPuxar(a.puxao)
  }
  const soltar = () => {
    const a = arrasto.current
    if (!a) return
    arrasto.current = null
    const f = fisica.current
    f.segurando = false
    f.alvo = 0
    aoSoltar()
    const forca = a.puxao / PUXAO_MAXIMO
    if (a.puxao >= 2) {
      for (let i = 0; i < moedas; i++) {
        const m = moedaNoAr(i)
        // só pula quem está encostado no prato; quem está no ar segue a queda
        if (m.h > 1.5 || m.espera > 0) continue
        // a de cima voa mais alto e sai um pouco depois: caem na ordem, de baixo para cima, e a pilha se refaz
        const altura = (24 + 76 * forca) * (1 + i * 0.12)
        m.saida = Math.sqrt(2 * GRAVIDADE * altura)
        m.giro = (i % 2 ? 1 : -1) * (6 + 14 * forca)
        m.espera = 0.001 + i * 0.035
      }
    }
    mexer()
  }

  return (
    <g className={`apd-bal-prato ${lado === 'entra' ? 'esq' : 'dir'}`}>
      <path ref={fios} className="apd-bal-fio" d={`M${x} 40 L${x - 22} 96 M${x} 40 L${x + 22} 96`} style={{ transformOrigin: `${x}px 40px` }} />
      <g transform={`translate(${x} 100)`}>
        <g ref={mola} className="apd-bal-mola">
          <g>
            {Array.from({ length: moedas }, (_, k) => (
              <g key={k} ref={(el) => { pecas.current[k] = el }} className="apd-moeda-voo">
                <ellipse className={`apd-moeda ${lado}`} cx={k % 2 ? 2 : -2} cy={-6 - k * 6} rx="15" ry="5" style={{ '--k': k } as CSSProperties} />
              </g>
            ))}
          </g>
          <path className={`apd-bal-bacia ${lado}`} d="M-30 -4 H30 Q26 10 0 10 Q-26 10 -30 -4 Z" />
          {/* a área de pegar: a bacia e a pilha, com folga para o dedo */}
          {!parado && (
            <rect ref={pega} className="apd-bal-pega" x="-34" y={-14 - moedas * 6} width="68" height={30 + moedas * 6}
              onPointerDown={pegar} onPointerMove={puxar} onPointerUp={soltar} onPointerCancel={soltar} onLostPointerCapture={soltar} />
          )}
        </g>
      </g>
    </g>
  )
}

/** Um ponto do gráfico: um dia (ou um mês, nos períodos longos), com o que sobrou do período até ele. */
interface Ponto { chave: string; eixo: string; titulo: string; entrou: number; gastou: number; acumulado: number; movs: MovimentoDoPeriodo[] }

function pontosDe(a: AnaliseDoPeriodo, data: (iso: string) => string): { pontos: Ponto[]; porMes: boolean } {
  const porMes = a.tamanho === 'longo'
  const grupos = new Map<string, Ponto>()
  for (const d of a.serie) {
    const chave = porMes ? d.data.slice(0, 7) : d.data
    const m = Number(d.data.slice(5, 7)) - 1
    const p = grupos.get(chave) ?? {
      chave, entrou: 0, gastou: 0, acumulado: 0, movs: [],
      eixo: porMes ? MESES_NOME[m].slice(0, 3) : fmtDataCurta(d.data),
      titulo: porMes ? `${MESES_NOME[m]} ${d.data.slice(0, 4)}` : data(d.data),
    }
    p.entrou += d.entrou; p.gastou += d.gastou
    grupos.set(chave, p)
  }
  for (const mv of a.movimentos) grupos.get(porMes ? mv.data.slice(0, 7) : mv.data)?.movs.push(mv)
  let soma = 0
  const pontos = [...grupos.values()]
  for (const p of pontos) { soma += p.entrou - p.gastou; p.acumulado = soma }
  return { pontos, porMes }
}

/**
 * O gráfico do período, na ideia do Resumo do ano: Entrou e Saiu em barras lado a lado, a linha do que sobrou do período até
 * cada ponto e, ao lado, o painel do ponto escolhido (tocar ou passar o mouse numa coluna; as setas andam). No painel de um dia,
 * cada lançamento dele; no de um mês, os maiores gastos. Começa no ponto em que mais se gastou.
 */
function GraficoDoPeriodo({ a, data }: { a: AnaliseDoPeriodo; data: (iso: string) => string }) {
  const { pontos, porMes } = pontosDe(a, data)
  const n = pontos.length
  const pico = pontos.reduce((p, x, i) => (x.gastou > pontos[p].gastou ? i : p), 0)
  const [escolhido, setEscolhido] = useState(pico)
  const i = Math.min(n - 1, Math.max(0, escolhido))
  const maxBarra = Math.max(...pontos.map((p) => Math.max(p.entrou, p.gastou)), 0.01)
  // a linha tem a escala dela (como a do acumulado no Resumo do ano), sempre com o zero dentro
  const acs = pontos.map((p) => p.acumulado)
  const alto = Math.max(0, ...acs), baixo = Math.min(0, ...acs)
  const faixa = alto - baixo || 1
  const yDe = (v: number) => 8 + (1 - (v - baixo) / faixa) * 84 // em % da altura, com folga em cima e embaixo
  const zero = yDe(0)
  const linha = pontos.map((p, k) => `${k ? 'L' : 'M'}${k + 0.5} ${yDe(p.acumulado).toFixed(2)}`).join(' ')
  const area = `${linha} L${n - 0.5} ${zero} L0.5 ${zero} Z`
  const rotulos = n <= 8 ? pontos.map((_, k) => k) : [0, Math.floor((n - 1) / 2), n - 1]
  const passa = (k: number) => { if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) setEscolhido(k) }
  return (
    <div className="apd-graf">
      <div className="apd-graf-cab">
        <h4>{porMes ? tx('Mês a mês') : tx('Dia a dia')}</h4>
        <span className="apd-graf-legenda">
          <span><i className="entra" /> {tx('Entrou')}</span>
          <span><i className="sai" /> {tx('Saiu')}</span>
          <span><i className="linha" /> {tx('Sobrou até aqui')}</span>
        </span>
      </div>
      <div className="apd-graf-corpo">
        <div className="apd-graf-plot">
          <div className="apd-graf-area" style={{ '--n': n } as CSSProperties}>
            <svg className="apd-graf-svg" viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" aria-hidden="true">
              <line x1="0" x2={n} y1={zero} y2={zero} className="apd-graf-zero" />
              <path d={area} className="apd-graf-sombra" />
              <path d={linha} className="apd-graf-linha" pathLength={1} />
            </svg>
            {pontos.map((p, k) => (
              <button key={p.chave} type="button" className={`apd-graf-col ${k === i ? 'escolhido' : ''}`} onClick={() => setEscolhido(k)} onMouseEnter={() => passa(k)}
                aria-label={tx('{0}: entrou {1}, saiu {2}', p.titulo, fmtValor(p.entrou), fmtValor(p.gastou))} aria-pressed={k === i}
                style={{ '--he': p.entrou / maxBarra, '--hs': p.gastou / maxBarra, '--i': Math.min(k, 40) } as CSSProperties}>
                <i className="entra" /><i className="sai" />
              </button>
            ))}
            {pontos.map((p, k) => (
              <i key={p.chave} className={`apd-graf-ponto ${p.acumulado < 0 ? 'neg' : ''} ${k === i ? 'escolhido' : ''}`}
                style={{ left: `${((k + 0.5) / n) * 100}%`, top: `${yDe(p.acumulado)}%`, '--i': Math.min(k, 40) } as CSSProperties} />
            ))}
          </div>
          <div className="apd-graf-eixo" style={{ '--n': n } as CSSProperties}>
            {rotulos.map((k) => <span key={k} style={{ gridColumn: `${k + 1} / span 1` }} className={k === i ? 'escolhido' : ''}>{pontos[k].eixo}</span>)}
          </div>
        </div>
        <PainelDoPonto key={pontos[i].chave} p={pontos[i]} porMes={porMes} anterior={i > 0 ? () => setEscolhido(i - 1) : undefined} proximo={i < n - 1 ? () => setEscolhido(i + 1) : undefined} />
      </div>
    </div>
  )
}

/** O painel do ponto escolhido: os totais, o que sobrou até ali e o que aconteceu nele. */
function PainelDoPonto({ p, porMes, anterior, proximo }: { p: Ponto; porMes: boolean; anterior?: () => void; proximo?: () => void }) {
  // num mês, os maiores gastos (a lista inteira seria longa demais); num dia, tudo
  const lista = porMes ? p.movs.filter((m) => m.sentido === 'gastou').sort((x, y) => y.valor - x.valor).slice(0, 5) : p.movs
  return (
    <aside className="apd-graf-painel" aria-live="polite">
      <div className="apd-gp-topo">
        <button type="button" className="apd-gp-nav" onClick={anterior} disabled={!anterior} aria-label={porMes ? tx('Mês anterior') : tx('Dia anterior')}><Icone nome="esq" tamanho={15} /></button>
        <strong>{p.titulo}</strong>
        <button type="button" className="apd-gp-nav" onClick={proximo} disabled={!proximo} aria-label={porMes ? tx('Próximo mês') : tx('Próximo dia')}><Icone nome="dir" tamanho={15} /></button>
      </div>
      <div className="apd-gp-totais">
        <span className="entra"><small>{tx('Entrou')}</small><b>{fmtValor(p.entrou)}</b></span>
        <span className="sai"><small>{tx('Saiu')}</small><b>{fmtValor(p.gastou)}</b></span>
        <span className={p.acumulado < 0 ? 'falta' : 'sobra'}><small>{p.acumulado < 0 ? tx('Faltou até aqui') : tx('Sobrou até aqui')}</small><b>{fmtValor(Math.abs(p.acumulado))}</b></span>
      </div>
      {lista.length > 0 ? (
        <>
          {porMes && <h5>{tx('Maiores gastos do mês')}</h5>}
          <ul className="apd-gp-lista">
            {lista.map((m, k) => (
              <li key={m.id} className={m.sentido} style={{ '--c': m.categoria?.cor || SEM_CATEGORIA.cor, '--i': k } as CSSProperties}>
                <i className="apd-gp-cor" />
                <span className="apd-gp-desc">
                  <b>{m.descricao || (m.sentido === 'entrou' ? tx('Entrada') : tx('Saída'))}</b>
                  <small>
                    {[porMes ? fmtDataCurta(m.data) : null, m.categoria?.nome ?? (m.sentido === 'gastou' ? SEM_CATEGORIA.nome : null),
                      m.noCartao ? (m.parcelas > 1 ? tx('cartão em {0}x', m.parcelas) : tx('no cartão')) : null, m.fixa ? tx('conta fixa') : null].filter(Boolean).join(' · ')}
                  </small>
                </span>
                <span className="apd-gp-valor">{m.sentido === 'entrou' ? '+' : '−'}{fmtValor(m.valor)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : <p className="apd-gp-nada">{porMes ? tx('Nada lançado nesse mês.') : tx('Nada lançado nesse dia.')}</p>}
    </aside>
  )
}

/** Para onde foi, em rosca: as maiores categorias e o resto em "Outros"; no meio, o total gasto. As fatias se desenham em volta. */
function Rosca({ a }: { a: AnaliseDoPeriodo }) {
  const R = 42, C = 2 * Math.PI * R
  const topo = a.categorias.slice(0, 5)
  const resto = a.categorias.slice(5).reduce((s, k) => s + k.total, 0)
  const fatias = [...topo.map((k) => ({ id: k.id, cor: k.cor || SEM_CATEGORIA.cor, total: k.total })), ...(resto > 0 ? [{ id: 'outros', cor: 'var(--texto-3)', total: resto }] : [])]
  const soma = fatias.reduce((s, f) => s + f.total, 0) || 1
  const folga = fatias.length > 1 ? 2.5 : 0
  let ini = 0
  return (
    <div className="apd-rosca">
      <svg viewBox="0 0 110 110" aria-hidden="true">
        <circle cx="55" cy="55" r={R} className="apd-rosca-fundo" />
        {fatias.map((f, i) => {
          const len = Math.max(0.5, (f.total / soma) * C - folga)
          const el = (
            <circle key={f.id} cx="55" cy="55" r={R} className="apd-rosca-fatia"
              style={{ stroke: f.cor, strokeDasharray: `${len} ${C}`, strokeDashoffset: -ini, '--len': len, '--C': C, '--i': i } as CSSProperties} />
          )
          ini += (f.total / soma) * C
          return el
        })}
      </svg>
      <span className="apd-rosca-meio">
        <b>{fmtValor(a.gastou)}</b>
        <small>{tx('gasto no total')}</small>
      </span>
    </div>
  )
}

/**
 * Comparado com o seu normal (períodos curtos e médios): o gasto por dia agora e nos até 90 dias antes, e cada categoria
 * contra o que ela costuma levar no mesmo número de dias. Mais útil que os mesmos dias logo antes, que podem ter sido atípicos.
 */
function ComOSeuNormal({ a }: { a: AnaliseDoPeriodo }) {
  const nm = a.normal!
  const dias = a.diasContados
  // sem as contas fixas dos dois lados: o aluguel que caiu no período não é "gastar mais que o normal"
  const porDia = a.gastouVariavel / dias
  const dif = nm.variavelPorDia > 0 ? porDia / nm.variavelPorDia - 1 : null
  const tom = dif === null || Math.abs(dif) < 0.1 ? 'igual' : dif > 0 ? 'ruim' : 'bom'
  const linhas = variaveisPorCategoria(a).slice(0, 4).map((k) => ({ k, esperado: (nm.categoriaVariavelPorDia[k.id] ?? 0) * dias }))
  const max = Math.max(...linhas.flatMap((x) => [x.k.total, x.esperado]), 0.01)
  const fixas = a.movimentos.filter((m) => m.fixa)
  return (
    <div className="apd-normal">
      <h4>{tx('Comparado com o seu normal')}</h4>
      <div className="apd-normal-dia">
        <span><small>{tx('Agora, por dia')}</small><b>{fmtValor(porDia)}</b></span>
        <Icone nome="seta" tamanho={14} />
        <span><small>{tx('No seu normal')}</small><b>{fmtValor(nm.variavelPorDia)}</b></span>
        <span className={`apd-normal-selo ${tom}`}>
          {dif === null || tom === 'igual' ? tx('Dentro do normal') : dif >= 1 ? tx('{0}x o normal', vezes(dif + 1)) : dif > 0 ? tx('{0} acima', pct(dif)) : tx('{0} abaixo', pct(-dif))}
        </span>
      </div>
      <div className="apd-normal-cats">
        {linhas.length === 0 && <p className="apd-gp-nada">{tx('Nesse período, só contas fixas.')}</p>}
        {linhas.map(({ k, esperado }, i) => {
          const fora = esperado > 0 ? k.total / esperado : null
          return (
            <div key={k.id} className="apd-normal-cat" style={{ '--c': k.cor || SEM_CATEGORIA.cor, '--a': k.total / max, '--n': esperado / max, '--i': i } as CSSProperties}>
              <span className="apd-normal-nome">{k.id === 'sem' ? SEM_CATEGORIA.nome : k.nome}</span>
              <span className={`apd-normal-quanto ${fora !== null && fora >= 1.5 ? 'acima' : fora !== null && fora <= 0.6 ? 'abaixo' : ''}`}>
                {esperado <= 0 ? tx('fora do comum') : fora !== null && fora >= 1.15 ? tx('{0}x o normal', vezes(fora)) : fora !== null && fora <= 0.85 ? tx('{0} do normal', pct(fora)) : tx('normal')}
              </span>
              <span className="apd-normal-barras"><i className="agora" /><i className="normal" /></span>
            </div>
          )
        })}
      </div>
      <span className="apd-normal-legenda"><i className="agora" /> {tx('Agora')} <i className="normal" /> {tx('No seu normal, em {0} dias', dias)}</span>
      {fixas.length > 0 && (
        <p className="apd-normal-nota"><Icone nome="info" tamanho={14} /> {tx('Sem as contas fixas ({0}): elas não mudam de um mês para o outro.', nomesCurtos(fixas))}</p>
      )}
    </div>
  )
}

/** Os nomes, sem repetir, até 3 e "+N" (para caber numa linha). */
function nomesCurtos(ms: MovimentoDoPeriodo[]) {
  const nomes = [...new Set(ms.map((m) => m.descricao.trim()).filter(Boolean))]
  return nomes.length <= 3 ? nomes.join(', ') : `${nomes.slice(0, 3).join(', ')} ${tx('+{0}', nomes.length - 3)}`
}

/** O gasto de cada categoria sem as contas fixas, do maior para o menor. */
function variaveisPorCategoria(a: AnaliseDoPeriodo) {
  const m = new Map<string, { id: string; nome: string; cor: string; total: number }>()
  for (const x of a.movimentos) {
    if (x.sentido !== 'gastou' || x.fixa) continue
    const id = x.categoria?.id ?? 'sem'
    const k = m.get(id) ?? { id, nome: x.categoria?.nome ?? '', cor: x.categoria?.cor ?? '', total: 0 }
    k.total += x.valor
    m.set(id, k)
  }
  return [...m.values()].sort((x, y) => y.total - x.total)
}

/** Os dias da semana (médios e longos): o gasto médio em cada um, o mais caro em destaque. */
function DiasDaSemana({ a }: { a: AnaliseDoPeriodo }) {
  // de segunda a domingo
  const ordem = [1, 2, 3, 4, 5, 6, 0]
  const medias = ordem.map((w) => ({ w, media: a.semana[w].dias ? a.semana[w].gastou / a.semana[w].dias : 0 }))
  const max = Math.max(...medias.map((x) => x.media), 0.01)
  const pior = medias.reduce((p, x) => (x.media > p.media ? x : p), medias[0])
  const nome = (w: number, jeito: 'short' | 'long') => new Date(2026, 10, 1 + w, 12).toLocaleDateString(LOCAL_DAS_DATAS, { weekday: jeito }).replace('.', '')
  return (
    <div className="apd-semana">
      <h4>{tx('Gasto médio em cada dia da semana')}</h4>
      <p className="apd-semana-frase">{tx('O dia mais caro é {0}: {1} em média.', nome(pior.w, 'long'), fmtValor(pior.media))}</p>
      <div className="apd-semana-cols">
        {medias.map((x, i) => (
          <span key={x.w} className={`apd-semana-col ${x === pior ? 'pior' : ''} ${x.w === 0 || x.w === 6 ? 'fim' : ''}`} title={`${nome(x.w, 'long')}: ${fmtValor(x.media)}`}
            style={{ '--h': x.media / max, '--i': i } as CSSProperties}>
            <i />
            <small>{nome(x.w, 'short').slice(0, 3)}</small>
          </span>
        ))}
      </div>
    </div>
  )
}

/** Como cada mês terminou (períodos longos): uma pastilha por mês, verde quando sobrou e âmbar quando faltou. */
function MesAMes({ a }: { a: AnaliseDoPeriodo }) {
  const meses = new Map<string, { entrou: number; gastou: number }>()
  for (const d of a.serie) {
    const k = d.data.slice(0, 7)
    const m = meses.get(k) ?? { entrou: 0, gastou: 0 }
    m.entrou += d.entrou; m.gastou += d.gastou
    meses.set(k, m)
  }
  const lista = [...meses].map(([k, m]) => ({ k, res: m.entrou - m.gastou }))
  const sobrou = lista.filter((x) => x.res > 0).length
  return (
    <div className="apd-meses">
      <h4>{tx('Como cada mês terminou')}</h4>
      <p className="apd-semana-frase">{tx('Sobrou dinheiro em {0} de {1} meses.', sobrou, lista.length)}</p>
      <div className="apd-meses-grade">
        {lista.map((x, i) => (
          <span key={x.k} className={`apd-mes ${x.res < 0 ? 'falta' : x.res > 0 ? 'sobra' : ''}`} style={{ '--i': i } as CSSProperties}>
            <small>{MESES_NOME[Number(x.k.slice(5, 7)) - 1].slice(0, 3)}</small>
            <b>{x.res < 0 ? '−' : '+'}{fmtValor(Math.abs(x.res)).replace(/,\d{2}$/, '')}</b>
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * As frases do período, da mais importante para a menor. Cada uma só aparece quando tem o que dizer, e o tamanho do período
 * decide o foco: no curto, os detalhes (cada categoria fora do normal, os gastos pequenos que somam, o que se repetiu); no
 * médio, o ritmo (o normal, o fim de semana, o que se repetiu); no longo, o panorama (média por mês, melhor e pior mês, a
 * categoria que mais cresceu). O que vale para todos (cartão, dívidas, guardado, qualidade) vem no fim.
 */
function oQueOKairoViu(a: AnaliseDoPeriodo, cairo: LeituraDoCairo | null, data: (iso: string) => string): Achado[] {
  const out: Achado[] = []
  const dias = a.diasContados
  const nomeDa = (k: { id: string; nome: string }) => (k.id === 'sem' ? SEM_CATEGORIA.nome : k.nome)

  // o resultado
  if (a.entrou > 0 && a.resultado < 0) out.push({ id: 'resultado', icone: 'alerta', tom: 'ruim', texto: tx('Você gastou {0} a mais do que entrou.', fmtValor(-a.resultado)) })
  else if (a.entrou > 0 && a.guardouDaRenda !== null && a.guardouDaRenda >= 0.2) out.push({ id: 'resultado', icone: 'estrela', tom: 'bom', texto: tx('Sobraram {0} de cada 100 que entraram. Bom período.', Math.round(a.guardouDaRenda * 100)) })
  else if (a.entrou === 0 && a.gastou > 0) out.push({ id: 'resultado', icone: 'info', tom: 'atencao', texto: tx('Não entrou nada nesse período: tudo o que foi gasto saiu do que você já tinha.') })

  // o normal (curto e médio): o gasto por dia e as categorias que fugiram dele
  const nm = a.normal
  const fixas = a.movimentos.filter((m) => m.fixa)
  if (a.tamanho !== 'longo' && fixas.length) {
    const soma = fixas.reduce((x, m) => x + m.valor, 0)
    out.push({ id: 'fixas', icone: 'calendario', texto: fixas.length === 1
      ? tx('{0} ({1}) é conta fixa: cai uma vez por mês. Deixei fora da comparação com o seu normal.', fixas[0].descricao, fmtValor(soma))
      : tx('{0} contas fixas caíram no período, somando {1}: {2}. Deixei fora da comparação com o seu normal.', fixas.length, fmtValor(soma), nomesCurtos(fixas)) })
  }
  if (a.tamanho !== 'longo' && nm && a.gastouVariavel > 0 && nm.variavelPorDia > 0) {
    const porDia = a.gastouVariavel / dias
    const dif = porDia / nm.variavelPorDia - 1
    if (Math.abs(dif) >= 0.1) {
      out.push(dif >= 1
        ? { id: 'normal', icone: 'sobe', tom: 'ruim', texto: tx('Gastou {0} por dia, {1}x o seu normal ({2} por dia).', fmtValor(porDia), vezes(dif + 1), fmtValor(nm.variavelPorDia)) }
        : dif > 0
        ? { id: 'normal', icone: 'sobe', tom: dif >= 0.3 ? 'ruim' : 'atencao', texto: tx('Gastou {0} por dia, {1} acima do seu normal ({2} por dia).', fmtValor(porDia), pct(dif), fmtValor(nm.variavelPorDia)) }
        : { id: 'normal', icone: 'desce', tom: 'bom', texto: tx('Gastou {0} por dia, {1} abaixo do seu normal ({2} por dia).', fmtValor(porDia), pct(-dif), fmtValor(nm.variavelPorDia)) })
    } else out.push({ id: 'normal', icone: 'balanca', texto: tx('Gastou {0} por dia, dentro do seu normal.', fmtValor(porDia)) })
    // um gasto sozinho que é mais da metade do período: quanto fica sem ele (é isso que diz se o resto fugiu do normal)
    const variaveis = a.movimentos.filter((m) => m.sentido === 'gastou' && !m.fixa)
    const grande = variaveis.reduce<MovimentoDoPeriodo | null>((p, m) => (!p || m.valor > p.valor ? m : p), null)
    if (grande && variaveis.length > 1 && grande.valor > a.gastouVariavel * 0.5 && dif >= 0.1) {
      const sem = (a.gastouVariavel - grande.valor) / dias
      const d2 = sem / nm.variavelPorDia - 1
      out.push({ id: 'sem-grande', icone: 'calculadora', tom: d2 >= 0.3 ? 'atencao' : d2 <= -0.1 ? 'bom' : undefined, texto: Math.abs(d2) < 0.1
        ? tx('Sem {0} ({1}), o gasto por dia fica em {2}: dentro do seu normal.', grande.descricao, fmtValor(grande.valor), fmtValor(sem))
        : d2 > 0
          ? tx('Sem {0} ({1}), o gasto por dia fica em {2}: ainda {3} acima do seu normal.', grande.descricao, fmtValor(grande.valor), fmtValor(sem), pct(d2))
          : tx('Sem {0} ({1}), o gasto por dia fica em {2}: {3} abaixo do seu normal.', grande.descricao, fmtValor(grande.valor), fmtValor(sem), pct(-d2)) })
    }
    // as categorias que mais fugiram (pelo menos 1,5x e R$ 30 a mais do que seria normal nesses dias), sem as contas fixas
    const fugiram = variaveisPorCategoria(a)
      .map((k) => ({ k, esperado: (nm.categoriaVariavelPorDia[k.id] ?? 0) * dias }))
      .filter((x) => x.k.total - x.esperado >= 30 && x.k.total >= x.esperado * 1.5)
      .sort((x, y) => (y.k.total - y.esperado) - (x.k.total - x.esperado))
      .slice(0, a.tamanho === 'curto' ? 2 : 1)
    for (const x of fugiram) {
      out.push({ id: `fugiu-${x.k.id}`, icone: 'exclamacao', tom: 'atencao', texto: x.esperado > 0
        ? tx('{0}: {1} em {2} dias. No seu normal, seriam uns {3}.', nomeDa(x.k), fmtValor(x.k.total), dias, fmtValor(x.esperado))
        : tx('Gastos novos em {0}, que não apareciam nos 90 dias antes: {1}.', nomeDa(x.k), a.movimentos
          .filter((m) => m.sentido === 'gastou' && !m.fixa && (m.categoria?.id ?? 'sem') === x.k.id).slice().sort((p, q) => q.valor - p.valor).slice(0, 3)
          .map((m) => `${m.descricao} (${fmtValor(m.valor)})`).join(', ')) })
    }
  } else if (a.tamanho !== 'longo' && !nm && a.anterior && a.anterior.gastou > 0 && a.gastou > 0) {
    // sem o normal, os mesmos dias logo antes
    const dif = a.gastou / a.anterior.gastou - 1
    const nDias = diasNoPeriodo(a.anterior.de, a.anterior.ate)
    if (Math.abs(dif) >= 0.05) {
      out.push(dif > 0
        ? { id: 'anterior', icone: 'sobe', tom: dif >= 0.2 ? 'ruim' : 'atencao', texto: tx('Gastou {0} a mais que nos {1} dias antes ({2}).', pct(dif), nDias, fmtValor(a.anterior.gastou)) }
        : { id: 'anterior', icone: 'desce', tom: 'bom', texto: tx('Gastou {0} a menos que nos {1} dias antes ({2}).', pct(-dif), nDias, fmtValor(a.anterior.gastou)) })
    }
  }

  // o longo: média por mês, em quantos meses sobrou, o melhor e o pior mês, a categoria que mais cresceu
  if (a.tamanho === 'longo') {
    const meses = new Map<string, { entrou: number; gastou: number }>()
    for (const d of a.serie) {
      const k = d.data.slice(0, 7)
      const m = meses.get(k) ?? { entrou: 0, gastou: 0 }
      m.entrou += d.entrou; m.gastou += d.gastou
      meses.set(k, m)
    }
    const lista = [...meses].map(([k, m]) => ({ k, ...m, res: m.entrou - m.gastou }))
    const nomeMes = (k: string) => `${MESES_NOME[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`
    if (lista.length >= 2) {
      const n = dias / 30.44
      out.push({ id: 'pormes', icone: 'calendario', texto: tx('Por mês, em média: entraram {0} e saíram {1}.', fmtValor(a.entrou / n), fmtValor(a.gastou / n)) })
      const melhor = lista.reduce((p, x) => (x.res > p.res ? x : p))
      const pior = lista.reduce((p, x) => (x.res < p.res ? x : p))
      if (melhor.res > 0) out.push({ id: 'melhor', icone: 'estrela', tom: 'bom', texto: tx('O melhor mês foi {0}: sobraram {1}.', nomeMes(melhor.k), fmtValor(melhor.res)) })
      if (pior.k !== melhor.k) out.push({ id: 'pior', icone: 'alerta', tom: pior.res < 0 ? 'ruim' : undefined, texto: pior.res < 0
        ? tx('O mês mais apertado foi {0}: faltaram {1}.', nomeMes(pior.k), fmtValor(-pior.res))
        : tx('O mês mais apertado foi {0}: sobraram só {1}.', nomeMes(pior.k), fmtValor(pior.res)) })
    }
    // a categoria que mais cresceu: gasto por dia na segunda metade contra a primeira
    const meio = somarDias(a.de, Math.floor(dias / 2))
    const porCat = new Map<string, { k: NonNullable<MovimentoDoPeriodo['categoria']> | null; antes: number; depois: number }>()
    for (const m of a.movimentos) {
      if (m.sentido !== 'gastou') continue
      const id = m.categoria?.id ?? 'sem'
      const x = porCat.get(id) ?? { k: m.categoria, antes: 0, depois: 0 }
      if (m.data < meio) x.antes += m.valor; else x.depois += m.valor
      porCat.set(id, x)
    }
    const d1 = diasNoPeriodo(a.de, somarDias(meio, -1)), d2 = dias - d1
    const cresceu = [...porCat.values()]
      .map((x) => ({ ...x, a1: x.antes / d1, a2: x.depois / Math.max(1, d2) }))
      .filter((x) => x.a1 > 0 && x.a2 >= x.a1 * 1.3 && (x.a2 - x.a1) * 30 >= 50)
      .sort((x, y) => (y.a2 - y.a1) - (x.a2 - x.a1))[0]
    if (cresceu) out.push({ id: 'cresceu', icone: 'sobe', tom: 'atencao', texto: tx('{0} foi o que mais cresceu: de {1} para {2} por mês, da primeira para a segunda metade do período.', cresceu.k?.nome ?? SEM_CATEGORIA.nome, fmtValor(cresceu.a1 * 30.44), fmtValor(cresceu.a2 * 30.44)) })
  }

  // para onde foi
  const k = a.categorias[0]
  if (k && a.gastou > 0 && a.categorias.length > 1 && a.tamanho !== 'curto') {
    out.push({ id: 'categoria', icone: 'barras', texto: tx('A maior parte foi para {0}: {1}, {2} do que você gastou.', nomeDa(k), fmtValor(k.total), pct(k.total / a.gastou)) })
  }
  // no curto e no médio, o maior gasto que não é conta fixa (a conta fixa está lá todo mês)
  const maiorVariavel = a.movimentos.filter((m) => m.sentido === 'gastou' && !m.fixa).reduce<MovimentoDoPeriodo | null>((p, m) => (!p || m.valor > p.valor ? m : p), null)
  const maior = a.tamanho !== 'longo' && fixas.length
    ? (maiorVariavel && { descricao: maiorVariavel.descricao, valor: maiorVariavel.valor, data: maiorVariavel.data, noCartao: maiorVariavel.noCartao })
    : a.maiorGasto
  // (sem repetir: se outra frase já falou desse gasto, não precisa de mais uma)
  if (maior && a.lancamentos > 1 && !(maior.descricao && out.some((x) => x.texto.includes(maior.descricao)))) {
    const g = maior
    out.push({ id: 'maior', icone: g.noCartao ? 'cartao' : 'enviar', texto: g.noCartao
      ? tx('O maior gasto foi {0}, {1}, no cartão em {2}.', g.descricao || tx('uma compra'), fmtValor(g.valor), data(g.data))
      : tx('O maior gasto foi {0}, {1}, em {2}.', g.descricao || tx('uma saída'), fmtValor(g.valor), data(g.data)) })
  }

  // o médio: fim de semana contra dia útil
  if (a.tamanho === 'medio') {
    const fim = [0, 6].reduce((s, w) => ({ g: s.g + a.semana[w].gastou, d: s.d + a.semana[w].dias }), { g: 0, d: 0 })
    const uteis = [1, 2, 3, 4, 5].reduce((s, w) => ({ g: s.g + a.semana[w].gastou, d: s.d + a.semana[w].dias }), { g: 0, d: 0 })
    if (fim.d >= 2 && uteis.d >= 5) {
      const mf = fim.g / fim.d, mu = uteis.g / uteis.d
      if (mf >= mu * 1.4 && mf - mu >= 20) out.push({ id: 'fimdesemana', icone: 'calendario', tom: 'atencao', texto: tx('No fim de semana você gasta {0} por dia; nos dias úteis, {1}.', fmtValor(mf), fmtValor(mu)) })
      else if (mu >= mf * 1.4 && mu - mf >= 20) out.push({ id: 'fimdesemana', icone: 'calendario', texto: tx('Os dias úteis custam mais: {0} por dia, contra {1} no fim de semana.', fmtValor(mu), fmtValor(mf)) })
    }
  }

  // o que se repetiu e os gastos pequenos (curto e médio; no longo, só o que mais se repetiu)
  const rep = a.repetidos[0]
  if (rep && (rep.n >= 3 || (a.tamanho === 'curto' && rep.n >= 2))) {
    out.push({ id: 'repetiu', icone: 'historico', texto: tx('{0} apareceu {1} vezes: {2} no total.', rep.descricao, rep.n, fmtValor(rep.total)) })
  }
  if (a.tamanho !== 'longo' && a.pequenos.n >= 3 && a.pequenos.total >= 30) {
    out.push({ id: 'pequenos', icone: 'carteira', tom: a.gastou && a.pequenos.total / a.gastou >= 0.2 ? 'atencao' : undefined,
      texto: tx('{0} gastos pequenos (até {1}) somaram {2}.', a.pequenos.n, fmtValor(GASTO_PEQUENO), fmtValor(a.pequenos.total)) })
  }

  // o dia a dia (curto e médio)
  if (a.tamanho !== 'longo' && dias > 1 && a.gastou > 0) {
    // com o normal, o gasto por dia já foi dito: fica só quantos dias passaram sem gasto
    if (fixas.length && a.gastouVariavel === 0) {
      out.push({ id: 'media', icone: 'check', tom: 'bom', texto: tx('Fora as contas fixas, você não gastou nada nesses {0} dias.', dias) })
    } else if (out.some((x) => x.id === 'normal')) {
      if (a.diasSemGasto > 0) out.push({ id: 'media', icone: 'calculadora', tom: 'bom', texto: tx('Em {0} dos {1} dias você não gastou nada.', a.diasSemGasto, dias) })
    } else {
      out.push({ id: 'media', icone: 'calculadora', texto: a.diasSemGasto > 0
        ? tx('Média de {0} por dia. Em {1} dos {2} dias você não gastou nada.', fmtValor(a.mediaPorDia), a.diasSemGasto, dias)
        : tx('Média de {0} por dia, com gasto em todos os dias.', fmtValor(a.mediaPorDia)) })
    }
  }
  if (a.tamanho === 'medio') {
    // o dia mais caro sem as contas fixas (o dia do aluguel é sempre o mais caro, e isso ninguém precisa ouvir)
    const porDia = new Map<string, number>()
    for (const m of a.movimentos) if (m.sentido === 'gastou' && !m.fixa) porDia.set(m.data, (porDia.get(m.data) ?? 0) + m.valor)
    const media = a.gastouVariavel / dias
    const [dia, valor] = [...porDia].reduce<[string, number]>((p, x) => (x[1] > p[1] ? x : p), ['', 0])
    if (dia && valor > media * 2.5) out.push({ id: 'dia', icone: 'calendario', texto: fixas.length
      ? tx('Sem as contas fixas, o dia mais caro foi {0}: {1}.', data(dia), fmtValor(valor))
      : tx('O dia mais caro foi {0}: {1}.', data(dia), fmtValor(valor)) })
  }

  // cartão
  if (a.compras.quantas > 0) {
    const compras = a.compras.quantas === 1 ? tx('1 compra no cartão ({0})', fmtValor(a.gastouNoCartao)) : tx('{0} compras no cartão ({1})', a.compras.quantas, fmtValor(a.gastouNoCartao))
    out.push({ id: 'cartao', icone: 'cartao', tom: a.compras.aindaVaiCair > 0 ? 'atencao' : undefined, texto: a.compras.aindaVaiCair > 0
      ? tx('{0}. Ainda vão cair {1} nas próximas faturas.', compras, fmtValor(a.compras.aindaVaiCair))
      : compras + '.' })
  }

  // dívidas
  const novas = a.dividas.novas
  if (novas.length === 1) out.push({ id: 'novas', icone: 'divida', tom: 'atencao', texto: tx('Começou uma dívida nova: {0}, de {1}.', novas[0].nome, fmtValor(novas[0].valor)) })
  else if (novas.length > 1) out.push({ id: 'novas', icone: 'divida', tom: 'atencao', texto: tx('Começaram {0} dívidas novas, somando {1} (a maior: {2}).', novas.length, fmtValor(novas.reduce((s, d) => s + d.valor, 0)), novas[0].nome) })
  if (a.dividas.pegouEmprestado > 0) out.push({ id: 'emprestado', icone: 'divida', tom: 'atencao', texto: tx('Entraram {0} de empréstimo. Não contei como renda: é dinheiro que volta a sair.', fmtValor(a.dividas.pegouEmprestado)) })
  if (a.dividas.pagou > 0) out.push({ id: 'pagou', icone: 'check', tom: 'bom', texto: a.dividas.pagamentos === 1 ? tx('Pagou {0} de dívida.', fmtValor(a.dividas.pagou)) : tx('Pagou {0} de dívidas, em {1} pagamentos.', fmtValor(a.dividas.pagou), a.dividas.pagamentos) })

  // dinheiro que só mudou de lugar
  if (a.emprestou > 0) out.push({ id: 'emprestou', icone: 'acordo', texto: tx('Emprestou {0} a alguém. Não contei como gasto.', fmtValor(a.emprestou)) })
  if (a.recebeuDeVolta > 0) out.push({ id: 'devolveram', icone: 'receber', texto: tx('Recebeu de volta {0} do que tinha emprestado. Não contei como renda.', fmtValor(a.recebeuDeVolta)) })
  if (a.guardou > 0) out.push({ id: 'guardou', icone: 'cofre', tom: 'bom', texto: tx('Guardou {0} na caixinha ou na reserva.', fmtValor(a.guardou)) })
  if (a.agendado.n > 0) out.push({ id: 'agendado', icone: 'relogio', texto: tx('Até o fim do período ainda está marcado: entra {0} e sai {1}.', fmtValor(a.agendado.entra), fmtValor(a.agendado.sai)) })

  // a qualidade do que foi lançado, pelo Cairo
  if (cairo) {
    const mesesDoPeriodo = new Set<string>()
    for (let d = a.de.slice(0, 7); d <= (a.ateContado ?? a.ate).slice(0, 7); d = somarDias(`${d}-28`, 7).slice(0, 7)) mesesDoPeriodo.add(d)
    const fracos = cairo.qualidade.meses.filter((m) => mesesDoPeriodo.has(m.mes) && m.gastos === 'parcial' && !m.incerto && m.declarado !== 'completo')
    if (fracos.length) {
      const nomes = fracos.map((m) => MESES_NOME[Number(m.mes.slice(5, 7)) - 1]).join(', ')
      out.push({ id: 'qualidade', icone: 'exclamacao', tom: 'atencao', texto: fracos.length === 1
        ? tx('{0} tem bem menos saídas lançadas do que o seu normal. Se faltou lançar algo, os números ficam baixos.', nomes)
        : tx('{0} têm bem menos saídas lançadas do que o seu normal. Se faltou lançar algo, os números ficam baixos.', nomes) })
    }
    const dobro = cairo.contagem.avisos.find((m) => m.codigo === 'contagem.fatura-lancada-como-gasto' && typeof m.params.dia === 'string' && m.params.dia >= a.de && m.params.dia <= a.ate)
    if (dobro && a.compras.quantas > 0) out.push({ id: 'dobro', icone: 'alerta', tom: 'atencao', texto: tx('Parece que a fatura paga em {0} também foi lançada como saída: esse dinheiro pode estar contado duas vezes.', data(String(dobro.params.dia))) })
  }
  return out
}
