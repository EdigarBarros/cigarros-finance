// Ferramentas da conta de quem conectou. Tudo com o token da pessoa (ctx.db): o banco (RLS + tem_acesso) só entrega e só
// aceita o que é dela. Escrita só em lançamentos simples (entrada ou saída avulsa): compras no cartão, pagamentos de dívida,
// baixas de conta fixa e dinheiro guardado têm regras do app (parcelas, saldos, faturas) e continuam sendo feitos no app.
import {
  APAGA, LEITURA, MUDA, Recusa, centavos, dataValida, doBanco, hojeNoBrasil, inteiro, num, objeto, texto, uuid,
  type Contexto, type Ferramenta,
} from './comum.ts'

const MES = { type: 'integer', minimum: 1, maximum: 12, description: 'Mês (1 a 12). Sem ele, o mês de hoje.' }
const ANO = { type: 'integer', minimum: 2000, maximum: 2100, description: 'Ano. Sem ele, o ano de hoje.' }
const FORMAS = ['pix', 'debito', 'dinheiro', 'boleto', 'transferencia']

export const FERRAMENTAS_DA_CONTA: Ferramenta[] = [
  {
    nome: 'minha_conta', titulo: 'Minha conta', anotacoes: LEITURA,
    descricao: 'Nome, e-mail, moeda principal e situação do acesso ao OpusCash de quem conectou. Use primeiro para saber a moeda dos valores.',
    entrada: objeto({}),
  },
  {
    nome: 'resumo_do_mes', titulo: 'Resumo do mês', anotacoes: LEITURA,
    descricao: 'Quanto entrou, saiu e sobrou num mês, com os gastos por categoria. Compras que outra pessoa paga ficam fora dos gastos; dinheiro guardado (caixinha, reserva) não é gasto e aparece à parte.',
    entrada: objeto({ ano: ANO, mes: MES }),
  },
  {
    nome: 'listar_lancamentos', titulo: 'Listar lançamentos', anotacoes: LEITURA,
    descricao: 'Lançamentos (entradas e saídas) de um mês, do mais novo para o mais antigo. Filtre por tipo, categoria ou texto da descrição.',
    entrada: objeto({
      ano: ANO, mes: MES,
      tipo: { type: 'string', enum: ['entrada', 'saida'] },
      categoria: { type: 'string', description: 'Nome da categoria.' },
      busca: { type: 'string', description: 'Parte da descrição.' },
      limite: { type: 'integer', minimum: 1, maximum: 200, description: 'Quantos no máximo (padrão 50).' },
    }),
  },
  {
    nome: 'listar_categorias_e_bancos', titulo: 'Categorias e bancos', anotacoes: LEITURA,
    descricao: 'As categorias (de entrada e de saída) e os bancos da pessoa. Use os nomes daqui ao registrar um lançamento.',
    entrada: objeto({}),
  },
  {
    nome: 'registrar_lancamento', titulo: 'Registrar lançamento', anotacoes: MUDA,
    descricao: 'Registra uma entrada ou saída avulsa (não serve para compra no cartão, pagamento de dívida ou conta fixa: essas são feitas no app). Confirme com a pessoa antes.',
    entrada: objeto({
      tipo: { type: 'string', enum: ['entrada', 'saida'] },
      valor: { type: 'number', exclusiveMinimum: 0, description: 'Valor positivo, na moeda principal.' },
      descricao: { type: 'string', maxLength: 200 },
      data: { type: 'string', description: 'AAAA-MM-DD. Sem ela, hoje.' },
      categoria: { type: 'string', description: 'Nome de uma categoria existente do mesmo tipo.' },
      banco: { type: 'string', description: 'Nome de um banco existente.' },
      forma: { type: 'string', enum: FORMAS },
    }, ['tipo', 'valor', 'descricao']),
  },
  {
    nome: 'editar_lancamento', titulo: 'Editar lançamento', anotacoes: MUDA,
    descricao: 'Muda um lançamento avulso (pelo id de listar_lancamentos). Mande só o que muda. Confirme com a pessoa antes.',
    entrada: objeto({
      id: { type: 'string' },
      valor: { type: 'number', exclusiveMinimum: 0 },
      descricao: { type: 'string', maxLength: 200 },
      data: { type: 'string', description: 'AAAA-MM-DD' },
      categoria: { type: 'string' },
      banco: { type: 'string', description: 'Nome do banco, ou "" para tirar.' },
      forma: { type: 'string', enum: [...FORMAS, ''] },
    }, ['id']),
  },
  {
    nome: 'apagar_lancamento', titulo: 'Apagar lançamento', anotacoes: APAGA,
    descricao: 'Apaga um lançamento avulso (pelo id). Não tem volta: confirme com a pessoa antes.',
    entrada: objeto({ id: { type: 'string' } }, ['id']),
  },
  {
    nome: 'listar_dividas', titulo: 'Dívidas', anotacoes: LEITURA,
    descricao: 'Dívidas (o que a pessoa deve e o que devem a ela): parcela, número de parcelas, juros, último saldo conferido e quanto já foi pago pelo app. O saldo exato com juros de atraso é calculado no app.',
    entrada: objeto({}),
  },
  {
    nome: 'listar_metas', titulo: 'Metas', anotacoes: LEITURA,
    descricao: 'Metas de dinheiro guardado: alvo, prazo e quanto já foi guardado em cada uma.',
    entrada: objeto({}),
  },
  {
    nome: 'listar_contas_fixas', titulo: 'Contas fixas', anotacoes: LEITURA,
    descricao: 'Contas que se repetem todo mês (aluguel, salário, assinaturas): valor, dia e categoria.',
    entrada: objeto({}),
  },
  {
    nome: 'listar_cartoes', titulo: 'Cartões', anotacoes: LEITURA,
    descricao: 'Cartões de crédito: limite, dia de fechamento e de vencimento.',
    entrada: objeto({}),
  },
]

