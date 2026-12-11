/**
 * A jornada: em que capítulo da vida financeira a pessoa está, de onde ela veio e para onde vai. É o que o Kairo lê
 * para montar a tela do Consultor de cada pessoa (o roteiro, abaixo) e para perceber quando ela muda de fase.
 *
 * Lê a trajetória (lib/trajetoria.ts: o dinheiro mês a mês nos 12 meses fechados e no atual) e a análise de hoje:
 *
 *  1. **Fôlego** de cada mês (0 a 100): quanto o dinheiro respira naquele mês. Mistura a sobra do mês, o peso da dívida
 *     (quantos meses de renda se deve), se a dívida andou para baixo ou para cima, o que foi guardado, quantos meses de
 *     gasto estão guardados e os juros pagos. Só entra o que a pessoa registra (quem não usa bancos não é medido por eles).
 *  2. **A virada**: o mês em que o fôlego mudou de patamar e ficou lá (ponto de mudança: a divisão da série em "antes" e
 *     "depois" com a maior diferença de média, pesada pelo tamanho dos dois lados; só conta com 12 pontos ou mais de
 *     diferença). A história ganha até três trechos, cada um com o seu capítulo.
 *  3. **O capítulo de agora**: pelo estado de hoje (atraso, sobra, dívida, reserva, fase da análise) e pela virada
 *     recente. Quem saiu de um trecho difícil para um bom nos últimos meses está em "A virada"; quem caiu de um bom para
 *     um pior, em "Ajustando a rota".
 *  4. **O que ela fez de bom** (conquistas), **antes × agora**, **o mês que vem** (pelos cenários do Cairo: a renda que
 *     atrasa ou falta, as contas marcadas, as compras no cartão e o dia a dia sorteado de dias reais dela, com a faixa
 *     entre um mês puxado e um bom) e **os próximos 6 meses** (no ritmo de depois da virada, não na média de uma vida
 *     que já mudou), com os marcos (a última parcela de cada dívida, o mês sem dívidas, a reserva de 1, 3 e 6 meses).
 *  5. **O roteiro**: que blocos a tela tem e em que ordem, conforme o capítulo, o objetivo e o que os números sustentam.
 *
 * Puro como o motor: sem React, sem banco, com a data vinda da análise. Os textos saem com `tx` (traduzidos).
 */
import type { Analise as AnaliseCompleta } from './analise'
import type { MesDaTrajetoria } from './trajetoria'
import type { Objetivo } from './memoria'
import { fmtPct, fmtValor, LOCAL_DAS_DATAS, MESES_NOME, mesEAno, noMeioDaFrase } from './format'
import { tx } from './textos'

// ---------- tipos ----------

/** A análise sem o capítulo: a própria análise chama `capituloDe` no fim (lib/analise.ts) e guarda em `analise.capitulo`. */
export type Analise = Omit<AnaliseCompleta, 'capitulo'>

export type IdCapitulo = 'primeiros-passos' | 'tempestade' | 'virada' | 'reconstrucao' | 'base' | 'crescimento' | 'cruzeiro' | 'alerta'
export interface MesRef { ano: number; mes: number }

export interface InfoCapitulo {
  id: IdCapitulo
  nome: string
  icone: string
  /** Bom (verde), atenção (laranja), difícil (vermelho) ou neutro (azul). */
  tom: 'bom' | 'medio' | 'ruim' | 'neutro'
  /** Chegar nele é motivo de festa. */
  positivo: boolean
}

export interface PontoDaCurva extends MesRef {
  atual: boolean
  folego: number | null
  divida: number | null
  guardado: number | null
  sobra: number | null
}

export interface TrechoDaHistoria {
  capitulo: IdCapitulo
  de: MesRef
  ate: MesRef
  folego: number
}

export interface Conquista {
  id: string
  icone: string
  titulo: string
  /** O número grande, já formatado. */
  valor: string
  frase: string
  forca: number
}

export interface LinhaAntesAgora {
  id: string
  icone: string
  rotulo: string
  antes: number
  agora: number
  formato: 'valor' | 'pontos' | 'meses'
  /** O número melhorar é ele subir (sobra, guardado) ou descer (dívida, gastos, juros). */
  melhor: 'sobe' | 'desce'
}

export interface MudancaDoMes { icone: string; texto: string; tom: 'bom' | 'medio' | 'ruim' }

export interface ProjecaoDoMes extends MesRef {
  entra: number
  compromissos: number
  diaADia: number
  sobra: number
  /** Entre um mês puxado e um mês bom (p10 e p90 dos cenários); null sem cenários. */
  faixa: [number, number] | null
  /** De onde saiu: dos cenários do Cairo (com a renda que ele conhece ou com a média) ou só da média dos meses. */
  fonte: 'cenarios' | 'cenarios-com-media' | 'media'
  cenarios: number
  /** O que a pessoa tem posto nas dívidas além das parcelas (0 sem isso): se continuar, sai da sobra. */
  extraDividas: number
  /** A sobra depois desse extra (igual à sobra quando não há extra). */
  ficaComVoce: number
  mudancas: MudancaDoMes[]
}

export interface PontoProjetado extends MesRef {
  divida: number | null
  /** O que vai para as dívidas no mês (parcelas + o extra de agora). */
  paraDividas: number
  dinheiro: number
  /** Faixa do dinheiro (meses que variam como os da pessoa variam). */
  faixa: [number, number]
  sobra: number
}

export interface Marco extends MesRef {
  id: string
  icone: string
  titulo: string
  tom: 'bom' | 'medio'
}

export interface ProjecaoSeisMeses {
  pontos: PontoProjetado[]
  marcos: Marco[]
  dividaHoje: number | null
  dinheiroHoje: number
  /** O dinheiro de partida é o guardado (bancos, investimentos ou metas); senão, a linha é a sobra que se acumula. */
  sabeGuardado: boolean
  /** No ritmo de agora, o mês em que a dívida acaba (até 3 anos; null sem dívida ou além disso). */
  semDividasEm: MesRef | null
  /** O ritmo usado: renda, gasto fora das dívidas, o que vai para as dívidas por mês e o extra além das parcelas. */
  base: { renda: number; gastos: number; paraDividas: number; extra: number; meses: number; desdeAVirada: boolean }
  frase: string
}

export interface ProximoCapitulo {
  capitulo: IdCapitulo
  falta: string
  quando: MesRef | null
  /** 0 a 1, quanto do caminho já foi feito (null quando não dá para medir). */
  progresso: number | null
}

export interface Transicao {
  de: IdCapitulo
  para: IdCapitulo
  em: MesRef
  /** A mudança começou há até 6 meses (o capítulo novo ainda é novidade). */
  recente: boolean
  folegoAntes: number
  folegoDepois: number
}

export type IdSecao =
  | 'abertura' | 'conquistas' | 'antes-agora' | 'proximo-mes' | 'seis-meses' | 'proximo-capitulo' | 'historia'
  | 'planejamento' | 'pergunta' | 'manchete' | 'perfil' | 'agora' | 'passo' | 'objetivo' | 'firmeza' | 'faixas'

export interface Jornada {
  capitulo: InfoCapitulo
  /** Este é o capítulo N da história que o app conhece. */
  numero: number
  desde: MesRef | null
  transicao: Transicao | null
  curva: PontoDaCurva[]
  folego: number | null
  historia: TrechoDaHistoria[]
  titulo: string
  narrativa: string[]
  conquistas: Conquista[]
  antesEAgora: LinhaAntesAgora[] | null
  proximoMes: ProjecaoDoMes | null
  seisMeses: ProjecaoSeisMeses | null
  proximo: ProximoCapitulo | null
  /** Quantos meses de história sustentam a leitura. */
  mesesLidos: number
}

// ---------- os capítulos ----------

export function infoCapitulo(id: IdCapitulo): InfoCapitulo {
  switch (id) {
    case 'primeiros-passos': return { id, nome: tx('Primeiros passos'), icone: 'bussola', tom: 'neutro', positivo: false }
    case 'tempestade': return { id, nome: tx('Apagando incêndios'), icone: 'alerta', tom: 'ruim', positivo: false }
    case 'virada': return { id, nome: tx('A virada'), icone: 'sobe', tom: 'bom', positivo: true }
    case 'reconstrucao': return { id, nome: tx('Saindo das dívidas'), icone: 'divida', tom: 'medio', positivo: true }
    case 'base': return { id, nome: tx('Construindo a base'), icone: 'cofre', tom: 'bom', positivo: true }
    case 'crescimento': return { id, nome: tx('Fazendo crescer'), icone: 'investir', tom: 'bom', positivo: true }
    case 'cruzeiro': return { id, nome: tx('Em equilíbrio'), icone: 'balanca', tom: 'neutro', positivo: true }
    case 'alerta': return { id, nome: tx('Ajustando a rota'), icone: 'bussola', tom: 'medio', positivo: false }
  }
}

