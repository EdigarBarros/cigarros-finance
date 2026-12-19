export type Tipo = 'entrada' | 'saida'
/** As 4 categorias fixas de antes (coluna "categoria"), usadas só sem a migração 5. */
export type CategoriaAntiga = 'transporte' | 'divida' | 'alimentacao' | 'outros'

/** Categoria criada pela pessoa (ou das que toda conta ganha no começo). */
export interface Categoria {
  id: string
  tipo: Tipo
  nome: string
  icone: string
  cor: string
  /** 'divida': as saídas nela podem abater uma dívida. */
  papel: 'divida' | null
  ordem: number
}

export interface Lancamento {
  id: string
  ano: number
  mes: number
  tipo: Tipo
  descricao: string
  valor: number
  data: string | null
  categoria_id?: string | null
  /** Coluna antiga; só vale sem a migração 5. */
  categoria?: CategoriaAntiga
  /** Banco do lançamento (opcional). */
  banco_id?: string | null
  /** Quando a saída é pagamento de uma dívida. */
  divida_id?: string | null
  /** Quando o lançamento é a baixa ("Paguei" / "Recebi") de uma conta fixa do mês. */
  conta_fixa_id?: string | null
  /** Lançado em outra moeda: o valor original. `valor` fica sempre na moeda principal. */
  valor_original?: number | null
  moeda_original?: string | null
  /** Compra no cartão de crédito: cada parcela é uma saída, com `data` no vencimento da fatura em que cai. */
  cartao_id?: string | null
  /** Junta as parcelas da mesma compra. */
  compra_id?: string | null
  /** Número desta parcela (3 de `parcelas`). */
  parcela?: number | null
  parcelas?: number | null
  /** Dia em que a pessoa comprou. */
  data_compra?: string | null
  /** Compra pulada para a fatura seguinte ("pula compra" do banco): o vencimento da fatura em que estava antes (migração 38). */
  pulada_de?: string | null
  /** Compra no cartão que outra pessoa paga: o nome dela (migração 39). Fica na fatura e no limite, fora dos seus gastos. */
  pago_por?: string | null
  /**
   * Estorno (migração 40): quanto voltou e em que dia. Com estorno, `valor` é só o que ainda conta (0 no estorno total),
   * então as somas já tiram o que voltou. Veja `lib/estorno.ts`.
   */
  estorno_valor?: number | null
  estornado_em?: string | null
  /** Pix, débito, dinheiro, boleto ou transferência (migração 11). Compra no cartão não usa: veja `formaDe`. */
  forma?: 'pix' | 'debito' | 'dinheiro' | 'boleto' | 'transferencia' | null
  /**
   * Saída que é dinheiro indo para o seu dinheiro guardado (migração 23): o banco que recebeu e onde fica (conta, caixinha ou
   * reserva). Não conta como gasto. `guardado_saldo`: o app já somou ao saldo guardado e tirou da conta de origem (`banco_id`).
   */
  guardado_banco_id?: string | null
  guardado_tipo?: TipoCaixa | null
  guardado_saldo?: boolean | null
  created_at?: string
}