type Cat = { id: string; nome: string; tipo: string }
type Banco = { id: string; nome: string }

async function exigirAcesso(ctx: Contexto) {
  const { data, error } = await ctx.db.rpc('tem_acesso')
  doBanco(error)
  if (!data) throw new Recusa('O acesso ao OpusCash desta conta acabou (teste ou assinatura). Renove em www.opuscash.com.br para a IA voltar a ver os dados.')
}

/** Lê todas as linhas (o Supabase entrega no máximo 1000 por vez). A consulta precisa terminar com uma ordem estável. */
// deno-lint-ignore no-explicit-any
async function lerTudo<T>(consulta: () => any): Promise<T[]> {
  const todas: T[] = []
  for (;;) {
    const { data, error } = await consulta().range(todas.length, todas.length + 999)
    doBanco(error)
    todas.push(...(data ?? []))
    if (!data || data.length < 1000) return todas
  }
}

function mesPedido(args: Record<string, unknown>) {
  const [a, m] = hojeNoBrasil().split('-').map(Number)
  const ano = inteiro(args.ano) ?? a
  const mes = inteiro(args.mes) ?? m
  if (mes < 1 || mes > 12 || ano < 2000 || ano > 2100) throw new Recusa('Mês ou ano inválido.')
  return { ano, mes }
}

async function categoriasEBancos(ctx: Contexto) {
  const [c, b] = await Promise.all([
    ctx.db.from('categorias').select('id, nome, tipo').order('ordem').order('id'),
    ctx.db.from('bancos').select('id, nome').order('ordem').order('id'),
  ])
  doBanco(c.error)
  doBanco(b.error)
  return { cats: (c.data ?? []) as Cat[], bancos: (b.data ?? []) as Banco[] }
}

const igual = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0

function acharCategoria(cats: Cat[], nome: string, tipo: string) {
  const c = cats.find((x) => x.tipo === tipo && igual(x.nome, nome))
  if (!c) {
    const nomes = cats.filter((x) => x.tipo === tipo).map((x) => x.nome).join(', ')
    throw new Recusa(`Não existe a categoria "${nome}" de ${tipo === 'entrada' ? 'entrada' : 'saída'}. As que existem: ${nomes || 'nenhuma'}.`)
  }
  return c.id
}

function acharBanco(bancos: Banco[], nome: string) {
  const b = bancos.find((x) => igual(x.nome, nome))
  if (!b) throw new Recusa(`Não existe o banco "${nome}". Os que existem: ${bancos.map((x) => x.nome).join(', ') || 'nenhum'}.`)
  return b.id
}

