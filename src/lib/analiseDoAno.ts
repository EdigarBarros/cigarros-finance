/**
 * A Análise do ano: a retrospectiva que o Kairo monta no fim do ano, com o que mais marcou o dinheiro da pessoa (onde ele
 * foi parar, o mês em que a dívida disparou, a renda extra que começou, o hábito que mais se repetiu…). Puro como o motor:
 * recebe a análise (lib/analise.ts), os lançamentos e as dívidas, e devolve os fatos do ano e o roteiro das cenas que a tela
 * (pages/AnaliseDoAno.tsx) anima.
 *
 * - **Quando abre** (`desbloqueioDoAno`): de 1º de dezembro a 31 de janeiro, para o ano que está acabando, e só para quem
 *   usou o app durante o ano: pelo menos `MESES_MINIMOS` meses com `LANCAMENTOS_POR_MES` lançamentos, um deles de setembro
 *   em diante (não precisa ter todos os meses preenchidos). Nessa janela, a análise do app já lê o ano inteiro (os 12 meses
 *   fechados e o atual).
 * - **O que conta** (`fatosDoAno`): só o que os números sustentam. Cada compra conta uma vez, no dia em que foi feita (no
 *   cartão, com todas as parcelas); a renda e os gastos de cada mês vêm da trajetória, como no Consultor.
 * - **Nenhuma é igual a outra** (`roteiroDoAno`): o que entra no roteiro depende do que mais chama atenção no ano de cada
 *   um; a ordem, a paleta, o jeito de cada cena e as frases saem de uma semente tirada da pessoa e dos números dela, e as
 *   frases mudam a cada vez que ela assiste de novo.
 */
import type { Analise } from './analise'
import { promessasDe, type SituacaoDivida } from './dividas'
import { fmtDataCurta, fmtValor, MESES_NOME, mesEAno, noMeioDaFrase } from './format'
import {
  chaveDaFala, diaDoLanc, ehGasto, ehRenda, ehRendaExtra, escolha, frasesPor, mesesDaRenda, nomeDoDia, sementeDe, valorDaCompra,
  type CaraDaFala,
} from './kairoDiz'
import { emDiasDeRenda, type Firmeza } from './sinais'
import { tx } from './textos'
import type { Lancamento, MovimentoMeta, Pagamento } from './types'

/** Meses usados no ano para a análise abrir. */
export const MESES_MINIMOS = 4
/** Lançamentos num mês para ele contar como usado. */
export const LANCAMENTOS_POR_MES = 3
/** A marca de "já vi a análise deste ano" (em perfil.dispensadas). */
export const marcaDoAno = (ano: number) => `analise-do-ano:${ano}`

const centavos = (n: number) => Math.round(n * 100) / 100
const soma = (xs: number[]) => centavos(xs.reduce((t, x) => t + x, 0))
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** O mês no meio da frase ("em março"). */
const nomeMes = (m: number) => noMeioDaFrase(MESES_NOME[m - 1])
/** Um valor redondo para baixo, para "passou de R$ 1.000". */
const redondo = (n: number) => (n >= 10000 ? Math.floor(n / 1000) * 1000 : n >= 1000 ? Math.floor(n / 500) * 500 : Math.floor(n / 100) * 100)

// ---------- quando abre ----------

export interface Desbloqueio {
  /** O ano que a análise conta. */
  ano: number
  /** Estamos na janela (dezembro do ano ou janeiro do seguinte). */
  aberta: boolean
  /** Meses do ano com uso (pelo menos `LANCAMENTOS_POR_MES` lançamentos). */
  mesesUsados: number
  precisa: number
  /** Usou de setembro em diante. */
  noFim: boolean
  pronto: boolean
  /** Quando abre e até quando fica aberta (AAAA-MM-DD). */
  abre: string
  fecha: string
}

/** O que as telas sabem da análise do ano (o cartão do Consultor e da tela Ano, components/CartaoDoAno.tsx). */
export interface EstadoDaAnaliseDoAno {
  estado: Desbloqueio
  /** A pessoa já assistiu (`marcaDoAno` em perfil.dispensadas). */
  vista: boolean
  /** Mostrar o cartão: pronta, na janela ou a partir de outubro (antes disso, ainda é cedo para falar dela). */
  mostrar: boolean
  abrir: () => void
}

/** O ano da análise: em dezembro e janeiro, o que está acabando (ou acabou); no resto do ano, o atual (ainda fechado). */
export function anoDaAnalise(hojeIso: string): { ano: number; aberta: boolean } {
  const [y, m] = hojeIso.split('-').map(Number)
  if (m === 12) return { ano: y, aberta: true }
  if (m === 1) return { ano: y - 1, aberta: true }
  return { ano: y, aberta: false }
}

export function desbloqueioDoAno(lancs: Lancamento[], hojeIso: string): Desbloqueio {
  const { ano, aberta } = anoDaAnalise(hojeIso)
  const porMes = new Map<number, number>()
  for (const l of lancs) if (l.ano === ano && l.valor > 0) porMes.set(l.mes, (porMes.get(l.mes) ?? 0) + 1)
  const usados = [...porMes].filter(([, n]) => n >= LANCAMENTOS_POR_MES).map(([m]) => m)
  const noFim = usados.some((m) => m >= 9)
  return {
    ano, aberta, mesesUsados: usados.length, precisa: MESES_MINIMOS, noFim,
    pronto: aberta && usados.length >= MESES_MINIMOS && noFim, abre: `${ano}-12-01`, fecha: `${ano + 1}-01-31`,
  }
}

// ---------- os fatos do ano ----------

export interface MesDoAno {
  mes: number
  entradas: number
  saidas: number
  sobra: number
  /** Teve renda ou gasto lançado. */
  lancado: boolean
  /** O mês de hoje, ainda andando (fica fora de melhor, pior e médias). */
  atual: boolean
  divida: number | null
  dividaNova: number
  pagouDivida: number
  guardou: number
  juros: number
  quitou: string[]
  /** Quantos lançamentos. */
  lancamentos: number
}

export interface CategoriaDoAno { nome: string; total: number; vezes: number; fracao: number }
export interface Mudanca { nome: string; antes: number; depois: number }

export interface FatosDoAno {
  ano: number
  meses: MesDoAno[]
  mesesUsados: number
  /** Meses fechados com renda ou gasto (os que entram em melhor, pior e azul). */
  fechados: number
  entrou: number
  saiu: number
  sobrou: number
  lancamentos: number
  /** Dias diferentes com algum lançamento. */
  dias: number
  azul: number
  vermelho: number
  sequenciaAzul: { de: number; ate: number; n: number } | null
  melhor: MesDoAno | null
  pior: MesDoAno | null
  /** Gastos por categoria, do maior ao menor (cada compra uma vez, no dia em que foi feita). */
  categorias: CategoriaDoAno[]
  /** A categoria que mais subiu (média por mês, do 1º para o 2º semestre) e a que mais caiu. */
  cresceu: Mudanca | null
  caiu: Mudanca | null
  /** O gasto que mais se repetiu (mais de uma vez por mês). */
  frequente: { descricao: string; vezes: number; total: number } | null
  maiorCompra: { descricao: string; valor: number; data: string; parcelas: number } | null
  /** Gasto por dia da semana (0 = domingo). */
  porDiaDaSemana: number[]
  diaMaisCaro: { dia: number; fracao: number } | null
  /** Parte dos gastos no sábado e no domingo. */
  fimDeSemana: number
  extra: { total: number; vezes: number; meses: number; primeiroMes: number; comecou: boolean; porMes: number[] } | null
  /** Renda média por mês no 1º e no 2º semestre (null sem 2 meses em cada um). */
  renda: Mudanca | null
  divida: { inicio: number; fim: number; pico: { mes: number; valor: number }; nova: number; pagou: number; disparou: { mes: number; valor: number } | null; quitadas: string[] } | null
  juros: number
  cartao: { total: number; compras: number; parceladas: number; fracao: number; paraOProximo: number } | null
  guardou: { total: number; meses: number; fim: number | null } | null
  metas: { depositos: number; guardou: number; retiradas: number; batidas: string[] } | null
  /** Assinaturas no ano (o que se paga por mês × 12). */
  assinaturas: number
  promessas: { feitas: number; cumpridas: number; quebradas: number; quem: string | null } | null
  /** Renda média por mês (para "isso é X dias do que você ganha"). */
  rendaPorMes: number
}

