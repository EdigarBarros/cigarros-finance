// Adicionar e arrumar os cartões da Início (src/movel/FolhaDeCartoes.tsx, GradeDeCartoes.tsx, GradeDoComputador.tsx,
// lib/widgets.ts), corrigidos em 12/12/2026: a folha "Adicionar cartões" rola até o último cartão (antes metade ficava fora do
// alcance), põe vários de uma vez e a Início acende o primeiro que entrou; no celular, o tamanho P/M/G e a alça de arrastar
// (com a tela rolando sozinha perto da borda), guardados depois de recarregar; no computador, o botão de largura.
// Uso (depois do build com fake.supabase.co do README desta pasta):
//   node scripts/app-de-demonstracao/testar-arrumar-inicio.cjs [pasta-para-fotos]
const R = require('path').join(__dirname, '..', '..')
const { iniciar } = require(R + '/scripts/app-de-demonstracao/servidor-falso.cjs')
const demo = require(R + '/scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const FOTOS = process.argv[2]
if (FOTOS) require('fs').mkdirSync(FOTOS, { recursive: true })
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) process.exitCode = 1 }
const foto = async (p, nome, alvo) => { if (FOTOS) await (alvo ?? p).screenshot({ path: `${FOTOS}/${nome}.png` }) }
const ordem = (p, grade) => p.evaluate((g) => [...document.querySelectorAll(`${g} .widget-celula`)].map((e) => e.dataset.cartao), grade)

/** A folha "Adicionar cartões" no jeito simples (metade dos cartões fora da Início): rola, põe dois e acende o primeiro. */
async function folha(p, w, nome, grade) {
  const btn = p.locator('.cartoes-adicionar')
  await btn.scrollIntoViewIfNeeded(); await btn.click(); await w(1000)
  const dlg = p.getByRole('dialog', { name: 'Adicionar cartões' })
  const botoes = dlg.locator('.item-cartao-botao')
  const n = await botoes.count()
  ok(n >= 4, `${nome}: a folha lista os cartões que faltam (${n})`)
  const ultimo = botoes.last()
  await ultimo.scrollIntoViewIfNeeded(); await w(300)
  const caixa = await ultimo.boundingBox(), tela = p.viewportSize()
  ok(caixa && caixa.y >= 0 && caixa.y + caixa.height <= tela.height, `${nome}: o último cartão da folha dá para alcançar (rola)`)
  await foto(p, `${nome}-folha`)
  const primeiro = await botoes.first().evaluate((b) => b.closest('.item-cartao').querySelector('b')?.textContent ?? '')
  await botoes.first().click(); await w(300)
  await botoes.nth(1).click(); await w(300)
  ok(await dlg.locator('.item-cartao-botao.posto').count() === 2, `${nome}: põe dois de uma vez (a folha continua aberta)`)
  ok(/2 cartões postos/.test(await dlg.locator('.folha-cartoes-pe').innerText()), `${nome}: o pé conta os que entraram`)
  const antes = (await ordem(p, grade)).length
  await dlg.getByRole('button', { name: 'Ver na Início' }).click(); await w(500)
  ok((await ordem(p, grade)).length === antes, `${nome}: os dois já estavam na grade ao fechar`)
  ok(await p.locator('.cartao-novo').count() === 1, `${nome}: a Início acende o primeiro que entrou (${primeiro})`)
}

