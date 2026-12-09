/**
 * "Os de sempre": os lançamentos que a pessoa repete (mercado, 99, padaria, salário), para o formulário oferecer em um toque.
 * Tocar num deles preenche a descrição (e com ela a categoria, a forma e o banco da última vez) e o último valor, que a
 * pessoa confere e muda se precisar. Puro: recebe o histórico e o dia de hoje.
 *
 * Entra o que apareceu pelo menos 2 vezes nos últimos 120 dias, do mesmo tipo (entrada ou saída). Parcelas de compra no
 * cartão e pagamentos de dívida ficam de fora (a compra não se repete; a dívida tem o próprio caminho).
 */
import type { Lancamento, Tipo } from './types'

export interface DeSempre {
  /** A descrição como foi escrita da última vez. */
  descricao: string
  /** O valor da última vez. */
  valor: number
  /** Quantas vezes apareceu no período. */
  vezes: number
  /** O valor mudou entre as vezes (o formulário mostra "última vez"). */
  varia: boolean
}

export const JANELA_DE_SEMPRE = 120
const chave = (s: string) => s.trim().toLowerCase().replace(/\s+[–-]\s+\d+x$/, '').replace(/\s+/g, ' ')

export function deSempre(historico: Pick<Lancamento, 'tipo' | 'descricao' | 'valor' | 'data' | 'compra_id' | 'divida_id' | 'cartao_id'>[], tipo: Tipo, hoje: string, max = 6): DeSempre[] {
  const inicio = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1, +hoje.slice(8, 10) - JANELA_DE_SEMPRE)).toISOString().slice(0, 10)
  const grupos = new Map<string, { descricao: string; valor: number; data: string; vezes: number; valores: Set<number> }>()
  for (const l of historico) {
    if (l.tipo !== tipo || !l.descricao?.trim() || !l.data || l.data < inicio || l.data > hoje) continue
    if (l.compra_id || l.cartao_id || l.divida_id) continue
    const k = chave(l.descricao)
    const g = grupos.get(k)
    if (!g) {
      grupos.set(k, { descricao: l.descricao.trim(), valor: l.valor, data: l.data, vezes: 1, valores: new Set([l.valor]) })
      continue
    }
    g.vezes++
    g.valores.add(l.valor)
    if (l.data >= g.data) { g.data = l.data; g.valor = l.valor; g.descricao = l.descricao.trim() }
  }
  return [...grupos.values()]
    .filter((g) => g.vezes >= 2)
    .sort((a, b) => b.vezes - a.vezes || b.data.localeCompare(a.data))
    .slice(0, max)
    .map((g) => ({ descricao: g.descricao, valor: g.valor, vezes: g.vezes, varia: g.valores.size > 1 }))
}
