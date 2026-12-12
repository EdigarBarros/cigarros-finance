/**
 * O consultor na hora da decisão: o que ele diz ANTES de a pessoa confirmar uma compra parcelada, uma dívida nova, pular uma
 * compra para a próxima fatura, pagar só parte da fatura ou anotar mais uma promessa de pagamento. Puro: recebe a análise
 * (lib/analise.ts) e o que está sendo decidido, e devolve uma frase curta (ou null quando não há nada a dizer).
 *
 * O fato vem sempre; o "chamado" no fim segue a firmeza que a pessoa escolheu (gentil, direto ou sem filtro).
 */
import type { Analise } from './analise'
import { avaliarParcelaNova } from './decisoes/parcelaNova'
import { somaMesesData, type SituacaoDivida } from './dividas'
import { fmtDataCurta, fmtMoeda, fmtValor, MESES_NOME, mesEAno } from './format'
import {
  chaveDaFala, diaDoLanc, ehGasto, ehRenda, ehRendaExtra, escolha, frasesPor, mediana, mesesDaRenda, valorDaCompra, type CaraDaFala,
} from './kairoDiz'
import type { SituacaoMeta } from './metas'
import { chamar, emDiasDeRenda } from './sinais'
import { tx } from './textos'
import type { Lancamento, Pagamento } from './types'

export interface FalaNaHora {
  tom: 'bom' | 'medio' | 'ruim'
  texto: string
  /** A cara do Kairo (sem ela, a do tom). */
  cara?: CaraDaFala
}

/** Juros do rotativo do cartão para a estimativa (os bancos cobram, em média, bem mais de 10% ao mês). */
export const ROTATIVO_MES = 0.12

const chave = (ano: number, mes: number) => ano * 12 + (mes - 1)
const nomeMes = (mes: number) => MESES_NOME[mes - 1].toLowerCase()

/**
 * Uma compra parcelada no cartão (as parcelas que vão ser gravadas) ou uma dívida nova com parcela: quantas parcelas vão
 * estar correndo e quanto do que entra no mês mais pesado já sai para elas, com esta.
 */
export function naHoraDeParcelar(a: Analise, novas: { ano: number; mes: number; valor: number; data?: string }[]): FalaNaHora | null {
  if (novas.length < 2 && !a.compromisso.atrasadas.length) return null
  // além do peso na renda, o calendário: com as parcelas nas datas delas, alguma conta passa a atrasar até o fim do mês que vem?
  const comData = novas.filter((p): p is typeof p & { data: string } => Boolean(p.data))
  const cal = a.entradaDoPlano && comData.length >= 2 ? avaliarParcelaNova(a.entradaDoPlano, comData.map((p) => ({ data: p.data, valor: p.valor }))) : null
  const f = a.firmeza
  const porMes = new Map(a.compromisso.meses.map((m) => [chave(m.ano, m.mes), m.valor]))
  for (const p of novas) {
    const k = chave(p.ano, p.mes)
    if (porMes.has(k)) porMes.set(k, (porMes.get(k) ?? 0) + p.valor)
  }
  // o mês mais pesado dos próximos 6, já com esta compra
  let pior: { ano: number; mes: number; valor: number } | null = null
  for (const m of a.compromisso.meses) {
    const v = porMes.get(chave(m.ano, m.mes)) ?? 0
    if (!pior || v > pior.valor) pior = { ano: m.ano, mes: m.mes, valor: v }
  }
  const n = a.compromisso.parcelasAtivas + (novas.length >= 2 ? 1 : 0)
  const partes: string[] = []
  if (novas.length >= 2) partes.push(n === 1 ? tx('Vai ser sua primeira parcela correndo.') : tx('Vai ser a sua {0}ª parcela correndo ao mesmo tempo.', n))
  const pct = a.renda > 0 && pior ? Math.round((pior.valor / a.renda) * 100) : null
  if (pct !== null && pior && pior.valor > 0) partes.push(tx('Em {0}, {1}% do que entra já sai para parcelas ({2}).', nomeMes(pior.mes), pct, fmtValor(pior.valor)))
  const atrasada = a.compromisso.atrasadas[0]
  if (atrasada) partes.push(tx('Atenção: "{0}" está em atraso ({1}).', atrasada.descricao, fmtValor(atrasada.valor)))
  const fim = a.entradaDoPlano?.fim
  const quebra = Boolean(cal && (cal.novasAtrasadas.length || cal.faltaDepois >= 1))
  if (cal && fim) {
    const outras = cal.novasAtrasadas.filter((x) => x !== tx('Compra nova'))
    if (outras.length) {
      partes.push(outras.length === 1
        ? tx('Pelo seu calendário até {0}, com esta compra {1} atrasa.', fmtDataCurta(fim), outras[0])
        : tx('Pelo seu calendário até {0}, com esta compra {1} atrasam.', fmtDataCurta(fim), outras.slice(0, 2).join(', ')))
    } else if (cal.novasAtrasadas.length) {
      partes.push(tx('Pelo seu calendário até {0}, a fatura com esta parcela não teria dinheiro no vencimento.', fmtDataCurta(fim)))
    } else if (cal.faltaDepois >= 1) {
      partes.push(tx('Pelo que já está marcado, nada atrasa até {0}, mas a compra tira {1} do que precisa sobrar para o essencial depois disso.', fmtDataCurta(fim), fmtValor(cal.faltaDepois)))
    } else if (cal.cabePorMes !== null) {
      partes.push(a.entradaDoPlano?.semComprasFuturasDoCartao
        ? tx('Pelo que já está marcado até {0}, nenhuma conta atrasa com esta compra (caberia até {1} por mês). Isso não conta as compras que você ainda vai fazer no cartão.', fmtDataCurta(fim), fmtValor(cal.cabePorMes))
        : tx('Pelo que já está marcado até {0}, nenhuma conta atrasa com esta compra (caberia até {1} por mês).', fmtDataCurta(fim), fmtValor(cal.cabePorMes)))
    }
  }
  if (!partes.length) return null
  const pesado = (pct ?? 0) >= 30 || Boolean(atrasada) || quebra
  if (pesado) {
    partes.push(chamar(f, tx('Se der para esperar, espere.'), tx('Pense duas vezes: isso sai de um dinheiro que ainda nem chegou.'), tx('Sério que vai parcelar mais? Segura essa.')))
  }
  return { tom: atrasada || (pct ?? 0) >= 50 || Boolean(cal?.novasAtrasadas.length) ? 'ruim' : pesado ? 'medio' : 'bom', texto: partes.join(' ') }
}

