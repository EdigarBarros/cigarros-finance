/**
 * O que o Kairo comenta sozinho em cada tela: o "toque" de quem está de olho nos seus números, como o "já é a quinta
 * promessa, só acredito quando cair" das dívidas. Puro como o motor: recebe a análise (lib/analise.ts) e os dados que já estão
 * na tela e devolve frases curtas, cada uma com o tom, a cara do Kairo e o quanto vale dizer agora.
 *
 * Três ideias para ele não virar disco arranhado:
 * - **Muitos assuntos**: cada tela tem os seus (Lançamentos: o que se repete, o maior gasto, a categoria que passou da média;
 *   Dívidas: promessas, a parcela que acaba, os juros do mês; Metas: a que está perto, a que parou; …) e há assuntos gerais
 *   para qualquer tela. Só entra o que os números sustentam: nada inventado, nada de "você deveria" sem um fato.
 * - **Vários jeitos de dizer**: cada assunto tem 2 a 4 frases, e a firmeza que a pessoa escolheu (gentil, direto, sem filtro)
 *   acrescenta as suas. A cada vez que o mesmo assunto volta, sai a frase seguinte.
 * - **Memória**: o que ele já disse fica guardado no aparelho (`MemoriaDoKairo`); o mesmo assunto só volta depois de
 *   `ESPERA_DIAS`, e quando tudo já foi dito ele escolhe o mais antigo.
 *
 * Ele não calcula regra financeira nova: só lê o que a análise, a trajetória e as dívidas já sabem e conta do jeito dele.
 */
import type { Analise } from './analise'
import type { SituacaoConta } from './contasFixas'
import { promessasDe, type SituacaoDivida } from './dividas'
import { fmtDataCurta, fmtMoeda, fmtValor, LOCAL_DAS_DATAS, MESES_NOME, mesEAno, noMeioDaFrase } from './format'
import { emDiasDeRenda, type Firmeza } from './sinais'
import { tx } from './textos'
import type { Lancamento, Meta, MovimentoMeta, Pagamento } from './types'

/** A cara do Kairo numa fala (todas existem em components/Kairo.tsx). */
export type CaraDaFala = 'calmo' | 'feliz' | 'preocupado' | 'pensando' | 'comemorando' | 'surpreso' | 'piscadela' | 'curioso' | 'desconfiado'

export interface Comentario {
  /** Estável e sem número: o mesmo assunto tem sempre o mesmo id ("lanc:repete:ifood"). */
  id: string
  tom: 'bom' | 'medio' | 'ruim' | 'info'
  cara: CaraDaFala
  /** 0 a 100: quanto vale dizer isso agora. */
  peso: number
  /** As frases possíveis (já no idioma e com os números); a escolhida depende de quantas vezes o assunto já foi dito. */
  frases: string[]
}

/** O que foi dito: por assunto, o último dia (AAAA-MM-DD) e quantas vezes. Fica no aparelho (localStorage). */
export type MemoriaDoKairo = Record<string, { em: string; n: number }>

/** O mesmo assunto só volta depois de tantos dias. */
export const ESPERA_DIAS = 3
/** A memória não cresce sem fim: assuntos parados há mais de 45 dias saem. */
const ESQUECE_DIAS = 45

export interface EntradaKairoDiz {
  a: Analise
  hojeIso: string
  /** Lançamentos da janela da análise (os 12 meses fechados e o atual). */
  lancs: Lancamento[]
  /** Nome da categoria do lançamento ('' sem categoria). */
  nomeCategoria?: (l: Lancamento) => string
  /** Dívidas suas e o que te devem, como estão no mês de hoje (para promessas e a parcela que acaba). */
  devo?: SituacaoDivida[]
  meDevem?: SituacaoDivida[]
  pagamentos?: Pagamento[]
  metas?: Meta[]
  movimentosMeta?: MovimentoMeta[]
  /** As contas do mês de hoje (com a baixa de cada uma). */
  contas?: SituacaoConta[]
  /** A análise do ano está pronta (lib/analiseDoAno.ts): o ano dela. */
  anoPronto?: number | null
}

// ---------- apoio ----------

const normal = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
/** A mesma chave de descrição da análise: "Netflix.com 12/05" e "NETFLIX" viram a mesma coisa. */
export const chaveDaFala = (s: string) => normal(s).replace(/\d+\s*\/\s*\d+/g, ' ').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
const dois = (n: number) => String(n).padStart(2, '0')
const utc = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)))
export const diasEntre = (de: string, ate: string) => Math.round((utc(ate) - utc(de)) / 86400000)
const soma = (xs: number[]) => xs.reduce((t, x) => t + x, 0)
export const mediana = (xs: number[]) => {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const pct = (f: number) => Math.round(Math.abs(f) * 100)
/** O dia em que a coisa aconteceu: a compra no cartão vale no dia da compra, não no vencimento da fatura. */
export const diaDoLanc = (l: Lancamento) => l.data_compra ?? l.data ?? `${l.ano}-${dois(l.mes)}-01`
/** Dinheiro que vai para o seu guardado ou volta dele não é renda nem gasto. */
const RE_BOLSO = /resgat|caixinha|cofrinho|poupanca|reserva|aplicac|investi|transfer.*(minha|propria|entre)|guardar|guardad/
/** Renda que não é salário: o que se faz por fora. */
export const RE_EXTRA = /\b(extras?|freelas?|freelance|free lance|bicos?|vendas?|vendi|comissao|comissoes|gorjetas?|uber|ifood|entregas?|aulas?|consultoria|servicos?|jobs?|trampos?|renda variavel|side|tips?|commissions?|propinas?|changas?)\b/
export const RE_SALARIO = /salari|ordenado|pro ?labore|holerite|\bbeneficio|aposentad|pensao|\binss\b|\bbolsa\b|salary|paycheck|\bwages?\b|sueldo|nomina/

/**
 * A entrada é renda extra (o que se faz por fora)? Pelo nome dela ou da categoria ("Freela", "Renda extra", "Venda"); sem
 * pista no nome, a que não se repete: aparece em menos de 3 dos meses (salário e aluguel recebido aparecem quase todo mês).
 */
export function ehRendaExtra(l: Pick<Lancamento, 'descricao' | 'tipo'>, nomeCategoria: string, mesesComEssa: number): boolean {
  if (l.tipo !== 'entrada') return false
  const texto = normal(`${l.descricao} ${nomeCategoria}`)
  if (RE_SALARIO.test(texto)) return false
  if (RE_EXTRA.test(texto)) return true
  return mesesComEssa < 3
}

/** Em quantos meses diferentes cada descrição de renda aparece (pela chave da descrição). */
export function mesesDaRenda(lancs: Lancamento[]): Map<string, number> {
  const meses = new Map<string, Set<string>>()
  for (const l of lancs) {
    if (!ehRenda(l)) continue
    const k = chaveDaFala(l.descricao)
    if (!meses.has(k)) meses.set(k, new Set())
    meses.get(k)!.add(diaDoLanc(l).slice(0, 7))
  }
  return new Map([...meses].map(([k, v]) => [k, v.size]))
}

/** Gasto do dia a dia (para contar o que se repete): sem guardar, sem dívida, sem o que outra pessoa paga e cada compra uma vez. */
export const ehGasto = (l: Lancamento) => l.tipo === 'saida' && l.valor > 0 && !l.guardado_banco_id && !l.divida_id && !l.pago_por
  && (!l.compra_id || (l.parcela ?? 1) === 1) && !RE_BOLSO.test(normal(l.descricao))
/** Entrada que é renda (sem empréstimo, sem dinheiro voltando do guardado). */
export const ehRenda = (l: Lancamento) => l.tipo === 'entrada' && l.valor > 0 && !l.guardado_banco_id && !l.divida_id && !RE_BOLSO.test(normal(l.descricao))
/** O valor da compra inteira (no cartão, todas as parcelas). */
export const valorDaCompra = (l: Lancamento) => (l.compra_id && (l.parcelas ?? 1) > 1 ? Math.round(l.valor * (l.parcelas ?? 1) * 100) / 100 : l.valor)

/** Um número estável para um texto (FNV-1a): a mesma conta e o mesmo dia dão a mesma semente. */
export function sementeDe(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}

/** Escolhe sempre a mesma opção para a mesma semente (n inteiro qualquer). */
export function escolha<T>(xs: readonly T[], semente: number): T {
  return xs[((Math.floor(semente) % xs.length) + xs.length) % xs.length]
}

/** As frases de um assunto: as de todos e as da firmeza escolhida. */
export function frasesPor(f: Firmeza, todos: string[], gentil: string[] = [], semFiltro: string[] = []): string[] {
  return f === 'gentil' ? [...todos, ...gentil] : f === 'sem-filtro' ? [...todos, ...semFiltro] : todos
}

/** O nome do dia da semana (0 = domingo), no idioma das datas. */
export function nomeDoDia(dia: number) {
  // 4 de janeiro de 2026 foi um domingo
  return new Intl.DateTimeFormat(LOCAL_DAS_DATAS, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 4 + dia)))
}
const diaDaSemana = (iso: string) => new Date(utc(iso)).getUTCDay()

