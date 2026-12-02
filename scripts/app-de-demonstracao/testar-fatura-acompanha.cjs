// Planejamento do mês: a fatura cresce depois de salvo o plano e o plano acompanha (pedido do dono, 02/12/2026). Salva um
// plano com a fatura do Itaú Click inteira no "O que está na conta"; depois entra uma compra nova de R$ 123,45 nessa fatura.
// Ao abrir de novo, a fatia da fatura cresceu os R$ 123,45, a fatura não volta para a bandeja e a dica diz que ela subiu.
// Computador e celular.
// Uso (depois do build com fake.supabase.co do README desta pasta): node scripts/app-de-demonstracao/testar-fatura-acompanha.cjs
const path = require('path')
const R = path.join(__dirname, '..', '..')
const { iniciar } = require(R + '/scripts/app-de-demonstracao/servidor-falso.cjs')
const demo = require(R + '/scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) process.exitCode = 1 }
const esperar = (p, ms = 700) => p.waitForTimeout(ms)
const FOTOS = process.env.FOTOS
const num = (t) => Number((t || '').replace(/[^\d,]/g, '').replace(',', '.'))
const abrir = async (dados, tela, guardado) => {
  const t = await iniciar({ perfil: { ...demo.perfil, detalhe: 'equilibrado' }, dados, porta: 4900 + Math.floor(Math.random() * 60), dpr: 1 })
  const erros = []
  t.page.on('pageerror', (e) => erros.push(e.message))
  if (guardado) await t.page.addInitScript((g) => { for (const [k, v] of g) localStorage.setItem(k, v) }, guardado)
  await t.page.setViewportSize(tela)
  await t.page.goto(t.url + '#/analise'); await esperar(t.page, 2600)
  await t.page.locator('.pj-cartao button').first().click(); await esperar(t.page, 800)
  return { t, p: t.page, erros }
}
const fatiaDaFatura = (p) => p.locator('.pj-entrada', { hasText: 'O que está na conta' }).locator('.pj-fatia', { hasText: 'Itaú Click' })

;(async () => {
  for (const [nome, tela] of [['computador', { width: 1440, height: 900 }], ['celular', { width: 390, height: 844 }]]) {
    const a = await abrir(demo.dados, tela)
    let guardado, antes
    try {
      await a.p.locator('.pj-ficha', { hasText: 'Itaú Click' }).first().click(); await esperar(a.p, 300)
      await a.p.locator('.pj-entrada', { hasText: 'O que está na conta' }).first().click(); await esperar(a.p, 600)
      antes = num(await fatiaDaFatura(a.p).locator('small').first().textContent().catch(() => ''))
      ok(antes > 0 && await a.p.locator('.pj-ficha', { hasText: 'Itaú Click' }).count() === 0, `${nome}: a fatura inteira no plano (R$ ${antes})`)
      await a.p.locator('button', { hasText: 'Salvar plano' }).first().click(); await esperar(a.p, 600)
      guardado = await a.p.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('opuscash-planejamento-')))
    } finally { await a.t.fechar() }

    // uma compra nova na mesma fatura
    const hoje = new Date().toISOString().slice(0, 10)
    const cartao = demo.dados.cartoes.find((x) => x.nome === 'Itaú Click')
    const compra = demo.dados.lancamentos.filter((l) => l.cartao_id === cartao.id && l.data && l.data >= hoje).sort((x, y) => x.data.localeCompare(y.data))[0]
    const nova = { ...compra, id: 'l-compra-nova', descricao: 'Compra nova', valor: 123.45, compra_id: null, parcela: null, parcelas: null, data_compra: hoje, created_at: hoje + 'T12:00:00Z' }
    const b = await abrir({ ...demo.dados, lancamentos: [...demo.dados.lancamentos, nova] }, tela, guardado)
    try {
      const depois = num(await fatiaDaFatura(b.p).locator('small').first().textContent().catch(() => ''))
      ok(Math.abs(depois - antes - 123.45) < 0.011, `${nome}: a fatia acompanhou a fatura (R$ ${antes} → R$ ${depois})`)
      ok(await b.p.locator('.pj-ficha', { hasText: 'Itaú Click' }).count() === 0, `${nome}: a fatura não volta para a bandeja`)
      const dica = await b.p.locator('.pj-dicas').textContent().catch(() => '')
      ok(/Itaú Click subiu de/.test(dica), `${nome}: a dica avisa que a fatura subiu`)
      ok(await b.p.locator('button', { hasText: 'Salvar plano' }).count() === 0 || !(await b.p.locator('.pj-mudou, .pj-salvar.mudou').count()), `${nome}: abrir não deixa mudança pendente`)
      if (FOTOS) await b.p.screenshot({ path: path.join(FOTOS, `acompanha-${nome}.png`) })
      ok(!b.erros.length, `${nome}: sem erro na página ${b.erros.join(' | ')}`)
    } finally { await b.t.fechar() }

    // pagou R$ 400 da fatura em parte (Cartões) e ainda entrou a compra nova: a parte paga é R$ 400, não "990 − o que falta"
    const parcial = { id: 'fp-1', user_id: cartao.user_id, cartao_id: cartao.id, ano: compra.ano, mes: compra.mes, valor: 400, pago_em: hoje, banco_id: null, da_caixinha: false, saldo_mexido: false, created_at: hoje + 'T00:00:00Z' }
    const c = await abrir({ ...demo.dados, lancamentos: [...demo.dados.lancamentos, nova], faturas_parciais: [parcial] }, tela, guardado)
    try {
      const conta = c.p.locator('.pj-entrada', { hasText: 'O que está na conta' })
      const paga = num(await conta.locator('.pj-fatia.paga', { hasText: 'Itaú Click' }).locator('small').first().textContent().catch(() => ''))
      const solta = num(await conta.locator('.pj-fatia:not(.paga)', { hasText: 'Itaú Click' }).locator('small').first().textContent().catch(() => ''))
      ok(Math.abs(paga - 400) < 0.011, `${nome}: a parte paga fica com os R$ 400 pagos (R$ ${paga})`)
      ok(Math.abs(solta - (antes - 400 + 123.45)) < 0.011, `${nome}: o resto acompanha a compra nova (R$ ${solta})`)
      ok(await c.p.locator('.pj-ficha', { hasText: 'Itaú Click' }).count() === 0, `${nome}: a fatura não volta para a bandeja (pago em parte + compra nova)`)
      if (FOTOS) await c.p.screenshot({ path: path.join(FOTOS, `parcial-${nome}.png`) })
      ok(!c.erros.length, `${nome}: sem erro na página (pago em parte) ${c.erros.join(' | ')}`)
    } finally { await c.t.fechar() }
  }
})().catch((e) => { console.error(e); process.exit(1) })