/** Uma dívida existe ao longo dos meses; o saldo vem de divida_saldos e dos pagamentos. */
export interface Divida {
  id: string
  descricao: string
  valor_parcela: number | null
  /** Campos da migração 10. 'me_devem': dinheiro que alguém deve a você (recebido com lançamentos de entrada). */
  sentido?: 'devo' | 'me_devem'
  /** Com quem: banco, loja, pessoa. */
  pessoa?: string | null
  /** Vencimento da 1ª parcela (as outras no mesmo dia dos meses seguintes); sem parcela fixa, a data combinada. */
  inicio?: string | null
  total_parcelas?: number | null
  /** Moeda em que a dívida foi feita (migração 14); null = a moeda principal. Parcela e saldos ficam nessa moeda. */
  moeda?: string | null
  /** Juros da dívida em % ao mês (migração 19): 2.5 = 2,5% ao mês; null = não informado. Só faz sentido em dívida que você deve. */
  juros_mes?: number | null
  /**
   * Juros de atraso (migração 22): quanto a dívida cresce por mês ENQUANTO ESTÁ ATRASADA, em %. null = não cresce sozinha.
   * É diferente de `juros_mes`, que é o do contrato.
   */
  atraso_juros_mes?: number | null
  /** 'simples': juros só sobre o valor da parcela; 'composto': juros sobre juros. */
  atraso_tipo?: 'simples' | 'composto' | null
  /** Multa em % cobrada uma vez quando a parcela vence sem ser paga. */
  atraso_multa?: number | null
  /** 'parcela': cada parcela atrasada cresce; 'saldo': o saldo inteiro cresce (cartão). */
  atraso_base?: 'parcela' | 'saldo' | null
  /** De quanto em quanto tempo vale `atraso_juros_mes` (migração 36): 'mes' (padrão) ou 'dia' (5 = 5% ao dia). */
  atraso_periodo?: 'mes' | 'dia' | null
  /** Valor fixo cobrado por dia de atraso, na moeda da dívida (migração 36): "R$ 20 por dia". null = não cobra. */
  atraso_reais_dia?: number | null
  /** Dia em que os valores foram conferidos com o banco: os juros de atraso contam a partir dele. */
  conferido_em?: string | null
  /**
   * Quanto a pessoa recebeu de fato (ou quanto custava à vista), na moeda da dívida (migração 36). Pegou R$ 250 e vai
   * devolver R$ 270: 250 (os R$ 20 são juros já combinados). Em "me devem", quanto ela emprestou. null = não informado.
   */
  valor_recebido?: number | null
  /**
   * Em espera (migração 45): a pessoa não pretende pagar agora. A dívida continua existindo e correndo juros, e dá para
   * pagar e conferir; mas fica fora do consultor, dos gráficos, da Início e do "Para fazer". Só a página Dívidas mostra,
   * à parte, e soma no total geral.
   */
  em_espera?: boolean | null
  obs?: string | null
  /**
   * Partes da dívida (migração 21), já em ordem de vencimento: as mini-dívidas que formam uma dívida maior, uma linha por
   * parcela de cada parte. Não é coluna de `dividas`: o app junta da tabela divida_partes. Com partes, o calendário sai delas.
   */
  partes?: ParteDivida[]
  /**
   * Promessas de pagamento (migração 25), da mais antiga para a mais nova. Não é coluna de `dividas`: o app junta da tabela
   * divida_promessas.
   */
  promessas?: PromessaDivida[]
}

/** "Ficou de pagar dia 30", "agora paga amanhã" (migração 25). Se foi cumprida o app vê pelos pagamentos, não guarda. */
export interface PromessaDivida {
  id: string
  divida_id: string
  /** O dia prometido. */
  data: string
  /** Quanto ficou de pagar, na moeda da dívida; null = o que estiver atrasado. */
  valor: number | null
  obs: string | null
  created_at: string
}

/** Uma conferência com o banco (migração 37): o que o app mostrava e o que o banco mostrou, na moeda principal. */
export interface ConferenciaDivida {
  id: string
  divida_id: string
  data: string
  antes: number
  depois: number
  /** 'conferir': a pessoa digitou o valor do banco; 'pagar': o app acertou os juros do atraso antes de um pagamento. */
  origem: 'conferir' | 'pagar'
  created_at: string
  /** Migração 44: os juros que o app tinha estimado (sem a multa), na moeda principal; null/ausente = não guardado. */
  juros_estimado?: number | null
  /** Migração 44: o que estava crescendo (o atrasado, ou o saldo na regra do cartão). */
  base_juros?: number | null
  /** Migração 44: há quantos dias os juros contavam. */
  dias_juros?: number | null
  /** Migração 44: 'total' (o que se deve) ou 'quitar' (o valor com desconto para quitar hoje, que não muda a dívida). */
  qual_valor?: 'total' | 'quitar' | null
}

/** Uma parcela de uma parte da dívida: "Microfone, parcela 2 de 6, R$ 78,50, vence 02/03" (migração 21). */
export interface ParteDivida {
  id: string
  divida_id: string
  /** De que é a parte: "Microfone", "Mouse sem fio". */
  nome: string
  valor: number
  vencimento: string
  parcela: number | null
  parcelas: number | null
  /** Valor da parcela no contrato, base dos juros de atraso simples (migração 22). null/ausente = usar `valor`. */
  valor_original?: number | null
  /** Quando a parte começou: o dia da compra ou do empréstimo (migração 26). O vencimento é o dia combinado para pagar. */
  inicio?: string | null
}