export interface EntradaDoAno {
  a: Analise
  ano: number
  hojeIso: string
  /** Lançamentos da janela da análise e as compras no cartão de todos os anos (sem repetir). */
  lancs: Lancamento[]
  nomeCategoria?: (l: Lancamento) => string
  devo?: SituacaoDivida[]
  meDevem?: SituacaoDivida[]
  pagamentos?: Pagamento[]
  movimentosMeta?: MovimentoMeta[]
  /** A moeda principal (para somar só o que as metas guardaram nela). */
  moeda?: string
}

/** Categoria que é um balaio ("Outros", "Diversos"): não vira campeã, nem "disparou", nem "domou". */
export const ehCategoriaGenerica = (nome: string) => /^(outros?|outras?|diversos?|geral|gerais|other|others|misc|miscellaneous|otros?|otras?|varios?|sem categoria)$/.test(chaveDaFala(nome))

/** Entrada que não é renda extra, mesmo aparecendo uma vez só: dinheiro devolvido, rendimento, cashback. */
const RE_NAO_EXTRA = /restitui|reembols|devolu|estorn|refund|reintegro|cashback|rendiment|dividend|\bjuros\b|premio de seguro/

export function fatosDoAno(e: EntradaDoAno): FatosDoAno {
  const { a, ano, hojeIso } = e
  const nomeCat = (l: Lancamento) => e.nomeCategoria?.(l) ?? ''
  const doAno = e.lancs.filter((l) => l.ano === ano && l.valor > 0)
  const contagem = new Map<number, number>()
  const diasCom = new Set<string>()
  for (const l of doAno) { contagem.set(l.mes, (contagem.get(l.mes) ?? 0) + 1); diasCom.add(diaDoLanc(l)) }

  const traj = new Map(a.trajetoria.filter((t) => t.ano === ano).map((t) => [t.mes, t]))
  // o primeiro mês da pessoa no app: a dívida que aparece nele já existia (é o ponto de partida, não dívida nova)
  const estreia = a.trajetoria.find((t) => t.lancado)
  const meses: MesDoAno[] = Array.from({ length: 12 }, (_, i) => {
    const t = traj.get(i + 1)
    const ehEstreia = Boolean(t && estreia && t.ano === estreia.ano && t.mes === estreia.mes)
    return {
      mes: i + 1, entradas: t?.entradas ?? 0, saidas: t?.saidas ?? 0, sobra: t?.sobra ?? 0, lancado: Boolean(t?.lancado), atual: Boolean(t?.atual),
      divida: t?.divida ?? null, dividaNova: ehEstreia ? 0 : t?.dividaNova ?? 0, pagouDivida: t?.pagouDivida ?? 0, guardou: t?.guardou ?? 0,
      juros: t?.jurosPagos ?? 0, quitou: t?.quitou ?? [], lancamentos: contagem.get(i + 1) ?? 0,
    }
  })
  const usados = meses.filter((m) => m.lancado)
  const fechados = usados.filter((m) => !m.atual)
  const entrou = soma(usados.map((m) => m.entradas))
  const saiu = soma(usados.map((m) => m.saidas))

  // a maior sequência de meses fechados no azul (um mês sem lançamento quebra a sequência)
  let sequenciaAzul: FatosDoAno['sequenciaAzul'] = null
  let corrida = 0
  for (const m of meses) {
    if (m.lancado && !m.atual && m.sobra > 0) {
      corrida++
      if (!sequenciaAzul || corrida > sequenciaAzul.n) sequenciaAzul = { de: m.mes - corrida + 1, ate: m.mes, n: corrida }
    } else corrida = 0
  }
  const porSobra = [...fechados].sort((x, y) => y.sobra - x.sobra)

  // as compras feitas no ano: cada uma uma vez, no dia da compra, com o valor inteiro
  const compras = e.lancs.filter((l) => ehGasto(l) && diaDoLanc(l).startsWith(`${ano}-`))
  const totalCompras = soma(compras.map(valorDaCompra))
  const porCat = new Map<string, { total: number; vezes: number }>()
  for (const l of compras) {
    const k = nomeCat(l)
    const c = porCat.get(k) ?? { total: 0, vezes: 0 }
    c.total += valorDaCompra(l); c.vezes++
    porCat.set(k, c)
  }
  const categorias = [...porCat].map(([nome, c]) => ({ nome, total: centavos(c.total), vezes: c.vezes, fracao: totalCompras > 0 ? c.total / totalCompras : 0 }))
    .sort((x, y) => y.total - x.total)

  // 1º semestre contra o 2º: média por mês nos meses fechados usados de cada metade
  const metade = (m: number) => (m <= 6 ? 0 : 1)
  const mesesNaMetade = [fechados.filter((m) => m.mes <= 6).length, fechados.filter((m) => m.mes > 6).length]
  const comparaMetades = mesesNaMetade[0] >= 2 && mesesNaMetade[1] >= 2
  const fechadosSet = new Set(fechados.map((m) => m.mes))
  let cresceu: Mudanca | null = null
  let caiu: Mudanca | null = null
  if (comparaMetades) {
    // por categoria: o total de cada metade e em quantos meses ela apareceu (uma compra grande só não é costume)
    const porMetade = new Map<string, { v: [number, number]; meses: [Set<number>, Set<number>] }>()
    for (const l of compras) {
      const m = Number(diaDoLanc(l).slice(5, 7))
      const k = nomeCat(l)
      if (!k || ehCategoriaGenerica(k) || !fechadosSet.has(m)) continue
      const c = porMetade.get(k) ?? { v: [0, 0], meses: [new Set<number>(), new Set<number>()] }
      c.v[metade(m)] += valorDaCompra(l)
      c.meses[metade(m)].add(m)
      porMetade.set(k, c)
    }
    for (const [nome, { v: [h1, h2], meses: [m1, m2] }] of porMetade) {
      const antes = centavos(h1 / mesesNaMetade[0]), depois = centavos(h2 / mesesNaMetade[1])
      if (m2.size >= 3 && depois >= antes * 1.4 && depois - antes >= 80 && (!cresceu || depois - antes > cresceu.depois - cresceu.antes)) cresceu = { nome, antes, depois }
      if (m1.size >= 3 && antes > 0 && depois <= antes * 0.7 && antes - depois >= 80 && (!caiu || antes - depois > caiu.antes - caiu.depois)) caiu = { nome, antes, depois }
    }
  }

  // o hábito: o gasto do dia a dia que mais se repetiu (contas fixas não: o aluguel de todo mês não é hábito)
  const porDesc = new Map<string, { descricao: string; vezes: number; total: number }>()
  for (const l of compras) {
    if (l.conta_fixa_id) continue
    const k = chaveDaFala(l.descricao)
    if (!k) continue
    const c = porDesc.get(k) ?? { descricao: l.descricao.trim(), vezes: 0, total: 0 }
    c.vezes++; c.total = centavos(c.total + valorDaCompra(l)); c.descricao = l.descricao.trim()
    porDesc.set(k, c)
  }
  const frequente = [...porDesc.values()].filter((c) => c.vezes >= 13).sort((x, y) => y.vezes - x.vezes || y.total - x.total)[0] ?? null

  const maior = [...compras].sort((x, y) => valorDaCompra(y) - valorDaCompra(x))[0]
  const maiorCompra = maior ? { descricao: maior.descricao.trim(), valor: valorDaCompra(maior), data: diaDoLanc(maior), parcelas: maior.parcelas ?? 1 } : null

  const porDiaDaSemana = Array(7).fill(0) as number[]
  for (const l of compras) if (!l.conta_fixa_id) porDiaDaSemana[new Date(`${diaDoLanc(l)}T12:00:00Z`).getUTCDay()] += valorDaCompra(l)
  const totalDia = porDiaDaSemana.reduce((t, x) => t + x, 0)
  const diaTop = porDiaDaSemana.indexOf(Math.max(...porDiaDaSemana))
  const diaMaisCaro = totalDia > 0 && porDiaDaSemana[diaTop] / totalDia >= 0.2 ? { dia: diaTop, fracao: porDiaDaSemana[diaTop] / totalDia } : null
  const fimDeSemana = totalDia > 0 ? (porDiaDaSemana[0] + porDiaDaSemana[6]) / totalDia : 0

  // renda extra: o que entrou por fora do salário
  const rendas = e.lancs.filter((l) => ehRenda(l) && l.ano === ano)
  const mesesDeCada = mesesDaRenda(rendas)
  const extras = rendas.filter((l) => !RE_NAO_EXTRA.test(chaveDaFala(`${l.descricao} ${nomeCat(l)}`))
    && ehRendaExtra(l, nomeCat(l), mesesDeCada.get(chaveDaFala(l.descricao)) ?? 0))
  let extra: FatosDoAno['extra'] = null
  if (extras.length) {
    const porMes = Array(12).fill(0) as number[]
    for (const l of extras) porMes[l.mes - 1] += l.valor
    const comExtra = porMes.map((v, i) => (v > 0 ? i + 1 : 0)).filter(Boolean)
    const primeiroMes = comExtra[0]
    // "começou": nada por fora no começo do ano (com o app já em uso) e depois veio mais de um mês com renda extra
    const usadoAntes = usados.some((m) => m.mes < primeiroMes)
    extra = {
      total: soma(extras.map((l) => l.valor)), vezes: extras.length, meses: comExtra.length, primeiroMes,
      comecou: primeiroMes >= 3 && usadoAntes && comExtra.length >= 2, porMes: porMes.map(centavos),
    }
  }

  const mediaDe = (ms: MesDoAno[]) => (ms.length ? centavos(soma(ms.map((m) => m.entradas)) / ms.length) : 0)
  const renda = comparaMetades ? { nome: '', antes: mediaDe(fechados.filter((m) => m.mes <= 6)), depois: mediaDe(fechados.filter((m) => m.mes > 6)) } : null

  // a dívida pelo saldo de cada mês (a trajetória já sabe o que é dívida nova e o que é cadastro de dívida antiga)
  const comDivida = meses.filter((m) => m.divida !== null)
  let divida: FatosDoAno['divida'] = null
  if (comDivida.length) {
    const pico = [...comDivida].sort((x, y) => (y.divida ?? 0) - (x.divida ?? 0))[0]
    const nova = soma(meses.map((m) => m.dividaNova))
    const [top, segundo] = [...meses].sort((x, y) => y.dividaNova - x.dividaNova)
    // "disparou num mês" só quando esse mês fica sozinho lá em cima: dois meses parecidos não são um mês que disparou
    const limite = Math.max(300, (a.renda || 0) * 0.25, (segundo?.dividaNova ?? 0) * 1.5)
    divida = {
      inicio: comDivida[0].divida ?? 0, fim: comDivida[comDivida.length - 1].divida ?? 0, pico: { mes: pico.mes, valor: pico.divida ?? 0 },
      nova, pagou: soma(meses.map((m) => m.pagouDivida)), disparou: top.dividaNova >= limite ? { mes: top.mes, valor: top.dividaNova } : null,
      quitadas: [...new Set(meses.flatMap((m) => m.quitou))],
    }
  }

  // o cartão: compras feitas no ano e quanto delas ainda cai no ano que vem
  const noCartao = compras.filter((l) => l.cartao_id)
  let cartao: FatosDoAno['cartao'] = null
  if (noCartao.length) {
    const ids = new Set(noCartao.map((l) => l.compra_id).filter(Boolean))
    const paraOProximo = soma(e.lancs.filter((l) => l.compra_id && ids.has(l.compra_id) && l.ano > ano).map((l) => l.valor))
    const total = soma(noCartao.map(valorDaCompra))
    cartao = { total, compras: noCartao.length, parceladas: noCartao.filter((l) => (l.parcelas ?? 1) > 1).length, fracao: totalCompras > 0 ? total / totalCompras : 0, paraOProximo }
  }

  const guardouTotal = soma(meses.map((m) => m.guardou))
  const guardadoFim = [...a.trajetoria].reverse().find((t) => t.ano === ano && t.guardado !== null)?.guardado ?? null
  const guardou = guardouTotal > 0 ? { total: guardouTotal, meses: meses.filter((m) => m.guardou > 0).length, fim: guardadoFim } : null

  // metas: os movimentos do ano (o valor só das metas na moeda principal) e as batidas
  const metasNoPlano = a.metas?.metas ?? []
  const moedaDe = new Map(metasNoPlano.map((m) => [m.id, m.moeda]))
  const movs = (e.movimentosMeta ?? []).filter((m) => m.data.startsWith(`${ano}-`))
  const batidas = metasNoPlano.filter((m) => m.alvo > 0 && m.guardado >= m.alvo).map((m) => m.nome)
  const metas = movs.length || batidas.length ? {
    depositos: movs.filter((m) => m.valor > 0).length,
    guardou: soma(movs.filter((m) => m.valor > 0 && (!e.moeda || moedaDe.get(m.meta_id) === e.moeda)).map((m) => m.valor)),
    retiradas: movs.filter((m) => m.valor < 0).length, batidas,
  } : null

  // promessas de pagamento com data no ano (suas e de quem te deve)
  let promessas: FatosDoAno['promessas'] = null
  const todas = [...(e.devo ?? []), ...(e.meDevem ?? [])]
  if (todas.length && e.pagamentos) {
    let feitas = 0, cumpridas = 0, quebradas = 0, maisQuem: { nome: string; n: number } | null = null
    for (const s of todas) {
      const doAnoP = promessasDe(s, e.pagamentos, hojeIso).lista.filter((p) => p.promessa.data.startsWith(`${ano}-`))
      if (!doAnoP.length) continue
      feitas += doAnoP.length
      cumpridas += doAnoP.filter((p) => p.estado === 'cumprida' || p.estado === 'pagou_depois').length
      quebradas += doAnoP.filter((p) => p.estado === 'nao_cumprida' || p.estado === 'trocada').length
      const nome = (s.divida.pessoa || s.divida.descricao || '').trim()
      if (nome && (!maisQuem || doAnoP.length > maisQuem.n)) maisQuem = { nome, n: doAnoP.length }
    }
    if (feitas) promessas = { feitas, cumpridas, quebradas, quem: maisQuem && maisQuem.n >= 2 ? maisQuem.nome : null }
  }

  return {
    ano, meses, mesesUsados: usados.length, fechados: fechados.length, entrou, saiu, sobrou: centavos(entrou - saiu),
    lancamentos: doAno.length, dias: diasCom.size,
    azul: fechados.filter((m) => m.sobra > 0).length, vermelho: fechados.filter((m) => m.sobra < 0).length, sequenciaAzul,
    melhor: porSobra[0] ?? null, pior: porSobra[porSobra.length - 1] ?? null,
    categorias, cresceu, caiu, frequente, maiorCompra, porDiaDaSemana: porDiaDaSemana.map(centavos), diaMaisCaro, fimDeSemana,
    extra, renda, divida, juros: soma(meses.map((m) => m.juros)), cartao, guardou, metas,
    assinaturas: centavos((a.assinaturasPorMes || 0) * 12), promessas, rendaPorMes: a.renda || (fechados.length ? entrou / Math.max(1, usados.length) : 0),
  }
}

