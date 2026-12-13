import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CATEGORIAS_ANTIGAS } from './categorias'
import { normPerfil } from './perfil'
import { juntarMemorias, MEMORIA_VAZIA, normMemoria, type MemoriaConsultor } from './memoria'
import { GOSTO_VAZIO, normGosto, type Gosto } from './gosto'
import { normPlanejamentos, type Planejamentos } from './planejamento'
import { maisRecente, normCelular, type Celular } from './widgets'
import { lerTudo, supabase } from './supabase'
import type { EscolhaZerar, ParteZerar } from './zerar'
import type { Banco, Categoria, Cofre, Cofres, ConferenciaDivida, Divida, Lancamento, Mes, Meta, MovimentoMeta, Pagamento, ParteDivida, Perfil, PromessaDivida, SaldoDivida, SaldoInicial, TipoCaixa } from './types'
import { normCofres } from './caixinhas'
import { fmtDataLonga } from './format'
import { mesesDaAnalise } from './conselheiro'
import { moedaDaDivida, nativoDiv, type Calendario, type SituacaoDivida } from './dividas'
import { pistaDaConferencia } from './jurosAprendido'
import { tx } from './textos'
import { normSaldoInicial } from './saldoCorrido'
import { normRevisao, revisaoMaisRecente, REVISAO_INICIAL, type Revisao } from './revisao'

const num = (v: unknown) => Number(v ?? 0)

const normLanc = (r: Lancamento): Lancamento => ({
  ...r, valor: num(r.valor), valor_original: r.valor_original == null ? null : num(r.valor_original),
  estorno_valor: r.estorno_valor == null ? null : num(r.estorno_valor),
})
const normDiv = (r: Divida): Divida => ({
  ...r, valor_parcela: r.valor_parcela == null ? null : num(r.valor_parcela),
  ...('juros_mes' in r ? { juros_mes: r.juros_mes == null ? null : num(r.juros_mes) } : {}),
  ...('atraso_juros_mes' in r ? { atraso_juros_mes: r.atraso_juros_mes == null ? null : num(r.atraso_juros_mes) } : {}),
  ...('atraso_multa' in r ? { atraso_multa: r.atraso_multa == null ? null : num(r.atraso_multa) } : {}),
  ...('atraso_reais_dia' in r ? { atraso_reais_dia: r.atraso_reais_dia == null ? null : num(r.atraso_reais_dia) } : {}),
  ...('valor_recebido' in r ? { valor_recebido: r.valor_recebido == null ? null : num(r.valor_recebido) } : {}),
})
const normSaldo = (r: SaldoDivida): SaldoDivida => ({ ...r, saldo: num(r.saldo) })
const normParte = (r: ParteDivida): ParteDivida => ({
  ...r, valor: num(r.valor), ...('valor_original' in r ? { valor_original: r.valor_original == null ? null : num(r.valor_original) } : {}),
})
const centavos = (n: number) => Math.round(n * 100) / 100
/** Dia de hoje (AAAA-MM-DD) no fuso do aparelho. */
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const normMeta = (r: Meta): Meta => ({ ...r, alvo: num(r.alvo) })
const normMovMeta = (r: MovimentoMeta): MovimentoMeta => ({ ...r, valor: num(r.valor) })
const normMes = (r: Mes & { usd?: number }): Mes => {
  const { usd, ...resto } = r
  const moedas = Object.fromEntries(Object.entries(r.moedas ?? {}).map(([k, v]) => [k, num(v)]))
  // Bancos ainda sem a migração 4 só têm a coluna antiga de dólar.
  if (!r.moedas && num(usd) > 0) moedas.USD = num(usd)
  return { ...resto, investimentos: num(r.investimentos), meta_usd: num(r.meta_usd), moedas, caixa: r.caixa ?? {} }
}
/** Tabela ainda não criada (migração pendente). */
const faltaTabela = (e: { code?: string; message: string }) =>
  e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message)
/** Coluna ainda não criada (migração pendente). Só isso conta como "migração faltando": timeout e rede caída não. */
const faltaColuna = (e: { code?: string; message: string }) =>
  e.code === '42703' || e.code === 'PGRST204' || /column .*does not exist|could not find .*column/i.test(e.message)
const chaveFoto = (userId: string) => `opuscash-foto-${userId}`
/** O ponto de partida do saldo de um mês para o outro também fica no aparelho: vale sem a migração 27. */
/** A arrumação da Início do celular (migração 35): fica sempre no aparelho e, com a coluna, também no banco. */
const chaveCelular = (userId: string) => `opuscash-celular-${userId}`
const celularLocal = (userId: string): Celular | null => {
  try {
    const t = localStorage.getItem(chaveCelular(userId))
    return t ? normCelular(JSON.parse(t)) : null
  } catch {
    return null
  }
}
/** A revisão rápida (migração 51): fica sempre no aparelho e, com a coluna, também no banco. */
const chaveRevisao = (userId: string) => `opuscash-revisao-${userId}`
const revisaoLocal = (userId: string): Revisao | null => {
  try {
    const t = localStorage.getItem(chaveRevisao(userId))
    return t ? normRevisao(JSON.parse(t)) : null
  } catch {
    return null
  }
}
/**
 * O banco principal e as caixinhas de cada banco (migração 53): sem a migração, ficam só no aparelho; quando a migração roda,
 * o que estava aqui sobe para o banco de dados na próxima leitura.
 */
const chaveCofres = (userId: string) => `opuscash-cofres-${userId}`
type CofresLocais = Record<string, { principal?: boolean; cofres?: Cofres | null }>
const cofresLocais = (userId: string): CofresLocais => {
  try {
    const t = JSON.parse(localStorage.getItem(chaveCofres(userId)) ?? '{}') as Record<string, { principal?: unknown; cofres?: unknown }>
    return Object.fromEntries(Object.entries(t && typeof t === 'object' ? t : {}).map(([id, x]) => [id, { principal: x?.principal === true, cofres: normCofres(x?.cofres) }]))
  } catch {
    return {}
  }
}
const gravarCofresLocais = (userId: string, c: CofresLocais) => {
  try {
    if (Object.keys(c).length) localStorage.setItem(chaveCofres(userId), JSON.stringify(c))
    else localStorage.removeItem(chaveCofres(userId))
  } catch { /* sem armazenamento: vale só nesta visita */ }
}
const chaveSaldoInicial = (userId: string) => `opuscash-saldo-inicial-${userId}`
const saldoInicialLocal = (userId: string): SaldoInicial | null => {
  try {
    const t = localStorage.getItem(chaveSaldoInicial(userId))
    return t ? normSaldoInicial(JSON.parse(t)) : null
  } catch {
    return null
  }
}
/** O mínimo de cada lançamento para somar o que sobrou nos meses de outros anos (saldo de um mês para o outro). */
export type LancParaSaldo = Pick<Lancamento, 'ano' | 'mes' | 'tipo' | 'valor' | 'cartao_id' | 'guardado_banco_id'>
/** A memória do consultor (lib/memoria.ts) também fica no aparelho: vale sem a migração 24 e enquanto a rede falha. */
const chaveMemoria = (userId: string) => `opuscash-consultor-${userId}`
const memoriaLocal = (userId: string): MemoriaConsultor => {
  try {
    const t = localStorage.getItem(chaveMemoria(userId))
    return t ? normMemoria(JSON.parse(t)) : MEMORIA_VAZIA
  } catch {
    return MEMORIA_VAZIA
  }
}
/** O gosto da pessoa na tela do Consultor (lib/gosto.ts): no aparelho e, com a migração 24, junto da memória no banco. */
const chaveGosto = (userId: string) => `opuscash-gosto-${userId}`
const gostoLocal = (userId: string): Gosto => {
  try {
    const t = localStorage.getItem(chaveGosto(userId))
    return t ? normGosto(JSON.parse(t)) : GOSTO_VAZIO
  } catch {
    return GOSTO_VAZIO
  }
}
/** O plano do mês (lib/planejamento.ts): no aparelho e, com a migração 24, junto da memória no banco. */
const chavePlanejamento = (userId: string) => `opuscash-planejamento-${userId}`
const planejamentoLocal = (userId: string): Planejamentos => {
  try {
    const t = localStorage.getItem(chavePlanejamento(userId))
    return t ? normPlanejamentos(JSON.parse(t)) : {}
  } catch {
    return {}
  }
}
/** Entre o plano do aparelho e o do banco, vale, mês a mês, o que foi mexido por último. */
const juntarPlanejamentos = (a: Planejamentos, b: Planejamentos): Planejamentos => {
  const saida: Planejamentos = { ...a }
  for (const [mes, v] of Object.entries(b)) if (!saida[mes] || v.em > saida[mes].em) saida[mes] = v
  return saida
}
const temAlgo = (m: MemoriaConsultor) => m.objetivo !== null || m.acompanhados.length > 0
const fotoLocal = (userId: string) => {
  try {
    return localStorage.getItem(chaveFoto(userId))
  } catch {
    return null
  }
}
/** Lançamento ligado a uma dívida: saída que paga o que você deve e entrada que recebe de quem te deve abatem; entrada que é empréstimo recebido (ou saída que empresta mais) aumenta. */
const paraPagamento = (l: Lancamento): Pagamento | null =>
  l.divida_id ? { id: l.id, divida_id: l.divida_id, data: l.data, valor: l.valor, tipo: l.tipo, valor_original: l.valor_original ?? null, moeda_original: l.moeda_original ?? null, created_at: l.created_at ?? null } : null
