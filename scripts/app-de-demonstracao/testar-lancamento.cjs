// O formulário de lançamento (components/Formularios.tsx, lib/costume.ts): o costume de cada descrição (o Uber sempre no Pix não
// abre no cartão por causa de uma corrida no crédito, cuja data é o vencimento da fatura), o que está escrito vale mais que o
// costume ("Uber débito"), o aviso "Como você costuma lançar", "Mais opções" fechado (e aberto sozinho quando o app preenche
// algo ali), e o formulário que cabe: no computador sem rolar, com a descrição na coluna do valor; no celular, mais curto.
// Uso (depois do build com fake.supabase.co do README desta pasta):
//   node scripts/app-de-demonstracao/testar-lancamento.cjs [pasta-para-fotos]
const R = require('path').join(__dirname, '..', '..')
const { iniciar } = require(R + '/scripts/app-de-demonstracao/servidor-falso.cjs')
const demo = require(R + '/scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const FOTOS = process.argv[2]
if (FOTOS) require('fs').mkdirSync(FOTOS, { recursive: true })
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) process.exitCode = 1 }
const foto = async (p, nome, alvo) => { if (FOTOS) await (alvo ?? p).screenshot({ path: `${FOTOS}/${nome}.png` }) }

// Marina pega Uber no Pix do Itaú; uma vez foi no cartão Nubank (a parcela fica com a data do vencimento da fatura, depois de todas)
function dados() {
  const d = structuredClone(demo.dados)
  const cat = (n) => d.categorias.find((c) => c.nome === n).id
  const banco = (n) => d.bancos.find((b) => b.nome === n).id
  const U = d.categorias[0].user_id
  let n = 0
  const novo = (data, mais) => ({ id: `99999999-${String(++n).padStart(4, '0')}-4000-8000-000000000000`, user_id: U, ano: +data.slice(0, 4), mes: +data.slice(5, 7),
    tipo: 'saida', descricao: 'Uber', valor: 23.5, data, categoria_id: cat('Transporte'), banco_id: banco('Itaú'), forma: 'pix', created_at: `${data}T12:00:00Z`, ...mais })
  for (const dia of ['2026-09-03', '2026-09-17', '2026-10-02', '2026-10-09', '2026-10-15']) d.lancamentos.push(novo(dia))
  d.lancamentos.push(novo('2026-11-10', { banco_id: null, forma: null, cartao_id: d.cartoes[0].id, compra_id: '99999999-9999-4000-8000-000000000000', parcela: 1, parcelas: 1, data_compra: '2026-10-12' }))
  return d
}

const chipAtivo = (f, nome) => f.locator('.lf-form .chip.ativo', { hasText: nome }).count()

