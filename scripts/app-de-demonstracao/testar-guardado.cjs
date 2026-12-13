// A tela Dinheiro guardado nova (12/12/2026): guardar sai da conta e entra na caixinha (sem virar gasto), resgatar volta
// para a conta (sem virar entrada), conferir com o banco guarda o valor e ensina quanto rende, configurar diz quanto rende e
// o que está preso, e a estrela marca o banco principal. No computador e no celular; com e sem a migração 53.
// Antes: build com fake.supabase.co (ver README desta pasta). Rodar: node scripts/app-de-demonstracao/testar-guardado.cjs
// FOTOS=pasta guarda as telas de cada passo.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { iniciar } = require('./servidor-falso.cjs')
const demo = require('./dados-de-demonstracao.cjs')
const { expect } = require('playwright/test')

const pad = (n) => String(n).padStart(2, '0')
const agora = new Date()
const ANO = agora.getFullYear(), MES = agora.getMonth() + 1
const HOJE = `${ANO}-${pad(MES)}-${pad(agora.getDate())}`
const [NU, IT] = demo.dados.bancos.map((b) => b.id)
const fotos = process.env.FOTOS
const foto = async (page, nome) => { if (fotos) { await page.waitForTimeout(900); fs.mkdirSync(fotos, { recursive: true }); await page.screenshot({ path: path.join(fotos, `${nome}.png`), fullPage: true }) } }
const doMes = (db) => db.meses.find((m) => m.ano === ANO && m.mes === MES)
const semErros = (t) => assert.deepEqual(t.msgs.filter((m) => m.includes('PAGEERROR')), [])