/** O dia da semana em que mais sai dinheiro no dia a dia (últimos 90 dias), quando ele se destaca. */
export function diaMaisCaro(lancs: Lancamento[], hojeIso: string): { dia: number; fracao: number } | null {
  const porDia = Array(7).fill(0) as number[]
  let total = 0
  for (const l of lancs) {
    if (!ehGasto(l) || l.conta_fixa_id) continue
    const d = diaDoLanc(l)
    const dist = diasEntre(d, hojeIso)
    if (dist < 0 || dist > 90) continue
    porDia[diaDaSemana(d)] += valorDaCompra(l)
    total += valorDaCompra(l)
  }
  if (total <= 0) return null
  const dia = porDia.indexOf(Math.max(...porDia))
  const fracao = porDia[dia] / total
  // um dia "se destaca" quando leva bem mais que 1/7 do que sai
  return fracao >= 0.22 ? { dia, fracao } : null
}

// ---------- os assuntos de cada tela ----------

type Detector = (e: EntradaKairoDiz) => Comentario[]

/** O que vale para qualquer tela (na Início, com peso cheio; nas outras, como reserva). */
const gerais: Detector = (e) => {
  const { a, hojeIso } = e
  const f = a.firmeza
  const out: Comentario[] = []
  const h = a.plano?.hoje
  if (h && h.pode > 0) {
    if (h.gastou > h.pode + 0.5) {
      out.push({ id: 'geral:hoje-passou', tom: 'ruim', cara: 'preocupado', peso: 68, frases: frasesPor(f,
        [tx('Hoje já saiu {0}, e o combinado era {1}.', fmtValor(h.gastou), fmtValor(h.pode)), tx('Passou do limite de hoje: {0} de {1}.', fmtValor(h.gastou), fmtValor(h.pode))],
        [tx('Hoje passou um pouco do combinado ({0}). Amanhã a gente compensa.', fmtValor(h.pode))],
        [tx('O limite de hoje era {0}. Já foi {1}. Cartão na gaveta.', fmtValor(h.pode), fmtValor(h.gastou))]) })
    } else {
      out.push({ id: 'geral:hoje-pode', tom: 'info', cara: 'piscadela', peso: 38, frases: frasesPor(f,
        [tx('Hoje dá para gastar {0} sem atrapalhar o mês.', fmtValor(Math.max(0, h.pode - h.gastou))), tx('Seu limite de hoje: {0}. O resto do mês agradece.', fmtValor(Math.max(0, h.pode - h.gastou)))],
        [tx('Hoje ainda cabem {0}, com calma.', fmtValor(Math.max(0, h.pode - h.gastou)))],
        [tx('Hoje: {0}. Nem um centavo a mais, combinado?', fmtValor(Math.max(0, h.pode - h.gastou)))]) })
    }
  }
  const prox = a.agenda?.proximaEntrada
  if (prox && prox.valor > 0) {
    const d = diasEntre(hojeIso, prox.data)
    if (d >= 0 && d <= 20) {
      out.push({ id: 'geral:proxima-entrada', tom: 'info', cara: 'calmo', peso: 34, frases: d === 0
        ? [tx('{0} está marcado para hoje. Já caiu?', prox.descricao), tx('Hoje é dia de {0} cair.', prox.descricao)]
        : d === 1 ? [tx('Amanhã cai {0}.', prox.descricao), tx('Falta 1 dia para {0}.', prox.descricao)]
          : [tx('Faltam {0} dias para {1} cair.', d, prox.descricao), tx('{0} cai em {1} dias. Até lá, devagar.', prox.descricao, d)] })
    }
  }
  const m = a.mes
  if (m && m.ateHojeNormal !== null && m.ateHojeNormal > 0 && m.dia >= 5) {
    const dif = (m.saiuAteAgora - m.ateHojeNormal) / m.ateHojeNormal
    if (dif <= -0.1) {
      out.push({ id: 'geral:ritmo-menos', tom: 'bom', cara: 'feliz', peso: 52, frases: frasesPor(f,
        [tx('Até hoje saiu {0}% menos que o normal para esta altura do mês.', pct(dif)), tx('O mês está mais leve: {0}% abaixo do seu normal até aqui.', pct(dif))],
        [], [tx('{0}% abaixo do normal. Quem é você e o que fez com a pessoa de sempre?', pct(dif))]) })
    } else if (dif >= 0.12) {
      out.push({ id: 'geral:ritmo-mais', tom: 'medio', cara: 'surpreso', peso: 56, frases: frasesPor(f,
        [tx('Até hoje saiu {0}% mais que o normal para esta altura do mês.', pct(dif)), tx('O mês está correndo: {0}% acima do seu normal até aqui.', pct(dif))],
        [tx('O mês está um pouco mais pesado que o normal ({0}% acima). Sem pânico, dá para ajustar.', pct(dif))],
        [tx('{0}% acima do normal e o mês nem acabou. Freio de mão, por favor.', pct(dif))]) })
    }
  }
  // meses seguidos no azul (ou no vermelho), contando do último fechado para trás
  const fechados = a.trajetoria.filter((x) => !x.atual && x.noFluxo)
  let azul = 0, vermelho = 0
  for (let i = fechados.length - 1; i >= 0; i--) { if (fechados[i].sobra > 0 && !vermelho) azul++; else break }
  for (let i = fechados.length - 1; i >= 0; i--) { if (fechados[i].sobra < 0 && !azul) vermelho++; else break }
  if (azul >= 2) {
    out.push({ id: 'geral:azul-seguido', tom: 'bom', cara: 'comemorando', peso: 44 + Math.min(azul, 8), frases: frasesPor(f,
      [tx('{0} meses seguidos fechando no azul.', azul), tx('Já são {0} meses seguidos sobrando dinheiro.', azul)],
      [], [tx('{0} meses seguidos no azul. Tô até emocionado.', azul)]) })
  } else if (vermelho >= 2) {
    out.push({ id: 'geral:vermelho-seguido', tom: 'ruim', cara: 'preocupado', peso: 58, frases: frasesPor(f,
      [tx('Faz {0} meses que sai mais do que entra.', vermelho), tx('{0} meses seguidos no vermelho. Vamos olhar o que dá para cortar?', vermelho)],
      [tx('{0} meses mais apertados seguidos. Um passo de cada vez.', vermelho)],
      [tx('{0} meses no vermelho. Isso não se resolve sozinho.', vermelho)]) })
  }
  const caro = diaMaisCaro(e.lancs, hojeIso)
  if (caro && caro.dia === diaDaSemana(hojeIso)) {
    out.push({ id: 'geral:dia-caro-hoje', tom: 'info', cara: 'desconfiado', peso: 46, frases: frasesPor(f,
      [tx('Hoje é {0}: o dia em que você mais gasta.', nomeDoDia(caro.dia)), tx('{0} costuma ser o seu dia mais caro. Fica de olho.', nomeDoDia(caro.dia))],
      [], [tx('{0}, o seu dia mais caro. Já sei o que vem aí.', nomeDoDia(caro.dia))]) })
  }
  if (m && m.dia >= 8) {
    const r = m.resultadoPrevisto
    if (r >= 50) out.push({ id: 'geral:fecha-azul', tom: 'bom', cara: 'feliz', peso: 30, frases: [tx('Pelo andar, o mês fecha com {0} sobrando.', fmtValor(r)), tx('Do jeito que vai, sobram {0} no fim do mês.', fmtValor(r))] })
    else if (r <= -50) out.push({ id: 'geral:fecha-vermelho', tom: 'ruim', cara: 'preocupado', peso: 50, frases: [tx('Pelo andar, faltam {0} para fechar o mês.', fmtValor(-r)), tx('Do jeito que vai, o mês fecha {0} no vermelho.', fmtValor(-r))] })
  }
  return out
}

