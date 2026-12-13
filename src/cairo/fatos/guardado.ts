/**
 * (1.2) O dinheiro guardado como fonte de informação do Cairo: cada lugar (conta, caixinha, reserva de um banco) com o saldo,
 * o que dá para tirar hoje, o que está preso e quanto rende.
 *
 *  - **Dá para tirar**: vale o que a pessoa disse ("tudo", "só uma parte", "nada até tal dia"). Sem ela dizer, a caixinha que
 *    garante limite de cartão fica presa na parte que o cartão está usando (no PicPay, o cofrinho do cartão só libera depois
 *    da fatura paga): o app calcula quanto o cartão segura e o Cairo trata como estimativa. O resto é livre.
 *  - **Rende**: a taxa que a pessoa disse vale como declaração; sem ela, a taxa aprendida nas conferências com o banco
 *    (`aprendizado/rendimento.ts`) é estimativa; sem nenhum dos dois, desconhecido (e a pessoa pode resolver).
 *
 * Puro: sem relógio, sem texto. Os valores de entrada vêm em reais e saem em `Valor` (centavos).
 */
import type { Dado, GuardadoDoCairo, LugarGuardado, Motivo, Proveniencia } from '../contrato/tipos'
import { centavosDe, diasNoMes, diaIso, lerDia, somarTodos, valor, zero, type DiaISO, type Moeda, type Taxa, type Valor } from '../contrato/unidades'
import type { GuardadoBruto } from '../entrada'
import { aprenderRendimento } from '../aprendizado/rendimento'

const motivo = (codigo: string, params: Record<string, number | string> = {}): Motivo => ({ codigo, params, refs: [], regras: [] })
const calibracao = { versao: 'guardado-1.2', cobertura80: null }

/** O fim do mês "AAAA-MM": até quando o saldo do mês vale com certeza. */
function fimDoMes(mes: string): DiaISO | null {
  const a = Number(mes.slice(0, 4)), m = Number(mes.slice(5, 7))
  return a && m >= 1 && m <= 12 ? diaIso(a, m, diasNoMes(a, m)) : null
}

/** Quanto `v` cresce em 30 dias com a taxa ao dia (composta). */
const emTrintaDias = (v: Valor, taxaDia: number): Valor => valor(centavosDe((v.centavos / 100) * (Math.pow(1 + taxaDia, 30) - 1)), v.moeda)

/** Diferença relevante entre a taxa declarada e a aprendida: mais de 30% e mais de 0,1 ponto ao mês. */
function diferenteDoDeclarado(declarado: number, aprendido: number) {
  const mes = (d: number) => Math.pow(1 + d, 30) - 1
  const [a, b] = [mes(declarado), mes(aprendido)]
  return Math.abs(a - b) > 0.001 && Math.abs(a - b) > Math.abs(a) * 0.3
}