async function celular() {
  const t = await iniciar({ perfil: { ...demo.perfil, detalhe: 'simples' }, dados: structuredClone(demo.dados), porta: 4861, dpr: 2, toque: true })
  const p = t.page, w = (ms = 700) => p.waitForTimeout(ms)
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  try {
    await p.setViewportSize({ width: 390, height: 844 })
    await p.goto(t.url + '#/inicio'); await w(3000)
    await folha(p, w, 'celular', '.widgets-movel')

    // Arrumar: P no "Contas do mês" mostra 2 linhas
    await p.locator('.cartoes-arrumar').scrollIntoViewIfNeeded(); await p.locator('.cartoes-arrumar').click(); await w(800)
    ok(await p.locator('.cartoes-acoes.arrumar-fixo').isVisible(), 'a barra do Arrumar fica presa na tela')
    const p_ = p.locator('.widget-celula[data-cartao="contas"] .arrumar-tamanho button[aria-label="Pequeno"]')
    await p_.scrollIntoViewIfNeeded(); await p_.click(); await w(600)
    const linhas = await p.locator('.widget-celula[data-cartao="contas"] .linha-movel:visible').count()
    ok(linhas <= 2, `tamanho P: o Contas do mês mostra até 2 linhas (${linhas})`)
    await foto(p, 'celular-arrumar')

    // arrastar o último cartão pela alça até o topo (a tela rola sozinha perto da borda)
    const antes = await ordem(p, '.widgets-movel')
    const ultimo = antes[antes.length - 1]
    const alca = p.locator(`.widget-celula[data-cartao="${ultimo}"] .arrumar-alca`)
    await alca.scrollIntoViewIfNeeded(); await w(300)
    const b = await alca.boundingBox()
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down()
    for (let i = 1; i <= 20; i++) { await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - i * 15); await w(16) }
    await p.mouse.move(b.x + b.width / 2, 30); await w(2500)
    await p.mouse.move(b.x + b.width / 2, 160); await w(200)
    await p.mouse.up(); await w(1000)
    const depois = await ordem(p, '.widgets-movel')
    ok(depois.indexOf(ultimo) < antes.indexOf(ultimo) - 1, `arrastar pela alça leva o cartão para cima (${ultimo}: ${antes.indexOf(ultimo)} → ${depois.indexOf(ultimo)})`)
    await p.getByRole('button', { name: 'Pronto' }).first().click(); await w(1200)

    await p.reload(); await w(3000)
    ok(JSON.stringify(await ordem(p, '.widgets-movel')) === JSON.stringify(depois), 'a ordem fica depois de recarregar')
    ok(await p.locator('.widget-celula[data-cartao="contas"].cel-P').count() === 1, 'o tamanho P fica depois de recarregar')
    ok(erros.length === 0, 'sem erros na página' + (erros.length ? `: ${erros.join(' | ')}` : ''))
  } catch (e) { console.log('ERRO', e.message); process.exitCode = 1 } finally { await t.fechar() }
}

async function computador() {
  const t = await iniciar({ perfil: { ...demo.perfil, detalhe: 'simples' }, dados: structuredClone(demo.dados), porta: 4862 })
  const p = t.page, w = (ms = 700) => p.waitForTimeout(ms)
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  try {
    await p.setViewportSize({ width: 1440, height: 900 })
    await p.goto(t.url + '#/inicio'); await w(3000)
    await folha(p, w, 'computador', '.widgets-pc')
    await w(1500)
    // nenhum cartão pequeno sozinho com as 12 colunas
    const larguras = await p.evaluate(() => {
      const g = document.querySelector('.widgets-pc').getBoundingClientRect().width
      return [...document.querySelectorAll('.widgets-pc .widget-celula')].map((e) => ({ id: e.dataset.cartao, f: e.getBoundingClientRect().width / g, pequeno: !!e.querySelector('.widget-pequeno') }))
    })
    ok(larguras.filter((x) => x.pequeno).every((x) => x.f < 0.6), 'cartão pequeno não ocupa a linha toda')
    await foto(p, 'computador-inicio')

    await p.locator('.cartoes-arrumar').scrollIntoViewIfNeeded(); await p.locator('.cartoes-arrumar').click(); await w(800)
    const alvo = larguras.find((x) => !x.pequeno).id
    const cel = p.locator(`.widgets-pc .widget-celula[data-cartao="${alvo}"]`)
    const w0 = (await cel.boundingBox()).width
    await cel.hover(); await cel.locator('.arrumar-largura').click(); await w(900)
    const w1 = (await cel.boundingBox()).width
    ok(Math.abs(w1 - w0) > 40, `o botão de largura muda o cartão ${alvo} (${Math.round(w0)} → ${Math.round(w1)} px)`)
    await foto(p, 'computador-arrumar')
    await p.getByRole('button', { name: 'Pronto' }).first().click(); await w(1200)
    await p.reload(); await w(3000)
    const w2 = (await p.locator(`.widgets-pc .widget-celula[data-cartao="${alvo}"]`).boundingBox()).width
    ok(Math.abs(w2 - w1) < 4, 'a largura fica depois de recarregar')
    ok(erros.length === 0, 'sem erros na página' + (erros.length ? `: ${erros.join(' | ')}` : ''))
  } catch (e) { console.log('ERRO', e.message); process.exitCode = 1 } finally { await t.fechar() }
}

;(async () => { await celular(); await computador() })()
