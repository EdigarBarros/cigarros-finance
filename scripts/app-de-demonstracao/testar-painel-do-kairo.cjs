// O painel do Kairo nas outras telas (components/KairoFlutuante.tsx), em desenhos e quase sem palavras:
// - no topo, a nota num anel em volta do Kairo, o número e o rótulo;
// - três mostradores tocáveis: o que está atrasado (ou "Em dia"), como o mês deve fechar (entra × sai em barras e o
//   resultado com sinal e cor) e quanto dá para gastar hoje (a barra do dia);
// - até 3 ações (ícone, título curto e seta), sem parágrafo de explicação, e o atraso não se repete na lista;
// - Consultor, Planejar e o olho que esconde o Kairo.
// Marina (atrasada, dados-de-demonstracao.cjs) e Diego (em dia, dados-da-virada.cjs), em 1440, 390 e 320 px, escuro e claro:
// o painel cabe na tela sem rolar, sem rolagem de lado e sem erro na página. O relógio fica em 11/12/2026.
// Uso (depois do build com fake.supabase.co do README desta pasta): node scripts/app-de-demonstracao/testar-painel-do-kairo.cjs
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

async function abrir(dados, largura, tema) {
  const t = await iniciar({ perfil: { ...structuredClone(dados.perfil), tema }, dados: structuredClone(dados.dados), porta: 5600 + Math.floor(Math.random() * 300), dpr: 1 })
  const p = t.page
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  await p.addInitScript((x) => { try { localStorage.setItem('opuscash-tema', x) } catch { /* */ } }, tema)
  await p.clock.install({ time: new Date('2026-12-11T10:00:00') })
  await p.setViewportSize({ width: largura, height: largura > 500 ? 900 : 760 })
  return { t, p, erros }
}
const abrirPainel = async (p, tela) => {
  await p.goto(p.url().replace(/#.*$/, '') + '#/' + tela); await esperar(p, 3200)
  await p.evaluate(() => document.querySelector('.kairo-doca')?.click()); await esperar(p, 1300)
}

;(async () => {
  for (const [largura, tema] of [[1440, 'claro'], [390, 'escuro'], [320, 'claro']]) {
    // ---------- Marina: atrasada, nota no meio ----------
    {
      const { t, p, erros } = await abrir(marina, largura, tema)
      try {
        await p.goto(t.url + '#/inicio'); await esperar(p, 400)
        await abrirPainel(p, 'lancamentos')
        const painel = p.locator('.kairo-painel')
        ok(await painel.count() === 1, `${largura}px ${tema}: Marina: o painel abre`)
        ok(await p.locator('.kairo-anel .kairo-anel-cheio').count() === 1 && await p.locator('.kairo-anel .kairo').count() === 1, `${largura}px ${tema}: a nota num anel em volta do Kairo`)
        const nota = await p.locator('.kairo-painel-numero b').innerText()
        ok(/^\d+$/.test(nota) && Number(nota) <= 100, `${largura}px ${tema}: o número da nota (${nota})`)
        const vitais = p.locator('.kairo-vital')
        ok(await vitais.count() === 3, `${largura}px ${tema}: três mostradores (${await vitais.count()})`)
        const atraso = (await vitais.nth(0).innerText()).replace(/\s+/g, ' ')
        ok(/R\$/.test(atraso) && /Atrasado/.test(atraso), `${largura}px ${tema}: o que está atrasado, em valor ("${atraso}")`)
        ok(await p.locator('.kairo-vital-barras i').count() === 2 && await p.locator('.kairo-vital-dia i').count() === 1, `${largura}px ${tema}: o mês em barras (entra × sai) e o dia numa barra`)
        // os valores cabem inteiros nos mostradores (encolhem em vez de cortar)
        const cortados = await p.evaluate(() => [...document.querySelectorAll('.kairo-vital b')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent))
        ok(cortados.length === 0, `${largura}px ${tema}: nenhum valor cortado nos mostradores${cortados.length ? ' (' + cortados.join(', ') + ')' : ''}`)
        const acoes = p.locator('.kairo-painel-falas .kairo-fala')
        ok(await acoes.count() >= 1 && await acoes.count() <= 3, `${largura}px ${tema}: até 3 ações (${await acoes.count()})`)
        ok(!/atrasado/i.test(await p.locator('.kairo-painel-falas').innerText()), `${largura}px ${tema}: o atraso não se repete na lista (já está no mostrador)`)
        ok(await p.locator('.kairo-painel-falas small, .kairo-painel-falas p, .kairo-painel-frase').count() === 0, `${largura}px ${tema}: nenhum parágrafo de explicação`)
        const palavras = (await painel.innerText()).split(/\s+/).filter(Boolean).length
        ok(palavras <= 45, `${largura}px ${tema}: quase sem palavras (${palavras})`)
        const caixa = await painel.boundingBox()
        const cabe = await painel.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)
        ok(caixa && caixa.x >= 0 && caixa.x + caixa.width <= largura + 1 && caixa.y >= 0 && cabe, `${largura}px ${tema}: o painel cabe na tela sem rolar`)
        const lado = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        ok(lado <= 1, `${largura}px ${tema}: sem rolagem para o lado`)
        await foto(p, `painel-marina-${largura}-${tema}`)
        // tocar no mostrador do atraso leva até onde se resolve
        await vitais.nth(0).click(); await esperar(p, 900)
        ok(await p.locator('.kairo-painel').count() === 0 && /#\/(cartoes|contas|dividas)/.test(p.url()), `${largura}px ${tema}: o mostrador do atraso leva até onde se resolve (${p.url().split('#')[1]})`)
        // "Agora não" de um conselho tira ele da lista
        await abrirPainel(p, 'lancamentos')
        const nao = p.locator('.kairo-fala-nao')
        if (await nao.count()) {
          const antes = (await p.locator('.kairo-fala').allInnerTexts()).join('|')
          await nao.first().click(); await esperar(p, 900)
          const depois = (await p.locator('.kairo-fala').allInnerTexts()).join('|')
          ok(antes !== depois, `${largura}px ${tema}: "Agora não" tira o conselho da lista`)
        }
        // o olho esconde o Kairo (o interruptor do Consultor traz de volta)
        await p.locator('.kairo-esconder').click(); await esperar(p, 900)
        ok(await p.locator('.kairo-doca').count() === 0, `${largura}px ${tema}: o olho esconde o Kairo`)
        ok(erros.length === 0, `${largura}px ${tema}: Marina: nenhum erro na página${erros.length ? ': ' + erros.join(' | ') : ''}`)
      } finally { await t.fechar() }
    }
    // ---------- Diego: em dia, fase nova ----------
    {
      const { t, p, erros } = await abrir(virada, largura, tema)
      try {
        await p.goto(t.url + '#/inicio'); await esperar(p, 400)
        await abrirPainel(p, 'inicio')
        const primeiro = (await p.locator('.kairo-vital').nth(0).innerText()).replace(/\s+/g, ' ')
        ok(/Em dia/.test(primeiro) && !/R\$/.test(primeiro), `${largura}px ${tema}: Diego: nada atrasado vira "Em dia" ("${primeiro}")`)
        const mes = (await p.locator('.kairo-vital').nth(1).innerText()).replace(/\s+/g, ' ')
        ok(/^\+R\$/.test(mes), `${largura}px ${tema}: o mês que deve sobrar vem com "+" ("${mes}")`)
        const acoes = await p.locator('.kairo-painel-falas .kairo-fala').count()
        ok(acoes >= 1 && acoes <= 3, `${largura}px ${tema}: até 3 ações (${acoes})`)
        ok(/nova fase/.test(await p.locator('.kairo-fala').first().innerText()), `${largura}px ${tema}: a fase nova vem primeiro`)
        await foto(p, `painel-diego-${largura}-${tema}`)
        await p.locator('.kairo-painel-pe .btn.primario').click(); await esperar(p, 1200)
        ok(/#\/analise/.test(p.url()), `${largura}px ${tema}: o botão "Kairo" leva à tela do Kairo`)
        ok(erros.length === 0, `${largura}px ${tema}: Diego: nenhum erro na página${erros.length ? ': ' + erros.join(' | ') : ''}`)
      } finally { await t.fechar() }
    }
  }
})()