// ---------- o roteiro ----------

/** O desenho em 3D de cada cena (pages/AnaliseDoAno.tsx). */
export type VisualDaCena =
  | 'portal' | 'moedas' | 'colunas' | 'orbita' | 'foguete' | 'queda' | 'pico' | 'pilha' | 'presente' | 'semana' | 'montanha' | 'trofeu'
  | 'cartao' | 'cofre' | 'alvo' | 'balao' | 'calendario' | 'carta' | 'estrada' | 'constelacao'

export type TomDaCena = 'bom' | 'medio' | 'ruim' | 'info'

export interface Cena {
  id: string
  visual: VisualDaCena
  tom: TomDaCena
  cara: CaraDaFala
  /** O assunto, pequeno, no alto. */
  rotulo: string
  /** A frase grande. */
  titulo: string
  /** O número que conta de zero até ele (null sem número). */
  numero: { valor: number; tipo: 'moeda' | 'vezes' | 'pct' } | null
  /** O que o Kairo diz. */
  fala: string
  /** Uma linha pequena com um detalhe. */
  detalhe: string | null
  /** O que o desenho mostra: barras, planetas, dias (o destaque brilha). */
  dados: { rotulo: string; valor: number; destaque?: boolean }[]
  /** O jeito do desenho (0 a 2): a mesma cena muda de câmera, de forma e de movimento. */
  variante: number
  /** Quanto esse fato interessa (para escolher e ordenar). */
  interesse: number
}

export interface Arquetipo { id: string; nome: string; descricao: string; icone: string }
export interface Paleta { a: string; b: string; c: string; fundo: string }

export interface RoteiroDoAno {
  ano: number
  cenas: Cena[]
  arquetipo: Arquetipo
  paleta: Paleta
  /** O número desta edição (só desta pessoa, deste ano). */
  codigo: string
  semente: number
  /** Inclinação da câmera e giro de cor desta edição. */
  angulo: number
  giro: number
}

