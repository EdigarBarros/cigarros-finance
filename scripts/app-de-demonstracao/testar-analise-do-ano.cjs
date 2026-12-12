// A Análise do ano (lib/analiseDoAno.ts, pages/AnaliseDoAno.tsx, components/CartaoDoAno.tsx):
// - Marina (dados-de-demonstracao.cjs, jan a out de 2026), relógio em 12/12/2026: o Consultor mostra o cartão "pronta";
//   ao abrir, o Kairo chega pelo túnel e as cenas passam (abertura, os números do ano, o mês a mês, os destaques, o filme
//   do ano, o conselho para 2027 e a constelação com o número da edição), sem texto quebrado. Setas, Esc e "Ver de novo"
//   (as frases mudam). Fechou: o cartão passa a dizer "Rever". O endereço #/analise-do-ano abre direto.
// - Em outras telas, o Kairo do canto oferece a análise e o toque no balão abre a tela.
// - Diego (dados-da-virada.cjs): outra edição (outro número, outras cores, outro roteiro).
// - Em 20/11/2026, o cartão avisa que abre em dezembro; com "Animações reduzidas", as cenas ficam paradas e mudam no toque.
// Em 1440 e 390 px, sem rolagem de lado e sem erro na página.
// Uso (depois do build com fake.supabase.co do README desta pasta): node scripts/app-de-demonstracao/testar-analise-do-ano.cjs
// Com FOTOS=pasta, salva capturas de cada cena.
const path = require('path')
const fs = require('fs')
const R = path.join(__dirname, '..', '..')
const { iniciar } = require(R + '/scripts/app-de-demonstracao/servidor-falso.cjs')
const virada = require(R + '/scripts/app-de-demonstracao/dados-da-virada.cjs')
const marina = require(R + '/scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) process.exitCode = 1 }
const esperar = (p, ms = 700) => p.waitForTimeout(ms)
const FOTOS = process.env.FOTOS
if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true })
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: path.join(FOTOS, nome + '.png') }) }

async function abrir(dados, largura, { data = '2026-12-12T10:00:00', reduzido = false } = {}) {
  const perfil = structuredClone(dados.perfil)
  const t = await iniciar({ perfil, dados: structuredClone(dados.dados), porta: 5600 + Math.floor(Math.random() * 300), dpr: 1 })
  const p = t.page
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  await p.clock.install({ time: new Date(data) })
  await p.setViewportSize({ width: largura, height: largura > 500 ? 900 : 844 })
  // a escolha "Animações reduzidas" do app (lib/tema.ts) fica no aparelho
  if (reduzido) await p.addInitScript(() => localStorage.setItem('opuscash-movimento', 'reduzido'))
  return { t, p, erros }
}

const semLado = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
const cenaAtual = (p) => p.evaluate(() => {
  const c = document.querySelector('.ad-cena')
  if (!c) return null
  const t = (s) => c.querySelector(s)?.textContent?.trim() ?? ''
  return { classe: c.className, rotulo: t('.ad-rotulo'), titulo: t('.ad-titulo'), fala: t('.ad-fala'), detalhe: t('.ad-detalhe'), numero: t('.ad-numero') }
})

/** Passa todas as cenas com a seta do teclado e devolve o que cada uma disse. */
async function assistir(p, largura, nome) {
  const cenas = []
  for (let k = 0; k < 20; k++) {
    await esperar(p, 1500)
    const c = await cenaAtual(p)
    if (!c) break
    cenas.push(c)
    await foto(p, `${nome}-${largura}-${String(k).padStart(2, '0')}`)
    if (/Edição/.test(c.detalhe)) break
    await p.keyboard.press('ArrowRight')
  }
  return cenas
}

