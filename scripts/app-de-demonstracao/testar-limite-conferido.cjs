// Conferir o limite com o banco (migração 50): no PicPay, R$ 50 no cofrinho viram R$ 55 de limite. O cartão lembra de conferir
// depois de guardar no cofrinho, aprende quanto a caixinha vale de limite e passa a subir o limite nessa proporção.
// Antes: build com fake.supabase.co (ver README desta pasta). Rodar: node scripts/app-de-demonstracao/testar-limite-conferido.cjs
// FOTOS=pasta guarda as telas de cada passo.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { iniciar } = require('./servidor-falso.cjs')
const demo = require('./dados-de-demonstracao.cjs')
const { expect } = require('playwright/test')

const pad = (n) => String(n).padStart(2, '0')
const hoje = new Date()
const ANO = hoje.getFullYear(), MES = hoje.getMonth() + 1
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const HOJE = iso(hoje)
const ONTEM = iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1))
const PP = 'b-0050-4000-8000-000000000000', CARTAO = 'k-0050-4000-8000-000000000000'
const fotos = process.env.FOTOS
const foto = async (page, nome) => { if (fotos) { await page.waitForTimeout(900); fs.mkdirSync(fotos, { recursive: true }); await page.screenshot({ path: path.join(fotos, `${nome}.png`) }) } }

/** O PicPay do dono: 300 aprovados, cofrinho ligado ao limite com R$ 70,48, e dois depósitos no cofrinho (ontem e hoje). */
function dados({ conferido = null } = {}) {
  const d = structuredClone(demo.dados)
  const U = d.bancos[0].user_id
  const origem = d.bancos[0].id
  d.bancos.push({ id: PP, user_id: U, nome: 'PicPay', cor: '#21c25e', ordem: 9 })
  d.cartoes.push({
    id: CARTAO, user_id: U, nome: 'PicPay', cor: '#21c25e', banco_id: PP, limite: 300, dia_fechamento: 17, dia_vencimento: 25, ativo: true,
    limite_garantido: 0, garantia_caixinha: true, garantia_fator: 1, limite_conferido_em: conferido, limite_conferido_valor: null,
  })
  for (const m of d.meses) m.caixa[PP] = { cc: 0, caixinha: 70.48 }
  for (const [i, data] of [ONTEM, HOJE].entries()) {
    d.lancamentos.push({
      id: `l-005${i}-4000-8000-000000000000`, user_id: U, ano: ANO, mes: MES, tipo: 'saida', descricao: 'Cofrinho PicPay', valor: 20, data,
      banco_id: origem, categoria_id: null, guardado_banco_id: PP, guardado_tipo: 'caixinha', guardado_saldo: false,
    })
  }
  return d
}

async function abrirCartao(page, url) {
  await page.goto(url + '#/cartoes')
  await page.reload()
  await page.locator('.cw-vaga', { hasText: 'PicPay' }).locator('.cc-plastico').click()
  await expect(page.locator('.ccx-cab h2')).toHaveText('PicPay')
  await page.getByRole('tab', { name: /Limite/ }).click()
}