/** "Em tal data, o saldo devedor era X" (informado por você ou vindo da planilha). */
export interface SaldoDivida {
  id: string
  divida_id: string
  data: string
  saldo: number
  /** Quando foi informado: desempata dois saldos do mesmo dia e diz se um pagamento do dia veio antes ou depois. */
  created_at?: string
}

/** Saída ligada a uma dívida (de qualquer ano). */
export interface Pagamento {
  id: string
  divida_id: string
  data: string | null
  /** Na moeda principal. */
  valor: number
  /** Saída ou entrada: numa dívida sua, a saída paga e a entrada (dinheiro emprestado) aumenta; em "me devem", é o contrário. */
  tipo?: Tipo
  /** Pago em outra moeda: o valor original (migração 4). */
  valor_original?: number | null
  moeda_original?: string | null
  /** Quando foi lançado (para saber se veio antes ou depois de um ajuste de saldo do mesmo dia). */
  created_at?: string | null
}

/** Banco cadastrado por você (Nubank, Itaú, Next, dinheiro vivo…). */
export interface Banco {
  id: string
  nome: string
  cor: string
  ordem: number
  /** O banco que a pessoa mais usa (migração 53; sem ela, só no aparelho): os lançamentos já vêm nele. */
  principal?: boolean
  /** Como cada lugar do banco (conta, caixinha, reserva) rende e se dá para tirar (migração 53; sem ela, só no aparelho). */
  cofres?: Cofres | null
}

/**
 * Um lugar de um banco: a conta ('cc'), a caixinha e a reserva de sempre, e as caixinhas que a pessoa cria ('cx-' + id;
 * migração 54 para o lançamento poder apontar para elas).
 */
export type TipoBase = 'cc' | 'caixinha' | 'reserva'
export type TipoCaixa = TipoBase | `cx-${string}`

/**
 * Como o dinheiro rende: 'nao' (não rende), 'cdi' (% do CDI), 'mes' (% ao mês), 'ano' (% ao ano) ou 'aprender' (a pessoa
 * não sabe: o app aprende pelos valores que ela confere no banco).
 */
export type Rende = 'nao' | 'cdi' | 'mes' | 'ano' | 'aprender'
/** Quanto dá para tirar: tudo a qualquer hora, só uma parte (o resto fica preso) ou nada por enquanto. */
export type Resgate = 'livre' | 'parte' | 'preso'

/** Um lugar de um banco (a conta, a caixinha ou a reserva): o nome, como rende, se dá para tirar e os valores conferidos. */
export interface Cofre {
  /** "Cofrinhos", "Caixinha Turbo"; vazio = o nome do tipo. */
  nome?: string | null
  /** null = a pessoa não disse. */
  rende?: Rende | null
  /** Com 'cdi': % do CDI (100 = 100%); 'mes': % ao mês; 'ano': % ao ano. */
  taxa?: number | null
  /** null = a pessoa não disse (vale "livre", menos na caixinha que garante limite de cartão). */
  resgate?: Resgate | null
  /** Com 'parte': quanto fica preso. */
  preso?: number | null
  /** Preso até este dia (carência, vencimento), AAAA-MM-DD; null = sem data. */
  presoAte?: string | null
  /** O valor que o app do banco mostrava: [dia AAAA-MM-DD, valor, quando foi digitado (ms)]. Do mais antigo ao mais novo. */
  leituras?: [string, number, number?][]
  /**
   * Até que dia o saldo já conta o rendimento (a última conferência, ou o dia em que a pessoa somou o rendimento estimado):
   * o "rendeu desde então" parte daqui, para o mesmo rendimento não ser somado duas vezes.
   */
  rendimentoAte?: string | null
}
export type Cofres = Partial<Record<TipoCaixa, Cofre>>
/** Saldo guardado em cada banco no mês, pelo id do banco. */
export type Caixa = Record<string, Partial<Record<TipoCaixa, number>> | undefined>

export interface Mes {
  ano: number
  mes: number
  investimentos: number
  /**
   * O valor de `investimentos` saiu da carteira do Invest (lib/invest/saldos.ts) e não do que a pessoa digitou: zero quer
   * dizer zero mesmo, e não "ainda não informei" (o mês não herda o do mês anterior). Nunca é gravado no banco.
   */
  investimentosDaCarteira?: boolean
  /** Saldo guardado em cada outra moeda, pelo código ({ USD: 1200, EUR: 300 }). */
  moedas: Record<string, number>
  meta_usd: number
  caixa: Caixa
}

