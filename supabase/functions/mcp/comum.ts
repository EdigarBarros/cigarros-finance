import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

/** Erro com mensagem pronta para a IA mostrar à pessoa. */
export class Recusa extends Error {}

export type Contexto = {
  /** Cliente com o token da pessoa: o banco só entrega o que é dela. */
  db: SupabaseClient
  token: string
  userId: string
  email: string
  admin: boolean
  url: string
}

export type Ferramenta = {
  nome: string
  titulo: string
  descricao: string
  entrada: Record<string, unknown>
  anotacoes: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean; title?: string }
}

export const LEITURA = { readOnlyHint: true, openWorldHint: false } as const
export const MUDA = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const
export const APAGA = { readOnlyHint: false, destructiveHint: true, openWorldHint: false } as const

export const objeto = (props: Record<string, unknown>, obrigatorios: string[] = []) =>
  ({ type: 'object', properties: props, required: obrigatorios, additionalProperties: false })

export const texto = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
export const inteiro = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : typeof v === 'string' && /^-?\d+$/.test(v.trim()) ? Number(v) : null)
export const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v))
export const centavos = (v: number) => Math.round(v * 100) / 100

export function uuid(v: unknown, oque = 'id') {
  const s = texto(v, 40)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) throw new Recusa(`${oque} inválido.`)
  return s
}

/** Data AAAA-MM-DD válida, ou erro. */
export function dataValida(v: unknown, oque = 'data') {
  const s = texto(v, 10)
  const d = new Date(`${s}T12:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
    throw new Recusa(`${oque} inválida: use AAAA-MM-DD.`)
  }
  return s
}

/** Hoje no Brasil (o app nasceu aqui; a data só decide o mês quando a IA não manda uma). */
export function hojeNoBrasil() {
  return new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
}

export function doBanco(error: { message: string; code?: string } | null) {
  if (!error) return
  console.error('[mcp] banco:', error.code, error.message)
  throw new Recusa('O OpusCash não respondeu como esperado. Tente de novo em instantes.')
}
