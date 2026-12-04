// O Kairo do topo do Consultor vivo (components/KairoArrancavel.tsx): cumprimenta ao entrar (girando em 3D); curioso com o
// ponteiro em cima; cutucadas por região (barriga: cócegas; olho: dor; lado: vira para ver) e irritado com cutucadas demais;
// de costas depois de muitas, e o carinho desvira; carinho (mouse de um lado para o outro) com corações; puxado, estica e sai com "plop" furioso, com bracinhos e a seta nossa
// no lugar do ponteiro; balançado, fica tonto (espiral e estrelas) e, parado, cambaleia e sacode a cabeça; batido na borda,
// "Ai!" e estrelas; parado no ponteiro, ele se solta, empurra a seta e volta voando emburrado; puxado sem parar, não foge;
// solto no ar, cai (a tela acompanha), se esborracha no fim da página e volta para cima de um de cinco jeitos (escalada,
// portal, helicóptero, balão, foguete; em cinco tombos, os cinco); cinco jeitos de segurar (pelo lugar onde pega; a rodinha
// troca) e cinco lutas para se soltar (em rodízio), sempre com as mãos na seta; cutucado demais, às vezes apita e chama o
// pato, que leva o cursor no bico por 5 s (sem cliques) e devolve onde o mouse estiver (Esc devolve antes);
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
    solto: !!a, fase: document.querySelector('.ka-casa')?.dataset.fase, subida: document.querySelector('.ka-casa')?.dataset.subida,
    pega: document.querySelector('.ka-casa')?.dataset.pega, luta: document.querySelector('.ka-casa')?.dataset.luta,
    // as mãos tocam a seta: algum braço passa por cima do desenho da seta
    tocaSeta: (() => {
      const st = document.querySelector('.ka-seta path')?.getBoundingClientRect()
      if (!st) return false
      return [...document.querySelectorAll('.ka-ator .ka-braco')].some((b) => {
        const r = b.getBoundingClientRect()
        return Number(getComputedStyle(b.closest('svg')).opacity) > 0.5 && r.right > st.left && r.left < st.right && r.bottom > st.top && r.top < st.bottom
      })
    })(), a: a && { x: a.left + a.width / 2, y: a.top + a.height / 2 }, scroll: scrollY, max: document.documentElement.scrollHeight - innerHeight,
    efeitos: [...document.querySelectorAll('.ka-efeitos > span, .ka-galo, .ka-curativo')].map((e) => e.className),
    fala: document.querySelector('.ka-fala')?.textContent ?? null, seta: !!document.querySelector('.ka-seta'),
    semPonteiro: document.documentElement.classList.contains('ka-segurando'), anima: document.querySelector('.ka-anima')?.className,
    bracos: Math.max(...[...document.querySelectorAll((document.querySelector('.ka-ator') ? '.ka-ator' : '.ka-casa') + ' .ka-bracos')].map((b) => Number(getComputedStyle(b).opacity)), 0),
    ro: Number((document.querySelector('.ka-ator .ka-corpo') || document.querySelector('.ka-casa .ka-corpo'))?.style.getPropertyValue('--ro') || 1),
    yx: Number((document.querySelector('.ka-ator .ka-corpo') || document.querySelector('.ka-casa .ka-corpo'))?.style.getPropertyValue('--yx') || 0),
    estrelas: !!document.querySelector('.ka-estrelas'), coracoes: !!document.querySelector('.ka-coracoes'),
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
  // o sorteio fixo num número alto: nas cutucadas, sem o pato (que tem a parte dele, mais adiante)
  await p.addInitScript(() => { Math.random = () => 0.9 })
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
  await p.mouse.move(c.x + 22, c.y - 6, { steps: 5 })
  const desc = await ate(p, (_, k) => k === 'curioso' || k === 'desconfiado', 1500)
  ok(!desc.esgotou, `com o ponteiro em cima, ele fica curioso (${desc.c})`)
  const vira = await ate(p, (x) => Math.abs(x.yx) > 0.5, 1500)
  ok(!vira.esgotou, 'e vira o corpo em 3D para o ponteiro (o rosto anda pela esfera)')
  await foto(p, '02-desconfiado')
  const verg = await ate(p, (_, k) => k === 'envergonhado', 4000)
  ok(!verg.esgotou, 'com o ponteiro parado em cima, ele fica sem graça (cora)')

  // 3. clique: cócegas; muitos cliques: irritado
  await p.mouse.click(c.x, c.y + 20)
  const coc = await ate(p, (_, k) => k === 'cocegas', 1000)
  ok(!coc.esgotou, 'cutucada na barriga faz cócegas')
  await foto(p, '03-cocegas')
  await esperar(p, 1300)
  await p.mouse.click(c.x, c.y)
  const olho = await ate(p, (x, k) => k === 'dor' || k === 'boop', 1000)
  ok(!olho.esgotou, `cutucada no olho: dor ("${olho.e.fala}")`)
  await esperar(p, 1300)
  await p.mouse.click(c.x + 24, c.y)
  const lado = await ate(p, (x, k) => k === 'curioso' && Math.abs(x.yx) > 3, 1200)
  ok(!lado.esgotou, 'cutucada no lado: ele vira em 3D para ver quem foi')
  await esperar(p, 1300)
  for (let i = 0; i < 4; i++) { await p.mouse.click(c.x, c.y + 20); await esperar(p, 90) }
  const irr = await ate(p, (x, k) => k === 'irritado' || x.fala === 'Para com isso!', 1000)
  ok(!irr.esgotou, 'cutucadas demais irritam ("Para com isso!")')
  // cada cutucada empurra o corpo (alguns cliques rápidos caem no vazio): cutuca até ele virar de costas
  for (let i = 0; i < 14 && (await estado(p)).ro > 0.5; i++) { await p.mouse.click(c.x, c.y + 20); await esperar(p, 160) }
  await p.mouse.move(c.x + 300, c.y + 300)
  const costas = await ate(p, (x) => x.ro < 0.2, 2500)
  ok(!costas.esgotou, 'cutucado demais, vira de costas (o rosto some)')
  await foto(p, '03b-de-costas')
  // carinho: mouse passando de um lado para o outro por cima dele
  await p.mouse.move(c.x - 20, c.y)
  for (let i = 0; i < 18; i++) { await p.mouse.move(c.x + (i % 2 ? 16 : -16), c.y + (i % 3) * 3, { steps: 4 }); await esperar(p, 40) }
  const car = await ate(p, (x, k) => x.coracoes && x.ro > 0.8 && (k === 'carinho' || k === 'apaixonado'), 2500)
  ok(!car.esgotou, 'o carinho desvira ele e dá corações')
  await foto(p, '03c-carinho')
  await p.mouse.move(c.x + 300, c.y + 300)
  await esperar(p, 9000)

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
  await esperar(p, 400)
  ok((await estado(p)).bracos > 0.5, 'mostra os bracinhos (presos no corpo)')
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
  const rec = await ate(p, (_, k) => k === 'sacudindo', 8000)
  ok(rec.visto.caras.has('zonzo') && !rec.esgotou, 'parou de balançar: fica zonzo, cambaleia e sacode a cabeça para voltar ao normal')

  // 6. parado no ponteiro, ele se solta, empurra a seta e volta voando emburrado
  const fuga = await ate(p, (x) => !x.solto, 12000)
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
  const caiu = await ate(p, (x) => x.fase === 'chao', 12000, vistoQueda)
  ok(!caiu.esgotou, 'solto, ele cai e se esborracha no chão')
  ok(caiu.e.scroll > antes + 200 && caiu.e.scroll >= caiu.e.max - 5, `a tela acompanhou até o fim da página (${antes} → ${Math.round(caiu.e.scroll)} de ${caiu.e.max})`)
  // (três batidas seguidas na parede, logo antes, fazem ele cair chorando)
  ok(['gritando', 'tonto', 'chorando'].some((c) => vistoQueda.caras.has(c)), `caiu gritando (ou tonto, ou chorando): ${[...vistoQueda.caras].join(', ')}`)
  ok(caiu.e.a && caiu.e.a.y > 0 && caiu.e.a.y < 900, 'ele aparece na tela durante o tombo')
  await foto(p, '09-esborrachado')
  const tonto2 = await ate(p, (_, k) => k === 'sacudindo', 9000, vistoQueda)
  ok(vistoQueda.caras.has('atordoado') && vistoQueda.caras.has('zonzo') && !tonto2.esgotou, 'levanta atordoado (X), fica zonzo e sacode a cabeça')
  const subindo = await ate(p, (x) => (x.fase === 'escalando' || x.fase === 'subindo') && x.scroll < caiu.e.scroll - 100, 15000)
  ok(!subindo.esgotou, `volta para cima (${subindo.e.subida}) e a tela sobe junto`)
  if (subindo.e.subida === 'escalada') ok(subindo.e.ro < 0.2, 'escala de costas (o rosto some)')
  ok(subindo.e.a && subindo.e.a.y > 0 && subindo.e.a.y < 900, 'ele continua à vista enquanto sobe')
  await foto(p, '10-subindo')
  const voltou = await ate(p, (x) => !x.solto, 15000)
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
  const alivio = await ate(p, (x) => !x.solto && x.fala === 'Ufa!', 2000)
  ok(!alivio.esgotou, 'solto perto de casa, volta ("Ufa!")')
  await esperar(p, 2000)
  await arrancar(p, { dx: 100, dy: 200 })
  await ate(p, (x) => x.solto, 1000)
  await p.keyboard.press('Escape')
  const esc = await ate(p, (x) => !x.semPonteiro && x.solto, 1000)
  ok(!esc.esgotou, 'Esc solta ele (e o ponteiro volta)')
  await p.mouse.up()
  await ate(p, (x) => !x.solto, 30000)

  // 9b. consistência: tonto posto de volta em casa continua tonto até passar
  await esperar(p, 3000)
  const c4 = await centroDeCasa(p)
  await arrancar(p, { dx: 120, dy: 200 })
  await ate(p, (x) => x.solto, 1000)
  let bx = c4.x + 120
  for (let i = 0; i < 26; i++) { bx += i % 2 ? 90 : -90; await p.mouse.move(bx, c4.y + 200, { steps: 3 }); await esperar(p, 25) }
  await p.mouse.move(c4.x, c4.y + 6, { steps: 8 })
  await p.mouse.up()
  const emCasaTonto = await ate(p, (x) => !x.solto, 2000)
  await esperar(p, 300)
  const t2 = await estado(p)
  ok(!emCasaTonto.esgotou && t2.estrelas, 'tonto posto de volta no lugar continua tonto em casa (estrelas)')
  const passou = await ate(p, (x) => !x.estrelas, 10000)
  ok(!passou.esgotou && passou.visto.caras.has('sacudindo'), 'em casa, ele se recupera sozinho (sacode a cabeça)')

  // 9c. pegar no meio da volta para cima: reclama
  await esperar(p, 2000)
  const c5 = await centroDeCasa(p)
  await arrancar(p, { dx: 200, dy: 220 })
  await ate(p, (x) => x.solto, 1000)
  await p.mouse.move(640, 420, { steps: 8 }); await esperar(p, 800)
  await p.mouse.up()
  const escala = await ate(p, (x) => x.fase === 'escalando' || x.fase === 'andando' || x.fase === 'subindo', 25000)
  await esperar(p, 400)
  const ea = (await estado(p)).a
  if (!escala.esgotou && ea) {
    await p.mouse.move(ea.x, ea.y); await p.mouse.down()
    const quase = await ate(p, (x) => x.fala === 'Ei! Eu tava quase lá!' || x.fala === 'Ei! Eu tava indo!', 1200)
    ok(!quase.esgotou, `pego no meio da volta (${escala.e.subida}), reclama ("${quase.e.fala}")`)
    await esperar(p, 700)
    const sobras = await p.locator('.ka-pela-pagina [data-k], .ka-arma, .ka-balao, .ka-foguete').count()
    ok((await estado(p)).fase === 'preso' && sobras === 0, `pego, os adereços e o resto somem (${sobras} sobrando)`)
    await p.mouse.move(c5.x, c5.y + 6, { steps: 10 }); await p.mouse.up()
  } else ok(false, 'chegou a voltar para cima para ser pego')
  await ate(p, (x) => !x.solto, 30000)

  // 9d. os cinco jeitos de segurar (pelo lugar onde pega), com as mãos na seta
  const lugares = { cangote: [0, -0.7], umaMao: [0.6, 0], abracado: [0, 0.65], duasMaos: [0, 0.05], bracoEsticado: [-0.85, 0.3] }
  for (const [nome, [lx, ly]] of Object.entries(lugares)) {
    await p.evaluate(() => scrollTo(0, 0)); await esperar(p, 1500)
    const cc = await p.evaluate(() => { const b = document.querySelector('.ka-casa').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 } })
    const gx = cc.x + lx * cc.r, gy = cc.y + ly * cc.r
    await p.mouse.move(gx, gy); await p.mouse.down()
    for (let i = 1; i <= 12; i++) await p.mouse.move(gx + i * 14, gy + i * 24, { steps: 2 })
    await esperar(p, 650)
    const e = await estado(p)
    ok(e.pega === nome, `pegando ${nome === 'cangote' ? 'pela cabeça' : nome === 'umaMao' ? 'pelo lado' : nome === 'abracado' ? 'por baixo' : nome === 'duasMaos' ? 'pelo meio' : 'pela borda'}: segura de "${e.pega}"`)
    if (nome !== 'cangote') ok(e.tocaSeta, `  ${nome}: a mão dele toca a seta`)
    await p.mouse.move(cc.x, cc.y + 4, { steps: 10 }); await p.mouse.up()
    await ate(p, (x) => !x.solto, 6000)
  }
  // a rodinha troca o jeito de segurar
  await esperar(p, 1500)
  const c6 = await centroDeCasa(p)
  await arrancar(p, { dx: 140, dy: 240 })
  await ate(p, (x) => x.solto, 1000)
  const antesRoda = (await estado(p)).pega
  await p.mouse.wheel(0, 120); await esperar(p, 300)
  ok((await estado(p)).pega !== antesRoda, `a rodinha troca o jeito de segurar (${antesRoda} → ${(await estado(p)).pega})`)
  await p.mouse.move(c6.x, c6.y + 4, { steps: 10 }); await p.mouse.up()
  await ate(p, (x) => !x.solto, 6000)

  // 9e. as cinco lutas para se soltar, em rodízio, sempre com a mão na seta (página recarregada: o rodízio recomeça)
  const recarregar = async () => {
    await p.reload()
    await p.waitForSelector('.ka-casa .kairo', { timeout: 20000 })
    for (let i = 0; i < 80 && (await p.locator('.abertura, .obra').count()); i++) await esperar(p, 250)
    await esperar(p, 3500)
  }
  await recarregar()
  const c7 = await centroDeCasa(p)
  await p.mouse.move(c7.x, c7.y); await p.mouse.down()
  for (let i = 1; i <= 12; i++) await p.mouse.move(c7.x + i * 14, c7.y + i * 24, { steps: 2 })
  const lutas = new Set(), naSeta = new Set()
  const lx0 = c7.x + 168, ly0 = c7.y + 288
  for (let v = 0; v < 14 && lutas.size < 5; v++) {
    // se ele fugiu, pega de novo
    if ((await estado(p)).fase !== 'preso') {
      await p.mouse.up()
      await ate(p, (x) => !x.solto, 8000)
      await esperar(p, 800)
      await p.mouse.move(c7.x, c7.y); await p.mouse.down()
      for (let i = 1; i <= 12; i++) await p.mouse.move(c7.x + i * 14, c7.y + i * 24, { steps: 2 })
    }
    await ate(p, (x) => !!x.luta, 9000)
    await esperar(p, 500)
    const e = await estado(p)
    if (e.luta) { lutas.add(e.luta); if (e.tocaSeta) naSeta.add(e.luta) }
    // um puxão comprido para um lado só (sacudir deixaria ele tonto) e volta devagar
    const ida = v % 2 ? -1 : 1
    for (let i = 1; i <= 10; i++) { await p.mouse.move(lx0 + ida * i * 30, ly0, { steps: 1 }); await esperar(p, 25) }
    await ate(p, (x) => !x.luta, 3000)
    await p.mouse.move(lx0, ly0, { steps: 20 })
  }
  ok(lutas.size === 5, `luta de cinco jeitos diferentes (${[...lutas].join(', ')})`)
  ok(naSeta.size === lutas.size, `em todas, as mãos tocam a seta (${[...naSeta].join(', ')})`)
  await p.mouse.move(c7.x, c7.y + 4, { steps: 10 }); await p.mouse.up()
  await ate(p, (x) => !x.solto, 6000)

  // 9f. os cinco jeitos de voltar para cima (em cinco tombos, os cinco), todos chegando em casa
  await recarregar()
  const subidas = new Set()
  for (let n = 0; n < 5; n++) {
    await p.evaluate(() => scrollTo(0, 0)); await esperar(p, 2500)
    await arrancar(p, { dx: 200, dy: 220 })
    await ate(p, (x) => x.solto, 1000)
    await p.mouse.move(640, 420, { steps: 8 }); await esperar(p, 300)
    await p.mouse.up()
    const sub = await ate(p, (x) => x.fase === 'subindo' || x.fase === 'andando' || x.fase === 'escalando', 25000)
    const jeito = sub.e.subida
    const volta = await ate(p, (x) => !x.solto && x.fase === 'casa', 40000)
    ok(!volta.esgotou, `  tombo ${n + 1}: voltou para cima de ${jeito}`)
    if (jeito) subidas.add(jeito)
  }
  ok(subidas.size === 5, `em cinco tombos, os cinco jeitos de subir (${[...subidas].join(', ')})`)
  await esperar(p, 1500)
  const sobrou = await p.locator('.ka-pela-pagina [data-k], .ka-arma, .ka-balao, .ka-foguete').count()
  ok(sobrou === 0, `depois das subidas, nada sobra pela página (${sobrou})`)

  // 9g. cutucado demais, às vezes ele apita e chama o pato, que rouba o cursor por 5 s e devolve onde o mouse estiver
  await p.addInitScript(() => { Math.random = () => 0.1 }) // "às vezes" vira "sempre" no teste
  const cenaDoPato = async (comEsc) => {
    await recarregar()
    const cp = await centroDeCasa(p)
    for (let i = 0; i < 10 && !(await p.locator('.ka-apito').count()); i++) { await p.mouse.click(cp.x, cp.y + 20); await esperar(p, 150) }
    ok((await p.locator('.ka-apito').count()) === 1, `${comEsc ? '(Esc) ' : ''}cutucado demais, ele saca o apito`)
    await p.mouse.move(700, 450, { steps: 5 })
    const t0 = Date.now()
    let roubou = false
    while (Date.now() - t0 < 9000) {
      if (await p.evaluate(() => document.documentElement.classList.contains('ka-sem-ponteiro') && !!document.querySelector('.ka-pato.com-seta') && !!document.querySelector('.ka-bloqueio'))) { roubou = true; break }
      await esperar(p, 50)
    }
    ok(roubou, `${comEsc ? '(Esc) ' : ''}o pato vem e leva o cursor no bico (o ponteiro some e os cliques param)`)
    const roubouEm = Date.now()
    if (!comEsc) {
      const antes = await p.evaluate(() => location.hash)
      await esperar(p, 1200)
      await p.mouse.click(120, 300)
      ok((await p.evaluate(() => location.hash)) === antes, 'sem o cursor, o clique não faz nada')
      await p.mouse.move(520, 620, { steps: 4 })
    } else {
      await esperar(p, 900)
      await p.keyboard.press('Escape')
    }
    // anota onde o pato está no instante em que o cursor volta
    await p.evaluate(() => {
      window.__soltou = null
      new MutationObserver((_, ob) => {
        if (document.documentElement.classList.contains('ka-sem-ponteiro')) return
        const r = document.querySelector('[data-k="pato"]')?.getBoundingClientRect()
        window.__soltou = r ? [r.left, r.top] : null
        ob.disconnect()
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    })
    let voltou = false, onde = null
    while (Date.now() - roubouEm < 9000) {
      const e = await p.evaluate(() => ({ sem: document.documentElement.classList.contains('ka-sem-ponteiro'), bloq: !!document.querySelector('.ka-bloqueio'), pato: (() => { const r = document.querySelector('[data-k="pato"]')?.getBoundingClientRect(); return r && [r.left, r.top] })() }))
      if (!e.sem && !e.bloq) { voltou = true; onde = await p.evaluate(() => window.__soltou); break }
      await esperar(p, 40)
    }
    const durou = (Date.now() - roubouEm) / 1000
    if (comEsc) ok(voltou && durou < 4, `Esc: o pato devolve antes do tempo (${durou.toFixed(1)} s)`)
    else {
      ok(voltou && durou > 4.5 && durou < 7.5, `o pato devolve o cursor depois de uns 5 s (${durou.toFixed(1)} s)`)
      ok(onde && Math.hypot(onde[0] - 520, onde[1] - 620) < 12, `e solta a seta onde o mouse está (${onde && onde.map(Math.round)})`)
    }
    let sumiu = false
    for (let i = 0; i < 60; i++) { if (!(await p.locator('[data-k="pato"]').count())) { sumiu = true; break } await esperar(p, 100) }
    ok(sumiu, `${comEsc ? '(Esc) ' : ''}depois, o pato vai embora`)
  }
  await cenaDoPato(false)
  await cenaDoPato(true)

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
    const vm = await ate(q, (x) => !x.solto, 40000)
    ok(!vm.esgotou, 'no celular, ele cai e volta para casa')
    ok(errosM.length === 0, `nada deu erro no celular${errosM.length ? ': ' + errosM.join(' | ') : ''}`)
  } else console.log('(o Consultor do celular usa outro topo: sem o Kairo arrancável)')
  await m.fechar()
})().catch((e) => { console.error(e); process.exit(1) })