const lancamentos: Detector = (e) => {
  const { a, hojeIso } = e
  const f = a.firmeza
  const out: Comentario[] = []
  const mesAtual = hojeIso.slice(0, 7)
  const doMes = e.lancs.filter((l) => diaDoLanc(l).slice(0, 7) === mesAtual && diaDoLanc(l) <= hojeIso)
  const gastos = doMes.filter((l) => ehGasto(l))
  // o que mais se repete no mês (fora as contas do mês, que são uma vez só)
  const contagem = new Map<string, { nome: string; n: number; total: number }>()
  for (const l of gastos) {
    if (l.conta_fixa_id) continue
    const k = chaveDaFala(l.descricao)
    if (!k) continue
    const x = contagem.get(k) ?? { nome: l.descricao.trim(), n: 0, total: 0 }
    x.n++; x.total += valorDaCompra(l)
    contagem.set(k, x)
  }
  const campeao = [...contagem.entries()].sort((x, y) => y[1].n - x[1].n || y[1].total - x[1].total)[0]
  if (campeao && campeao[1].n >= 3) {
    const { nome, n, total } = campeao[1]
    out.push({ id: `lanc:repete:${campeao[0]}`, tom: n >= 6 ? 'medio' : 'info', cara: n >= 6 ? 'desconfiado' : 'curioso', peso: 50 + Math.min(n, 20), frases: frasesPor(f,
      [tx('{0} apareceu {1} vezes este mês ({2}).', nome, n, fmtValor(total)), tx('{0} vezes {1} só neste mês. Soma {2}.', n, nome, fmtValor(total))],
      [tx('{0} já foi {1} vezes este mês, {2} ao todo. Só para você saber.', nome, n, fmtValor(total))],
      [tx('{0} vezes {1} este mês. Vocês estão namorando?', n, nome), tx('{0} de novo? {1} vezes, {2}. Já sabem seu nome lá.', nome, n, fmtValor(total))]) })
  }
  const maior = [...gastos].sort((x, y) => valorDaCompra(y) - valorDaCompra(x))[0]
  if (maior && gastos.length >= 5) {
    out.push({ id: `lanc:maior:${mesAtual}`, tom: 'info', cara: 'surpreso', peso: 32, frases: [
      tx('O maior gasto do mês até agora: {0}, {1}.', maior.descricao.trim(), fmtValor(valorDaCompra(maior))),
      tx('No topo do mês está {0}: {1}.', maior.descricao.trim(), fmtValor(valorDaCompra(maior))),
    ] })
  }
  const fo = a.formigas[0]
  if (fo && fo.porAno >= 300) {
    out.push({ id: `lanc:formiga:${chaveDaFala(fo.descricao)}`, tom: 'medio', cara: 'desconfiado', peso: 54, frases: frasesPor(f,
      [tx('{0}: umas {1} vezes por mês. No ano, vira {2}.', fo.descricao, Math.round(fo.vezesPorMes), fmtValor(fo.porAno)), tx('Pouquinho de cada vez, {0} soma {1} por ano.', fo.descricao, fmtValor(fo.porAno))],
      [], [tx('{0} parece pouco, mas são {1} por ano. Formiguinha come o bolo inteiro.', fo.descricao, fmtValor(fo.porAno))]) })
  }
  if (a.semCategoria >= 3) {
    out.push({ id: 'lanc:sem-categoria', tom: 'info', cara: 'pensando', peso: 40, frases: frasesPor(f,
      [tx('{0} lançamentos sem categoria. Com elas eu enxergo melhor.', a.semCategoria), tx('Tem {0} lançamentos sem categoria. Me ajuda a separar?', a.semCategoria)],
      [], [tx('{0} lançamentos sem categoria. Assim eu trabalho no escuro.', a.semCategoria)]) })
  }
  const acima = a.mes?.acimaDoNormal[0]
  if (acima && acima.media > 0) {
    out.push({ id: `lanc:acima:${acima.id}`, tom: 'medio', cara: 'surpreso', peso: 60, frases: frasesPor(f,
      [tx('{0} já passou da média: {1} contra {2} de costume.', acima.nome, fmtValor(acima.atual), fmtValor(acima.media)), tx('Este mês, {0} já está acima do normal ({1}).', acima.nome, fmtValor(acima.atual))],
      [], [tx('{0} estourou a média e o mês nem acabou: {1}.', acima.nome, fmtValor(acima.atual))]) })
  }
  const caiu = a.cairam.find((c) => (c.variacao ?? 0) <= -0.2)
  if (caiu) {
    out.push({ id: `lanc:caiu:${caiu.id}`, tom: 'bom', cara: 'feliz', peso: 46, frases: frasesPor(f,
      [tx('{0} caiu {1}% nos últimos meses. Isso é você no controle.', caiu.nome, pct(caiu.variacao ?? 0)), tx('Você está gastando {0}% menos com {1}. Continua assim.', pct(caiu.variacao ?? 0), caiu.nome)],
      [], [tx('{0} caiu {1}%. Olha só quem aprendeu.', caiu.nome, pct(caiu.variacao ?? 0))]) })
  }
  if (a.diasSemLancar >= 4) {
    out.push({ id: 'lanc:parado', tom: 'medio', cara: 'pensando', peso: 62, frases: frasesPor(f,
      [tx('Nada lançado há {0} dias. Meus números podem estar velhos.', a.diasSemLancar), tx('Faz {0} dias que nada entra aqui. Bora pôr em dia?', a.diasSemLancar)],
      [tx('Faz {0} dias sem lançar. Quando der, me conta o que aconteceu.', a.diasSemLancar)],
      [tx('{0} dias sem lançar nada. Foi tudo de graça?', a.diasSemLancar)]) })
  } else if (doMes.length >= 15) {
    out.push({ id: 'lanc:em-dia', tom: 'bom', cara: 'piscadela', peso: 24, frases: [tx('{0} lançamentos este mês. Assim eu trabalho feliz.', doMes.length), tx('Você está em dia comigo: {0} lançamentos no mês.', doMes.length)] })
  }
  const caro = diaMaisCaro(e.lancs, hojeIso)
  if (caro) {
    out.push({ id: 'lanc:dia-caro', tom: 'info', cara: 'curioso', peso: 30, frases: [
      tx('{0} é o dia da semana em que mais sai dinheiro.', inicial(nomeDoDia(caro.dia))),
      tx('Reparei: {0} leva {1}% do que você gasta no dia a dia.', nomeDoDia(caro.dia), pct(caro.fracao)),
    ] })
  }
  return out
}
const inicial = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const cartoes: Detector = (e) => {
  const { a } = e
  const f = a.firmeza
  const out: Comentario[] = []
  const c = a.cartao
  if (c?.uso != null && c.limite) {
    if (c.uso >= 0.7) out.push({ id: 'cartao:uso-alto', tom: 'ruim', cara: 'preocupado', peso: 58, frases: frasesPor(f,
      [tx('Você está usando {0}% do limite. Acima de 30% já pesa.', pct(c.uso)), tx('{0}% do limite em uso. Sobra pouca folga para imprevisto.', pct(c.uso))],
      [], [tx('{0}% do limite usado. O cartão está pedindo socorro.', pct(c.uso))]) })
    else if (c.uso <= 0.3 && c.usado > 0) out.push({ id: 'cartao:uso-baixo', tom: 'bom', cara: 'feliz', peso: 34, frases: [tx('Só {0}% do limite em uso. Folga boa.', pct(c.uso)), tx('Limite tranquilo: {0}% usado.', pct(c.uso))] })
  }
  const prox = c?.proximas[0]
  if (prox && prox.valor > 0) {
    out.push({ id: 'cartao:proxima', tom: 'info', cara: 'pensando', peso: 44, frases: [
      tx('A fatura de {0} já nasce com {1} em parcelas.', noMeioDaFrase(MESES_NOME[prox.mes - 1]), fmtValor(prox.valor)),
      tx('Antes de qualquer compra nova, {0} já tem {1} marcado.', noMeioDaFrase(MESES_NOME[prox.mes - 1]), fmtValor(prox.valor)),
    ] })
  }
  // a parcela que acaba primeiro
  const agora = a.hoje.ano * 12 + a.hoje.mes
  const parcelas = a.categorias.flatMap((x) => x.parcelas).filter((p) => p.termina.ano * 12 + p.termina.mes >= agora)
    .sort((x, y) => (x.termina.ano * 12 + x.termina.mes) - (y.termina.ano * 12 + y.termina.mes))
  const acaba = parcelas[0]
  if (acaba && acaba.termina.ano * 12 + acaba.termina.mes - agora <= 4) {
    out.push({ id: `cartao:acaba:${chaveDaFala(acaba.descricao)}`, tom: 'bom', cara: 'comemorando', peso: 52, frases: frasesPor(f,
      [tx('A parcela de {0} acaba em {1}: {2} a menos por mês.', acaba.descricao, mesEAno(acaba.termina.ano, acaba.termina.mes), fmtValor(acaba.valor)),
        tx('Falta pouco: {0} termina em {1}.', acaba.descricao, mesEAno(acaba.termina.ano, acaba.termina.mes))],
      [], [tx('{0} acaba em {1}. Não vai me inventar outra no lugar, hein?', acaba.descricao, mesEAno(acaba.termina.ano, acaba.termina.mes))]) })
  }
  const n = a.compromisso.parcelasAtivas
  if (n >= 4) {
    out.push({ id: 'cartao:muitas-parcelas', tom: 'medio', cara: 'desconfiado', peso: 50, frases: frasesPor(f,
      [tx('São {0} compras parceladas correndo ao mesmo tempo.', n), tx('{0} parcelamentos em andamento. Cada um parece pequeno sozinho.', n)],
      [], [tx('{0} parcelamentos ao mesmo tempo. O você do futuro já está pagando a conta.', n)]) })
  }
  if (c && c.fracaoDasSaidas >= 0.4) {
    out.push({ id: 'cartao:fracao', tom: 'info', cara: 'curioso', peso: 28, frases: [tx('{0}% do que você gasta passa pelo cartão.', pct(c.fracaoDasSaidas)), tx('O cartão leva {0}% dos seus gastos.', pct(c.fracaoDasSaidas))] })
  }
  return out
}