export interface OpcoesDoRoteiro {
  firmeza: Firmeza
  /** A semente desta pessoa neste ano (`sementeDoAno`). */
  semente: number
  /** Quantas vezes ela já assistiu: as frases mudam a cada vez. */
  vez?: number
  nome?: string
}

const PALETAS: Paleta[] = [
  { a: '#7c5cff', b: '#00d4aa', c: '#ffcf5c', fundo: '#120b2e' },
  { a: '#ff6b4a', b: '#ffb347', c: '#8f7bff', fundo: '#2a0f12' },
  { a: '#1fa2ff', b: '#12d8fa', c: '#a6ffcb', fundo: '#061a2e' },
  { a: '#f72585', b: '#4cc9f0', c: '#b5179e', fundo: '#1a0526' },
  { a: '#2ecc71', b: '#1abc9c', c: '#f1c40f', fundo: '#06200f' },
  { a: '#ff7e5f', b: '#feb47b', c: '#6a3093', fundo: '#24101c' },
  { a: '#8e2de2', b: '#00c6ff', c: '#ff5edf', fundo: '#0d0630' },
  { a: '#f7971e', b: '#ffd200', c: '#21d4fd', fundo: '#221405' },
]

/** A semente da edição: a pessoa, o ano e os números dela (duas pessoas nunca têm a mesma). */
export const sementeDoAno = (idUsuario: string, f: FatosDoAno) => sementeDe(`${idUsuario}|${f.ano}|${Math.round(f.entrou)}|${Math.round(f.saiu)}|${f.lancamentos}|${f.dias}`)