/** A ordem de "melhor" dos capítulos, para dizer se uma mudança foi para cima. */
const NIVEL: Record<IdCapitulo, number> = { tempestade: 0, alerta: 1, 'primeiros-passos': 1, reconstrucao: 2, virada: 3, cruzeiro: 3, base: 4, crescimento: 5 }
/** Passar de um capítulo para o outro: 1 é subir, -1 é descer, 0 é ficar no mesmo patamar (chegar na virada é sempre subir). */
export const direcaoDoCapitulo = (de: IdCapitulo, para: IdCapitulo): 1 | 0 | -1 => (para === 'virada' || NIVEL[para] > NIVEL[de] ? 1 : NIVEL[para] < NIVEL[de] ? -1 : 0)

// ---------- apoio ----------

const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const media = (xs: number[]) => (xs.length ? soma(xs) / xs.length : 0)
const mediana = (xs: number[]) => {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const desvio = (xs: number[]) => { const m = media(xs); return Math.sqrt(media(xs.map((x) => (x - m) ** 2))) }
const entre = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n))
const lin = (x: number, a: number, b: number) => entre((x - a) / (b - a))
const centavos = (n: number) => Math.round(n * 100) / 100
const quantil = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b)
  if (!s.length) return 0
  const i = (s.length - 1) * q
  const lo = Math.floor(i)
  return s[lo] + (s[Math.min(s.length - 1, lo + 1)] - s[lo]) * (i - lo)
}
const chave = (m: MesRef) => m.ano * 12 + m.mes - 1
/** O que saiu no mês fora o que foi para as dívidas (o gasto que continua quando elas acabam). */
const foraDasDividas = (m: MesDaTrajetoria) => m.saidas - Math.min(m.saidas, m.pagouDivida)
const doChave = (k: number): MesRef => ({ ano: Math.floor(k / 12), mes: (k % 12) + 1 })
const nomeMes = (m: MesRef) => noMeioDaFrase(MESES_NOME[m.mes - 1])
const ref = (m: MesRef): MesRef => ({ ano: m.ano, mes: m.mes })

/** A renda e o gasto de referência: a mediana dos meses bem registrados (estável, não muda com um mês só). */
function referencias(a: Analise) {
  const t = a.trajetoria
  const bons = t.filter((m) => m.noFluxo)
  const lancados = t.filter((m) => m.lancado && !m.atual)
  const renda = bons.length >= 2 ? mediana(bons.map((m) => m.entradas)) : a.renda > 0 ? a.renda : mediana(lancados.map((m) => m.entradas).filter((x) => x > 0))
  const gastos = bons.length >= 2 ? mediana(bons.map((m) => m.saidas)) : a.gastos > 0 ? a.gastos : mediana(lancados.map((m) => m.saidas).filter((x) => x > 0))
  return { renda: renda > 0 ? renda : gastos, gastos: gastos > 0 ? gastos : renda }
}

// ---------- 1. o fôlego de cada mês ----------

const PESOS_DO_FOLEGO = { fluxo: 30, peso: 22, rumo: 10, guardar: 12, reserva: 18, juros: 8 } as const

/** O fôlego de cada mês da trajetória (null quando o mês não tem o que medir). */
export function curvaDe(a: Analise): PontoDaCurva[] {
  const t = a.trajetoria
  const { renda, gastos } = referencias(a)
  if (!(renda > 0)) return t.map((m) => ({ ano: m.ano, mes: m.mes, atual: m.atual, folego: null, divida: m.divida, guardado: m.guardado, sobra: null }))
  const sabeGuardar = t.some((m) => m.guardado !== null || Math.abs(m.guardou) > 0.009)
  const algumJuro = t.some((m) => m.jurosPagos > 0.009)
  // quem só lança entradas e saídas (sem dívida nem guardado) tem o fôlego só pela sobra; os outros precisam de duas medidas
  const minimoDePartes = sabeGuardar || algumJuro || t.some((m) => m.divida !== null) ? 2 : 1
  let guardadoAntes: number | null = null
  return t.map((m) => {
    const partes: [number, number][] = []
    // a sobra do mês (no atual, a previsão de como ele fecha)
    let sobra: number | null = null
    if (m.noFluxo) {
      sobra = m.sobra
      partes.push([PESOS_DO_FOLEGO.fluxo, m.entradas > 0 ? lin(m.sobra / m.entradas, -0.3, 0.3) : 0])
    } else if (m.atual && a.mes && a.mes.entradasPrevistas > 0) {
      sobra = a.mes.resultadoPrevisto
      partes.push([PESOS_DO_FOLEGO.fluxo, lin(a.mes.resultadoPrevisto / a.mes.entradasPrevistas, -0.3, 0.3)])
    }
    // quantos meses de renda se deve (pesa mais no começo: dever 1 mês já pesa bastante)
    if (m.divida !== null) {
      partes.push([PESOS_DO_FOLEGO.peso, 1 - Math.pow(entre(m.divida / (renda * 8)), 0.6)])
      // a dívida andou para baixo (pagou) ou para cima (pegou mais)
      const mexeu = m.pagouDivida > 0.009 || m.dividaNova > 0.009
      if (mexeu && !(m.atual && m.dividaNova <= 0.009)) partes.push([PESOS_DO_FOLEGO.rumo, lin((m.pagouDivida - m.dividaNova) / renda, -0.3, 0.15)])
    }
    // o que foi guardado no mês (a transferência para a caixinha ou o quanto o guardado cresceu)
    if (sabeGuardar) {
      const cresceu = m.guardado !== null && guardadoAntes !== null ? m.guardado - guardadoAntes : 0
      const guardou = Math.max(m.guardou, cresceu)
      if (!m.atual || guardou > 0) partes.push([PESOS_DO_FOLEGO.guardar, lin(guardou / renda, -0.15, 0.2)])
    }
    if (m.guardado !== null) {
      partes.push([PESOS_DO_FOLEGO.reserva, Math.pow(entre(m.guardado / (gastos * 6)), 0.7)])
      guardadoAntes = m.guardado
    }
    if (algumJuro && (m.lancado || m.atual)) partes.push([PESOS_DO_FOLEGO.juros, 1 - lin(m.jurosPagos / renda, 0, 0.05)])
    const pesos = soma(partes.map(([p]) => p))
    // sem a sobra nem a dívida não dá para dizer como o mês foi
    const temBase = sobra !== null || m.divida !== null
    const folego = partes.length >= minimoDePartes && temBase && (m.lancado || m.atual || m.divida !== null) ? Math.round(100 * soma(partes.map(([p, v]) => p * v)) / pesos) : null
    return { ano: m.ano, mes: m.mes, atual: m.atual, folego, divida: m.divida, guardado: m.guardado, sobra }
  })
}

// ---------- 2. a virada (ponto de mudança) ----------

interface Corte { k: number; diferenca: number; forca: number }

/** O ponto em que a série muda de patamar e fica (null sem mudança clara). `k` é o primeiro ponto do "depois". */
export function pontoDeMudanca(xs: number[], minimo = 12): Corte | null {
  const n = xs.length
  if (n < 4) return null
  let melhor: Corte | null = null
  for (let k = 2; k <= n - 2; k++) {
    const a = xs.slice(0, k), b = xs.slice(k)
    const d = media(b) - media(a)
    const forca = Math.abs(d) * Math.sqrt((k * (n - k)) / n)
    if (!melhor || forca > melhor.forca) melhor = { k, diferenca: d, forca }
  }
  if (!melhor || Math.abs(melhor.diferenca) < minimo || melhor.forca < minimo * 1.3) return null
  // os dois lados são patamares de verdade, não um mês fora da curva: as medianas também ficam longe uma da outra
  const dm = mediana(xs.slice(melhor.k)) - mediana(xs.slice(0, melhor.k))
  if (Math.sign(dm) !== Math.sign(melhor.diferenca) || Math.abs(dm) < minimo * 0.66) return null
  return melhor
}

// ---------- 3. o capítulo ----------

interface Agregado {
  folego: number
  sobra: number | null
  sobraFracao: number | null
  entradas: number | null
  saidas: number | null
  dividaInicio: number | null
  dividaFim: number | null
  dividaMax: number | null
  guardadoInicio: number | null
  guardadoFim: number | null
  guardou: number
  pagou: number
  nova: number
  juros: number
  meses: number
}

function agregar(t: MesDaTrajetoria[], c: PontoDaCurva[]): Agregado {
  const bons = t.filter((m) => m.noFluxo)
  const dividas = t.map((m) => m.divida).filter((x): x is number => x !== null)
  const guardados = t.map((m) => m.guardado).filter((x): x is number => x !== null)
  const e = bons.length ? media(bons.map((m) => m.entradas)) : null
  const s = bons.length ? media(bons.map((m) => m.saidas)) : null
  return {
    folego: media(c.map((p) => p.folego).filter((x): x is number => x !== null)),
    sobra: e !== null && s !== null ? e - s : null,
    sobraFracao: e !== null && s !== null && e > 0 ? (e - s) / e : null,
    entradas: e, saidas: s,
    dividaInicio: dividas.length ? dividas[0] : null, dividaFim: dividas.length ? dividas[dividas.length - 1] : null,
    dividaMax: dividas.length ? Math.max(...dividas) : null,
    guardadoInicio: guardados.length ? guardados[0] : null, guardadoFim: guardados.length ? guardados[guardados.length - 1] : null,
    guardou: soma(t.map((m) => m.guardou)), pagou: soma(t.map((m) => m.pagouDivida)), nova: soma(t.map((m) => m.dividaNova)),
    juros: media(t.filter((m) => !m.atual).map((m) => m.jurosPagos)), meses: t.length,
  }
}