const dividas: Detector = (e) => {
  const { a, hojeIso } = e
  const f = a.firmeza
  const out: Comentario[] = []
  // promessas de quem te deve: remarcadas e não cumpridas
  for (const s of e.meDevem ?? []) {
    if (s.restante <= 0.009 || !s.divida.promessas?.length) continue
    const p = promessasDe(s, e.pagamentos ?? [], hojeIso)
    const falhas = p.lista.filter((x) => x.estado === 'nao_cumprida' || x.estado === 'trocada').length
    const cumpridas = p.lista.filter((x) => x.estado === 'cumprida').length
    const quem = s.divida.pessoa?.trim() || s.divida.descricao
    const n = p.lista.length
    if (falhas >= 2) {
      out.push({ id: `div:promessas:${s.divida.id}`, tom: 'medio', cara: 'desconfiado', peso: 70 + Math.min(falhas, 10), frases: frasesPor(f,
        [tx('Já é a {0}ª promessa de {1}. Só acredito quando cair.', n, quem), tx('{0} já prometeu {1} vezes. Eu anoto, mas só comemoro quando cair.', quem, n)],
        [tx('{0} já remarcou {1} vezes. Talvez um valor menor ajude a cumprir.', quem, falhas)],
        [tx('{0}ª promessa de {1}. Promessa não paga boleto.', n, quem)]) })
    } else if (cumpridas >= 2 && falhas === 0) {
      out.push({ id: `div:cumpre:${s.divida.id}`, tom: 'bom', cara: 'feliz', peso: 42, frases: [tx('{0} cumpre o que combina: {1} de {1}.', quem, cumpridas), tx('{0} cumpriu todas as {1} promessas. Gente assim vale ouro.', quem, cumpridas)] })
    }
  }
  // a parcela que acaba
  const acabando = (e.devo ?? []).filter((s) => s.restante > 0.009 && s.mesesRestantes !== null && s.mesesRestantes <= 6)
    .sort((x, y) => (x.mesesRestantes ?? 99) - (y.mesesRestantes ?? 99))[0]
  if (acabando) {
    const n = acabando.mesesRestantes!, nome = acabando.divida.descricao
    out.push({ id: `div:acaba:${acabando.divida.id}`, tom: 'bom', cara: 'comemorando', peso: 58 + (6 - n) * 2, frases: n <= 1
      ? [tx('Última parcela de {0} chegando.', nome), tx('{0}: só falta uma. A linha de chegada está logo ali.', nome)]
      : frasesPor(f, [tx('Faltam {0} parcelas para {1} acabar.', n, nome), tx('{0} acaba em {1} parcelas.', nome, n)], [], [tx('{0} parcelas e {1} vira história.', n, nome)]) })
  }
  const pd = a.dividas
  if (pd && pd.jurosPorMes >= 20) {
    const dias = emDiasDeRenda(pd.jurosPorMes, a.renda)
    out.push({ id: 'div:juros-mes', tom: 'ruim', cara: 'preocupado', peso: 50, frases: frasesPor(f,
      [tx('As dívidas cobram uns {0} de juros por mês.', fmtValor(pd.jurosPorMes)), ...(dias ? [tx('Só de juros vão uns {0} por mês: {1}.', fmtValor(pd.jurosPorMes), dias)] : [])],
      [], [tx('{0} por mês de juros. É dinheiro que vai embora sem comprar nada.', fmtValor(pd.jurosPorMes))]) })
  }
  const cara = pd?.ordem.filter((x) => (x.juros ?? 0) >= 3).sort((x, y) => (y.juros ?? 0) - (x.juros ?? 0))[0]
  if (cara) {
    out.push({ id: `div:cara:${cara.id}`, tom: 'medio', cara: 'desconfiado', peso: 46, frases: frasesPor(f,
      [tx('{0} cobra {1}% ao mês: é a que mais morde.', cara.nome, String(cara.juros).replace('.', ',')), tx('Se sobrar um dinheiro, comece por {0} ({1}% ao mês).', cara.nome, String(cara.juros).replace('.', ','))],
      [], [tx('{0} a {1}% ao mês. Essa aí é a vilã.', cara.nome, String(cara.juros).replace('.', ','))]) })
  }
  // a dívida de 3 meses atrás contra a de agora (pela trajetória)
  const t = a.trajetoria
  const agora = t[t.length - 1]?.divida, antes = t[t.length - 4]
  if (agora != null && antes?.divida != null && antes.divida > 0) {
    const dif = agora - antes.divida
    const quando = noMeioDaFrase(MESES_NOME[antes.mes - 1])
    if (dif <= -Math.max(100, antes.divida * 0.05)) out.push({ id: 'div:caiu', tom: 'bom', cara: 'feliz', peso: 55, frases: frasesPor(f,
      [tx('Desde {0}, a dívida caiu {1}.', quando, fmtValor(-dif)), tx('Você deve {0} a menos que em {1}.', fmtValor(-dif), quando)],
      [], [tx('{0} a menos de dívida desde {1}. Tá jogando bonito.', fmtValor(-dif), quando)]) })
    else if (dif >= Math.max(100, antes.divida * 0.05)) out.push({ id: 'div:subiu', tom: 'ruim', cara: 'preocupado', peso: 60, frases: frasesPor(f,
      [tx('Desde {0}, a dívida subiu {1}.', quando, fmtValor(dif)), tx('Você deve {0} a mais que em {1}.', fmtValor(dif), quando)],
      [], [tx('A dívida cresceu {0} desde {1}. Ela não para sozinha.', fmtValor(dif), quando)]) })
  }
  const anoAtual = a.hoje.ano
  const quitadas = t.filter((x) => x.ano === anoAtual).flatMap((x) => x.quitou)
  if (quitadas.length) {
    out.push({ id: `div:quitadas:${anoAtual}:${quitadas.length}`, tom: 'bom', cara: 'comemorando', peso: 48, frases: quitadas.length === 1
      ? [tx('Uma dívida quitada este ano: {0}. 🎉', quitadas[0]), tx('{0} já é passado. Quitada este ano. 🎉', quitadas[0])]
      : [tx('{0} dívidas quitadas este ano. 🎉', quitadas.length), tx('Este ano você já se livrou de {0} dívidas. 🎉', quitadas.length)] })
  }
  return out
}