/** Cenas que podem entrar (fora a abertura, os números, o arquétipo, o conselho e o fim). */
function cenasPossiveis(f: FatosDoAno, o: OpcoesDoRoteiro, s: number): Cena[] {
  const { firmeza } = o
  const $ = fmtValor
  const pick = (id: string, xs: string[]) => escolha(xs, (sementeDe(id) ^ s) >>> 0)
  const variante = (id: string) => ((sementeDe(`${id}:v`) ^ o.semente) >>> 0) % 3
  const out: Cena[] = []
  const cena = (c: Omit<Cena, 'variante' | 'detalhe' | 'dados' | 'numero'> & Partial<Pick<Cena, 'detalhe' | 'dados' | 'numero'>>) =>
    out.push({ detalhe: null, dados: [], numero: null, variante: variante(c.id), ...c })
  const proximo = f.ano + 1

  // mês a mês
  if (f.fechados >= 3) {
    const falas: string[] = []
    const seq = f.sequenciaAzul
    if (seq && seq.n >= 3 && f.azul < f.fechados) falas.push(tx('A melhor fase foi de {0} a {1}: {2} meses seguidos no azul.', nomeMes(seq.de), nomeMes(seq.ate), seq.n))
    if (f.melhor && f.melhor.sobra > 0) falas.push(tx('{0} foi o seu melhor mês: sobraram {1}.', MESES_NOME[f.melhor.mes - 1], $(f.melhor.sobra)))
    if (f.pior && f.pior.sobra < 0) falas.push(firmeza === 'sem-filtro'
      ? tx('{0} foi o mês do aperto: faltaram {1}.', MESES_NOME[f.pior.mes - 1], $(-f.pior.sobra))
      : tx('{0} foi o mais apertado: faltaram {1}.', MESES_NOME[f.pior.mes - 1], $(-f.pior.sobra)))
    if (!falas.length) falas.push(tx('Cada barra é um mês. Para cima, sobrou; para baixo, faltou.'))
    const bom = f.azul * 2 >= f.fechados
    cena({
      id: 'meses', visual: 'colunas', tom: bom ? 'bom' : 'medio', cara: bom ? 'feliz' : 'pensando', interesse: 70,
      rotulo: tx('Mês a mês'),
      titulo: f.azul === f.fechados ? tx('Todos os {0} meses no azul.', f.fechados) : f.azul === 0 ? tx('Nenhum mês fechou no azul.') : tx('{0} de {1} meses no azul.', f.azul, f.fechados),
      fala: pick('meses', falas),
      dados: f.meses.map((m) => ({ rotulo: MESES_NOME[m.mes - 1].slice(0, 3), valor: m.lancado && !m.atual ? m.sobra : 0, destaque: m.mes === f.melhor?.mes })),
    })
  }

  // onde o dinheiro foi parar
  const nomeadas = f.categorias.filter((c) => c.nome && !ehCategoriaGenerica(c.nome))
  const campea = nomeadas[0]
  if (campea && campea.fracao >= 0.1) {
    const pct = Math.round(campea.fracao * 100)
    const conv = emDiasDeRenda(campea.total, f.rendaPorMes)
    const [c2, c3] = nomeadas.slice(1, 3)
    cena({
      id: 'categoria', visual: 'orbita', tom: 'info', cara: 'curioso', interesse: 85,
      rotulo: tx('Onde o dinheiro foi parar'),
      titulo: pick('categoria:t', [tx('Foi o que {0} levou.', campea.nome), tx('O campeão de gastos: {0}.', campea.nome), tx('O seu dinheiro tem endereço favorito: {0}.', campea.nome)]),
      numero: { valor: campea.total, tipo: 'moeda' },
      fala: pick('categoria:f', frasesPor(firmeza,
        [tx('Foram {0} vezes, {1}% de tudo o que você gastou.', campea.vezes, pct), ...(conv ? [tx('Isso equivale a {0}.', conv)] : [])],
        [tx('{0}% dos seus gastos. É bom saber para onde o dinheiro vai.', pct)],
        [tx('{0}% do ano foi para {1}. Não é pouca coisa.', pct, campea.nome)])),
      detalhe: c2 && c3 ? tx('Depois vêm {0} e {1}.', c2.nome, c3.nome) : c2 ? tx('Depois vem {0}.', c2.nome) : null,
      dados: nomeadas.slice(0, 6).map((c, i) => ({ rotulo: c.nome, valor: c.total, destaque: i === 0 })),
    })
  }

  // o que disparou e o que foi domado
  if (f.cresceu) {
    const c = f.cresceu
    cena({
      id: 'cresceu', visual: 'foguete', tom: 'ruim', cara: 'surpreso', interesse: 78,
      rotulo: tx('O que disparou'),
      titulo: pick('cresceu:t', [tx('{0} disparou no segundo semestre.', c.nome), tx('{0} cresceu muito no fim do ano.', c.nome)]),
      numero: c.antes > 0 ? { valor: c.depois / c.antes - 1, tipo: 'pct' } : null,
      fala: pick('cresceu:f', frasesPor(firmeza,
        [tx('Era {0} por mês no começo do ano. Virou {1}.', $(c.antes), $(c.depois))],
        [tx('Subiu de {0} para {1} por mês. Vale ficar de olho.', $(c.antes), $(c.depois))],
        [tx('De {0} para {1} por mês. Alguém se empolgou.', $(c.antes), $(c.depois))])),
      dados: [{ rotulo: tx('1º semestre'), valor: c.antes }, { rotulo: tx('2º semestre'), valor: c.depois, destaque: true }],
    })
  }
  if (f.caiu) {
    const c = f.caiu
    cena({
      id: 'caiu', visual: 'queda', tom: 'bom', cara: 'feliz', interesse: 66,
      rotulo: tx('O que você domou'),
      titulo: tx('Você domou {0}.', c.nome),
      numero: { valor: 1 - c.depois / c.antes, tipo: 'pct' },
      fala: pick('caiu:f', [tx('Caiu de {0} para {1} por mês. Isso é disciplina.', $(c.antes), $(c.depois)), tx('No segundo semestre, {0} custou {1} a menos por mês.', c.nome, $(c.antes - c.depois))]),
      dados: [{ rotulo: tx('1º semestre'), valor: c.antes }, { rotulo: tx('2º semestre'), valor: c.depois, destaque: true }],
    })
  }

  // o hábito
  if (f.frequente) {
    const h = f.frequente
    const porSemana = Math.round(h.vezes / 52)
    cena({
      id: 'frequente', visual: 'pilha', tom: 'info', cara: 'piscadela', interesse: 62 + Math.min(14, Math.floor(h.vezes / 20)),
      rotulo: tx('O seu hábito do ano'),
      titulo: tx('Vezes em que {0} apareceu nos seus gastos.', h.descricao),
      numero: { valor: h.vezes, tipo: 'vezes' },
      fala: pick('frequente:f', frasesPor(firmeza,
        [porSemana >= 2 ? tx('Umas {0} vezes por semana. Somando tudo: {1}.', porSemana, $(h.total)) : tx('Uma vez a cada {0} dias, em média. No total, {1}.', Math.max(1, Math.round(365 / h.vezes)), $(h.total))],
        [tx('Somando tudo, {0}. Gasto pequeno também faz volume.', $(h.total))],
        [tx('{0} vezes. Vocês já são praticamente sócios.', h.vezes)])),
      detalhe: tx('Total no ano: {0}', $(h.total)),
    })
  }

  // a maior compra
  if (f.maiorCompra && f.maiorCompra.valor >= 100) {
    const m = f.maiorCompra
    const conv = emDiasDeRenda(m.valor, f.rendaPorMes)
    cena({
      id: 'maior', visual: 'presente', tom: 'info', cara: 'surpreso', interesse: 58,
      rotulo: tx('A maior compra do ano'),
      titulo: m.descricao,
      numero: { valor: m.valor, tipo: 'moeda' },
      fala: pick('maior:f', frasesPor(firmeza,
        [...(conv ? [tx('Custou {0}.', conv)] : []), tx('A compra mais pesada do ano. Valeu a pena?')],
        [tx('Toda grande compra tem uma história. Espero que esta tenha sido boa.')],
        [tx('Espero que tenha valido cada centavo.')])),
      detalhe: m.parcelas > 1 ? tx('Em {0}, dividida em {1}x.', fmtDataCurta(m.data), m.parcelas) : tx('Em {0}.', fmtDataCurta(m.data)),
    })
  }

  // o dia mais caro
  if (f.diaMaisCaro) {
    const d = f.diaMaisCaro
    const pct = Math.round(d.fracao * 100)
    const dia = maiuscula(nomeDoDia(d.dia))
    const fds = Math.round(f.fimDeSemana * 100)
    cena({
      id: 'semana', visual: 'semana', tom: 'info', cara: 'piscadela', interesse: 48 + (d.fracao >= 0.28 ? 10 : 0),
      rotulo: tx('O dia mais caro'),
      titulo: tx('{0} é o seu dia de gastar.', dia),
      numero: { valor: d.fracao, tipo: 'pct' },
      fala: pick('semana:f', frasesPor(firmeza,
        [fds >= 40 ? tx('Sábado e domingo levaram {0}% de tudo o que você gastou.', fds) : tx('{0}% dos seus gastos caem nesse dia.', pct)],
        [],
        [tx('Chega {0} e a carteira já sabe.', nomeDoDia(d.dia))])),
      dados: f.porDiaDaSemana.map((v, i) => ({ rotulo: maiuscula(nomeDoDia(i)).slice(0, 3), valor: v, destaque: i === d.dia })),
    })
  }

  // renda extra
  if (f.extra && f.extra.total >= 200) {
    const x = f.extra
    const titulos = [
      ...(x.comecou ? [tx('Em {0}, você começou a fazer renda extra.', nomeMes(x.primeiroMes))] : []),
      ...(x.total >= 1000 ? [tx('A sua renda extra passou de {0}.', $(redondo(x.total)))] : [tx('{0} por fora do salário.', $(x.total))]),
    ]
    cena({
      id: 'extra', visual: 'foguete', tom: 'bom', cara: 'comemorando', interesse: 74 + (x.comecou ? 10 : 0) + (x.total >= 1000 ? 4 : 0),
      rotulo: tx('O seu corre'),
      titulo: x.comecou ? titulos[0] : pick('extra:t', titulos),
      numero: { valor: x.total, tipo: 'moeda' },
      fala: pick('extra:f', frasesPor(firmeza,
        [x.vezes === 1 ? tx('Uma entrada por fora, de {0}.', $(x.total)) : tx('Foram {0} entradas por fora, somando {1}.', x.vezes, $(x.total))],
        [tx('{0} a mais que vieram do seu esforço.', $(x.total))],
        [tx('{0} que não vieram do salário. Isso é corre.', $(x.total))])),
      dados: x.porMes.map((v, i) => ({ rotulo: MESES_NOME[i].slice(0, 3), valor: v, destaque: i + 1 === x.primeiroMes && x.comecou })),
    })
  }

  // a renda
  if (f.renda && f.renda.antes > 0) {
    const r = f.renda
    const var_ = r.depois / r.antes - 1
    if (var_ >= 0.12) cena({
      id: 'renda', visual: 'foguete', tom: 'bom', cara: 'feliz', interesse: 64,
      rotulo: tx('A sua renda'),
      titulo: tx('A sua renda cresceu no segundo semestre.'),
      numero: { valor: var_, tipo: 'pct' },
      fala: tx('De {0} para {1} por mês, em média.', $(r.antes), $(r.depois)),
      dados: [{ rotulo: tx('1º semestre'), valor: r.antes }, { rotulo: tx('2º semestre'), valor: r.depois, destaque: true }],
    })
    else if (var_ <= -0.15) cena({
      id: 'renda', visual: 'queda', tom: 'ruim', cara: 'preocupado', interesse: 60,
      rotulo: tx('A sua renda'),
      titulo: tx('A sua renda caiu no segundo semestre.'),
      numero: { valor: -var_, tipo: 'pct' },
      fala: tx('Era {0} por mês e ficou {1}. Os gastos acompanharam?', $(r.antes), $(r.depois)),
      dados: [{ rotulo: tx('1º semestre'), valor: r.antes }, { rotulo: tx('2º semestre'), valor: r.depois, destaque: true }],
    })
  }

  // a dívida
  const d = f.divida
  if (d) {
    const linha = (() => {
      let ultimo = d.inicio
      return f.meses.map((m) => { if (m.divida !== null) ultimo = m.divida; return { rotulo: MESES_NOME[m.mes - 1].slice(0, 3), valor: ultimo } })
    })()
    if (d.disparou) cena({
      id: 'divida-disparou', visual: 'pico', tom: 'ruim', cara: 'preocupado', interesse: 88,
      rotulo: tx('O mês da dívida'),
      titulo: pick('disparou:t', [tx('Em {0}, a dívida disparou.', nomeMes(d.disparou.mes)), tx('{0} foi o mês em que a dívida subiu.', MESES_NOME[d.disparou.mes - 1])]),
      numero: { valor: d.disparou.valor, tipo: 'moeda' },
      fala: pick('disparou:f', frasesPor(firmeza,
        [tx('Entraram {0} de dívida nova só nesse mês.', $(d.disparou.valor))],
        [tx('Foram {0} de dívida nova. Acontece; o importante é o plano para sair.', $(d.disparou.valor))],
        [tx('{0} de dívida nova num mês só. Esse mês foi pesado.', $(d.disparou.valor))])),
      // só a dívida nova de cada mês: o mês que disparou fica sozinho lá em cima (a montanha do saldo é a cena do ano)
      dados: f.meses.map((m) => ({ rotulo: MESES_NOME[m.mes - 1].slice(0, 3), valor: m.dividaNova, destaque: m.mes === d.disparou!.mes })),
    })
    if (d.fim < d.inicio - 1 && d.fim > 0) cena({
      id: 'divida', visual: 'montanha', tom: 'bom', cara: 'feliz', interesse: 76,
      rotulo: tx('A dívida no ano'),
      titulo: tx('Foi o quanto a sua dívida caiu em {0}.', f.ano),
      numero: { valor: d.inicio - d.fim, tipo: 'moeda' },
      fala: pick('divida:f', [tx('Você pagou {0} de dívida em {1}.', $(d.pagou), f.ano), tx('De {0} para {1}. A montanha diminuiu.', $(d.inicio), $(d.fim))]),
      detalhe: tx('Começou devendo {0}; agora deve {1}.', $(d.inicio), $(d.fim)),
      dados: linha.map((x, i) => ({ ...x, destaque: i + 1 === d.pico.mes })),
    })
    else if (d.fim > d.inicio + 1 && !d.disparou) {
      const muita = d.nova >= Math.max(1000, f.entrou * 0.2)
      cena({
        id: 'divida', visual: 'montanha', tom: 'ruim', cara: 'preocupado', interesse: 82,
        rotulo: tx('A dívida no ano'),
        titulo: muita && firmeza !== 'gentil' ? tx('Você fez muita dívida em {0}.', f.ano) : tx('Foi o quanto a sua dívida cresceu em {0}.', f.ano),
        numero: { valor: d.fim - d.inicio, tipo: 'moeda' },
        fala: d.nova > d.pagou ? tx('Entrou mais dívida ({0}) do que você pagou ({1}).', $(d.nova), $(d.pagou)) : tx('Você pagou {0}, mas os juros pesaram mais.', $(d.pagou)),
        detalhe: tx('O pico foi em {0}: {1}.', nomeMes(d.pico.mes), $(d.pico.valor)),
        dados: linha.map((x, i) => ({ ...x, destaque: i + 1 === d.pico.mes })),
      })
    }
    if (d.quitadas.length) cena({
      id: 'quitou', visual: 'trofeu', tom: 'bom', cara: 'comemorando', interesse: 92,
      rotulo: tx('Quitado'),
      titulo: d.quitadas.length === 1 ? tx('Você quitou {0}.', d.quitadas[0]) : tx('Você quitou {0} dívidas.', d.quitadas.length),
      fala: pick('quitou:f', frasesPor(firmeza,
        [d.quitadas.length === 1 ? tx('Uma dívida a menos para carregar em {0}.', proximo) : tx('São {0} dívidas a menos em {1}.', d.quitadas.length, proximo)],
        [tx('Você merece comemorar isso.')],
        [tx('Riscada da lista. Que sensação boa, hein?')])),
      dados: d.quitadas.slice(0, 5).map((n) => ({ rotulo: n, valor: 1, destaque: true })),
    })
  }

  // os juros
  if (f.juros >= 50) {
    const conv = emDiasDeRenda(f.juros, f.rendaPorMes)
    cena({
      id: 'juros', visual: 'pilha', tom: 'ruim', cara: 'desconfiado', interesse: 56 + (f.juros >= 500 ? 12 : 0),
      rotulo: tx('O preço dos juros'),
      titulo: tx('Foi o que os juros levaram.'),
      numero: { valor: f.juros, tipo: 'moeda' },
      fala: pick('juros:f', frasesPor(firmeza,
        [tx('Juros, multas e tarifas: dinheiro que não comprou nada.'), ...(conv ? [tx('Isso é {0}, só de juros e tarifas.', conv)] : [])],
        [tx('Em {0}, dá para trazer isso para perto de zero.', proximo)],
        [tx('{0} dados de presente para o banco.', $(f.juros))])),
    })
  }

  // o cartão
  if (f.cartao && f.cartao.compras >= 5) {
    const c = f.cartao
    cena({
      id: 'cartao', visual: 'cartao', tom: c.paraOProximo > f.rendaPorMes ? 'medio' : 'info', cara: 'pensando', interesse: 50 + (c.paraOProximo > 0 ? 10 : 0),
      rotulo: tx('O cartão'),
      titulo: tx('{0} compras no cartão.', c.compras),
      numero: { valor: c.total, tipo: 'moeda' },
      fala: c.paraOProximo > 0 ? tx('{0} delas ainda têm parcelas em {1}: {2}.', c.parceladas, proximo, $(c.paraOProximo)) : tx('O cartão levou {0}% dos seus gastos.', Math.round(c.fracao * 100)),
      detalhe: c.parceladas > 0 ? (c.parceladas === 1 ? tx('1 compra parcelada') : tx('{0} compras parceladas', c.parceladas)) : null,
    })
  }

  // o que foi guardado
  if (f.guardou) {
    const g = f.guardou
    cena({
      id: 'guardou', visual: 'cofre', tom: 'bom', cara: 'feliz', interesse: 72,
      rotulo: tx('O que você guardou'),
      titulo: tx('Foi o que você guardou em {0}.', f.ano),
      numero: { valor: g.total, tipo: 'moeda' },
      fala: pick('guardou:f', frasesPor(firmeza,
        [tx('Guardou em {0} dos {1} meses.', g.meses, f.mesesUsados), ...(g.fim && g.fim > 0 ? [tx('Hoje são {0} guardados.', $(g.fim))] : [])],
        [tx('Cada real guardado é tranquilidade para depois.')],
        [tx('Dinheiro guardado não volta para o shopping. Ótimo.')])),
    })
  }

  // as metas
  const mt = f.metas
  if (mt && (mt.batidas.length || mt.depositos >= 3)) cena({
    id: 'metas', visual: 'alvo', tom: 'bom', cara: mt.batidas.length ? 'comemorando' : 'feliz', interesse: mt.batidas.length ? 80 : 54,
    rotulo: tx('As suas metas'),
    titulo: mt.batidas.length === 1 ? tx('Você bateu a meta {0}.', mt.batidas[0]) : mt.batidas.length > 1 ? tx('Você bateu {0} metas.', mt.batidas.length) : tx('{0} depósitos nas suas metas.', mt.depositos),
    fala: mt.retiradas >= 3 && firmeza === 'sem-filtro' ? tx('E {0} retiradas. A meta sentiu.', mt.retiradas)
      : mt.guardou > 0 ? tx('Foram {0} guardados nas metas no ano.', $(mt.guardou)) : tx('Meta com depósito é meta andando.'),
  })

  // as assinaturas
  if (f.assinaturas >= 300) cena({
    id: 'assinaturas', visual: 'pilha', tom: 'medio', cara: 'pensando', interesse: 44,
    rotulo: tx('As assinaturas'),
    titulo: tx('Foi o custo das assinaturas no ano.'),
    numero: { valor: f.assinaturas, tipo: 'moeda' },
    fala: pick('assin:f', frasesPor(firmeza,
      [tx('São {0} por mês, quase sem você perceber.', $(f.assinaturas / 12))],
      [tx('Vale revisar se todas ainda fazem sentido.')],
      [tx('Você usa todas? Pergunta sincera.')])),
  })

  // as promessas
  const p = f.promessas
  if (p && p.feitas >= 2) {
    const ruim = p.quebradas > p.cumpridas
    cena({
      id: 'promessas', visual: 'balao', tom: ruim ? 'medio' : 'bom', cara: ruim ? 'desconfiado' : 'feliz', interesse: 60 + Math.min(20, p.feitas * 3),
      rotulo: tx('As promessas'),
      titulo: tx('Promessas de pagamento no ano.'),
      numero: { valor: p.feitas, tipo: 'vezes' },
      fala: ruim && firmeza === 'sem-filtro' ? tx('{0} não foram cumpridas. Eu só acredito quando cai.', p.quebradas)
        : p.quem ? tx('Quem mais prometeu: {0}. Cumpridas: {1} de {2}.', p.quem, p.cumpridas, p.feitas) : tx('Cumpridas: {0} de {1}.', p.cumpridas, p.feitas),
      dados: [{ rotulo: tx('Cumpridas'), valor: p.cumpridas }, { rotulo: tx('Não cumpridas'), valor: p.quebradas, destaque: true }, { rotulo: tx('Esperando'), valor: Math.max(0, p.feitas - p.cumpridas - p.quebradas) }],
    })
  }

  // a constância
  const maisAnotado = [...f.meses].sort((x, y) => y.lancamentos - x.lancamentos)[0]
  cena({
    id: 'constancia', visual: 'calendario', tom: 'bom', cara: 'piscadela', interesse: 34,
    rotulo: tx('A sua constância'),
    titulo: tx('Lançamentos em {0} dias diferentes.', f.dias),
    numero: { valor: f.lancamentos, tipo: 'vezes' },
    fala: pick('constancia:f', [tx('Quem anota, enxerga. Você enxergou o seu ano.'), tx('O mês mais anotado foi {0}, com {1} lançamentos.', nomeMes(maisAnotado.mes), maisAnotado.lancamentos)]),
    dados: f.meses.map((m) => ({ rotulo: MESES_NOME[m.mes - 1].slice(0, 3), valor: m.lancamentos, destaque: m.mes === maisAnotado.mes })),
  })

  return out
}

