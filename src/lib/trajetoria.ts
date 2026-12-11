/**
 * A trajetória: o dinheiro da pessoa mês a mês, nos 12 meses fechados e no atual. É a matéria-prima da jornada
 * (lib/jornada.ts), que lê daqui em que capítulo da vida financeira a pessoa está e quando ela mudou de fase.
 *
 * Junta, para cada mês, o que a análise antes só olhava no dia de hoje:
 *  - o fluxo (o que entrou e saiu, com a mesma regra da série da análise) e quanto foi guardado;
 *  - quanto se devia no fim do mês, quanto foi pago, quanto entrou de dívida nova e que dívidas foram quitadas
 *    (pelos saldos e pagamentos de cada dívida, `situacaoDividas`);
 *  - o dinheiro guardado no fim do mês (bancos fora da conta corrente, investimentos e outras moedas, ou, sem bancos, o que
 *    está nas metas) e o que estava na conta corrente;
 *  - os juros, multas e tarifas pagos no mês.
 *
 * Puro como o motor: sem React, sem banco, com a data entrando por parâmetro.
 *
 * **Dívida cadastrada depois de existir.** Quem cadastra hoje uma dívida antiga (com parte já paga, ou com a 1ª parcela
 * meses atrás) não pegou dinheiro emprestado hoje. Sem cuidado, a linha da dívida daria um salto no mês do cadastro e a
 * jornada leria "fez dívida nova". Essas dívidas valem, nos meses de antes do cadastro, o primeiro saldo informado (uma linha
 * reta: o app não inventa o que foi pago antes), e o cadastro não conta como dívida nova.
 */
import { caixaDoBanco, mesEfetivo } from './calc'
import { chaveMes } from './cartoes'
import { inicioDaDivida, situacaoDividas } from './dividas'
import { converter, totalConvertido, type Taxas } from './moedas'
import type { MesDaSerie } from './analise'
import type { Divida, FaturaPaga, Lancamento, Meta, Mes, MovimentoMeta, Pagamento, SaldoDivida } from './types'

export interface MesDaTrajetoria {
  ano: number
  mes: number
  /** O mês de hoje, ainda andando. */
  atual: boolean
  /** Renda e gasto do mês (sem empréstimos, devoluções e transferências entre bolsos), como na série da análise. */
  entradas: number
  saidas: number
  sobra: number
  /** O mês é bem registrado e entra nas médias (no mês atual, sempre false). */
  noFluxo: boolean
  /** Teve algum lançamento de renda ou gasto. */
  lancado: boolean
  /** Passado para a caixinha, a poupança ou um investimento, menos o resgatado. */
  guardou: number
  /** Quanto se devia no fim do mês (dívidas suas, fora as em espera); null sem o módulo de dívidas ou sem dívida nenhuma. */
  divida: number | null
  /** Pago das dívidas no mês. */
  pagouDivida: number
  /** Dívida nova no mês: dinheiro emprestado que entrou e dívida que nasceu no mês (não o cadastro de uma antiga). */
  dividaNova: number
  /** As dívidas quitadas no mês (pelo nome). */
  quitou: string[]
  /** Dinheiro guardado no fim do mês (caixinha, reserva, investimentos, outras moedas; sem bancos, o das metas). */
  guardado: number | null
  /** O que estava na conta corrente no fim do mês (null sem bancos informados). */
  naConta: number | null
  /** Juros, multa, IOF e tarifas pagos no mês (lançados ou junto da fatura). */
  jurosPagos: number
}

export interface EntradaTrajetoria {
  hoje: Date
  hojeIso: string
  serie: MesDaSerie[]
  /** Guardado menos resgatado por mês (chave do app: `chaveMes`). */
  guardadoNoMes: Map<number, number>
  /** Lançamentos de renda e gasto da janela (já sem transferências entre bolsos). */
  naJanela: Lancamento[]
  /** Dívidas suas, fora as em espera (vazio sem o módulo). */
  devo: Divida[]
  saldos: SaldoDivida[]
  pagamentos: Pagamento[]
  taxas: Taxas
  meses: Mes[]
  metas: Meta[]
  movimentosMeta: MovimentoMeta[]
  faturasPagas: FaturaPaga[]
  moeda: string
  comBancos: boolean
  comInvestimentos: boolean
  comMoedas: boolean
  comMetas: boolean
  comDividas: boolean
}