const metas: Detector = (e) => {
  const { a, hojeIso } = e
  const f = a.firmeza
  const out: Comentario[] = []
  const pm = a.metas?.metas ?? []
  const perto = pm.filter((m) => m.falta > 0 && m.alvo > 0 && m.guardado / m.alvo >= 0.7).sort((x, y) => x.falta / x.alvo - y.falta / y.alvo)[0]
  if (perto) {
    out.push({ id: `meta:perto:${perto.id}`, tom: 'bom', cara: 'comemorando', peso: 56, frases: frasesPor(f,
      [tx('Faltam só {0} para {1}.', fmtMoeda(perto.falta, perto.moeda), perto.nome), tx('{0} está {1}% cheia.', perto.nome, pct(perto.guardado / perto.alvo))],
      [], [tx('{0} para {1}. Dá para sentir o cheiro daqui.', fmtMoeda(perto.falta, perto.moeda), perto.nome)]) })
  }
  for (const m of pm) {
    if (m.falta <= 0) continue
    if (m.prazo && !m.noRitmo && m.porMes) {
      out.push({ id: `meta:atrasada:${m.id}`, tom: 'medio', cara: 'pensando', peso: 50, frases: frasesPor(f,
        [tx('Para {0} chegar no prazo, precisa de {1} por mês.', m.nome, fmtMoeda(m.porMes, m.moeda)), tx('No ritmo de agora, {0} passa do prazo.', m.nome)],
        [], [tx('{0} vai atrasar se continuar assim. Precisa de {1} por mês.', m.nome, fmtMoeda(m.porMes, m.moeda))]) })
    } else if (m.previsao) {
      out.push({ id: `meta:previsao:${m.id}`, tom: 'info', cara: 'calmo', peso: 38, frases: [tx('No ritmo de agora, {0} chega em {1}.', m.nome, mesEAno(m.previsao.ano, m.previsao.mes)), tx('Mantendo o passo, {0} fica pronta em {1}.', m.nome, mesEAno(m.previsao.ano, m.previsao.mes))] })
    }
  }
  // a meta parada: nada guardado há tempos
  for (const meta of e.metas ?? []) {
    const movs = (e.movimentosMeta ?? []).filter((x) => x.meta_id === meta.id)
    const guardado = soma(movs.map((x) => x.valor))
    if (guardado >= meta.alvo || !movs.length) continue
    const ultima = movs.map((x) => x.data).sort().pop()!
    const dias = diasEntre(ultima, hojeIso)
    if (dias >= 45) {
      out.push({ id: `meta:parada:${meta.id}`, tom: 'medio', cara: 'pensando', peso: 44, frases: frasesPor(f,
        [tx('{0} não recebe nada há {1} dias.', meta.nome, dias), tx('Faz {0} dias que {1} está parada.', dias, meta.nome)],
        [tx('{0} está esperando há {1} dias. Até um pouquinho ajuda.', meta.nome, dias)],
        [tx('{0} está pegando poeira: {1} dias sem nada.', meta.nome, dias)]) })
    }
  }
  const total = soma(pm.map((m) => m.guardado))
  if (pm.length >= 2 && total > 0) out.push({ id: 'meta:total', tom: 'bom', cara: 'feliz', peso: 24, frases: [tx('Somando as metas, já são {0} guardados.', fmtValor(total)), tx('{0} separados para os seus planos.', fmtValor(total))] })
  if (pm.length && pm.every((m) => m.falta <= 0)) out.push({ id: 'meta:todas', tom: 'bom', cara: 'comemorando', peso: 60, frases: [tx('Todas as metas batidas! 🎉'), tx('Todas cheias. Hora de sonhar a próxima. 🎉')] })
  return out
}