/** Os três lugares de sempre de cada banco. As caixinhas criadas pela pessoa vêm de `lugaresDoBanco`. */
export const TIPOS_CAIXA: TipoBase[] = ['cc', 'caixinha', 'reserva']

/** Uma caixinha criada pela pessoa ('cx-' e até 16 letras minúsculas ou números). */
export const ehCaixinhaCriada = (k: string): k is `cx-${string}` => /^cx-[a-z0-9]{1,16}$/.test(k)
/** Um lugar válido de banco (um dos três de sempre ou uma caixinha criada). */
export const ehLugar = (k: string): k is TipoCaixa => (TIPOS_CAIXA as string[]).includes(k) || ehCaixinhaCriada(k)
/** Id de uma caixinha nova: o instante em base 36 (ordena pela criação) e um pedaço aleatório. */
export const novoIdDeCaixinha = (agora = Date.now()): `cx-${string}` => `cx-${agora.toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`
/** Os valores de cada lugar de um banco no mês (só lugares válidos). */
export const valoresDoBanco = (b: Partial<Record<TipoCaixa, number>> | undefined): [TipoCaixa, number][] =>
  Object.entries(b ?? {}).filter((e): e is [TipoCaixa, number] => ehLugar(e[0]) && typeof e[1] === 'number')
/** Algum lugar de algum banco tem valor informado no mês. */
export const caixaTemValor = (c: Caixa | undefined) => Object.values(c ?? {}).some((b) => valoresDoBanco(b).length > 0)
/**
 * Os lugares de um banco, em ordem: conta, caixinha e reserva, e depois as caixinhas criadas (pela ordem de criação), as que
 * têm configuração ou dinheiro no mês. A caixinha apagada (sem configuração) com saldo zero some.
 */
export function lugaresDoBanco(banco: Pick<Banco, 'cofres'>, saldos?: Partial<Record<TipoCaixa, number>>): TipoCaixa[] {
  const criadas = new Set<`cx-${string}`>()
  for (const k of Object.keys(banco.cofres ?? {})) if (ehCaixinhaCriada(k)) criadas.add(k)
  for (const [k, v] of valoresDoBanco(saldos)) if (ehCaixinhaCriada(k) && Math.abs(v) >= 0.005) criadas.add(k)
  return [...TIPOS_CAIXA, ...[...criadas].sort()]
}
/** Caixinha e reserva somam na mesma conta: as criadas pela pessoa contam como caixinha nos totais por tipo. */
export const grupoDoLugar = (t: TipoCaixa): TipoBase => (ehCaixinhaCriada(t) ? 'caixinha' : t as TipoBase)

/** Partes do painel que cada pessoa liga ou desliga conforme a vida dela. */
export type Modulo = 'dividas' | 'contas' | 'cartoes' | 'bancos' | 'investimentos' | 'moedas' | 'metas'
export type Detalhe = 'simples' | 'equilibrado' | 'detalhado'

/** Como o painel se adapta a cada pessoa: respostas das perguntas iniciais e ajustes feitos depois. */
export interface Perfil {
  nome: string
  /** Moeda principal: todos os totais aparecem nela. */
  moeda: string
  /** Outras moedas que a pessoa usa além da principal. */
  moedas: string[]
  detalhe: Detalhe
  modulos: Record<Modulo, boolean>
  /** Sugestões recusadas, para o app não insistir. */
  dispensadas: string[]
  /** null enquanto as perguntas iniciais não foram respondidas. */
  onboarding_em: string | null
  /** Foto (data URL pequena). Gravada à parte do resto do perfil: a coluna só existe com a migração 9. */
  foto?: string | null
}

/**
 * De onde parte o saldo que passa de um mês para o outro (migração 27): quanto a pessoa tinha no começo de um mês. Não é um
 * lançamento. Daí em diante, cada mês começa com o saldo do fim do anterior (lib/saldoCorrido.ts).
 */
export interface SaldoInicial {
  /** Quanto ela tinha, na moeda principal (negativo: estava no cheque especial). */
  valor: number
  /** O mês em que começa a conta, "AAAA-MM". */
  mes: string
}