// deno-lint-ignore no-explicit-any
function lancParaIA(l: any, cats: Map<string, string>, bancos: Map<string, string>) {
  return {
    id: l.id, data: l.data, ano: l.ano, mes: l.mes, tipo: l.tipo, descricao: l.descricao, valor: num(l.valor),
    categoria: l.categoria_id ? cats.get(l.categoria_id) ?? null : null,
    banco: l.banco_id ? bancos.get(l.banco_id) ?? null : null,
    forma: l.forma ?? (l.cartao_id ? 'cartao' : null),
    ...(l.valor_original && l.moeda_original ? { valor_original: num(l.valor_original), moeda_original: l.moeda_original } : {}),
    ...(l.parcelas ? { parcela: `${l.parcela}/${l.parcelas}` } : {}),
    ...(l.pago_por ? { pago_por: l.pago_por } : {}),
    ...(l.guardado_banco_id ? { guardado: true } : {}),
    ...(l.estorno_valor ? { estornado: num(l.estorno_valor) } : {}),
    editavel: avulso(l),
  }
}

/** Lançamento avulso: sem ligação com cartão, dívida, conta fixa ou dinheiro guardado (esses o app mantém em conjunto). */
// deno-lint-ignore no-explicit-any
const avulso = (l: any) => !l.cartao_id && !l.compra_id && !l.divida_id && !l.conta_fixa_id && !l.guardado_banco_id

async function lancAvulso(ctx: Contexto, id: string) {
  const { data, error } = await ctx.db.from('lancamentos')
    .select('id, tipo, cartao_id, compra_id, divida_id, conta_fixa_id, guardado_banco_id').eq('id', id).maybeSingle()
  doBanco(error)
  if (!data) throw new Recusa('Lançamento não encontrado.')
  if (!avulso(data)) throw new Recusa('Este lançamento faz parte de uma compra no cartão, dívida, conta fixa ou dinheiro guardado. Mude pelo app do OpusCash.')
  return data as { id: string; tipo: string }
}