/** O ano como um filme: o título que mais combina com os números (empate, a semente decide). */
export function arquetipoDoAno(f: FatosDoAno, semente: number): Arquetipo {
  const h1 = f.meses.filter((m) => m.lancado && !m.atual && m.mes <= 6)
  const h2 = f.meses.filter((m) => m.lancado && !m.atual && m.mes > 6)
  const azul = (ms: MesDoAno[]) => ms.filter((m) => m.sobra > 0).length
  let trocas = 0
  const fech = f.meses.filter((m) => m.lancado && !m.atual)
  for (let i = 1; i < fech.length; i++) if ((fech[i].sobra > 0) !== (fech[i - 1].sobra > 0)) trocas++
  const d = f.divida
  const pontos: [string, number][] = [
    ['quitacao', (d?.quitadas.length ?? 0) * 40 + (d && d.pagou > d.nova * 1.5 && d.pagou >= 1000 ? 45 : 0)],
    ['cofre', f.guardou && f.fechados && f.azul / f.fechados >= 0.7 ? 60 + Math.min(20, f.guardou.meses * 2) : 0],
    ['virada', h1.length >= 2 && h2.length >= 2 && azul(h1) * 2 < h1.length && azul(h2) * 2 > h2.length ? 75 : 0],
    ['corre', f.extra && f.extra.total >= Math.max(1000, f.entrou * 0.08) ? 62 + (f.extra.comecou ? 10 : 0) : 0],
    ['montanha', trocas >= 4 ? 50 + trocas * 3 : 0],
    ['corda', f.entrou > 0 && Math.abs(f.sobrou) < f.entrou * 0.04 && f.fechados >= 4 ? 55 : 0],
    ['fds', f.fimDeSemana >= 0.45 ? 52 : 0],
    ['parcelas', f.cartao && f.cartao.parceladas >= 8 ? 50 + Math.min(15, f.cartao.parceladas) : 0],
    ['alerta', d && d.fim > d.inicio * 1.3 && d.fim - d.inicio >= 1000 && d.nova > d.pagou ? 68 : 0],
    ['constancia', 30],
  ]
  const ganhador = pontos.map(([id, p], i) => ({ id, p: p > 0 ? p + ((semente >>> i) % 7) : 0 })).sort((x, y) => y.p - x.p)[0].id
  const opcoes: Record<string, () => Omit<Arquetipo, 'id'>[]> = {
    quitacao: () => [
      { nome: tx('O ano da quitação'), descricao: tx('Você passou o ano derrubando dívida. Cada parcela paga foi um degrau.'), icone: 'escudo' },
      { nome: tx('Missão: zerar'), descricao: tx('Dívida não teve sossego com você este ano.'), icone: 'escudo' },
    ],
    cofre: () => [
      { nome: tx('O ano do cofre'), descricao: tx('Sobrou, você guardou. Dinheiro parado na conta não era com você.'), icone: 'cofre' },
      { nome: tx('Cofre cheio'), descricao: tx('Mês após mês, um pouco de lado. É assim que se constrói tranquilidade.'), icone: 'cofre' },
    ],
    virada: () => [
      { nome: tx('A grande virada'), descricao: tx('Começou no aperto e terminou no azul. Poucos conseguem virar o jogo no meio do ano.'), icone: 'sobe' },
      { nome: tx('Do vermelho ao azul'), descricao: tx('O primeiro semestre foi duro. O segundo foi seu.'), icone: 'sobe' },
    ],
    corre: () => [
      { nome: tx('O ano do corre'), descricao: tx('Quando o salário não bastou, você foi atrás de mais.'), icone: 'estrela' },
      { nome: tx('Renda extra: o filme'), descricao: tx('Bico, venda, freela: você fez o dinheiro aparecer.'), icone: 'estrela' },
    ],
    montanha: () => [
      { nome: tx('Montanha-russa'), descricao: tx('Um mês no azul, outro no vermelho. O ano teve emoção.'), icone: 'barras' },
      { nome: tx('Altos e baixos'), descricao: tx('Seu dinheiro subiu e desceu o ano inteiro. Em {0}, a meta é uma linha mais reta.', f.ano + 1), icone: 'barras' },
    ],
    corda: () => [
      { nome: tx('Na corda bamba'), descricao: tx('Entrou, saiu, quase empatou. Você se equilibrou o ano todo.'), icone: 'balanca' },
      { nome: tx('Empate técnico'), descricao: tx('O que entrou e o que saiu ficaram lado a lado. Uma folga muda tudo.'), icone: 'balanca' },
    ],
    fds: () => [
      { nome: tx('Sextou o ano inteiro'), descricao: tx('Sábado e domingo levaram {0}% do que você gastou.', Math.round(f.fimDeSemana * 100)), icone: 'sol' },
      { nome: tx('Modo fim de semana'), descricao: tx('Os seus gastos têm agenda: chegam com o fim de semana.'), icone: 'sol' },
    ],
    parcelas: () => [
      { nome: tx('O ano das parcelas'), descricao: tx('Parcelar virou hábito: {0} compras divididas no ano.', f.cartao?.parceladas ?? 0), icone: 'cartao' },
      { nome: tx('Em suaves prestações'), descricao: tx('Muita coisa dividida em parcelas. Parte delas ainda vem por aí.'), icone: 'cartao' },
    ],
    alerta: () => [
      { nome: tx('Sinal amarelo'), descricao: tx('A dívida cresceu mais do que você conseguiu pagar. {0} pede outra estratégia.', f.ano + 1), icone: 'alerta' },
      { nome: tx('A dívida contra-ataca'), descricao: tx('Este ano ela ganhou umas rodadas. O próximo pode ser seu.'), icone: 'alerta' },
    ],
    constancia: () => [
      { nome: tx('Passo a passo'), descricao: tx('Mês após mês, você anotou e acompanhou. É assim que tudo começa.'), icone: 'calendario' },
      { nome: tx('O ano da constância'), descricao: tx('{0} lançamentos. Quem anota, entende para onde o dinheiro vai.', f.lancamentos), icone: 'calendario' },
    ],
  }
  return { id: ganhador, ...escolha(opcoes[ganhador](), semente >>> 3) }
}