/** O capítulo de um trecho da história, só pelos números dele (sem o que só se sabe hoje, como o atraso). */
function capituloDoTrecho(g: Agregado, renda: number, gastos: number): IdCapitulo {
  const pesoDivida = g.dividaFim !== null && renda > 0 ? g.dividaFim / renda : 0
  const dividaSubiu = g.dividaInicio !== null && g.dividaFim !== null && g.dividaFim > g.dividaInicio * 1.1 && g.nova > 0
  const dividaCaiu = g.dividaInicio !== null && g.dividaFim !== null && g.dividaFim < g.dividaInicio * 0.92
  const negativo = g.sobraFracao !== null && g.sobraFracao < -0.03
  if (g.folego < 32 || (negativo && (dividaSubiu || pesoDivida >= 2))) return 'tempestade'
  if (pesoDivida >= 2) return negativo ? 'tempestade' : 'reconstrucao'
  if (negativo) return 'alerta'
  if (pesoDivida >= 0.8 && dividaCaiu) return 'reconstrucao'
  if (g.guardadoFim !== null && gastos > 0 && g.guardadoFim >= gastos * 6) return 'crescimento'
  if ((g.sobraFracao ?? 0) >= 0.08 || (g.guardadoFim !== null && g.guardadoInicio !== null && g.guardadoFim > g.guardadoInicio) || g.guardou > 0) return 'base'
  return 'cruzeiro'
}

/** O capítulo de hoje, com tudo o que se sabe agora (atraso, previsão do mês, reserva, fase da análise). */
function capituloDeAgora(a: Analise, g: Agregado, renda: number, pontos: number): IdCapitulo {
  if (!a.temFluxo && pontos < 3) return 'primeiros-passos'
  const divida = a.dividas?.total ?? g.dividaFim ?? 0
  const pesoParcelas = a.renda > 0 ? (a.dividas?.parcelasMes ?? 0) / a.renda : 0
  const atrasoForte = a.atrasoTotal > Math.max(50, renda * 0.1)
  const sobraNegativa = a.temFluxo ? a.sobra < 0 : (g.sobra ?? 0) < 0
  const mesNegativo = a.mes ? a.mes.resultadoPrevisto < 0 : false
  const dividaSubindo = g.dividaInicio !== null && g.dividaFim !== null && g.dividaFim > g.dividaInicio * 1.1 && g.nova > 0
  const pesada = divida > 0 && (divida >= renda * 2 || pesoParcelas >= 0.25 || Boolean(a.dividas?.temCara))
  if (atrasoForte || (sobraNegativa && (dividaSubindo || divida >= renda * 3)) || (sobraNegativa && mesNegativo && divida > 0)) return 'tempestade'
  if (pesada) return sobraNegativa ? 'tempestade' : 'reconstrucao'
  if (sobraNegativa) return 'alerta'
  if (a.fase === 'crescer' || (a.reserva !== null && a.reserva.meses >= a.reserva.alvoMeses)) return 'crescimento'
  if (a.sobraFracao >= 0.08 || a.guardando > 0 || (g.guardadoFim !== null && g.guardadoInicio !== null && g.guardadoFim > g.guardadoInicio * 1.02)) return 'base'
  if (a.tendenciaGastos !== null && a.tendenciaGastos > 0.03 && a.sobraFracao < 0.05) return 'alerta'
  return 'cruzeiro'
}

/** O que importa da jornada sem as projeções (barato: o retrato e o Kairo das outras telas usam). */
export interface Leitura {
  capitulo: IdCapitulo
  curva: PontoDaCurva[]
  historia: TrechoDaHistoria[]
  transicao: Transicao | null
  desde: MesRef | null
  /** Os meses do trecho de agora (depois da virada, se houver), para as médias do "ritmo de agora". */
  agora: { inicio: number; fim: number }
}

/** Por quantos meses (contando o de agora) uma mudança de fase ainda é novidade. */
const MESES_DE_NOVIDADE = 6

export function lerJornada(a: Analise): Leitura {
  const curva = curvaDe(a)
  const { renda, gastos } = referencias(a)
  // a série começa no primeiro mês que tem o que medir; os buracos no meio ficam de fora do ponto de mudança. O mês aberto
  // também: ele é previsão, e um mês só (bom ou ruim) não é fase nova. Ele entra no último trecho, para mostrar.
  const idx = curva.map((p, i) => (p.folego !== null && !p.atual ? i : -1)).filter((i) => i >= 0)
  const iAtual = curva.findIndex((p) => p.atual && p.folego !== null)
  const xs = idx.map((i) => curva[i].folego!)
  const t = a.trajetoria
  const fatia = (i0: number, i1: number) => ({ t: t.slice(i0, i1 + 1), c: curva.slice(i0, i1 + 1) })

  // os trechos: o ponto de mudança na série toda e, se o "antes" for longo, mais um dentro dele
  const cortes: number[] = []
  const c1 = pontoDeMudanca(xs)
  if (c1) {
    cortes.push(c1.k)
    const c0 = pontoDeMudanca(xs.slice(0, c1.k), 14)
    if (c0) cortes.unshift(c0.k)
  }
  const limites = [0, ...cortes, xs.length]
  const trechos: { i0: number; i1: number; g: Agregado }[] = []
  for (let j = 0; j + 1 < limites.length; j++) {
    if (!xs.length) break
    const i0 = idx[limites[j]]
    const i1 = j + 2 === limites.length && iAtual > idx[limites[j + 1] - 1] ? iAtual : idx[limites[j + 1] - 1]
    const f = fatia(i0, i1)
    trechos.push({ i0, i1, g: agregar(f.t, f.c) })
  }
  const ultimo = trechos[trechos.length - 1]
  const gAgora = ultimo ? ultimo.g : agregar(t.slice(-3), curva.slice(-3))
  const natural = capituloDeAgora(a, gAgora, renda, xs.length)

  // a mudança de patamar mais recente, se o "depois" começou há até 6 meses (o capítulo novo ainda é novidade; depois disso
  // a pessoa já vive o capítulo de agora, e a virada fica na história)
  let transicao: Transicao | null = null
  let capitulo = natural
  if (trechos.length >= 2 && natural !== 'primeiros-passos') {
    const antes = trechos[trechos.length - 2], depois = ultimo
    const deCap = capituloDoTrecho(antes.g, renda, gastos)
    const subiu = depois.g.folego - antes.g.folego
    const recente = curva.length - depois.i0 <= MESES_DE_NOVIDADE
    const em = ref(curva[depois.i0])
    if (subiu >= 12 && natural !== 'tempestade') {
      const deDificil = deCap === 'tempestade' || deCap === 'reconstrucao' || deCap === 'alerta' || antes.g.folego < 45
      if (recente && deDificil) capitulo = 'virada'
      transicao = { de: deCap, para: capitulo, em, recente, folegoAntes: Math.round(antes.g.folego), folegoDepois: Math.round(depois.g.folego) }
    } else if (subiu <= -12) {
      if (recente && natural !== 'tempestade' && NIVEL[deCap] >= NIVEL.cruzeiro) capitulo = 'alerta'
      transicao = { de: deCap, para: capitulo, em, recente, folegoAntes: Math.round(antes.g.folego), folegoDepois: Math.round(depois.g.folego) }
    }
  }

  // a história: cada trecho com o seu capítulo (o último é o de agora); trechos vizinhos iguais viram um só
  const historia: TrechoDaHistoria[] = []
  trechos.forEach((x, j) => {
    const cap = j === trechos.length - 1 ? capitulo : capituloDoTrecho(x.g, renda, gastos)
    const anterior = historia[historia.length - 1]
    if (anterior && anterior.capitulo === cap) {
      anterior.ate = ref(curva[x.i1])
      anterior.folego = Math.round((anterior.folego + x.g.folego) / 2)
    } else historia.push({ capitulo: cap, de: ref(curva[x.i0]), ate: ref(curva[x.i1]), folego: Math.round(x.g.folego) })
  })
  if (transicao && historia.length >= 2) transicao.de = historia[historia.length - 2].capitulo
  if (transicao && transicao.de === transicao.para) transicao = null
  const desde = historia.length && ultimo ? historia[historia.length - 1].de : null
  return { capitulo, curva, historia, transicao, desde, agora: ultimo ? { inicio: ultimo.i0, fim: ultimo.i1 } : { inicio: Math.max(0, t.length - 4), fim: t.length - 1 } }
}

/** Só o capítulo de hoje e a mudança (para o retrato da análise e para o Kairo das outras telas). */
export function capituloDe(a: Analise): { id: IdCapitulo; transicao: Transicao | null } {
  const l = lerJornada(a)
  return { id: l.capitulo, transicao: l.transicao }
}

/**
 * A marca da fase nova que merece comemoração (mudou há pouco, para um capítulo bom, com mais fôlego), guardada em
 * perfil.dispensadas quando a pessoa vê a comemoração no Consultor. Até lá, o Kairo das outras telas aponta para ela.
 */
