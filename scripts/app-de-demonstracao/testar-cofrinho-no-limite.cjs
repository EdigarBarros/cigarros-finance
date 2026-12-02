// Pagar a fatura com o cofrinho num cartão que ainda não sabe que o cofrinho vira limite (como no PicPay): o app pergunta.
// Antes: build com fake.supabase.co (ver README desta pasta). Rodar: node scripts/app-de-demonstracao/testar-cofrinho-no-limite.cjs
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
const venc = `${ANO}-${pad(MES)}-${pad(Math.min(30, new Date(ANO, MES, 0).getDate()))}`
const PP = 'b-0009-4000-8000-000000000000', CARTAO = 'k-0009-4000-8000-000000000000'
const fotos = process.env.FOTOS
const foto = async (page, nome) => { if (fotos) { await page.waitForTimeout(900); fs.mkdirSync(fotos, { recursive: true }); await page.screenshot({ path: path.join(fotos, `${nome}.png`) }) } }

/** Um PicPay cadastrado com o limite total (800 = 300 do banco + 500 do cofrinho), sem ligar o limite à caixinha. */
function dados() {
  const d = structuredClone(demo.dados)
  const U = d.bancos[0].user_id
  d.bancos.push({ id: PP, user_id: U, nome: 'PicPay', cor: '#21c25e', ordem: 3 })
  d.cartoes.push({ id: CARTAO, user_id: U, nome: 'PicPay', cor: '#21c25e', banco_id: PP, limite: 800, dia_fechamento: 25, dia_vencimento: 30, ativo: true, limite_garantido: 0, garantia_caixinha: false })
  for (const m of d.meses) m.caixa[PP] = { cc: 50, caixinha: 500 }
  d.lancamentos.push({
    id: 'l-9910-4000-8000-000000000000', user_id: U, ano: ANO, mes: MES, tipo: 'saida', descricao: 'Mercado', valor: 400, data: venc,
    data_compra: `${ANO}-${pad(MES)}-01`, cartao_id: CARTAO, compra_id: 'c-9910-4000-8000-000000000000', parcela: 1, parcelas: 1, categoria_id: null, banco_id: null,
  })
  return d
}

async function pagarComCofrinho(page, url) {
  await page.goto(url + '#/cartoes')
  await page.reload()
  await page.locator('.cw-vaga', { hasText: 'PicPay' }).locator('.cc-plastico').click()
  await expect(page.locator('.ccx-cab h2')).toHaveText('PicPay')
  await page.locator('.ccd-acoes').getByRole('button', { name: /^(Paguei a fatura|Pagar o resto)$/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: /Do cofrinho/ }).click()
  return dialog
}

async function sim() {
  const t = await iniciar({ perfil: demo.perfil, dados: dados(), porta: 4820 })
  const { page, db } = t
  try {
    const dialog = await pagarComCofrinho(page, t.url)
    await expect(dialog).toContainText('No PicPay, o dinheiro do cofrinho vira limite do cartão?')
    await dialog.getByRole('radio', { name: 'Sim, o limite cai junto' }).click()
    const campo = dialog.getByRole('textbox', { name: 'Limite que o banco aprovou, sem o cofrinho' })
    await expect(campo).toHaveValue('800,00')
    await campo.fill('300,00')
    // 300 do banco + 100 que sobram no cofrinho depois de pagar 400
    await expect(dialog).toContainText('depois deste pagamento, R$ 400,00')
    await foto(page, '1-pergunta-sim')
    await dialog.getByRole('button', { name: 'Marcar como paga' }).click()
    await expect(dialog).toHaveCount(0)
    const k = db.cartoes.find((x) => x.id === CARTAO)
    assert.deepEqual([k.garantia_caixinha, k.limite, k.limite_garantido, k.banco_id], [true, 300, 0, PP])
    await expect.poll(() => db.meses.find((m) => m.ano === ANO && m.mes === MES).caixa[PP].caixinha).toBe(100)
    await foto(page, '2-cartao-ligado')
    // da próxima vez já sabe: não pergunta, só avisa que o limite cai junto
    // o limite do cartão agora é 300 do banco + 100 do cofrinho
    await expect(page.locator('body')).toContainText('Limite livreR$ 400,00')
    await page.goto(t.url + '#/cartoes')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Abrir o cartão PicPay' })).toContainText('de R$ 400,00')
    assert.deepEqual(t.msgs.filter((m) => m.includes('PAGEERROR')), [])
    console.log('✓ "Sim": o cartão passa a acompanhar o cofrinho, com o limite aprovado pelo banco')
  } finally {
    await t.fechar()
  }
}

async function nao() {
  const t = await iniciar({ perfil: demo.perfil, dados: dados(), porta: 4821 })
  const { page, db } = t
  try {
    const dialog = await pagarComCofrinho(page, t.url)
    await dialog.getByRole('radio', { name: 'Não, o limite não muda' }).click()
    await expect(dialog).toContainText('não pergunto mais')
    await dialog.getByRole('textbox', { name: 'Quanto pagou' }).fill('100,00')
    await dialog.getByRole('button', { name: 'Pagar esta parte' }).click()
    await expect(dialog).toHaveCount(0)
    const k = db.cartoes.find((x) => x.id === CARTAO)
    assert.deepEqual([k.garantia_caixinha, k.limite], [false, 800])
    const d2 = await pagarComCofrinho(page, t.url)
    await expect(d2.locator('.cc-caixinha')).toBeVisible()
    await expect(d2.getByRole('radio', { name: 'Não, o limite não muda' })).toHaveCount(0)
    assert.deepEqual(t.msgs.filter((m) => m.includes('PAGEERROR')), [])
    console.log('✓ "Não": o cartão fica como está e a pergunta não volta')
  } finally {
    await t.fechar()
  }
}

;(async () => {
  await sim()
  await nao()
})().catch((e) => { console.error(e); process.exit(1) })
