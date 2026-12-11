// A jornada no Consultor (lib/jornada.ts, pages/Jornada.tsx): o Kairo percebe a fase da vida financeira e monta a tela por ela.
// - Diego (dados-da-virada.cjs): dívidas crescendo até julho, emprego novo em agosto, quitou duas dívidas e começou a guardar.
//   Em outra tela, o Kairo do canto conta a fase nova primeiro e leva ao Consultor. O Consultor abre comemorando a fase
//   nova (uma vez: fechou, não volta depois de recarregar), a abertura diz "A virada", e logo depois vêm as conquistas, o antes × agora, o mês que vem e os próximos 6 meses (com "Sem dívidas" no caminho).
// - Marina (dados-de-demonstracao.cjs): outro capítulo, outra ordem de blocos e outro desenho, sem comemoração.
// - A tela não vira um paredão: de cara, a abertura, o que não pode esperar e poucos blocos; o resto em "Ver mais do Kairo"
//   (que diz o que tem dentro, abre e fecha); as conquistas abrem com as 3 maiores; o painel do Kairo mostra poucas falas,
//   só a primeira com o porquê; no celular, o atalho "Objetivo" abre o "Ver mais" antes de rolar.
// Em 1440 px e 390 px, sem rolagem para o lado e sem erro na página. O relógio fica em 11/12/2026.
// Uso (depois do build com fake.supabase.co do README desta pasta): node scripts/app-de-demonstracao/testar-jornada.cjs
// Com FOTOS=pasta, salva capturas.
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

/** Os blocos da tela, de cima para baixo (só os da jornada e os de sempre, sem a obra e o rodapé). */
const blocos = (p) => p.evaluate(() => [...document.querySelectorAll('.analise > section.cartao, .consultor-movel-tela > section.cartao')]
  .map((e) => [...e.classList].find((c) => /^(jn|an|pj|vis|pergunta)-/.test(c) || c === 'vis') ?? e.className))

async function abrir(dados, largura) {
  const t = await iniciar({ perfil: structuredClone(dados.perfil), dados: structuredClone(dados.dados), porta: 5600 + Math.floor(Math.random() * 300), dpr: 1 })
  const p = t.page
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  await p.clock.install({ time: new Date('2026-12-11T10:00:00') })
  await p.setViewportSize({ width: largura, height: largura > 500 ? 900 : 844 })
  return { t, p, erros }
}