async function conferir() {
  const t = await iniciar({ perfil: demo.perfil, dados: dados(), porta: 4850 })
  const { page, db } = t
  try {
    await abrirCartao(page, t.url)
    // 300 + 70,48 (um para um, como antes)
    await expect(page.locator('.lpc-de')).toContainText('R$ 370,48')
    const lembrete = page.locator('.cc-conferir.lembrete')
    await expect(lembrete).toContainText('Confira o limite no PicPay')
    await expect(lembrete).toContainText('2 vezes nas últimas semanas')
    await foto(page, '1-lembrete')
    await lembrete.getByRole('button', { name: 'Conferir com o banco' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('No app, o cofrinho do PicPay está com R$ 70,48.')
    await expect(dialog.getByRole('textbox', { name: 'Limite aprovado, sem o cofrinho' })).toHaveValue('300,00')
    // número que não fecha: não deixa salvar
    await dialog.getByRole('textbox', { name: 'Limite máximo no banco' }).fill('5.000,00')
    await expect(dialog).toContainText('Esse limite não fecha')
    await expect(dialog.getByRole('button', { name: 'Salvar conferência' })).toBeDisabled()
    // o que o PicPay mostra: Máximo R$ 377
    await dialog.getByRole('textbox', { name: 'Limite máximo no banco' }).fill('377,00')
    await expect(dialog).toContainText('No PicPay, cada R$ 1,00 no cofrinho vira R$ 1,10 de limite.')
    await expect(dialog).toContainText('R$ 70,48 no cofrinho viram R$ 77,53 de limite. Com os R$ 300,00 aprovados, o limite fica R$ 377,53.')
    await foto(page, '2-conferir')
    await dialog.getByRole('button', { name: 'Salvar conferência' }).click()
    await expect(dialog).toHaveCount(0)
    const k = db.cartoes.find((x) => x.id === CARTAO)
    assert.deepEqual([k.garantia_fator, k.limite, k.limite_conferido_valor], [1.1, 300, 377])
    assert.ok(k.limite_conferido_em, 'grava quando conferiu')
    await expect(page.locator('.lpc-de')).toContainText('R$ 377,53')
    await expect(page.locator('.cc-conferir.lembrete')).toHaveCount(0)
    await expect(page.locator('.cc-conferir-link')).toContainText('Conferido com o banco em')
    await expect(page.locator('.cc-conferir-link')).toContainText('Cada R$ 1,00 no cofrinho vira R$ 1,10 de limite')
    await foto(page, '3-conferido')

    // guardar R$ 10 no cofrinho: o limite sobe R$ 11
    await page.goto(t.url + '#/lancamentos')
    await page.locator('.lc-btn-saida').first().click()
    const form = page.getByRole('dialog')
    await form.getByRole('textbox', { name: 'Valor' }).fill('10,00')
    await form.getByRole('combobox', { name: 'Descrição' }).fill('Cofrinho PicPay')
    await expect(form).toContainText('O limite garantido do cartão PicPay sobe de R$ 77,53 para R$ 88,53.')
    await foto(page, '4-guardar-10')
    assert.deepEqual(t.msgs.filter((m) => m.includes('PAGEERROR')), [])
    console.log('✓ conferir: aprende 110% (R$ 377 no PicPay), o limite vira R$ 377,53, o lembrete some e guardar R$ 10 sobe R$ 11')
  } finally {
    await t.fechar()
  }
}

async function agoraNao() {
  const t = await iniciar({ perfil: demo.perfil, dados: dados(), porta: 4851 })
  const { page, db } = t
  try {
    await abrirCartao(page, t.url)
    await page.locator('.cc-conferir.lembrete').getByRole('button', { name: 'Agora não' }).click()
    await expect(page.locator('.cc-conferir.lembrete')).toHaveCount(0)
    await expect(page.locator('.cc-conferir-link')).toContainText('Conferir o limite com o banco')
    await abrirCartao(page, t.url)
    await expect(page.locator('.cc-conferir.lembrete')).toHaveCount(0)
    assert.equal(db.cartoes.find((x) => x.id === CARTAO).garantia_fator, 1)
    console.log('✓ "Agora não": o lembrete some e não volta até o próximo depósito')
  } finally {
    await t.fechar()
  }
}

async function conferidoHaPouco() {
  // conferiu ontem de manhã: o depósito de hoje (um só) ainda não pede conferência
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1, 8).toISOString()
  const d = dados({ conferido: ontem })
  d.lancamentos = d.lancamentos.filter((l) => !(l.descricao === 'Cofrinho PicPay' && l.data === ONTEM))
  const t = await iniciar({ perfil: demo.perfil, dados: d, porta: 4852 })
  try {
    await abrirCartao(t.page, t.url)
    await expect(t.page.locator('.cc-conferir-link')).toContainText('Conferido com o banco em')
    await expect(t.page.locator('.cc-conferir.lembrete')).toHaveCount(0)
    console.log('✓ conferiu ontem e guardou uma vez: ainda não lembra')
  } finally {
    await t.fechar()
  }
}

async function semMigracao() {
  const t = await iniciar({ perfil: demo.perfil, dados: dados(), porta: 4853, semColunas: { cartoes: ['garantia_fator', 'limite_conferido_em', 'limite_conferido_valor'] } })
  try {
    await abrirCartao(t.page, t.url)
    await expect(t.page.locator('.lpc-de')).toContainText('R$ 370,48')
    await expect(t.page.locator('.cc-conferir')).toHaveCount(0)
    assert.deepEqual(t.msgs.filter((m) => m.includes('PAGEERROR')), [])
    console.log('✓ sem a migração 50: tudo como antes, sem o botão de conferir')
  } finally {
    await t.fechar()
  }
}

async function celular() {
  // o celular mostra o primeiro cartão: só o PicPay
  const d = dados()
  d.cartoes = d.cartoes.filter((k) => k.id === CARTAO)
  const t = await iniciar({ perfil: { ...demo.perfil, detalhe: 'detalhado' }, dados: d, porta: 4854, toque: true })
  const { page } = t
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(t.url + '#/cartoes')
    await page.reload()
    const lembrete = page.locator('.cc-conferir.lembrete')
    await lembrete.scrollIntoViewIfNeeded()
    await expect(lembrete).toContainText('Confira o limite no PicPay')
    await foto(page, '5-celular')
    const largura = await page.evaluate(() => document.documentElement.scrollWidth)
    assert.ok(largura <= 390, `sem rolagem de lado (${largura})`)
    console.log('✓ celular: o lembrete aparece no limite do cartão, sem rolagem de lado')
  } finally {
    await t.fechar()
  }
}

;(async () => {
  await conferir()
  await agoraNao()
  await conferidoHaPouco()
  await semMigracao()
  await celular()
})().catch((e) => { console.error(e); process.exit(1) })
