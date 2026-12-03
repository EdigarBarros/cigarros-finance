// Análise de um período no calendário de Lançamentos (computador e celular): ligar "Analisar período", escolher o primeiro e o
// último dia tocando no calendário, trocar pelos campos de data e pelos atalhos, os números batendo com a soma da tela, sem
// rolagem de lado no celular e sem erro no console. Fotos em $FOTOS (opcional).
// Uso (depois do build com fake.supabase.co do README desta pasta): node scripts/app-de-demonstracao/testar-periodo.cjs
const path=require('path')
const R=path.join(__dirname,'..','..')
const { iniciar } = require(R+'/scripts/app-de-demonstracao/servidor-falso.cjs')
const demo = require(R+'/scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const ok=(c,m)=>{console.log((c?'OK   ':'FALHA ')+m); if(!c) process.exitCode=1}
const FOTOS=process.env.FOTOS
const foto=async(p,n)=>{ if(FOTOS) await p.screenshot({path:path.join(FOTOS,n+'.png'),fullPage:false}) }
const num=(t)=>Number((t||'').replace(/[^\d,-]/g,'').replace(',','.'))

;(async()=>{
  for (const tela of [{nome:'computador',w:1440,h:1000},{nome:'celular',w:390,h:844,toque:true}]) {
    const t = await iniciar({ perfil: {...demo.perfil, detalhe:'detalhado'}, dados: demo.dados, porta: 4700+Math.floor(Math.random()*90), dpr: 1, toque:!!tela.toque })
    const p=t.page
    const erros=[]
    p.on('pageerror',e=>erros.push(String(e)))
    p.on('console',m=>{ if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text())) erros.push(m.text()) })
    await p.setViewportSize({width:tela.w,height:tela.h})
    await p.goto(`${t.url}#/lancamentos`); await p.waitForTimeout(2500)
    const botao=p.locator('.lc-calor-analisar')
    ok(await botao.count()===1, `${tela.nome}: botão "Analisar período" no calendário`)
    await botao.click(); await p.waitForTimeout(600)
    ok(await p.locator('.apd').count()===1, `${tela.nome}: a análise abre (o mês inteiro)`)
    const ini=await p.locator('.apd-datas input').nth(0).inputValue(), fim=await p.locator('.apd-datas input').nth(1).inputValue()
    ok(/^\d{4}-\d{2}-01$/.test(ini) && fim.slice(0,7)===ini.slice(0,7), `${tela.nome}: começa no mês aberto (${ini} a ${fim})`)
    ok(await p.locator('.lc-calor-dia.no-periodo').count()>=28, `${tela.nome}: os dias do período marcados no calendário`)
    await p.locator('.apd').scrollIntoViewIfNeeded(); await foto(p,`${tela.nome}-mes`)

    // tocar no calendário: o dia 3, depois o dia 12
    await p.locator('.lc-calor-dia').nth(2).click(); await p.waitForTimeout(300)
    ok(await p.locator('.apd-dica').count()===1, `${tela.nome}: depois do primeiro dia, pede o último`)
    await p.locator('.lc-calor-dia').nth(11).click(); await p.waitForTimeout(400)
    ok(await p.locator('.lc-calor-dia.no-periodo').count()===10, `${tela.nome}: do dia 3 ao 12 ficam marcados (10 dias)`)
    const d2=await p.locator('.apd-datas input').nth(0).inputValue(), a2=await p.locator('.apd-datas input').nth(1).inputValue()
    ok(d2.endsWith('-03') && a2.endsWith('-12'), `${tela.nome}: os campos mostram ${d2} a ${a2}`)

    // pelos campos de data, cruzando dois meses (os dados da demonstração vão até outubro de 2026)
    await p.locator('.apd-datas input').nth(0).fill('2026-09-15'); await p.waitForTimeout(300)
    await p.locator('.apd-datas input').nth(1).fill('2026-10-20'); await p.waitForTimeout(1600) // os números contam até o valor
    ok(await p.locator('.apd-titulo strong').textContent().then((x)=>x==='De 15 de setembro a 20 de outubro'), `${tela.nome}: o período passa de um mês para o outro pelos campos de data`)
    const vals=await p.locator('.apd-num b').allTextContents()
    const sinal=(await p.locator('.apd-resultado small').textContent()).includes('Faltou')?-1:1
    ok(vals.length===3 && num(vals[1])>0 && Math.abs(num(vals[0])-num(vals[1])-sinal*num(vals[2]))<0.02, `${tela.nome}: entrou − gastou = resultado (${vals.join(' | ')})`)
    const nAch=await p.locator('.apd-achados li').count()
    ok(nAch>=3, `${tela.nome}: "O que o Kairo viu" com ${nAch} achados`)
    console.log('       '+(await p.locator('.apd-achados li').allTextContents()).join('\n       '))
    ok(await p.locator('.apd-cat').count()>=2, `${tela.nome}: "Para onde foi" com as categorias`)
    // os desenhos: a balança pende para o lado mais pesado, uma barra por dia, a rosca e o antes e agora
    const des=await p.evaluate(()=>{
      const bal=document.querySelector('.apd-balanca-desenho')
      const ang=parseFloat(bal?.style.getPropertyValue('--ang'))
      const fatias=[...document.querySelectorAll('.apd-rosca-fatia')]
      return { bal:!!bal, ang, moedas:document.querySelectorAll('.apd-moeda').length, dias:document.querySelectorAll('.apd-ritmo-col').length,
        pico:document.querySelectorAll('.apd-ritmo-col.pico').length, fatias:fatias.length, aa:!!document.querySelector('.apd-aa'), kairo:!!document.querySelector('.apd-icone .kairo') }
    })
    const [vE,vG]=[num(vals[0]),num(vals[1])]
    ok(des.bal && des.moedas>=2 && Math.sign(des.ang)===Math.sign(vG-vE), `${tela.nome}: a balança pende para o lado mais pesado (${des.ang}°, ${des.moedas} moedas)`)
    ok(des.dias===36 && des.pico===1, `${tela.nome}: uma barra por dia, com o dia mais caro em destaque (${des.dias})`)
    ok(des.fatias>=2 && des.kairo, `${tela.nome}: a rosca de "Para onde foi" (${des.fatias} fatias) e o Kairo no topo`)
    ok(des.aa, `${tela.nome}: o "Comparado com os dias antes"`)
    await p.locator('.apd').scrollIntoViewIfNeeded(); await foto(p,`${tela.nome}-periodo`)
    // atalho
    await p.locator('.apd-atalho', {hasText:'Este ano'}).click(); await p.waitForTimeout(400)
    ok(await p.locator('.apd-atalho.ativo').textContent()==='Este ano', `${tela.nome}: atalho "Este ano" escolhido`)
    const meses=await p.locator('.apd-ritmo-col').count()
    ok(meses>=10 && meses<=12 && await p.locator('.apd-ritmo h4').textContent()==='Gasto de cada mês', `${tela.nome}: no ano, uma barra por mês (${meses})`)
    if (tela.toque) ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth), `${tela.nome}: sem rolagem de lado`)
    await p.locator('.apd .icone-btn').click(); await p.waitForTimeout(300)
    ok(await p.locator('.apd').count()===0 && await botao.count()===1, `${tela.nome}: fechar volta ao calendário normal`)
    ok(!erros.length, `${tela.nome}: sem erro no console ${erros.slice(0,3).join(' | ')}`)
    await t.fechar()
  }
})().catch(e=>{console.error(e);process.exit(1)})
