// O Kairo redesenhando o Consultor (components/ObraDoKairo.tsx, pages/Analise.tsx useRedesenho): ao abrir a aba com algo
// mudado desde a última visita ele sai do topo, redesenha só o que está na tela e volta; o tempo todo ele fica dentro da
// janela (no computador e no celular, sem rolagem de lado); a obra espera a abertura do app; sem mudança, nada anima; o
// botão Atualizar busca de novo (pega um lançamento feito "em outro aparelho") e diz "Tudo em dia!" quando nada mudou;
// no fim nenhum bloco fica escondido; os cinco jeitos (lápis, código, tijolos, mágica, rolo) ficam dentro da janela e o jeito
// vem em rodízio (em cinco vezes, os cinco); clicar no Kairo faz cócegas e "Pular"/Esc terminam na hora; com "Animações reduzidas" não há obra, mas o Atualizar funciona. Nada dá erro na página.
// Uso (depois do build com fake.supabase.co do README desta pasta): node scripts/app-de-demonstracao/testar-obra-do-kairo.cjs
// Com FOTOS=pasta, salva capturas.
const path = require('path')
const R = path.join(__dirname, '..', '..')
const { iniciar } = require(R + '/scripts/app-de-demonstracao/servidor-falso.cjs')
const demo = require(R + '/scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) process.exitCode = 1 }
const esperar = (p, ms = 700) => p.waitForTimeout(ms)
const FOTOS = process.env.FOTOS
/** O que ele diz enquanto faz um bloco, em qualquer um dos cinco jeitos. */
const FAZENDO = /Desenhando|Programando|Construindo|Mágica|Pintando/
const foto = async (p, nome) => { if (FOTOS) await p.screenshot({ path: path.join(FOTOS, nome + '.png') }) }

/** Faz o navegador lembrar de uma visita anterior com outra nota e outras dívidas (a próxima abertura tem "o que mudou"). */
const visitaAntiga = (p) => p.evaluate(() => {
  for (const k of Object.keys(localStorage)) if (k.startsWith('opuscash:analise:')) {
    const r = JSON.parse(localStorage.getItem(k))
    r.nota = (r.nota ?? 50) - 8
    r.dividas += 1500
    localStorage.setItem(k, JSON.stringify(r))
  }
})

/** Acompanha a obra até ela acabar: onde o Kairo esteve, o que ele falou e se algo passou da janela. */
async function acompanhar(p, { pe = 0 } = {}) {
  const r = { viu: false, falas: new Set(), fora: [], ladoMax: 0, tempo: 0 }
  const t0 = Date.now()
  for (let i = 0; i < 160; i++) {
    await esperar(p, 150)
    const m = await p.evaluate(() => {
      const k = document.querySelector('.obra-kairo.visivel .kairo-construtor')?.getBoundingClientRect()
      const f = document.querySelector('.obra-fala')?.getBoundingClientRect()
      return {
        obra: !!document.querySelector('.obra'), k: k && [k.left, k.top, k.right, k.bottom], f: f && [f.left, f.right],
        fala: document.querySelector('.obra-fala')?.textContent ?? null, lado: document.documentElement.scrollWidth - innerWidth, w: innerWidth, h: innerHeight,
      }
    })
    r.ladoMax = Math.max(r.ladoMax, m.lado)
    if (m.fala) r.falas.add(m.fala)
    if (m.k) {
      r.viu = true
      if (m.k[0] < 0 || m.k[2] > m.w || m.k[1] < 0 || m.k[3] > m.h - pe) r.fora.push(`kairo ${m.k.map(Math.round)}`)
    }
    if (m.f && (m.f[0] < 0 || m.f[1] > m.w)) r.fora.push(`fala ${m.f.map(Math.round)}`)
    if (r.viu && !m.obra) break
  }
  r.tempo = Date.now() - t0
  r.acabou = !(await p.locator('.obra').count())
  return r
}

/** Depois da obra: nenhum bloco do Consultor ficou apagado ou cortado, e o Kairo do topo voltou. */
const tudoDePe = (p, casa) => p.evaluate((casa) => {
  const blocos = [...document.querySelectorAll('.analise section, .analise .cartao, .analise .peca')]
  const apagados = blocos.filter((b) => getComputedStyle(b).opacity !== '1' || b.getAnimations().some((a) => a.effect?.getKeyframes().some((k) => 'clipPath' in k || 'clip-path' in k)))
  const k = document.querySelector(casa)
  return { apagados: apagados.length, casa: k ? getComputedStyle(k).opacity : null, obra: document.querySelectorAll('.obra').length }
}, casa)

;(async () => {
  // ---------- computador ----------
  {
    const t = await iniciar({ perfil: { ...demo.perfil, detalhe: 'equilibrado' }, dados: structuredClone(demo.dados), porta: 5300 + Math.floor(Math.random() * 60), dpr: 1 })
    const p = t.page
    const erros = []
    p.on('pageerror', (e) => erros.push(e.message))
    try {
      await p.setViewportSize({ width: 1440, height: 900 })
      await p.goto(t.url + '#/analise'); await esperar(p, 3000)
      ok(await p.locator('.obra').count() === 0, 'computador: a primeira visita, sem nada mudado, não anima')
      await p.goto(t.url + '#/inicio'); await esperar(p, 800)
      await visitaAntiga(p)
      await p.reload(); await esperar(p, 300)
      await p.evaluate(() => { location.hash = '#/analise' })
      const comAbertura = await p.evaluate(() => document.documentElement.hasAttribute('data-abertura'))
      const kairoAtrasDaAbertura = comAbertura && await p.evaluate(() => Boolean(document.querySelector('.obra-kairo.visivel')))
      ok(!kairoAtrasDaAbertura, 'computador: a obra espera a abertura do app sair')
      // no começo da obra: o cartão do topo diz (e anuncia) que está refazendo, e o Tab não cai em bloco apagado
      await p.waitForSelector('.an-mudou.ao-vivo.refazendo', { timeout: 8000 })
      const inicio = await p.evaluate(() => {
        const s = document.querySelector('.an-mudou.ao-vivo')
        return { rotulo: s.getAttribute('aria-label'), vivo: s.querySelector('.an-mudou-textos').getAttribute('aria-live') }
      })
      ok(inicio.rotulo === 'Refazendo sua tela…' && inicio.vivo === 'polite', `computador: durante a obra, o leitor de tela ouve "Refazendo sua tela…" (${JSON.stringify(inicio)})`)
      // a partir do título do cabeçalho (o Atualizar fica desabilitado durante a obra e não recebe foco)
      await p.evaluate(() => { const h = document.querySelector('.an-cabecalho h1'); h.tabIndex = -1; h.focus() })
      const focados = []
      for (let i = 0; i < 6; i++) {
        await p.keyboard.press('Tab')
        focados.push(await p.evaluate(() => {
          const el = document.activeElement
          // apagado pela obra: algum ancestral com a animação que leva a opacidade a 0 e fica lá (fill forwards)
          let x = el, apagado = false
          while (x && x !== document.body) {
            if (x.getAnimations().some((a) => a.effect?.getTiming().fill === 'forwards' && a.effect.getKeyframes().at(-1)?.opacity === '0')) apagado = true
            x = x.parentElement
          }
          return { texto: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30), apagado, inerte: !!el.closest('[inert]') }
        }))
      }
      // o foco rolou a página: volta ao topo (a conferência de "dentro da janela" abaixo mede com a página parada)
      await p.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0) })
      const invisiveis = focados.filter((f) => f.apagado || f.inerte)
      ok(!invisiveis.length, `computador: durante a obra, o Tab não cai em bloco apagado pela obra (${focados.map((f) => f.texto).join(' · ')})`)
      const r = await acompanhar(p)
      ok(r.viu, `computador: com mudança desde a última visita, o Kairo redesenha a tela (${r.tempo} ms)`)
      ok([...r.falas].some((f) => FAZENDO.test(f)) && r.falas.has('Pronto, tela nova!'), `computador: ele conta o que faz (${[...r.falas].join(' · ')})`)
      ok(!r.fora.length, `computador: o Kairo e a fala ficam dentro da janela ${r.fora.slice(0, 3).join(' | ')}`)
      ok(r.ladoMax <= 0, `computador: sem rolagem de lado durante a obra (${r.ladoMax})`)
      await esperar(p, 300)
      const pe = await tudoDePe(p, '.an-cabecalho .kairo')
      ok(pe.apagados === 0 && pe.obra === 0, `computador: no fim, nenhum bloco ficou apagado ou cortado (${pe.apagados})`)
      ok(pe.casa === '1', 'computador: o Kairo volta para o topo da tela')
      ok(await p.locator('.an-mudou.ao-vivo').textContent().then((x) => x.includes('Refiz sua tela')), 'computador: o cartão do topo diz "Refiz sua tela"')
      ok(await p.locator('.an-mudou.ao-vivo').getAttribute('aria-label') === 'Refiz sua tela', 'computador: no fim, o leitor de tela ouve "Refiz sua tela"')
      ok(await p.locator('.an-mudou.ao-vivo .an-mudou-titulo').count() === 1, 'computador: um título só no cartão do topo')
      ok(await p.evaluate(() => !document.querySelector('.analise [inert]')), 'computador: no fim, nenhum bloco ficou fora do alcance do teclado')
      ok(await p.locator('.an-cabecalho .kairo.k-pensando').count() === 0, 'computador: no fim, o Kairo do topo sai da cara de "pensando"')
      await foto(p, 'pc-depois')

      // voltar à aba sem mudança nova não repete a obra
      await p.evaluate(() => { location.hash = '#/inicio' }); await esperar(p, 700)
      await p.evaluate(() => { location.hash = '#/analise' }); await esperar(p, 1200)
      ok(await p.locator('.obra').count() === 0, 'computador: voltar à aba sem mudança nova não repete a obra')

      // Atualizar sem novidade
      await p.locator('.an-atualizar').click()
      const a1 = await acompanhar(p)
      ok(a1.falas.has('Buscando novidades…') && a1.falas.has('Tudo em dia!'), `computador: Atualizar sem novidade busca e diz "Tudo em dia!" (${[...a1.falas].join(' · ')})`)
      ok(!a1.fora.length, `computador: no Atualizar, tudo dentro da janela ${a1.fora.slice(0, 3).join(' | ')}`)

      // Atualizar depois de um lançamento feito "em outro aparelho"
      const base = t.db.lancamentos.find((x) => x.tipo === 'saida')
      const hoje = new Date()
      t.db.lancamentos.push({ ...base, id: 'l-outro-aparelho', valor: 4800, descricao: 'Conserto do carro', mes: hoje.getMonth() + 1, ano: hoje.getFullYear(), data: hoje.toISOString().slice(0, 10), created_at: hoje.toISOString() })
      await p.locator('.an-atualizar').click()
      const a2 = await acompanhar(p)
      ok(a2.falas.has('Pronto! Achei novidades.'), `computador: Atualizar traz o lançamento do outro aparelho (${[...a2.falas].join(' · ')})`)
      const mudou = (await p.locator('.an-mudou').allTextContents()).join(' ')
      ok(/previsão do mês/i.test(mudou), 'computador: "o que mudou" mostra a mudança que veio do banco')
      const pe2 = await tudoDePe(p, '.an-cabecalho .kairo')
      ok(pe2.apagados === 0, 'computador: depois do Atualizar, nada ficou apagado')
      // os cinco jeitos, um de cada vez (fixados no navegador), pelo Atualizar
      for (const [jeito, fala] of [['lapis', /Desenhando/], ['codigo', /Programando/], ['tijolos', /Construindo/], ['magia', /Mágica/], ['rolo', /Pintando/]]) {
        await p.evaluate((j) => localStorage.setItem('opuscash:obra:estilo', j), jeito)
        await p.locator('.an-atualizar').click()
        const j = await acompanhar(p)
        ok([...j.falas].some((f) => fala.test(f)) && j.falas.has('Tudo em dia!'), `computador, jeito ${jeito}: faz os blocos e termina (${[...j.falas].join(' · ')})`)
        ok(!j.fora.length && j.ladoMax <= 0, `computador, jeito ${jeito}: tudo dentro da janela ${j.fora.slice(0, 3).join(' | ')}`)
        const pe3 = await tudoDePe(p, '.an-cabecalho .kairo')
        ok(pe3.apagados === 0 && pe3.obra === 0 && await p.locator('.obra-codigo').count() === 0, `computador, jeito ${jeito}: no fim nada apagado nem sobrando`)
      }
      await p.evaluate(() => localStorage.removeItem('opuscash:obra:estilo'))
      // sem fixar, os jeitos vêm em rodízio: em cinco vezes seguidas, os cinco
      await p.evaluate(() => localStorage.removeItem('opuscash:obra:estilo'))
      const vistos = []
      for (let i = 0; i < 5; i++) {
        await p.locator('.an-atualizar').click()
        await esperar(p, 400)
        vistos.push(await p.evaluate(() => localStorage.getItem('opuscash:obra:vez')))
        await acompanhar(p)
      }
      // as interações: clicar no Kairo faz cócegas (ele fala e volta ao trabalho); "Pular" e Esc terminam na hora
      await p.locator('.an-atualizar').click()
      await esperar(p, 1600)
      await p.locator('.obra-inclina').click({ force: true })
      await esperar(p, 250)
      const riu = await p.locator('.obra-fala').textContent().catch(() => '')
      ok(/cócegas|trabalhando|pronto/i.test(riu ?? ''), `computador: clicar no Kairo faz cócegas ("${riu}")`)
      await p.locator('.obra-pular').click()
      await esperar(p, 1600)
      const pulado = await tudoDePe(p, '.an-cabecalho .kairo')
      ok(pulado.obra === 0 && pulado.apagados === 0 && pulado.casa === '1' && await p.locator('.obra-pular').count() === 0,
        `computador: "Pular" termina na hora, sem nada apagado e com o Kairo no lugar (${JSON.stringify(pulado)})`)
      ok(await p.evaluate(() => !document.querySelector('.analise [inert]')), 'computador: depois de "Pular", nenhum bloco ficou fora do alcance do teclado')
      await p.locator('.an-atualizar').click()
      await esperar(p, 2200)
      await p.keyboard.press('Escape')
      await esperar(p, 1600)
      const esc = await tudoDePe(p, '.an-cabecalho .kairo')
      ok(esc.obra === 0 && esc.apagados === 0, 'computador: Esc também pula')
      ok(new Set(vistos).size === 5, `computador: em cinco vezes seguidas aparecem os cinco jeitos (${vistos.join(' → ')})`)
      ok(!erros.length, `computador: sem erro na página ${erros.join(' | ')}`)
    } finally { await t.fechar() }
  }

  // ---------- celular ----------
  {
    const t = await iniciar({ perfil: { ...demo.perfil, detalhe: 'equilibrado' }, dados: structuredClone(demo.dados), porta: 5300 + Math.floor(Math.random() * 60), dpr: 1, toque: true })
    const p = t.page
    const erros = []
    p.on('pageerror', (e) => erros.push(e.message))
    try {
      await p.setViewportSize({ width: 390, height: 844 })
      await p.goto(t.url + '#/analise'); await esperar(p, 3000)
      const botao = await p.locator('.an-kairo-faixa .an-atualizar').boundingBox()
      ok(botao && botao.width >= 44 && botao.height >= 44, `celular: o botão Atualizar tem 44 px (${botao && Math.round(botao.width)})`)
      await p.goto(t.url + '#/inicio'); await esperar(p, 800)
      await visitaAntiga(p)
      await p.reload(); await esperar(p, 300)
      await p.evaluate(() => { location.hash = '#/analise' })
      const r = await acompanhar(p, { pe: 0 })
      ok(r.viu, `celular: com mudança, o Kairo redesenha (${r.tempo} ms)`)
      ok(await p.evaluate(() => scrollY) > 100, 'celular: a tela rola até a obra (ela fica embaixo do topo colorido)')
      ok(!r.fora.length, `celular: o Kairo e a fala ficam dentro da tela ${r.fora.slice(0, 3).join(' | ')}`)
      ok(r.ladoMax <= 0, `celular: sem rolagem de lado durante a obra (${r.ladoMax})`)
      const pe = await tudoDePe(p, '.an-kairo-faixa .kairo')
      ok(pe.apagados === 0 && pe.casa === '1', 'celular: no fim, nada apagado e o Kairo de volta na faixa dele')
      await foto(p, 'celular-depois')
      // Atualizar pelo botão redondo, em cada um dos cinco jeitos
      for (const jeito of ['lapis', 'codigo', 'tijolos', 'magia', 'rolo']) {
        await p.evaluate((j) => localStorage.setItem('opuscash:obra:estilo', j), jeito)
        await p.locator('.an-kairo-faixa .an-atualizar').click()
        const a = await acompanhar(p)
        ok(a.falas.has('Tudo em dia!') && !a.fora.length && a.ladoMax <= 0, `celular, jeito ${jeito}: Atualizar redesenha dentro da tela ${a.fora.slice(0, 3).join(' | ')}`)
      }
      ok(!erros.length, `celular: sem erro na página ${erros.join(' | ')}`)
    } finally { await t.fechar() }
  }

  // ---------- animações reduzidas ----------
  {
    const t = await iniciar({ perfil: { ...demo.perfil, detalhe: 'equilibrado' }, dados: structuredClone(demo.dados), porta: 5300 + Math.floor(Math.random() * 60), dpr: 1 })
    const p = t.page
    try {
      await p.setViewportSize({ width: 1280, height: 860 })
      await p.goto(t.url + '#/analise'); await esperar(p, 2500)
      await p.evaluate(() => localStorage.setItem('opuscash-movimento', 'reduzido'))
      await visitaAntiga(p)
      await p.reload(); await esperar(p, 3000)
      ok(await p.locator('.obra').count() === 0, 'reduzidas: sem obra, a tela aparece pronta')
      // com algo mudado desde a última visita: o cartão do topo já abre no estado final, desde o primeiro quadro
      await p.goto(t.url + '#/inicio'); await esperar(p, 800)
      await visitaAntiga(p)
      await p.reload(); await esperar(p, 300)
      await p.evaluate(() => { location.hash = '#/analise' })
      await p.waitForSelector('.an-mudou.ao-vivo', { timeout: 5000 })
      const topo = await p.evaluate(() => {
        const s = document.querySelector('.an-mudou.ao-vivo')
        return s && { texto: s.querySelector('.an-mudou-titulo')?.textContent, titulos: s.querySelectorAll('.an-mudou-titulo').length, refazendo: s.classList.contains('refazendo'), rotulo: s.getAttribute('aria-label'), inertes: document.querySelectorAll('.analise [inert]').length }
      })
      ok(topo && topo.texto === 'Refiz sua tela' && topo.titulos === 1 && !topo.refazendo && topo.rotulo === 'Refiz sua tela' && topo.inertes === 0,
        `reduzidas: o cartão do topo já abre no estado final (${JSON.stringify(topo)})`)
      ok(await p.locator('.an-cabecalho .kairo.k-pensando').count() === 0, 'reduzidas: o Kairo do topo não fica com cara de "pensando"')
      await p.locator('.an-atualizar').click(); await esperar(p, 1500)
      const pe = await tudoDePe(p, '.an-cabecalho .kairo')
      ok(pe.apagados === 0 && await p.locator('.an-atualizar').textContent() === 'Atualizar', 'reduzidas: o Atualizar busca e volta, sem animar')
    } finally { await t.fechar() }
  }
})()