export function avaliarLugar(g: GuardadoBruto, hoje: DiaISO, moeda: Moeda): LugarGuardado {
  const motivos: Motivo[] = []
  const conhecido = (g.leituras.map((l) => lerDia(l.dia)).filter(Boolean) as DiaISO[]).sort().pop() ?? null
  const prov: Proveniencia = { refs: [{ tabela: 'bancos', id: g.banco, versao: null }], conhecidoEm: conhecido, atualizadoEm: fimDoMes(g.mes) }
  const saldoReais = Number.isFinite(g.saldo) ? g.saldo : 0
  const saldo = valor(centavosDe(saldoReais), moeda)
  const positivo = valor(Math.max(0, saldo.centavos), moeda)

  // ---------- o que dá para tirar ----------
  const ate = lerDia(g.presoAte ?? '')
  const liberado = ate !== null && ate < hoje
  let livre: Dado<Valor>
  let preso: LugarGuardado['preso'] = { valor: zero(moeda), ate: null, por: null }
  if (g.tipo === 'cc') {
    livre = { tipo: 'fato', valor: positivo, prov }
  } else if (g.resgate && g.resgate !== 'livre' && !liberado) {
    const travado = g.resgate === 'preso' ? positivo.centavos : Math.min(positivo.centavos, centavosDe(Math.max(0, g.preso ?? 0)))
    preso = { valor: valor(travado, moeda), ate, por: 'pessoa' }
    livre = { tipo: 'declarado', valor: valor(positivo.centavos - travado, moeda), prov }
  } else if (g.resgate) {
    if (liberado) motivos.push(motivo('guardado.liberado', { desde: ate! }))
    livre = { tipo: 'declarado', valor: positivo, prov }
  } else if (g.garantia.length) {
    // a pessoa não disse: o cartão que a caixinha garante segura a parte do limite em uso (até a fatura ser paga)
    const segurando = Math.min(positivo.centavos, centavosDe(Math.max(0, g.garantia.reduce((s, x) => s + x.segurando, 0))))
    preso = { valor: valor(segurando, moeda), ate: null, por: 'cartao' }
    for (const x of g.garantia) motivos.push(motivo('guardado.preso-pelo-cartao', { cartao: x.cartao, valor: centavosDe(Math.max(0, x.segurando)) }))
    livre = {
      tipo: 'estimativa', dist: { quantis: { p50: valor(positivo.centavos - segurando, moeda) }, calibracao }, prov,
      metodo: 'garantia-cartao', nEf: 0, pesoDoHistorico: 0,
    }
  } else {
    livre = { tipo: 'fato', valor: positivo, prov }
  }

  // ---------- quanto rende ----------
  const aprendido = g.tipo === 'cc' ? null : aprenderRendimento(g.leituras, g.movimentos, hoje)
  if (aprendido?.descartados) motivos.push(motivo('guardado.conferencias-que-nao-fecham', { n: aprendido.descartados }))
  let rende: Dado<Taxa>
  if (g.rendeDeclarado === 'nao') {
    rende = { tipo: 'declarado', valor: { fracao: 0, periodo: 'dia', regime: 'composta' }, prov }
  } else if (g.rendeDeclarado) {
    rende = { tipo: 'declarado', valor: { fracao: g.rendeDeclarado.taxaDia, periodo: 'dia', regime: 'composta' }, prov }
    if (aprendido && aprendido.confianca !== 'baixa' && diferenteDoDeclarado(g.rendeDeclarado.taxaDia, aprendido.taxa.fracao)) {
      motivos.push(motivo('guardado.aprendido-diferente', {
        declaradoMes: Math.round((Math.pow(1 + g.rendeDeclarado.taxaDia, 30) - 1) * 1e6) / 1e6,
        aprendidoMes: Math.round((Math.pow(1 + aprendido.taxa.fracao, 30) - 1) * 1e6) / 1e6,
      }))
    }
  } else if (aprendido) {
    rende = {
      tipo: 'estimativa', dist: { quantis: { p50: aprendido.taxa }, calibracao }, prov: { ...prov, conhecidoEm: aprendido.ate },
      metodo: 'modelo:conferencias', nEf: aprendido.nEf, pesoDoHistorico: aprendido.pesoDoHistorico,
    }
  } else {
    rende = { tipo: 'desconhecido', motivo: g.semIndice ? 'guardado.sem-indice' : 'guardado.rende-nao-informado', resolvivelPelaPessoa: !g.semIndice }
  }
  const taxaDia = rende.tipo === 'desconhecido' ? null : rende.tipo === 'estimativa' ? rende.dist.quantis.p50?.fracao ?? null : rende.valor.fracao
  const rendeNoMes: Dado<Valor> = taxaDia === null
    ? { tipo: 'desconhecido', motivo: rende.tipo === 'desconhecido' ? rende.motivo : 'guardado.rende-nao-informado', resolvivelPelaPessoa: true }
    : {
        tipo: 'estimativa', dist: { quantis: { p50: emTrintaDias(positivo, taxaDia) }, calibracao }, prov,
        metodo: rende.tipo === 'estimativa' ? 'modelo:conferencias' : 'taxa-declarada', nEf: aprendido?.nEf ?? 0,
        pesoDoHistorico: rende.tipo === 'estimativa' ? rende.pesoDoHistorico : 0,
      }
  return { banco: g.banco, tipo: g.tipo, nome: g.nome, saldo: { tipo: 'fato', valor: saldo, prov }, livre, preso, rende, aprendido, rendeNoMes, conferidoEm: conhecido, motivos }
}

/** O valor de um dado que tem valor (fato, declarado ou a mediana da estimativa); null no desconhecido. */
export function valorDoDado<T>(d: Dado<T>): T | null {
  return d.tipo === 'desconhecido' ? null : d.tipo === 'estimativa' ? d.dist.quantis.p50 ?? null : d.valor
}

export function avaliarGuardados(brutos: GuardadoBruto[], hoje: DiaISO, moeda: Moeda): GuardadoDoCairo {
  const lugares = brutos.map((g) => avaliarLugar(g, hoje, moeda))
  const soma = (xs: (Valor | null)[]) => somarTodos(xs.filter((x): x is Valor => x !== null), moeda)
  return {
    lugares,
    total: soma(lugares.map((l) => l.saldo.valor)),
    livre: soma(lugares.map((l) => valorDoDado(l.livre))),
    preso: soma(lugares.map((l) => l.preso.valor)),
    incerto: soma(lugares.map((l) => (l.livre.tipo === 'desconhecido' ? valor(Math.max(0, l.saldo.valor.centavos), moeda) : null))),
    rendeNoMes: soma(lugares.map((l) => valorDoDado(l.rendeNoMes))),
  }
}
