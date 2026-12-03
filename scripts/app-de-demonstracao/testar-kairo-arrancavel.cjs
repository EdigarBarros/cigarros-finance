// O Kairo do topo do Consultor vivo (components/KairoArrancavel.tsx): cumprimenta ao entrar; desconfia do ponteiro em cima;
// cócegas no clique e irritado com cliques demais; puxado, estica e sai com "plop" furioso, com bracinhos e a seta nossa
// no lugar do ponteiro; balançado, fica tonto (espiral e estrelas) e, parado, cambaleia e sacode a cabeça; batido na borda,
// "Ai!" e estrelas; parado no ponteiro, ele se solta, empurra a seta e volta voando emburrado; puxado sem parar, não foge;
// solto no ar, cai (a tela acompanha), se esborracha no fim da página, levanta e escala de volta (a tela acompanha);
// solto perto de casa, volta aliviado; Esc solta; no celular, dá para arrancar com o dedo; com "Animações reduzidas" não
// sai do lugar. Nada dá erro na página e o ponteiro de verdade volta no fim.
// Uso (depois do build com fake.supabase.co do README desta pasta): node scripts/app-de-demonstracao/testar-kairo-arrancavel.cjs
// Com FOTOS=pasta, salva capturas.
const path = require('path')
const R = path.join(__dirname, '..', '..')
const { iniciar } = require(R + '/scripts/app-de-demonstracao/servidor-falso.cjs')
const demo = require(R + '/scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) process.exitCode = 1 }
const FOTOS = process.env.FOTOS
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: path.join(FOTOS, nome + '.png') }) }
const esperar = (p, ms) => p.waitForTimeout(ms)

/** A careta (classe c-*) do Kairo em casa ou solto. */
const cara = (p) => p.evaluate(() => {
  const k = document.querySelector('.ka-ator .kairo') || document.querySelector('.ka-casa .kairo')
  return k ? [...k.classList].find((c) => c.startsWith('c-'))?.slice(2) : null
})
const estado = (p) => p.evaluate(() => {
  const a = document.querySelector('.ka-ator')?.getBoundingClientRect()
  return {
    solto: !!a, fase: document.querySelector('.ka-casa')?.dataset.fase, a: a && { x: a.left + a.width / 2, y: a.top + a.height / 2 }, scroll: scrollY, max: document.documentElement.scrollHeight - innerHeight,
    efeitos: [...document.querySelectorAll('.ka-efeitos > span, .ka-galo, .ka-curativo')].map((e) => e.className),
    fala: document.querySelector('.ka-fala')?.textContent ?? null, seta: !!document.querySelector('.ka-seta'),
    semPonteiro: document.documentElement.classList.contains('ka-segurando'), anima: document.querySelector('.ka-anima')?.className,
    bracos: getComputedStyle(document.querySelector('.ka-bracos') ?? document.body).opacity,
  }
})
/** Espera uma condição (sobre o estado) por até `ms`, anotando as caras e falas que passaram. */
async function ate(p, cond, ms = 8000, visto = { caras: new Set(), falas: new Set() }) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    const e = await estado(p)
    const c = await cara(p)
    if (c) visto.caras.add(c)
    if (e.fala) visto.falas.add(e.fala)
    if (cond(e, c)) return { e, c, visto }
    await esperar(p, 60)
  }
  return { e: await estado(p), c: await cara(p), visto, esgotou: true }
}
const centroDeCasa = (p) => p.evaluate(() => { const r = document.querySelector('.ka-casa').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })

/** Arranca o Kairo do topo puxando devagar até ele sair. */
async function arrancar(p, para = { dx: 160, dy: 220 }) {
  const c = await centroDeCasa(p)
  await p.mouse.move(c.x, c.y)
  await p.mouse.down()
  for (let i = 1; i <= 14; i++) await p.mouse.move(c.x + (para.dx * i) / 14, c.y + (para.dy * i) / 14, { steps: 2 })
  return { x: c.x + para.dx, y: c.y + para.dy }
}

