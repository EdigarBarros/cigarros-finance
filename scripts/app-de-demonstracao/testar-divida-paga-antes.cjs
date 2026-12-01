// O caso do cliente da moto (01/12/2026): cadastrou o financiamento inteiro (48 × R$ 643,95), com "Quando começou?" e a
// próxima parcela em 27/11, e pagou a 1ª adiantado, no dia 23. Antes, o pagamento "de antes do começo" não contava: o
// saldo ficava em R$ 30.909,60 e a 1ª parcela aparecia atrasada (vermelha). E editar a dívida redigitando as parcelas que
// já faltam gravava um saldo novo com a data de hoje, que engolia os pagamentos (os "ajustes de saldo" que ele via).
// Uso (depois do build com fake.supabase.co do README desta pasta): node scripts/app-de-demonstracao/testar-divida-paga-antes.cjs
// Com FOTOS=pasta, salva capturas.
const path = require('path')
const R = path.join(__dirname, '..', '..')
const { iniciar } = require(R + '/scripts/app-de-demonstracao/servidor-falso.cjs')
const demo = require(R + '/scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) process.exitCode = 1 }
const FOTOS = process.env.FOTOS
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: path.join(FOTOS, nome + '.png') }) }

/** Escolhe um dia de novembro de 2026 num campo de data (o botão com o rótulo dado). */
async function dia(p, escopo, rotulo, n) {
  await escopo.locator(`button.escolha-gatilho[aria-label^="${rotulo}"]`).first().click(); await p.waitForTimeout(250)
  const cal = p.locator('.calendario').last()
  for (let i = 0; i < 3; i++) {
    if ((await cal.locator('.calendario-topo').innerText()).toLowerCase().includes('novembro')) break
    await cal.locator('button[aria-label="Mês anterior"]').click(); await p.waitForTimeout(150)
  }
  await cal.locator('[role=gridcell]:not([disabled])', { hasText: new RegExp('^' + n + '$') }).first().click(); await p.waitForTimeout(200)
}

;(async () => {
  const dados = structuredClone(demo.dados)
  dados.dividas = []; dados.divida_saldos = []
  dados.lancamentos = dados.lancamentos.filter((l) => !l.divida_id)
  const t = await iniciar({ perfil: { ...demo.perfil, detalhe: 'equilibrado' }, dados, porta: 6100 + Math.floor(Math.random() * 60), dpr: 1 })
  const p = t.page
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  try {
    await p.clock.setFixedTime(new Date('2026-11-30T21:00:00'))
    await p.setViewportSize({ width: 1280, height: 900 })
    await p.goto(t.url + '#/dividas'); await p.waitForTimeout(2500)

    // cadastra o financiamento inteiro
    await p.locator('button', { hasText: 'Adicionar dívida' }).first().click(); await p.waitForTimeout(500)
    const m = p.locator('.modal').last()
    await m.locator('input').first().fill('MOTO HUNTER')
    await dia(p, m, 'Quando começou?', 27)
    await m.locator('label.campo', { hasText: 'Valor da parcela' }).locator('input').fill('643,95')
    await m.locator('label.campo', { hasText: 'Quantas faltam' }).locator('input').fill('48')
    await m.locator('label.campo', { hasText: 'De quantas no total' }).locator('input').fill('48')
    await dia(p, m, 'A próxima vence em', 27)
    await m.locator('button', { hasText: /Salvar|Adicionar/ }).last().click(); await p.waitForTimeout(1200)
    ok(t.db.divida_saldos.length === 1 && Math.abs(t.db.divida_saldos[0].saldo - 30909.6) < 0.01, 'cadastrou a dívida inteira (R$ 30.909,60)')

    // paga a 1ª no dia 23 (antes do "começou em" e do vencimento)
    await p.locator('button', { hasText: 'Pagar R$ 643,95' }).first().click(); await p.waitForTimeout(600)
    const f = p.locator('.modal').last()
    await dia(p, f, 'Data', 23)
    ok(await f.locator('.form-dica', { hasText: 'começou em' }).count() === 0, 'não avisa que o pagamento "não conta" (ele conta)')
    await f.locator('button.primario, button[type=submit]').last().click(); await p.waitForTimeout(1500)
    const pag = t.db.lancamentos.filter((l) => l.divida_id)
    ok(pag.length === 1 && pag[0].data === '2026-11-23', 'o pagamento ficou com a data de 23/11')
    const cartao = p.locator('.divida-cartao, article, section', { hasText: 'MOTO HUNTER' }).last()
    const texto = await cartao.innerText()
    ok(texto.includes('30.265,65'), 'falta pagar caiu para R$ 30.265,65')
    ok(/em dia/i.test(texto) && !/atrasad/i.test(texto), 'a dívida está em dia, nada atrasado')
    await foto(p, 'divida-paga-antes')

    // edita redigitando as 47 que já faltam: não grava saldo novo
    const antes = t.db.divida_saldos.length
    await p.locator('text=MOTO HUNTER').last().click(); await p.waitForTimeout(700)
    await p.locator('button', { hasText: /^\s*Editar\s*$/ }).last().click(); await p.waitForTimeout(600)
    const e = p.locator('.modal').last()
    await e.locator('label.campo', { hasText: 'Quantas faltam' }).locator('input').fill('47')
    await e.locator('button', { hasText: /Salvar/ }).last().click(); await p.waitForTimeout(1200)
    ok(t.db.divida_saldos.length === antes, 'editar sem mudar o que falta não cria ajuste de saldo')
    ok((await p.locator('main, .pagina').first().innerText()).includes('30.265,65'), 'depois de editar, continua R$ 30.265,65')
    ok(!erros.length, `sem erro na página ${erros.join(' | ')}`)
  } finally { await t.fechar() }
})()