export function marcaDaFaseNova(c: { id: IdCapitulo; transicao: Transicao | null }): string | null {
  const t = c.transicao
  if (!t || !t.recente || !infoCapitulo(c.id).positivo || t.folegoDepois <= t.folegoAntes) return null
  return `fase-vista:${c.id}:${t.em.ano}-${String(t.em.mes).padStart(2, '0')}`
}

// ---------- 4. conquistas e antes × agora ----------

function conquistasDe(a: Analise, l: Leitura, cap: IdCapitulo): Conquista[] {
  const t = a.trajetoria
  const { renda } = referencias(a)
  const fechados = t.filter((m) => !m.atual)
  const out: Conquista[] = []
  const desdeAVirada = l.transicao && l.transicao.folegoDepois > l.transicao.folegoAntes ? l.transicao.em : null

  // a dívida caiu: do maior saldo da janela (ou do começo da virada) até hoje
  const comDivida = t.map((m, i) => ({ m, i })).filter((x) => x.m.divida !== null)
  if (comDivida.length >= 2) {
    const pico = comDivida.reduce((p, x) => (x.m.divida! > p.m.divida! ? x : p))
    const hoje = comDivida[comDivida.length - 1].m.divida!
    const caiu = pico.m.divida! - hoje
    if (pico.i < comDivida[comDivida.length - 1].i && caiu >= Math.max(300, renda * 0.3) && caiu / pico.m.divida! >= 0.1) {
      out.push({
        id: 'divida-caiu', icone: 'desce', titulo: hoje <= 0.5 ? tx('Você zerou as dívidas') : tx('Sua dívida caiu {0}', fmtPct(caiu / pico.m.divida!)),
        valor: `−${fmtValor(caiu)}`,
        frase: hoje <= 0.5 ? tx('Em {0}, você devia {1}. Hoje não deve nada.', nomeMes(pico.m), fmtValor(pico.m.divida!))
          : tx('Em {0}, você devia {1}. Hoje deve {2}.', nomeMes(pico.m), fmtValor(pico.m.divida!), fmtValor(hoje)),
        forca: 90 + Math.min(40, (caiu / Math.max(1, renda)) * 10),
      })
    }
  }
  // dívidas quitadas
  const quitadas = [...new Set(t.flatMap((m) => m.quitou))]
  if (quitadas.length) {
    out.push({
      id: 'quitou', icone: 'check', titulo: quitadas.length === 1 ? tx('Você quitou uma dívida') : tx('Você quitou {0} dívidas', quitadas.length),
      valor: String(quitadas.length), frase: quitadas.slice(0, 3).join(', ') + (quitadas.length > 3 ? ` +${quitadas.length - 3}` : ''),
      forca: 85 + quitadas.length * 6,
    })
  }
  // pago em dívidas nos últimos 6 meses
  const ultimos6 = t.slice(-6)
  const pago6 = soma(ultimos6.map((m) => m.pagouDivida))
  if (pago6 >= Math.max(200, renda * 0.3)) {
    out.push({ id: 'pagou', icone: 'acordo', titulo: tx('Você atacou as dívidas'), valor: fmtValor(pago6), frase: tx('Foi o que você pôs nas dívidas nos últimos 6 meses.'), forca: 55 + Math.min(25, (pago6 / Math.max(1, renda)) * 5) })
  }
  // o guardado cresceu
  const comGuardado = t.filter((m) => m.guardado !== null)
  if (comGuardado.length >= 2) {
    // desde a virada: o último mês de antes dela (o ponto de partida), senão o primeiro depois
    const base = desdeAVirada
      ? [...comGuardado].reverse().find((m) => chave(m) < chave(desdeAVirada)) ?? comGuardado.find((m) => chave(m) >= chave(desdeAVirada)) ?? comGuardado[0]
      : comGuardado.reduce((p, m) => (m.guardado! < p.guardado! ? m : p))
    const hoje = comGuardado[comGuardado.length - 1].guardado!
    const cresceu = hoje - base.guardado!
    if (cresceu >= Math.max(200, renda * 0.15) && chave(base) < chave(comGuardado[comGuardado.length - 1])) {
      out.push({
        id: 'guardado', icone: 'cofre', titulo: tx('Seu dinheiro guardado cresceu'), valor: `+${fmtValor(cresceu)}`,
        frase: base.guardado! < 1 ? tx('Em {0}, você não tinha nada guardado. Hoje tem {1}.', nomeMes(base), fmtValor(hoje)) : tx('Em {0}, você tinha {1} guardado. Hoje tem {2}.', nomeMes(base), fmtValor(base.guardado!), fmtValor(hoje)),
        forca: 80 + Math.min(30, (cresceu / Math.max(1, renda)) * 8),
      })
    }
  } else {
    const guardou6 = soma(ultimos6.map((m) => m.guardou))
    if (guardou6 >= Math.max(150, renda * 0.1)) out.push({ id: 'guardou', icone: 'cofre', titulo: tx('Você guardou dinheiro'), valor: fmtValor(guardou6), frase: tx('Foi o que você passou para guardar nos últimos 6 meses.'), forca: 75 })
  }
  // meses seguidos no azul, até o último fechado
  let azul = 0
  for (let i = fechados.length - 1; i >= 0; i--) { if (fechados[i].noFluxo && fechados[i].sobra > 0) azul++; else break }
  if (azul >= 2) out.push({ id: 'azul', icone: 'sobe', titulo: tx('{0} meses seguidos no azul', azul), valor: String(azul), frase: tx('Todo mês, entrou mais do que saiu.'), forca: 50 + azul * 6 })
  // antes × depois da virada: sobra, gastos, renda e juros
  const antes = l.transicao ? t.slice(0, chave(l.transicao.em) - chave(t[0])) : []
  const depois = l.transicao ? t.slice(chave(l.transicao.em) - chave(t[0])) : []
  const mediaDe = (xs: MesDaTrajetoria[], f: (m: MesDaTrajetoria) => number) => { const b = xs.filter((m) => m.noFluxo); return b.length ? media(b.map(f)) : null }
  if (l.transicao && antes.length && depois.length) {
    const sa = mediaDe(antes, (m) => m.sobra), sd = mediaDe(depois, (m) => m.sobra)
    if (sa !== null && sd !== null && sd - sa >= Math.max(100, renda * 0.08)) {
      const quando = nomeMes(l.transicao.em)
      const frase = sa >= 0
        ? tx('Antes, sobravam {0} por mês. Depois de {1}, sobram {2}.', fmtValor(sa), quando, fmtValor(sd))
        : sd >= 0
          ? tx('Antes, faltavam {0} por mês. Depois de {1}, sobram {2}.', fmtValor(-sa), quando, fmtValor(sd))
          : tx('Antes, faltavam {0} por mês. Depois de {1}, faltam {2}.', fmtValor(-sa), quando, fmtValor(-sd))
      out.push({ id: 'sobra', icone: 'carteira', titulo: sa < 0 && sd >= 0 ? tx('O mês voltou a fechar') : tx('Sobra mais todo mês'), valor: `+${fmtValor(sd - sa)}`, frase, forca: sa < 0 && sd >= 0 ? 78 : 70 })
    }
    // o gasto fora das dívidas (pagar dívida a mais não é gastar mais)
    const ga = mediaDe(antes, foraDasDividas), gd = mediaDe(depois, foraDasDividas)
    if (ga !== null && gd !== null && ga > 0 && (ga - gd) / ga >= 0.1) {
      out.push({ id: 'gastos', icone: 'desce', titulo: tx('Gastos sob controle'), valor: `−${fmtPct((ga - gd) / ga)}`, frase: tx('Fora as dívidas, você gasta {0} a menos por mês do que antes.', fmtValor(ga - gd)), forca: 62 })
    }
    const pa = mediaDe(antes, (m) => m.pagouDivida), pd = mediaDe(depois, (m) => m.pagouDivida)
    if (pa !== null && pd !== null && pd - pa >= Math.max(150, renda * 0.08) && !out.some((c) => c.id === 'pagou')) {
      out.push({ id: 'pagou', icone: 'acordo', titulo: tx('Mais dinheiro nas dívidas'), valor: `+${fmtValor(pd - pa)}`, frase: tx('Antes, iam {0} por mês para as dívidas. Agora, {1}.', fmtValor(pa), fmtValor(pd)), forca: 66 })
    }
    const ra = mediaDe(antes, (m) => m.entradas), rd = mediaDe(depois, (m) => m.entradas)
    if (ra !== null && rd !== null && ra > 0 && (rd - ra) / ra >= 0.15) {
      const segurou = (gd ?? 0) <= (ga ?? 0) * 1.05
      out.push({ id: 'renda', icone: 'receber', titulo: tx('Entrou mais dinheiro'), valor: `+${fmtValor(rd - ra)}`, frase: segurou ? tx('Por mês, a mais do que antes. E você não deixou o gasto subir junto.') : tx('Por mês, a mais do que antes.'), forca: segurou ? 58 : 30 })
    }
    const ja = media(antes.filter((m) => !m.atual).map((m) => m.jurosPagos)), jd = media(depois.filter((m) => !m.atual).map((m) => m.jurosPagos))
    if (ja >= 30 && jd <= ja * 0.5) out.push({ id: 'juros', icone: 'calculadora', titulo: tx('Menos dinheiro em juros'), valor: `−${fmtPct((ja - jd) / ja)}`, frase: tx('Antes, iam {0} por mês em juros e tarifas. Agora, {1}.', fmtValor(ja), fmtValor(jd)), forca: 60 })
  }
  // em dia, com dívidas
  if (a.dividas && a.dividas.total > 0 && a.atrasoTotal <= 0.009 && (cap === 'virada' || cap === 'reconstrucao')) {
    out.push({ id: 'em-dia', icone: 'escudo', titulo: tx('Nenhuma conta atrasada'), valor: '0', frase: tx('Tudo o que já venceu está pago.'), forca: 40 })
  }
  // a reserva passou de um marco
  if (a.reserva && a.reserva.meses >= 1) {
    out.push({ id: 'reserva', icone: 'escudo', titulo: a.reserva.meses >= 3 ? tx('Reserva de {0} meses', Math.floor(a.reserva.meses)) : tx('Um mês de gastos guardado'), valor: fmtValor(a.reserva.tem), frase: tx('Se a renda parar, isso segura as contas por um tempo.'), forca: 45 + Math.min(20, a.reserva.meses * 3) })
  }
  // quem está no começo ou no aperto: as pequenas vitórias, sem inventar
  if ((cap === 'tempestade' || cap === 'primeiros-passos') && a.lancamentosPorMes >= 8) {
    out.push({ id: 'anota', icone: 'lista', titulo: tx('Você não largou o controle'), valor: String(a.lancamentosPorMes), frase: tx('Lançamentos por mês, em média. Enxergar é o primeiro passo para sair.'), forca: 20 })
  }
  return out.sort((x, y) => y.forca - x.forca).slice(0, 6)
}