const contas: Detector = (e) => {
  const { a, hojeIso } = e
  const f = a.firmeza
  const out: Comentario[] = []
  const lista = (e.contas ?? []).filter((s) => s.conta.tipo === 'saida' && !s.semCotacao)
  if (lista.length) {
    const abertas = lista.filter((s) => !s.baixa)
    if (!abertas.length) {
      out.push({ id: `contas:todas:${hojeIso.slice(0, 7)}`, tom: 'bom', cara: 'comemorando', peso: 56, frases: frasesPor(f,
        [tx('Todas as contas do mês pagas. Mês limpo.'), tx('Nenhuma conta em aberto este mês. Que paz.')],
        [], [tx('Tudo pago. Pode dormir tranquilo hoje.')]) })
    } else {
      const total = soma(abertas.map((s) => s.valor))
      out.push({ id: 'contas:faltam', tom: 'info', cara: 'calmo', peso: 34, frases: abertas.length === 1
        ? [tx('Falta 1 conta este mês: {0}.', fmtValor(total))]
        : [tx('Faltam {0} contas este mês: {1} no total.', abertas.length, fmtValor(total)), tx('Ainda saem {0} em {1} contas este mês.', fmtValor(total), abertas.length)] })
      const prox = abertas.filter((s) => s.vencimento >= hojeIso).sort((x, y) => x.vencimento.localeCompare(y.vencimento))[0]
      if (prox) {
        const d = diasEntre(hojeIso, prox.vencimento)
        out.push({ id: `contas:proxima:${prox.conta.id}`, tom: d <= 2 ? 'medio' : 'info', cara: d <= 2 ? 'surpreso' : 'calmo', peso: d <= 2 ? 58 : 36, frases: d === 0
          ? [tx('{0} vence hoje: {1}.', prox.conta.descricao, fmtValor(prox.valor))]
          : d === 1 ? [tx('{0} vence amanhã: {1}.', prox.conta.descricao, fmtValor(prox.valor))]
            : [tx('A próxima é {0}, dia {1}.', prox.conta.descricao, fmtDataCurta(prox.vencimento)), tx('{0} vem aí: {1}, em {2} dias.', prox.conta.descricao, fmtValor(prox.valor), d)] })
      }
    }
  }
  // a conta que veio mais cara (ou mais barata) que no mês passado
  const [ano, mes] = [Number(hojeIso.slice(0, 4)), Number(hojeIso.slice(5, 7))]
  const [anoAnt, mesAnt] = mes === 1 ? [ano - 1, 12] : [ano, mes - 1]
  for (const s of lista) {
    if (!s.baixa) continue
    const antes = e.lancs.find((l) => l.conta_fixa_id === s.conta.id && l.ano === anoAnt && l.mes === mesAnt)
    if (!antes || antes.valor <= 0) continue
    const dif = (s.baixa.valor - antes.valor) / antes.valor
    if (dif >= 0.1 && s.baixa.valor - antes.valor >= 5) {
      out.push({ id: `contas:subiu:${s.conta.id}`, tom: 'medio', cara: 'surpreso', peso: 54, frases: frasesPor(f,
        [tx('{0} veio {1}% mais cara que no mês passado.', s.conta.descricao, pct(dif)), tx('{0} subiu {1} de um mês para o outro.', s.conta.descricao, fmtValor(s.baixa.valor - antes.valor))],
        [], [tx('{0} veio {1}% mais cara. Alguém esqueceu algo ligado?', s.conta.descricao, pct(dif))]) })
    } else if (dif <= -0.1 && antes.valor - s.baixa.valor >= 5) {
      out.push({ id: `contas:caiu:${s.conta.id}`, tom: 'bom', cara: 'feliz', peso: 40, frases: [tx('{0} veio {1}% mais barata que no mês passado.', s.conta.descricao, pct(dif)), tx('{0} caiu {1} este mês. Boa.', s.conta.descricao, fmtValor(antes.valor - s.baixa.valor))] })
    }
  }
  if (a.assinaturasPorMes >= 30) {
    out.push({ id: 'contas:assinaturas', tom: 'info', cara: 'curioso', peso: 38, frases: frasesPor(f,
      [tx('Assinaturas: {0} por mês, {1} no ano.', fmtValor(a.assinaturasPorMes), fmtValor(a.assinaturasPorMes * 12)), tx('Você paga {0} por mês em assinaturas. Usa todas?', fmtValor(a.assinaturasPorMes))],
      [], [tx('{0} por ano em assinaturas. Tem alguma que você nem lembra que existe?', fmtValor(a.assinaturasPorMes * 12))]) })
  }
  return out
}