/** Uma dívida nova (empréstimo, acordo, crédito de loja): o que já está aberto e o peso nos próximos meses. */
export function naHoraDaDividaNova(a: Analise, parcela: number | null, parcelas: number | null, primeira: string | null): FalaNaHora | null {
  const novas = parcela && parcelas && parcelas > 1 && primeira
    ? Array.from({ length: Math.min(parcelas, 6) }, (_, i) => {
      const k = chave(Number(primeira.slice(0, 4)), Number(primeira.slice(5, 7))) + i
      return { ano: Math.floor(k / 12), mes: (k % 12) + 1, valor: parcela, data: somaMesesData(primeira, i) }
    })
    : []
  const total = a.dividas?.total ?? 0
  const fala = naHoraDeParcelar(a, novas.length >= 2 ? novas : [])
  const antes = total > 0 ? tx('Você já deve {0} em outras dívidas.', fmtValor(total)) : null
  if (!fala && !antes) return null
  return { tom: fala?.tom ?? 'medio', texto: [antes, fala?.texto].filter(Boolean).join(' ') }
}

/** Pular compras para a fatura seguinte: quanto a próxima fatura já nasce mais pesada, traduzido. */
export function naHoraDePular(a: Analise, total: number, nomeProx: string, jaPuladas: number): FalaNaHora | null {
  if (!(total > 0)) return null
  const dias = emDiasDeRenda(total, a.renda)
  const partes = [dias
    ? tx('A fatura de {0} já nasce {1} mais pesada ({2}).', nomeProx, fmtValor(total), dias)
    : tx('A fatura de {0} já nasce {1} mais pesada.', nomeProx, fmtValor(total))]
  if (jaPuladas > 0) partes.push(jaPuladas === 1 ? tx('Já tem 1 compra empurrada desta fatura.') : tx('Já são {0} compras empurradas desta fatura.', jaPuladas))
  partes.push(chamar(a.firmeza, tx('Vale separar esse valor desde já.'), tx('Separe esse dinheiro agora, senão ele some até lá.'), tx('Empurrar conta não paga conta.')))
  return { tom: jaPuladas > 0 ? 'ruim' : 'medio', texto: partes.join(' ') }
}