function antesEAgoraDe(a: Analise, l: Leitura): LinhaAntesAgora[] | null {
  if (!l.transicao) return null
  const t = a.trajetoria
  const k = chave(l.transicao.em) - chave(t[0])
  const antes = t.slice(0, k), depois = t.slice(k)
  if (!antes.length || !depois.length) return null
  const linhas: LinhaAntesAgora[] = [{ id: 'folego', icone: 'bussola', rotulo: tx('Fôlego'), antes: l.transicao.folegoAntes, agora: l.transicao.folegoDepois, formato: 'pontos', melhor: 'sobe' }]
  const bons = (xs: MesDaTrajetoria[]) => xs.filter((m) => m.noFluxo)
  const ultimaCom = (xs: MesDaTrajetoria[], f: (m: MesDaTrajetoria) => number | null) => { for (let i = xs.length - 1; i >= 0; i--) { const v = f(xs[i]); if (v !== null) return v } return null }
  const da = ultimaCom(antes, (m) => m.divida), dd = ultimaCom(depois, (m) => m.divida)
  if (da !== null && dd !== null && (da > 0 || dd > 0)) linhas.push({ id: 'divida', icone: 'divida', rotulo: tx('Dívidas'), antes: da, agora: dd, formato: 'valor', melhor: 'desce' })
  const ba = bons(antes), bd = bons(depois)
  if (ba.length && bd.length) {
    const mediaDe = (xs: MesDaTrajetoria[], f: (m: MesDaTrajetoria) => number) => centavos(media(xs.map(f)))
    linhas.push({ id: 'sobra', icone: 'carteira', rotulo: tx('Sobra por mês'), antes: mediaDe(ba, (m) => m.sobra), agora: mediaDe(bd, (m) => m.sobra), formato: 'valor', melhor: 'sobe' })
    linhas.push({ id: 'gastos', icone: 'enviar', rotulo: tx('Gasto por mês, fora as dívidas'), antes: mediaDe(ba, foraDasDividas), agora: mediaDe(bd, foraDasDividas), formato: 'valor', melhor: 'desce' })
    const pa = mediaDe(ba, (m) => m.pagouDivida), pd = mediaDe(bd, (m) => m.pagouDivida)
    if (pa > 0.009 || pd > 0.009) linhas.push({ id: 'para-dividas', icone: 'acordo', rotulo: tx('Posto nas dívidas por mês'), antes: pa, agora: pd, formato: 'valor', melhor: dd !== null && dd > 0.5 ? 'sobe' : 'desce' })
  }
  const ga = ultimaCom(antes, (m) => m.guardado), gd = ultimaCom(depois, (m) => m.guardado)
  if (ga !== null && gd !== null) linhas.push({ id: 'guardado', icone: 'cofre', rotulo: tx('Guardado'), antes: ga, agora: gd, formato: 'valor', melhor: 'sobe' })
  const ja = media(antes.filter((m) => !m.atual).map((m) => m.jurosPagos)), jd = media(depois.filter((m) => !m.atual).map((m) => m.jurosPagos))
  if (ja > 0.009 || jd > 0.009) linhas.push({ id: 'juros', icone: 'calculadora', rotulo: tx('Juros por mês'), antes: centavos(ja), agora: centavos(jd), formato: 'valor', melhor: 'desce' })
  return linhas.length >= 2 ? linhas : null
}

// ---------- 5. o ritmo de agora e as projeções ----------

/** O ritmo de agora: os meses depois da virada (se houver 2 bem registrados), senão os 3 últimos que entram nas médias. */
function ritmoDeAgora(a: Analise, l: Leitura) {
  const t = a.trajetoria
  const fechados = t.filter((m) => !m.atual && m.noFluxo)
  let meses = fechados.slice(-3)
  let desdeAVirada = false
  if (l.transicao) {
    const depois = fechados.filter((m) => chave(m) >= chave(l.transicao!.em))
    if (depois.length >= 2) { meses = depois.slice(-4); desdeAVirada = true }
  }
  if (!meses.length) return null
  const renda = media(meses.map((m) => m.entradas))
  // o gasto que continua quando as dívidas acabam, e quanto vai para elas por mês
  const gastos = media(meses.map(foraDasDividas))
  const paraDividas = media(meses.map((m) => Math.min(m.saidas, m.pagouDivida)))
  // o que vai além das parcelas de hoje: a pessoa está adiantando (se continuar, a dívida acaba antes)
  const extra = a.dividas && a.dividas.total > 0.5 ? Math.max(0, paraDividas - a.dividas.parcelasMes) : 0
  // quanto os meses variam: o desvio da sobra no ritmo de agora (ou nos 6 últimos), pelo menos 5% da renda
  const variam = meses.length >= 3 ? meses : fechados.slice(-6)
  const sigma = Math.max(variam.length >= 3 ? desvio(variam.map((m) => m.sobra)) : 0, renda * 0.05)
  return { renda, gastos, paraDividas, extra: extra >= Math.max(50, renda * 0.02) ? extra : 0, sigma, meses: meses.length, desdeAVirada }
}
type Ritmo = NonNullable<ReturnType<typeof ritmoDeAgora>>

function proximoMesDe(a: Analise, ritmo: Ritmo | null): ProjecaoDoMes | null {
  if (!ritmo || !(ritmo.renda > 0)) return null
  const prox = doChave(chave(a.hoje) + 1)
  const iso = `${prox.ano}-${String(prox.mes).padStart(2, '0')}`
  let entra = ritmo.renda, compromissos = 0, diaADia = 0, sobra = 0
  let faixa: [number, number] | null = null
  let fonte: ProjecaoDoMes['fonte'] = 'media'
  let cenarios = 0
  // pelos cenários do Cairo: a renda que atrasa ou falta, as contas e parcelas marcadas, as faturas (com as compras novas
  // no cartão) e o dia a dia sorteado de dias reais da pessoa
  const g = a.cairo?.cenarios
  if (g && g.horizonte.ate.slice(0, 7) >= iso) {
    try {
      const mundos = g.gerar(160, 0x5eed + prox.mes)
      const r: number[] = [], c: number[] = [], d: number[] = []
      for (const m of mundos) {
        let rr = 0, cc = 0, dd = 0
        for (const f of m.fluxos) {
          if (f.dia.slice(0, 7) !== iso) continue
          const v = f.valor.centavos / 100
          if (f.sentido === 'entra' && (f.natureza === 'renda' || f.natureza === 'a_receber')) rr += v
          else if (f.sentido === 'sai' && f.natureza === 'dia_a_dia') dd += v
          else if (f.sentido === 'sai' && (f.natureza === 'obrigacao' || f.natureza === 'essencial' || f.natureza === 'conforto')) cc += v
        }
        r.push(rr); c.push(cc); d.push(dd)
      }
      cenarios = mundos.length
      // o Cairo só conhece a renda que se repete: se ela for bem menor que a do ritmo de agora, a média completa
      const usaMedia = mediana(r) < ritmo.renda * 0.6
      const sobras = mundos.map((_, i) => (usaMedia ? ritmo.renda : r[i]) - c[i] - d[i])
      entra = usaMedia ? ritmo.renda : mediana(r)
      compromissos = mediana(c)
      diaADia = mediana(d)
      sobra = mediana(sobras)
      faixa = [quantil(sobras, 0.1), quantil(sobras, 0.9)]
      fonte = usaMedia ? 'cenarios-com-media' : 'cenarios'
      // um dia a dia que não aparece nos cenários (sem histórico dia a dia) deixa a conta pela média
      if (diaADia <= 0.009 && compromissos < ritmo.gastos * 0.4) { fonte = 'media'; faixa = null }
    } catch { fonte = 'media'; faixa = null }
  }
  if (fonte === 'media') {
    // sem os cenários: as parcelas do calendário e o resto do gasto no ritmo de agora
    compromissos = parcelasDoMes(a, 1)
    diaADia = ritmo.gastos
    entra = ritmo.renda
    sobra = entra - compromissos - diaADia
    faixa = [sobra - 1.28 * ritmo.sigma, sobra + 1.28 * ritmo.sigma]
  }
  // o que muda no mês que vem
  const mudancas: MudancaDoMes[] = []
  for (const d of a.dividas?.ordem ?? []) {
    if (d.quitaSemExtra && d.parcela && chave(d.quitaSemExtra) === chave(a.hoje)) mudancas.push({ icone: 'check', tom: 'bom', texto: tx('A parcela de {0} ({1}) deixa de sair.', d.nome, fmtValor(d.parcela)) })
    else if (d.quitaSemExtra && d.parcela && chave(d.quitaSemExtra) === chave(prox)) mudancas.push({ icone: 'estrela', tom: 'bom', texto: tx('Última parcela de {0}.', d.nome) })
  }
  const prox2 = a.cartao?.proximas ?? []
  if (prox2.length >= 2 && prox2[0].valor > 0) {
    const dif = prox2[1].valor - prox2[0].valor
    if (Math.abs(dif) >= Math.max(100, ritmo.renda * 0.05)) mudancas.push({ icone: 'cartao', tom: dif < 0 ? 'bom' : 'medio', texto: dif < 0 ? tx('As parcelas no cartão ficam {0} mais leves.', fmtValor(-dif)) : tx('As parcelas no cartão ficam {0} mais pesadas.', fmtValor(dif)) })
  }
  return {
    ...prox, entra: centavos(entra), compromissos: centavos(compromissos), diaADia: centavos(diaADia), sobra: centavos(sobra),
    faixa: faixa ? [centavos(faixa[0]), centavos(faixa[1])] : null, fonte, cenarios, extraDividas: 0, ficaComVoce: centavos(sobra), mudancas: mudancas.slice(0, 3),
  }
}