/** O conselho para o ano que vem: o ponto que mais pesou, com um número. */
function conselhoDoAno(f: FatosDoAno): { titulo: string; fala: string; numero: Cena['numero'] } {
  const proximo = f.ano + 1
  const $ = fmtValor
  const d = f.divida
  const pagaPorMes = d && f.fechados ? d.pagou / f.fechados : 0
  if (d && d.fim > 0 && d.nova > d.pagou) {
    return { titulo: tx('Em {0}, a regra é uma só: nada de dívida nova.', proximo), fala: tx('Em {0} entraram {1} de dívida nova. Cortar isso já muda o ano.', f.ano, $(d.nova)), numero: null }
  }
  if (d && d.fim > 0 && pagaPorMes > 0) {
    const meses = Math.ceil(d.fim / pagaPorMes)
    if (meses <= 24) {
      const fimMes = ((meses - 1) % 12) + 1
      const fimAno = proximo + Math.floor((meses - 1) / 12)
      return { titulo: tx('Em {0}, foco na dívida.', proximo), fala: tx('Pagando {0} por mês, como em {1}, ela acaba em {2}.', $(pagaPorMes), f.ano, mesEAno(fimAno, fimMes)), numero: { valor: d.fim, tipo: 'moeda' } }
    }
    return { titulo: tx('Em {0}, foco na dívida.', proximo), fala: tx('No ritmo de {0} por mês, ela leva mais de dois anos. Comece pela de juro mais alto.', $(pagaPorMes)), numero: { valor: d.fim, tipo: 'moeda' } }
  }
  if (f.cresceu) {
    const sobra = (f.cresceu.depois - f.cresceu.antes) * 12
    return { titulo: tx('Em {0}, de olho em {1}.', proximo, f.cresceu.nome), fala: tx('Se voltar ao nível do começo de {0}, sobram {1} no ano.', f.ano, $(sobra)), numero: { valor: sobra, tipo: 'moeda' } }
  }
  const campea = f.categorias.find((c) => c.nome && !ehCategoriaGenerica(c.nome))
  if (campea && campea.fracao >= 0.2) {
    return { titulo: tx('Em {0}, 10% a menos em {1}.', proximo, campea.nome), fala: tx('Só isso deixaria {0} a mais no seu bolso.', $(campea.total * 0.1)), numero: { valor: campea.total * 0.1, tipo: 'moeda' } }
  }
  if (f.guardou) {
    const fala = f.guardou.fim && f.guardou.fim > 0 ? tx('Guardando o mesmo de novo, você chega a {0}.', $(f.guardou.fim + f.guardou.total)) : tx('Guardando de novo {0}, você dobra o que juntou.', $(f.guardou.total))
    return { titulo: tx('Em {0}, repita a dose.', proximo), fala, numero: null }
  }
  if (f.sobrou > 0) {
    return { titulo: tx('Em {0}, guarde primeiro.', proximo), fala: tx('Sobraram {0} em {1}. Separar uma parte no dia em que o dinheiro entra faz ele render.', $(f.sobrou), f.ano), numero: { valor: f.sobrou, tipo: 'moeda' } }
  }
  return { titulo: tx('Em {0}, um mês de cada vez.', proximo), fala: tx('A primeira meta: fechar um mês no azul. Eu vou estar aqui para ajudar.'), numero: null }
}