;(async () => {
  const t = await iniciar({ perfil: demo.perfil, dados: demo.dados, porta: 4815 })
  const p = t.page
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  await p.goto(`${t.url}#/analise`)
  await p.waitForSelector('.ka-casa .kairo', { timeout: 20000 })
  // espera a abertura e a obra (se houver) acabarem
  for (let i = 0; i < 80 && (await p.locator('.abertura, .obra').count()); i++) await esperar(p, 250)

  // 1. ao entrar, ele cumprimenta
  const oi = await ate(p, (e) => e.fala === 'Oi!', 5000)
  ok(!oi.esgotou, `ao entrar ele cumprimenta ("Oi!"), com a cara ${[...oi.visto.caras].join(', ')}`)
  await foto(p, '01-oi')
  await esperar(p, 3200)

  // 2. o ponteiro em cima: desconfia; e fica sem graça se o ponteiro fica
  const c = await centroDeCasa(p)
  await p.mouse.move(c.x + 200, c.y + 100)
  await p.mouse.move(c.x, c.y, { steps: 5 })
  const desc = await ate(p, (_, k) => k === 'desconfiado', 1500)
  ok(!desc.esgotou, 'com o ponteiro em cima, ele desconfia')
  await foto(p, '02-desconfiado')
  const verg = await ate(p, (_, k) => k === 'envergonhado', 4000)
  ok(!verg.esgotou, 'com o ponteiro parado em cima, ele fica sem graça (cora)')

  // 3. clique: cócegas; muitos cliques: irritado
  await p.mouse.click(c.x, c.y)
  const coc = await ate(p, (_, k) => k === 'cocegas', 1000)
  ok(!coc.esgotou, 'um clique faz cócegas')
  await foto(p, '03-cocegas')
  for (let i = 0; i < 4; i++) { await p.mouse.click(c.x, c.y); await esperar(p, 90) }
  const irr = await ate(p, (_, k) => k === 'irritado', 1000)
  ok(!irr.esgotou && (irr.visto.falas.has('Para com isso!') || (await estado(p)).fala === 'Para com isso!'), 'cliques demais irritam ("Para com isso!")')
  await p.mouse.move(c.x + 300, c.y + 300)
  await esperar(p, 2200)

  // 4. arrancar: estica, sai com plop e fica furioso, com braços e a seta nossa
  const c2 = await centroDeCasa(p)
  await p.mouse.move(c2.x, c2.y)
  await p.mouse.down()
  await p.mouse.move(c2.x + 20, c2.y + 30, { steps: 4 })
  const esticando = await p.evaluate(() => ({ t: document.querySelector('.ka-casa .ka-giro').style.transform, k: [...document.querySelector('.ka-casa .kairo').classList].join(' ') }))
  ok(/scale/.test(esticando.t) && /c-esforco/.test(esticando.k), 'puxado um pouco, ele estica fazendo força (>_<)')
  await foto(p, '04-esticando')
  for (let i = 1; i <= 10; i++) await p.mouse.move(c2.x + 20 + i * 14, c2.y + 30 + i * 18, { steps: 2 })
  let e = await ate(p, (x) => x.solto, 1500)
  ok(e.e.solto, 'puxado mais, ele sai do lugar')
  ok(await p.locator('.ka-buraco').count() === 1, 'fica o lugar vazio no topo')
  ok(e.e.seta && e.e.semPonteiro, 'o ponteiro some e a seta nossa aparece (ele pode empurrá-la)')
  await esperar(p, 150)
  const brava = await ate(p, (_, k) => k === 'furioso' || k === 'assustado', 800)
  ok(!brava.esgotou, `saiu bravo/assustado (${[...brava.visto.caras].join(', ')}), dizendo ${[...brava.visto.falas].join(', ') || '—'}`)
  ok(Number((await estado(p)).bracos) > 0.5, 'mostra os bracinhos')
  await foto(p, '05-arrancado')

  // 5. puxado sem parar, ele não consegue fugir
  let px = c2.x + 160, py = c2.y + 210
  for (let i = 0; i < 40; i++) { px += i % 2 ? 60 : -60; await p.mouse.move(px, py + (i % 3) * 10, { steps: 3 }); await esperar(p, 40) }
  e = await ate(p, () => true, 10)
  ok(e.e.solto, 'puxado e mexido sem parar, ele continua preso')
  // e ficou tonto de tanto balançar
  ok(e.visto.caras.has('tonto') || (await cara(p)) === 'tonto' || e.e.efeitos.some((x) => /estrelas/.test(x)), 'balançado de um lado para o outro, fica tonto (espiral e estrelas)')
  await foto(p, '06-tonto')
  // parou de balançar: cambaleia e sacode a cabeça
  const rec = await ate(p, (_, k) => k === 'sacudindo', 3500)
  ok(rec.visto.caras.has('zonzo') && !rec.esgotou, 'parou de balançar: fica zonzo, cambaleia e sacode a cabeça para voltar ao normal')

  // 6. parado no ponteiro, ele se solta, empurra a seta e volta voando emburrado
  const fuga = await ate(p, (x) => !x.solto, 9000)
  ok(!fuga.esgotou, `parado, ele foge (passou por ${[...fuga.visto.caras].join(', ')})`)
  ok(fuga.visto.caras.has('esforco'), 'lutou para se soltar com cara de esforço')
  ok(fuga.visto.falas.has('Me solta!'), 'disse "Me solta!"')
  await esperar(p, 120)
  const emb = await ate(p, (_, k) => k === 'emburrado', 1500)
  ok(!emb.esgotou, 'chegou em casa emburrado, de braços cruzados')
  await foto(p, '07-emburrado')
  await p.mouse.up()
  ok(!(await estado(p)).semPonteiro, 'o ponteiro de verdade voltou')
  await esperar(p, 6000)

  // 7. batido na borda da janela: "Ai!" e estrelas
  await p.mouse.move(600, 500)
  const solto2 = await arrancar(p, { dx: 300, dy: 300 })
  await ate(p, (x) => x.solto, 1000)
  await esperar(p, 300)
  await p.mouse.move(solto2.x + 200, solto2.y, { steps: 3 })
  await esperar(p, 120)
  await p.mouse.move(2, solto2.y, { steps: 2 })
  const bateu = await ate(p, (x) => x.efeitos.some((z) => /pow/.test(z)) || x.fala === 'Ai!' || x.fala === 'Ui!', 1200)
  ok(!bateu.esgotou, 'batido com força na borda, ele amassa e diz "Ai!"')
  await foto(p, '08-bateu')

  // 8. solto no ar: cai, a tela acompanha, se esborracha, levanta e escala de volta
  await p.mouse.move(500, 400, { steps: 6 })
  await esperar(p, 400)
  const antes = (await estado(p)).scroll
  await p.mouse.up()
  const vistoQueda = { caras: new Set(), falas: new Set() }
  const caiu = await ate(p, (x) => x.fase === 'chao', 7000, vistoQueda)
  ok(!caiu.esgotou, 'solto, ele cai e se esborracha no chão')
  ok(caiu.e.scroll > antes + 200 && caiu.e.scroll >= caiu.e.max - 5, `a tela acompanhou até o fim da página (${antes} → ${Math.round(caiu.e.scroll)} de ${caiu.e.max})`)
  ok(vistoQueda.caras.has('gritando') || vistoQueda.caras.has('tonto'), 'caiu gritando (ou tonto)')
  ok(caiu.e.a && caiu.e.a.y > 0 && caiu.e.a.y < 900, 'ele aparece na tela durante o tombo')
  await foto(p, '09-esborrachado')
  const tonto2 = await ate(p, (_, k) => k === 'sacudindo', 4000, vistoQueda)
  ok(vistoQueda.caras.has('atordoado') && vistoQueda.caras.has('zonzo') && !tonto2.esgotou, 'levanta atordoado (X), fica zonzo e sacode a cabeça')
  const subindo = await ate(p, (x) => !!x.a && x.scroll < caiu.e.scroll - 100, 6000)
  ok(!subindo.esgotou, 'escala de volta e a tela sobe junto')
  ok(subindo.e.a && subindo.e.a.y > 0 && subindo.e.a.y < 900, 'ele continua à vista enquanto escala')
  await foto(p, '10-escalando')
  const voltou = await ate(p, (x) => !x.solto, 9000)
  ok(!voltou.esgotou, 'chegou de volta em casa')
  await esperar(p, 400)
  ok((await estado(p)).efeitos.some((x) => /curativo/.test(x)), 'chegou com um curativo no galo')
  await foto(p, '11-curativo')
  await esperar(p, 6000)

  // 9. solto perto de casa: volta aliviado; Esc solta
  await p.evaluate(() => scrollTo(0, 0))
  const c3 = await centroDeCasa(p)
  await arrancar(p, { dx: 0, dy: 120 })
  await ate(p, (x) => x.solto, 1000)
  await p.mouse.move(c3.x, c3.y + 10, { steps: 6 })
  await esperar(p, 400)
  await p.mouse.up()
  const alivio = await ate(p, (x, k) => !x.solto && k === 'aliviado', 2000)
  ok(!alivio.esgotou, 'solto perto de casa, volta aliviado ("Ufa!")')
  await esperar(p, 2000)
  await arrancar(p, { dx: 100, dy: 200 })
  await ate(p, (x) => x.solto, 1000)
  await p.keyboard.press('Escape')
  const esc = await ate(p, (x) => !x.semPonteiro && x.solto, 1000)
  ok(!esc.esgotou, 'Esc solta ele (e o ponteiro volta)')
  await p.mouse.up()
  await ate(p, (x) => !x.solto, 14000)

  // 10. "Animações reduzidas": não sai do lugar
  await p.evaluate(() => { document.documentElement.dataset.movimento = 'reduzido' })
  await esperar(p, 6000)
  await arrancar(p, { dx: 150, dy: 200 })
  await esperar(p, 300)
  ok(!(await estado(p)).solto, 'com animações reduzidas, ele não sai do lugar')
  await p.mouse.up()
  await p.evaluate(() => { delete document.documentElement.dataset.movimento })

  ok(erros.length === 0, `nada deu erro na página${erros.length ? ': ' + erros.join(' | ') : ''}`)
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sem rolagem de lado')
  await t.fechar()

  // 11. no celular: arrancar com o dedo
  const m = await iniciar({ perfil: demo.perfil, dados: demo.dados, porta: 4816, toque: true })
  const q = m.page
  const errosM = []
  q.on('pageerror', (x) => errosM.push(x.message))
  await q.setViewportSize({ width: 390, height: 844 })
  await q.goto(`${m.url}#/analise`)
  await q.waitForTimeout(2500)
  for (let i = 0; i < 80 && (await q.locator('.abertura, .obra').count()); i++) await esperar(q, 250)
  const temKairo = await q.locator('.ka-casa').count()
  if (temKairo) {
    const cc = await centroDeCasa(q)
    const cdp = await q.context().newCDPSession(q)
    const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await toque('touchStart', cc.x, cc.y)
    for (let i = 1; i <= 16; i++) { await toque('touchMove', cc.x + i * 8, cc.y + i * 14); await esperar(q, 16) }
    const sm = await ate(q, (x) => x.solto, 1500)
    ok(sm.e.solto && !sm.e.seta, 'no celular, o dedo arranca o Kairo (sem a seta)')
    await toque('touchEnd', 0, 0)
    const vm = await ate(q, (x) => !x.solto, 16000)
    ok(!vm.esgotou, 'no celular, ele cai e volta para casa')
    ok(errosM.length === 0, `nada deu erro no celular${errosM.length ? ': ' + errosM.join(' | ') : ''}`)
  } else console.log('(o Consultor do celular usa outro topo: sem o Kairo arrancável)')
  await m.fechar()
})().catch((e) => { console.error(e); process.exit(1) })