/** Quanto sai em parcelas de dívida no mês `i` a partir de hoje (0 = este), pelo calendário de cada dívida. */
function parcelasDoMes(a: Analise, i: number) {
  const alvo = chave(a.hoje) + i
  return soma((a.dividas?.ordem ?? []).map((d) => (d.parcela && d.quitaSemExtra && chave(d.quitaSemExtra) >= alvo ? Math.min(d.parcela, d.restante) : 0)))
}

/**
 * Os próximos meses no ritmo de agora: cada dívida paga a parcela dela, e o extra que a pessoa tem posto vai para as dívidas
 * na ordem do plano (a que acaba primeiro libera a parcela dela). O que sobra se acumula; o 1º mês usa a conta do mês que vem
 * (os cenários do Cairo), para as duas telas dizerem o mesmo.
 */
function seisMesesDe(a: Analise, ritmo: Ritmo | null, prox: ProjecaoDoMes | null): ProjecaoSeisMeses | null {
  if (!ritmo || !(ritmo.renda > 0)) return null
  const t = a.trajetoria
  const ultimoGuardado = [...t].reverse().find((m) => m.guardado !== null)?.guardado ?? null
  const sabeGuardado = ultimoGuardado !== null
  const dinheiroHoje = ultimoGuardado ?? 0
  const dividaHoje = a.dividas?.total ?? (t[t.length - 1]?.divida ?? null)
  const abertas = (a.dividas?.ordem ?? []).filter((d) => d.restante > 0.5).map((d) => ({ ...d, falta: d.restante }))
  // sem a lista das dívidas (só o total), uma dívida só, paga no ritmo de agora
  if (!abertas.length && dividaHoje && dividaHoje > 0.5) {
    abertas.push({ id: 'todas', nome: '', restante: dividaHoje, falta: dividaHoje, parcela: ritmo.paraDividas || null, juros: null, quitaSemExtra: null } as (typeof abertas)[number])
  }
  const pontos: PontoProjetado[] = []
  const marcos: Marco[] = []
  let dinheiro = dinheiroHoje
  let semDividasEm: MesRef | null = null
  const gastoMes = Math.max(1, a.gastos || ritmo.gastos)
  const degraus = [{ meses: 1, id: 'colchao' }, { meses: 3, id: 'reserva-3' }, { meses: 6, id: 'reserva-6' }]
  let sobraAntes: number | null = null
  for (let i = 1; i <= 36; i++) {
    const mes = doChave(chave(a.hoje) + i)
    // juros só nas dívidas sem parcela fixa (cheque especial, rotativo): nas parceladas, eles já estão nas parcelas
    for (const d of abertas) if (!d.parcela && d.juros && d.falta > 0.5) d.falta *= 1 + d.juros / 100
    // as parcelas do mês
    let agendado = 0
    for (const d of abertas) {
      if (!d.parcela || d.falta <= 0.5) continue
      const vale = d.quitaSemExtra === null || chave(d.quitaSemExtra) >= chave(mes) || d.id === 'todas'
      if (!vale) continue
      const p = Math.min(d.parcela, d.falta)
      d.falta -= p; agendado += p
    }
    // o extra, na ordem do plano
    let extra = 0
    let livre = ritmo.extra
    for (const d of abertas) {
      if (livre <= 0.5) break
      if (d.falta <= 0.5) continue
      const p = Math.min(livre, d.falta)
      d.falta -= p; livre -= p; extra += p
    }
    // as que acabaram neste mês
    for (const d of abertas) {
      if (d.falta <= 0.5 && !('acabou' in d)) {
        Object.assign(d, { acabou: mes })
        if (i <= 6 && d.id !== 'todas') marcos.push({ ...mes, id: `quita-${d.id}`, icone: 'check', tom: 'bom', titulo: tx('Você quita {0}', d.nome) })
      }
    }
    const divida = soma(abertas.map((d) => Math.max(0, d.falta)))
    const sobra = i === 1 && prox ? prox.sobra - extra : ritmo.renda - ritmo.gastos - agendado - extra
    const antes = dinheiro
    dinheiro += sobra
    if (abertas.length && divida <= 0.5 && !semDividasEm) semDividasEm = mes
    if (i <= 6) {
      const k = 1.28 * ritmo.sigma * Math.sqrt(i)
      pontos.push({ ...mes, divida: dividaHoje === null ? null : centavos(divida), paraDividas: centavos(agendado + extra), dinheiro: centavos(dinheiro), faixa: [centavos(dinheiro - k), centavos(dinheiro + k)], sobra: centavos(sobra) })
      for (const d of degraus) {
        if (antes < gastoMes * d.meses && dinheiro >= gastoMes * d.meses && sabeGuardado) {
          marcos.push({ ...mes, id: d.id, icone: 'escudo', tom: 'bom', titulo: d.meses === 1 ? tx('Um mês de gastos guardado') : tx('{0} meses de gastos guardados', d.meses) })
        }
      }
      if (sobraAntes !== null && sobra - sobraAntes >= Math.max(100, ritmo.renda * 0.05)) {
        // dois meses seguidos subindo: fica o último degrau
        const anterior = marcos.findIndex((m) => m.id === `sobra-${i - 1}`)
        if (anterior >= 0) marcos.splice(anterior, 1)
        marcos.push({ ...mes, id: `sobra-${i}`, icone: 'sobe', tom: 'bom', titulo: tx('Sobra sobe para {0} por mês', fmtValor(sobra)) })
      }
      if (sobra < 0 && (sobraAntes === null || sobraAntes >= 0)) marcos.push({ ...mes, id: `aperta-${i}`, icone: 'alerta', tom: 'medio', titulo: tx('O mês começa a não fechar') })
    }
    sobraAntes = sobra
    if (i >= 6 && (semDividasEm || !abertas.length)) break
  }
  if (semDividasEm && chave(semDividasEm) - chave(a.hoje) <= 6) {
    // a última que acaba vira o "sem dívidas"
    for (let j = marcos.length - 1; j >= 0; j--) if (marcos[j].id.startsWith('quita-') && chave(marcos[j]) === chave(semDividasEm)) marcos.splice(j, 1)
    marcos.push({ ...semDividasEm, id: 'sem-dividas', icone: 'estrela', tom: 'bom', titulo: tx('Sem dívidas') })
  }
  for (const m of a.metas?.metas ?? []) {
    if (m.previsao && chave(m.previsao) - chave(a.hoje) >= 1 && chave(m.previsao) - chave(a.hoje) <= 6) marcos.push({ ...m.previsao, id: `meta-${m.id}`, icone: 'meta', tom: 'bom', titulo: tx('Meta completa: {0}', m.nome) })
  }
  marcos.sort((x, y) => chave(x) - chave(y))
  const fim = pontos[pontos.length - 1]
  const frase = !fim ? '' : dividaHoje && dividaHoje > 0.5
    ? (fim.divida! <= 0.5
      ? (sabeGuardado
        ? tx('No ritmo de agora, você fica sem dívidas em {0} e chega a {1} guardados em {2}.', mesEAno(semDividasEm!.ano, semDividasEm!.mes), fmtValor(fim.dinheiro), mesEAno(fim.ano, fim.mes))
        : tx('No ritmo de agora, você fica sem dívidas em {0}.', mesEAno(semDividasEm!.ano, semDividasEm!.mes)))
      : semDividasEm
        ? tx('No ritmo de agora, em {0} você deve {1} (hoje, {2}) e fica sem dívidas em {3}.', mesEAno(fim.ano, fim.mes), fmtValor(fim.divida!), fmtValor(dividaHoje), mesEAno(semDividasEm.ano, semDividasEm.mes))
        : tx('No ritmo de agora, em {0} você deve {1} (hoje, {2}).', mesEAno(fim.ano, fim.mes), fmtValor(fim.divida!), fmtValor(dividaHoje)))
    : sabeGuardado
      ? tx('No ritmo de agora, em {0} você tem {1} guardados.', mesEAno(fim.ano, fim.mes), fmtValor(fim.dinheiro))
      : fim.dinheiro >= 0 ? tx('No ritmo de agora, em 6 meses sobram {0} somando os meses.', fmtValor(fim.dinheiro)) : tx('No ritmo de agora, em 6 meses faltam {0} somando os meses.', fmtValor(-fim.dinheiro))
  return {
    pontos, marcos: marcos.slice(0, 6), dividaHoje, dinheiroHoje, sabeGuardado, semDividasEm,
    base: { renda: centavos(ritmo.renda), gastos: centavos(ritmo.gastos), paraDividas: centavos(ritmo.paraDividas), extra: centavos(ritmo.extra), meses: ritmo.meses, desdeAVirada: ritmo.desdeAVirada },
    frase,
  }
}