/** Campos de dívida que só existem com a migração 10. */
const EXTRAS_DIVIDA = ['sentido', 'pessoa', 'inicio', 'total_parcelas', 'obs'] as const
const semExtrasDivida = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !(EXTRAS_DIVIDA as readonly string[]).includes(k))) as Partial<T>
/** Sem a migração 14 a coluna `moeda` não existe. */
const semMoedaDivida = <T extends object>(o: T) => { const { moeda: _m, ...resto } = o as T & { moeda?: unknown }; return resto as T }
/** Sem a migração 19 a coluna `juros_mes` não existe. */
const semJurosDivida = <T extends object>(o: T) => { const { juros_mes: _j, ...resto } = o as T & { juros_mes?: unknown }; return resto as T }
/** Campos de juros de atraso, que só existem com a migração 22. */
const CAMPOS_ATRASO = ['atraso_juros_mes', 'atraso_tipo', 'atraso_multa', 'atraso_base', 'conferido_em'] as const
const semAtrasoDivida = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !(CAMPOS_ATRASO as readonly string[]).includes(k))) as T
/** Juros por dia e valor recebido, que só existem com a migração 36. */
const CAMPOS_36 = ['valor_recebido', 'atraso_periodo', 'atraso_reais_dia'] as const
const semCustoDivida = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !(CAMPOS_36 as readonly string[]).includes(k))) as T
/** `partes` vem de outra tabela (divida_partes): nunca vai junto quando a dívida é gravada. */
const semPartes = <T extends object>(o: T) => { const { partes: _p, promessas: _pr, ...resto } = o as T & { partes?: unknown; promessas?: unknown }; return resto as T }
/** Promessa nova de pagamento, antes de ganhar id. */
export type NovaPromessa = Pick<PromessaDivida, 'data' | 'valor' | 'obs'>
const normConferencia = (r: ConferenciaDivida): ConferenciaDivida => ({
  ...r, antes: num(r.antes), depois: num(r.depois),
  juros_estimado: r.juros_estimado == null ? null : num(r.juros_estimado),
  base_juros: r.base_juros == null ? null : num(r.base_juros),
  dias_juros: r.dias_juros == null ? null : Number(r.dias_juros),
  qual_valor: r.qual_valor === 'quitar' ? 'quitar' : 'total',
})
const normPromessa = (r: PromessaDivida): PromessaDivida => ({ ...r, valor: r.valor == null ? null : num(r.valor) })
/** Parte nova de uma dívida, antes de ganhar id. */
export type NovaParte = Omit<ParteDivida, 'id' | 'divida_id'>
export type NovaDivida = Pick<Divida, 'descricao' | 'valor_parcela'> & Partial<Pick<Divida, (typeof EXTRAS_DIVIDA)[number] | 'moeda' | 'juros_mes' | (typeof CAMPOS_ATRASO)[number] | (typeof CAMPOS_36)[number]>>

/**
 * Lançamentos dos meses que o conselheiro e a análise completa leem (12 fechados + o atual) que caem fora do ano aberto: os
 * últimos meses do ano anterior; com outro ano aberto, os de agora. Só consulta o que falta (em dezembro, com o ano atual
 * aberto, nada).
 */
async function lancamentosRecentes(ano: number): Promise<Lancamento[]> {
  const meses = mesesDaAnalise().filter((m) => m.ano !== ano)
  const anos = [...new Set(meses.map((m) => m.ano))]
  const grupos = await Promise.all(anos.map(async (a) => {
    const doAno = meses.filter((m) => m.ano === a).map((m) => m.mes)
    const r = await lerTudo(() => supabase.from('lancamentos').select('*').eq('ano', a).gte('mes', Math.min(...doAno)).lte('mes', Math.max(...doAno)).order('id'))
    // o filtro de cima já limita; a conferência de baixo vale para qualquer servidor que o ignore
    return r.error ? [] : (r.data as Lancamento[]).filter((l) => l.ano === a && doAno.includes(l.mes))
  }))
  return grupos.flat()
}

/**
 * Lançamentos do ano aberto + tudo que atravessa os anos (dívidas, saldos, pagamentos e meses),
 * para que dívida e caixa sejam calculados de forma contínua.
 */
