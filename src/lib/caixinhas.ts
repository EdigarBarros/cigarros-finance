/**
 * Caixinhas, cofrinhos e reservas (tela Dinheiro guardado, pedido do dono em 12/12/2026): como cada lugar de um banco
 * rende, se dá para tirar o dinheiro e quanto ele rendeu, aprendido pelos valores que a pessoa confere no app do banco.
 *
 * O que fica guardado em cada banco (`Banco.cofres`, migração 53; sem ela, no aparelho) é só a configuração e as
 * conferências. Os saldos continuam em `meses.caixa`, como sempre. A avaliação (o que dá para tirar, o que está preso, quanto
 * rende) é do Cairo (`src/cairo/fatos/guardado.ts`): esta tela e o Consultor leem a mesma conta.
 *
 * Puro: sem React e sem banco.
 */
import { avaliarGuardados, type GuardadoBruto, type GuardadoDoCairo, type LugarGuardado } from '../cairo'
import type { Indices } from './invest/indices'
import { fatorDa } from './cartoes'
import { ehLugar, lugaresDoBanco, type Banco, type Caixa, type CartaoCredito, type Cofre, type Cofres, type FaturaPaga, type FaturaParcial, type Lancamento, type Rende, type Resgate, type TipoCaixa } from './types'

const RENDES: Rende[] = ['nao', 'cdi', 'mes', 'ano', 'aprender']
const RESGATES: Resgate[] = ['livre', 'parte', 'preso']
/** Conferências guardadas por lugar: um ano de conferência diária. */
export const MAXIMO_LEITURAS = 366
const ehDia = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)
const finito = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const centavos = (n: number) => Math.round(n * 100) / 100

// ---------- ler o que veio do banco (ou do aparelho) ----------

export function normCofre(x: unknown): Cofre | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null
  const o = x as Record<string, unknown>
  const c: Cofre = {}
  if (typeof o.nome === 'string' && o.nome.trim()) c.nome = o.nome.trim().slice(0, 40)
  if (RENDES.includes(o.rende as Rende)) c.rende = o.rende as Rende
  if (finito(o.taxa) && o.taxa >= 0 && o.taxa <= 1000) c.taxa = o.taxa
  if (RESGATES.includes(o.resgate as Resgate)) c.resgate = o.resgate as Resgate
  if (finito(o.preso) && o.preso >= 0) c.preso = centavos(o.preso)
  if (ehDia(o.presoAte)) c.presoAte = o.presoAte
  if (ehDia(o.rendimentoAte)) c.rendimentoAte = o.rendimentoAte
  if (Array.isArray(o.leituras)) {
    const ls = o.leituras
      .filter((l): l is [string, number, number?] => Array.isArray(l) && ehDia(l[0]) && finito(l[1]))
      .map((l): [string, number, number?] => (finito(l[2]) ? [l[0], centavos(l[1]), l[2]] : [l[0], centavos(l[1])]))
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : (a[2] ?? 0) - (b[2] ?? 0)))
    if (ls.length) c.leituras = ls.slice(-MAXIMO_LEITURAS)
  }
  return c
}

export function normCofres(x: unknown): Cofres | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null
  const o = x as Record<string, unknown>
  const c: Cofres = {}
  for (const t of Object.keys(o)) {
    if (!ehLugar(t)) continue
    const k = normCofre(o[t])
    // a caixinha criada sem nada configurado ainda existe: o objeto vazio a mantém na tela
    if (k && (Object.keys(k).length || t.startsWith('cx-'))) c[t] = k
  }
  return Object.keys(c).length ? c : null
}

/** Uma conferência nova (o valor que o banco mostra hoje): a do mesmo dia é trocada; o saldo passa a contar o rendimento até ela. */
export function comLeitura(cofre: Cofre | undefined, dia: string, valor: number, em = Date.now()): Cofre {
  const antes = (cofre?.leituras ?? []).filter((l) => l[0] !== dia)
  const leituras = [...antes, [dia, centavos(valor), em] as [string, number, number]]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).slice(-MAXIMO_LEITURAS)
  return { ...cofre, leituras, rendimentoAte: dia }
}

/** Tira uma conferência (digitada errado). */
export function semLeitura(cofre: Cofre, dia: string): Cofre {
  const leituras = (cofre.leituras ?? []).filter((l) => l[0] !== dia)
  const ultima = leituras[leituras.length - 1]?.[0]
  return { ...cofre, leituras, rendimentoAte: cofre.rendimentoAte === dia ? ultima ?? null : cofre.rendimentoAte }
}

// ---------- taxa informada ----------

/** O CDI ao ano (0,1365 = 13,65%) pelo último dia da série do Banco Central, e o dia dele; null sem a série. */
export function cdiAoAno(indices?: Indices): { ano: number; dia: string } | null {
  const s = indices?.cdi
  if (!s || s.datas.length < 2) return null
  const n = s.datas.length - 1
  const r = s.s1[n] - s.s1[n - 1]
  if (!(r > 0) || r > 0.01) return null
  return { ano: Math.pow(1 + r, 252) - 1, dia: s.datas[n] }
}