function proximoCapituloDe(a: Analise, cap: IdCapitulo, seis: ProjecaoSeisMeses | null, l: Leitura): ProximoCapitulo | null {
  const t = a.trajetoria
  const picoDivida = Math.max(0, ...t.map((m) => m.divida ?? 0))
  switch (cap) {
    case 'primeiros-passos': {
      const faltam = Math.max(1, 3 - a.mesesAnalisados)
      return { capitulo: 'cruzeiro', falta: faltam === 1 ? tx('Lançar mais 1 mês completo') : tx('Lançar mais {0} meses completos', faltam), quando: null, progresso: entre(a.mesesAnalisados / 3) }
    }
    case 'tempestade':
      return {
        capitulo: a.dividas?.total ? 'reconstrucao' : 'cruzeiro',
        falta: a.atrasoTotal > 0.009 ? tx('Pôr em dia {0} atrasado', fmtValor(a.atrasoTotal)) : a.sobra < 0 ? tx('Fechar o mês no azul: faltam {0} por mês', fmtValor(-a.sobra)) : tx('Parar a dívida de crescer'),
        quando: null, progresso: l.curva.at(-1)?.folego != null ? entre(l.curva.at(-1)!.folego! / 50) : null,
      }
    case 'virada': case 'reconstrucao':
      if (!a.dividas || a.dividas.total <= 0.5) return { capitulo: 'base', falta: tx('Guardar o primeiro mês de gastos'), quando: null, progresso: a.reserva ? entre(a.reserva.meses) : null }
      return {
        capitulo: 'base', falta: tx('Quitar os {0} que faltam', fmtValor(a.dividas.total)), quando: seis?.semDividasEm ?? null,
        progresso: picoDivida > 0 ? entre(1 - a.dividas.total / picoDivida) : null,
      }
    case 'base':
      if (a.reserva) return { capitulo: 'crescimento', falta: a.reserva.falta > 0 ? tx('Completar a reserva: faltam {0}', fmtValor(a.reserva.falta)) : tx('Pôr o que sobra para render'), quando: a.reserva.chegaEm, progresso: entre(a.reserva.meses / a.reserva.alvoMeses) }
      return { capitulo: 'crescimento', falta: tx('Juntar {0} meses de gastos', 6), quando: null, progresso: null }
    case 'crescimento':
      return a.patrimonio ? { capitulo: 'crescimento', falta: tx('Seguir: em 12 meses, o que é seu chega a {0}', fmtValor(a.patrimonio.em12)), quando: null, progresso: null } : null
    case 'cruzeiro':
      return { capitulo: 'base', falta: tx('Guardar todo mês: comece com {0}', fmtValor(Math.max(50, Math.round(a.renda * 0.1 / 10) * 10))), quando: null, progresso: a.reserva ? entre(a.reserva.meses / a.reserva.alvoMeses) : null }
    case 'alerta':
      return { capitulo: 'cruzeiro', falta: a.corte > 0 ? tx('Voltar a sobrar: cortar {0} por mês', fmtValor(a.corte)) : tx('Voltar ao ritmo de antes'), quando: null, progresso: null }
  }
}

// ---------- 6. o que o Kairo diz ----------

function narrativaDe(a: Analise, l: Leitura, cap: IdCapitulo, conquistas: Conquista[], seis: ProjecaoSeisMeses | null): { titulo: string; texto: string[] } {
  const ultimo = l.curva.filter((p) => p.folego !== null).at(-1)?.folego ?? null
  const melhor = conquistas[0]
  // o guardado de hoje pela mesma conta das conquistas e do antes × agora (os blocos dizem o mesmo número)
  const guardadoHoje = [...a.trajetoria].reverse().find((m) => m.guardado !== null)?.guardado ?? null
  switch (cap) {
    case 'primeiros-passos':
      return { titulo: tx('Começando a sua história'), texto: [a.mesesAnalisados === 1 ? tx('Com 1 mês completo lançado, ainda estou conhecendo o seu jeito.') : tx('Com {0} meses completos lançados, ainda estou conhecendo o seu jeito.', a.mesesAnalisados), tx('A cada mês lançado, esta tela fica mais sua.')] }
    case 'tempestade':
      return {
        titulo: tx('Hora de apagar incêndios'),
        texto: [
          a.atrasoTotal > 0.009 ? tx('Tem {0} atrasado, e cada dia de atraso custa.', fmtValor(a.atrasoTotal))
            : a.sobra < 0 ? tx('Nos últimos meses, saiu {0} a mais do que entrou, por mês.', fmtValor(-a.sobra))
              : tx('As dívidas estão crescendo mais rápido do que você paga.'),
          tx('Montei esta tela só com o que ajuda a sair disso: primeiro o que não pode esperar.'),
        ],
      }
    case 'virada':
      return {
        titulo: tx('Você virou o jogo'),
        texto: [
          l.transicao ? tx('Em {0}, sua vida financeira mudou de fase: você saiu de "{1}" e começou um capítulo novo.', nomeMes(l.transicao.em), infoCapitulo(l.transicao.de).nome) : tx('Sua vida financeira mudou de fase.'),
          melhor ? melhor.frase : '',
          tx('Olha tudo o que você fez e para onde isso leva.'),
        ].filter(Boolean),
      }
    case 'reconstrucao':
      return {
        titulo: tx('Saindo das dívidas'),
        texto: [
          seis?.semDividasEm ? tx('Faltam {0}. No ritmo de agora, você fica sem dívidas em {1}.', fmtValor(a.dividas?.total ?? 0), mesEAno(seis.semDividasEm.ano, seis.semDividasEm.mes)) : tx('Faltam {0}. Cada mês no azul encurta esse caminho.', fmtValor(a.dividas?.total ?? 0)),
          melhor && melhor.forca >= 70 ? melhor.frase : '',
        ].filter(Boolean),
      }
    case 'base':
      return {
        titulo: tx('Construindo a sua base'),
        texto: [
          tx('As dívidas não mandam mais no seu mês. Agora é juntar.'),
          guardadoHoje !== null && guardadoHoje > 0.5 && a.gastos > 0
            ? tx('Você tem {0} guardados: {1} de gastos.', fmtValor(guardadoHoje), fmtMesesCurto(guardadoHoje / a.gastos))
            : a.reserva ? tx('Você tem {0} guardados: {1} de gastos.', fmtValor(a.reserva.tem), fmtMesesCurto(a.reserva.meses))
              : a.sobraFracao > 0 ? tx('Sobram {0} do que entra. Guardando uma parte, a reserva vem.', fmtPct(a.sobraFracao)) : '',
        ].filter(Boolean),
      }
    case 'crescimento':
      return {
        titulo: tx('Seu dinheiro trabalhando'),
        texto: [tx('A reserva está completa. O que sobra agora pode crescer.'), seis && seis.sabeGuardado ? tx('Em 6 meses, no seu ritmo, você chega a {0} guardados.', fmtValor(seis.pontos.at(-1)?.dinheiro ?? 0)) : ''].filter(Boolean),
      }
    case 'cruzeiro':
      return { titulo: tx('Tudo em equilíbrio'), texto: [tx('O mês fecha, sem dívida pesando.'), tx('Pequenos passos agora mudam o próximo capítulo.')] }
    case 'alerta':
      return {
        titulo: tx('Hora de ajustar a rota'),
        texto: [
          l.transicao ? tx('Desde {0}, o seu fôlego caiu de {1} para {2}.', nomeMes(l.transicao.em), l.transicao.folegoAntes, l.transicao.folegoDepois)
            : ultimo !== null ? tx('O seu fôlego está em {0} e caindo.', ultimo) : tx('Os gastos estão subindo mais do que a renda.'),
          tx('Ainda dá para virar antes de pesar. Veja o que mudou.'),
        ],
      }
  }
}