;(async () => {
  const ordens = {}
  for (const largura of [1440, 390]) {
    // ---------- Diego: a virada ----------
    const { t, p, erros } = await abrir(virada, largura)
    try {
      if (largura > 500) {
        // antes de abrir o Consultor: em outra tela, o Kairo do canto conta a fase nova primeiro e leva até ela
        await p.goto(t.url + '#/dividas'); await esperar(p, 3000)
        await p.evaluate(() => document.querySelector('.kairo-doca')?.click()); await esperar(p, 600)
        // o painel não vira lista sem fim: até 3 de cada vez e só a primeira com o porquê aberto
        ok(await p.locator('.kairo-painel-falas .kairo-fala').count() <= 4, `${largura}px: o painel do Kairo mostra poucas falas (${await p.locator('.kairo-painel-falas .kairo-fala').count()})`)
        ok(await p.locator('.kairo-painel-falas .kairo-fala small').count() === 1, `${largura}px: só a primeira fala abre com o porquê`)
        const segunda = p.locator('.kairo-painel-falas .kairo-fala-titulo').nth(1)
        if (await segunda.count()) {
          await segunda.click(); await esperar(p, 300)
          ok(await p.locator('.kairo-painel-falas .kairo-fala').nth(1).locator('small').count() === 1 && await p.locator('.kairo-painel-falas .kairo-fala small').count() === 1, `${largura}px: tocar no título de outra fala abre o porquê dela (e fecha o da primeira)`)
        }
        const falas = (await p.locator('.kairo-painel-falas').innerText().catch(() => '')).replace(/\s+/g, ' ')
        ok(/nova fase: A virada/.test(falas) && falas.indexOf('nova fase') < 160, `${largura}px: em outra tela, o Kairo conta a fase nova primeiro ("${falas.slice(0, 100)}…")`)
        await p.locator('.kairo-painel-falas button', { hasText: 'Ver no Consultor' }).first().click(); await esperar(p, 3200)
        ok(/#\/analise/.test(p.url()), `${largura}px: e o botão leva ao Consultor`)
      } else {
        await p.goto(t.url + '#/analise'); await esperar(p, 3200)
      }
      const festa = p.locator('.jn-festa')
      ok(await festa.count() === 1, `${largura}px: o Kairo comemora a fase nova ao abrir o Consultor`)
      const texto = (await festa.innerText().catch(() => '')).replace(/\s+/g, ' ')
      ok(/Você entrou numa nova fase/.test(texto) && /Apagando incêndios/.test(texto), `${largura}px: diz de onde a pessoa saiu ("${texto.slice(0, 110)}…")`)
      ok(/quitou 2 dívidas|dívida caiu/i.test(texto), `${largura}px: e mostra as conquistas na comemoração`)
      const caixa = await festa.boundingBox()
      ok(caixa && caixa.x >= 0 && caixa.x + caixa.width <= largura + 1, `${largura}px: a comemoração cabe na tela`)
      await foto(p, `jornada-festa-${largura}`)
      await p.getByRole('button', { name: 'Ver a minha tela nova' }).click(); await esperar(p, 600)
      ok(await p.locator('.jn-festa').count() === 0, `${largura}px: o botão fecha a comemoração`)

      const abertura = (await p.locator('.jn-abertura').innerText()).replace(/\s+/g, ' ')
      ok(/A virada/.test(abertura) && /Você virou o jogo/.test(abertura), `${largura}px: a abertura conta o capítulo novo ("${abertura.slice(0, 90)}…")`)
      ok(/agosto|August/i.test(abertura), `${largura}px: e diz quando mudou (agosto)`)
      ok(await p.locator('.jn-paisagem').count() === 1, `${largura}px: com o desenho da história dele`)
      const ordem = await blocos(p)
      ordens[largura] = { diego: ordem }
      // o que não pode esperar (o passo urgente) vem logo depois da abertura; depois, o que ele conquistou
      ok(ordem[0] === 'jn-abertura' && ordem.filter((b) => b !== 'an-passo')[1] === 'jn-conquistas', `${largura}px: depois da abertura (e do que não pode esperar), o que ele conquistou (${ordem.slice(0, 5).join(', ')})`)
      for (const b of ['jn-antes', 'jn-prox', 'jn-seis']) ok(ordem.includes(b), `${largura}px: tem o bloco ${b}`)
      const conquistas = await p.locator('.jn-conquistas').innerText()
      ok(/Você quitou 2 dívidas/.test(conquistas), `${largura}px: "Você quitou 2 dívidas" nas conquistas`)
      ok(/guardado cresceu/.test(conquistas), `${largura}px: e o dinheiro guardado que cresceu`)
      await p.locator('.jn-seis').scrollIntoViewIfNeeded(); await esperar(p, 1400)
      ok(await p.locator('.jn-seis svg path.jn-g-dinheiro').count() === 1, `${largura}px: o gráfico dos 6 meses desenha o guardado`)
      ok(/Sem dívidas/.test(await p.locator('.jn-seis').innerText()), `${largura}px: e marca quando ele fica sem dívidas`)
      // o ponteiro no gráfico mostra o mês
      if (largura > 500) {
        const g = await p.locator('.jn-grafico-caixa svg').boundingBox()
        await p.mouse.move(g.x + g.width * 0.55, g.y + g.height / 2); await esperar(p, 300)
        ok(await p.locator('.jn-g-dica').count() === 1, `${largura}px: passar o ponteiro no gráfico mostra o mês`)
      }
      await foto(p, `jornada-seis-${largura}`)
      if (largura < 500) {
        const topo = (await p.locator('.hero-movel').first().innerText()).replace(/\s+/g, ' ')
        ok(/Capítulo 2/.test(topo) && /A virada/.test(topo), `${largura}px: o topo colorido abre com o capítulo ("${topo.slice(0, 60)}…")`)
      }
      // de cara, só o que importa; o resto fica em "Ver mais do Kairo"
      const mais = p.locator('.an-mais-kairo-botao')
      ok(await mais.count() === 1, `${largura}px: o resto do Consultor fica em "Ver mais do Kairo"`)
      const naFrente = await p.evaluate(() => {
        const raiz = document.querySelector('.consultor-movel-tela') || document.querySelector('.analise')
        const filhos = [...raiz.children], k = filhos.findIndex((e) => e.classList.contains('an-mais-kairo'))
        return filhos.slice(0, k).filter((e) => e.matches('section.cartao, .an-agora-grade')).length
      })
      ok(naFrente <= 7, `${largura}px: de cara, poucos blocos (${naFrente}: a abertura, o que não pode esperar e mais 4)`)
      ok(await p.locator('.an-perfil, .an-obj, .an-firmeza, .an-feed-area').count() === 0, `${largura}px: perfil, objetivo, jeito de falar e as descobertas não aparecem de cara`)
      ok(/e mais \d|Sua história|Seu perfil/.test(await mais.innerText()), `${largura}px: o botão diz o que tem dentro ("${(await mais.innerText()).replace(/\s+/g, ' ')}")`)
      await mais.click(); await esperar(p, 900)
      ok(await p.locator('.an-perfil').count() === 1 && await p.locator('.an-obj, .an-obj-faixa').count() === 1, `${largura}px: aberto, o perfil e o objetivo aparecem`)
      ok(await p.locator('.jn-proximo').count() === 1 && await p.locator('.jn-historia').count() === 1, `${largura}px: e o próximo capítulo e a história`)
      ok(/Mostrar menos/.test(await mais.innerText()), `${largura}px: e o botão vira "Mostrar menos"`)
      const cartoesDaVitrine = await p.locator('.an-feed-area .an-tela > .peca').count()
      ok(cartoesDaVitrine > 0 && cartoesDaVitrine <= 4, `${largura}px: o "Montado para você" começa por poucas descobertas (${cartoesDaVitrine})`)
      await mais.click(); await esperar(p, 400)
      ok(await p.locator('.an-perfil').count() === 0, `${largura}px: "Mostrar menos" fecha de novo`)
      // as conquistas: as 3 maiores de cara
      const conq = p.locator('.jn-conquistas .jn-conq-lista > li')
      ok(await conq.count() === 3, `${largura}px: as conquistas abrem com as 3 maiores`)
      await p.locator('.jn-conq-mais').click(); await esperar(p, 300)
      ok(await conq.count() > 3, `${largura}px: "Ver mais" mostra as outras (${await conq.count()})`)
      if (largura < 500) {
        // o atalho do topo leva até o objetivo, que estava em "Ver mais": abre antes de rolar
        await p.evaluate(() => window.scrollTo(0, 0)); await esperar(p, 300)
        await p.locator('.botoes-acao button, .acoes-movel button', { hasText: 'Objetivo' }).first().click(); await esperar(p, 1200)
        const noLugar = await p.evaluate(() => { const el = document.querySelector('.consultor-movel .an-obj, .consultor-movel .an-obj-faixa'); if (!el) return false; const b = el.getBoundingClientRect(); return b.top >= 0 && b.top < innerHeight })
        ok(noLugar, `${largura}px: o atalho "Objetivo" abre o "Ver mais" e leva até o objetivo`)
        await p.locator('.an-mais-kairo-botao').click(); await esperar(p, 300)
      }
      const lado = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      ok(lado <= 1, `${largura}px: sem rolagem para o lado`)
      // recarregou: a comemoração ficou marcada no perfil e não volta
      await p.reload(); await esperar(p, 3200)
      ok(await p.locator('.jn-festa').count() === 0, `${largura}px: depois de fechada, a comemoração não volta`)
      ok(await p.locator('.jn-abertura').count() === 1, `${largura}px: e a tela continua no capítulo novo`)
      ok(erros.length === 0, `${largura}px: nenhum erro na página${erros.length ? ': ' + erros.join(' | ') : ''}`)
    } finally {
      await t.fechar()
    }

    // ---------- Marina: outro capítulo, outra tela ----------
    const m = await abrir(marina, largura)
    try {
      await m.p.goto(m.t.url + '#/analise'); await esperar(m.p, 3200)
      ok(await m.p.locator('.jn-festa').count() === 0, `${largura}px: Marina: sem comemoração (não mudou de fase para melhor)`)
      const cap = (await m.p.locator('.jn-selo-cap').innerText()).replace(/\s+/g, ' ')
      ok(!/A virada/.test(cap), `${largura}px: Marina está em outro capítulo ("${cap}")`)
      const ordem = await blocos(m.p)
      ordens[largura].marina = ordem
      ok(ordem[0] === 'jn-abertura', `${largura}px: Marina: a tela também abre pelo capítulo`)
      ok(ordem.join() !== ordens[largura].diego.join(), `${largura}px: e os blocos vêm em outra ordem (${ordem.slice(0, 4).join(', ')})`)
      const lado = await m.p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      ok(lado <= 1, `${largura}px: Marina: sem rolagem para o lado`)
      ok(m.erros.length === 0, `${largura}px: Marina: nenhum erro na página${m.erros.length ? ': ' + m.erros.join(' | ') : ''}`)
      await foto(m.p, `jornada-marina-${largura}`)
    } finally {
      await m.t.fechar()
    }
  }
})()
