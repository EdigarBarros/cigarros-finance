// Testes do servidor MCP com o Supabase simulado: deno test --allow-all supabase/functions/mcp/
import assert from 'node:assert/strict'

const origem = 'https://supabase-de-teste.example'
Deno.env.set('SUPABASE_URL', origem)
Deno.env.set('SUPABASE_ANON_KEY', 'publica-de-teste')
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'servico-de-teste')
Deno.env.set('MCP_URL', 'https://www.opuscash.com.br/mcp')

type Handler = (req: Request) => Promise<Response>
let atender: Handler | undefined
const serve = Object.getOwnPropertyDescriptor(Deno, 'serve')!
Object.defineProperty(Deno, 'serve', { configurable: true, value: (h: Handler) => { atender = h } })
try { await import('./index.ts') } finally { Object.defineProperty(Deno, 'serve', serve) }
assert.ok(atender)

const pessoa = { id: '10000000-0000-4000-8000-000000000001', email: 'pessoa@example.com' }
const CAT = { id: '30000000-0000-4000-8000-000000000001', nome: 'Mercado', tipo: 'saida' }
const BANCO = { id: '40000000-0000-4000-8000-000000000001', nome: 'Nubank' }
const LANC_CARTAO = '50000000-0000-4000-8000-000000000001'

function simular({ admin = false, acesso = true } = {}) {
  const eventos: Array<{ onde: string; corpo?: unknown; auth?: string | null }> = []
  const original = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init)
    const url = new URL(req.url)
    const auth = req.headers.get('Authorization')
    if (url.pathname === '/auth/v1/user') return auth === 'Bearer token-bom' ? Response.json(pessoa) : Response.json({}, { status: 401 })
    if (url.pathname === '/rest/v1/adm_admins') return Response.json(admin ? [{ user_id: pessoa.id }] : [])
    if (url.pathname === '/rest/v1/rpc/tem_acesso') return Response.json(acesso)
    if (url.pathname === '/rest/v1/categorias') return Response.json([CAT])
    if (url.pathname === '/rest/v1/bancos') return Response.json([BANCO])
    if (url.pathname === '/rest/v1/lancamentos' && req.method === 'POST') {
      const corpo = await req.json()
      eventos.push({ onde: 'inserir', corpo, auth })
      return Response.json({ id: 'novo', ...corpo }, { status: 201 })
    }
    if (url.pathname === '/rest/v1/lancamentos' && req.method === 'GET' && url.searchParams.get('id') === `eq.${LANC_CARTAO}`) {
      return Response.json({ id: LANC_CARTAO, tipo: 'saida', cartao_id: 'c', compra_id: 'x', divida_id: null, conta_fixa_id: null, guardado_banco_id: null })
    }
    if (url.pathname === '/functions/v1/admin') {
      eventos.push({ onde: 'admin', corpo: await req.json(), auth })
      return Response.json({ ok: true, dados: [{ id: 'conta' }] })
    }
    eventos.push({ onde: `inesperado ${req.method} ${url.pathname}` })
    return Response.json({ message: 'fora da simulação' }, { status: 500 })
  }
  return { eventos, restaurar: () => { globalThis.fetch = original } }
}

const rpc = (metodo: string, params: Record<string, unknown> = {}, token = 'token-bom', id: number | null = 1) =>
  atender!(new Request('https://funcao.example/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', ...(id === null ? {} : { id }), method: metodo, params }),
  }))
const chamar = async (nome: string, args: Record<string, unknown> = {}) =>
  (await (await rpc('tools/call', { name: nome, arguments: args })).json()).result

Deno.test('sem login: 401 apontando para quem dá o login', async () => {
  const r = await rpc('initialize', {}, '')
  assert.equal(r.status, 401)
  assert.match(r.headers.get('WWW-Authenticate')!, /resource_metadata="https:\/\/www\.opuscash\.com\.br\/\.well-known\/oauth-protected-resource\/mcp"/)
  const m = await atender!(new Request('https://funcao.example/mcp/.well-known/oauth-protected-resource'))
  const j = await m.json()
  assert.equal(j.resource, 'https://www.opuscash.com.br/mcp')
  assert.deepEqual(j.authorization_servers, [`${origem}/auth/v1`])
  const s = simular()
  try { assert.equal((await rpc('tools/list', {}, 'token-ruim')).status, 401) } finally { s.restaurar() }
})

