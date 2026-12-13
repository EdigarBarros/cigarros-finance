/**
 * Quanto o dinheiro de uma caixinha rende, aprendido pelos valores que a pessoa confere no app do banco (pedido do dono,
 * 12/12/2026): ela não sabe a taxa, então de tempos em tempos digita o valor que o banco mostra, e o Cairo separa o que
 * mudou por rendimento do que mudou porque ela guardou ou tirou dinheiro.
 *
 * Entre duas conferências (a e b): ganho = b − a − (o que entrou − o que saiu no meio). A base é o valor de a mais metade do
 * movimento (o dinheiro que entrou no meio rendeu, em média, metade do tempo). A taxa ao dia é a soma dos ganhos sobre a
 * soma de base × dias, com o peso de cada intervalo caindo com a idade. Dia corrido, não dia útil: o fim de semana sem
 * rendimento se dilui quando há conferências de várias semanas.
 *
 * Intervalo que não fecha (o valor pulou bem mais do que qualquer caixinha rende, ou caiu) quase sempre é dinheiro que
 * entrou ou saiu sem lançamento: fica de fora e é contado em `descartados`, para a tela poder dizer.
 *
 * Puro: sem relógio (o `hoje` entra por parâmetro), sem texto.
 */
import type { RendimentoAprendido } from '../contrato/tipos'
import { lerDia, numero, type DiaISO } from '../contrato/unidades'

/** Um valor conferido no banco: o dia, o valor (na unidade da moeda) e, quando há, quando foi digitado (ms). */
export interface LeituraDeSaldo { dia: string; valor: number; em?: number | null }
/** O que entrou (+) ou saiu (−) do lugar sem ser rendimento: guardou, resgatou, pagou a fatura com o cofrinho. */
export interface MovimentoDoLugar { dia: string; valor: number; em?: number | null }

/** Só olha os últimos 180 dias: a taxa de uma caixinha muda com o CDI e com as regras do banco. */
const JANELA_DIAS = 180
/** O peso de um intervalo cai à metade a cada 60 dias. */
const MEIA_VIDA = 60
/** Teto e piso de uma taxa ao dia que ainda faz sentido (≈ 5% e −1,5% ao mês): fora disso, o intervalo não fecha. */
const MAXIMO_DIA = 0.0017
const MINIMO_DIA = -0.0005
/** Dias de histórico que pesam tanto quanto a referência. */
const DIAS_DA_REFERENCIA = 30

const limpar = <T extends { dia: string; valor: number; em?: number | null }>(xs: T[]) =>
  xs.filter((x) => lerDia(x.dia) && Number.isFinite(x.valor))

/** Movimento entre a conferência `a` e a `b`: no mesmo dia, decide pela hora em que cada um foi digitado (sem hora, o
 * movimento do dia de `a` já estava em `a` e o do dia de `b` já está em `b`). */
function noMeio(m: MovimentoDoLugar, a: LeituraDeSaldo, b: LeituraDeSaldo) {
  const depoisDeA = m.dia > a.dia || (m.dia === a.dia && m.em != null && a.em != null && m.em > a.em)
  const ateB = m.dia < b.dia || (m.dia === b.dia && (m.em == null || b.em == null || m.em <= b.em))
  return depoisDeA && ateB
}

export type { RendimentoAprendido }

export function aprenderRendimento(leituras: LeituraDeSaldo[], movimentos: MovimentoDoLugar[], hoje: string): RendimentoAprendido | null {
  const h = lerDia(hoje)
  if (!h) return null
  const inicio = numero(h) - JANELA_DIAS
  // uma conferência por dia: vale a última digitada
  const porDia = new Map<string, LeituraDeSaldo>()
  for (const l of limpar(leituras)) {
    if (numero(l.dia as DiaISO) < inicio || l.dia > h) continue
    const x = porDia.get(l.dia)
    if (!x || (l.em ?? 0) >= (x.em ?? 0)) porDia.set(l.dia, l)
  }
  const ls = [...porDia.values()].sort((a, b) => (a.dia < b.dia ? -1 : 1))
  if (ls.length < 2) return null
  const movs = limpar(movimentos)
  let ganhoPesado = 0, basePesada = 0, ganho = 0, dias = 0, intervalos = 0, descartados = 0, nEf = 0
  let desde: string | null = null
  for (let i = 1; i < ls.length; i++) {
    const a = ls[i - 1], b = ls[i]
    const d = numero(b.dia as DiaISO) - numero(a.dia as DiaISO)
    if (d <= 0) continue
    const fluxo = movs.filter((m) => noMeio(m, a, b)).reduce((s, m) => s + m.valor, 0)
    const g = b.valor - a.valor - fluxo
    const base = a.valor + fluxo / 2
    if (base < 1) continue
    const r = g / base / d
    if (r > MAXIMO_DIA || r < MINIMO_DIA) { descartados++; continue }
    const idade = numero(h) - numero(b.dia as DiaISO)
    const peso = Math.pow(0.5, idade / MEIA_VIDA)
    ganhoPesado += g * peso
    basePesada += base * d * peso
    ganho += g
    dias += d
    intervalos++
    nEf += peso
    desde ??= a.dia
  }
  if (!intervalos || basePesada <= 0 || !desde) return null
  const simplesDia = ganhoPesado / basePesada
  const fracao = Math.max(MINIMO_DIA, Math.min(MAXIMO_DIA, simplesDia))
  return {
    taxa: { fracao, periodo: 'dia', regime: 'composta' },
    dias, intervalos, descartados, ganho: Math.round(ganho * 100) / 100,
    desde: desde as DiaISO, ate: ls[ls.length - 1].dia as DiaISO,
    nEf: Math.round(nEf * 100) / 100,
    pesoDoHistorico: dias / (dias + DIAS_DA_REFERENCIA),
    confianca: dias >= 60 && intervalos >= 3 ? 'alta' : dias >= 14 ? 'media' : 'baixa',
  }
}
