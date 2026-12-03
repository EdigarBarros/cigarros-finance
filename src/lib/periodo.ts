/**
 * A análise de um período escolhido no calendário de Lançamentos ("de 3 a 21 de novembro"): quanto entrou, quanto foi gasto
 * (na conta e no cartão), o que sobrou, as dívidas feitas e pagas, o dinheiro emprestado e guardado, para onde foi o
 * dinheiro, o maior gasto, o dia mais caro e a comparação com o mesmo número de dias logo antes.
 *
 * Cada lançamento passa pela regra do Cairo (`classeDoLancamento`, src/cairo/fatos/movimentos.ts), a mesma do Consultor: o
 * empréstimo que caiu na conta não é renda, a devolução de quem te devia não é renda, o dinheiro que você emprestou não é
 * gasto e a caixinha só muda o dinheiro de lugar. Assim a análise nunca discorda do resto do app.
 *
 * Puro: sem React, sem banco, sem relógio (o "hoje" vem de fora) e sem texto (a tela escreve). Testes em
 * scripts/painel/casos.ts.
 */
import { classeDoLancamento } from '../cairo'
import type { Divida, Lancamento, SaldoDivida } from './types'

const c2 = (n: number) => Math.round(n * 100) / 100
const doisDig = (n: number) => String(n).padStart(2, '0')
const isoDe = (d: Date) => `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`
const meioDia = (iso: string) => new Date(`${iso}T12:00:00`)

/** Dias de `de` até `ate`, contando os dois. */
export function diasNoPeriodo(de: string, ate: string) {
  return Math.round((meioDia(ate).getTime() - meioDia(de).getTime()) / 86400000) + 1
}
export function somarDias(iso: string, n: number) {
  const d = meioDia(iso)
  d.setDate(d.getDate() + n)
  return isoDe(d)
}
/** O período em ordem (quem escolhe o fim antes do começo não leva um período vazio). */
export const emOrdem = (a: string, b: string): [string, string] => (a <= b ? [a, b] : [b, a])

export interface CategoriaDoPeriodo { id: string; nome: string; cor: string; total: number; n: number }

export interface EntradaDoPeriodo {
  de: string
  ate: string
  /** 'AAAA-MM-DD'. O que tem data depois de hoje é agendado: fica fora das somas e aparece à parte. */
  hoje: string
  /** Lançamentos fora do cartão (com os guardados), dos anos que o app tem carregados. */
  lancs: Lancamento[]
  /** Compras no cartão (cada parcela é um lançamento), de qualquer ano. Contam no dia da compra. Vazio sem o módulo. */
  compras: Lancamento[]
  dividas: Divida[]
  saldos: SaldoDivida[]
  /** Cotação da moeda de cada dívida (1 na moeda principal); sem ela, 1. */
  taxaDaDivida?: (id: string) => number
  categoriaDe: (l: Lancamento) => { id: string; nome: string; cor: string } | undefined
  /** A partir de quando há lançamentos carregados: a comparação com o período anterior só sai se ele couber aqui. */
  cobertoDesde?: string
}

export interface MaiorGasto { descricao: string; valor: number; data: string; categoria: string; noCartao: boolean }

export interface AnaliseDoPeriodo {
  de: string
  ate: string
  /** O último dia que entra nas somas: o fim do período ou hoje, o que vier antes. Null: o período todo está no futuro. */
  ateContado: string | null
  dias: number
  diasContados: number
  /** Renda: o que entrou e é seu (sem empréstimo recebido nem devolução). */
  entrou: number
  /** Gastos que saíram da conta (inclui o que pagou de dívida). */
  gastouNaConta: number
  /** Compras feitas no cartão no período (o valor inteiro da compra, mesmo parcelada). */
  gastouNoCartao: number
  gastou: number
  /** entrou − gastou. */
  resultado: number
  /** Quanto do que entrou ficou (resultado ÷ entrou); null sem entrada. */
  guardouDaRenda: number | null
  mediaPorDia: number
  diasSemGasto: number
  lancamentos: number
  compras: { quantas: number; parceladas: number; aindaVaiCair: number }
  dividas: {
    /** Empréstimo que caiu na conta (entrada ligada a uma dívida sua). */
    pegouEmprestado: number
    /** Dívidas que começaram no período (o saldo mais antigo delas é deste período). */
    novas: { id: string; nome: string; valor: number; data: string }[]
    /** O que pagou de dívidas suas. */
    pagou: number
    pagamentos: number
  }
  /** Dinheiro que você emprestou a alguém e o que voltou para você. */
  emprestou: number
  recebeuDeVolta: number
  /** Saídas para o dinheiro guardado (caixinha, reserva). */
  guardou: number
  categorias: CategoriaDoPeriodo[]
  maiorGasto: MaiorGasto | null
  diaMaisCaro: { data: string; valor: number } | null
  /** O que já está marcado para depois de hoje, dentro do período. */
  agendado: { entra: number; sai: number; n: number }
  /** Os mesmos dias logo antes do período (só quando cabem no que está carregado e o período já passou inteiro). */
  anterior: { de: string; ate: string; entrou: number; gastou: number } | null
  /** Dia a dia, do primeiro dia até o último contado (vazio se o período está no futuro): o que entrou e o que foi gasto. */
  serie: { data: string; entrou: number; gastou: number }[]
}