/** Taxa ao ano → ao dia corrido (composta). */
export const anoParaDia = (ano: number) => Math.pow(1 + ano, 1 / 365) - 1
export const diaParaMes = (dia: number) => Math.pow(1 + dia, 30) - 1
export const diaParaAno = (dia: number) => Math.pow(1 + dia, 365) - 1

/**
 * A taxa ao dia corrido que a pessoa informou: 'nao' = não rende; null = não disse, quer que o app aprenda, ou disse "% do
 * CDI" e o CDI não está disponível agora (`semIndice`).
 */
export function taxaInformada(cofre: Cofre | undefined, indices?: Indices): { taxaDia: number; base: 'cdi' | 'fixa'; pctCdi?: number } | 'nao' | null {
  const t = cofre?.taxa
  switch (cofre?.rende) {
    case 'nao': return 'nao'
    case 'mes': return finito(t) ? { taxaDia: Math.pow(1 + t / 100, 1 / 30) - 1, base: 'fixa' } : null
    case 'ano': return finito(t) ? { taxaDia: anoParaDia(t / 100), base: 'fixa' } : null
    case 'cdi': {
      const cdi = cdiAoAno(indices)
      if (!finito(t) || !cdi) return null
      // % do CDI vale sobre a taxa de cada dia útil: (1 + r × p)^252
      const rDia = Math.pow(1 + cdi.ano, 1 / 252) - 1
      return { taxaDia: anoParaDia(Math.pow(1 + rDia * (t / 100), 252) - 1), base: 'cdi', pctCdi: t }
    }
    default: return null
  }
}

/** Quanto % do CDI uma taxa ao dia corrido é (110 = 110% do CDI); null sem o CDI. */
export function emPctDoCdi(taxaDia: number, indices?: Indices): number | null {
  const cdi = cdiAoAno(indices)
  if (!cdi) return null
  const rDia = Math.pow(1 + cdi.ano, 1 / 252) - 1
  const ano = diaParaAno(taxaDia)
  if (ano <= -1) return null
  return ((Math.pow(1 + ano, 1 / 252) - 1) / rDia) * 100
}

// ---------- movimentos de cada lugar ----------

export interface Movimento { dia: string; valor: number; em?: number | null; origem: 'guardou' | 'resgatou' | 'fatura'; id: string }

/** "Guardei" (saída marcada como guardada) põe dinheiro; "resgatei" (entrada que veio do guardado) tira. */
export const ehResgate = (l: Pick<Lancamento, 'tipo' | 'guardado_banco_id'>) => l.tipo === 'entrada' && Boolean(l.guardado_banco_id)

/**
 * O que entrou e saiu do lugar sem ser rendimento: guardar (+), resgatar (−) e, na caixinha, a fatura paga com o cofrinho
 * (−). Só o que o app já somou ao saldo (`guardado_saldo`, `saldo_mexido`): o resto o saldo nunca viu.
 */
export function movimentosDoLugar(
  bancoId: string, tipo: TipoCaixa, lancs: Lancamento[], faturas: { pagas?: FaturaPaga[]; parciais?: FaturaParcial[] } = {},
): Movimento[] {
  const vistos = new Set<string>()
  const out: Movimento[] = []
  for (const l of lancs) {
    if (vistos.has(l.id) || !l.data || !l.guardado_banco_id || !l.guardado_saldo) continue
    vistos.add(l.id)
    const em = l.created_at ? Date.parse(l.created_at) : null
    const lugar = l.guardado_tipo ?? 'caixinha'
    const sinal = l.tipo === 'saida' ? 1 : -1
    if (l.guardado_banco_id === bancoId && lugar === tipo) out.push({ dia: l.data, valor: sinal * l.valor, em, origem: sinal > 0 ? 'guardou' : 'resgatou', id: l.id })
    // o outro lado: a conta de onde saiu (ou para onde voltou)
    else if (tipo === 'cc' && l.banco_id === bancoId) out.push({ dia: l.data, valor: -sinal * l.valor, em, origem: sinal > 0 ? 'guardou' : 'resgatou', id: l.id })
  }
  if (tipo === 'caixinha') {
    for (const f of [...(faturas.pagas ?? []), ...(faturas.parciais ?? [])]) {
      if (f.banco_id !== bancoId || !f.da_caixinha || !f.saldo_mexido || !ehDia(f.pago_em?.slice(0, 10))) continue
      out.push({ dia: f.pago_em.slice(0, 10), valor: -f.valor, origem: 'fatura', id: f.id })
    }
  }
  return out.sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0))
}

// ---------- o cartão que a caixinha garante ----------

/**
 * Quanto do limite em uso a caixinha segura: o que passa do limite aprovado pelo banco vem da caixinha (cada R$ 1 dela vira
 * `fator` de limite). No PicPay, essa parte só volta a ser resgatável depois que a fatura é paga.
 */