const centavos = (n: number) => Math.round(n * 100) / 100
const fimDoMes = (ano: number, mes: number) => `${ano}-${String(mes).padStart(2, '0')}-${String(new Date(ano, mes, 0).getDate()).padStart(2, '0')}`
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
const normal = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
/** O mesmo reconhecimento de juros e tarifas da análise (lib/analise.ts). */
const RE_JUROS = /\bjuros\b|\bmulta\b|\bmora\b|\biof\b|encargo|tarifa|anuidade|cheque especial|rotativo|\binterest\b|late fee|recargo|interes/

/**
 * A dívida já existia antes do primeiro saldo informado? (a 1ª parcela venceu bem antes dele, ou o primeiro saldo é menor
 * que o contrato inteiro: parte já tinha sido paga quando ela entrou no app). Devolve o primeiro saldo e de quando ela vale.
 */
function cadastradaDepois(d: Divida, saldos: SaldoDivida[]): { desde: string | null; valor: number; data: string } | null {
  const data = inicioDaDivida(saldos, d.id)
  if (!data) return null
  const primeiro = saldos.filter((s) => s.divida_id === d.id && s.data === data).sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))[0]
  if (!primeiro || primeiro.saldo <= 0) return null
  const inicioAntes = Boolean(d.inicio && d.inicio < data && diasEntre(d.inicio, data) > 45)
  const vp = d.valor_parcela ?? 0, n = d.total_parcelas ?? 0
  const noMeio = vp > 0 && n > 1 && primeiro.saldo < vp * n - vp * 0.5
  if (!inicioAntes && !noMeio) return null
  return { desde: inicioAntes ? d.inicio! : null, valor: primeiro.saldo, data }
}

