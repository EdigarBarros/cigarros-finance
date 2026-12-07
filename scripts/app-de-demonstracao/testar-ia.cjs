// Conectar uma IA (MCP): a tela /oauth/consent aprova e volta para o app de IA; quem tem código do celular digita antes;
// /ia lista e desconecta. Rode depois do build com fake.supabase.co (veja o README desta pasta).
const assert = require('assert')
const { iniciar } = require('./servidor-falso.cjs')

const json = (body, status = 200) => ({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' }, body: JSON.stringify(body) })
const PEDIDO = { authorization_id: 'pedido-1', redirect_uri: 'https://claude.ai/api/mcp/auth_callback', client: { id: 'cli-1', name: 'Claude', uri: 'https://claude.ai', logo_uri: '' }, user: { id: 'u', email: 'teste@exemplo.com' }, scope: 'openid email' }

async function rotas(page, { comCodigo = false } = {}) {
  const chamadas = []
  await page.route('https://fake.supabase.co/auth/v1/**', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method()
    chamadas.push(`${m} ${u.pathname}`)
    if (m === 'OPTIONS') return route.fulfill(json({}))
    if (u.pathname.endsWith('/oauth/authorizations/pedido-1') && m === 'GET') return route.fulfill(json(PEDIDO))
    if (u.pathname.endsWith('/oauth/authorizations/pedido-1/consent')) {
      const acao = req.postDataJSON().action
      return route.fulfill(json({ redirect_url: `http://localhost:4810/volta-da-ia?${acao === 'approve' ? 'code=abc' : 'error=access_denied'}` }))
    }
    if (u.pathname.endsWith('/user/oauth/grants') && m === 'GET') return route.fulfill(json([{ client: PEDIDO.client, scopes: ['openid'], granted_at: '2026-12-01T10:00:00Z' }]))
    if (u.pathname.endsWith('/user/oauth/grants') && m === 'DELETE') return route.fulfill(json({}))
    if (u.pathname.endsWith('/user') && comCodigo) {
      return route.fulfill(json({ id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'teste@exemplo.com', user_metadata: {}, app_metadata: {}, created_at: '2026-01-01T00:00:00Z',
        factors: [{ id: 'fator-1', factor_type: 'totp', status: 'verified', friendly_name: 'celular', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }] }))
    }
    if (u.pathname.endsWith('/factors/fator-1/challenge')) return route.fulfill(json({ id: 'desafio-1', type: 'totp', expires_at: 4102444800 }))
    if (u.pathname.endsWith('/factors/fator-1/verify')) {
      const corpo = req.postDataJSON()
      if (corpo.code !== '123456') return route.fulfill(json({ code: 'mfa_verification_failed', message: 'Invalid TOTP code entered' }, 422))
      const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
      const token = `${b64({ alg: 'HS256' })}.${b64({ sub: '11111111-1111-4111-8111-111111111111', aal: 'aal2', exp: 4102444800 })}.YXNzaW5hdHVyYQ`
      return route.fulfill(json({ access_token: token, refresh_token: 'r2', token_type: 'bearer', expires_in: 9999, expires_at: 4102444800, user: { id: '11111111-1111-4111-8111-111111111111', email: 'teste@exemplo.com' } }))
    }
    return route.fallback()
  })
  return chamadas
}

;(async () => {
  const pasta = process.env.SAIDA || '/tmp'
  // 1. pessoa comum: aprova e volta para a IA com o código
  let t = await iniciar({ porta: 4810, dpr: 2 })
  try {
    const chamadas = await rotas(t.page)
    await t.page.goto(`${t.url}oauth/consent?authorization_id=pedido-1`)
    await t.page.getByRole('heading', { name: /Conectar Claude ao seu OpusCash/ }).waitFor()
    assert.ok(await t.page.getByText('claude.ai', { exact: true }).isVisible())
    await t.page.waitForTimeout(3000)
    await t.page.screenshot({ path: `${pasta}/ia-aprovar.png` })
    await t.page.getByRole('button', { name: 'Conectar' }).click()
    await t.page.waitForURL(/volta-da-ia\?code=abc/)
    assert.ok(chamadas.includes('POST /auth/v1/oauth/authorizations/pedido-1/consent'))
    // 2. /ia: lista e desconecta
    await t.page.goto(`${t.url}ia`)
    await t.page.getByRole('heading', { name: 'IAs conectadas' }).waitFor()
    assert.ok(await t.page.getByText('https://www.opuscash.com.br/mcp').isVisible())
    await t.page.waitForTimeout(3000)
    await t.page.screenshot({ path: `${pasta}/ia-lista.png` })
    await t.page.getByRole('button', { name: 'Desconectar' }).click()
    await t.page.waitForTimeout(400)
    assert.ok(chamadas.includes('DELETE /auth/v1/user/oauth/grants'))
    // 3. recusar
    await t.page.goto(`${t.url}oauth/consent?authorization_id=pedido-1`)
    await t.page.getByRole('button', { name: 'Recusar' }).click()
    await t.page.waitForURL(/error=access_denied/)
    assert.deepEqual(t.msgs.filter((m) => /PAGEERROR/.test(m)), [])
  } finally { await t.fechar() }

  // 4. com código do celular (administrador do painel): código antes de aprovar
  t = await iniciar({ porta: 4811, dpr: 2 })
  try {
    const chamadas = await rotas(t.page, { comCodigo: true })
    await t.page.goto(`${t.url}oauth/consent?authorization_id=pedido-1`)
    await t.page.getByRole('heading', { name: 'Digite o código do celular' }).waitFor()
    await t.page.waitForTimeout(3000)
    await t.page.screenshot({ path: `${pasta}/ia-codigo.png` })
    await t.page.getByLabel('Código').fill('999999')
    await t.page.getByRole('button', { name: /Confirmar código/ }).click()
    await t.page.getByText(/Código errado/).waitFor()
    await t.page.getByLabel('Código').fill('123456')
    await t.page.getByRole('button', { name: /Confirmar código/ }).click()
    await t.page.getByRole('heading', { name: /Conectar Claude/ }).waitFor()
    assert.ok(chamadas.some((c) => c.endsWith('/factors/fator-1/verify')))
  } finally { await t.fechar() }

  // 5. o menu da conta leva para /ia
  t = await iniciar({ porta: 4812 })
  try {
    await t.page.goto(t.url)
    await t.page.locator('.perfil-botao').first().click()
    await t.page.waitForTimeout(600)
    const link = t.page.locator('a.cs-adicionar[href="/ia"]')
    assert.ok(await link.count() >= 1, 'link "Conectar com IA" no menu da conta')
  } finally { await t.fechar() }
  console.log('ok: conectar IA (aprovar, recusar, código do celular, lista e desconectar)')
})().catch((e) => { console.error(e); process.exit(1) })