const guardado: Detector = (e) => {
  const { a } = e
  const f = a.firmeza
  const out: Comentario[] = []
  const comGuardado = a.trajetoria.filter((x) => x.guardado !== null)
  if (comGuardado.length >= 3) {
    const ini = comGuardado[0], fim = comGuardado[comGuardado.length - 1]
    const dif = (fim.guardado ?? 0) - (ini.guardado ?? 0)
    const quando = mesEAno(ini.ano, ini.mes)
    if (dif >= 100) out.push({ id: 'guardado:cresceu', tom: 'bom', cara: 'comemorando', peso: 55, frases: frasesPor(f,
      [tx('Desde {0}, o guardado cresceu {1}.', quando, fmtValor(dif)), tx('Você tem {0} a mais guardados que em {1}.', fmtValor(dif), quando)],
      [], [tx('{0} a mais desde {1}. Isso é que é musculação financeira.', fmtValor(dif), quando)]) })
    else if (dif <= -100) out.push({ id: 'guardado:caiu', tom: 'medio', cara: 'preocupado', peso: 50, frases: [tx('Desde {0}, o guardado diminuiu {1}.', quando, fmtValor(-dif)), tx('Saíram {0} do guardado desde {1}.', fmtValor(-dif), quando)] })
  }
  const r = a.reserva
  if (r && r.base > 0 && r.tem > 0) {
    const meses = Math.floor((r.tem / r.base) * 10) / 10
    out.push({ id: 'guardado:meses', tom: meses >= 3 ? 'bom' : 'info', cara: meses >= 3 ? 'feliz' : 'pensando', peso: 44, frases: [
      meses >= 1 ? tx('O que está guardado segura {0} meses de gastos.', String(meses).replace('.', ',')) : tx('O que está guardado segura {0} dias de gastos.', Math.round(meses * 30)),
      tx('Se a renda parasse hoje, o guardado aguentaria {0} dias.', Math.round(meses * 30)),
    ] })
  }
  const p = a.patrimonio
  if (p && p.em12 > p.hoje + 100) out.push({ id: 'guardado:em12', tom: 'bom', cara: 'piscadela', peso: 34, frases: [tx('Se seguir assim, em 12 meses são {0}.', fmtValor(p.em12)), tx('Mantendo o ritmo, daqui a um ano: {0}.', fmtValor(p.em12))] })
  const atual = a.trajetoria[a.trajetoria.length - 1]
  if ((atual?.guardou ?? 0) > 0) out.push({ id: `guardado:mes:${a.hoje.ano}-${a.hoje.mes}`, tom: 'bom', cara: 'feliz', peso: 40, frases: [tx('Este mês você já guardou {0}.', fmtValor(atual.guardou)), tx('{0} guardados só este mês. Assim que se faz.', fmtValor(atual.guardou))] })
  // as caixinhas pelo Cairo: quanto rendem, o que está preso e se a conferência com o banco está em dia
  const g = a.cairo?.guardado
  if (g) {
    const reais = (v: { centavos: number }) => v.centavos / 100
    const rende = reais(g.rendeNoMes)
    if (rende >= 1) out.push({ id: `guardado:rende:${a.hoje.ano}-${a.hoje.mes}`, tom: 'bom', cara: 'feliz', peso: 42, frases: [
      tx('As suas caixinhas rendem uns {0} por mês.', fmtValor(rende)),
      tx('Parado na caixinha, o dinheiro trabalha: cerca de {0} por mês.', fmtValor(rende)),
    ] })
    const peloCartao = reais({ centavos: g.lugares.reduce((t, l) => t + (l.preso.por === 'cartao' ? l.preso.valor.centavos : 0), 0) })
    if (peloCartao >= 1) out.push({ id: 'guardado:preso-cartao', tom: 'info', cara: 'pensando', peso: 46, frases: [
      tx('{0} da caixinha estão segurando o limite do cartão: só voltam depois da fatura paga.', fmtValor(peloCartao)),
      tx('O cartão está usando {0} do cofrinho como garantia. Pagando a fatura, esse dinheiro volta a ser seu.', fmtValor(peloCartao)),
    ] })
    const total = reais(g.total), livre = reais(g.livre)
    if (total > 0 && livre < total - 1 && reais(g.preso) > peloCartao) out.push({ id: 'guardado:livre', tom: 'info', cara: 'pensando', peso: 36, frases: [
      tx('Dos {0} guardados, {1} dá para tirar hoje.', fmtValor(total), fmtValor(livre)),
    ] })
    if (g.lugares.some((l) => l.motivos.some((m) => m.codigo === 'guardado.aprendido-diferente'))) out.push({ id: 'guardado:diferente', tom: 'medio', cara: 'curioso', peso: 48, frases: [
      tx('Pelas suas conferências, uma caixinha está rendendo diferente do que você informou. Vale olhar.'),
    ] })
    const esquecida = g.lugares.filter((l) => l.conferidoEm && l.rende.tipo !== 'declarado')
      .map((l) => Math.round((utc(e.hojeIso) - utc(l.conferidoEm!)) / 86400000)).filter((d) => d >= 30).sort((x, y) => y - x)[0]
    if (esquecida) out.push({ id: 'guardado:conferir', tom: 'info', cara: 'curioso', peso: 30, frases: [
      tx('Faz {0} dias que você não confere a caixinha com o banco. Cada conferência me ensina quanto ela rende.', esquecida),
    ] })
  }
  return out
}

