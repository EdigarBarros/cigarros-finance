// Conta de demonstração da "virada" (Diego, 2026 inteiro): de janeiro a julho, salário curto, dívidas crescendo e
// empréstimo novo para fechar o mês; em agosto, emprego novo: ele corta gastos, quita o cheque especial e o empréstimo e
// começa a guardar na caixinha. O Kairo deve perceber a fase nova (lib/jornada.ts). Tudo inventado.
// Os testes fixam o relógio em 11 de dezembro de 2026 (testar-jornada.cjs).
const U='22222222-2222-4222-8222-222222222222'
const ANO=2026
const id=(p,n)=>`${p}-${String(n).padStart(4,'0')}-4000-8000-000000000001`
const pad=n=>String(n).padStart(2,'0')
const cats=[
 ['saida','Alimentação','🍽️','#ff9f0a',null],['saida','Moradia','🏠','#64d2ff',null],['saida','Transporte','🚗','#0a84ff',null],
 ['saida','Lazer','🎉','#ff375f',null],['saida','Dívidas e parcelas','💳','#ffd60a','divida'],['saida','Outros','📦','#636366',null],
 ['entrada','Salário','💼','#30d158',null],['entrada','Renda extra','🧑‍💻','#63e6e2',null]]
const categorias=cats.map(([tipo,nome,icone,cor,papel],i)=>({id:id('c',i+1),user_id:U,tipo,nome,icone,cor,papel,ordem:i+1}))
const C=n=>categorias.find(c=>c.nome===n).id
const bancos=[{id:id('b',1),user_id:U,nome:'Banco Azul',cor:'#1f6feb',ordem:0}]
const [AZ]=bancos.map(b=>b.id)
const [CARTAO,EMP,CHEQUE]=[id('d',1),id('d',2),id('d',3)]
let seq=0
const lanc=[]
const L=(mes,dia,tipo,descricao,valor,cat,extra={})=>lanc.push({id:id('l',++seq),user_id:U,ano:ANO,mes,tipo,descricao,valor,data:`${ANO}-${pad(mes)}-${pad(dia)}`,categoria_id:C(cat),banco_id:AZ,forma:'pix',created_at:`${ANO}-${pad(mes)}-${pad(dia)}T12:00:00Z`,...extra})
for(let m=1;m<=12;m++){
  const virou=m>=8
  if(m===12){
    // dezembro até o dia 11: o salário, a parcela do cartão e o começo do mês
    L(12,5,'entrada','Salário',6000,'Salário'); L(12,10,'saida','Parcela do cartão renegociado',600,'Dívidas e parcelas',{divida_id:CARTAO})
    L(12,6,'saida','Aluguel',1100,'Moradia'); L(12,8,'saida','Mercado',310,'Alimentação'); L(12,9,'saida','Ônibus e metrô',90,'Transporte')
    break
  }
  L(m,5,'entrada','Salário',virou?6000:3200,'Salário')
  L(m,6,'saida','Aluguel',1100,'Moradia')
  L(m,7,'saida','Luz, água e internet',virou?260:290,'Moradia')
  // o dia a dia: mais apertado na fase nova
  const dia=virou?[310,280,260,240,150]:[420,390,410,380,410]
  dia.forEach((v,i)=>L(m,8+i*4,'saida',['Mercado','Feira','Mercado','Padaria e açougue','Farmácia'][i],v,i===4?'Outros':'Alimentação'))
  L(m,12,'saida','Ônibus e metrô',virou?180:220,'Transporte')
  L(m,20,'saida',virou?'Cinema':'Bar e delivery',virou?120:380,'Lazer')
  L(m,10,'saida','Parcela do cartão renegociado',600,'Dívidas e parcelas',{divida_id:CARTAO})
  if(!virou){
    L(m,15,'saida','Parcela do empréstimo',500,'Dívidas e parcelas',{divida_id:EMP})
    // março e junho: mais dinheiro emprestado para fechar o mês
    if(m===3||m===6) L(m,22,'entrada','Empréstimo novo',1500,'Renda extra',{divida_id:EMP})
  }else{
    L(m,25,'saida','Guardar na caixinha',700,'Outros',{guardado_banco_id:AZ})
    if(m===8){ L(m,12,'saida','Pagamento do cheque especial',2100,'Dívidas e parcelas',{divida_id:CHEQUE}); L(m,15,'saida','Parcela do empréstimo',500,'Dívidas e parcelas',{divida_id:EMP}) }
    if(m===9){ L(m,12,'saida','Pagamento do cheque especial',400,'Dívidas e parcelas',{divida_id:CHEQUE}); L(m,15,'saida','Adiantamento do empréstimo',1700,'Dívidas e parcelas',{divida_id:EMP}) }
    if(m===10) L(m,15,'saida','Adiantamento do empréstimo',2100,'Dívidas e parcelas',{divida_id:EMP})
    if(m===11) L(m,15,'saida','Quitação do empréstimo',1200,'Dívidas e parcelas',{divida_id:EMP})
  }
}
const dividas=[
 {id:CARTAO,user_id:U,descricao:'Cartão renegociado',valor_parcela:600,sentido:'devo',pessoa:'Banco Azul',inicio:'2026-01-10',total_parcelas:18,moeda:null,juros_mes:2,created_at:'2026-01-02T00:00:00Z'},
 {id:EMP,user_id:U,descricao:'Empréstimo pessoal',valor_parcela:500,sentido:'devo',pessoa:'Financeira',inicio:'2026-01-15',total_parcelas:12,moeda:null,juros_mes:4,created_at:'2026-01-02T00:00:00Z'},
 {id:CHEQUE,user_id:U,descricao:'Cheque especial',valor_parcela:null,sentido:'devo',pessoa:'Banco Azul',inicio:null,total_parcelas:null,moeda:null,juros_mes:8,created_at:'2026-01-02T00:00:00Z'}]
const divida_saldos=[
 {id:id('s',1),user_id:U,divida_id:CARTAO,data:'2026-01-02',saldo:10800},
 {id:id('s',2),user_id:U,divida_id:EMP,data:'2026-01-02',saldo:6000},
 {id:id('s',3),user_id:U,divida_id:CHEQUE,data:'2026-01-02',saldo:2500}]
// a conta e a caixinha no fim de cada mês: a caixinha começa em agosto
const meses=[]
for(let m=1;m<=12;m++) meses.push({user_id:U,ano:ANO,mes:m,investimentos:0,usd:0,meta_usd:0,moedas:{},
  caixa:{[AZ]:{cc:m>=8?600+(m-8)*250:150,caixinha:m>=8?Math.min(4,m-7)*700:0,reserva:0}}})
module.exports={perfil:{nome:'Diego',moeda:'BRL',moedas:[],detalhe:'equilibrado',modulos:{dividas:true,contas:false,cartoes:false,bancos:true,investimentos:false,moedas:false,metas:false},dispensadas:['tour','importar','investir','moedas','cartoes','metas','contas','parcelas'],onboarding_em:'2026-01-02T00:00:00Z'},
 dados:{categorias,bancos,cartoes:[],lancamentos:lanc,contas_fixas:[],dividas,divida_saldos,metas:[],meta_movimentos:[],meses,faturas_pagas:[],invest_ativos:[],invest_operacoes:[],invest_precos:[],invest_importacoes:[],invest_config:[]}}