async function computador() {
  const t = await iniciar({ perfil: demo.perfil, dados: dados(), porta: 4851 })
  const p = t.page, w = (ms = 700) => p.waitForTimeout(ms)
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  try {
    await p.setViewportSize({ width: 1440, height: 900 })
    await p.goto(t.url + '#/inicio'); await w(2500)
    await p.getByRole('button', { name: 'Gasto' }).first().click(); await w(900)
    const f = p.getByRole('dialog', { name: 'Novo lançamento' })
    ok(await f.locator('.tela-palco').getByRole('combobox', { name: 'Descrição' }).isVisible(), 'no computador a descrição fica na coluna do valor')
    const conteudo = f.locator('.tela-conteudo')
    const [alto, visivel] = await conteudo.evaluate((el) => [el.scrollHeight, el.clientHeight])
    ok(alto <= visivel + 2, `as escolhas cabem sem rolar (${alto} de ${visivel})`)
    ok(await f.locator('.lf-mais').isVisible() && !(await f.getByText('É de uma conta do mês?').isVisible().catch(() => false)), '"Mais opções" começa fechado')
    await foto(p, 'pc-vazio', f)

    await f.locator('input[placeholder="0,00"]').fill('23,50')
    await f.getByRole('combobox', { name: 'Descrição' }).fill('Uber'); await w(400)
    ok(await chipAtivo(f, 'Pix') === 1 && await chipAtivo(f, 'Crédito') === 0, 'Uber abre no Pix, não no cartão')
    ok(await chipAtivo(f, 'Itaú') === 1, 'com o banco de costume do Pix (Itaú)')
    ok(await chipAtivo(f, 'Transporte') === 1, 'e a categoria de costume')
    const aviso = await f.locator('.lf-costume').innerText().catch(() => '')
    ok(/Como você costuma lançar: Pix · Transporte · Itaú/.test(aviso), `diz de onde veio (${aviso})`)
    await foto(p, 'pc-uber', f)

    // escrito vale mais que o costume
    await f.getByRole('combobox', { name: 'Descrição' }).fill('Uber débito'); await w(300)
    ok(await chipAtivo(f, 'Débito') === 1, '"Uber débito" vai no débito')

    // Enter na descrição salva (o campo fica fora da tag form, pelo atributo form)
    await f.getByRole('combobox', { name: 'Descrição' }).fill('Uber'); await w(300)
    await f.getByRole('combobox', { name: 'Descrição' }).press('Enter'); await w(1500)
    ok(!(await f.isVisible().catch(() => false)), 'Enter na descrição salva e fecha')
    const salvo = t.db.lancamentos.filter((l) => l.descricao === 'Uber' && l.valor === 23.5 && l.data >= '2026-12-01')
    ok(salvo.length === 1 && salvo[0].forma === 'pix' && !salvo[0].cartao_id, 'o Uber novo foi gravado no Pix')

    // "Mais opções" abre sozinho quando a descrição liga a uma conta do mês
    await p.getByRole('button', { name: 'Gasto' }).first().click(); await w(900)
    const g = p.getByRole('dialog', { name: 'Novo lançamento' })
    await g.locator('.lf-mais').click(); await w(300)
    ok(await g.getByText('É de uma conta do mês?').isVisible(), 'tocar em "Mais opções" mostra a conta do mês, a dívida e o dinheiro guardado')
    ok(await g.getByText('Foi guardar dinheiro?').isVisible(), '... e o dinheiro guardado')
    await g.getByRole('button', { name: 'Fechar' }).first().click(); await w(500)
    ok(erros.length === 0, 'sem erros na página' + (erros.length ? `: ${erros.join(' | ')}` : ''))
  } catch (e) { console.log('ERRO', e.message); process.exitCode = 1 } finally { await t.fechar() }
}

async function celular() {
  const t = await iniciar({ perfil: demo.perfil, dados: dados(), porta: 4852, dpr: 2, toque: true })
  const p = t.page, w = (ms = 700) => p.waitForTimeout(ms)
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  try {
    await p.setViewportSize({ width: 390, height: 844 })
    await p.goto(t.url + '#/inicio'); await w(2500)
    await p.getByRole('button', { name: 'Gasto' }).first().click(); await w(900)
    const f = p.getByRole('dialog', { name: 'Novo lançamento' })
    const caixa = await f.getByRole('combobox', { name: 'Descrição' }).boundingBox()
    ok(caixa && caixa.y + caixa.height < 520, `a descrição aparece sem rolar (${caixa && Math.round(caixa.y)})`)
    const alto = await f.locator('.tela-corpo').evaluate((el) => el.scrollHeight)
    ok(alto < 1450, `o formulário ficou curto (${alto}px de altura; antes passava de 1.800)`)
    await f.locator('input[placeholder="0,00"]').fill('23,50')
    await f.getByRole('combobox', { name: 'Descrição' }).fill('uber'); await w(400)
    ok(await chipAtivo(f, 'Pix') === 1 && await chipAtivo(f, 'Crédito') === 0, 'no celular também: Uber no Pix')
    await foto(p, 'celular-uber')
    await f.getByRole('button', { name: /^Salvar$/ }).click(); await w(1500)
    ok(!(await f.isVisible().catch(() => false)), 'salvou')
    ok(erros.length === 0, 'sem erros na página' + (erros.length ? `: ${erros.join(' | ')}` : ''))
  } catch (e) { console.log('ERRO', e.message); process.exitCode = 1 } finally { await t.fechar() }
}

;(async () => { await computador(); await celular() })()