const ano: Detector = (e) => {
  const { a } = e
  const out: Comentario[] = []
  if (e.anoPronto) {
    out.push({ id: `ano:analise:${e.anoPronto}`, tom: 'bom', cara: 'comemorando', peso: 90, frases: [tx('A sua Análise de {0} está pronta. Quer ver?', e.anoPronto), tx('Montei a retrospectiva de {0}. Está esperando por você.', e.anoPronto)] })
  }
  const doAno = a.trajetoria.filter((x) => x.ano === a.hoje.ano && !x.atual && x.noFluxo)
  if (doAno.length >= 3) {
    const melhor = [...doAno].sort((x, y) => y.sobra - x.sobra)[0]
    const pior = [...doAno].sort((x, y) => x.sobra - y.sobra)[0]
    const azul = doAno.filter((x) => x.sobra > 0).length
    if (melhor.sobra > 0) out.push({ id: `ano:melhor:${melhor.ano}-${melhor.mes}`, tom: 'bom', cara: 'feliz', peso: 44, frases: [tx('O melhor mês do ano foi {0}: sobraram {1}.', noMeioDaFrase(MESES_NOME[melhor.mes - 1]), fmtValor(melhor.sobra)), tx('{0} foi o campeão do ano, com {1} sobrando.', MESES_NOME[melhor.mes - 1], fmtValor(melhor.sobra))] })
    if (pior.sobra < 0) out.push({ id: `ano:pior:${pior.ano}-${pior.mes}`, tom: 'medio', cara: 'pensando', peso: 36, frases: [tx('O mês mais apertado foi {0}: faltaram {1}.', noMeioDaFrase(MESES_NOME[pior.mes - 1]), fmtValor(-pior.sobra))] })
    out.push({ id: `ano:azul:${azul}`, tom: azul * 2 >= doAno.length ? 'bom' : 'medio', cara: azul * 2 >= doAno.length ? 'feliz' : 'pensando', peso: 38, frases: [tx('{0} de {1} meses no azul este ano.', azul, doAno.length)] })
  }
  return out
}

const PORTELA: Record<string, Detector[]> = {
  inicio: [gerais],
  lancamentos: [lancamentos],
  cartoes: [cartoes],
  dividas: [dividas],
  metas: [metas],
  contas: [contas],
  patrimonio: [guardado],
  invest: [guardado],
  ano: [ano],
}

/**
 * Tudo o que ele poderia comentar na tela aberta, do que mais vale ao que menos vale. Os assuntos gerais entram em toda
 * tela, mas fora da Início pesam menos (o da tela vem primeiro).
 */
export function comentariosDaTela(pagina: string, e: EntradaKairoDiz): Comentario[] {
  const daTela = (PORTELA[pagina] ?? []).flatMap((d) => d(e))
  const outros = pagina === 'inicio' ? [] : gerais(e).map((c) => ({ ...c, peso: Math.round(c.peso * 0.6) }))
  // a análise do ano pronta: ele conta em qualquer tela (na tela Ano, já está com peso cheio)
  const doAno = e.anoPronto && pagina !== 'ano' ? ano({ ...e }).filter((c) => c.id.startsWith('ano:analise')).map((c) => ({ ...c, peso: 80 })) : []
  const vistos = new Set<string>()
  return [...doAno, ...daTela, ...outros].filter((c) => c.frases.length && !vistos.has(c.id) && vistos.add(c.id)).sort((x, y) => y.peso - x.peso)
}

/** Quando nada novo vale dizer: frases de quem passou, olhou e achou tudo no lugar. */
export function nadaDeNovo(f: Firmeza): Comentario {
  return {
    id: 'nada', tom: 'bom', cara: 'feliz', peso: 0, frases: frasesPor(f,
      [tx('Dei uma olhada aqui. Nada pedindo atenção.'), tx('Tudo em ordem por aqui.'), tx('Conferi esta tela. Nada fora do lugar.'), tx('Passei para ver. Está tudo calmo.')],
      [tx('Por aqui está tudo tranquilo.')],
      [tx('Nada para reclamar aqui. Raro, hein?')]),
  }
}

/**
 * O que dizer agora: o assunto de maior peso que não foi dito nos últimos `ESPERA_DIAS` (com o peso, um sorteio leve pela
 * semente desempata, para a ordem não ser sempre a mesma); a frase é a seguinte à da última vez. Tudo dito há pouco: o
 * assunto dito há mais tempo. Devolve também a memória atualizada (o assunto dito hoje) e enxuta.
 */
export function escolherComentario(lista: Comentario[], memoria: MemoriaDoKairo, hojeIso: string, semente = 0, reserva?: Comentario): { c: Comentario; texto: string; memoria: MemoriaDoKairo } | null {
  const descansado = (c: Comentario) => { const m = memoria[c.id]; return !m || diasEntre(m.em, hojeIso) >= ESPERA_DIAS }
  // um empurrão de 0 a 8 pontos pela semente: assuntos de peso parecido revezam
  const nota = (c: Comentario, i: number) => c.peso + ((semente * 31 + i * 17) % 9)
  const livres = lista.map((c, i) => ({ c, n: nota(c, i) })).filter((x) => descansado(x.c)).sort((x, y) => y.n - x.n)
  const c = livres[0]?.c ?? reserva ?? [...lista].sort((x, y) => (memoria[x.id]?.em ?? '').localeCompare(memoria[y.id]?.em ?? ''))[0]
  if (!c) return null
  const antes = memoria[c.id]
  const vez = antes?.n ?? 0
  const texto = c.id === 'nada' ? escolha(c.frases, semente + vez) : escolha(c.frases, vez)
  const nova: MemoriaDoKairo = {}
  for (const [k, v] of Object.entries(memoria)) if (diasEntre(v.em, hojeIso) <= ESQUECE_DIAS) nova[k] = v
  nova[c.id] = { em: hojeIso, n: vez + 1 }
  return { c, texto, memoria: nova }
}

/** O cumprimento do começo de cada visita: pela hora do dia, e a apresentação só na primeira vez. */
export function cumprimento(nome: string, hora: number, primeiraVez: boolean, semente: number): string {
  if (primeiraVez) return nome ? tx('Oi, {0}! Eu sou o Kairo.', nome) : tx('Oi! Eu sou o Kairo.')
  const opcoes = hora < 5 ? (nome ? [tx('Acordado ainda, {0}?', nome), tx('Boa noite, {0}!', nome)] : [tx('Boa noite!')])
    : hora < 12 ? (nome ? [tx('Bom dia, {0}!', nome), tx('Bom dia! Café tomado, {0}?', nome)] : [tx('Bom dia!')])
      : hora < 18 ? (nome ? [tx('Boa tarde, {0}!', nome), tx('Oi de novo, {0}!', nome)] : [tx('Boa tarde!')])
        : (nome ? [tx('Boa noite, {0}!', nome), tx('Fechando o dia, {0}?', nome)] : [tx('Boa noite!')])
  return escolha(opcoes, semente)
}
