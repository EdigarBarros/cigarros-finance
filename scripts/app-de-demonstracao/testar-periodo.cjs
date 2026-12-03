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
    // os desenhos: a balança pende para o lado mais pesado, o gráfico dia a dia com o painel, a rosca e o Kairo
    const des=await p.evaluate(()=>{
      const bal=document.querySelector('.apd-balanca-desenho')
      const ang=parseFloat(bal?.style.getPropertyValue('--ang'))
      return { bal:!!bal, ang, moedas:document.querySelectorAll('.apd-moeda').length, cols:document.querySelectorAll('.apd-graf-col').length,
        escolhido:document.querySelectorAll('.apd-graf-col.escolhido').length, titulo:document.querySelector('.apd-graf-cab h4')?.textContent,
        fatias:document.querySelectorAll('.apd-rosca-fatia').length, kairo:!!document.querySelector('.apd-icone .kairo'),
        normal:!!document.querySelector('.apd-normal'), semana:!!document.querySelector('.apd-semana'), meses:!!document.querySelector('.apd-meses') }
    })
    const [vE,vG]=[num(vals[0]),num(vals[1])]
    ok(des.bal && des.moedas>=2 && Math.sign(des.ang)===Math.sign(vG-vE), `${tela.nome}: a balança pende para o lado mais pesado (${des.ang}°, ${des.moedas} moedas)`)
    // o estilingue: puxar o prato para baixo e soltar faz as moedas pularem e voltarem empilhadas ao mesmo lugar
    { const pega=p.locator('.apd-bal-pega').nth(1); await pega.scrollIntoViewIfNeeded(); const b=await pega.boundingBox()
      const topo=()=>p.locator('.apd-bal-prato.dir .apd-moeda').last().evaluate(e=>e.getBoundingClientRect().y)
      const outro=()=>p.locator('.apd-bal-prato.esq .apd-bal-bacia').evaluate(e=>e.getBoundingClientRect().y)
      const giro=()=>p.locator('.apd-bal-braco').evaluate(e=>{const m=new DOMMatrix(getComputedStyle(e).transform);return Math.atan2(m.b,m.a)*180/Math.PI})
      const y0=await topo(), o0=await outro(), g0=await giro(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down()
      for (let i=1;i<=8;i++){ await p.mouse.move(b.x+b.width/2,b.y+b.height/2+i*12); await p.waitForTimeout(16) }
      const yP=await topo(), oP=await outro(), gP=await giro(); await p.mouse.up(); await p.waitForTimeout(250); const yV=await topo(); await p.waitForTimeout(1500)
      const yF=await topo(), oF=await outro(), gF=await giro()
      ok(yP>y0+10 && yV<y0-20 && Math.abs(yF-y0)<0.5, `${tela.nome}: estilingue: o prato desce ao puxar (${Math.round(yP-y0)}), as moedas pulam (${Math.round(y0-yV)}) e voltam ao lugar`)
      ok(gP>g0+5 && oP<o0-10 && Math.abs(gF-g0)<0.1 && Math.abs(oF-o0)<0.5, `${tela.nome}: estilingue: o braço gira (${g0.toFixed(1)}° → ${gP.toFixed(1)}°), o outro prato sobe (${Math.round(o0-oP)}) e tudo volta ao ângulo do resultado`)
      // puxar de novo com as moedas no ar: nada se teletransporta (a moeda de cima e o braço andam aos poucos a cada quadro)
      await p.evaluate(()=>{ const m=document.querySelectorAll('.apd-bal-prato.dir .apd-moeda'), topo=m[m.length-1], br=document.querySelector('.apd-bal-braco')
        window.__rastro=[]; const g=()=>{ const t=new DOMMatrix(getComputedStyle(br).transform); window.__rastro.push([topo.getBoundingClientRect().y, Math.atan2(t.b,t.a)*180/Math.PI]); if(window.__rastro.length<200) requestAnimationFrame(g) }; requestAnimationFrame(g) })
      const cx=b.x+b.width/2, cy=b.y+b.height/2
      await p.mouse.move(cx,cy); await p.mouse.down(); for (let i=1;i<=8;i++){ await p.mouse.move(cx,cy+i*12); await p.waitForTimeout(16) }
      await p.mouse.up(); await p.waitForTimeout(300)
      const noAr=await topo()
      await p.mouse.move(cx,cy); await p.mouse.down(); for (let i=1;i<=8;i++){ await p.mouse.move(cx,cy+i*12); await p.waitForTimeout(16) }
      await p.mouse.up(); await p.waitForTimeout(2600)
      const r=await p.evaluate(()=>window.__rastro); let saltoY=0, saltoG=0
      for (let i=1;i<r.length;i++){ saltoY=Math.max(saltoY,Math.abs(r[i][0]-r[i-1][0])); saltoG=Math.max(saltoG,Math.abs(r[i][1]-r[i-1][1])) }
      ok(noAr<y0-20 && saltoY<35 && saltoG<4, `${tela.nome}: estilingue: puxar de novo com as moedas no ar não as faz pular de lugar (maior passo: moeda ${saltoY.toFixed(1)} px, braço ${saltoG.toFixed(1)}°)`)
      ok(Math.abs(await topo()-y0)<0.5 && Math.abs(await giro()-g0)<0.1, `${tela.nome}: estilingue: no fim, moedas e braço voltam ao lugar do resultado`) }
    ok(des.titulo==='Dia a dia' && des.cols===36 && des.escolhido===1, `${tela.nome}: médio (36 dias): o gráfico dia a dia, uma coluna por dia (${des.cols})`)
    ok(des.fatias>=2 && des.kairo, `${tela.nome}: a rosca de "Para onde foi" (${des.fatias} fatias) e o Kairo no topo`)
    ok(des.normal && des.semana && !des.meses, `${tela.nome}: médio: comparado com o seu normal e os dias da semana (sem o mês a mês)`)
    // o painel começa no dia em que mais se gastou e mostra cada lançamento dele; tocar noutro dia troca
    const painel1=await p.locator('.apd-graf-painel strong').textContent()
    ok(painel1==='5 de outubro' && await p.locator('.apd-gp-lista li').count()>=1, `${tela.nome}: o painel começa no dia mais caro, com os lançamentos (${painel1})`)
    await p.locator('.apd-graf-col').nth(1).click(); await p.waitForTimeout(250)
    ok(await p.locator('.apd-graf-painel strong').textContent()==='16 de setembro', `${tela.nome}: tocar numa coluna troca o dia do painel`)
    await p.locator('.apd-gp-nav').nth(1).click(); await p.waitForTimeout(250)
    ok(await p.locator('.apd-graf-painel strong').textContent()==='17 de setembro', `${tela.nome}: a seta anda um dia`)
    ok((await p.locator('.apd-achados li').allTextContents()).some((x)=>/contas? fixas?/.test(x)), `${tela.nome}: as contas fixas aparecem à parte`)
    // curto (3 dias): sem os dias da semana; faltou em âmbar, não em vermelho
    await p.locator('.apd-atalho', {hasText:'Este ano'}).click(); await p.waitForTimeout(200)
    await p.locator('.apd-datas input').nth(0).fill('2026-06-13'); await p.waitForTimeout(150)
    await p.locator('.apd-datas input').nth(1).fill('2026-06-16'); await p.waitForTimeout(1600)
    const curto=await p.evaluate(()=>({ cols:document.querySelectorAll('.apd-graf-col').length, semana:!!document.querySelector('.apd-semana'), normal:!!document.querySelector('.apd-normal'),
      falta:document.querySelector('.apd-resultado')?.classList.contains('falta'), cor:getComputedStyle(document.querySelector('.apd-resultado b')).color, gasto:getComputedStyle(document.querySelector('.apd-num.sai b')).color }))
    ok(curto.cols===4 && !curto.semana && curto.normal, `${tela.nome}: curto (4 dias): 4 colunas e o normal, sem os dias da semana`)
    ok(curto.falta && curto.cor!==curto.gasto, `${tela.nome}: o Faltou tem cor própria (${curto.cor}), diferente do Gastou (${curto.gasto})`)
    const achCurto=(await p.locator('.apd-achados li').allTextContents()).join(' | ')
    ok(/x o seu normal/.test(achCurto) && /Sem Notebook/.test(achCurto), `${tela.nome}: curto: quanto fugiu do normal e quanto fica sem o maior gasto`)
    await p.locator('.apd').scrollIntoViewIfNeeded(); await foto(p,`${tela.nome}-periodo`)
    // atalho
    await p.locator('.apd-atalho', {hasText:'Este ano'}).click(); await p.waitForTimeout(400)
    ok(await p.locator('.apd-atalho.ativo').textContent()==='Este ano', `${tela.nome}: atalho "Este ano" escolhido`)
    const meses=await p.locator('.apd-graf-col').count()
    ok(meses>=10 && meses<=12 && await p.locator('.apd-graf-cab h4').textContent()==='Mês a mês', `${tela.nome}: longo (o ano): uma coluna por mês (${meses})`)
    ok(await p.locator('.apd-meses').count()===1 && await p.locator('.apd-normal').count()===0, `${tela.nome}: longo: como cada mês terminou, sem o normal`)
    ok((await p.locator('.apd-achados li').allTextContents()).some((x)=>/Por mês, em média/.test(x)), `${tela.nome}: longo: a média por mês`)
    if (tela.toque) ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth), `${tela.nome}: sem rolagem de lado`)
    await p.locator('.apd .icone-btn').click(); await p.waitForTimeout(300)
    ok(await p.locator('.apd').count()===0 && await botao.count()===1, `${tela.nome}: fechar volta ao calendário normal`)
    ok(!erros.length, `${tela.nome}: sem erro no console ${erros.slice(0,3).join(' | ')}`)
    await t.fechar()
  }
})().catch(e=>{console.error(e);process.exit(1)})