export function useDados(userId: string, ano: number) {
  const [lancs, setLancs] = useState<Lancamento[]>([])
  const [meses, setMeses] = useState<Mes[]>([])
  const [dividas, setDividas] = useState<Divida[]>([])
  const [saldos, setSaldos] = useState<SaldoDivida[]>([])
  /** Partes das dívidas (migração 21), de todas as dívidas. */
  const [partes, setPartes] = useState<ParteDivida[]>([])
  /** Sem a migração 21: não há onde guardar as partes de uma dívida. */
  const [partesSemTabela, setPartesSemTabela] = useState(false)
  /** Promessas de pagamento das dívidas (migração 25). */
  const [promessas, setPromessas] = useState<PromessaDivida[]>([])
  /** Sem a migração 25: não há onde guardar as promessas. */
  const [promessasSemTabela, setPromessasSemTabela] = useState(false)
  /** Conferências com o banco (migração 37): o histórico de quanto a dívida mostrava e quanto o banco mostrou. */
  const [conferencias, setConferencias] = useState<ConferenciaDivida[]>([])
  /** Sem a migração 37: não há onde guardar o histórico. */
  const [conferenciasSemTabela, setConferenciasSemTabela] = useState(false)
  /** Sem a migração 44: as conferências não guardam a pista dos juros (nem o valor para quitar). */
  const [conferenciasSemPista, setConferenciasSemPista] = useState(false)
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([])
  const [bancos, setBancos] = useState<Banco[]>([])
  /** Sem a migração 53: o banco principal e as caixinhas ficam no aparelho (`cofresLocais`). */
  const [bancosSemCofres, setBancosSemCofres] = useState(false)
  const [locais, setLocais] = useState<CofresLocais>(() => cofresLocais(userId))
  const locaisAgora = useRef(locais)
  /** undefined = carregando; null = a pessoa ainda não tem perfil salvo. */
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined)
  const [perfilSemTabela, setPerfilSemTabela] = useState(false)
  /** Foto de perfil: do banco (migração 9) ou, sem a coluna, guardada só neste aparelho. */
  const [foto, setFoto] = useState<string | null>(() => fotoLocal(userId))
  const [memoria, setMemoria] = useState<MemoriaConsultor>(() => memoriaLocal(userId))
  const [gosto, setGosto] = useState<Gosto>(() => gostoLocal(userId))
  const [planejamento, setPlanejamento] = useState<Planejamentos>(() => planejamentoLocal(userId))
  /** De onde parte o saldo de um mês para o outro (migração 27; sem ela, só neste aparelho). */
  const [saldoInicial, setSaldoInicial] = useState<SaldoInicial | null>(() => saldoInicialLocal(userId))
  /** Os cartões que a pessoa arrumou na Início do celular (migração 35; sem ela, só neste aparelho). */
  const [celular, setCelular] = useState<Celular | null>(() => celularLocal(userId))
  const celularAgora = useRef(celular)
  const esperaCelular = useRef<number | undefined>(undefined)
  /** A revisão rápida: a última, o convite e a frequência dele (migração 51; sem ela, só neste aparelho). */
  const [revisao, setRevisao] = useState<Revisao | null>(() => revisaoLocal(userId))
  const revisaoAgora = useRef(revisao)
  /** Lançamentos dos anos entre o ponto de partida e o ano aberto, só com o que a conta do saldo precisa. */
  const [lancsAntesDoAno, setLancsAntesDoAno] = useState<LancParaSaldo[]>([])
  // memória e gosto moram na mesma coluna (perfis.consultor): quem grava um leva o outro junto, sempre o mais recente
  const memoriaAgora = useRef(memoria)
  const gostoAgora = useRef(gosto)
  const planejamentoAgora = useRef(planejamento)
  const esperaPlanejamento = useRef<number | undefined>(undefined)
  const [categorias, setCategorias] = useState<Categoria[]>([])
  /** Sem a migração 5: usa as 4 categorias antigas. */
  const [categoriasAntigas, setCategoriasAntigas] = useState(false)
  const [metas, setMetas] = useState<Meta[]>([])
  const [movimentosMeta, setMovimentosMeta] = useState<MovimentoMeta[]>([])
  /** Sem a migração 6 não há onde guardar metas. */
  const [metasSemTabela, setMetasSemTabela] = useState(false)
  /** Sem a migração 10: dívidas sem "me devem", pessoa e calendário de parcelas. */
  const [dividasSemExtras, setDividasSemExtras] = useState(false)
  /** Sem a migração 14: dívidas só na moeda principal. */
  const [dividasSemMoeda, setDividasSemMoeda] = useState(false)
  /** Sem a migração 19: dívidas sem os juros por mês (o campo some e os conselhos de juros ficam calados). */
  const [dividasSemJuros, setDividasSemJuros] = useState(false)
  /** Sem a migração 22: as dívidas não crescem sozinhas com o atraso (a seção "Se atrasar" some). */
  const [dividasSemAtraso, setDividasSemAtraso] = useState(false)
  /** Sem a migração 36: sem juros de atraso por dia nem o valor recebido (as opções somem do formulário). */
  const [dividasSemCusto, setDividasSemCusto] = useState(false)
  /** Sem a migração 45: não dá para pôr dívida em espera. */
  const [dividasSemEspera, setDividasSemEspera] = useState(false)
  /** Sem a migração 26: as partes não guardam quando começaram. */
  const [partesSemInicio, setPartesSemInicio] = useState(false)
  /** Lançamentos de outros anos ligados a uma conta do mês: ensinam ao app como cada conta aparece no extrato. */
  const [vinculosOutrosAnos, setVinculosOutrosAnos] = useState<Pick<Lancamento, 'id' | 'conta_fixa_id' | 'descricao' | 'valor'>[]>([])
  /** Lançamentos de outros anos que o conselheiro e a análise leem (os 12 meses fechados e o atual), quando o ano aberto não cobre todos. */
  const [lancsRecentes, setLancsRecentes] = useState<Lancamento[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  /** Número do último pedido de leitura: respostas de pedidos mais antigos (troca rápida de ano) são descartadas. */
  const pedidoAtual = useRef(0)

  const recarregar = useCallback(async () => {
    const meu = ++pedidoAtual.current
    setCarregando(true)
    const [l, m, d, s, p, b, pf, ct, mt, mv, xd, xm, xj, vc, rc, pt, xa, pr, xi, xc, cf] = await Promise.all([
      // as tabelas que crescem sem parar são lidas em páginas (lerTudo): o Supabase corta em 1000 linhas
      lerTudo(() => supabase.from('lancamentos').select('*').eq('ano', ano).order('data').order('created_at').order('id')),
      lerTudo(() => supabase.from('meses').select('*').order('ano').order('mes')),
      supabase.from('dividas').select('*').order('created_at'),
      lerTudo(() => supabase.from('divida_saldos').select('*').order('data').order('id')),
      lerTudo(() => supabase.from('lancamentos').select('id, divida_id, tipo, data, valor, valor_original, moeda_original, created_at').not('divida_id', 'is', null).order('id')),
      supabase.from('bancos').select('*').order('ordem').order('created_at'),
      supabase.from('perfis').select('*').maybeSingle(),
      supabase.from('categorias').select('*').order('ordem').order('nome'),
      supabase.from('metas').select('*').order('ordem').order('created_at'),
      lerTudo(() => supabase.from('meta_movimentos').select('*').order('data').order('id')),
      supabase.from('dividas').select('sentido, pessoa, inicio, total_parcelas').limit(1),
      supabase.from('dividas').select('moeda').limit(1),
      supabase.from('dividas').select('juros_mes').limit(1),
      lerTudo(() => supabase.from('lancamentos').select('id, conta_fixa_id, descricao, valor').not('conta_fixa_id', 'is', null).neq('ano', ano).order('id')),
      lancamentosRecentes(ano),
      lerTudo(() => supabase.from('divida_partes').select('*').order('vencimento').order('id')),
      supabase.from('dividas').select('atraso_juros_mes').limit(1),
      lerTudo(() => supabase.from('divida_promessas').select('*').order('created_at').order('id')),
      supabase.from('divida_partes').select('inicio').limit(1),
      supabase.from('dividas').select('valor_recebido').limit(1),
      lerTudo(() => supabase.from('divida_conferencias').select('*').order('data').order('created_at').order('id')),
    ])
    // Conta nova: ganha as categorias padrão (definidas no banco, migração 5). Isso precisa acontecer ANTES de qualquer setState:
    // um await no meio fazia o React desenhar o painel de verdade (perfil já lido, "carregando" ainda ligado) e só depois as
    // perguntas do primeiro acesso apareciam por cima. Sem await entre os setState, tudo chega junto, num render só.
    let categoriasNovas: Categoria[] | null = null
    let falhaCategorias: string | null = null
    if (!ct.error && !ct.data.length) {
      const criou = await supabase.rpc('criar_categorias_padrao')
      const novas = await supabase.from('categorias').select('*').order('ordem').order('nome')
      // 23505: duas leituras ao mesmo tempo criaram juntas; as categorias existem, então só vale o que foi lido
      const falha = (criou.error && criou.error.code !== '23505' ? criou.error : null) ?? novas.error
      if (falha) falhaCategorias = falha.message
      else categoriasNovas = novas.data as Categoria[]
    }
    // chegou outra leitura depois desta (ex.: troca de ano): esta resposta é velha e não pode sobrescrever a tela
    if (meu !== pedidoAtual.current) return
    // se falhar, o conselheiro só fala com o que o ano aberto tem
    setLancsRecentes(rc.map(normLanc))
    // Só a coluna inexistente liga "sem migração". Outro erro (rede, timeout) mantém o valor anterior: ligar sem querer faria
    // cada gravação apagar sentido, pessoa, moeda e juros das dívidas.
    const marcarFalta = (r: { error: { code?: string; message: string } | null }, definir: (v: boolean) => void) => {
      if (!r.error) definir(false)
      else if (faltaColuna(r.error)) definir(true)
    }
    marcarFalta(xd, setDividasSemExtras)
    marcarFalta(xm, setDividasSemMoeda)
    marcarFalta(xj, setDividasSemJuros)
    marcarFalta(xa, setDividasSemAtraso)
    marcarFalta(xc, setDividasSemCusto)
    marcarFalta(xi, setPartesSemInicio)
    // sem a migração 21 a tabela não existe: as dívidas funcionam como antes, sem partes
    if (pt.error && faltaTabela(pt.error)) { setPartesSemTabela(true); setPartes([]) }
    else if (!pt.error) { setPartesSemTabela(false); setPartes((pt.data as ParteDivida[]).map(normParte)) }
    // sem a migração 25: as dívidas funcionam como antes, sem promessas
    if (pr.error && faltaTabela(pr.error)) { setPromessasSemTabela(true); setPromessas([]) }
    else if (!pr.error) { setPromessasSemTabela(false); setPromessas((pr.data as PromessaDivida[]).map(normPromessa)) }
    // sem a migração 37: tudo funciona como antes, sem o histórico das conferências
    if (cf.error && faltaTabela(cf.error)) { setConferenciasSemTabela(true); setConferencias([]) }
    else if (!cf.error) { setConferenciasSemTabela(false); setConferencias((cf.data as ConferenciaDivida[]).map(normConferencia)) }
    // sem a migração 7 a coluna não existe: o app só não aprende com os outros anos
    setVinculosOutrosAnos(vc.error ? [] : (vc.data as Pick<Lancamento, 'id' | 'conta_fixa_id' | 'descricao' | 'valor'>[]).map((x) => ({ ...x, valor: num(x.valor) })))
    const e = l.error ?? m.error ?? d.error ?? s.error ?? p.error ?? b.error
    if (e) setErro(e.message)
    else {
      setLancs((l.data as Lancamento[]).map(normLanc))
      setMeses((m.data as Mes[]).map(normMes))
      setDividas((d.data as Divida[]).map(normDiv))
      // sem a migração 45 a coluna não vem: a opção "Em espera" fica escondida
      setDividasSemEspera(Boolean((d.data as Divida[]).length) && !('em_espera' in (d.data as Divida[])[0]))
      setSaldos((s.data as SaldoDivida[]).map(normSaldo))
      setPagamentos((p.data as Pagamento[]).map((x) => ({ ...x, valor: num(x.valor), valor_original: x.valor_original == null ? null : num(x.valor_original) })))
      const lidos = b.data as Banco[]
      setBancos(lidos)
      // sem a migração 53 a coluna não vem; com ela, o que ficou no aparelho antes sobe agora
      const semColuna = lidos.length > 0 && !('cofres' in lidos[0])
      setBancosSemCofres(semColuna)
    }
    if (pf.error && faltaTabela(pf.error)) {
      setPerfilSemTabela(true)
      setPerfil(null)
    } else if (pf.error) setErro(pf.error.message)
    else {
      setPerfil(pf.data ? normPerfil(pf.data as Perfil) : null)
      if (pf.data && 'foto' in pf.data) setFoto((pf.data as Perfil).foto ?? fotoLocal(userId))
      // a do banco (de qualquer aparelho) junta com a deste aparelho: nada do que um dos dois conferiu se perde
      const doBanco = pf.data && 'consultor' in pf.data ? normMemoria((pf.data as { consultor?: unknown }).consultor) : null
      if (doBanco && temAlgo(doBanco)) {
        const junta = juntarMemorias(memoriaAgora.current, doBanco)
        memoriaAgora.current = junta
        setMemoria(junta)
        try { localStorage.setItem(chaveMemoria(userId), JSON.stringify(junta)) } catch { /* sem armazenamento */ }
      }
      // o gosto que sabe mais vale (o do aparelho pode estar na frente: nem toda saída da aba chega ao banco)
      const gostoDoBanco = pf.data && 'consultor' in pf.data ? normGosto((pf.data as { consultor?: { gosto?: unknown } | null }).consultor?.gosto) : null
      if (gostoDoBanco && gostoDoBanco.total > gostoAgora.current.total) { gostoAgora.current = gostoDoBanco; setGosto(gostoDoBanco) }
      // o plano do mês: vale o mexido por último, mês a mês
      const planoDoBanco = pf.data && 'consultor' in pf.data ? normPlanejamentos((pf.data as { consultor?: { planejamento?: unknown } | null }).consultor?.planejamento) : null
      if (planoDoBanco) {
        const junto = juntarPlanejamentos(planejamentoAgora.current, planoDoBanco)
        const diferente = JSON.stringify(junto) !== JSON.stringify(planoDoBanco)
        planejamentoAgora.current = junto
        setPlanejamento(junto)
        // o plano deste aparelho está na frente do banco (a gravação não chegou, ou outro aparelho apagou): sobe agora
        if (diferente && Object.keys(junto).length) void gravarConsultor().then(() => {}, () => {})
      }
      // o do banco vale (vem de qualquer aparelho); vazio lá (migração recém-rodada ou nunca informado), fica o deste aparelho
      const saldoDoBanco = pf.data && 'saldo_inicial' in pf.data ? normSaldoInicial((pf.data as { saldo_inicial?: unknown }).saldo_inicial) : null
      if (saldoDoBanco) setSaldoInicial(saldoDoBanco)
      else if (pf.data && 'saldo_inicial' in pf.data) {
        // informado antes da migração: agora que a coluna existe, sobe a cópia do aparelho para valer nos outros
        const local = saldoInicialLocal(userId)
        if (local) void supabase.from('perfis').update({ saldo_inicial: local }).eq('user_id', userId).then(() => {}, () => {})
      }
      // a revisão: vale a mais recente entre a do banco e a deste aparelho; a do aparelho na frente sobe
      if (pf.data && 'revisao' in pf.data) {
        const doBanco = normRevisao((pf.data as { revisao?: unknown }).revisao)
        const vale = revisaoMaisRecente(revisaoAgora.current, doBanco)
        if (vale !== revisaoAgora.current) { revisaoAgora.current = vale; setRevisao(vale) }
        else if (vale && vale.mudou !== doBanco?.mudou) void supabase.from('perfis').update({ revisao: vale }).eq('user_id', userId).then(() => {}, () => {})
      }
      // a arrumação do celular: vale a mais recente entre a do banco e a deste aparelho; a do aparelho na frente sobe
      if (pf.data && 'celular' in pf.data) {
        const doBanco = normCelular((pf.data as { celular?: unknown }).celular)
        const vale = maisRecente(celularAgora.current, doBanco)
        if (vale !== celularAgora.current) { celularAgora.current = vale; setCelular(vale) }
        else if (vale?.inicio && vale.inicio.em !== doBanco?.inicio?.em) void supabase.from('perfis').update({ celular: vale }).eq('user_id', userId).then(() => {}, () => {})
      }
    }
    const em = mt.error ?? mv.error
    if (em && faltaTabela(em)) setMetasSemTabela(true)
    else if (em) setErro(em.message)
    else {
      setMetas((mt.data as Meta[]).map(normMeta))
      setMovimentosMeta((mv.data as MovimentoMeta[]).map(normMovMeta))
    }
    if (ct.error && faltaTabela(ct.error)) {
      setCategoriasAntigas(true)
      setCategorias(CATEGORIAS_ANTIGAS)
    } else if (ct.error) setErro(ct.error.message)
    else if (ct.data.length) setCategorias(ct.data as Categoria[])
    else if (falhaCategorias) setErro(falhaCategorias)
    else if (categoriasNovas) setCategorias(categoriasNovas)
    setCarregando(false)
  }, [ano, userId])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  // Saldo de um mês para o outro com ponto de partida num ano anterior ao aberto: lê o que sobrou nesses anos (só as colunas
  // da conta). Sem a migração 23 não há a coluna do dinheiro guardado: lê sem ela.
  const anoDaPartida = saldoInicial ? Number(saldoInicial.mes.slice(0, 4)) : null
  useEffect(() => {
    if (anoDaPartida === null || anoDaPartida >= ano) { queueMicrotask(() => setLancsAntesDoAno([])); return }
    let vivo = true
    const ler = (colunas: string) => lerTudo(() => supabase.from('lancamentos').select(colunas).gte('ano', anoDaPartida).lt('ano', ano).order('id'))
    void (async () => {
      let r = await ler('id, ano, mes, tipo, valor, cartao_id, guardado_banco_id')
      if (r.error && faltaColuna(r.error)) r = await ler('id, ano, mes, tipo, valor, cartao_id')
      if (!vivo) return
      setLancsAntesDoAno(r.error ? [] : (r.data as unknown as LancParaSaldo[]).map((l) => ({ ...l, valor: num(l.valor), guardado_banco_id: l.guardado_banco_id ?? null })))
    })()
    return () => { vivo = false }
  }, [anoDaPartida, ano, userId])

  // Toda falha de gravação mostra o erro e recarrega do banco, para a tela nunca mentir.
  const falhou = useCallback(
    (msg: string) => {
      setErro(/lancamentos_conta_fixa_mes/.test(msg)
        ? tx('Essa conta do mês já tem um lançamento ligado nesse mês (cada conta tem um por mês). Nada foi mudado.')
        : /guardado_/.test(msg) && /column|schema cache/i.test(msg)
          ? tx('Para marcar uma saída como “guardado”, falta rodar a migração 23 no Supabase. Nada foi mudado.')
          : msg)
      void recarregar()
    },
    [recarregar],
  )

  /** Mantém a lista de pagamentos (que cobre todos os anos) igual aos lançamentos. */
  const sincronizarPagamento = (id: string, l: Lancamento | null) =>
    setPagamentos((xs) => {
      const sem = xs.filter((x) => x.id !== id)
      const p = l && paraPagamento(l)
      return p ? [...sem, p] : sem
    })

  /** Sem a migração 11, a coluna da forma de pagamento não existe: o campo fica de fora do que é gravado. */
  const semForma = useRef(false)
  /** Sem a migração 5, a categoria vai na coluna antiga. */
  const paraBanco = <T extends Partial<Lancamento>>(l: T): T => {
    if (semForma.current && 'forma' in l) l = (({ forma: _f, ...resto }) => resto as T)(l)
    if (!categoriasAntigas || !('categoria_id' in l)) return l
    const { categoria_id, ...resto } = l
    return { ...resto, categoria: l.tipo === 'entrada' ? 'outros' : categoria_id ?? 'outros' } as T
  }
  /** Grava; se só falta a coluna `forma`, lembra disso e tenta de novo sem ela. */
  const gravar = async <R extends { error: { code?: string; message: string } | null }>(fazer: () => PromiseLike<R>): Promise<R> => {
    const r = await fazer()
    if (r.error && !semForma.current && /forma/.test(r.error.message) && (r.error.code === '42703' || r.error.code === 'PGRST204')) {
      semForma.current = true
      return fazer()
    }
    return r
  }
  const semMoedaSeFalta = <T extends object>(o: T) => (dividasSemMoeda ? semMoedaDivida(o) : o)
  const semJurosSeFalta = <T extends object>(o: T) => (dividasSemJuros ? semJurosDivida(o) : o)
  const semAtrasoSeFalta = <T extends object>(o: T) => (dividasSemAtraso ? semAtrasoDivida(o) : o)
  const semCustoSeFalta = <T extends object>(o: T) => (dividasSemCusto ? semCustoDivida(o) : o)
  /** Tira da dívida o que o banco ainda não tem (migrações 10, 14, 19, 22 e 36 pendentes) antes de gravar. */
  const paraBancoDivida = <T extends object>(o: T) => semEsperaSeFalta(semPartes(semCustoSeFalta(semAtrasoSeFalta(semJurosSeFalta(semMoedaSeFalta(dividasSemExtras ? semExtrasDivida(o) : o))))))
  /** Sem a migração 45: a coluna em_espera não existe e não vai na gravação. */
  function semEsperaSeFalta<T extends object>(o: T): T {
    if (!dividasSemEspera || !('em_espera' in o)) return o
    const { em_espera: _e, ...resto } = o as T & { em_espera?: unknown }
    return resto as T
  }
  const addLanc = async (novo: Omit<Lancamento, 'id'>): Promise<Lancamento | undefined> => {
    const { data, error } = await gravar(() => supabase.from('lancamentos').insert(paraBanco(novo)).select().single())
    if (error) {
      falhou(error.message)
      return
    }
    const l = normLanc(data as Lancamento)
    if (l.ano === ano) setLancs((xs) => [...xs, l])
    sincronizarPagamento(l.id, l)
    return l
  }
  /** Vários lançamentos de uma vez (importação de extrato), em lotes; devolve quantos foram gravados. */
  const addLancs = async (novos: Omit<Lancamento, 'id'>[]): Promise<number> => {
    let gravados = 0
    for (let i = 0; i < novos.length; i += 250) {
      const { data, error } = await gravar(() => supabase.from('lancamentos').insert(novos.slice(i, i + 250).map((l) => paraBanco(l))).select('id'))
      if (error) {
        falhou(error.message)
        return gravados
      }
      gravados += data?.length ?? 0
    }
    await recarregar()
    return gravados
  }
  /** Troca a descrição de vários lançamentos ("Organizar nomes"). */
  const renomearLancs = async (lista: { id: string; descricao: string; forma?: Lancamento['forma'] }[]) => {
    const mudancas = new Map(lista.map((x) => [x.id, { descricao: x.descricao, ...(x.forma ? { forma: x.forma } : {}) }]))
    setLancs((xs) => xs.map((x) => (mudancas.has(x.id) ? { ...x, ...mudancas.get(x.id)! } : x)))
    for (let i = 0; i < lista.length; i += 20) {
      const res = await Promise.all(lista.slice(i, i + 20).map((x) => gravar(() => supabase.from('lancamentos').update(paraBanco(mudancas.get(x.id)!)).eq('id', x.id))))
      const e = res.find((r) => r.error)?.error
      if (e) return falhou(e.message)
    }
  }
  const updLanc = async (id: string, mudancas: Partial<Lancamento>) => {
    const patch = paraBanco(mudancas)
    const atual = lancs.find((x) => x.id === id)
    const novo = atual ? { ...atual, ...patch } : null
    setLancs((xs) => (novo && novo.ano !== ano ? xs.filter((x) => x.id !== id) : xs.map((x) => (x.id === id ? { ...x, ...patch } : x))))
    if (novo) sincronizarPagamento(id, novo)
    const { error } = await gravar(() => supabase.from('lancamentos').update(paraBanco(mudancas)).eq('id', id))
    if (error) falhou(error.message)
    return !error
  }
  const delLanc = async (id: string) => {
    setLancs((xs) => xs.filter((x) => x.id !== id))
    sincronizarPagamento(id, null)
    const { error } = await supabase.from('lancamentos').delete().eq('id', id)
    if (error) falhou(error.message)
    return !error
  }

  /**
   * Cria a dívida já com o saldo de partida. `marcoInicial` (opcional) registra o valor de quando ela começou,
   * para o app mostrar quanto já foi pago ("parcela 4 de 12").
   */
  const addDivida = async (d: NovaDivida & {
    saldo: number; data: string; marcoInicial?: { data: string; saldo: number }
  }): Promise<Divida | undefined> => {
    const { saldo: _s, data: _d, marcoInicial: _m, ...campos } = d
    const { data, error } = await supabase
      .from('dividas').insert(paraBancoDivida(campos)).select().single()
    if (error) {
      falhou(error.message)
      return
    }
    const nova = normDiv(data as Divida)
    setDividas((xs) => [...xs, nova])
    if (d.marcoInicial) await addSaldo(nova.id, d.marcoInicial.data, d.marcoInicial.saldo)
    await addSaldo(nova.id, d.data, d.saldo)
    return nova
  }
  const updDivida = async (id: string, patch: Partial<Divida>) => {
    setDividas((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    const linha = paraBancoDivida(patch)
    if (!Object.keys(linha).length) return
    const { error } = await supabase.from('dividas').update(linha).eq('id', id)
    if (error) falhou(error.message)
  }
  const delDivida = async (id: string) => {
    setDividas((xs) => xs.filter((x) => x.id !== id))
    setSaldos((xs) => xs.filter((x) => x.divida_id !== id))
    setPartes((xs) => xs.filter((x) => x.divida_id !== id))
    setPromessas((xs) => xs.filter((x) => x.divida_id !== id))
    setConferencias((xs) => xs.filter((x) => x.divida_id !== id))
    setPagamentos((xs) => xs.filter((x) => x.divida_id !== id))
    setLancs((xs) => xs.map((x) => (x.divida_id === id ? { ...x, divida_id: null } : x)))
    const { error } = await supabase.from('dividas').delete().eq('id', id)
    if (error) falhou(error.message)
  }
  /** "Hoje o saldo devedor é X" — corrige juros, acordos e o que mais o banco mudar. */
  const addSaldo = async (divida_id: string, data: string, saldo: number) => {
    const { data: linha, error } = await supabase.from('divida_saldos').insert({ divida_id, data, saldo }).select().single()
    if (error) return falhou(error.message)
    setSaldos((xs) => [...xs, normSaldo(linha as SaldoDivida)])
  }

  /**
   * Muda o valor total da dívida (quanto ela era no começo) sem mexer nos pagamentos: soma `delta` a todos os saldos
   * informados, então o que falta muda junto. Saldo zerado (quitação) fica como está.
   */
  const ajustarValorDivida = async (divida_id: string, delta: number) => {
    const alvos = saldos.filter((s) => s.divida_id === divida_id && s.saldo > 0)
    if (!alvos.length || !delta) return
    const novos = new Map(alvos.map((s) => [s.id, Math.max(0, Math.round((s.saldo + delta) * 100) / 100)]))
    setSaldos((xs) => xs.map((s) => (novos.has(s.id) ? { ...s, saldo: novos.get(s.id)! } : s)))
    const resultados = await Promise.all([...novos].map(([id, saldo]) => supabase.from('divida_saldos').update({ saldo }).eq('id', id)))
    const erro = resultados.find((r) => r.error)?.error
    if (erro) falhou(erro.message)
  }

  /**
   * Muda o dia em que a dívida começou: move o saldo mais antigo dela (e não cria outro), então os pagamentos já lançados
   * continuam valendo. Devolve o motivo quando não pode (null = feito).
   */
  const moverInicioDivida = async (divida_id: string, data: string): Promise<string | null> => {
    const marcos = saldos.filter((s) => s.divida_id === divida_id).sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id))
    const primeiro = marcos[0]
    if (!primeiro || primeiro.data === data) return null
    if (marcos[1] && data > marcos[1].data) return tx('Essa dívida tem um ajuste de saldo em {0}. Escolha uma data até lá.', fmtDataLonga(marcos[1].data))
    setSaldos((xs) => xs.map((s) => (s.id === primeiro.id ? { ...s, data } : s)))
    const { error } = await supabase.from('divida_saldos').update({ data }).eq('id', primeiro.id)
    if (error) {
      setSaldos((xs) => xs.map((s) => (s.id === primeiro.id ? { ...s, data: primeiro.data } : s)))
      falhou(error.message)
      return error.message
    }
    return null
  }

  /**
   * Depois de mudar as partes de uma dívida, o saldo dela acompanha a soma das partes: com saldo já registrado, soma a
   * diferença em todos os saldos (como mudar o valor total da dívida); sem saldo, a dívida nasce com a soma, no dia mais
   * cedo entre hoje e o primeiro vencimento (dívida de parcelas já vencidas existia desde antes delas).
   */
  const acertarSaldoDasPartes = async (divida_id: string, antes: ParteDivida[], depois: ParteDivida[]) => {
    const somaAntes = centavos(antes.reduce((a, p) => a + p.valor, 0))
    const somaDepois = centavos(depois.reduce((a, p) => a + p.valor, 0))
    const delta = centavos(somaDepois - somaAntes)
    if (!delta) return
    if (saldos.some((s) => s.divida_id === divida_id)) return ajustarValorDivida(divida_id, delta)
    const primeira = depois.reduce((m, p) => (p.vencimento < m ? p.vencimento : m), hojeIso())
    if (somaDepois > 0) await addSaldo(divida_id, primeira, somaDepois)
  }
  const partesDa = (divida_id: string) => partes.filter((p) => p.divida_id === divida_id)

  /** Sem a migração 26 a coluna `inicio` não existe: a parte vai sem ela. */
  const semInicioSeFalta = <T extends Partial<NovaParte>>(o: T): T => (partesSemInicio ? (({ inicio: _i, ...resto }) => resto as T)(o) : o)
  /** Acrescenta partes (uma linha por parcela) a uma dívida. */
  const addPartes = async (divida_id: string, novas: NovaParte[]) => {
    if (!novas.length) return
    const antes = partesDa(divida_id)
    const { data, error } = await supabase.from('divida_partes').insert(novas.map((n) => ({ ...semInicioSeFalta(n), divida_id }))).select()
    if (error) return falhou(error.message)
    const criadas = (data as ParteDivida[]).map(normParte)
    setPartes((xs) => [...xs, ...criadas])
    await acertarSaldoDasPartes(divida_id, antes, [...antes, ...criadas])
  }
  /** Muda uma parcela de uma parte (valor, vencimento, nome). */
  const updParte = async (id: string, patch: Partial<NovaParte>) => {
    const atual = partes.find((p) => p.id === id)
    if (!atual) return
    const antes = partesDa(atual.divida_id)
    const depois = antes.map((p) => (p.id === id ? { ...p, ...patch } : p))
    setPartes((xs) => xs.map((p) => (p.id === id ? { ...p, ...patch } : p)))
    const { error } = await supabase.from('divida_partes').update(semInicioSeFalta(patch)).eq('id', id)
    if (error) return falhou(error.message)
    await acertarSaldoDasPartes(atual.divida_id, antes, depois)
  }
  /** Muda várias parcelas de uma dívida de uma vez (um acerto de saldo só, com a soma das mudanças). */
  const updPartes = async (lista: { id: string; patch: Partial<NovaParte> }[]) => {
    const primeira = partes.find((p) => p.id === lista[0]?.id)
    if (!primeira) return
    const mudancas = new Map(lista.map((x) => [x.id, dividasSemAtraso ? (({ valor_original: _v, ...resto }) => resto)(x.patch) : x.patch]))
    const antes = partesDa(primeira.divida_id)
    const depois = antes.map((p) => (mudancas.has(p.id) ? { ...p, ...mudancas.get(p.id) } : p))
    setPartes((xs) => xs.map((p) => (mudancas.has(p.id) ? { ...p, ...mudancas.get(p.id) } : p)))
    const res = await Promise.all([...mudancas].map(([id, patch]) => supabase.from('divida_partes').update(semInicioSeFalta(patch)).eq('id', id)))
    const e = res.find((r) => r.error)?.error
    if (e) return falhou(e.message)
    await acertarSaldoDasPartes(primeira.divida_id, antes, depois)
  }

  /**
   * "Conferi com o banco": grava o valor de hoje (`valor`, na moeda principal) como o valor real da dívida e marca o dia da
   * conferência (os juros de atraso voltam a contar a partir dele).
   * - Com partes: a diferença para o registrado é repartida entre as parcelas atrasadas (pelo juro estimado de cada uma, ou
   *   pelo valor dela) e o valor antigo fica como `valor_original`, se ainda não houver; o saldo acompanha a soma das partes.
   * - Sem partes: vira um ajuste de saldo no dia (`modo: 'conferir'`) ou, antes de lançar um pagamento (`modo: 'pagar'`),
   *   soma a diferença em todos os saldos, para o pagamento do mesmo dia continuar abatendo.
   */
  const conferirDivida = async (s: SituacaoDivida, cal: Calendario | null, valor: number, data: string, modo: 'conferir' | 'pagar' = 'conferir') => {
    const id = s.divida.id
    const dif = centavos(valor - s.restante)
    const doBanco = partesDa(id)
    // o histórico: o que o app mostrava (com os juros estimados) e o que o banco mostrou. Antes do pagamento só conta se mudou.
    const mostrava = centavos(s.restanteHoje)
    if (!conferenciasSemTabela && (modo === 'conferir' || Math.abs(valor - mostrava) >= 0.005)) {
      // a pista para aprender os juros de verdade (lib/jurosAprendido.ts): o que o app estimou, sobre quanto e há quantos dias
      void registrarConferencia(id, data, mostrava, centavos(valor), modo, { ...pistaDaConferencia(s, cal, data), qual_valor: 'total' })
    }
    if (doBanco.length && Math.abs(dif) >= 0.005) {
      const atrasadas = (cal?.atrasadas.length ? cal.atrasadas : cal?.proxima ? [cal.proxima] : []).flatMap((p) => p.partes ?? [])
      const alvo = atrasadas.length ? atrasadas : doBanco
      const pesoJuros = alvo.reduce((a, p) => a + (s.atraso?.porParte.get(p.id) ?? 0), 0)
      const peso = (p: ParteDivida) => (pesoJuros > 0 ? s.atraso?.porParte.get(p.id) ?? 0 : p.valor)
      const somaPeso = alvo.reduce((a, p) => a + peso(p), 0) || 1
      let resta = dif
      const lista = alvo.map((p, i) => {
        const parte = i === alvo.length - 1 ? resta : centavos((dif * peso(p)) / somaPeso)
        resta = centavos(resta - parte)
        const atual = doBanco.find((x) => x.id === p.id) ?? p
        return {
          id: p.id,
          patch: { valor: Math.max(0.01, centavos(atual.valor + parte)), ...(atual.valor_original == null ? { valor_original: atual.valor } : {}) },
        }
      })
      await updPartes(lista)
    } else if (!doBanco.length && Math.abs(dif) >= 0.005) {
      const nativo = moedaDaDivida(s.original) ? nativoDiv(s, valor) : valor
      if (modo === 'conferir') await addSaldo(id, data, centavos(nativo))
      else await ajustarValorDivida(id, centavos(moedaDaDivida(s.original) ? nativoDiv(s, dif) : dif))
    }
    if (!dividasSemAtraso) await updDivida(id, { conferido_em: data })
  }

  /** Apaga parcelas de partes (uma, ou todas de uma parte). */
  const delPartes = async (ids: string[]) => {
    const alvo = partes.find((p) => ids.includes(p.id))
    if (!alvo) return
    const antes = partesDa(alvo.divida_id)
    setPartes((xs) => xs.filter((p) => !ids.includes(p.id)))
    const { error } = await supabase.from('divida_partes').delete().in('id', ids)
    if (error) return falhou(error.message)
    await acertarSaldoDasPartes(alvo.divida_id, antes, antes.filter((p) => !ids.includes(p.id)))
  }

  /** Guarda uma linha do histórico de conferências (falhar aqui não atrapalha a conferência em si). */
  const registrarConferencia = async (
    divida_id: string, data: string, antes: number, depois: number, origem: 'conferir' | 'pagar',
    pista?: Pick<ConferenciaDivida, 'juros_estimado' | 'base_juros' | 'dias_juros' | 'qual_valor'>,
  ): Promise<boolean> => {
    const basico = { divida_id, data, antes, depois, origem }
    let r = await supabase.from('divida_conferencias').insert(pista && !conferenciasSemPista ? { ...basico, ...pista } : basico).select().single()
    // sem a migração 44: guarda como antes (só não aprende os juros com esta conferência)
    if (r.error && pista && faltaColuna(r.error)) {
      setConferenciasSemPista(true)
      if (pista.qual_valor === 'quitar') return false
      r = await supabase.from('divida_conferencias').insert(basico).select().single()
    }
    if (r.error) { if (faltaTabela(r.error) && !faltaColuna(r.error)) setConferenciasSemTabela(true); else falhou(r.error.message); return false }
    setConferencias((xs) => [...xs, normConferencia(r.data as ConferenciaDivida)])
    return true
  }
  /**
   * "Esse é o valor para quitar hoje" (com desconto): só anota no histórico, sem mudar a dívida nem ensinar juros. O consultor
   * usa para dizer quanto o banco abate se a pessoa quitar.
   */
  const anotarValorParaQuitar = async (s: SituacaoDivida, valor: number, data: string): Promise<boolean> => {
    // sem a migração 44 não há como marcar a linha como "para quitar": ela viraria uma conferência do total
    if (conferenciasSemTabela || conferenciasSemPista) return false
    return registrarConferencia(s.divida.id, data, centavos(s.restanteHoje), centavos(valor), 'conferir', { qual_valor: 'quitar' })
  }
  const delConferencia = async (id: string) => {
    setConferencias((xs) => xs.filter((x) => x.id !== id))
    const { error } = await supabase.from('divida_conferencias').delete().eq('id', id)
    if (error) falhou(error.message)
  }

  /** Anota uma promessa de pagamento ("vai pagar dia 30"). */
  const addPromessa = async (divida_id: string, nova: NovaPromessa) => {
    const { data, error } = await supabase.from('divida_promessas').insert({ ...nova, divida_id }).select().single()
    if (error) { falhou(error.message); return false }
    setPromessas((xs) => [...xs, normPromessa(data as PromessaDivida)])
    return true
  }
  const delPromessa = async (id: string) => {
    setPromessas((xs) => xs.filter((p) => p.id !== id))
    const { error } = await supabase.from('divida_promessas').delete().eq('id', id)
    if (error) falhou(error.message)
  }

  /** As dívidas como as telas usam: cada uma com as suas partes (em ordem de vencimento) e promessas, quando tem. */
  const dividasComPartes = useMemo(() => {
    if (!partes.length && !promessas.length) return dividas
    const por = new Map<string, ParteDivida[]>()
    for (const p of partes) por.set(p.divida_id, [...(por.get(p.divida_id) ?? []), p])
    const prom = new Map<string, PromessaDivida[]>()
    for (const p of promessas) prom.set(p.divida_id, [...(prom.get(p.divida_id) ?? []), p])
    return dividas.map((d) => {
      const ps = por.get(d.id)
      const pr = prom.get(d.id)
      if (!ps && !pr) return d
      return {
        ...d,
        ...(ps ? { partes: [...ps].sort((a, b) => a.vencimento.localeCompare(b.vencimento) || a.nome.localeCompare(b.nome)) } : {}),
        ...(pr ? { promessas: [...pr].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.data.localeCompare(b.data)) } : {}),
      }
    })
  }, [dividas, partes, promessas])

  /**
   * Os meses como as telas usam: o caixa só com os bancos que existem. Excluir um banco não apaga o que ficou guardado nele
   * nos meses (o JSON `caixa`), e sem este filtro esse dinheiro continuaria nos totais, no patrimônio e no conselheiro sem
   * nenhum banco na tela para explicar ou zerar. Bancos e meses são lidos juntos (erro em um, nenhum é trocado).
   */
  const mesesDosBancos = useMemo(() => {
    const ids = new Set(bancos.map((b) => b.id))
    return meses.map((m) => {
      const chaves = Object.keys(m.caixa ?? {})
      return chaves.every((k) => ids.has(k)) ? m : { ...m, caixa: Object.fromEntries(Object.entries(m.caixa).filter(([k]) => ids.has(k))) }
    })
  }, [meses, bancos])

  const salvarMes = async (anoMes: number, mes: number, patch: Partial<Omit<Mes, 'ano' | 'mes'>>) => {
    const atual = meses.find((m) => m.ano === anoMes && m.mes === mes) ?? {
      ano: anoMes, mes, investimentos: 0, moedas: {}, meta_usd: 0, caixa: {},
    }
    const novo = { ...atual, ...patch }
    setMeses((xs) => [...xs.filter((m) => !(m.ano === anoMes && m.mes === mes)), novo])
    // A coluna usd continua preenchida para backups e versões antigas; sem a migração 4 não existe a de moedas.
    const { moedas, ...semMoedas } = novo
    const linha = perfilSemTabela ? semMoedas : novo
    const { error } = await supabase
      .from('meses')
      .upsert({ ...linha, usd: moedas.USD ?? 0, user_id: userId }, { onConflict: 'user_id,ano,mes' })
    if (error) falhou(error.message)
    return !error
  }

  const addBanco = async (nome: string, cor: string): Promise<Banco | undefined> => {
    const { data, error } = await supabase.from('bancos').insert({ nome, cor, ordem: bancos.length }).select().single()
    if (error) {
      falhou(/duplicate|unique/i.test(error.message) ? tx('Já existe um banco chamado "{0}".', nome) : error.message)
      return
    }
    const novo = data as Banco
    setBancos((xs) => [...xs, novo])
    return novo
  }
  const updBanco = async (id: string, patch: Partial<Banco>) => {
    setBancos((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    const { error } = await supabase.from('bancos').update(patch).eq('id', id)
    if (error) falhou(error.message)
  }

  // ---------- banco principal e caixinhas (migração 53; sem ela, no aparelho) ----------
  const mudarLocais = (f: (c: CofresLocais) => CofresLocais) => {
    const novo = f(locaisAgora.current)
    locaisAgora.current = novo
    setLocais(novo)
    gravarCofresLocais(userId, novo)
  }
  /** O que ficou no aparelho antes da migração 53 sobe para o banco de dados (só onde lá ainda está vazio). */
  async function subirCofresLocais(lidos: Banco[]) {
    const loc = locaisAgora.current
    if (!Object.keys(loc).length) return
    const temPrincipal = lidos.some((x) => x.principal)
    let ok = true
    for (const x of lidos) {
      const l = loc[x.id]
      if (!l) continue
      const patch: Partial<Banco> = {}
      if (l.cofres && !normCofres(x.cofres)) patch.cofres = l.cofres
      if (l.principal && !temPrincipal) patch.principal = true
      if (!Object.keys(patch).length) continue
      const { error } = await supabase.from('bancos').update(patch).eq('id', x.id)
      if (error) ok = false
      else setBancos((xs) => xs.map((y) => (y.id === x.id ? { ...y, ...patch } : y)))
    }
    if (ok) mudarLocais(() => ({}))
  }
  // com a coluna lida, o que ficou no aparelho antes da migração sobe (uma vez; depois o aparelho fica vazio)
  const temLocais = Object.keys(locais).length > 0
  useEffect(() => {
    if (!bancosSemCofres && temLocais && bancos.length && 'cofres' in bancos[0]) void subirCofresLocais(bancos)
  }, [bancosSemCofres, temLocais, bancos.length]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Grava no banco de dados; sem a coluna (migração 53 pendente), passa a guardar no aparelho e devolve false. */
  const gravarNoBanco = async (id: string, patch: Partial<Banco>) => {
    const { error } = await supabase.from('bancos').update(patch).eq('id', id)
    if (error && faltaColuna(error)) { setBancosSemCofres(true); return false }
    if (error) falhou(error.message)
    return true
  }
  /** Como cada lugar do banco rende e se dá para tirar (null apaga a configuração do lugar). */
  const salvarCofre = async (bancoId: string, tipo: TipoCaixa, cofre: Cofre | null) => {
    const banco = bancosVistos.find((x) => x.id === bancoId)
    if (!banco) return
    const atual: Cofres = { ...(banco.cofres ?? {}) }
    if (cofre) atual[tipo] = cofre
    else delete atual[tipo]
    const cofres = normCofres(atual)
    if (!bancosSemCofres) {
      setBancos((xs) => xs.map((x) => (x.id === bancoId ? { ...x, cofres } : x)))
      if (await gravarNoBanco(bancoId, { cofres })) return
    }
    mudarLocais((c) => ({ ...c, [bancoId]: { ...c[bancoId], cofres } }))
  }
  /** O banco que a pessoa mais usa (null: nenhum). Um só por pessoa. */
  const definirPrincipal = async (bancoId: string | null) => {
    if (!bancosSemCofres) {
      const antes = bancos.filter((x) => x.principal && x.id !== bancoId)
      setBancos((xs) => xs.map((x) => ({ ...x, principal: x.id === bancoId })))
      let ok = true
      // tira o antigo antes de marcar o novo (o índice só aceita um por pessoa)
      for (const x of antes) ok = (await gravarNoBanco(x.id, { principal: false })) && ok
      if (ok && bancoId) ok = await gravarNoBanco(bancoId, { principal: true })
      if (ok) return
    }
    // (o banco recém-criado ainda não está em `bancos`: marca pelo id)
    mudarLocais((c) => {
      const novo: CofresLocais = Object.fromEntries([...new Set([...Object.keys(c), ...bancos.map((x) => x.id)])].map((id) => [id, { ...c[id], principal: false }]))
      if (bancoId) novo[bancoId] = { ...c[bancoId], principal: true }
      return novo
    })
  }
  /** Os bancos como as telas usam: com o principal e as caixinhas (do banco de dados ou, sem a migração, do aparelho). */
  const bancosVistos = useMemo(
    () => bancos.map((x) => {
      const l = locais[x.id]
      return bancosSemCofres
        ? { ...x, principal: Boolean(l?.principal), cofres: l?.cofres ?? null }
        : { ...x, principal: Boolean(x.principal), cofres: normCofres(x.cofres) }
    }),
    [bancos, locais, bancosSemCofres],
  )
  /** Os lançamentos do banco continuam existindo, só ficam "sem banco". */
  const delBanco = async (id: string) => {
    setBancos((xs) => xs.filter((x) => x.id !== id))
    // o banco do lançamento e o de destino do dinheiro guardado também se soltam (no banco isso é automático)
    setLancs((xs) => xs.map((x) => (x.banco_id === id || x.guardado_banco_id === id ? { ...x, banco_id: x.banco_id === id ? null : x.banco_id, guardado_banco_id: x.guardado_banco_id === id ? null : x.guardado_banco_id } : x)))
    const { error } = await supabase.from('bancos').delete().eq('id', id)
    if (error) falhou(error.message)
  }

  /** Grava o perfil inteiro (sem a tabela, a mudança vale só até recarregar a página). A foto é gravada à parte. */
  const salvarPerfil = async (novo: Perfil) => {
    setPerfil(novo)
    if (perfilSemTabela) return
    // a foto e a memória do consultor são gravadas à parte (sem a coluna, o perfil inteiro falharia; e uma cópia velha da
    // memória que veio junto no perfil apagaria a nova)
    const { foto: _foto, consultor: _consultor, saldo_inicial: _saldo, celular: _celular, revisao: _revisao, ...semFoto } = novo as Perfil & { consultor?: unknown; saldo_inicial?: unknown; celular?: unknown; revisao?: unknown }
    const { error } = await supabase.from('perfis').upsert({ ...semFoto, user_id: userId, updated_at: new Date().toISOString() })
    if (error) return falhou(error.message)
    // Foto escolhida antes de o perfil existir (perguntas do primeiro acesso): só agora há uma linha para recebê-la.
    if (foto && !perfil) await supabase.from('perfis').update({ foto }).eq('user_id', userId)
  }
  /**
   * Troca (ou tira, com null) a foto de perfil. Fica sempre guardada neste aparelho e, com a migração 9, também no
   * banco (para aparecer nos outros aparelhos). Sem a coluna, o erro é engolido: a foto local já vale.
   */
  const salvarFoto = async (nova: string | null) => {
    setFoto(nova)
    try {
      if (nova) localStorage.setItem(chaveFoto(userId), nova)
      else localStorage.removeItem(chaveFoto(userId))
    } catch { /* sem armazenamento: vale até recarregar */ }
    if (perfilSemTabela) return
    const { error } = await supabase.from('perfis').update({ foto: nova }).eq('user_id', userId)
    if (error && !faltaTabela(error) && error.code !== '42703' && error.code !== 'PGRST204') falhou(error.message)
  }

  /**
   * Grava (ou tira, com null) o ponto de partida do saldo de um mês para o outro. Fica sempre no aparelho e, com a migração
   * 27, também no banco. Sem a coluna, o erro é engolido: a cópia do aparelho já vale.
   */
  const salvarSaldoInicial = async (novo: SaldoInicial | null) => {
    setSaldoInicial(novo)
    try {
      if (novo) localStorage.setItem(chaveSaldoInicial(userId), JSON.stringify(novo))
      else localStorage.removeItem(chaveSaldoInicial(userId))
    } catch { /* sem armazenamento: vale até recarregar */ }
    if (perfilSemTabela || !perfil) return
    const { error } = await supabase.from('perfis').update({ saldo_inicial: novo }).eq('user_id', userId)
    if (error && !faltaTabela(error) && !faltaColuna(error)) falhou(error.message)
  }

  /**
   * Grava a revisão rápida (a última e o convite). Fica sempre no aparelho e, com a migração 51, também no banco. Sem a
   * coluna, o erro é engolido: a cópia do aparelho já vale.
   */
  const salvarRevisao = (patch: Partial<Revisao>) => {
    const nova: Revisao = { ...(revisaoAgora.current ?? REVISAO_INICIAL), ...patch, v: 1, mudou: new Date().toISOString() }
    revisaoAgora.current = nova
    setRevisao(nova)
    try { localStorage.setItem(chaveRevisao(userId), JSON.stringify(nova)) } catch { /* sem armazenamento: vale até recarregar */ }
    if (perfilSemTabela || !perfil) return
    void supabase.from('perfis').update({ revisao: nova }).eq('user_id', userId).then(({ error }) => {
      if (error && !faltaTabela(error) && !faltaColuna(error)) falhou(error.message)
    }, () => {})
  }

  /**
   * Grava a arrumação da Início do celular (ou tira, com null: volta o modelo do jeito). Fica sempre no aparelho e, com a
   * migração 35, também no banco, um pouco depois (vários toques seguidos em "Subir" viram uma gravação só). Sem a coluna, o
   * erro é engolido: a cópia do aparelho já vale.
   */
  const salvarCelular = (novo: Celular | null) => {
    celularAgora.current = novo
    setCelular(novo)
    try {
      if (novo) localStorage.setItem(chaveCelular(userId), JSON.stringify(novo))
      else localStorage.removeItem(chaveCelular(userId))
    } catch { /* sem armazenamento: vale até recarregar */ }
    if (perfilSemTabela || !perfil) return
    window.clearTimeout(esperaCelular.current)
    esperaCelular.current = window.setTimeout(async () => {
      const { error } = await supabase.from('perfis').update({ celular: celularAgora.current }).eq('user_id', userId)
      if (error && !faltaTabela(error) && !faltaColuna(error)) falhou(error.message)
    }, 400)
  }

  /**
   * Grava o que o consultor aprendeu (objetivo e passos acompanhados). Fica sempre no aparelho e, com a migração 24,
   * também no banco. Sem a coluna, o erro é engolido: a cópia do aparelho já vale.
   */
  /**
   * Grava perfis.consultor (memória + gosto + plano do mês) sem apagar o que outro aparelho gravou: antes de gravar, lê o
   * que está no banco e junta (plano: o mexido por último, mês a mês; gosto: o que sabe mais). Gravar a cópia do aparelho
   * às cegas fazia um celular aberto desde antes apagar o plano feito no computador.
   */
  const gravarConsultor = async () => {
    const { data, error: erroLeitura } = await supabase.from('perfis').select('consultor').eq('user_id', userId).maybeSingle()
    if (erroLeitura) return { error: erroLeitura }
    const doBanco = (data as { consultor?: { gosto?: unknown; planejamento?: unknown } | null } | null)?.consultor
    const plano = juntarPlanejamentos(planejamentoAgora.current, normPlanejamentos(doBanco?.planejamento))
    if (JSON.stringify(plano) !== JSON.stringify(planejamentoAgora.current)) {
      planejamentoAgora.current = plano
      setPlanejamento(plano)
      try { localStorage.setItem(chavePlanejamento(userId), JSON.stringify(plano)) } catch { /* sem armazenamento */ }
    }
    // a memória: a deste aparelho junta com a do banco (outro aparelho pode ter conferido um passo enquanto este estava aberto)
    const memoria = juntarMemorias(memoriaAgora.current, doBanco ? normMemoria(doBanco) : null)
    if (JSON.stringify(memoria) !== JSON.stringify(memoriaAgora.current)) {
      memoriaAgora.current = memoria
      setMemoria(memoria)
      try { localStorage.setItem(chaveMemoria(userId), JSON.stringify(memoria)) } catch { /* sem armazenamento */ }
    }
    const gostoBanco = normGosto(doBanco?.gosto)
    if (gostoBanco && gostoBanco.total > gostoAgora.current.total) { gostoAgora.current = gostoBanco; setGosto(gostoBanco) }
    return supabase.from('perfis').update({ consultor: { ...memoriaAgora.current, gosto: gostoAgora.current, planejamento: plano } }).eq('user_id', userId)
  }

  const salvarMemoria = async (nova: MemoriaConsultor) => {
    memoriaAgora.current = nova
    setMemoria(nova)
    try {
      localStorage.setItem(chaveMemoria(userId), JSON.stringify(nova))
    } catch { /* sem armazenamento: vale até recarregar */ }
    if (perfilSemTabela || !perfil) return
    const { error } = await gravarConsultor()
    if (error && !faltaTabela(error) && !faltaColuna(error)) falhou(error.message)
  }

  /**
   * Grava o gosto da pessoa na tela do Consultor (lib/gosto.ts). Como a memória: sempre no aparelho e, com a coluna, no
   * banco. Falha de rede aqui não vira aviso: é só preferência de tela, e a cópia do aparelho já vale.
   */
  const salvarGosto = async (novo: Gosto) => {
    gostoAgora.current = novo
    setGosto(novo)
    try {
      localStorage.setItem(chaveGosto(userId), JSON.stringify(novo))
    } catch { /* sem armazenamento: vale até recarregar */ }
    if (perfilSemTabela || !perfil) return
    try {
      await gravarConsultor()
    } catch { /* sem rede: fica a cópia do aparelho */ }
  }

  /**
   * Grava o plano do mês (lib/planejamento.ts). Na hora no aparelho; no banco, junto da memória e do gosto, depois de a
   * pessoa parar de mexer (cada fatia arrastada não vira uma gravação).
   */
  const salvarPlanejamento = (novo: Planejamentos) => {
    planejamentoAgora.current = novo
    setPlanejamento(novo)
    try {
      localStorage.setItem(chavePlanejamento(userId), JSON.stringify(novo))
    } catch { /* sem armazenamento: vale até recarregar */ }
    if (perfilSemTabela || !perfil) return
    window.clearTimeout(esperaPlanejamento.current)
    esperaPlanejamento.current = window.setTimeout(async () => {
      try {
        const { error } = await gravarConsultor()
        if (error && !faltaTabela(error) && !faltaColuna(error)) falhou(error.message)
      } catch { /* sem rede: fica a cópia do aparelho; sobe na próxima abertura */ }
    }, 800)
  }

  const addCategoria = async (c: Omit<Categoria, 'id' | 'ordem'>): Promise<Categoria | undefined> => {
    const ordem = Math.max(0, ...categorias.filter((x) => x.tipo === c.tipo).map((x) => x.ordem)) + 1
    const { data, error } = await supabase.from('categorias').insert({ ...c, ordem }).select().single()
    if (error) {
      falhou(/duplicate|unique/i.test(error.message) ? tx('Já existe uma categoria chamada "{0}".', c.nome) : error.message)
      return
    }
    const nova = data as Categoria
    setCategorias((xs) => [...xs, nova])
    return nova
  }
  const updCategoria = async (id: string, patch: Partial<Categoria>) => {
    setCategorias((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    const { error } = await supabase.from('categorias').update(patch).eq('id', id)
    if (error) falhou(/duplicate|unique/i.test(error.message) ? tx('Já existe uma categoria chamada "{0}".', patch.nome) : error.message)
  }
  /** Os lançamentos dela continuam existindo, só ficam "sem categoria". */
  const delCategoria = async (id: string) => {
    setCategorias((xs) => xs.filter((x) => x.id !== id))
    setLancs((xs) => xs.map((x) => (x.categoria_id === id ? { ...x, categoria_id: null } : x)))
    const { error } = await supabase.from('categorias').delete().eq('id', id)
    if (error) falhou(error.message)
  }

  const addMeta = async (nova: Omit<Meta, 'id' | 'ordem'>): Promise<boolean> => {
    const { data, error } = await supabase.from('metas').insert({ ...nova, ordem: metas.length }).select().single()
    if (error) { falhou(error.message); return false }
    setMetas((xs) => [...xs, normMeta(data as Meta)])
    return true
  }
  const updMeta = async (id: string, patch: Partial<Meta>): Promise<boolean> => {
    const { error } = await supabase.from('metas').update(patch).eq('id', id)
    if (error) { falhou(error.message); return false }
    setMetas((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    return true
  }
  /** Apaga a meta e todo o histórico dela. */
  const delMeta = async (id: string) => {
    setMetas((xs) => xs.filter((x) => x.id !== id))
    setMovimentosMeta((xs) => xs.filter((x) => x.meta_id !== id))
    const { error } = await supabase.from('metas').delete().eq('id', id)
    if (error) falhou(error.message)
  }
  /** Guardar (valor positivo) ou retirar (negativo) dinheiro de uma meta. */
  const addMovimentoMeta = async (mov: Omit<MovimentoMeta, 'id'>): Promise<boolean> => {
    const { data, error } = await supabase.from('meta_movimentos').insert(mov).select().single()
    if (error) { falhou(error.message); return false }
    setMovimentosMeta((xs) => [...xs, normMovMeta(data as MovimentoMeta)])
    return true
  }
  const delMovimentoMeta = async (id: string) => {
    setMovimentosMeta((xs) => xs.filter((x) => x.id !== id))
    const { error } = await supabase.from('meta_movimentos').delete().eq('id', id)
    if (error) falhou(error.message)
  }

  /**
   * Apaga só o que foi escolhido, na ordem que respeita as ligações entre as tabelas. Dívida, cartão e conta
   * fixa apagados desvinculam os lançamentos (que ficam, a menos que entradas/saídas também sejam apagadas).
   * `tudo` zera a conta: inclui bancos, categorias (as padrão voltam) e preferências (as perguntas iniciais
   * aparecem de novo). As regras do banco só deixam apagar o que é da própria pessoa.
   */
  const zerarDados = async (e: EscolhaZerar) => {
    const todo = Boolean(e.tudo)
    const tem = (p: Exclude<ParteZerar, 'tudo'>) => todo || Boolean(e[p])
    const tab = (t: string) => supabase.from(t)
    const checar = (error: { code?: string; message: string } | null) => { if (error && !faltaTabela(error)) throw new Error(error.message) }
    const apagar = async (t: string, filtro?: [string, string]) => {
      let q = tab(t).delete().eq('user_id', userId)
      if (filtro) q = q.eq(filtro[0], filtro[1])
      checar((await q).error)
    }
    const desvincular = async (coluna: string) => checar((await tab('lancamentos').update({ [coluna]: null }).eq('user_id', userId)).error)

    if (tem('metas')) { await apagar('meta_movimentos'); await apagar('metas') }
    if (tem('cartoes')) { await apagar('faturas_parciais'); await apagar('faturas_pagas'); await desvincular('cartao_id') }
    if (tem('dividas')) await desvincular('divida_id')
    if (tem('contas')) await desvincular('conta_fixa_id')
    if (tem('entradas')) await apagar('lancamentos', ['tipo', 'entrada'])
    if (tem('saidas')) await apagar('lancamentos', ['tipo', 'saida'])
    if (tem('contas')) await apagar('contas_fixas')
    if (tem('cartoes')) await apagar('cartoes')
    if (tem('dividas')) { await apagar('divida_partes'); await apagar('divida_saldos'); await apagar('dividas') }
    if (todo) await apagar('meses')
    else if (e.guardado) checar((await tab('meses').update({ investimentos: 0, moedas: {}, caixa: {} }).eq('user_id', userId)).error)
    // as caixinhas (como rendem e as conferências) vão junto com o guardado; sem a migração 53, a coluna não existe
    if (tem('guardado') && !todo) {
      const r = await tab('bancos').update({ cofres: null }).eq('user_id', userId)
      if (r.error && !faltaColuna(r.error)) checar(r.error)
      if (!r.error) setBancos((xs) => xs.map((x) => ({ ...x, cofres: null })))
    }
    if (tem('guardado')) mudarLocais((c) => Object.fromEntries(Object.entries(c).map(([id, x]) => [id, { ...x, cofres: null }])))
    if (todo) mudarLocais(() => ({}))
    if (todo) for (const t of ['bancos', 'categorias', 'perfis']) await apagar(t)
    // o que o consultor aprendeu sai junto com os dados (o banco já foi com a linha do perfil)
    if (todo) {
      memoriaAgora.current = MEMORIA_VAZIA
      gostoAgora.current = GOSTO_VAZIO
      planejamentoAgora.current = {}
      setPlanejamento({})
      setMemoria(MEMORIA_VAZIA)
      setGosto(GOSTO_VAZIO)
      setSaldoInicial(null)
      try { localStorage.removeItem(chaveMemoria(userId)); localStorage.removeItem(chaveGosto(userId)); localStorage.removeItem(chavePlanejamento(userId)); localStorage.removeItem(chaveSaldoInicial(userId)) } catch { /* nada guardado */ }
    }
  }

  return {
    zerarDados,
    metas, movimentosMeta, metasSemTabela, addMeta, updMeta, delMeta, addMovimentoMeta, delMovimentoMeta,
    categorias, categoriasAntigas, addCategoria, updCategoria, delCategoria,
    perfil, perfilSemTabela, salvarPerfil, foto, salvarFoto, memoria, salvarMemoria, gosto, salvarGosto, planejamento, salvarPlanejamento,
    saldoInicial, salvarSaldoInicial, celular, salvarCelular, revisao: revisao ?? REVISAO_INICIAL, salvarRevisao, lancsAntesDoAno,
    bancos: bancosVistos, addBanco, updBanco, delBanco, salvarCofre, definirPrincipal, bancosSemCofres,
    dividasSemExtras,
    dividasSemMoeda,
    dividasSemJuros,
    dividasSemAtraso, conferirDivida,
    dividasSemCusto, dividasSemEspera,
    partesSemTabela, partesSemInicio, addPartes, updParte, updPartes, delPartes,
    promessasSemTabela, addPromessa, delPromessa,
    conferencias, conferenciasSemTabela, conferenciasSemPista, delConferencia, anotarValorParaQuitar,
    lancs, lancsRecentes, meses: mesesDosBancos, dividas: dividasComPartes, saldos, pagamentos, vinculosOutrosAnos, carregando, erro, setErro, recarregar,
    addLanc, addLancs, renomearLancs, updLanc, delLanc, addDivida, updDivida, delDivida, addSaldo, ajustarValorDivida, moverInicioDivida, salvarMes,
  }
}

export type Dados = ReturnType<typeof useDados>