export async function executarDaConta(nome: string, args: Record<string, unknown>, ctx: Contexto): Promise<unknown> {
  if (nome === 'minha_conta') {
    const [perfil, assinatura, acesso] = await Promise.all([
      ctx.db.from('perfis').select('nome, moeda, moedas').maybeSingle(),
      ctx.db.from('assinaturas').select('status, teste_fim, periodo_fim, cancela_no_fim').maybeSingle(),
      ctx.db.rpc('tem_acesso'),
    ])
    const a = assinatura.data
    return {
      nome: perfil.data?.nome ?? null, email: ctx.email, moeda_principal: perfil.data?.moeda ?? 'BRL',
      outras_moedas: perfil.data?.moedas ?? [], tem_acesso: Boolean(acesso.data),
      acesso: a ? { situacao: a.status, teste_ate: a.teste_fim, pago_ate: a.periodo_fim, cancela_no_fim: a.cancela_no_fim } : null,
      administrador: ctx.admin,
    }
  }

  await exigirAcesso(ctx)

  switch (nome) {
    case 'listar_categorias_e_bancos': {
      const { cats, bancos } = await categoriasEBancos(ctx)
      return {
        categorias_de_saida: cats.filter((c) => c.tipo === 'saida').map((c) => c.nome),
        categorias_de_entrada: cats.filter((c) => c.tipo === 'entrada').map((c) => c.nome),
        bancos: bancos.map((b) => b.nome),
      }
    }
    case 'resumo_do_mes': {
      const { ano, mes } = mesPedido(args)
      const [{ cats }, lancs] = await Promise.all([
        categoriasEBancos(ctx),
        lerTudo<{ tipo: string; valor: number; categoria_id: string | null; pago_por: string | null; guardado_banco_id: string | null }>(
          () => ctx.db.from('lancamentos').select('tipo, valor, categoria_id, pago_por, guardado_banco_id').eq('ano', ano).eq('mes', mes).order('id')),
      ])
      const nomeCat = new Map(cats.map((c) => [c.id, c.nome]))
      let entrou = 0, saiu = 0, guardado = 0, deOutros = 0
      const porCategoria: Record<string, number> = {}
      for (const l of lancs) {
        const v = num(l.valor)
        if (l.tipo === 'entrada') { entrou += v; continue }
        if (l.pago_por) { deOutros += v; continue }
        if (l.guardado_banco_id) { guardado += v; continue }
        saiu += v
        const k = (l.categoria_id && nomeCat.get(l.categoria_id)) || 'Sem categoria'
        porCategoria[k] = (porCategoria[k] ?? 0) + v
      }
      return {
        ano, mes, lancamentos: lancs.length, entrou: centavos(entrou), saiu: centavos(saiu), sobrou: centavos(entrou - saiu), sobrou_depois_de_guardar: centavos(entrou - saiu - guardado),
        guardado: centavos(guardado), pago_por_outras_pessoas: centavos(deOutros),
        gastos_por_categoria: Object.entries(porCategoria).sort((a, b) => b[1] - a[1]).map(([categoria, valor]) => ({ categoria, valor: centavos(valor) })),
      }
    }
    case 'listar_lancamentos': {
      const { ano, mes } = mesPedido(args)
      const limite = Math.min(Math.max(inteiro(args.limite) ?? 50, 1), 200)
      const { cats, bancos } = await categoriasEBancos(ctx)
      let q = ctx.db.from('lancamentos').select('*').eq('ano', ano).eq('mes', mes)
      if (args.tipo === 'entrada' || args.tipo === 'saida') q = q.eq('tipo', args.tipo)
      const cat = texto(args.categoria, 80)
      if (cat) q = q.in('categoria_id', cats.filter((c) => igual(c.nome, cat)).map((c) => c.id).concat('00000000-0000-0000-0000-000000000000'))
      const busca = texto(args.busca, 80).replace(/[%_\\,()]/g, ' ').trim()
      if (busca) q = q.ilike('descricao', `%${busca}%`)
      const { data, error } = await q.order('data', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(limite)
      doBanco(error)
      const mc = new Map(cats.map((c) => [c.id, c.nome]))
      const mb = new Map(bancos.map((b) => [b.id, b.nome]))
      return { ano, mes, lancamentos: (data ?? []).map((l) => lancParaIA(l, mc, mb)) }
    }
    case 'registrar_lancamento': {
      const tipo = args.tipo === 'entrada' ? 'entrada' : args.tipo === 'saida' ? 'saida' : null
      if (!tipo) throw new Recusa('Diga se é entrada ou saída.')
      const valor = centavos(Number(args.valor))
      if (!Number.isFinite(valor) || valor <= 0 || valor > 1e10) throw new Recusa('Valor inválido.')
      const descricao = texto(args.descricao, 200)
      if (!descricao) throw new Recusa('Escreva uma descrição.')
      const data = args.data ? dataValida(args.data) : hojeNoBrasil()
      const forma = texto(args.forma, 20)
      if (forma && !FORMAS.includes(forma)) throw new Recusa('Forma de pagamento inválida.')
      const { cats, bancos } = await categoriasEBancos(ctx)
      const linha = {
        tipo, valor, descricao, data, ano: Number(data.slice(0, 4)), mes: Number(data.slice(5, 7)),
        categoria_id: texto(args.categoria, 80) ? acharCategoria(cats, texto(args.categoria, 80), tipo) : null,
        banco_id: texto(args.banco, 80) ? acharBanco(bancos, texto(args.banco, 80)) : null,
        forma: forma || null,
      }
      const { data: novo, error } = await ctx.db.from('lancamentos').insert(linha).select('*').single()
      doBanco(error)
      return { registrado: lancParaIA(novo, new Map(cats.map((c) => [c.id, c.nome])), new Map(bancos.map((b) => [b.id, b.nome]))) }
    }
    case 'editar_lancamento': {
      const atual = await lancAvulso(ctx, uuid(args.id, 'Lançamento'))
      const { cats, bancos } = await categoriasEBancos(ctx)
      const patch: Record<string, unknown> = {}
      if (args.valor !== undefined) {
        const v = centavos(Number(args.valor))
        if (!Number.isFinite(v) || v <= 0 || v > 1e10) throw new Recusa('Valor inválido.')
        patch.valor = v
      }
      if (args.descricao !== undefined) {
        const d = texto(args.descricao, 200)
        if (!d) throw new Recusa('A descrição não pode ficar vazia.')
        patch.descricao = d
      }
      if (args.data !== undefined) {
        const d = dataValida(args.data)
        Object.assign(patch, { data: d, ano: Number(d.slice(0, 4)), mes: Number(d.slice(5, 7)) })
      }
      if (args.categoria !== undefined) patch.categoria_id = texto(args.categoria, 80) ? acharCategoria(cats, texto(args.categoria, 80), atual.tipo) : null
      if (args.banco !== undefined) patch.banco_id = texto(args.banco, 80) ? acharBanco(bancos, texto(args.banco, 80)) : null
      if (args.forma !== undefined) {
        const f = texto(args.forma, 20)
        if (f && !FORMAS.includes(f)) throw new Recusa('Forma de pagamento inválida.')
        patch.forma = f || null
      }
      if (!Object.keys(patch).length) throw new Recusa('Diga o que muda.')
      const { data, error } = await ctx.db.from('lancamentos').update(patch).eq('id', atual.id).select('*').single()
      doBanco(error)
      return { editado: lancParaIA(data, new Map(cats.map((c) => [c.id, c.nome])), new Map(bancos.map((b) => [b.id, b.nome]))) }
    }
    case 'apagar_lancamento': {
      const atual = await lancAvulso(ctx, uuid(args.id, 'Lançamento'))
      const { error } = await ctx.db.from('lancamentos').delete().eq('id', atual.id)
      doBanco(error)
      return { apagado: atual.id }
    }
    case 'listar_dividas': {
      const [d, s, pagos] = await Promise.all([
        ctx.db.from('dividas').select('*').order('created_at').order('id'),
        lerTudo<{ divida_id: string; data: string; saldo: number }>(() => ctx.db.from('divida_saldos').select('divida_id, data, saldo').order('data').order('id')),
        lerTudo<{ divida_id: string; tipo: string; valor: number }>(() => ctx.db.from('lancamentos').select('divida_id, tipo, valor').not('divida_id', 'is', null).order('id')),
      ])
      doBanco(d.error)
      const ultimo = new Map<string, { data: string; saldo: number }>()
      for (const x of s) ultimo.set(x.divida_id, { data: x.data, saldo: num(x.saldo) })
      const pago = new Map<string, number>()
      for (const l of pagos) pago.set(l.divida_id, (pago.get(l.divida_id) ?? 0) + num(l.valor))
      return {
        dividas: (d.data ?? []).map((x) => ({
          id: x.id, descricao: x.descricao, sentido: x.sentido === 'me_devem' ? 'me devem' : 'eu devo', com_quem: x.pessoa ?? null,
          moeda: x.moeda ?? null, valor_parcela: x.valor_parcela === null ? null : num(x.valor_parcela), total_parcelas: x.total_parcelas ?? null,
          inicio: x.inicio ?? null, juros_ao_mes: x.juros_mes === null || x.juros_mes === undefined ? null : num(x.juros_mes),
          em_espera: Boolean(x.em_espera), ultimo_saldo_conferido: ultimo.get(x.id) ?? null,
          pago_ou_recebido_pelo_app: centavos(pago.get(x.id) ?? 0),
        })),
      }
    }
    case 'listar_metas': {
      const [m, mov] = await Promise.all([
        ctx.db.from('metas').select('id, nome, moeda, alvo, prazo').order('ordem').order('id'),
        lerTudo<{ meta_id: string; valor: number }>(() => ctx.db.from('meta_movimentos').select('meta_id, valor').order('id')),
      ])
      doBanco(m.error)
      const guardado = new Map<string, number>()
      for (const x of mov) guardado.set(x.meta_id, (guardado.get(x.meta_id) ?? 0) + num(x.valor))
      return {
        metas: (m.data ?? []).map((x) => {
          const g = centavos(guardado.get(x.id) ?? 0)
          return { id: x.id, nome: x.nome, moeda: x.moeda ?? null, alvo: num(x.alvo), prazo: x.prazo, guardado: g, falta: centavos(Math.max(num(x.alvo) - g, 0)) }
        }),
      }
    }
    case 'listar_contas_fixas': {
      const [{ cats }, c] = await Promise.all([
        categoriasEBancos(ctx),
        ctx.db.from('contas_fixas').select('id, tipo, descricao, valor, categoria_id, dia, inicio, fim, ativa, moeda').order('dia').order('id'),
      ])
      doBanco(c.error)
      const mc = new Map(cats.map((x) => [x.id, x.nome]))
      return {
        contas_fixas: (c.data ?? []).map((x) => ({
          id: x.id, tipo: x.tipo, descricao: x.descricao, valor: num(x.valor), moeda: x.moeda ?? null, dia: x.dia,
          categoria: x.categoria_id ? mc.get(x.categoria_id) ?? null : null, desde: x.inicio, ate: x.fim, ativa: x.ativa,
        })),
      }
    }
    case 'listar_cartoes': {
      const { data, error } = await ctx.db.from('cartoes').select('id, nome, limite, dia_fechamento, dia_vencimento, ativo').order('created_at').order('id')
      doBanco(error)
      return { cartoes: (data ?? []).map((x) => ({ ...x, limite: x.limite === null ? null : num(x.limite) })) }
    }
  }
  throw new Recusa(`Ferramenta desconhecida: ${nome}`)
}