/** Pagar só parte da fatura: o resto entra no rotativo. Quanto isso custa, mais ou menos, em 30 dias. */
export function naHoraDePagarParte(a: Analise, resta: number): FalaNaHora | null {
  if (!(resta > 0)) return null
  const custo = Math.round(resta * ROTATIVO_MES * 100) / 100
  return {
    tom: 'ruim',
    texto: `${tx('Os {0} que ficam costumam entrar no rotativo, o juro mais caro do cartão: uns {1} em 30 dias.', fmtValor(resta), fmtValor(custo))} ${chamar(a.firmeza,
      tx('Se não der para pagar tudo, parcelar a fatura costuma sair mais barato.'),
      tx('Se não der para pagar tudo, parcele a fatura: sai mais barato que o rotativo.'),
      tx('Rotativo é o pior negócio do país. Parcela a fatura se não der para pagar inteira.'))}`,
  }
}

/**
 * Mais uma promessa de pagamento: como foram as anteriores ("Já é a 5ª promessa. Só acredito quando cair."). `semente`
 * escolhe entre os jeitos de dizer (a mesma enquanto o formulário está aberto).
 */
export function naHoraDaPromessa(a: Analise, anteriores: { cumpridas: number; falhas: number }, recebe: boolean, semente = 0): FalaNaHora | null {
  const total = anteriores.cumpridas + anteriores.falhas
  if (total < 1 || anteriores.falhas < 1) return null
  const n = total + 1
  if (recebe) {
    const fato = total === 1 ? tx('A promessa anterior não foi cumprida.')
      : anteriores.cumpridas === 0 ? tx('Nenhuma das {0} promessas anteriores foi cumprida.', total)
        : anteriores.cumpridas === 1 ? tx('Das {0} promessas anteriores, só 1 foi cumprida.', total)
          : tx('Das {0} promessas anteriores, {1} foram cumpridas.', total, anteriores.cumpridas)
    const fatos = n >= 3
      ? [fato, tx('Já é a {0}ª promessa.', n), anteriores.falhas === 1 ? tx('Já é a {0}ª promessa, e uma já falhou.', n) : tx('Já é a {0}ª promessa, e {1} não foram cumpridas.', n, anteriores.falhas)]
      : [fato]
    const fecho = escolha(frasesPor(a.firmeza,
      [],
      [tx('Talvez um valor menor ajude.'), tx('Combinar um valor menor pode ajudar a cumprir.')],
      [tx('Só acredito quando cair na conta.'), tx('Só acredito quando cair.'), tx('Promessa não paga boleto.')],
    ).concat(a.firmeza === 'direto' ? [tx('Não conte com esse dinheiro até ele cair.'), tx('Eu anoto, mas não conto com ele no plano.')] : []), semente)
    return { tom: 'medio', cara: n >= 3 ? 'desconfiado' : 'pensando', texto: `${escolha(fatos, semente + 1)} ${fecho}` }
  }
  return {
    tom: anteriores.falhas >= 2 ? 'ruim' : 'medio',
    cara: anteriores.falhas >= 2 ? 'preocupado' : 'pensando',
    texto: `${anteriores.falhas === 1 ? tx('Uma data anterior não foi cumprida.') : tx('{0} datas anteriores não foram cumpridas.', anteriores.falhas)} ${chamar(a.firmeza,
      tx('Escolha uma data que dê mesmo, nem que seja mais longe.'),
      tx('Escolha uma data que você consegue cumprir. Cada remarcada soma juros.'),
      tx('Promessa que não se cumpre vira juros. Escolhe uma data de verdade.'))}`,
  }
}

// ---------- o Kairo enquanto a pessoa lança ----------

/** O que está sendo lançado, como o formulário tem agora. */
export interface RascunhoDoLancamento {
  tipo: 'entrada' | 'saida'
  /** Na moeda principal; a compra parcelada vem com o valor inteiro. */
  valor: number
  descricao: string
  /** AAAA-MM-DD (do pagamento; da compra, no cartão). */
  data: string
  categoriaId?: string
  categoriaNome?: string
  noCartao?: boolean
  vezes?: number
  dividaId?: string
  /** É a baixa de uma conta do mês (aluguel, luz): uma por mês, não vale contar como "de novo". */
  contaFixa?: boolean
}

