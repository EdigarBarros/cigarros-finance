/**
 * O costume de cada descrição: como a pessoa costuma pagar ("Uber" → Pix), em que categoria e de qual banco, para o
 * formulário de lançamento preencher sozinho ao digitar. Puro: recebe o histórico e devolve o costume.
 *
 * Por que não "a última vez": antes o formulário usava o último lançamento com a mesma descrição na ordem da lista, que
 * vem do banco ordenada pela `data`. A compra no cartão é gravada com a `data` do vencimento da fatura (no futuro), então
 * uma única corrida de Uber no crédito ficava sempre "por último" e vencia todas as de Pix: o Uber abria sempre no cartão.
 * E se a pessoa salvasse sem perceber, virava mais uma compra no cartão (o erro se alimentava).
 *
 * Como é agora:
 * - cada vez conta no dia em que a pessoa fez (`data_compra` na compra no cartão, `data` no resto) e a compra parcelada
 *   conta uma vez só (não uma por parcela);
 * - vale o costume das últimas vezes (até 10), com mais peso para as mais recentes: um Pix fora do comum não muda o costume
 *   de uma vez, mas quem mudou de hábito vê o app acompanhar em poucas vezes;
 * - o crédito só é sugerido quando é a maioria (mais da metade do peso): compra no cartão vai para a fatura, então errar
 *   para o crédito custa mais que errar para o Pix. Vez sem forma de pagamento informada conta contra o crédito;
 * - o banco é o mais usado com essa forma (o Pix do Nubank), e a categoria a mais usada;
 * - o que foi feito mais de um ano antes da última vez não conta (o cartão que a pessoa largou não volta sozinho).
 */
import { formaDe, type FormaPagamento } from './formas'
import type { Lancamento, Tipo, TipoCaixa } from './types'

/** A descrição sem diferença de maiúscula, acento, espaço e parcela ("Uber – 3x", "UBER", "uber " são a mesma). */
export const chaveDaDescricao = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
    .replace(/\s+[–-]\s+\d+x$/, '')
    .replace(/\s*\(?\b\d{1,2}\s*\/\s*\d{1,2}\)?$/, '')
    .replace(/\s+/g, ' ')

export type LancDoCostume = Pick<Lancamento, 'id' | 'tipo' | 'descricao' | 'data' | 'valor' | 'forma' | 'cartao_id' | 'compra_id' | 'data_compra'
  | 'banco_id' | 'guardado_banco_id' | 'guardado_tipo' | 'created_at'>

export interface Costume {
  /** Quantas vezes entraram na conta (as últimas, até 10; a compra parcelada conta uma). */
  vezes: number
  /** Como costuma pagar; null quando não dá para dizer. */
  forma: FormaPagamento | null
  /** No crédito, o cartão mais usado. */
  cartaoId: string | null
  categoriaId: string | null
  /** O banco mais usado com essa forma de pagamento. */
  bancoId: string | null
  /** O banco mais usado com cada forma (a pessoa escreveu "pix" e o costume é débito: o banco do Pix). */
  bancoPorForma: Partial<Record<FormaPagamento, string>>
  /** Da última vez foi dinheiro guardado (Itaú → caixinha do PicPay): o banco e onde fica. */
  guardado: { bancoId: string; tipo: TipoCaixa } | null
  /** A descrição como foi escrita da última vez (para mostrar). */
  descricao: string
}

/** Quantas vezes, no máximo, entram na conta (as mais recentes) e quanto cada vez a mais antiga pesa menos. */
const ULTIMAS = 10
const QUEDA = 0.75
/** Dias antes da última vez a partir dos quais uma vez não conta mais. */
const JANELA_DIAS = 400

/** O dia em que a pessoa fez: a compra no cartão tem `data` no vencimento da fatura. */
const diaDe = (l: LancDoCostume) => l.data_compra ?? l.data ?? l.created_at?.slice(0, 10) ?? ''

/** A opção de maior peso (empate: a mais recente, que aparece primeiro). */
function maisPeso<T>(votos: Map<T, number>): [T, number] | null {
  let melhor: [T, number] | null = null
  for (const [k, p] of votos) if (!melhor || p > melhor[1] + 1e-9) melhor = [k, p]
  return melhor
}

/**
 * O costume da descrição `texto` no `tipo` (entrada ou saída), ou null se a pessoa nunca lançou essa descrição.
 * `categoriaDe`: a categoria de um lançamento (o histórico antigo pode ter a categoria pela coluna velha).
 */