export function trajetoriaDe(e: EntradaTrajetoria): MesDaTrajetoria[] {
  const comDividas = e.comDividas && e.devo.length > 0
  const antigas = new Map<string, NonNullable<ReturnType<typeof cadastradaDepois>>>()
  if (comDividas) for (const d of e.devo) { const x = cadastradaDepois(d, e.saldos); if (x) antigas.set(d.id, x) }
  // juros e tarifas: os lançados (fora os juros já lançados junto da fatura) e os pagos com a fatura
  const lancsDeJurosDeFatura = new Set(e.faturasPagas.map((f) => f.juros_lanc_id).filter(Boolean))
  const jurosNoMes = new Map<number, number>()
  for (const l of e.naJanela) {
    // o que foi pago numa dívida (o cheque especial, por exemplo) é a dívida diminuindo, não juros
    if (l.tipo !== 'saida' || l.divida_id || lancsDeJurosDeFatura.has(l.id) || !RE_JUROS.test(normal(l.descricao))) continue
    const k = chaveMes(l.ano, l.mes)
    jurosNoMes.set(k, (jurosNoMes.get(k) ?? 0) + l.valor)
  }
  for (const f of e.faturasPagas) if (f.juros) {
    const k = chaveMes(f.ano, f.mes)
    jurosNoMes.set(k, (jurosNoMes.get(k) ?? 0) + f.juros)
  }
  const naPrincipal = (valor: number, moeda: string) => (moeda === e.moeda ? valor : converter(valor, moeda, e.taxas) ?? 0)
  const lancado = new Set(e.naJanela.map((l) => chaveMes(l.ano, l.mes)))
  const moedaDaMeta = new Map(e.metas.map((m) => [m.id, m.moeda]))
  let jaHouveDivida = false
  // o mês em que a pessoa começou a registrar: a dívida cadastrada nele é a que ela já tinha, não uma dívida nova
  const comeco = Math.min(...lancado, ...e.serie.map((s) => chaveMes(s.ano, s.mes)))

  return e.serie.map((s) => {
    const k = chaveMes(s.ano, s.mes)
    const fim = fimDoMes(s.ano, s.mes)
    const ate = s.atual ? e.hojeIso : fim

    // ----- dívidas -----
    let divida: number | null = null
    let pagouDivida = 0
    let dividaNova = 0
    const quitou: string[] = []
    if (comDividas) {
      const sit = situacaoDividas(e.devo, e.saldos, e.pagamentos, s.ano, s.mes, e.taxas, e.hojeIso).filter((x) => !x.semCotacao)
      const presentes = new Set(sit.map((x) => x.divida.id))
      let total = 0
      for (const x of sit) {
        total += s.atual ? x.restanteHoje : x.restante
        pagouDivida += x.pagoNoMes
        dividaNova += x.aumentoNoMes + (antigas.has(x.divida.id) || k <= comeco ? 0 : x.novaNoMes)
        // quitada neste mês: devia no fim do anterior (ou nasceu neste) e chegou a zero
        if (x.restante <= 0 && (x.restanteAntes ?? x.novaNoMes) > 0) quitou.push(x.original.descricao)
      }
      // a dívida antiga ainda não cadastrada neste mês: vale o primeiro saldo, sem inventar o que foi pago antes
      for (const [id, x] of antigas) {
        if (presentes.has(id) || x.data <= ate) continue
        if (x.desde && x.desde > ate) continue
        total += x.valor
      }
      // nenhuma dívida existia neste mês nem antes: a linha começa quando a primeira aparece (depois, zero é "sem dívidas")
      if (sit.length || total > 0) jaHouveDivida = true
      divida = jaHouveDivida ? centavos(total) : null
    }

    // ----- dinheiro guardado e conta corrente -----
    let guardado: number | null = null
    let naConta: number | null = null
    const ef = mesEfetivo(e.meses, s.ano, s.mes, e.hoje)
    const informado = Object.keys(ef.caixa).some((id) => ['cc', 'caixinha', 'reserva'].some((t) => typeof ef.caixa[id]?.[t as 'cc'] === 'number'))
      || (e.comInvestimentos && ef.investimentos > 0)
    if (informado && (e.comBancos || e.comInvestimentos || e.comMoedas)) {
      const cc = e.comBancos ? Object.values(ef.caixa).reduce((t, b) => t + (b?.cc ?? 0), 0) : 0
      const bancos = e.comBancos ? Object.keys(ef.caixa).reduce((t, id) => t + caixaDoBanco(ef.caixa, id), 0) - cc : 0
      guardado = centavos(Math.max(0, bancos) + (e.comInvestimentos ? Math.max(0, ef.investimentos || 0) : 0) + (e.comMoedas ? totalConvertido(ef.moedas, e.taxas) : 0))
      naConta = e.comBancos && Object.values(ef.caixa).some((b) => typeof b?.cc === 'number') ? centavos(cc) : null
    } else if (e.comMetas && e.metas.length && e.movimentosMeta.some((m) => m.data <= ate)) {
      // o que estava nas metas no fim do mês: os movimentos até ele, cada meta na moeda dela
      const porMeta = new Map<string, number>()
      for (const m of e.movimentosMeta) if (m.data <= ate && moedaDaMeta.has(m.meta_id)) porMeta.set(m.meta_id, (porMeta.get(m.meta_id) ?? 0) + m.valor)
      guardado = centavos([...porMeta].reduce((t, [id, v]) => t + naPrincipal(Math.max(0, v), moedaDaMeta.get(id)!), 0))
    }

    return {
      ano: s.ano, mes: s.mes, atual: s.atual, entradas: s.entradas, saidas: s.saidas, sobra: s.sobra, noFluxo: s.comDados,
      lancado: lancado.has(k), guardou: centavos(e.guardadoNoMes.get(k) ?? 0), divida, pagouDivida: centavos(pagouDivida),
      dividaNova: centavos(dividaNova), quitou, guardado, naConta, jurosPagos: centavos(jurosNoMes.get(k) ?? 0),
    }
  })
}