/** Uma compra no cartão inteira: as parcelas juntas, no dia em que foi feita. */
interface CompraJunta { chave: string; dia: string; total: number; parcelas: number; depoisDeHoje: number; exemplo: Lancamento }

function juntarCompras(parcelas: Lancamento[], hoje: string): CompraJunta[] {
  const m = new Map<string, CompraJunta>()
  for (const l of parcelas) {
    const chave = l.compra_id ?? l.id
    const dia = l.data_compra ?? l.data
    if (!dia) continue
    const g = m.get(chave) ?? { chave, dia, total: 0, parcelas: 0, depoisDeHoje: 0, exemplo: l }
    g.total += l.valor
    g.parcelas = Math.max(g.parcelas, l.parcelas ?? 1)
    if (l.data && l.data > hoje) g.depoisDeHoje += l.valor
    if (dia < g.dia) g.dia = dia
    m.set(chave, g)
  }
  return [...m.values()]
}

interface Somas { entrou: number; gastou: number }

export function analisarPeriodo(e: EntradaDoPeriodo): AnaliseDoPeriodo {
  const [de, ate] = emOrdem(e.de, e.ate)
  const ateContado = ate <= e.hoje ? ate : de <= e.hoje ? e.hoje : null
  const dias = diasNoPeriodo(de, ate)
  const diasContados = ateContado ? diasNoPeriodo(de, ateContado) : 0
  const sentido = new Map(e.dividas.map((d) => [d.id, d.sentido ?? 'devo'] as const))
  const classe = (l: Lancamento) => classeDoLancamento(l, e.categoriaDe(l)?.nome ?? '', (id) => sentido.get(id))
  const noPeriodo = (dia: string | null | undefined, ini: string, fim: string | null): dia is string => Boolean(dia && fim && dia >= ini && dia <= fim)

  const comprasTodas = juntarCompras(e.compras, e.hoje)
  // compra que outra pessoa paga não é gasto seu
  const comprasSuas = comprasTodas.filter((k) => classe(k.exemplo) !== 'pago_por_outro')

  /** Entrou e gastou num trecho (para a comparação com os dias de antes). */
  const somar = (ini: string, fim: string): Somas => {
    let entrou = 0, gastou = 0
    for (const l of e.lancs) {
      if (!noPeriodo(l.data, ini, fim)) continue
      const k = classe(l)
      if (k === 'renda') entrou += l.valor
      else if (k === 'gasto') gastou += l.valor
    }
    for (const k of comprasSuas) if (noPeriodo(k.dia, ini, fim)) gastou += k.total
    return { entrou: c2(entrou), gastou: c2(gastou) }
  }

  let entrou = 0, gastouNaConta = 0, pegouEmprestado = 0, pagou = 0, pagamentos = 0, emprestou = 0, recebeuDeVolta = 0, guardou = 0, lancamentos = 0
  const agendado = { entra: 0, sai: 0, n: 0 }
  const cats = new Map<string, CategoriaDoPeriodo>()
  const porDia = new Map<string, number>()
  const entrouNoDia = new Map<string, number>()
  let maiorGasto: MaiorGasto | null = null
  const somaCategoria = (l: Lancamento, valor: number) => {
    const k = e.categoriaDe(l)
    const id = k?.id ?? 'sem'
    const g = cats.get(id) ?? { id, nome: k?.nome ?? '', cor: k?.cor ?? '', total: 0, n: 0 }
    g.total += valor
    g.n++
    cats.set(id, g)
  }
  const gasto = (l: Lancamento, valor: number, dia: string, noCartao: boolean) => {
    somaCategoria(l, valor)
    porDia.set(dia, (porDia.get(dia) ?? 0) + valor)
    if (!maiorGasto || valor > maiorGasto.valor) maiorGasto = { descricao: l.descricao, valor: c2(valor), data: dia, categoria: e.categoriaDe(l)?.id ?? 'sem', noCartao }
  }

  for (const l of e.lancs) {
    if (!l.data || l.data < de || l.data > ate) continue
    const k = classe(l)
    if (l.data > e.hoje) {
      if (k === 'renda') agendado.entra += l.valor
      else if (k === 'gasto') agendado.sai += l.valor
      if (k === 'renda' || k === 'gasto') agendado.n++
      continue
    }
    lancamentos++
    if (k === 'renda') { entrou += l.valor; entrouNoDia.set(l.data, (entrouNoDia.get(l.data) ?? 0) + l.valor) }
    else if (k === 'gasto') {
      gastouNaConta += l.valor
      gasto(l, l.valor, l.data, false)
      if (l.divida_id && sentido.get(l.divida_id) === 'devo') { pagou += l.valor; pagamentos++ }
    } else if (k === 'credito_recebido') pegouEmprestado += l.valor
    else if (k === 'emprestimo_concedido') emprestou += l.valor
    else if (k === 'devolucao_recebida') recebeuDeVolta += l.valor
    else if (k === 'transferencia_propria' && l.tipo === 'saida' && l.guardado_banco_id) guardou += l.valor
  }

  let gastouNoCartao = 0, quantas = 0, parceladas = 0, aindaVaiCair = 0
  for (const k of comprasSuas) {
    if (!noPeriodo(k.dia, de, ateContado)) continue
    gastouNoCartao += k.total
    quantas++
    lancamentos++
    if (k.parcelas > 1) parceladas++
    aindaVaiCair += k.depoisDeHoje
    gasto(k.exemplo, k.total, k.dia, true)
  }

  // dívidas suas que começaram no período: o saldo mais antigo é deste período (o valor com que ela entrou no app)
  const novas: AnaliseDoPeriodo['dividas']['novas'] = []
  for (const d of e.dividas) {
    if ((d.sentido ?? 'devo') !== 'devo') continue
    let primeiro: SaldoDivida | null = null
    for (const s of e.saldos) {
      if (s.divida_id !== d.id) continue
      if (!primeiro || s.data < primeiro.data || (s.data === primeiro.data && (s.created_at ?? '') < (primeiro.created_at ?? ''))) primeiro = s
    }
    if (!primeiro || !noPeriodo(primeiro.data, de, ateContado)) continue
    novas.push({ id: d.id, nome: d.descricao, valor: c2(primeiro.saldo * (e.taxaDaDivida?.(d.id) ?? 1)), data: primeiro.data })
  }
  novas.sort((a, b) => b.valor - a.valor)

  const gastou = c2(gastouNaConta + gastouNoCartao)
  const resultado = c2(entrou - gastou)
  let diaMaisCaro: AnaliseDoPeriodo['diaMaisCaro'] = null
  for (const [data, valor] of porDia) if (!diaMaisCaro || valor > diaMaisCaro.valor) diaMaisCaro = { data, valor: c2(valor) }
  const diasComGasto = [...porDia.entries()].filter(([, v]) => v > 0).length

  // os mesmos dias logo antes, se o período já passou inteiro e os dias de antes estão carregados
  let anterior: AnaliseDoPeriodo['anterior'] = null
  const antesAte = somarDias(de, -1)
  const antesDe = somarDias(de, -dias)
  if (ateContado === ate && (!e.cobertoDesde || antesDe >= e.cobertoDesde)) {
    const s = somar(antesDe, antesAte)
    if (s.entrou > 0 || s.gastou > 0) anterior = { de: antesDe, ate: antesAte, ...s }
  }

  const serie: AnaliseDoPeriodo['serie'] = []
  for (let d = de; ateContado && d <= ateContado; d = somarDias(d, 1)) serie.push({ data: d, entrou: c2(entrouNoDia.get(d) ?? 0), gastou: c2(porDia.get(d) ?? 0) })

  return {
    de, ate, ateContado, dias, diasContados, serie,
    entrou: c2(entrou), gastouNaConta: c2(gastouNaConta), gastouNoCartao: c2(gastouNoCartao), gastou, resultado,
    guardouDaRenda: entrou > 0 ? resultado / entrou : null,
    mediaPorDia: diasContados ? c2(gastou / diasContados) : 0,
    diasSemGasto: Math.max(0, diasContados - diasComGasto),
    lancamentos,
    compras: { quantas, parceladas, aindaVaiCair: c2(aindaVaiCair) },
    dividas: { pegouEmprestado: c2(pegouEmprestado), novas, pagou: c2(pagou), pagamentos },
    emprestou: c2(emprestou), recebeuDeVolta: c2(recebeuDeVolta), guardou: c2(guardou),
    categorias: [...cats.values()].map((k) => ({ ...k, total: c2(k.total) })).sort((a, b) => b.total - a.total),
    maiorGasto, diaMaisCaro,
    agendado: { entra: c2(agendado.entra), sai: c2(agendado.sai), n: agendado.n },
    anterior,
  }
}