/** CDI de mentira: 0,05% por dia útil (o Banco Central fica fora do teste). */
async function cdiFalso(page) {
  await page.route('https://api.bcb.gov.br/**', (route) => {
    const u = new URL(route.request().url())
    const serie = /sgs\.(\d+)/.exec(u.pathname)?.[1]
    const dias = []
    for (let d = new Date(agora.getTime() - 100 * 86400000); d <= agora; d = new Date(d.getTime() + 86400000)) {
      if (d.getDay() === 0 || d.getDay() === 6) continue
      dias.push({ data: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`, valor: serie === '433' ? '0.40' : '0.050000' })
    }
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(dias) })
  })
}

async function abrirGuardado(page, url) {
  await page.goto(url + '#/patrimonio')
  await page.reload()
  await expect(page.locator('.pg-guardado, .guardado-movel').first()).toBeVisible()
}

async function computador({ semMigracao = false } = {}) {
  const t = await iniciar({ perfil: demo.perfil, dados: structuredClone(demo.dados), porta: semMigracao ? 4831 : 4830, dpr: fotos ? 2 : 1, ...(semMigracao ? { semColunas: { bancos: ['cofres', 'principal'] } } : {}) })
  const { page, db } = t
  try {
    await cdiFalso(page)
    await abrirGuardado(page, t.url)
    // o resumo: dá para tirar, preso e rende
    await expect(page.locator('.gd-resumo')).toContainText('Dá para tirar hoje')
    await foto(page, `${semMigracao ? 'b' : 'a'}1-visao-geral`)
    // abrir o Nubank: conta, caixinha e reserva
    await page.locator('.gd-banco', { hasText: 'Nubank' }).locator('.gd-banco-abrir').click()
    await expect(page.locator('.gd-lugares .gd-lugar')).toHaveCount(3)
    const caixinha = page.locator('.gd-lugar', { hasText: 'Caixinha' })
    const antes = structuredClone(doMes(db)?.caixa ?? demo.dados.meses[MES - 1].caixa)

    // ---------- configurar: 100% do CDI, só uma parte dá para tirar ----------
    await caixinha.getByRole('button', { name: /^Configurar/ }).click()
    let dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: /Nome/ }).fill('Caixinha Turbo')
    await dialog.getByRole('radio', { name: /Uma porcentagem do CDI/ }).click()
    await dialog.getByRole('textbox', { name: /Quantos % do CDI/ }).fill('100')
    await dialog.getByRole('radio', { name: /Só uma parte/ }).click()
    await dialog.getByRole('textbox', { name: /Quanto está preso/ }).fill('500,00')
    await foto(page, `${semMigracao ? 'b' : 'a'}2-configurar`)
    await dialog.getByRole('button', { name: 'Salvar' }).click()
    await expect(dialog).toHaveCount(0)
    const cofre = () => semMigracao
      ? page.evaluate((id) => JSON.parse(localStorage.getItem('opuscash-cofres-11111111-1111-4111-8111-111111111111') ?? '{}')[id]?.cofres?.caixinha, NU)
      : Promise.resolve(db.bancos.find((b) => b.id === NU).cofres?.caixinha)
    await expect.poll(cofre).toMatchObject({ nome: 'Caixinha Turbo', rende: 'cdi', taxa: 100, resgate: 'parte', preso: 500 })
    if (semMigracao) assert.equal(db.bancos.find((b) => b.id === NU).cofres ?? null, null, 'sem a migração, nada vai para o banco')
    const turbo = page.locator('.gd-lugar', { hasText: 'Caixinha Turbo' })
    await expect(turbo).toContainText('100% do CDI')
    await expect(turbo).toContainText('R$ 500,00 presos')
    await expect(turbo).toContainText(/Rende uns R\$\s[\d.,]+ por mês/)

    // ---------- acertar o valor à mão pela configuração: muda o saldo, sem lançamento ----------
    const lancsAntes = db.lancamentos.length
    const reserva = page.locator('.gd-lugar', { hasText: 'Reserva de emergência' })
    await reserva.getByRole('button', { name: /^Configurar/ }).click()
    dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: /Quanto tem aqui/ }).fill('250,00')
    await dialog.getByRole('button', { name: 'Salvar' }).click()
    await expect(dialog).toHaveCount(0)
    await expect.poll(() => doMes(db)?.caixa[NU].reserva).toBe(250)
    assert.equal(db.lancamentos.length, lancsAntes, 'acertar o valor não cria lançamento')
    await expect(reserva).toContainText('250,00')

    // ---------- guardar 200: sai da conta do Nubank e entra na caixinha ----------
    await turbo.getByRole('button', { name: 'Guardar', exact: true }).click()
    dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: /Quanto vai guardar/ }).fill('200,00')
    await expect(dialog.getByRole('radio', { name: /Nubank/ })).toHaveAttribute('aria-checked', 'true')
    await expect(dialog.locator('.gd-antes')).toContainText('Conta no Nubank')
    await foto(page, `${semMigracao ? 'b' : 'a'}3-guardar`)
    await dialog.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect.poll(() => db.lancamentos.find((l) => l.guardado_banco_id === NU && l.tipo === 'saida' && l.valor === 200)).toBeTruthy()
    const g = db.lancamentos.find((l) => l.guardado_banco_id === NU && l.tipo === 'saida' && l.valor === 200)
    assert.deepEqual([g.banco_id, g.guardado_tipo, g.guardado_saldo, g.data], [NU, 'caixinha', true, HOJE])
    await expect.poll(() => doMes(db)?.caixa[NU].caixinha).toBe(antes[NU].caixinha + 200)
    assert.equal(doMes(db).caixa[NU].cc, antes[NU].cc - 200)

    // ---------- resgatar 50 para o Itaú ----------
    await turbo.getByRole('button', { name: 'Resgatar', exact: true }).click()
    dialog = page.getByRole('dialog')
    await expect(dialog).toContainText(/Dá para tirar até R\$\s[\d.,]+ agora/)
    await dialog.getByRole('textbox', { name: /Quanto vai resgatar/ }).fill('50,00')
    await dialog.getByRole('radio', { name: /Itaú/ }).click()
    await dialog.getByRole('button', { name: 'Resgatar', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect.poll(() => db.lancamentos.find((l) => l.guardado_banco_id === NU && l.tipo === 'entrada' && l.valor === 50)?.banco_id).toBe(IT)
    await expect.poll(() => doMes(db)?.caixa[NU].caixinha).toBe(antes[NU].caixinha + 150)
    await expect.poll(() => doMes(db)?.caixa[IT].cc).toBe(antes[IT].cc + 50)
    await expect(page.locator('.cartao', { hasText: 'Guardado e resgatado no mês' })).toContainText('R$ 50,00')

    // ---------- conferir com o banco: o valor exato fica e vira conferência ----------
    await turbo.getByRole('button', { name: 'Conferir', exact: true }).click()
    dialog = page.getByRole('dialog')
    const exato = antes[NU].caixinha + 150 + 3.21
    await dialog.getByRole('textbox', { name: /Quanto o app do Nubank mostra hoje/ }).fill(exato.toFixed(2).replace('.', ','))
    await foto(page, `${semMigracao ? 'b' : 'a'}4-conferir`)
    await dialog.getByRole('button', { name: 'Salvar o valor' }).click()
    await expect(dialog).toHaveCount(0)
    await expect.poll(() => doMes(db)?.caixa[NU].caixinha).toBe(Math.round(exato * 100) / 100)
    await expect.poll(async () => (await cofre())?.leituras?.map((l) => l.slice(0, 2))).toEqual([[HOJE, Math.round(exato * 100) / 100]])
    await expect(turbo).toContainText('Conferido com o banco em')

    // ---------- banco principal: a estrela ----------
    await page.getByRole('button', { name: 'Marcar Nubank como banco principal' }).click()
    const principal = () => semMigracao
      ? page.evaluate((id) => JSON.parse(localStorage.getItem('opuscash-cofres-11111111-1111-4111-8111-111111111111') ?? '{}')[id]?.principal, NU)
      : Promise.resolve(db.bancos.find((b) => b.id === NU).principal)
    await expect.poll(principal).toBe(true)
    await page.getByRole('button', { name: 'Todos os bancos' }).click()
    await expect(page.locator('.gd-banco').first()).toContainText('Banco principal')
    await foto(page, `${semMigracao ? 'b' : 'a'}5-principal`)

    // guardar e resgatar não entram no que entrou e saiu do mês
    await page.goto(t.url + '#/lancamentos')
    await expect(page.locator('body')).toContainText('Resgatado')
    // lançamento novo já vem do banco principal, com a estrela no seletor
    await page.goto(t.url + '#/inicio')
    await page.getByRole('button', { name: 'Gasto' }).first().click()
    const novo = page.getByRole('dialog', { name: 'Novo lançamento' })
    await expect(novo.locator('.chip.ativo', { has: page.locator('.chip-principal') })).toContainText('Nubank')
    await novo.getByRole('button', { name: 'Fechar' }).first().click()
    // depois de recarregar, a configuração continua (do banco ou do aparelho)
    await abrirGuardado(page, t.url)
    await page.locator('.gd-banco', { hasText: 'Nubank' }).locator('.gd-banco-abrir').click()
    await expect(page.locator('.gd-lugar', { hasText: 'Caixinha Turbo' })).toContainText('100% do CDI')
    semErros(t)
    console.log(`✓ computador${semMigracao ? ' sem a migração 53 (no aparelho)' : ''}: configurar, guardar, resgatar, conferir e banco principal`)
  } finally {
    await t.fechar()
  }
}

async function celular() {
  const t = await iniciar({ perfil: demo.perfil, dados: structuredClone(demo.dados), porta: 4832, toque: true, dpr: fotos ? 2 : 1 })
  const { page, db } = t
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    await abrirGuardado(page, t.url)
    await page.waitForTimeout(1500)
    await expect(page.locator('.guardado-movel .gd-resumo')).toBeVisible()
    await foto(page, 'c1-celular')
    // "Guardar" no topo: escolhe o banco e o lugar
    await page.locator('.acoes-movel button', { hasText: 'Guardar' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Onde vai guardar')
    await dialog.getByRole('radio', { name: /Reserva de emergência/ }).click()
    await dialog.getByRole('textbox', { name: /Quanto vai guardar/ }).fill('80,00')
    await dialog.getByRole('radio', { name: 'De nenhuma' }).click()
    await expect(dialog).toContainText('Só soma aqui')
    await foto(page, 'c2-guardar')
    await dialog.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect.poll(() => db.lancamentos.find((l) => l.guardado_tipo === 'reserva' && l.valor === 80)).toBeTruthy()
    assert.equal(db.lancamentos.find((l) => l.guardado_tipo === 'reserva' && l.valor === 80).banco_id ?? null, null, 'sem conta: não sai de nenhuma')
    // abrir um banco: os três lugares, com guardar, resgatar e conferir
    await page.locator('.guardado-movel .widget .linha-movel').first().click()
    await page.waitForTimeout(1200)
    await expect(page.locator('.gd-lugares .gd-lugar')).toHaveCount(3)
    await foto(page, 'c3-banco')
    semErros(t)
    console.log('✓ celular: guardar pelo topo (sem conta) e o banco com os três lugares')
  } finally {
    await t.fechar()
  }
}

;(async () => {
  await computador()
  await computador({ semMigracao: true })
  await celular()
})().catch((e) => { console.error(e); process.exit(1) })