export function costumeDe<T extends LancDoCostume>(
  historico: T[], texto: string, tipo: Tipo, categoriaDe: (l: T) => string | undefined,
): Costume | null {
  const k = chaveDaDescricao(texto)
  if (!k) return null
  // uma vez por compra: a parcela 1 (ou a primeira que vier) representa a compra inteira
  const compras = new Set<string>()
  const vezes: T[] = []
  for (const l of historico) {
    if (l.tipo !== tipo || !l.descricao || chaveDaDescricao(l.descricao) !== k) continue
    if (l.compra_id) {
      if (compras.has(l.compra_id)) continue
      compras.add(l.compra_id)
    }
    vezes.push(l)
  }
  if (!vezes.length) return null
  vezes.sort((a, b) => diaDe(b).localeCompare(diaDe(a)) || (b.created_at ?? '').localeCompare(a.created_at ?? ''))
  const limite = antesDe(diaDe(vezes[0]), JANELA_DIAS)
  const ultimas = vezes.filter((l, i) => i === 0 || !limite || diaDe(l) >= limite).slice(0, ULTIMAS)
  const peso = (i: number) => QUEDA ** i

  // forma de pagamento
  const formas = new Map<FormaPagamento | 'sem', number>()
  let total = 0
  ultimas.forEach((l, i) => {
    const f = formaDe(l) ?? 'sem'
    formas.set(f, (formas.get(f) ?? 0) + peso(i))
    total += peso(i)
  })
  let forma: FormaPagamento | null = null
  if ((formas.get('credito') ?? 0) > total / 2) forma = 'credito'
  else {
    const outras = new Map([...formas].filter(([f]) => f !== 'credito' && f !== 'sem')) as Map<FormaPagamento, number>
    forma = maisPeso(outras)?.[0] ?? null
  }

  // no crédito, o cartão; fora dele, o banco mais usado com essa forma
  const votar = (pegar: (l: T) => string | null | undefined, so?: (l: T) => boolean) => {
    const v = new Map<string, number>()
    ultimas.forEach((l, i) => {
      if (so && !so(l)) return
      const x = pegar(l)
      if (x) v.set(x, (v.get(x) ?? 0) + peso(i))
    })
    return maisPeso(v)?.[0] ?? null
  }
  const cartaoId = forma === 'credito' ? votar((l) => l.cartao_id) : null
  const bancoId = forma === 'credito' ? null
    : votar((l) => l.banco_id, (l) => !l.cartao_id && (forma === null || formaDe(l) === forma))
      ?? votar((l) => l.banco_id, (l) => !l.cartao_id)
  const categoriaId = votar((l) => categoriaDe(l))
  const bancoPorForma: Partial<Record<FormaPagamento, string>> = {}
  for (const f of new Set(ultimas.map((l) => formaDe(l)))) {
    if (!f || f === 'credito') continue
    const b = votar((l) => l.banco_id, (l) => !l.cartao_id && formaDe(l) === f)
    if (b) bancoPorForma[f] = b
  }

  // dinheiro guardado: como da última vez (é uma escolha de destino, não de costume)
  const ultima = ultimas[0]
  const guardado = !ultima.cartao_id && ultima.guardado_banco_id
    ? { bancoId: ultima.guardado_banco_id, tipo: ultima.guardado_tipo ?? 'caixinha' as TipoCaixa }
    : null

  return { vezes: ultimas.length, forma, cartaoId, categoriaId, bancoId, bancoPorForma, guardado, descricao: ultima.descricao.trim() }
}

/** O dia (AAAA-MM-DD) `dias` antes de `dia`; vazio se `dia` não for uma data. */
function antesDe(dia: string, dias: number): string {
  const t = Date.parse(dia.slice(0, 10) + 'T12:00:00Z')
  return Number.isNaN(t) ? '' : new Date(t - dias * 864e5).toISOString().slice(0, 10)
}

/**
 * O histórico para aprender: o do ano aberto, o dos meses recentes de outros anos (em janeiro, dezembro ainda ensina) e as
 * compras no cartão de todos os anos (a compra de dezembro cai na fatura de janeiro), sem repetir o mesmo lançamento.
 */
export function historicoParaAprender<T extends { id: string }>(doAno: T[], ...outras: T[][]): T[] {
  const extras = outras.flat()
  if (!extras.length) return doAno
  const ids = new Set(doAno.map((l) => l.id))
  const fora: T[] = []
  for (const l of extras) if (!ids.has(l.id)) { ids.add(l.id); fora.push(l) }
  return [...fora, ...doAno]
}