Deno.test('initialize, notificação e lista de ferramentas', async () => {
  const s = simular()
  try {
    const ini = await (await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } })).json()
    assert.equal(ini.result.protocolVersion, '2025-06-18')
    assert.equal(ini.result.serverInfo.name, 'opuscash')
    assert.equal((await rpc('notifications/initialized', {}, 'token-bom', null)).status, 202)
    const lista = (await (await rpc('tools/list')).json()).result.tools.map((t: { name: string }) => t.name)
    assert.ok(lista.includes('registrar_lancamento'))
    assert.ok(!lista.some((n: string) => n.startsWith('painel_')), 'quem não é administrador não vê o painel')
  } finally { s.restaurar() }
  const a = simular({ admin: true })
  try {
    const lista = (await (await rpc('tools/list')).json()).result.tools.map((t: { name: string }) => t.name)
    assert.ok(lista.includes('painel_buscar_contas'))
  } finally { a.restaurar() }
})

Deno.test('registrar lançamento grava com o token da pessoa e confere a categoria', async () => {
  const s = simular()
  try {
    const errado = await chamar('registrar_lancamento', { tipo: 'saida', valor: 10, descricao: 'pão', categoria: 'Viagem' })
    assert.equal(errado.isError, true)
    assert.match(errado.content[0].text, /Mercado/)
    const certo = await chamar('registrar_lancamento', { tipo: 'saida', valor: 52.456, descricao: ' Feira ', data: '2026-11-30', categoria: 'mercado', banco: 'NUBANK', forma: 'pix' })
    assert.equal(certo.isError, undefined)
    const ins = s.eventos.find((e) => e.onde === 'inserir')!
    assert.equal(ins.auth, 'Bearer token-bom')
    assert.deepEqual(ins.corpo, { tipo: 'saida', valor: 52.46, descricao: 'Feira', data: '2026-11-30', ano: 2026, mes: 11, categoria_id: CAT.id, banco_id: BANCO.id, forma: 'pix' })
    assert.equal((await chamar('registrar_lancamento', { tipo: 'saida', valor: 1, descricao: 'x', data: '2026-02-30' })).isError, true)
  } finally { s.restaurar() }
})

Deno.test('compra no cartão não se muda pela IA', async () => {
  const s = simular()
  try {
    const r = await chamar('apagar_lancamento', { id: LANC_CARTAO })
    assert.equal(r.isError, true)
    assert.match(r.content[0].text, /cartão/)
  } finally { s.restaurar() }
})

Deno.test('sem acesso ao OpusCash, a IA ouve o motivo em vez de dados vazios', async () => {
  const s = simular({ acesso: false })
  try {
    const r = await chamar('resumo_do_mes', { ano: 2026, mes: 11 })
    assert.equal(r.isError, true)
    assert.match(r.content[0].text, /acesso/)
  } finally { s.restaurar() }
})

Deno.test('o painel passa pela função admin com o token da pessoa; quem não é administrador não chega lá', async () => {
  const s = simular({ admin: true })
  try {
    const r = await chamar('painel_buscar_contas', { termo: 'ana' })
    assert.equal(r.isError, undefined)
    const ev = s.eventos.find((e) => e.onde === 'admin')!
    assert.equal(ev.auth, 'Bearer token-bom')
    assert.deepEqual(ev.corpo, { acao: 'buscar', termo: 'ana' })
  } finally { s.restaurar() }
  const n = simular()
  try {
    const r = await (await rpc('tools/call', { name: 'painel_buscar_contas', arguments: {} })).json()
    assert.ok(r.error)
    assert.ok(!n.eventos.some((e) => e.onde === 'admin'))
  } finally { n.restaurar() }
})