/** Objetivo para juntar dinheiro (viagem, reserva de emergência, carro…), na moeda que a pessoa escolher. */
export interface Meta {
  id: string
  nome: string
  icone: string
  cor: string
  moeda: string
  alvo: number
  /** Opcional: com prazo, o app calcula quanto guardar por mês. */
  prazo: string | null
  ordem: number
  created_at?: string
}

/** Dinheiro guardado (positivo) ou retirado (negativo) de uma meta, na moeda dela. */
export interface MovimentoMeta {
  id: string
  meta_id: string
  data: string
  valor: number
  descricao: string
}

/** Conta que se repete todo mês: aluguel, luz, internet (saída) ou salário (entrada). */
export interface ContaFixa {
  id: string
  tipo: Tipo
  descricao: string
  /** Valor de costume; na baixa a pessoa pode trocar. */
  valor: number
  categoria_id: string | null
  banco_id: string | null
  /** Dia do vencimento ou do recebimento (1 a 31); em mês mais curto vale o último dia. */
  dia: number
  /** Moeda da conta (migração 14); null = a moeda principal. `valor` fica nessa moeda. */
  moeda?: string | null
  /** Cotação combinada (migração 15): quanto vale 1 da moeda da conta na principal. null = a cotação do dia. */
  cotacao?: number | null
  /** Primeiro mês em que vale (dia 1 do mês). */
  inicio: string
  /** Último mês em que vale (dia 1 do mês); null = continua. */
  fim: string | null
  ativa: boolean
  created_at?: string
  /**
   * Meses (AAAA-MM) em que a conta já foi recebida ou paga adiantada, num mês anterior (a parcela que caiu antes da hora).
   * Não é coluna do banco: vem das preferências (`adiantadaDaConta` em lib/contasFixas.ts) e é posta na conta ao carregar.
   */
  adiantadas?: { mes: string; lancId: string; data: string }[]
}

/** Cartão de crédito. As compras entram na fatura do mês que vence depois do dia de fechamento. */
export interface CartaoCredito {
  id: string
  nome: string
  cor: string
  banco_id: string | null
  limite: number | null
  dia_fechamento: number
  dia_vencimento: number
  ativo: boolean
  /** Dinheiro numa caixinha do banco que vira limite extra (migração 9). */
  limite_garantido?: number
  /** O limite garantido é o valor da caixinha do banco do cartão (tela Patrimônio), não um valor fixo. */
  garantia_caixinha?: boolean
  /**
   * Quanto de limite cada R$ 1 da caixinha vira (migração 50): 1 = um para um; 1,1 = o banco dá 10% a mais (o PicPay dá).
   * Aprendido em "Conferi com o banco"; só vale com `garantia_caixinha`.
   */
  garantia_fator?: number
  /** Quando o limite foi conferido com o banco pela última vez, e o limite máximo que o banco mostrava (migração 50). */
  limite_conferido_em?: string | null
  limite_conferido_valor?: number | null
  created_at?: string
}

/**
 * Fatura resolvida (ano e mês do vencimento): paga, ou renegociada com o banco (virou uma dívida em parcelas,
 * e as compras dela deixam de contar nas saídas do mês).
 */
export interface FaturaPaga {
  id: string
  cartao_id: string
  ano: number
  mes: number
  valor: number
  pago_em: string
  banco_id: string | null
  /** Campos da migração 9. */
  tipo?: 'paga' | 'renegociada'
  /** Juros e multa pagos junto (viram uma saída à parte, `juros_lanc_id`). */
  juros?: number
  juros_lanc_id?: string | null
  /** Dívida criada na renegociação. */
  divida_id?: string | null
  obs?: string | null
  /** Campos da migração 38: o dinheiro saiu da caixinha (cofrinho) do banco, e o app tirou o valor dela em Dinheiro guardado. */
  da_caixinha?: boolean
  saldo_mexido?: boolean
}

/** Pagamento de parte de uma fatura (migração 38): a fatura continua em aberto pelo que falta. */
export interface FaturaParcial {
  id: string
  cartao_id: string
  ano: number
  mes: number
  valor: number
  pago_em: string
  banco_id: string | null
  da_caixinha: boolean
  saldo_mexido: boolean
}