const decimal = new Intl.NumberFormat(LOCAL_DAS_DATAS, { maximumFractionDigits: 1 })
/** "1,5 mês", "3 meses" (arredonda para baixo, como a análise). */
const fmtMesesCurto = (n: number) => {
  const x = Math.floor(Math.max(0, n) * 10) / 10
  return x === 1 ? tx('1 mês') : x < 1 ? tx('{0} mês', decimal.format(x)) : tx('{0} meses', decimal.format(x))
}

// ---------- tudo junto ----------

export function jornadaDe(a: Analise): Jornada {
  const l = lerJornada(a)
  const cap = l.capitulo
  const ritmo = ritmoDeAgora(a, l)
  const conquistas = conquistasDe(a, l, cap)
  let proximoMes = cap === 'primeiros-passos' ? null : proximoMesDe(a, ritmo)
  const seis = cap === 'primeiros-passos' ? null : seisMesesDe(a, ritmo, proximoMes)
  // o mês que vem e o 1º mês dos seis dizem o mesmo: a sobra, e quanto dela vai para as dívidas se o ritmo continuar
  if (proximoMes && seis?.pontos[0]) {
    const p = seis.pontos[0]
    const extra = centavos(Math.max(0, proximoMes.sobra - p.sobra))
    proximoMes = { ...proximoMes, extraDividas: extra, ficaComVoce: p.sobra }
  }
  const n = narrativaDe(a, l, cap, conquistas, seis)
  const ultimo = l.curva.filter((p) => p.folego !== null).at(-1)
  return {
    capitulo: infoCapitulo(cap), numero: Math.max(1, l.historia.length), desde: l.desde, transicao: l.transicao, curva: l.curva,
    folego: ultimo?.folego ?? null, historia: l.historia, titulo: n.titulo, narrativa: n.texto, conquistas,
    antesEAgora: antesEAgoraDe(a, l), proximoMes, seisMeses: seis,
    proximo: proximoCapituloDe(a, cap, seis, l), mesesLidos: l.curva.filter((p) => p.folego !== null).length,
  }
}

// ---------- 7. o roteiro: a tela de cada pessoa ----------

/**
 * Os blocos da tela do Consultor e a ordem deles. O capítulo decide o esqueleto (quem está apagando incêndios vê primeiro o
 * que não pode esperar; quem virou o jogo vê primeiro o que fez e para onde vai); o objetivo puxa para cima o que o
 * aproxima dele; e um bloco só entra se os números dele existirem. A pergunta "o mês está todo lançado?" (quando há) vem logo
 * no começo: a leitura do capítulo depende dos meses certos.
 */
const ESQUELETO: Record<IdCapitulo, IdSecao[]> = {
  'primeiros-passos': ['abertura', 'planejamento', 'pergunta', 'agora', 'passo', 'objetivo', 'manchete', 'perfil', 'firmeza', 'faixas'],
  tempestade: ['abertura', 'planejamento', 'pergunta', 'agora', 'passo', 'proximo-mes', 'proximo-capitulo', 'seis-meses', 'conquistas', 'manchete', 'objetivo', 'perfil', 'historia', 'firmeza', 'faixas'],
  virada: ['abertura', 'conquistas', 'pergunta', 'antes-agora', 'proximo-mes', 'seis-meses', 'proximo-capitulo', 'historia', 'planejamento', 'passo', 'agora', 'manchete', 'objetivo', 'perfil', 'firmeza', 'faixas'],
  reconstrucao: ['abertura', 'seis-meses', 'pergunta', 'conquistas', 'proximo-mes', 'planejamento', 'passo', 'agora', 'proximo-capitulo', 'antes-agora', 'historia', 'manchete', 'objetivo', 'perfil', 'firmeza', 'faixas'],
  base: ['abertura', 'proximo-capitulo', 'pergunta', 'seis-meses', 'conquistas', 'proximo-mes', 'agora', 'passo', 'planejamento', 'antes-agora', 'objetivo', 'historia', 'manchete', 'perfil', 'firmeza', 'faixas'],
  crescimento: ['abertura', 'seis-meses', 'pergunta', 'conquistas', 'proximo-mes', 'objetivo', 'agora', 'passo', 'historia', 'planejamento', 'antes-agora', 'manchete', 'perfil', 'proximo-capitulo', 'firmeza', 'faixas'],
  cruzeiro: ['abertura', 'agora', 'pergunta', 'proximo-mes', 'seis-meses', 'proximo-capitulo', 'passo', 'conquistas', 'planejamento', 'manchete', 'objetivo', 'historia', 'perfil', 'antes-agora', 'firmeza', 'faixas'],
  alerta: ['abertura', 'antes-agora', 'pergunta', 'proximo-mes', 'passo', 'agora', 'seis-meses', 'proximo-capitulo', 'planejamento', 'manchete', 'conquistas', 'historia', 'objetivo', 'perfil', 'firmeza', 'faixas'],
}
/** O que cada objetivo puxa para perto do topo (logo depois da abertura). */
const DO_OBJETIVO: Record<Objetivo, IdSecao[]> = {
  dividas: ['seis-meses', 'passo'], 'fechar-mes': ['proximo-mes', 'agora'], guardar: ['seis-meses', 'proximo-capitulo'],
  controle: ['manchete', 'faixas'], tranquilo: ['agora', 'conquistas'], crescer: ['seis-meses', 'proximo-capitulo'],
}

export function roteiroDe(j: Jornada, o: { objetivo: Objetivo | null; temPlanejamento: boolean; temPergunta?: boolean; nivel: 'simples' | 'equilibrado' | 'detalhado' }): IdSecao[] {
  const tem: Partial<Record<IdSecao, boolean>> = {
    conquistas: j.conquistas.length > 0, 'antes-agora': Boolean(j.antesEAgora), 'proximo-mes': Boolean(j.proximoMes),
    'seis-meses': Boolean(j.seisMeses && j.seisMeses.pontos.length), 'proximo-capitulo': Boolean(j.proximo), historia: j.historia.length >= 2 || j.curva.filter((p) => p.folego !== null).length >= 3,
    planejamento: o.temPlanejamento, pergunta: Boolean(o.temPergunta),
  }
  let ordem = ESQUELETO[j.capitulo.id].filter((s) => tem[s] !== false)
  if (o.objetivo) {
    const puxar = DO_OBJETIVO[o.objetivo].filter((s) => ordem.includes(s))
    // o objetivo sobe o bloco, mas nunca acima do que o capítulo pôs logo depois da abertura (o mais urgente dele)
    const fixo = ordem.slice(0, 2)
    const resto = ordem.filter((s) => !fixo.includes(s) && !puxar.includes(s))
    ordem = [...fixo, ...puxar.filter((s) => !fixo.includes(s)), ...resto]
  }
  // no simples, só o que conta a história e o que fazer agora
  if (o.nivel === 'simples') ordem = ordem.filter((s) => s !== 'historia' && s !== 'antes-agora' && s !== 'perfil' && s !== 'firmeza')
  return ordem
}

/**
 * Quantos blocos o Kairo põe na frente, depois da abertura, em cada jeito de ver. O resto do roteiro continua lá, atrás de
 * "Ver mais do Kairo": a tela abre com o que importa para o momento da pessoa, sem um paredão de cartões.
 */
export const NA_FRENTE_DO_CONSULTOR = { simples: 3, equilibrado: 4, detalhado: 6 } as const
/** O que é sobre a pessoa e o jeito do Kairo (perfil, objetivo, jeito de falar): ajuste, nunca na frente. */
const AJUSTES_DO_KAIRO: readonly IdSecao[] = ['perfil', 'objetivo', 'firmeza']

/**
 * Divide o roteiro em o que aparece de cara (`frente`) e o que fica em "Ver mais do Kairo" (`depois`), sem mudar a ordem
 * de nenhum dos dois. Não contam no limite: a abertura, a pergunta do mês (some quando respondida) e o passo quando há algo
 * urgente; esse sobe para logo depois da abertura, porque o que não pode esperar nunca fica escondido.
 */
export function frenteDoRoteiro(ordem: IdSecao[], o: { nivel: 'simples' | 'equilibrado' | 'detalhado'; urgente: boolean }): { frente: IdSecao[]; depois: IdSecao[] } {
  const limite = NA_FRENTE_DO_CONSULTOR[o.nivel]
  let candidatas = ordem.filter((s) => !AJUSTES_DO_KAIRO.includes(s))
  if (o.urgente && candidatas.includes('passo')) {
    const abertura = candidatas[0] === 'abertura' ? ['abertura' as const] : []
    candidatas = [...abertura, 'passo', ...candidatas.filter((s) => s !== 'passo' && s !== 'abertura')]
  }
  const frente: IdSecao[] = []
  let contados = 0
  for (const s of candidatas) {
    const livre = s === 'abertura' || s === 'pergunta' || (s === 'passo' && o.urgente)
    if (livre) frente.push(s)
    else if (contados < limite) { frente.push(s); contados++ }
  }
  return { frente, depois: ordem.filter((s) => !frente.includes(s)) }
}