/** Intercala boas e más notícias (sem duas pesadas seguidas) e termina com uma boa quando há. */
function intercalar(cenas: Cena[]): Cena[] {
  const leves = cenas.filter((c) => c.tom === 'bom' || c.tom === 'info')
  const pesadas = cenas.filter((c) => c.tom === 'ruim' || c.tom === 'medio')
  const out: Cena[] = []
  let vez = (pesadas[0]?.interesse ?? -1) > (leves[0]?.interesse ?? -1) ? 1 : 0
  while (leves.length || pesadas.length) {
    const fila = vez % 2 === 0 ? leves : pesadas
    const c = (fila.length ? fila : vez % 2 === 0 ? pesadas : leves).shift()!
    out.push(c)
    vez++
  }
  // a última antes do arquétipo: uma boa notícia, se houver
  const iBoa = out.map((c) => c.tom).lastIndexOf('bom')
  if (iBoa >= 0 && iBoa < out.length - 1) out.push(...out.splice(iBoa, 1))
  return out
}

/** Quantos destaques entram, no máximo (o roteiro todo fica em uns 13 cenas). */
export const DESTAQUES = 8

export function roteiroDoAno(f: FatosDoAno, o: OpcoesDoRoteiro): RoteiroDoAno {
  const vez = o.vez ?? 0
  // a edição (paleta, câmera, código, arquétipo) é sempre a mesma para a pessoa; as frases mudam a cada vez que ela assiste
  const s = (o.semente + vez * 2654435761) >>> 0
  const $ = fmtValor
  const pick = (id: string, xs: string[]) => escolha(xs, (sementeDe(id) ^ s) >>> 0)
  const proximo = f.ano + 1

  const abertura: Cena = {
    id: 'abertura', visual: 'portal', tom: 'info', cara: 'comemorando', interesse: 100, variante: o.semente % 3, numero: null, dados: [],
    rotulo: tx('Análise do ano'),
    titulo: pick('abertura:t', [tx('{0} chegou ao fim.', f.ano), tx('Fechando as contas de {0}.', f.ano), tx('Vamos rever o seu {0}?', f.ano)]),
    fala: o.nome
      ? pick('abertura:f', [tx('{0}, eu li cada lançamento do seu ano. Vem comigo.', o.nome), tx('Separei o que mais marcou o seu ano, {0}.', o.nome)])
      : pick('abertura:f', [tx('Eu li cada lançamento do seu ano. Vem comigo.'), tx('Separei o que mais marcou o seu ano.')]),
    detalhe: tx('{0} lançamentos em {1} meses', f.lancamentos, f.mesesUsados),
  }

  const sobrou = f.sobrou
  const numeros: Cena = {
    id: 'numeros', visual: 'moedas', tom: sobrou > 0 ? 'bom' : sobrou < 0 ? 'ruim' : 'info', cara: sobrou > 0 ? 'feliz' : sobrou < 0 ? 'pensando' : 'calmo',
    interesse: 99, variante: (o.semente >>> 2) % 3,
    rotulo: tx('O ano em três números'),
    titulo: pick('numeros:t', [tx('Foi o que passou pela sua mão em {0}.', f.ano), tx('Foi o que entrou na sua vida em {0}.', f.ano)]),
    numero: { valor: f.entrou, tipo: 'moeda' },
    fala: sobrou > 0
      ? pick('numeros:f', frasesPor(o.firmeza,
        [tx('E sobraram {0}. O ano fechou no azul.', $(sobrou)), tx('Saíram {0}, e ficaram {1} do seu lado.', $(f.saiu), $(sobrou))],
        [tx('Sobraram {0}. Isso é fruto do seu esforço.', $(sobrou))],
        [tx('Sobraram {0}. Nada mal, nada mal.', $(sobrou))]))
      : sobrou < 0
        ? pick('numeros:f', frasesPor(o.firmeza,
          [tx('Saíram {0} a mais do que entrou. O ano fechou no vermelho.', $(-sobrou))],
          [tx('Faltaram {0} no ano. Dá para virar isso em {1}.', $(-sobrou), proximo)],
          [tx('Faltaram {0} no ano. A conta não fechou.', $(-sobrou))]))
        : tx('Entrou e saiu quase a mesma coisa. Empate.'),
    detalhe: null,
    dados: [
      { rotulo: tx('Entrou'), valor: f.entrou },
      { rotulo: tx('Saiu'), valor: f.saiu },
      { rotulo: sobrou >= 0 ? tx('Sobrou') : tx('Faltou'), valor: Math.abs(sobrou), destaque: true },
    ],
  }

  // os destaques: os que mais interessam, com um empurrão da semente para a escolha não ser sempre a mesma
  const possiveis = cenasPossiveis(f, o, s)
  const meses = possiveis.find((c) => c.id === 'meses')
  const ordenados = possiveis.filter((c) => c.id !== 'meses')
    .map((c, i) => ({ c, n: c.interesse + ((o.semente >>> (i % 24)) % 13) }))
    .sort((x, y) => y.n - x.n).slice(0, DESTAQUES).map((x) => x.c)
  const destaques = intercalar(ordenados)

  const arquetipo = arquetipoDoAno(f, o.semente)
  const cartaDoArquetipo: Cena = {
    id: 'arquetipo', visual: 'carta', tom: 'bom', cara: 'piscadela', interesse: 98, variante: (o.semente >>> 4) % 3, numero: null, dados: [],
    rotulo: pick('arquetipo:r', [tx('Se {0} fosse um filme, se chamaria', f.ano), tx('O nome do seu {0}', f.ano), tx('O seu {0} em uma frase', f.ano)]),
    titulo: arquetipo.nome, fala: arquetipo.descricao, detalhe: null,
  }

  const c = conselhoDoAno(f)
  const conselho: Cena = {
    id: 'conselho', visual: 'estrada', tom: 'info', cara: 'calmo', interesse: 97, variante: (o.semente >>> 6) % 3, dados: [],
    rotulo: tx('Para {0}', proximo), titulo: c.titulo, fala: c.fala, numero: c.numero, detalhe: null,
  }

  const codigo = `${String(f.ano).slice(2)}-${(o.semente >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(-6)}`
  const fim: Cena = {
    id: 'fim', visual: 'constelacao', tom: 'bom', cara: 'comemorando', interesse: 96, variante: (o.semente >>> 8) % 3, numero: null,
    rotulo: tx('Edição única'),
    titulo: pick('fim:t', [tx('Esse foi o seu {0}.', f.ano), tx('Valeu por me mostrar o seu {0}.', f.ano), tx('Até {0}.', proximo)]),
    fala: pick('fim:f', [tx('Esta constelação é só sua: cada estrela é um mês do seu ano.'), tx('Nenhuma outra análise é igual a esta. Nem a do ano que vem.'), tx('Cada estrela é um mês seu. As que brilham mais são os meses em que sobrou mais.')]),
    detalhe: tx('Edição nº {0}', codigo),
    dados: f.meses.map((m) => ({ rotulo: MESES_NOME[m.mes - 1].slice(0, 3), valor: m.lancado && !m.atual ? m.sobra : 0, destaque: m.mes === f.melhor?.mes })),
  }

  const paleta = PALETAS[o.semente % PALETAS.length]
  return {
    ano: f.ano, arquetipo, paleta, codigo, semente: o.semente,
    angulo: ((o.semente >>> 5) % 17) - 8, giro: ((o.semente >>> 9) % 41) - 20,
    cenas: [abertura, numeros, ...(meses ? [meses] : []), ...destaques, cartaDoArquetipo, conselho, fim],
  }
}

/** Para a tela trancada: o que falta e quando abre. */
export function progressoDoAno(d: Desbloqueio): { titulo: string; texto: string } {
  if (d.pronto) return { titulo: tx('A sua Análise de {0} está pronta.', d.ano), texto: tx('O Kairo leu o seu ano inteiro. Toque para ver.') }
  const falta = Math.max(0, d.precisa - d.mesesUsados)
  if (!d.aberta) {
    return {
      titulo: tx('A Análise de {0} abre em dezembro.', d.ano),
      texto: d.mesesUsados === 1 ? tx('Você já usou 1 mês de {0}. Continue lançando: no fim do ano, o Kairo monta a sua retrospectiva.', d.ano)
        : tx('Você já usou {0} meses de {1}. Continue lançando: no fim do ano, o Kairo monta a sua retrospectiva.', d.mesesUsados, d.ano),
    }
  }
  if (falta > 0) {
    return {
      titulo: tx('A Análise de {0} ainda não abriu.', d.ano),
      texto: falta === 1 ? tx('Falta 1 mês com lançamentos em {0} para o Kairo ter o que contar.', d.ano) : tx('Faltam {0} meses com lançamentos em {1} para o Kairo ter o que contar.', falta, d.ano),
    }
  }
  return { titulo: tx('A Análise de {0} ainda não abriu.', d.ano), texto: tx('Ela precisa de lançamentos no fim do ano (de setembro em diante).') }
}