export interface ContextoDoLancamento {
  a: Analise
  hojeIso: string
  /** Os lançamentos que a análise lê (12 meses fechados e o atual), com as compras no cartão. */
  lancs: Lancamento[]
  nomeCategoria?: (l: Lancamento) => string
  /** As dívidas como estão no mês (as suas e o que te devem). */
  dividas?: SituacaoDivida[]
  pagamentos?: Pagamento[]
  /** Escolhe o jeito de dizer: a mesma enquanto o formulário está aberto, para a frase não trocar a cada tecla. */
  semente: number
}

interface Candidata { peso: number; tom: FalaNaHora['tom']; cara: CaraDaFala; frases: string[] }

/**
 * O Kairo comenta o lançamento antes de salvar: a 6ª vez de iFood no mês, o mercado que veio o dobro do costume, o maior gasto
 * do ano, o limite de hoje que estoura, a categoria que passa da média, o mês que vira para o vermelho; na entrada, a renda
 * extra do ano e o que veio acima do normal; no pagamento de dívida, quantas parcelas faltam depois deste (ou que ela acaba).
 * Diz uma coisa só, a que mais vale. Ao editar, fica quieto.
 */
export function naHoraDoLancamento(c: ContextoDoLancamento, r: RascunhoDoLancamento): FalaNaHora | null {
  if (!(r.valor > 0) || !r.data) return null
  const { a } = c
  const f = a.firmeza
  const cands: Candidata[] = []
  const nome = r.descricao.trim()
  const k = chaveDaFala(nome)

  // ----- dívida: o que falta depois deste pagamento -----
  if (r.dividaId) {
    const s = c.dividas?.find((x) => x.divida.id === r.dividaId)
    if (s) {
      const recebe = s.divida.sentido === 'me_devem'
      const quem = s.divida.pessoa?.trim() || s.divida.descricao
      const reduz = recebe ? r.tipo === 'entrada' : r.tipo === 'saida'
      const depois = Math.round((s.restante - r.valor) * 100) / 100
      if (reduz && s.restante > 0.009) {
        if (depois <= 0.5) {
          cands.push({ peso: 90, tom: 'bom', cara: 'comemorando', frases: recebe
            ? [tx('Com isso, {0} acerta tudo com você. 🎉', quem), tx('{0} quita o que devia com este. 🎉', quem)]
            : [tx('Com este pagamento, {0} acaba! 🎉', s.divida.descricao), tx('{0} quitada com este pagamento. Que dia! 🎉', s.divida.descricao)] })
        } else if (!recebe) {
          const parcela = s.divida.valor_parcela ?? 0
          const n = parcela > 0 ? Math.ceil(depois / parcela - 0.01) : 0
          cands.push({ peso: 60, tom: 'bom', cara: n === 1 ? 'comemorando' : 'feliz', frases: n === 1
            ? [tx('Depois deste, falta só 1 parcela de {0}.', s.divida.descricao)]
            : n > 1 && n <= 120 ? frasesPor(f, [tx('Depois deste, faltam {0} parcelas de {1}.', n, s.divida.descricao), tx('Menos uma: {0} parcelas para {1} acabar.', n, s.divida.descricao)], [], [tx('Menos uma. Faltam {0} para dar tchau a {1}.', n, s.divida.descricao)])
              : [tx('Depois deste, ainda faltam {0} de {1}.', fmtValor(depois), s.divida.descricao)] })
        } else {
          const ps = s.divida.promessas?.length ?? 0
          cands.push({ peso: 60, tom: 'bom', cara: ps >= 3 ? 'surpreso' : 'feliz', frases: ps >= 3
            ? [tx('Depois de {0} promessas, caiu! Ainda faltam {1}.', ps, fmtValor(depois)), tx('Olha só: depois de {0} promessas, {1} pagou. Faltam {2}.', ps, quem, fmtValor(depois))]
            : [tx('Anotado: {0} pagou. Ainda faltam {1}.', quem, fmtValor(depois))] })
        }
      } else if (!recebe && r.tipo === 'entrada') {
        cands.push({ peso: 55, tom: 'medio', cara: 'preocupado', frases: frasesPor(f,
          [tx('Mais {0} emprestados em {1}: a dívida vai a {2}.', fmtValor(r.valor), s.divida.descricao, fmtValor(s.restante + r.valor))],
          [], [tx('Mais {0} em {1}. Dívida para pagar dívida não fecha a conta.', fmtValor(r.valor), s.divida.descricao)]) })
      }
    }
    return melhor(cands, c.semente)
  }

  const mesR = r.data.slice(0, 7)
  const doMesDeHoje = mesR === c.hojeIso.slice(0, 7)

  if (r.tipo === 'saida') {
    const iguais = k ? c.lancs.filter((l) => ehGasto(l) && chaveDaFala(l.descricao) === k) : []
    // ----- de novo: a enésima vez no mês -----
    const noMes = iguais.filter((l) => diaDoLanc(l).slice(0, 7) === mesR)
    const n = noMes.length + 1
    if (k && n >= 3 && !r.contaFixa) {
      const total = noMes.reduce((t, l) => t + valorDaCompra(l), 0) + r.valor
      cands.push({ peso: 40 + Math.min(n, 12) * 4, tom: n >= 5 ? 'medio' : 'bom', cara: n >= 5 ? 'desconfiado' : 'curioso', frases: frasesPor(f,
        [tx('{0} pela {1}ª vez este mês. Já são {2}.', nome, n, fmtValor(total)), tx('{0}ª vez de {1} no mês: {2} ao todo.', n, nome, fmtValor(total))],
        [tx('{0} pela {1}ª vez este mês ({2}). Só para você saber.', nome, n, fmtValor(total))],
        n >= 5 ? [tx('{0}ª vez de {1} este mês. Tá virando sócio?', n, nome), tx('{0} de novo? É a {1}ª vez no mês. Já são {2}.', nome, n, fmtValor(total))] : []) })
    }
    // ----- o costume dessa descrição -----
    const antes = [...iguais].sort((x, y) => diaDoLanc(y).localeCompare(diaDoLanc(x))).slice(0, 8).map(valorDaCompra)
    if (antes.length >= 3) {
      const med = mediana(antes)
      if (r.valor >= med * 1.6 && r.valor - med >= 20) {
        cands.push({ peso: 62, tom: 'medio', cara: 'surpreso', frases: frasesPor(f,
          [tx('{0} costuma sair uns {1}. Este está {2} acima.', nome, fmtValor(med), fmtValor(r.valor - med)), tx('Mais caro que o costume: {0} sai uns {1}.', nome, fmtValor(med))],
          [], [tx('{0} por {1}? Costuma ser {2}. Inflação ou exagero?', nome, fmtValor(r.valor), fmtValor(med))]) })
      } else if (r.valor <= med * 0.7 && med - r.valor >= 10) {
        cands.push({ peso: 42, tom: 'bom', cara: 'feliz', frases: [tx('{0} saiu {1} mais barato que o costume. Boa.', nome, fmtValor(med - r.valor)), tx('Abaixo do costume: {0} costuma sair {1}.', nome, fmtValor(med))] })
      }
    }
    // ----- o maior do ano / do mês -----
    const gastos = c.lancs.filter((l) => ehGasto(l))
    const doAno = gastos.filter((l) => diaDoLanc(l).slice(0, 4) === r.data.slice(0, 4))
    const doMes = doAno.filter((l) => diaDoLanc(l).slice(0, 7) === mesR)
    const maxAno = Math.max(0, ...doAno.map(valorDaCompra))
    const maxMes = Math.max(0, ...doMes.map(valorDaCompra))
    if (doAno.length >= 20 && r.valor > maxAno && r.valor >= Math.max(200, a.renda * 0.1)) {
      cands.push({ peso: 56, tom: 'medio', cara: 'surpreso', frases: frasesPor(f,
        [tx('Vai ser o maior gasto do ano até agora.'), tx('Nada saiu tão grande este ano. Vale a pena mesmo?')],
        [tx('Vai ser o maior gasto do ano. Se foi planejado, tudo certo.')],
        [tx('Maior gasto do ano. Espero que seja coisa boa!')]) })
    } else if (doMes.length >= 5 && r.valor > maxMes && r.valor >= Math.max(80, a.renda * 0.04)) {
      cands.push({ peso: 34, tom: 'bom', cara: 'curioso', frases: [tx('Vai ser o maior gasto do mês.'), tx('Este passa a ser o maior gasto do mês.')] })
    }
    // ----- o limite de hoje -----
    const h = a.plano?.hoje
    if (r.data === c.hojeIso && h && h.pode > 0 && h.gastou <= h.pode && h.gastou + r.valor > h.pode) {
      cands.push({ peso: 58, tom: 'medio', cara: 'preocupado', frases: frasesPor(f,
        [tx('Com este, hoje passa do que dava para gastar ({0}).', fmtValor(h.pode)), tx('O limite de hoje era {0}. Este passa dele.', fmtValor(h.pode))],
        [], [tx('Hoje dava {0}. Este estoura. Tem certeza?', fmtValor(h.pode))]) })
    }
    // ----- a categoria que passa da média -----
    const cat = r.categoriaId ? a.categorias.find((x) => x.id === r.categoriaId) : undefined
    if (cat && doMesDeHoje && cat.media > 0 && cat.atual <= cat.media && cat.atual + r.valor > cat.media) {
      cands.push({ peso: 52, tom: 'medio', cara: 'pensando', frases: [tx('Com este, {0} passa da média do mês ({1}).', cat.nome, fmtValor(cat.media)), tx('{0} chega a {1} com este, acima do seu normal ({2}).', cat.nome, fmtValor(cat.atual + r.valor), fmtValor(cat.media))] })
    }
    // ----- o mês que vira -----
    const res = a.mes?.resultadoPrevisto
    if (res !== undefined && doMesDeHoje && !r.contaFixa && res >= 0 && res - r.valor < 0 && r.valor >= 50) {
      cands.push({ peso: 66, tom: 'ruim', cara: 'preocupado', frases: frasesPor(f,
        [tx('Com esta saída, o mês pode fechar no vermelho.'), tx('Este gasto vira o mês: a previsão passa a ser de faltar {0}.', fmtValor(r.valor - res))],
        [tx('Com este, o mês pode ficar um pouco no vermelho ({0}).', fmtValor(r.valor - res))],
        [tx('Com esse, o mês vai para o vermelho. Segura essa.')]) })
    }
    return melhor(cands, c.semente)
  }

  // ----- entrada -----
  const mesesDeCada = mesesDaRenda(c.lancs)
  const nomeCat = r.categoriaNome ?? ''
  const extra = ehRendaExtra({ descricao: nome, tipo: 'entrada' }, nomeCat, k ? (mesesDeCada.get(k) ?? 0) + 1 : 0)
  const rendas = c.lancs.filter((l) => ehRenda(l))
  if (extra && nome) {
    const extrasDoAno = rendas.filter((l) => diaDoLanc(l).slice(0, 4) === r.data.slice(0, 4)
      && ehRendaExtra(l, c.nomeCategoria?.(l) ?? '', mesesDeCada.get(chaveDaFala(l.descricao)) ?? 0))
    const n = extrasDoAno.length + 1
    const total = extrasDoAno.reduce((t, l) => t + l.valor, 0) + r.valor
    cands.push({ peso: 50, tom: 'bom', cara: 'comemorando', frases: n === 1
      ? [tx('Primeira renda extra do ano. Bom começo! 🎉')]
      : frasesPor(f, [tx('{0}ª renda extra do ano. Já são {1} por fora.', n, fmtValor(total)), tx('Mais uma por fora: {0} em renda extra este ano.', fmtValor(total))],
        [], [tx('{0}ª renda extra do ano: {1} por fora. Tá voando!', n, fmtValor(total))]) })
    const res = a.mes?.resultadoPrevisto
    if (res !== undefined && doMesDeHoje && res < 0 && res + r.valor >= 0) {
      cands.push({ peso: 64, tom: 'bom', cara: 'comemorando', frases: [tx('Chegou na hora: com esta, o mês volta para o azul.'), tx('Esta entrada tira o mês do vermelho.')] })
    }
  }
  const iguais = k ? rendas.filter((l) => chaveDaFala(l.descricao) === k).sort((x, y) => diaDoLanc(y).localeCompare(diaDoLanc(x))).slice(0, 6).map((l) => l.valor) : []
  if (iguais.length >= 3) {
    const med = mediana(iguais)
    if (r.valor >= med * 1.15 && r.valor - med >= 30) {
      cands.push({ peso: 48, tom: 'bom', cara: 'feliz', frases: frasesPor(f,
        [tx('Veio {0} a mais que o normal. Que tal guardar a diferença?', fmtValor(r.valor - med)), tx('{0} acima do costume. Essa diferença pode ir direto para uma meta.', fmtValor(r.valor - med))],
        [], [tx('{0} a mais que o normal. Não vai torrar tudo, hein?', fmtValor(r.valor - med))]) })
    } else if (r.valor <= med * 0.85 && med - r.valor >= 30) {
      cands.push({ peso: 46, tom: 'medio', cara: 'curioso', frases: [tx('Veio {0} a menos que o normal. Vale conferir se está certo.', fmtValor(med - r.valor))] })
    }
  }
  if (doMesDeHoje && !rendas.some((l) => diaDoLanc(l).slice(0, 7) === mesR)) {
    cands.push({ peso: 20, tom: 'bom', cara: 'feliz', frases: [tx('Primeira entrada do mês. Agora é fazer render.'), tx('Abrindo o mês com o pé direito.')] })
  }
  return melhor(cands, c.semente)
}