;(async () => {
  for (const largura of [1440, 390]) {
    // ---------- Marina ----------
    const { t, p, erros } = await abrir(marina, largura)
    try {
      await p.goto(t.url + '#/analise'); await esperar(p, 3500)
      const cartao = p.locator('.cda-pronta')
      ok(await cartao.count() === 1, `${largura}px: no Consultor, o cartão da Análise de 2026 pronta`)
      ok(/A sua Análise de 2026 está pronta/.test(await cartao.innerText().catch(() => '')), `${largura}px: o cartão diz que está pronta`)
      ok(await p.evaluate(() => {
        const c = document.querySelector('.cda'), cap = document.querySelector('.jn-abertura')
        return !!c && !!cap && Boolean(cap.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_PRECEDING)
      }), `${largura}px: ainda não vista, o cartão vem antes do capítulo`)
      await cartao.locator('button').click(); await esperar(p, 400)
      ok(await p.locator('.ad').count() === 1, `${largura}px: a tela cheia da análise abre`)
      ok(await p.locator('.ad-chegada .ad-kairo-giro').count() === 1, `${largura}px: o Kairo chega pelo túnel`)
      await foto(p, `marina-${largura}-chegada`)
      await esperar(p, 2600)
      const cenas = await assistir(p, largura, 'marina')
      const ids = cenas.map((c) => (c.classe.match(/cena-(\S+)/) ?? [])[1])
      console.log(`      ${cenas.length} cenas: ${ids.join(', ')}`)
      ok(cenas.length >= 8, `${largura}px: o roteiro tem cenas suficientes (${cenas.length})`)
      ok(ids[0] === 'portal' && ids[1] === 'moedas' && ids[ids.length - 1] === 'constelacao', `${largura}px: abre no portal, passa pelos números e fecha na constelação`)
      ok(cenas.some((c) => c.classe.includes('cena-carta')), `${largura}px: o filme do ano`)
      ok(cenas.some((c) => /Para 2027/.test(c.rotulo)), `${largura}px: o conselho para 2027`)
      ok(cenas.every((c) => !/undefined|NaN|\{\d\}|null/.test(c.titulo + c.fala + c.detalhe + c.rotulo + c.numero)), `${largura}px: nenhum texto quebrado`)
      ok(/2026/.test(cenas[0].titulo + cenas[0].detalhe) || /2026/.test(await p.locator('.ad').innerText().catch(() => '')), `${largura}px: a abertura fala do ano`)
      ok(/Edição nº 26-/.test(cenas[cenas.length - 1].detalhe), `${largura}px: o fim tem o número da edição (${cenas[cenas.length - 1].detalhe})`)
      ok(await semLado(p), `${largura}px: sem rolagem para o lado`)
      for (const c of cenas) console.log(`      · ${c.rotulo} | ${c.numero ? c.numero + ' | ' : ''}${c.titulo} | ${c.fala}`)
      // voltar com a seta e ver de novo (as frases mudam)
      await p.keyboard.press('ArrowLeft'); await esperar(p, 1200)
      ok((await cenaAtual(p))?.classe.includes('volta'), `${largura}px: a seta para a esquerda volta uma cena`)
      await p.keyboard.press('ArrowRight'); await esperar(p, 1500)
      await p.locator('.ad-acao', { hasText: 'Ver de novo' }).click(); await esperar(p, 400)
      const deNovo = await assistir(p, largura, 'marina-de-novo')
      const junta = (cs) => cs.map((c) => c.titulo + c.fala).join('|')
      ok(junta(deNovo) !== junta(cenas), `${largura}px: "Ver de novo" conta de outro jeito`)
      // segurar pausa
      await p.keyboard.press('Escape'); await esperar(p, 800)
      ok(await p.locator('.ad').count() === 0, `${largura}px: Esc fecha`)
      // vista, o cartão sai do topo do Consultor e vai para o fim da tela: espera ele aparecer lá com o texto novo
      let rever = ''
      for (let k = 0; k < 15 && !/Rever a sua Análise de 2026/.test(rever); k++) { await esperar(p, 200); rever = (await p.evaluate(() => document.querySelector('.cda')?.textContent)) ?? '' }
      ok(/Rever a sua Análise de 2026/.test(rever), `${largura}px: depois de ver, o cartão diz "Rever"`)
      ok(await p.locator('.cda-pronta').count() === 1 && await p.evaluate(() => {
        const c = document.querySelector('.cda'), cap = document.querySelector('.jn-abertura')
        return !!c && !!cap && Boolean(cap.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)
      }), `${largura}px: vista, o cartão vai para depois do capítulo`)
      // o endereço abre direto
      await p.goto(t.url + '#/analise-do-ano'); await p.reload(); await esperar(p, 4000)
      ok(await p.locator('.ad').count() === 1, `${largura}px: #/analise-do-ano abre direto`)
      await esperar(p, 2500)
      // tocar à direita avança; segurar pausa
      const antes = (await cenaAtual(p))?.titulo
      const caixa = await p.locator('.ad').boundingBox()
      await p.mouse.click(caixa.x + caixa.width * 0.8, caixa.y + caixa.height * 0.5); await esperar(p, 1200)
      ok((await cenaAtual(p))?.titulo !== antes, `${largura}px: tocar à direita avança`)
      await p.mouse.move(caixa.x + caixa.width * 0.8, caixa.y + caixa.height * 0.5)
      await p.mouse.down(); await esperar(p, 600)
      ok(await p.locator('.ad.pausado').count() === 1, `${largura}px: segurar pausa`)
      await p.mouse.up(); await esperar(p, 300)
      ok(await p.locator('.ad.pausado').count() === 0, `${largura}px: soltar continua`)
      await p.locator('.ad-topo button[aria-label="Fechar"]').click(); await esperar(p, 600)
      ok(await p.locator('.ad').count() === 0 && !/analise-do-ano/.test(p.url()), `${largura}px: o X fecha e o endereço volta`)
      ok(!erros.length, `${largura}px: sem erro na página ${erros.join(' | ')}`)
    } finally { await t.fechar() }

    // ---------- o Kairo do canto oferece a análise ----------
    if (largura > 500) {
      const { t: t2, p: p2, erros: e2 } = await abrir(marina, largura)
      try {
        let ofereceu = false
        for (const tela of ['inicio', 'metas', 'cartoes', 'lancamentos', 'ano', 'dividas']) {
          await p2.goto(t2.url + '#/' + tela)
          // voando, o balão é .kairo-voador-fala; parado no canto, .kairo-balao
          let balao = ''
          for (let k = 0; k < 14 && !/Análise de 2026/.test(balao); k++) {
            await esperar(p2, 500)
            balao = ((await p2.evaluate(() => document.querySelector('.kairo-voador-fala, .kairo-balao')?.textContent)) ?? '').replace(/\s+/g, ' ')
          }
          if (/Análise de 2026/.test(balao)) {
            ofereceu = true
            await foto(p2, `marina-${largura}-kairo-oferece`)
            await p2.locator('.kairo-voador-fala, .kairo-balao-texto').first().click(); await esperar(p2, 600)
            ok(await p2.locator('.ad').count() === 1, `${largura}px: tocar no balão do Kairo abre a análise (em ${tela})`)
            break
          }
        }
        ok(ofereceu, `${largura}px: o Kairo do canto oferece a análise em outra tela`)
        ok(!e2.length, `${largura}px: sem erro na página ${e2.join(' | ')}`)
      } finally { await t2.fechar() }
    }

    // ---------- Diego: outra edição ----------
    const { t: t3, p: p3, erros: e3 } = await abrir(virada, largura)
    try {
      await p3.goto(t3.url + '#/analise-do-ano'); await esperar(p3, 4000)
      const pronto = await p3.locator('.ad').count() === 1
      ok(pronto, `${largura}px: a análise do Diego abre`)
      if (pronto) {
        await esperar(p3, 2600)
        const cenas = await assistir(p3, largura, 'diego')
        const cores = await p3.evaluate(() => getComputedStyle(document.querySelector('.ad')).getPropertyValue('--a'))
        console.log(`      Diego: ${cenas.length} cenas, cor ${cores}, ${cenas[cenas.length - 1]?.detalhe}`)
        for (const c of cenas) console.log(`      · ${c.rotulo} | ${c.numero ? c.numero + ' | ' : ''}${c.titulo} | ${c.fala}`)
        ok(cenas.every((c) => !/undefined|NaN|\{\d\}|null/.test(c.titulo + c.fala + c.detalhe + c.rotulo + c.numero)), `${largura}px: Diego, nenhum texto quebrado`)
        ok(/Edição nº 26-/.test(cenas[cenas.length - 1]?.detalhe ?? ''), `${largura}px: Diego tem a sua edição`)
      }
      ok(!e3.length, `${largura}px: sem erro na página ${e3.join(' | ')}`)
    } finally { await t3.fechar() }
  }

  // ---------- antes de dezembro e sem animação ----------
  {
    const { t, p, erros } = await abrir(marina, 1440, { data: '2026-11-20T10:00:00' })
    try {
      await p.goto(t.url + '#/analise'); await esperar(p, 3500)
      const txt = (await p.locator('.cda').innerText().catch(() => '')).replace(/\s+/g, ' ')
      ok(/abre em dezembro/.test(txt) && (await p.locator('.cda-pronta').count()) === 0, `em novembro: o cartão avisa que abre em dezembro ("${txt.slice(0, 90)}")`)
      await foto(p, 'marina-novembro')
      ok(!erros.length, `novembro: sem erro na página ${erros.join(' | ')}`)
    } finally { await t.fechar() }
  }
  {
    const { t, p, erros } = await abrir(marina, 390, { reduzido: true })
    try {
      await p.goto(t.url + '#/analise'); await esperar(p, 3000)
      await p.locator('.cda-pronta button').click(); await esperar(p, 600)
      ok(await p.locator('.ad-chegada').count() === 0 && await p.locator('.ad-cena').count() === 1, 'animações reduzidas: sem túnel, direto na primeira cena')
      const a = (await cenaAtual(p))?.titulo
      await esperar(p, 9000)
      ok((await cenaAtual(p))?.titulo === a, 'animações reduzidas: a cena não avança sozinha')
      await p.keyboard.press('ArrowRight'); await esperar(p, 400)
      ok((await cenaAtual(p))?.titulo !== a, 'animações reduzidas: avança no toque ou na seta')
      await foto(p, 'marina-reduzido')
      ok(!erros.length, `reduzido: sem erro na página ${erros.join(' | ')}`)
    } finally { await t.fechar() }
  }
})().catch((e) => { console.error(e); process.exitCode = 1 })
