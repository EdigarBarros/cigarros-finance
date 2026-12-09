// Servidor estático do dist + Supabase falso em memória, para testar o app no Chromium.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto')
// a política de segurança do site (vercel.json: na rota que vale para tudo)
const CSP=JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','vercel.json'))).routes.find(r=>r.headers&&r.headers['Content-Security-Policy']).headers['Content-Security-Policy']
const root=path.join(__dirname,'..','..','dist')
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.webp':'image/webp','.webmanifest':'application/json','.mjs':'text/javascript'}
const uid='11111111-1111-4111-8111-111111111111'
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
const jwt=`${b64({alg:'HS256',typ:'JWT'})}.${b64({sub:uid,role:'authenticated',exp:4102444800})}.YXNzaW5hdHVyYQ`
const user={id:uid,aud:'authenticated',role:'authenticated',email:'teste@exemplo.com',user_metadata:{nome:'Teste'},app_metadata:{},created_at:'2026-01-01T00:00:00Z'}
const sessao={access_token:jwt,refresh_token:'r',token_type:'bearer',expires_in:99999,expires_at:4102444800,user}
const body0=r=>{try{return r.postDataJSON()}catch{return null}}
exports.iniciar=async function({semPerfil=false,perfil={},dados={},porta=4999,semSessao=false,assinatura=null,funcoes={},dpr=1,toque=false,semColunas={},ordemEstrita=false}={}){
  const db={assinaturas:[{user_id:uid,status:'cortesia',teste_fim:null,periodo_fim:null,cancela_no_fim:false,moeda:null}],
    perfis:[{user_id:uid,nome:'Teste',moeda:'BRL',moedas:[],detalhe:'detalhado',modulos:{dividas:true,contas:true,cartoes:true,bancos:true,investimentos:true,moedas:false,metas:true},dispensadas:['tour','importar'],onboarding_em:'2026-01-01T00:00:00Z',...perfil}],
    categorias:[],lancamentos:[],meses:[],dividas:[],divida_saldos:[],bancos:[],metas:[],meta_movimentos:[],contas_fixas:[],cartoes:[],faturas_pagas:[],faturas_parciais:[],divida_partes:[],divida_promessas:[],divida_conferencias:[],invest_ativos:[],invest_operacoes:[],invest_precos:[],invest_importacoes:[],invest_config:[],erros_app:[],suporte_tickets:[],suporte_mensagens:[],...dados}
  const cats=[['saida','Alimentação'],['saida','Moradia'],['saida','Outros'],['saida','Dívidas e parcelas'],['entrada','Salário'],['entrada','Outros']]
  const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(!fs.existsSync(p)||fs.statSync(p).isDirectory())p=path.join(root,'index.html');r.writeHead(200,{'content-type':mime[path.extname(p)]||'text/plain','content-security-policy':CSP});fs.createReadStream(p).pipe(r)})
  await new Promise(r=>srv.listen(porta,r))
  const {chromium}=require('playwright')
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
  const ctx=await browser.newContext({viewport:{width:1280,height:900},deviceScaleFactor:dpr,hasTouch:toque,isMobile:toque})
  if(!semSessao) await ctx.addInitScript((s)=>{
    const marcador='opuscash.sessao-chave'
    if(sessionStorage.getItem(marcador))return
    const chave='opuscash-sessao-'+crypto.randomUUID()
    sessionStorage.setItem(marcador,chave)
    sessionStorage.setItem(chave,JSON.stringify(s))
  },sessao)
  const log=[]
  if(semPerfil) db.perfis=[]
  if(assinatura) db.assinaturas=assinatura==='nenhuma'?[]:[{user_id:uid,teste_fim:null,periodo_fim:null,cancela_no_fim:false,moeda:null,...(typeof assinatura==='object'?assinatura:{status:assinatura})}]
  await ctx.route('https://fake.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),m=req.method()
    const h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','content-type':'application/json'}
    if(m==='OPTIONS')return route.fulfill({status:204,headers:h})
    const t=u.pathname.split('/').pop()
    if(u.pathname.includes('/rpc/')&&t.startsWith('suporte_')){
      // suporte (migração 33), como as funções do banco: abrir, responder, marcar lido e encerrar, sempre na conta logada
      const b=body0(req)||{},agora=new Date().toISOString(),tk=db.suporte_tickets.find(x=>x.id===b.p_ticket)
      const msg=(id,autor,texto)=>db.suporte_mensagens.push({id:db.suporte_mensagens.length+1,ticket_id:id,autor,texto,criado_em:agora})
      if(t==='suporte_abrir'){const id=crypto.randomUUID();db.suporte_tickets.push({id,user_id:uid,categoria:b.p_categoria,assunto:(b.p_assunto||'').trim()||String(b.p_texto).slice(0,80),status:'aberto',tela:b.p_tela,versao:b.p_versao,aparelho:b.p_aparelho,idioma:b.p_idioma,criado_em:agora,atualizado_em:agora,ultima_mensagem_em:agora,ultima_mensagem_de:'pessoa',lido_pela_pessoa_em:agora,lido_pelo_suporte_em:null,resolvido_em:null});msg(id,'pessoa',b.p_texto);log.push(['RPC',t,b]);return route.fulfill({status:200,headers:h,body:JSON.stringify(id)})}
      if(t==='suporte_responder'&&tk){msg(tk.id,'pessoa',b.p_texto);Object.assign(tk,{status:'aberto',resolvido_em:null,ultima_mensagem_em:agora,ultima_mensagem_de:'pessoa',lido_pela_pessoa_em:agora})}
      if(t==='suporte_lido'&&tk)tk.lido_pela_pessoa_em=agora
      if(t==='suporte_encerrar'&&tk)Object.assign(tk,{status:'resolvido',resolvido_em:agora,lido_pela_pessoa_em:agora})
      log.push(['RPC',t,b]);return route.fulfill({status:200,headers:h,body:'null'})}
    if(u.pathname.includes('/rpc/')){ if(t==='criar_categorias_padrao'){cats.forEach(([tipo,nome],i)=>db.categorias.push({id:crypto.randomUUID(),user_id:uid,tipo,nome,icone:'🏷️',cor:'#888',papel:nome.startsWith('Dívidas')?'divida':null,ordem:i}))} return route.fulfill({status:200,headers:h,body:'null'})}
    if(u.pathname.includes('/functions/v1/')){log.push(['FUNC',t,body0(req)]);const f=funcoes[t]||{ok:true};return route.fulfill({status:200,headers:h,body:JSON.stringify(f)})}
    if(u.pathname.includes('/auth/v1/recover')||u.pathname.includes('/auth/v1/resend')||u.pathname.includes('/auth/v1/logout')){log.push(['AUTH',t,body0(req)]);return route.fulfill({status:200,headers:h,body:'{}'})}
    if(u.pathname.includes('/auth/v1/signup')){log.push(['AUTH','signup',body0(req)]);return route.fulfill({status:200,headers:h,body:JSON.stringify({id:uid,email:'novo@exemplo.com',identities:[{}]})})}
    if(u.pathname.includes('/auth/v1/user'))return route.fulfill({status:200,headers:h,body:JSON.stringify(user)})
    if(u.pathname.includes('/auth/v1'))return route.fulfill({status:200,headers:h,body:JSON.stringify({...sessao,user})})
    if(!(t in db))return route.fulfill({status:404,headers:h,body:JSON.stringify({code:'42P01',message:'relation does not exist'})})
    // semColunas: { dividas: ['juros_mes'] } simula uma migração que ainda não rodou: ler/gravar a coluna dá erro, como no Supabase
    const faltam=semColunas[t]||[]
    const erroColuna=(code,message)=>route.fulfill({status:400,headers:h,body:JSON.stringify({code,message})})
    const single=/pgrst\.object/.test(req.headers()['accept']||'')
    let body=null;try{body=req.postDataJSON()}catch{}
    if(faltam.length&&(m==='POST'||m==='PATCH')){const col=faltam.find(c=>(Array.isArray(body)?body:[body]).some(x=>x&&c in x));if(col)return erroColuna('PGRST204',`Could not find the '${col}' column of '${t}' in the schema cache`)}
    if(faltam.length&&m==='GET'){const col=faltam.find(c=>(u.searchParams.get('select')||'').split(',').map(x=>x.trim()).includes(c));if(col)return erroColuna('42703',`column ${t}.${col} does not exist`)}
    // ordemEstrita: como o Supabase, ordenar por coluna que a tabela não tem dá erro 42703 (foi assim que o backup quebrou em
    // `meses`, que não tem id). Fica desligado por padrão: os dados de demonstração não trazem todas as colunas.
    if(ordemEstrita&&m==='GET'){const semCol=db[t][0]&&(u.searchParams.get('order')||'').split(',').map(x=>x.split('.')[0]).filter(Boolean).find(c=>!(c in db[t][0]));if(semCol)return erroColuna('42703',`column ${t}.${semCol} does not exist`)}
    if(m==='GET'||m==='HEAD'){const off=+(u.searchParams.get('offset')||0),lim=Math.min(+(u.searchParams.get('limit')||1000),1000);const rows=db[t].slice(off,off+lim).map(x=>faltam.length?Object.fromEntries(Object.entries(x).filter(([k])=>!faltam.includes(k))):x);// como o Supabase: no máximo 1000 linhas por consulta
    return route.fulfill({status:200,headers:h,body:JSON.stringify(single?(rows[0]??null):rows)})}
    if(m==='POST'){const arr=Array.isArray(body)?body:[body];if(t==='invest_operacoes'){const ks=new Set(db[t].map(x=>x.chave).filter(Boolean));if(arr.some(x=>x.chave&&ks.has(x.chave)))return route.fulfill({status:409,headers:h,body:JSON.stringify({code:'23505',message:'duplicate key value violates unique constraint "invest_operacoes_chave"'})})}const novos=arr.map(x=>({id:crypto.randomUUID(),user_id:uid,created_at:new Date().toISOString(),...x}));
      if(u.searchParams.get('on_conflict')||/merge-duplicates/.test(req.headers()['prefer']||'')){const i=db[t].findIndex(x=>x.user_id===uid);if(t==='meses'){const j=db[t].findIndex(x=>x.user_id===uid&&x.ano===novos[0].ano&&x.mes===novos[0].mes);if(j>=0){db[t][j]={...db[t][j],...novos[0],id:db[t][j].id};return route.fulfill({status:201,headers:h,body:JSON.stringify([db[t][j]])})}}
      if(i>=0&&t==='perfis'){db[t][i]={...db[t][i],...novos[0],id:undefined};return route.fulfill({status:201,headers:h,body:'[]'})}}
      db[t].push(...novos);log.push(['POST',t,novos]);return route.fulfill({status:201,headers:h,body:JSON.stringify(single?novos[0]:novos)})}
    if(m==='PATCH'){const id=(u.searchParams.get('id')||'').replace('eq.','');const rows=db[t].filter(x=>!id||x.id===id||t==='perfis');rows.forEach(x=>Object.assign(x,body));log.push(['PATCH',t,body]);return route.fulfill({status:200,headers:h,body:JSON.stringify(rows)})}
    if(m==='DELETE'){const id=(u.searchParams.get('id')||'').replace('eq.','');if(t==='invest_ativos'&&id){for(const x of ['invest_operacoes','invest_precos'])db[x]=db[x].filter(r=>r.ativo_id!==id)}if(!id&&u.searchParams.get('user_id')&&t.startsWith('invest_')){db[t]=[];return route.fulfill({status:204,headers:h,body:''})}const ids=/^in\.\(/.test(id)?id.slice(4,-1).split(',').map(x=>x.replace(/"/g,'')):[id];db[t]=db[t].filter(x=>id&&!ids.includes(x.id));log.push(['DELETE',t,id]);return route.fulfill({status:204,headers:h,body:''})}
    route.fulfill({status:200,headers:h,body:'[]'})
  })
  const page=await ctx.newPage()
  const msgs=[];page.on('console',x=>{if(['error','warning'].includes(x.type()))msgs.push(x.type()+': '+x.text().slice(0,300))});page.on('pageerror',e=>msgs.push('PAGEERROR: '+e.message))
  return {page,db,log,msgs,sessao,url:`http://localhost:${porta}/`,fechar:async()=>{await browser.close();srv.close()}}
}