const melhor = (cands: Candidata[], semente: number): FalaNaHora | null => {
  const x = [...cands].sort((p, q) => q.peso - p.peso)[0]
  return x ? { tom: x.tom, cara: x.cara, texto: escolha(x.frases, semente) } : null
}

/**
 * Guardar ou retirar dinheiro de uma meta: quanto falta depois deste, quando chega no ritmo de agora, o maior depósito que
 * ela já recebeu; ao retirar, quantas retiradas no último ano e quanto isso atrasa a meta.
 */
export function naHoraDaMeta(a: Pick<Analise, 'firmeza'>, s: SituacaoMeta, valor: number, retirar: boolean, hojeIso: string, semente = 0): FalaNaHora | null {
  if (!(valor > 0)) return null
  const f = a.firmeza
  const { meta } = s
  const m = (n: number) => fmtMoeda(n, meta.moeda)
  if (!retirar) {
    if (s.batida) return null
    const depois = s.guardado + valor
    if (depois >= meta.alvo - 0.005) {
      return { tom: 'bom', cara: 'comemorando', texto: escolha([tx('Com isso, {0} está batida! 🎉', meta.nome), tx('{0} completa! Pode comemorar. 🎉', meta.nome)], semente) }
    }
    const depositos = s.movimentos.filter((x) => x.valor > 0).map((x) => x.valor)
    if (depositos.length >= 2 && valor > Math.max(...depositos)) {
      return { tom: 'bom', cara: 'surpreso', texto: escolha([tx('É o maior depósito que {0} já recebeu.', meta.nome), tx('Recorde: nunca entrou tanto de uma vez em {0}.', meta.nome)], semente) }
    }
    const falta = meta.alvo - depois
    const frases = [tx('Depois deste, faltam {0} para {1}.', m(falta), meta.nome), tx('{0} fica {1}% cheia com este.', meta.nome, Math.round((depois / meta.alvo) * 100))]
    if (s.ritmo && s.ritmo > 0) {
      const ag = Number(hojeIso.slice(0, 4)) * 12 + Number(hojeIso.slice(5, 7)) - 1 + Math.ceil(falta / s.ritmo - 0.0001)
      frases.push(tx('Depois deste, no seu ritmo, {0} chega em {1}.', meta.nome, mesEAno(Math.floor(ag / 12), (ag % 12) + 1)))
    }
    return { tom: 'bom', cara: 'feliz', texto: escolha(frases, semente) }
  }
  const umAno = `${Number(hojeIso.slice(0, 4)) - 1}${hojeIso.slice(4)}`
  const retiradas = s.movimentos.filter((x) => x.valor < 0 && x.data > umAno).length + 1
  const fecho = escolha(frasesPor(f, [tx('Tente devolver assim que der.')], [tx('Imprevisto acontece. Depois a gente repõe.')], [tx('Meta não é caixa eletrônico, hein?')]), semente)
  if (s.guardado - valor <= 0.005) return { tom: 'medio', cara: 'preocupado', texto: `${tx('Assim {0} volta a zero.', meta.nome)} ${fecho}` }
  if (retiradas >= 2) return { tom: 'medio', cara: 'desconfiado', texto: `${tx('{0}ª retirada de {1} em um ano.', retiradas, meta.nome)} ${fecho}` }
  const meses = s.ritmo && s.ritmo > 0 ? Math.round(valor / s.ritmo) : 0
  if (meses >= 1) return { tom: 'medio', cara: 'pensando', texto: meses === 1 ? tx('Retirar isso atrasa {0} em cerca de um mês.', meta.nome) : tx('Retirar isso atrasa {0} em uns {1} meses.', meta.nome, meses) }
  return null
}