export function segurandoPeloCartao(c: CartaoCredito, usado: number) {
  return centavos(Math.max(0, usado - (c.limite ?? 0)) / fatorDa(c))
}

// ---------- o que vai para o Cairo ----------

export interface EntradaGuardados {
  bancos: Banco[]
  /** Os saldos do mês de hoje (herdados ou não) e o mês de onde vêm (AAAA-MM). */
  caixa: Caixa
  mes: string
  lancs: Lancamento[]
  faturasPagas?: FaturaPaga[]
  faturasParciais?: FaturaParcial[]
  cartoes?: CartaoCredito[]
  /** Quanto do limite cada cartão está usando agora (id → usado). */
  usadoDoCartao?: (c: CartaoCredito) => number
  indices?: Indices
}

/** Os lugares com saldo ou configuração, prontos para o Cairo. */
export function guardadosBrutos(e: EntradaGuardados): GuardadoBruto[] {
  const out: GuardadoBruto[] = []
  for (const b of e.bancos) {
    for (const t of lugaresDoBanco(b, e.caixa[b.id])) {
      const saldo = e.caixa[b.id]?.[t]
      const cofre = b.cofres?.[t]
      if (typeof saldo !== 'number' && !cofre) continue
      const garantia = t === 'caixinha'
        ? (e.cartoes ?? []).filter((k) => k.ativo && k.garantia_caixinha && k.banco_id === b.id)
          .map((k) => ({ cartao: k.id, segurando: e.usadoDoCartao ? segurandoPeloCartao(k, e.usadoDoCartao(k)) : 0 }))
        : []
      const declarado = taxaInformada(cofre, e.indices)
      out.push({
        banco: b.id, tipo: t, nome: cofre?.nome ?? null, saldo: saldo ?? 0, mes: e.mes,
        resgate: cofre?.resgate ?? null, preso: cofre?.preso ?? null, presoAte: cofre?.presoAte ?? null, garantia,
        rendeDeclarado: declarado, ...(cofre?.rende === 'cdi' && !declarado ? { semIndice: true } : {}),
        leituras: (cofre?.leituras ?? []).map(([dia, valor, em]) => ({ dia, valor, em: em ?? null })),
        movimentos: movimentosDoLugar(b.id, t, e.lancs, { pagas: e.faturasPagas, parciais: e.faturasParciais }).map(({ dia, valor, em }) => ({ dia, valor, em })),
      })
    }
  }
  return out
}

/** A leitura do dinheiro guardado: a mesma conta do Cairo (`avaliarGuardados`), para a tela que não espera a análise. */
export function lerGuardados(e: EntradaGuardados, hoje: string, moeda: string): GuardadoDoCairo {
  return avaliarGuardados(guardadosBrutos(e), hoje as Parameters<typeof avaliarGuardados>[1], moeda as Parameters<typeof avaliarGuardados>[2])
}

// ---------- contas para a tela ----------

const emReais = (v: { centavos: number }) => v.centavos / 100

/** O que a tela mostra de um lugar, em reais. */
export interface VistaDoLugar {
  lugar: LugarGuardado
  saldo: number
  livre: number | null
  preso: number
  /** Taxa ao dia que vale (declarada ou aprendida); null sem saber. */
  taxaDia: number | null
  /** De onde vem a taxa. */
  fonte: 'declarada' | 'aprendida' | null
  rendeNoMes: number | null
  /** O rendimento estimado desde que o saldo foi conferido (ou somado) pela última vez, até hoje. */
  rendeuDesde: { dia: string; valor: number } | null
}

const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86400000)

export function vistaDoLugar(l: LugarGuardado, cofre: Cofre | undefined, hoje: string): VistaDoLugar {
  const saldo = emReais(l.saldo.valor)
  const livre = l.livre.tipo === 'desconhecido' ? null : emReais(l.livre.tipo === 'estimativa' ? l.livre.dist.quantis.p50! : l.livre.valor)
  const taxaDia = l.rende.tipo === 'desconhecido' ? null : l.rende.tipo === 'estimativa' ? l.rende.dist.quantis.p50?.fracao ?? null : l.rende.valor.fracao
  const fonte = l.rende.tipo === 'declarado' ? 'declarada' as const : l.rende.tipo === 'estimativa' ? 'aprendida' as const : null
  const rendeNoMes = l.rendeNoMes.tipo === 'estimativa' ? emReais(l.rendeNoMes.dist.quantis.p50!) : null
  const desde = cofre?.rendimentoAte ?? null
  const dias = desde ? diasEntre(desde, hoje) : 0
  const rendeuDesde = desde && taxaDia !== null && taxaDia > 0 && saldo > 0 && dias >= 1
    ? { dia: desde, valor: centavos(saldo * (Math.pow(1 + taxaDia, dias) - 1)) }
    : null
  return { lugar: l, saldo, livre, preso: emReais(l.preso.valor), taxaDia, fonte, rendeNoMes, rendeuDesde }
}
