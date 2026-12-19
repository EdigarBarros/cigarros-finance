import { useId, useMemo, useRef, useState } from 'react'
import { dicaDaDescricao } from '../lib/adaptacao'
import { categoriaPelaDescricao, doTipo } from '../lib/categorias'
import { gerarParcelas, garantidoDo, hojeLocal, nomeDaFatura, textoParcelamento } from '../lib/cartoes'
import { aplicarEfeitos, efeitosNoSaldo, guardadoPelaDescricao, mesJaChegou } from '../lib/guardado'
import { formaDe, formaPelaDescricao, formasDoTipo, infoForma, type FormaPagamento } from '../lib/formas'
import { chaveDaDescricao, costumeDe } from '../lib/costume'
import { COR } from '../lib/charts'
import { calendarioDe, dividaPelaDescricao, inicioPelaProxima, jurosAoAno, jurosEmbutidos, meDevem, mesesAntes, nativoDiv, parcelasDe, somaMesesData, type SituacaoDivida } from '../lib/dividas'
import type { FaturaAPagar } from '../lib/faturasAPagar'
import { dataPadrao, fmtDataCurta, fmtDataLonga, fmtMesAno, fmtMoeda, fmtTaxa, fmtTaxaAno, fmtValor, mesEAno, parseNumero, simbolo } from '../lib/format'
import { casasDaMoeda, dataPlausivel, erroDataFora, erroValorGrande, mascarar, paraCampoMoeda, valorGrandeDemais } from '../lib/dinheiro'
import { cotacaoInvertida, infoMoeda, moedasUsaveis, type Taxas } from '../lib/moedas'
import { visao } from '../lib/perfil'
import { bancoConhecido, bancoNaDescricao, CORES_LIVRES, lugarNaFrase, mesmoNome, nomeDoLugar } from '../lib/rotulos'
import { contaPeloNome, proximoMesEmAberto, type MemoriaConta } from '../lib/contasFixas'
import { lugaresDoBanco, type Banco, type Caixa, type CartaoCredito, type Categoria, type ContaFixa, type Divida, type Lancamento, type Pagamento, type Perfil, type Tipo, type TipoCaixa } from '../lib/types'
import { EscolhaCategoria } from './Categorias'
import { IconeCategoria } from './IconeCategoria'
import { Icone } from './Icone'
import { BancoIcone } from './BancoIcone'
import type { NovaDivida } from '../lib/useDados'
import { CampoCotacao } from './CampoCotacao'
import { EscolhaMoeda } from './EscolhaMoeda'
import { Modal, Palco, Segmentado } from './ui'
import { CampoData, CampoSugestoes, Seletor } from './Escolhas'
import { confirmar, perguntar } from '../lib/avisos'
import { tx } from '../lib/textos'
import type { FalaNaHora, RascunhoDoLancamento } from '../lib/naHora'
import { AvisoDoConsultor } from './AvisoDoConsultor'
import { foiEstornado, totaisDoEstorno } from '../lib/estorno'
import { crescimentoPorDias, diasEntre, temJurosDeAtraso } from '../lib/jurosAtraso'
import { deSempre, type DeSempre } from '../lib/deSempre'
import './revisao.css'
import './lancamento.css'

type NovoLanc = Omit<Lancamento, 'id'>

interface FormLancProps {
  ano: number
  mes: number
  inicial?: Lancamento
  /** Valores pré-preenchidos (ex.: pagamento de uma dívida). */
  preset?: Partial<NovoLanc>
  tipoInicial?: Tipo
  /** Lançamentos já feitos, para sugerir descrição, conta e categoria. */
  historico: Lancamento[]
  /**
   * Histórico mais longo para aprender o costume de cada descrição (lib/costume.ts): o ano aberto, os meses recentes de outros
   * anos e as compras no cartão. Sem ele, vale `historico`.
   */
  aprendizado?: Lancamento[]
  /** Dívidas em aberto, para ligar o pagamento. */
  dividas: Divida[]
  /** Decide quais campos aparecem; a dica do formulário pode ligar um módulo na hora. */
  perfil: Perfil
  aoMudarPerfil: (p: Perfil) => void
  taxas: Taxas
  categorias: Categoria[]
  categoriaDe: (l: Lancamento) => Categoria | undefined
  aoNovaCategoria?: (c: Omit<Categoria, 'id' | 'ordem'>) => Promise<Categoria | undefined>
  bancos: Banco[]
  aoNovoBanco: (nome: string, cor: string) => Promise<Banco | undefined>
  /** Saldos guardados (conta, caixinha e reserva de cada banco) como valem no mês: para mostrar o antes e o depois de "guardei no…". */
  /** `sem`: este lançamento já gravado, com o que ele fez nos saldos desfeito (para a prévia do "antes" ao editar). */
  saldoDoMes?: (ano: number, mes: number, sem?: Lancamento) => Caixa
  /** `adiantada`: parcela que caiu antes da hora; a conta de `mes` (AAAA-MM) fica resolvida por este lançamento. */
  aoSalvar: (l: NovoLanc, id?: string, adiantada?: { contaId: string; mes: string }) => void
  /** Cria a dívida de um empréstimo recebido ("quem emprestou") e devolve ela, para ligar à entrada. */
  /** Dia em que a dívida começou, para avisar quando o lançamento ligado a ela é de antes. */
  inicioDivida?: (id: string) => string | null
  /** Dia do último saldo informado da dívida (ajuste de juros, acordo ou saldo de hoje). */
  saldoDaDivida?: (id: string) => string | null
  aoMoverInicioDivida?: (id: string, data: string) => Promise<string | null>
  aoNovaDivida?: (d: { quem: string; data: string; sentido: 'devo' | 'me_devem' }) => Promise<Divida | undefined>
  /** Faturas de cartão com o que pagar: a saída pode ser o pagamento de uma delas (vira o pagamento da tela Cartões). */
  faturasAPagar?: FaturaAPagar[]
  aoPagarFatura?: (chave: string, inicial: { valor: number; data: string; bancoId: string | null }) => void
  aoExcluir?: (id: string) => void
  /** Cartões de crédito (só com o módulo ligado): a saída pode ser uma compra no cartão. */
  cartoes?: CartaoCredito[]
  cartaoInicial?: string
  /** Grava todas as parcelas de uma compra no cartão de uma vez. */
  /** Devolve false quando não gravou: o formulário fica aberto com o que foi digitado. */
  aoSalvarCompra?: (parcelas: NovoLanc[]) => Promise<boolean | void> | void
  aoExcluirCompra?: (compraId: string) => void
  /** Sem a migração 39: o campo "Quem paga esta compra?" não aparece. */
  semPagoPor?: boolean
  /**
   * Estorno (migração 40), só ao editar uma saída: as parcelas da compra (ou o lançamento sozinho) e o que fazer.
   * Sem a migração, não vem e o botão "Foi estornada" não aparece.
   */
  estorno?: {
    partes: Lancamento[]
    aoEstornar: (quanto: number, quando: string) => Promise<boolean>
    aoDesfazer: () => Promise<boolean>
  }
  /** Compras já lançadas nos cartões: servem para avisar quando a mesma compra é lançada duas vezes. */
  comprasCartao?: Lancamento[]
  /** O consultor na hora de parcelar (lib/naHora.ts): recebe as parcelas que vão ser gravadas. */
  naHoraDeParcelar?: (parcelas: { ano: number; mes: number; valor: number }[]) => FalaNaHora | null
  /**
   * O Kairo comentando o lançamento enquanto a pessoa preenche (lib/naHora.ts, `naHoraDoLancamento`): a 6ª vez no mês, o
   * maior gasto do ano, quantas parcelas faltam depois deste pagamento… `semente` escolhe o jeito de dizer (uma por formulário).
   */
  naHoraDoLancamento?: (r: RascunhoDoLancamento, semente: number) => FalaNaHora | null
  /** Avisa em que fatura a compra caiu (principalmente quando já passou do fechamento). */
  aoCompraSalva?: (aviso: { compraId: string; cartaoId: string; cartao: string; fechamento: number; depoisDoFechamento: boolean; ano: number; mes: number; anoCompra: number }) => void
  aoNovoCartao?: () => void
  /** Abre o cadastro de uma entrada fixa (Contas do mês), para o que cai todo mês. */
  aoEntradaFixa?: () => void
  /** Abre Dívidas em "Me devem", para quem vai pagar parcelado. */
  aoAReceberParcelado?: () => void
  /** Contas do mês (só com o módulo ligado): o lançamento pode ser a baixa de uma delas ("este Pix é a pensão"). */
  contasFixas?: ContaFixa[]
  /** Nomes que a pessoa já ligou a cada conta, para escolher a conta sozinho ao digitar a descrição. */
  memoriaContas?: Map<string, MemoriaConta>
  aoFechar: () => void
}

/** Valor da opção "criar dívida" no seletor de entrada. */
const NOVO = '__novo__'

export function FormLancamento(p: FormLancProps) {
  const ini = { ...p.preset, ...p.inicial }
  const v = visao(p.perfil)
  const principal = p.perfil.moeda
  const original = ini.moeda_original && ini.valor_original ? { moeda: ini.moeda_original, valor: ini.valor_original } : null
  const [tipo, setTipo] = useState<Tipo>(ini.tipo ?? p.tipoInicial ?? 'saida')
  const [valor, setValor] = useState(original ? paraCampoMoeda(original.valor, original.moeda) : ini.valor ? paraCampoMoeda(ini.valor, principal) : '')
  const [moeda, setMoeda] = useState(original?.moeda ?? principal)
  // Cotação usada: a de quando foi lançado (ao editar) ou, vazia, a do dia.
  const [cotacao, setCotacao] = useState<number | null>(original && ini.valor ? ini.valor / original.valor : null)
  const [descricao, setDescricao] = useState(ini.descricao ?? '')
  const [data, setData] = useState(ini.data ?? dataPadrao(p.ano, p.mes))
  // Lançamento novo já sai do banco principal (o que a pessoa mais usa); o costume da descrição ou o banco escrito nela mudam isso.
  const bancoPrincipal = v.bancos ? p.bancos.find((b) => b.principal)?.id ?? '' : ''
  const [bancoId, setBancoId] = useState<string>('banco_id' in ini ? ini.banco_id ?? '' : p.inicial ? '' : bancoPrincipal)
  const [mexeuBanco, setMexeuBanco] = useState(Boolean(p.inicial))
  // Saída que é dinheiro indo para o seu dinheiro guardado (Itaú → porquinho do PicPay): banco que recebeu, onde fica e se o app
  // acerta os saldos sozinho.
  const [guardadoBanco, setGuardadoBanco] = useState<string>(ini.guardado_banco_id ?? '')
  const [guardadoTipo, setGuardadoTipo] = useState<TipoCaixa>(ini.guardado_tipo ?? 'caixinha')
  const [acertarSaldos, setAcertarSaldos] = useState(p.inicial ? Boolean(p.inicial.guardado_saldo) : true)
  const [mexeuGuardado, setMexeuGuardado] = useState(Boolean(p.inicial || p.preset))
  // Sem escolha, a categoria fica em "Outros" (se a pessoa tiver uma com esse nome).
  const outrosDe = (t: Tipo) => p.categorias.find((c) => c.tipo === t && /^outros$/i.test(c.nome))?.id ?? ''
  const catDivida = p.categorias.find((c) => c.tipo === 'saida' && c.papel === 'divida')
  const [categoriaId, setCategoriaId] = useState(
    p.inicial ? p.categoriaDe(p.inicial)?.id ?? '' : ini.categoria_id ?? outrosDe(ini.tipo ?? p.tipoInicial ?? 'saida'),
  )
  const [dividaId, setDividaId] = useState<string>(ini.divida_id ?? '')
  // a saída paga uma fatura de cartão (chave de lib/faturasAPagar.ts): ao salvar, vira o pagamento da fatura
  const [fatura, setFatura] = useState('')
  const faturas = !p.inicial && p.aoPagarFatura ? p.faturasAPagar ?? [] : []
  /** Entrada que é empréstimo de alguém ainda sem dívida: a dívida nasce ao salvar. */
  const [novoEmprestimo, setNovoEmprestimo] = useState(false)
  const [quemEmprestou, setQuemEmprestou] = useState('')
  const [mexeuCategoria, setMexeuCategoria] = useState(Boolean(p.inicial || p.preset))
  const [mexeuDivida, setMexeuDivida] = useState(Boolean(p.inicial || p.preset))
  const [erro, setErro] = useState<string | null>(null)
  const [salvos, setSalvos] = useState(0)
  const campoValor = useRef<HTMLInputElement>(null)
  const idForm = useId()
  // trava contra clique ou Enter duplo: criar a dívida do empréstimo espera a rede, e salvar de novo nesse meio tempo duplicaria tudo
  const trava = useRef(false)
  const [salvando, setSalvando] = useState(false)
  // Compra no cartão: só em saída nova. Ao editar uma parcela, o cartão e a compra já estão definidos.
  const [cartaoId, setCartaoId] = useState(p.cartaoInicial ?? '')
  // Forma de pagamento: a do lançamento, "crédito" quando já vem de um cartão, ou vazia até a pessoa escolher (ou o app deduzir).
  const [forma, setForma] = useState<FormaPagamento | ''>(formaDe({ forma: ini.forma, cartao_id: ini.cartao_id ?? p.cartaoInicial }) ?? '')
  const [mexeuForma, setMexeuForma] = useState(Boolean(p.inicial || p.cartaoInicial))
  const [vezes, setVezes] = useState(1)
  // Compra no cartão que outra pessoa paga (a assinatura da mãe no seu cartão): fica na fatura, fora dos seus gastos.
  const [deOutro, setDeOutro] = useState(Boolean(ini.pago_por?.trim()))
  const [pagoPor, setPagoPor] = useState(ini.pago_por ?? '')
  const [contaId, setContaId] = useState(ini.conta_fixa_id ?? '')
  const [mexeuConta, setMexeuConta] = useState(Boolean(p.inicial || p.preset))
  const inicioLigada = dividaId && !novoEmprestimo ? p.inicioDivida?.(dividaId) ?? null : null
  const saldoLigado = dividaId && !novoEmprestimo ? p.saldoDaDivida?.(dividaId) ?? null : null
  const ehParcela = Boolean(p.inicial?.compra_id)
  // estornada inteira: não tem valor para salvar; para mudar algo, desfaz o estorno antes
  const estornadaInteira = Boolean(p.estorno && p.inicial && foiEstornado(p.inicial) && p.inicial.valor < 0.005)
  const cartaoDaParcela = p.cartoes?.find((c) => c.id === p.inicial?.cartao_id)
  // nomes de quem já pagou alguma compra, para sugerir ao digitar
  const nomesQuePagam = useMemo(
    () => [...new Set((p.comprasCartao ?? []).map((l) => l.pago_por?.trim()).filter((n): n is string => Boolean(n)))].slice(0, 20),
    [p.comprasCartao],
  )

  // O costume de cada descrição (lib/costume.ts) sai deste histórico: "Uber" vem no Pix se é assim que a pessoa costuma pagar.
  const aprender = p.aprendizado ?? p.historico
  // separado por descrição uma vez, para não comparar o histórico inteiro a cada letra digitada
  const porDescricao = useMemo(() => {
    const m = new Map<string, Lancamento[]>()
    for (const l of aprender) {
      if (!l.descricao) continue
      const k = chaveDaDescricao(l.descricao)
      const lista = m.get(k)
      if (lista) lista.push(l)
      else m.set(k, [l])
    }
    return m
  }, [aprender])
  // O que veio do costume ao digitar, para mostrar embaixo da descrição ("Como você costuma lançar: Pix · Nubank").
  const [doCostume, setDoCostume] = useState<{ vezes: number; resumo: string[] } | null>(null)
  // "Mais opções" (conta do mês, dívida, dinheiro guardado): fechado até a pessoa abrir ou o app preencher algo ali.
  const [maisOpcoes, setMaisOpcoes] = useState(false)
  // Categorias do tipo, as mais usadas primeiro.
  const opcoesCategoria = useMemo(() => {
    const uso = new Map<string, number>()
    for (const l of p.historico) {
      const id = l.tipo === tipo ? p.categoriaDe(l)?.id : undefined
      if (id) uso.set(id, (uso.get(id) ?? 0) + 1)
    }
    return doTipo(p.categorias, tipo).sort((a, b) => (uso.get(b.id) ?? 0) - (uso.get(a.id) ?? 0))
  }, [p.historico, p.categorias, tipo]) // eslint-disable-line react-hooks/exhaustive-deps
  const sugestoes = useMemo(
    () => [...new Set(aprender.filter((l) => l.tipo === tipo).map((l) => l.descricao).filter(Boolean))].slice(-300),
    [aprender, tipo],
  )
  // A dívida ligada pode já ter sido quitada; continua na lista para não sumir da edição.
  const extra: Divida[] = ini.divida_id && !p.dividas.some((d) => d.id === ini.divida_id) ? [{ id: ini.divida_id, descricao: ini.tipo === 'entrada' ? tx('Já recebida') : tx('Dívida quitada'), valor_parcela: null }] : []
  const opcoesDivida = [...p.dividas, ...extra]
  // saída paga o que você deve; entrada recebe de quem te deve
  const devo = opcoesDivida.filter((d) => !meDevem(d))
  const aReceber = opcoesDivida.filter((d) => meDevem(d) || (d.id === ini.divida_id && ini.tipo === 'entrada'))
  // entrada também pode ser dinheiro emprestado: aumenta uma dívida sua
  const emprestimos = devo.filter((d) => !aReceber.some((a) => a.id === d.id))
  // saída também pode ser dinheiro que você emprestou: aumenta o que alguém te deve
  const jaEmprestei = opcoesDivida.filter((d) => meDevem(d))

  // "Notebook · Nubank" e, com parcela, "Notebook · Nubank · parcela R$ 300,00" (a frase inteira, para traduzir)
  const nomeDaDivida = (d: Divida) => d.descricao + (d.pessoa && !d.descricao.includes(d.pessoa) ? ` · ${d.pessoa}` : '')
  const nomeComParcela = (d: Divida) => (d.valor_parcela ? tx('{0} · parcela {1}', nomeDaDivida(d), fmtMoeda(d.valor_parcela, d.moeda ?? principal)) : nomeDaDivida(d))

  const moedasDisponiveis = moedasUsaveis(p.perfil, original?.moeda, ini.moeda_original)
  const estrangeira = moeda !== principal
  const taxa = cotacao ?? p.taxas[moeda] ?? null
  const numero = parseNumero(valor)
  const dica = dicaDaDescricao(descricao, p.perfil, tipo)
  const cartao = !p.inicial && tipo === 'saida' && forma === 'credito' && p.aoSalvarCompra ? p.cartoes?.find((c) => c.id === cartaoId && c.ativo) : undefined
  // "Quem paga esta compra?": compra nova no cartão, ou uma parcela de compra no cartão aberta para editar (migração 39)
  const mostraQuemPaga = !p.semPagoPor && Boolean(cartao || (ehParcela && p.inicial?.cartao_id))
  const cartoesAtivos = p.cartoes?.filter((c) => c.ativo) ?? []
  const parcelas = useMemo(() => {
    const total = numero && numero > 0 ? (estrangeira ? (taxa ? Math.round(numero * taxa * 100) / 100 : 0) : numero) : 0
    return cartao && total > 0 && data ? gerarParcelas(total, vezes, data, cartao) : []
  }, [cartao, numero, estrangeira, taxa, vezes, data])
  const depoisDoFechamento = Boolean(cartao && parcelas.length && Number(data.slice(8, 10)) > cartao.dia_fechamento)
  const duplicada = useMemo(() => {
    if (!cartao || !parcelas.length) return false
    const nome = descricao.trim().toLowerCase()
    return (p.comprasCartao ?? []).some((l) => l.cartao_id === cartao.id && (l.parcela ?? 1) === 1 && l.data_compra === data
      && Math.abs(l.valor - parcelas[0].valor) < 0.005 && (l.descricao ?? '').trim().toLowerCase() === nome)
  }, [cartao, parcelas, data, descricao, p.comprasCartao])
  const [duplicadaOk, setDuplicadaOk] = useState(false)
  // Contas do mês do mesmo tipo. Cada conta tem uma baixa por mês: a que já tem outro lançamento no mês fica indisponível.
  const [anoData, mesData] = data ? data.split('-').map(Number) : [p.ano, p.mes]
  const contasDoTipo = (p.contasFixas ?? []).filter((c) => c.tipo === tipo && (c.ativa || c.id === ini.conta_fixa_id))
  const ocupada = (id: string) => p.historico.some((x) => x.conta_fixa_id === id && x.ano === anoData && x.mes === mesData && x.id !== p.inicial?.id)
  const contaEscolhida = contasDoTipo.find((c) => c.id === contaId)
  // A conta já tem lançamento neste mês e este é novo: é a parcela de um mês seguinte que caiu antes da hora (adiantada).
  // O lançamento fica neste mês, sem vínculo (o banco aceita um por mês), e a conta do mês seguinte fica resolvida.
  const adiantarPara = contaEscolhida && !p.inicial && ocupada(contaEscolhida.id) ? proximoMesEmAberto(contaEscolhida, p.historico, anoData, mesData) : null
  const escolherConta = (id: string) => {
    setContaId(id)
    setMexeuConta(true)
    const k = contasDoTipo.find((c) => c.id === id)
    if (k?.categoria_id && !mexeuCategoria) setCategoriaId(k.categoria_id)
    if (k && !descricao.trim()) setDescricao(k.descricao)
  }
  const mudarTipo = (t: Tipo) => {
    setTipo(t)
    // a dívida escolhida de um lado não vale para o outro
    if (t !== tipo) { setNovoEmprestimo(false); setDividaId('') }
    if (forma && !formasDoTipo(t).some((f) => f.id === forma)) setForma('')
    if (!p.categorias.some((c) => c.id === categoriaId && c.tipo === t)) {
      setCategoriaId(categoriaPelaDescricao(descricao, t, p.categorias)?.id ?? outrosDe(t))
      setMexeuCategoria(false)
    }
    // digitou "Salário" e só depois trocou para entrada: preenche com o costume da entrada
    if (t !== tipo && descricao.trim()) preencher(descricao, t, forma && formasDoTipo(t).some((f) => f.id === forma) ? forma : '')
  }

  const aceitarDica = () => {
    if (!dica) return
    const pf = p.perfil
    if (dica.modulo === 'moedas' && dica.moeda) {
      p.aoMudarPerfil({ ...pf, moedas: [...new Set([...pf.moedas, dica.moeda])], modulos: { ...pf.modulos, moedas: true } })
      setMoeda(dica.moeda); setCotacao(null)
    } else {
      p.aoMudarPerfil({ ...pf, modulos: { ...pf.modulos, [dica.modulo]: true } })
    }
  }

  const escolherDivida = (id: string) => {
    setDividaId(id)
    setMexeuDivida(true)
    const d = opcoesDivida.find((x) => x.id === id)
    if (d) {
      if (catDivida) setCategoriaId(catDivida.id)
      // dívida em outra moeda: o pagamento já abre nessa moeda, com a parcela dela
      if (d.moeda && moedasDisponiveis.includes(d.moeda)) { setMoeda(d.moeda); setCotacao(null) }
      if (!valor && d.valor_parcela) setValor(paraCampoMoeda(d.valor_parcela, d.moeda ?? principal))
      if (!descricao) setDescricao(tx('{0} – parcela', d.descricao))
    }
  }

  const escolherForma = (f: FormaPagamento) => {
    setMexeuForma(true)
    const nova = forma === f ? '' : f
    setForma(nova)
    // crédito com um cartão só: já deixa escolhido
    if (nova === 'credito' && !cartaoId && cartoesAtivos.length === 1) setCartaoId(cartoesAtivos[0].id)
  }
  const ligarCartoes = () => p.aoMudarPerfil({ ...p.perfil, modulos: { ...p.perfil.modulos, cartoes: true } })

  const aoDigitarDescricao = (texto: string) => {
    setDescricao(texto)
    preencher(texto, tipo, forma)
  }

  /**
   * Preenche o resto pela descrição: o que está escrito nela ("Uber pix", "(Next)") vale mais; depois, o costume dessa
   * descrição (lib/costume.ts); sem costume, o que a descrição sugere. Campo que a pessoa já mexeu não muda.
   */
  const preencher = (texto: string, t: Tipo, formaAtual: FormaPagamento | '') => {
    const c = costumeDe(porDescricao.get(chaveDaDescricao(texto)) ?? [], texto, t, (l) => p.categoriaDe(l)?.id)
    const resumo: string[] = []
    // Forma de pagamento: a escrita na descrição ou a de costume. Crédito só com o cartão de costume ainda ativo.
    let formaFinal = formaAtual
    if (!mexeuForma) {
      const escrita = formaPelaDescricao(texto, t)
      const f = escrita ?? c?.forma ?? null
      if (f === 'credito') {
        const cartaoDoCostume = cartoesAtivos.find((x) => x.id === c?.cartaoId)
        if (cartaoDoCostume && !p.inicial && p.aoSalvarCompra && t === 'saida') {
          formaFinal = 'credito'
          setCartaoId(cartaoDoCostume.id)
          resumo.push(infoForma('credito').nome, cartaoDoCostume.nome)
        } else formaFinal = ''
      } else {
        formaFinal = f ?? ''
        if (f && !escrita) resumo.push(infoForma(f).nome)
      }
      setForma(formaFinal)
    }
    // Categoria: a de costume (se ainda existe) ou a que a descrição sugere.
    if (!mexeuCategoria) {
      const daMemoria = c?.categoriaId ? p.categorias.find((x) => x.id === c.categoriaId && x.tipo === t) : undefined
      const sugerida = daMemoria?.id ?? categoriaPelaDescricao(texto, t, p.categorias)?.id
      if (sugerida) setCategoriaId(sugerida)
      if (daMemoria) resumo.push(daMemoria.nome)
    }
    // Banco: o escrito na descrição, "(Next)", ou o de costume com essa forma de pagamento (o Pix do Nubank).
    let origem = bancoId
    if (!mexeuBanco && v.bancos) {
      const escrito = bancoNaDescricao(texto, p.bancos)
      const doNome = escrito ? p.bancos.find((b) => mesmoNome(b.nome, escrito)) : undefined
      const formaDoBanco = formaFinal && formaFinal !== 'credito' ? formaFinal : null
      const idDoCostume = c ? (formaDoBanco ? c.bancoPorForma[formaDoBanco] : undefined) ?? c.bancoId : null
      const doCostume = formaFinal === 'credito' ? undefined : p.bancos.find((b) => b.id === idDoCostume)
      origem = doNome?.id ?? doCostume?.id ?? (p.inicial || formaFinal === 'credito' ? '' : bancoPrincipal)
      setBancoId(origem)
      if (!doNome && doCostume) resumo.push(doCostume.nome)
    }
    // "Porquinho PicPay" (ou o que você fez da última vez com essa descrição): já marca como dinheiro guardado.
    if (!mexeuGuardado && t === 'saida' && v.bancos) {
      const daMemoria = c?.guardado ? p.bancos.find((b) => b.id === c.guardado!.bancoId) : undefined
      const escrito = daMemoria ? null : guardadoPelaDescricao(texto, p.bancos, origem || undefined)
      setGuardadoBanco(daMemoria?.id ?? escrito?.banco.id ?? '')
      if (daMemoria) setGuardadoTipo(c!.guardado!.tipo)
      else if (escrito) setGuardadoTipo(escrito.tipo)
      if (daMemoria) resumo.push(tx('Guardei em {0}', daMemoria.nome))
    }
    // "Pix de João Silva" já ligado antes à pensão: escolhe a conta sozinho (se ela ainda não tem lançamento neste mês).
    if (!mexeuConta && p.contasFixas && p.memoriaContas) {
      const k = contaPeloNome(texto, t, p.contasFixas, p.memoriaContas)
      setContaId(k && !ocupada(k.id) ? k.id : '')
    }
    // "Notebook – parcela" já se liga à dívida do notebook.
    if (!mexeuDivida && t === 'saida' && v.dividas) {
      const d = dividaPelaDescricao(texto, p.dividas.filter((x) => !meDevem(x)))
      setDividaId(d?.id ?? '')
      if (d && !mexeuCategoria && catDivida) setCategoriaId(catDivida.id)
    }
    // "Fatura do Nubank": o pagamento da fatura fica em "Mais opções", que já abre
    if (t === 'saida' && faturas.length && /\bfatura\b/i.test(texto)) setMaisOpcoes(true)
    setDoCostume(c && resumo.length ? { vezes: c.vezes, resumo } : null)
  }

  // "Guardei no PicPay" (saída) ou "Resgatei do cofrinho" (entrada): só vale sem cartão e sem dívida, e com o banco do
  // dinheiro guardado ainda existindo.
  const bancoGuardado = !cartao && !dividaId && !novoEmprestimo ? p.bancos.find((b) => b.id === guardadoBanco) : undefined
  const resgate = tipo === 'entrada'
  const bancoOrigem = p.bancos.find((b) => b.id === bancoId)
  const mesChegou = mesJaChegou(anoData, mesData)
  const valorGuardado = numero && numero > 0 ? (estrangeira ? (taxa ? Math.round(numero * taxa * 100) / 100 : 0) : numero) : 0
  // Antes e depois dos saldos do mês: o "antes" não conta o que este mesmo lançamento já tinha feito (ao editar).
  const previa = (() => {
    if (!bancoGuardado || !p.saldoDoMes || !acertarSaldos || !mesChegou || valorGuardado <= 0) return null
    const antes = p.saldoDoMes(anoData, mesData, p.inicial?.guardado_saldo ? p.inicial : undefined)
    const efeitos = efeitosNoSaldo({ tipo, valor: valorGuardado, banco_id: bancoId || null, guardado_banco_id: bancoGuardado.id, guardado_tipo: guardadoTipo, guardado_saldo: true })
    return { antes, depois: aplicarEfeitos(antes, efeitos), efeitos }
  })()
  // O cartão do banco que usa a caixinha como limite garantido: o limite sobe junto.
  const cartaoDoLimite = bancoGuardado && guardadoTipo === 'caixinha' ? (p.cartoes ?? []).find((c) => c.ativo && c.banco_id === bancoGuardado.id && c.garantia_caixinha) : undefined
  const saldoDe = (c: Caixa | undefined, id: string, t: TipoCaixa) => c?.[id]?.[t] ?? 0

  const salvar = async (continuar: boolean) => {
    if (trava.current) return
    trava.current = true
    setSalvando(true)
    try { await gravar(continuar) } finally { trava.current = false; setSalvando(false) }
  }

  const gravar = async (continuar: boolean) => {
    const n = parseNumero(valor)
    if (!n || n <= 0) {
      setErro(tx('Digite um valor maior que zero.'))
      campoValor.current?.focus()
      return
    }
    if (valorGrandeDemais(n)) return setErro(erroValorGrande())
    if (!data) return setErro(tx('Escolha a data.'))
    if (!dataPlausivel(data)) return setErro(erroDataFora())
    if (forma === 'credito' && !p.inicial && !cartao) return setErro(tx('Escolha o cartão de crédito da compra.'))
    // pagamento de fatura: não vira saída (as compras do cartão já são os gastos); abre o pagamento da fatura já preenchido
    if (fatura && tipo === 'saida' && !cartao && p.aoPagarFatura && faturas.some((x) => x.chave === fatura)) {
      p.aoPagarFatura(fatura, { valor: n, data, bancoId: bancoId || null })
      return p.aoFechar()
    }
    if (estrangeira && (!taxa || taxa <= 0)) return setErro(tx('Digite quanto vale 1 {0} em {1}.', infoMoeda(moeda).nome.toLowerCase(), simbolo(principal)))
    if (estrangeira && cotacaoInvertida(taxa, moeda, principal, p.taxas)) return setErro(tx('A cotação parece estar ao contrário (o valor ficaria centenas de vezes maior ou menor). Toque em “Desvirar” ou confira.'))
    if (estrangeira && valorGrandeDemais(Math.round(n * taxa! * 100) / 100)) return setErro(erroValorGrande())
    if (contaEscolhida && !cartao && ocupada(contaEscolhida.id) && !adiantarPara) {
      return setErro(tx('{0} já tem um lançamento neste mês. Escolha “Não” ou mude a data.', contaEscolhida.descricao))
    }
    const [a, m] = data.split('-').map(Number)
    const saida = tipo === 'saida'
    // compra no cartão não se liga a dívida (as parcelas vão sem divida_id): nunca cria o empréstimo nesse caminho
    const criarEmprestimo = !cartao && novoEmprestimo && Boolean(p.aoNovaDivida)
    if (criarEmprestimo && !quemEmprestou.trim()) return setErro(saida ? tx('Escreva para quem você emprestou o dinheiro.') : tx('Escreva quem emprestou o dinheiro.'))
    // o pagamento fica ligado à dívida escolhida, seja qual for a categoria
    let ligada = saida
      ? ([...devo, ...jaEmprestei].some((d) => d.id === dividaId) ? dividaId : null)
      : ([...aReceber, ...emprestimos].some((d) => d.id === dividaId) ? dividaId : null)
    if (criarEmprestimo) {
      const nova = await p.aoNovaDivida!({ quem: quemEmprestou.trim(), data, sentido: saida ? 'me_devem' : 'devo' })
      if (!nova) return setErro(tx('Não consegui criar a dívida. Tente de novo.'))
      ligada = nova.id
    }
    // Em outra moeda, o valor vai convertido e o original fica guardado. Os campos só vão quando usados,
    // para funcionar também em bancos ainda sem a migração 4.
    const moedaOriginal = estrangeira
      ? { valor_original: n, moeda_original: moeda }
      : original ? { valor_original: null, moeda_original: null } : {}
    // quem paga: o nome de outra pessoa, ou nada (você). Só vai para o banco com a migração 39 e quando há o que gravar.
    const quemPaga = deOutro ? pagoPor.trim().slice(0, 60) : ''
    if (mostraQuemPaga && deOutro && !quemPaga) return setErro(tx('Escreva quem paga esta compra.'))
    const comQuemPaga = !mostraQuemPaga ? {} : quemPaga ? { pago_por: quemPaga } : ini.pago_por ? { pago_por: null } : {}
    if (cartao && p.aoSalvarCompra) {
      if (duplicada && !duplicadaOk) {
        setDuplicadaOk(true)
        return setErro(tx('Você já lançou uma compra igual a essa neste cartão. Se for outra compra mesmo, toque em salvar de novo.'))
      }
      // Uma saída por parcela, na fatura em que cai; a data de cada uma é o vencimento da fatura.
      const compraId = crypto.randomUUID()
      // Em outra moeda, o valor de cada parcela é o convertido e o original é repartido do mesmo jeito (a diferença na primeira),
      // para a parcela guardar quanto custou na moeda de origem e a soma das parcelas fechar com o valor digitado.
      const originais = estrangeira ? dividirNaMoeda(n, vezes, casasDaMoeda(moeda)) : []
      const gravou = await p.aoSalvarCompra(gerarParcelas(estrangeira ? Math.round(n * taxa! * 100) / 100 : n, vezes, data, cartao).map((x, i) => ({
        ano: x.ano, mes: x.mes, tipo: 'saida', valor: x.valor, descricao: descricao.trim(), data: x.data,
        banco_id: null, categoria_id: categoriaId || null, divida_id: null,
        cartao_id: cartao.id, compra_id: compraId, parcela: x.parcela, parcelas: x.parcelas, data_compra: data,
        ...(estrangeira ? { valor_original: originais[i], moeda_original: moeda } : {}),
        ...comQuemPaga,
      })))
      if (gravou === false) return setErro(tx('Não deu certo. Tente de novo.'))
      setVezes(1)
      setDuplicadaOk(false)
      p.aoCompraSalva?.({
        compraId, cartaoId: cartao.id, cartao: cartao.nome, fechamento: cartao.dia_fechamento, depoisDoFechamento,
        ano: parcelas[0].ano, mes: parcelas[0].mes, anoCompra: Number(data.slice(0, 4)),
      })
    } else {
      p.aoSalvar(
        {
          ano: a, mes: m, tipo, valor: estrangeira ? Math.round(n * taxa! * 100) / 100 : n, descricao: descricao.trim(), data,
          banco_id: bancoId || null,
          categoria_id: categoriaId || null,
          divida_id: ligada,
          forma: forma && forma !== 'credito' ? forma : null,
          // os campos só vão quando usados (ou para limpar o que havia): sem a migração 23 o banco não tem essas colunas
          ...(bancoGuardado
            ? { guardado_banco_id: bancoGuardado.id, guardado_tipo: guardadoTipo, guardado_saldo: acertarSaldos && mesChegou && Boolean(p.saldoDoMes) }
            : ini.guardado_banco_id ? { guardado_banco_id: null, guardado_tipo: null, guardado_saldo: false } : {}),
          // sem o módulo de contas o campo não aparece: o vínculo que já existia fica como está
          ...(p.contasFixas ? { conta_fixa_id: adiantarPara ? null : contaEscolhida?.id ?? null } : {}),
          ...moedaOriginal,
          ...comQuemPaga,
        },
        p.inicial?.id,
        adiantarPara && contaEscolhida ? { contaId: contaEscolhida.id, mes: `${adiantarPara.ano}-${String(adiantarPara.mes).padStart(2, '0')}` } : undefined,
      )
    }
    if (!continuar) return p.aoFechar()
    setValor('')
    setDescricao('')
    setDividaId('')
    setNovoEmprestimo(false)
    setQuemEmprestou('')
    setContaId('')
    setMexeuConta(false)
    setCategoriaId(outrosDe(tipo))
    setMexeuCategoria(false)
    setMexeuBanco(false)
    setMexeuForma(false)
    setMexeuDivida(false)
    setMexeuGuardado(false)
    setGuardadoBanco('')
    setGuardadoTipo('caixinha')
    setAcertarSaldos(true)
    setDoCostume(null)
    setMaisOpcoes(false)
    setErro(null)
    setSalvos((s) => s + 1)
    campoValor.current?.focus()
  }

  const cor = tipo === 'entrada' ? COR.entradas : COR.saidas
  const catEscolhida = p.categorias.find((c) => c.id === categoriaId)
  // o Kairo olhando o que está sendo lançado (só no lançamento novo; com a compra parcelada, quem fala é o aviso das parcelas)
  const [sementeDoKairo] = useState(() => Math.floor(Math.random() * 1e9))
  const valorNaPrincipal = numero && numero > 0 ? (estrangeira ? (taxa ? Math.round(numero * taxa * 100) / 100 : 0) : numero) : 0
  const falaDoKairo = useMemo(() => (!p.inicial && p.naHoraDoLancamento && valorNaPrincipal > 0 && !(cartao && vezes >= 2)
    ? p.naHoraDoLancamento({
      tipo, valor: valorNaPrincipal, descricao, data, categoriaId: categoriaId || undefined, categoriaNome: catEscolhida?.nome,
      noCartao: Boolean(cartao), vezes, dividaId: dividaId && !novoEmprestimo && dividaId !== NOVO ? dividaId : undefined, contaFixa: Boolean(contaId),
    }, sementeDoKairo)
    : null), [p.inicial, p.naHoraDoLancamento, valorNaPrincipal, cartao, vezes, tipo, descricao, data, categoriaId, catEscolhida?.nome, dividaId, novoEmprestimo, contaId, sementeDoKairo]) // eslint-disable-line react-hooks/exhaustive-deps
  // atalhos de data, calculados ao abrir
  const [[hoje, ontem]] = useState(() => { const d = new Date(); const h = hojeLocal(d); d.setDate(d.getDate() - 1); return [h, hojeLocal(d)] })
  // "Os de sempre" (lib/deSempre.ts): o que a pessoa repete, para lançar em um toque. Só em lançamento novo e comum.
  const comAtalhos = !p.inicial && !p.preset && !p.cartaoInicial
  const atalhos = useMemo(() => (comAtalhos ? deSempre(aprender, tipo, hoje) : []), [comAtalhos, aprender, tipo, hoje])
  const repetir = (x: DeSempre) => {
    // a descrição traz a categoria, a forma e o banco da última vez; o valor vem só se o campo estiver vazio (e na moeda principal)
    aoDigitarDescricao(x.descricao)
    if (!parseNumero(valor) && moeda === principal) setValor(paraCampoMoeda(x.valor, principal))
    setErro(null)
  }

  // "Mais opções": o que poucas vezes vale (conta do mês, dívida, fatura, dinheiro guardado). Fica fechado e abre sozinho quando
  // o app preenche algo ali (pela descrição ou ao editar).
  const mostraConta = !cartao && contasDoTipo.length > 0
  const mostraDividaSaida = tipo === 'saida' && !cartao && Boolean(v.dividas || dividaId || novoEmprestimo || p.aoNovaDivida || faturas.length > 0)
  const mostraGuardado = !cartao && !ehParcela && !dividaId && !novoEmprestimo && v.bancos && p.bancos.length > 0
  const mostraDividaEntrada = tipo === 'entrada' && Boolean(v.dividas || dividaId || novoEmprestimo || p.aoNovaDivida)
  const itensMais = [
    mostraConta && (tipo === 'entrada' ? tx('Entrada fixa') : tx('Conta do mês')),
    mostraDividaSaida && (faturas.length ? tx('Fatura, dívida ou empréstimo') : tx('Dívida ou empréstimo')),
    mostraGuardado && (resgate ? tx('Resgate do guardado') : tx('Dinheiro guardado')),
    mostraDividaEntrada && tx('Dívida ou empréstimo'),
  ].filter((x): x is string => Boolean(x))
  const temMais = itensMais.length > 0
  const preenchidoMais = Boolean(contaEscolhida || (!cartao && (dividaId || novoEmprestimo || fatura)) || bancoGuardado)
  const abertoMais = maisOpcoes || preenchidoMais

  // Palco: entrada ou saída, a categoria em destaque, o valor grande e o que a pessoa escreve (os de sempre, a descrição e a
  // data). No computador fica tudo na coluna da esquerda e as escolhas na da direita; no celular, um embaixo do outro. Os
  // campos daqui pertencem ao formulário pelo atributo form (Enter no valor ou na descrição salva).
  const palco = (
    <div className="palco lf-palco" style={{ '--c': cor } as React.CSSProperties}>
      {ehParcela ? (
        <div className="form-dica fixa" role="status">
          <Icone nome="cartao" tamanho={16} />
          <span>
            {(p.inicial!.parcelas ?? 1) > 1 ? tx('Parcela {0} de {1} da compra', p.inicial!.parcela, p.inicial!.parcelas) : tx('Compra no cartão')}
            {cartaoDaParcela && <> {tx('no')} <b>{cartaoDaParcela.nome}</b></>}{tx('. As outras parcelas não mudam.')}
          </span>
        </div>
      ) : (
        <div className="lf-tipos" role="radiogroup" aria-label={tx('Tipo')}>
          {(['saida', 'entrada'] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={tipo === t} className={`lf-tipo ${tipo === t ? 'ativo' : ''}`}
              style={{ '--c': t === 'entrada' ? COR.entradas : COR.saidas } as React.CSSProperties} onClick={() => mudarTipo(t)}>
              <span className="lf-tipo-icone"><Icone nome={t === 'entrada' ? 'receber' : 'enviar'} tamanho={22} /></span>
              {t === 'entrada' ? tx('Entrada') : tx('Saída')}
            </button>
          ))}
        </div>
      )}
      <span className="palco-bolha" key={catEscolhida?.id ?? tipo} style={{ '--c': catEscolhida?.cor ?? cor } as React.CSSProperties}>
        <span className="palco-anel" aria-hidden="true" />
        {catEscolhida ? <IconeCategoria emoji={catEscolhida.icone} tamanho={46} /> : <Icone nome={tipo === 'entrada' ? 'receber' : 'enviar'} tamanho={42} />}
      </span>
      {catEscolhida && <span className="palco-legenda">{catEscolhida.nome}</span>}
      {moedasDisponiveis.length > 1 && (
        <EscolhaMoeda moedas={moedasDisponiveis} valor={moeda}
          aoMudar={(m) => { setMoeda(m); setCotacao(null); setValor((t) => { const n = parseNumero(t); return n ? paraCampoMoeda(n, m) : t }) }} />
      )}
      <label className="valor-grande" style={{ '--c': cor } as React.CSSProperties}>
        <span>{simbolo(moeda)}</span>
        <input
          ref={campoValor}
          form={idForm}
          autoFocus
          inputMode="decimal"
          placeholder="0,00"
          value={valor}
          onChange={(e) => { setValor(mascarar(e.target.value, casasDaMoeda(moeda))); setErro(null) }}
          aria-label={tx('Valor')}
        />
      </label>
      {estrangeira && (
        <div className="cotacao">
          <CampoCotacao key={moeda} moeda={moeda} principal={principal} taxaDia={p.taxas[moeda]} valor={cotacao} aoMudar={setCotacao} />
          <span className="campo-ajuda">
            {numero && taxa ? <>≈ <b>{fmtValor(numero * taxa)}</b> {tx('na sua moeda.')} </> : null}
            {cotacao ? tx('Cotação que você informou.') : p.taxas[moeda] ? tx('Cotação de hoje; troque se pagou outra.') : tx('Sem cotação automática agora: informe a que você pagou.')}
          </span>
        </div>
      )}
      <div className="lf-topo">
        {atalhos.length > 0 && !descricao.trim() && (
          <div className="lf-sempre">
            <span className="lf-sempre-rotulo">{tx('Os de sempre: toque para repetir')}</span>
            <div className="chips">
              {atalhos.map((x) => (
                <button key={x.descricao} type="button" className="chip" onClick={() => repetir(x)}
                  title={x.varia ? tx('Valor da última vez: {0}', fmtValor(x.valor)) : undefined}>
                  {x.descricao} <small>{fmtValor(x.valor)}</small>
                </button>
              ))}
            </div>
          </div>
        )}
        <label className="campo-ic">
          <Icone nome="lapis" tamanho={18} />
          <CampoSugestoes
            form={idForm}
            valor={descricao}
            aoMudar={aoDigitarDescricao}
            sugestoes={sugestoes}
            placeholder={tipo === 'saida' ? tx('Ex.: iFood, 99, mercado…') : tx('Ex.: salário, Pix de cliente…')}
            rotulo={tx('Descrição')}
          />
        </label>
        {doCostume && descricao.trim() && (
          <p className="lf-costume" role="status">
            <Icone nome="historico" tamanho={14} />
            <span>{doCostume.vezes === 1 ? tx('Como da última vez: {0}', doCostume.resumo.join(' · ')) : tx('Como você costuma lançar: {0}', doCostume.resumo.join(' · '))}</span>
          </p>
        )}
        {comAtalhos && !descricao.trim() && <p className="lf-minimo">{tx('Só o valor é obrigatório. O resto você completa agora ou depois.')}</p>}
        {tipo === 'entrada' && !p.inicial && !p.preset?.divida_id && (p.aoEntradaFixa || p.aoAReceberParcelado) && (
          <div className="form-dica lf-recorrente" role="note">
            <Icone nome="calendario" tamanho={16} />
            <span>
              {p.aoEntradaFixa && <><b>{tx('Vai receber isso todo mês?')}</b> <button type="button" className="link" onClick={p.aoEntradaFixa}>{tx('Cadastrar como entrada fixa')}</button></>}
              {p.aoEntradaFixa && p.aoAReceberParcelado && <br />}
              {p.aoAReceberParcelado && <><b>{tx('Alguém vai te pagar parcelado?')}</b> <button type="button" className="link" onClick={p.aoAReceberParcelado}>{tx('Cadastrar o que te devem')}</button></>}
            </span>
          </div>
        )}
        {dica && (
          <div className="form-dica" role="status">
            <Icone nome="ideia" tamanho={16} />
            <span>{dica.texto}</span>
            <button type="button" className="link" onClick={aceitarDica}>{dica.botao}</button>
          </div>
        )}
        <div className="lf-data">
          {!ehParcela && !cartao && [[hoje, tx('Hoje')], [ontem, tx('Ontem')]].map(([d, nome]) => (
            <button key={d} type="button" className={`chip ${data === d ? 'ativo' : ''}`} onClick={() => setData(d)}>{nome}</button>
          ))}
          <label className="campo-ic">
            <Icone nome="calendario" tamanho={18} />
            <CampoData form={idForm} valor={data} aoMudar={setData} obrigatorio
              rotulo={cartao ? tx('Data da compra') : ehParcela ? tx('Vencimento da parcela') : tx('Data')} />
          </label>
        </div>
        {falaDoKairo && <AvisoDoConsultor fala={falaDoKairo} />}
      </div>
    </div>
  )

  return (
    <Modal titulo={p.inicial ? tx('Editar lançamento') : p.preset?.divida_id ? (p.preset.tipo === 'entrada' ? tx('Receber') : tx('Pagar dívida')) : tx('Novo lançamento')}
      aoFechar={p.aoFechar} tamanho="tela" cor={cor} palco={palco}>
      <form id={idForm} className="form lf-form" onSubmit={(e) => { e.preventDefault(); void salvar(false) }}>
        {p.estorno && p.inicial && <EstornoNoForm estorno={p.estorno} moeda={principal} aoFechar={p.aoFechar} />}
        {!ehParcela && (
          <div className="campo">
            <span className="campo-rotulo"><Icone nome="enviar" tamanho={15} />{tipo === 'saida' ? tx('Como pagou?') : tx('Como recebeu?')} <small>(opcional)</small></span>
            <div className="chips grade" role="group" aria-label={tx('Forma de pagamento')}>
              {formasDoTipo(tipo).filter((f) => !(f.id === 'credito' && p.inicial)).map((f) => (
                <button key={f.id} type="button" className={`chip forma-chip ${forma === f.id ? 'ativo' : ''}`} aria-pressed={forma === f.id}
                  style={{ '--c': f.cor } as React.CSSProperties} onClick={() => escolherForma(f.id)}>
                  <span className="chip-icone"><Icone nome={f.icone} tamanho={20} /></span>{f.nome}
                </button>
              ))}
            </div>
            {forma === 'credito' && !p.inicial && (p.cartoes ? (
              <>
                <div className="chips grade forma-cartoes">
                  {cartoesAtivos.map((c) => (
                    <button key={c.id} type="button" className={`chip ${cartao?.id === c.id ? 'ativo' : ''}`} onClick={() => setCartaoId(c.id)}
                      style={{ '--c': c.cor } as React.CSSProperties}>
                      <BancoIcone nome={c.nome} cor={c.cor} tamanho={34} />{c.nome}
                    </button>
                  ))}
                  {p.aoNovoCartao && <button type="button" className="chip novo" onClick={p.aoNovoCartao}><span className="chip-icone"><Icone nome="mais" tamanho={18} /></span>{tx('+ cartão')}</button>}
                </div>
                {!cartoesAtivos.length && <span className="campo-ajuda">{tx('Você ainda não cadastrou nenhum cartão. Cadastre um para a compra entrar na fatura.')}</span>}
              </>
            ) : p.perfil.modulos.cartoes ? (
              <span className="campo-ajuda">{tx('Cartão de crédito indisponível: falta rodar a migração 8 no Supabase.')}</span>
            ) : (
              <span className="campo-ajuda">
                {tx('Para a compra entrar na fatura, ligue o cartão de crédito.')} <button type="button" className="link" onClick={ligarCartoes}>{tx('Ligar agora')}</button>
              </span>
            ))}
            {cartao && <span className="campo-ajuda">{tx('A compra entra na fatura do {0} e desconta do limite dele na aba Cartões.', cartao.nome)}</span>}
          </div>
        )}
        {cartao && (
          <label className="campo">
            <span className="campo-rotulo">{tx('Em quantas vezes?')}</span>
            <Seletor valor={String(vezes)} aoMudar={(v) => setVezes(Number(v))} rotulo={tx('Em quantas vezes?')}
              opcoes={Array.from({ length: 24 }, (_, i) => i + 1).map((n) => ({ valor: String(n), rotulo: n === 1 ? tx('1x (à vista)') : `${n}x` }))} />
            {depoisDoFechamento && (
              <span className="campo-ajuda aviso-fatura" role="note">
                {tx('A fatura do {0} fecha dia {1}, então essa compra entra na fatura de {2}.', cartao!.nome, cartao!.dia_fechamento, nomeDaFatura(parcelas[0].ano, parcelas[0].mes, Number(data.slice(0, 4))))}
              </span>
            )}
            <span className="campo-ajuda">
              {parcelas.length ? textoParcelamento(parcelas, Number(data.slice(0, 4))) : tx('Informe o valor para ver como as parcelas ficam.')}
            </span>
          </label>
        )}
        {cartao && vezes >= 2 && parcelas.length >= 2 && p.naHoraDeParcelar && (
          <AvisoDoConsultor fala={p.naHoraDeParcelar(parcelas)} />
        )}
        {mostraQuemPaga && (
          <div className="campo">
            <span className="campo-rotulo"><Icone nome="pessoa" tamanho={15} />{tx('Quem paga esta compra?')}</span>
            <div className="chips" role="radiogroup" aria-label={tx('Quem paga esta compra?')}>
              <button type="button" role="radio" aria-checked={!deOutro} className={`chip ${!deOutro ? 'ativo' : ''}`} onClick={() => { setDeOutro(false); setErro(null) }}>{tx('Eu')}</button>
              <button type="button" role="radio" aria-checked={deOutro} className={`chip ${deOutro ? 'ativo' : ''}`} onClick={() => { setDeOutro(true); setErro(null) }}>{tx('Outra pessoa')}</button>
            </div>
            {deOutro && (
              <>
                <input value={pagoPor} onChange={(e) => { setPagoPor(e.target.value); setErro(null) }} maxLength={60} list={`${idForm}-quem`}
                  placeholder={tx('Quem? Ex.: Mãe')} aria-label={tx('Nome de quem paga')} />
                <datalist id={`${idForm}-quem`}>{nomesQuePagam.map((n) => <option key={n} value={n} />)}</datalist>
                <span className="campo-ajuda">
                  {tx('A compra fica na fatura e no limite do cartão, mas não entra nos seus gastos. O dinheiro que essa pessoa te passar não precisa ser lançado como entrada.')}
                  {ehParcela && (p.inicial!.parcelas ?? 1) > 1 && (' ' + tx('Vale para todas as parcelas da compra.'))}
                </span>
              </>
            )}
          </div>
        )}
        {(v.bancos || bancoId) && !cartao && !ehParcela && (
          <EscolhaBanco
            grade
            bancos={p.bancos}
            valor={bancoId}
            aoMudar={(id) => { setBancoId(id); setMexeuBanco(true) }}
            aoNovoBanco={p.aoNovoBanco}
          />
        )}
        <EscolhaCategoria
          key={tipo}
          grade
          tipo={tipo}
          opcoes={opcoesCategoria}
          valor={categoriaId}
          aoMudar={(id) => { setCategoriaId(id); setMexeuCategoria(true) }}
          aoCriar={p.aoNovaCategoria}
        />
        {temMais && !preenchidoMais && (
          <button type="button" className={`lf-mais ${abertoMais ? 'aberto' : ''}`} aria-expanded={abertoMais} onClick={() => setMaisOpcoes(!abertoMais)}>
            <span className="chip-icone"><Icone nome={abertoMais ? 'fechar' : 'mais'} tamanho={16} /></span>
            <span className="lf-mais-texto">
              <b>{abertoMais ? tx('Menos opções') : tx('Mais opções')}</b>
              {!abertoMais && <small>{itensMais.join(' · ')}</small>}
            </span>
          </button>
        )}
        {temMais && abertoMais && (
          // mexeu aqui dentro: fica aberto (escolher "Não" não faz o bloco sumir debaixo do dedo)
          <div className="lf-avancado" onClickCapture={() => setMaisOpcoes(true)}>
            {!cartao && contasDoTipo.length > 0 && (
              <label className="campo">
                <span className="campo-rotulo">{tipo === 'entrada' ? tx('É de uma entrada fixa?') : tx('É de uma conta do mês?')} <small>(opcional)</small></span>
                <Seletor valor={contaEscolhida?.id ?? ''} aoMudar={escolherConta}
                  rotulo={tipo === 'entrada' ? tx('É de uma entrada fixa?') : tx('É de uma conta do mês?')}
                  opcoes={[
                    { valor: '', rotulo: tx('Não') },
                    ...contasDoTipo.map((k) => ({
                      // já lançada neste mês: um lançamento novo vira a parcela do mês seguinte, adiantada
                      valor: k.id, rotulo: k.descricao, desativado: ocupada(k.id) && k.id !== contaId && (Boolean(p.inicial) || !proximoMesEmAberto(k, p.historico, anoData, mesData)),
                      detalhe: ocupada(k.id) ? (p.inicial ? tx('já tem lançamento neste mês') : tx('já tem lançamento neste mês: entra como adiantada')) : undefined,
                    })),
                  ]} />
                {contaEscolhida && adiantarPara && (
                  <span className="campo-ajuda">
                    {tipo === 'entrada'
                      ? tx('{0} já foi recebida neste mês. Este valor fica como a de {1}, recebida adiantada: ele conta neste mês e {1} já aparece como recebida.', contaEscolhida.descricao, mesEAno(adiantarPara.ano, adiantarPara.mes))
                      : tx('{0} já foi paga neste mês. Este valor fica como a de {1}, paga adiantada: ele conta neste mês e {1} já aparece como paga.', contaEscolhida.descricao, mesEAno(adiantarPara.ano, adiantarPara.mes))}
                  </span>
                )}
                {contaEscolhida && !adiantarPara && (
                  <span className="campo-ajuda">
                    {tx('{0} fica como {1} neste mês, sem precisar tocar em “', contaEscolhida.descricao, tipo === 'entrada' ? tx('recebida') : tx('paga'))}{tipo === 'entrada' ? tx('Recebi') : tx('Paguei')}”.
                    {!ini.conta_fixa_id && (' ' + tx('Depois o app procura os parecidos dos outros meses.'))}
                  </span>
                )}
              </label>
            )}
            {tipo === 'saida' && !cartao && (
              <>
                {(v.dividas || dividaId || novoEmprestimo || p.aoNovaDivida || faturas.length > 0) && (
                  <label className="campo">
                    <span className="campo-rotulo">{tx('Isso paga ou empresta para alguém?')} <small>(opcional)</small></span>
                    <Seletor valor={fatura ? `fatura:${fatura}` : novoEmprestimo ? NOVO : [...devo, ...jaEmprestei].some((d) => d.id === dividaId) ? dividaId : ''}
                      rotulo={tx('Isso paga ou empresta para alguém?')}
                      aoMudar={(id) => {
                        if (id.startsWith('fatura:')) { setFatura(id.slice(7)); setNovoEmprestimo(false); setDividaId(''); return }
                        setFatura('')
                        setNovoEmprestimo(id === NOVO)
                        if (id === NOVO) { setDividaId(''); setMexeuDivida(true) } else if (jaEmprestei.some((d) => d.id === id)) { setDividaId(id); setMexeuDivida(true) } else escolherDivida(id)
                      }}
                      opcoes={[
                        { valor: '', rotulo: tx('Nenhuma (só entra como gasto)') },
                        ...(p.aoNovaDivida ? [{ valor: NOVO, rotulo: tx('Emprestei para alguém (criar o que me devem)') }] : []),
                        ...faturas.map((x) => ({
                          valor: `fatura:${x.chave}`,
                          rotulo: `${tx('Fatura de {0} do {1}', nomeDaFatura(x.f.ano, x.f.mes), x.cartao.nome)} · ${tx('vence {0}', fmtDataCurta(x.f.vencimento))} · ${tx('falta {0}', fmtValor(x.f.falta))}`,
                          grupo: tx('Estou pagando a fatura do cartão'),
                        })),
                        ...devo.map((d) => ({ valor: d.id, rotulo: nomeComParcela(d), grupo: tx('Estou pagando uma dívida (ela diminui)') })),
                        ...jaEmprestei.map((d) => ({
                          valor: d.id, rotulo: `${d.descricao}${d.pessoa && !d.descricao.includes(d.pessoa) ? ` · ${d.pessoa}` : ''}`,
                          grupo: tx('Emprestei mais para quem já me devia (o que falta receber aumenta)'),
                        })),
                      ]} />
                    {fatura && <span className="campo-ajuda">{tx('Ao salvar, isto vira o pagamento desta fatura, igual ao da aba Cartões. Não entra como gasto de novo: as compras do cartão já contam.')}</span>}
                    {dividaId && devo.some((d) => d.id === dividaId) && <span className="campo-ajuda">{tx('A dívida diminui sozinha com este pagamento.')}</span>}
                    {dividaId && jaEmprestei.some((d) => d.id === dividaId) && <span className="campo-ajuda">{tx('O que falta receber aumenta sozinho com este dinheiro que você emprestou.')}</span>}
                    {novoEmprestimo && (
                      <>
                        <input type="text" value={quemEmprestou} onChange={(e) => setQuemEmprestou(e.target.value)} maxLength={60}
                          placeholder={tx('Para quem? Ex.: Rafael')} aria-label={tx('Para quem você emprestou?')} autoFocus />
                        <span className="campo-ajuda">{tx('Aparece na aba Dívidas, em “Me devem”. Quando a pessoa devolver, lance uma entrada e escolha esta dívida.')}</span>
                      </>
                    )}
                  </label>
                )}
              </>
            )}
            {mostraGuardado && (
              <div className="campo lf-guardado">
                <span className="campo-rotulo"><Icone nome="cofre" tamanho={15} />{resgate ? tx('Veio do dinheiro guardado?') : tx('Foi guardar dinheiro?')} <small>(opcional)</small></span>
                <Seletor valor={bancoGuardado?.id ?? ''} rotulo={resgate ? tx('Veio do dinheiro guardado?') : tx('Foi guardar dinheiro?')}
                  aoMudar={(id) => { setGuardadoBanco(id); setMexeuGuardado(true); if (guardadoTipo.startsWith('cx-')) setGuardadoTipo('caixinha') }}
                  opcoes={[
                    { valor: '', rotulo: resgate ? tx('Não, é dinheiro que entrou') : tx('Não, foi um gasto') },
                    ...p.bancos.map((b) => ({ valor: b.id, rotulo: resgate ? tx('Resgatei de {0}', b.nome) : tx('Guardei em {0}', b.nome), cor: b.cor })),
                  ]} />
                {bancoGuardado && (
                  <>
                    <Segmentado rotulo={resgate ? tx('De onde saiu') : tx('Onde fica')} valor={guardadoTipo} aoMudar={(t) => { setGuardadoTipo(t); setMexeuGuardado(true) }}
                      opcoes={[...new Set([...lugaresDoBanco(bancoGuardado), guardadoTipo])].map((t) => ({ id: t, nome: t === 'caixinha' && !bancoGuardado.cofres?.caixinha?.nome ? tx('Porquinho (caixinha)') : nomeDoLugar(t, bancoGuardado.cofres?.[t]) }))} />
                    <span className="campo-ajuda">
                      {resgate ? tx('Não conta como entrada: o dinheiro só voltou para a conta.') : tx('Não conta como gasto: o dinheiro só mudou de lugar.')}
                      {!bancoOrigem && (' ' + (resgate ? tx('Escolha em qual banco o dinheiro caiu para o app somar lá também.') : tx('Escolha de qual banco saiu para o app tirar de lá também.')))}
                    </span>
                    {p.saldoDoMes && (mesChegou ? (
                      <>
                        <label className="lf-acertar">
                          <input type="checkbox" checked={acertarSaldos} onChange={(e) => setAcertarSaldos(e.target.checked)} />
                          <span>{tx('Acertar os saldos sozinho')}</span>
                        </label>
                        {previa && (
                          <ul className="lf-previa" aria-label={tx('Como ficam os saldos')}>
                            {previa.efeitos.map((e) => {
                              const b = p.bancos.find((x) => x.id === e.banco)
                              return (
                                <li key={`${e.banco}-${e.tipo}`}>
                                  <b>{b?.nome}</b> · {lugarNaFrase(e.tipo, b?.cofres?.[e.tipo])}: {fmtValor(saldoDe(previa.antes, e.banco, e.tipo))} → <b>{fmtValor(saldoDe(previa.depois, e.banco, e.tipo))}</b>
                                </li>
                              )
                            })}
                            {cartaoDoLimite && (
                              <li className="lf-previa-limite">
                                {(() => {
                                  const [de, para] = [previa.antes, previa.depois].map((x) => fmtValor(garantidoDo(cartaoDoLimite, saldoDe(x, bancoGuardado.id, 'caixinha'))))
                                  return resgate
                                    ? tx('O limite garantido do cartão {0} cai de {1} para {2}.', cartaoDoLimite.nome, de, para)
                                    : tx('O limite garantido do cartão {0} sobe de {1} para {2}.', cartaoDoLimite.nome, de, para)
                                })()}
                              </li>
                            )}
                          </ul>
                        )}
                        {acertarSaldos && <span className="campo-ajuda">{tx('Se apagar ou mudar este lançamento, o saldo volta sozinho. Se você já digitou o saldo novo à mão, desligue acima para não somar duas vezes.')}</span>}
                      </>
                    ) : (
                      <span className="campo-ajuda">{tx('Este mês ainda não chegou: o app só registra e não mexe nos saldos.')}</span>
                    ))}
                  </>
                )}
              </div>
            )}
            {tipo === 'entrada' && (v.dividas || dividaId || novoEmprestimo || p.aoNovaDivida) && (
              <label className="campo">
                <span className="campo-rotulo">{tx('Isso tem a ver com uma dívida?')} <small>(opcional)</small></span>
                <Seletor valor={novoEmprestimo ? NOVO : [...aReceber, ...emprestimos].some((d) => d.id === dividaId) ? dividaId : ''}
                  rotulo={tx('Isso tem a ver com uma dívida?')}
                  aoMudar={(v) => {
                    const novo = v === NOVO
                    setNovoEmprestimo(novo)
                    setDividaId(novo ? '' : v)
                    setMexeuDivida(true)
                  }}
                  opcoes={[
                    { valor: '', rotulo: tx('Não') },
                    ...(p.aoNovaDivida ? [{ valor: NOVO, rotulo: tx('Peguei emprestado de alguém (criar dívida)') }] : []),
                    ...emprestimos.map((d) => ({
                      valor: d.id, rotulo: `${d.descricao}${d.pessoa && !d.descricao.includes(d.pessoa) ? ` · ${d.pessoa}` : ''}`,
                      grupo: tx('Peguei emprestado (a dívida aumenta)'),
                    })),
                    ...aReceber.map((d) => ({ valor: d.id, rotulo: nomeComParcela(d), grupo: tx('Recebi de quem me devia (o que falta receber diminui)') })),
                  ]} />
                {dividaId && aReceber.some((d) => d.id === dividaId) && <span className="campo-ajuda">{tx('O que falta receber diminui sozinho com esta entrada.')}</span>}
                {dividaId && emprestimos.some((d) => d.id === dividaId) && <span className="campo-ajuda">{tx('A dívida aumenta sozinha com este dinheiro que você pegou.')}</span>}
                {novoEmprestimo && (
                  <>
                    <input type="text" value={quemEmprestou} onChange={(e) => setQuemEmprestou(e.target.value)} maxLength={60}
                      placeholder={tx('Quem emprestou? Ex.: Matheus')} aria-label={tx('Quem emprestou?')} autoFocus />
                    <span className="campo-ajuda">{tx('A dívida aparece na aba Dívidas com este valor. Quando devolver, lance uma saída e escolha esta dívida.')}</span>
                  </>
                )}
              </label>
            )}
          </div>
        )}
        {inicioLigada && !cartao && data < inicioLigada && (
          <div className="form-dica fixa" role="status">
            <Icone nome="calendario" tamanho={16} />
            <span>
              {tx('Esta dívida começou em {0}, depois da data deste lançamento. Ele não conta no gráfico.', fmtDataLonga(inicioLigada))}
              {p.aoMoverInicioDivida && (
                <> <button type="button" className="link" onClick={async () => { const e = await p.aoMoverInicioDivida!(dividaId, data); if (e) setErro(e) }}>{tx('Começar a dívida em {0}', fmtDataLonga(data))}</button></>
              )}
            </span>
          </div>
        )}
        {inicioLigada && !cartao && saldoLigado && saldoLigado !== inicioLigada && data <= saldoLigado && data >= inicioLigada && (
          <div className="form-dica fixa" role="status">
            <Icone nome="calendario" tamanho={16} />
            <span>{tx('Esta dívida teve o saldo informado em {0}, depois da data deste lançamento. O saldo desde lá já considera o que foi pago antes, então este lançamento não muda o que falta.', fmtDataLonga(saldoLigado))}</span>
          </div>
        )}
        {erro && <p className="form-erro">{erro}</p>}
        {salvos > 0 && !erro && <p className="form-ok">{tx('{0} lançamento{1} salvo{2}. Pode lançar o próximo.', salvos, salvos > 1 ? 's' : '', salvos > 1 ? 's' : '')}</p>}
        <div className="form-acoes">
          {p.inicial && p.aoExcluir && (
            <button
              type="button"
              className="btn perigo"
              onClick={async () => {
                if (!(await confirmar(ehParcela ? tx('Excluir só esta parcela? As outras continuam.') : tx('Excluir este lançamento?'), { botao: tx('Excluir'), perigo: true }))) return
                p.aoExcluir!(p.inicial!.id); p.aoFechar()
              }}
            >
              <Icone nome="lixeira" tamanho={16} />{ehParcela && (p.inicial.parcelas ?? 1) > 1 ? tx('Excluir só esta parcela') : tx('Excluir')}
            </button>
          )}
          {ehParcela && (p.inicial!.parcelas ?? 1) > 1 && p.aoExcluirCompra && (
            <button
              type="button"
              className="btn perigo"
              onClick={async () => {
                if (!(await confirmar(tx('Excluir a compra inteira "{0}"? Todas as parcelas serão apagadas.', p.inicial!.descricao), { botao: tx('Excluir'), perigo: true }))) return
                p.aoExcluirCompra!(p.inicial!.compra_id!); p.aoFechar()
              }}
            >
              {tx('Excluir a compra inteira')}
            </button>
          )}
          <span className="espaco" />
          {!p.inicial && !p.preset && <button type="button" className="btn" disabled={salvando} onClick={() => void salvar(true)}><Icone nome="mais" tamanho={16} />{tx('Salvar e lançar outro')}</button>}
          <button type="submit" className="btn primario" disabled={salvando || estornadaInteira}><Icone nome="check" tamanho={17} />{tx('Salvar')}</button>
        </div>
      </form>
    </Modal>
  )
}

/**
 * "Foi estornada": o banco devolveu a compra (ou o gasto), inteira ou em parte. Abre um quadro com quanto voltou (já
 * preenchido com tudo) e o dia. Estornada, mostra quanto voltou e "Desfazer estorno". Compra no cartão: vale para a compra
 * inteira; em parcelada, cada parcela devolve a sua parte (`lib/estorno.ts`).
 */
function EstornoNoForm({ estorno, moeda, aoFechar }: { estorno: NonNullable<FormLancProps['estorno']>; moeda: string; aoFechar: () => void }) {
  const { antes, voltou } = totaisDoEstorno(estorno.partes)
  const ja = estorno.partes.some(foiEstornado)
  const quando = estorno.partes.find(foiEstornado)?.estornado_em ?? null
  const parcelas = estorno.partes.length
  const [aberto, setAberto] = useState(false)
  const [quanto, setQuanto] = useState(paraCampoMoeda(antes, moeda))
  const [dia, setDia] = useState(hojeLocal())
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const fazer = async (acao: () => Promise<boolean>) => {
    setSalvando(true)
    const ok = await acao()
    setSalvando(false)
    if (ok) aoFechar()
    else setErro(tx('Não deu certo. Tente de novo.'))
  }

  if (ja) {
    const inteira = voltou >= antes - 0.005
    return (
      <div className="lf-estorno feito" role="status">
        <Icone nome="desfazer" tamanho={18} />
        <span>
          <b>{inteira ? tx('Estornada') : tx('Estorno de parte')}</b>
          <small>
            {quando ? tx('Em {0} voltaram {1} de {2}.', fmtDataLonga(quando), fmtValor(voltou), fmtValor(antes)) : tx('Voltaram {0} de {1}.', fmtValor(voltou), fmtValor(antes))}
            {' '}{inteira ? tx('Ela não conta mais nos gastos, na fatura nem no limite.') : tx('Só o resto ({0}) conta nos gastos.', fmtValor(Math.round((antes - voltou) * 100) / 100))}
          </small>
          {erro && <small className="lf-estorno-erro">{erro}</small>}
        </span>
        <button type="button" className="btn" disabled={salvando} onClick={async () => {
          if (!(await confirmar(tx('Desfazer o estorno? A compra volta a contar com {0}.', fmtValor(antes)), { botao: tx('Desfazer estorno') }))) return
          void fazer(estorno.aoDesfazer)
        }}>{tx('Desfazer estorno')}</button>
      </div>
    )
  }

  if (!aberto) {
    return (
      <button type="button" className="lf-estorno-abrir" onClick={() => setAberto(true)}>
        <Icone nome="desfazer" tamanho={16} />
        <span>{tx('Foi estornada')}<small>{tx('O banco devolveu o dinheiro desta compra, inteiro ou em parte')}</small></span>
        <Icone nome="dir" tamanho={15} />
      </button>
    )
  }

  const confirmarEstorno = () => {
    const q = parseNumero(quanto)
    if (q == null || q <= 0) return setErro(tx('Escreva quanto voltou.'))
    if (q > antes + 0.005) return setErro(tx('O estorno não pode passar do valor da compra ({0}).', fmtValor(antes)))
    if (!dia) return setErro(tx('Escolha o dia do estorno.'))
    void fazer(() => estorno.aoEstornar(q, dia))
  }
  return (
    <section className="lf-estorno" aria-label={tx('Estorno')}>
      <h3><Icone nome="desfazer" tamanho={17} /> {tx('Foi estornada')}</h3>
      <div className="form-linha">
        <label className="campo">
          <span className="campo-rotulo">{tx('Quanto voltou?')}</span>
          <input inputMode="decimal" value={quanto} autoFocus onChange={(e) => { setQuanto(mascarar(e.target.value, casasDaMoeda(moeda))); setErro(null) }} />
        </label>
        <label className="campo">
          <span className="campo-rotulo">{tx('Dia do estorno')}</span>
          <CampoData valor={dia} aoMudar={setDia} rotulo={tx('Dia do estorno')} obrigatorio />
        </label>
      </div>
      <div className="chips">
        <button type="button" className={`chip ${parseNumero(quanto) === antes ? 'ativo' : ''}`} onClick={() => setQuanto(paraCampoMoeda(antes, moeda))}>{tx('Tudo ({0})', fmtValor(antes))}</button>
        <button type="button" className={`chip ${parseNumero(quanto) === Math.round(antes * 50) / 100 ? 'ativo' : ''}`} onClick={() => setQuanto(paraCampoMoeda(Math.round(antes * 50) / 100, moeda))}>{tx('Metade')}</button>
      </div>
      <p className="campo-ajuda">
        {parcelas > 1
          ? tx('Vale para a compra inteira ({0} parcelas): cada parcela devolve a sua parte. O que voltou sai da fatura, do limite e dos gastos; ela continua na lista, riscada.', parcelas)
          : tx('O que voltou sai dos gastos (e da fatura e do limite, se foi no cartão). O lançamento continua na lista, riscado.')}
      </p>
      {erro && <p className="form-erro">{erro}</p>}
      <div className="lf-estorno-acoes">
        <button type="button" className="btn" onClick={() => { setAberto(false); setErro(null) }}>{tx('Cancelar')}</button>
        <span className="espaco" />
        <button type="button" className="btn primario" disabled={salvando} onClick={confirmarEstorno}>
          <Icone nome="check" tamanho={16} />{salvando ? tx('Salvando…') : tx('Marcar como estornada')}
        </button>
      </div>
    </section>
  )
}

/** Divide um valor em N partes na menor unidade da moeda (centavos, ou inteiros no iene), a diferença vai na primeira. */
function dividirNaMoeda(valor: number, n: number, casas: number): number[] {
  const f = 10 ** casas
  const total = Math.round(valor * f)
  const base = Math.floor(total / n)
  const resto = total - base * n
  return Array.from({ length: n }, (_, i) => (i === 0 ? base + resto : base) / f)
}

interface FormDividaProps {
  ano: number
  mes: number
  /** Ao editar: a dívida e como ela está no mês aberto. */
  situacao?: SituacaoDivida
  /** Dívida nova: de que lado começa ("devo" ou "me devem"). */
  sentidoInicial?: 'devo' | 'me_devem'
  /** Migração 10 pendente: sem "me devem", pessoa e vencimento. */
  semExtras?: boolean
  /** Para oferecer as moedas que a pessoa usa. */
  perfil: Perfil
  /** Migração 14 pendente: dívida só na moeda principal. */
  semMoeda?: boolean
  /**
   * Juros por mês (migração 19). O campo só aparece com `false`: passe `dividasSemJuros` de `useDados`. Sem passar (ou com a
   * migração pendente), o campo some e a dívida é gravada sem a coluna.
   */
  semJuros?: boolean
  /** Juros de atraso (migração 22). A seção "Se atrasar" só aparece com `false`: passe `dividasSemAtraso` de `useDados`. */
  semAtraso?: boolean
  /**
   * Juros por dia e valor recebido (migração 36): "Sei quanto recebi", "% ao dia" e "R$ por dia" só aparecem com `false`:
   * passe `dividasSemCusto` de `useDados`.
   */
  semCusto?: boolean
  aoCriar: (d: NovaDivida & { saldo: number; data: string; marcoInicial?: { data: string; saldo: number } }) => unknown
  aoEditar: (id: string, patch: Partial<Divida>) => void
  aoNovoSaldo: (id: string, data: string, saldo: number) => void
  /** Muda o valor total da dívida (a diferença vale para o que falta também). */
  aoMudarValor?: (id: string, delta: number) => void
  /** Muda o dia em que a dívida começou; devolve o motivo quando não pode. */
  aoMoverInicio?: (id: string, data: string) => Promise<string | null>
  /** Pagamentos já lançados (de todos os anos), para avisar dos que ficam antes do início. */
  pagamentos?: Pagamento[]
  aoExcluir: (id: string) => void
  aoFechar: () => void
  /** Aberto por "Definir parcela": começa no modo parcelado, com o cursor no valor da parcela. */
  definirParcela?: boolean
  /** O consultor na hora de criar uma dívida sua (lib/naHora.ts): a parcela, quantas e o vencimento da primeira. */
  naHora?: (parcela: number | null, parcelas: number | null, primeira: string | null) => FalaNaHora | null
}

/** Quantidade de parcelas digitada: inteiro de 1 a 600, ou null. */
const inteiro = (t: string) => {
  const n = Number(t.trim())
  return Number.isInteger(n) && n >= 1 && n <= 600 ? n : null
}

/**
 * Dívida do jeito que a pessoa pensa, dos dois lados ("eu devo" e "me devem"): com quem, é parcelado?, quanto e quando
 * vence a próxima. Parcelada, pede o valor da parcela e quantas faltam (e, se souber, de quantas); sem parcela fixa,
 * pede quanto falta e, se houver, a data combinada. O vencimento da próxima monta o calendário de parcelas.
 */
export function FormDivida({ ano, mes, situacao, sentidoInicial, semExtras, perfil, semMoeda, semJuros, semAtraso, semCusto, aoCriar, aoEditar, aoNovoSaldo, aoMudarValor, aoMoverInicio, pagamentos, aoExcluir, aoFechar, definirParcela, naHora }: FormDividaProps) {
  // a dívida como foi cadastrada (parcela na moeda dela); `situacao.divida` já vem convertida para a moeda principal
  const d = situacao?.original
  const moedaInicial = d?.moeda || perfil.moeda
  const [moeda, setMoeda] = useState(moedaInicial)
  const moedas = moedasUsaveis(perfil, d?.moeda)
  const atuais = situacao ? parcelasDe(situacao) : null
  const [hoje] = useState(() => hojeLocal())
  const cal = situacao ? calendarioDe(situacao, hoje) : null
  const [sentido, setSentido] = useState<'devo' | 'me_devem'>(d?.sentido ?? sentidoInicial ?? 'devo')
  const [descricao, setDescricao] = useState(d?.descricao ?? '')
  const [pessoa, setPessoa] = useState(d?.pessoa ?? '')
  // Juros do empréstimo: sem juros (ou não sabe), "sei quanto recebi" (migração 36: os juros já estão no valor a devolver)
  // ou "sei a taxa" (juros por mês, migração 19, como a pessoa digita: "2,5")
  const [modoJuros, setModoJuros] = useState<'nao' | 'recebi' | 'taxa'>(d?.valor_recebido != null ? 'recebi' : d?.juros_mes != null ? 'taxa' : 'nao')
  const [juros, setJuros] = useState(d?.juros_mes != null ? fmtTaxa(d.juros_mes) : '')
  const [recebido, setRecebido] = useState(d?.valor_recebido != null ? paraCampoMoeda(d.valor_recebido, moedaInicial) : '')
  // Se atrasar (migração 22): nada muda, ou a dívida cresce sozinha enquanto está atrasada (% ao mês, % ao dia ou R$ por dia)
  const temRegra = Boolean(d && temJurosDeAtraso(d))
  const [atrasoModo, setAtrasoModo] = useState<'nao' | 'sim'>(temRegra ? 'sim' : 'nao')
  const [atrasoUnidade, setAtrasoUnidade] = useState<'mes' | 'dia' | 'reais'>((d?.atraso_reais_dia ?? 0) > 0 ? 'reais' : d?.atraso_periodo === 'dia' ? 'dia' : 'mes')
  const [atrasoJuros, setAtrasoJuros] = useState((d?.atraso_reais_dia ?? 0) > 0 ? paraCampoMoeda(d!.atraso_reais_dia!, moedaInicial)
    : temRegra && (d?.atraso_juros_mes ?? 0) > 0 ? fmtTaxa(d!.atraso_juros_mes!) : '')
  const [atrasoMulta, setAtrasoMulta] = useState(temRegra && (d?.atraso_multa ?? 0) > 0 ? fmtTaxa(d!.atraso_multa!) : '')
  const [atrasoTipo, setAtrasoTipo] = useState<'simples' | 'composto'>(d?.atraso_tipo ?? 'simples')
  const [atrasoBase, setAtrasoBase] = useState<'parcela' | 'saldo'>(d?.atraso_base ?? 'parcela')
  const [conferido, setConferido] = useState(d?.conferido_em ?? hoje)
  // como cresce, sobre o quê e desde quando: o padrão serve quase sempre, então fica fechado
  const [avancado, setAvancado] = useState(false)
  const [parcelado, setParcelado] = useState<'sim' | 'nao'>(d && !d.valor_parcela && !definirParcela ? 'nao' : 'sim')
  const [parcela, setParcela] = useState(d?.valor_parcela ? paraCampoMoeda(d.valor_parcela, moedaInicial) : '')
  const [faltam, setFaltam] = useState('')
  const [total, setTotal] = useState('')
  // editando, o campo já abre com o valor de hoje (e não só como sugestão apagada): é só mexer nele
  const [saldo, setSaldo] = useState(() => (situacao ? paraCampoMoeda(nativoDiv(situacao, situacao.restante), situacao.original.moeda || perfil.moeda) : ''))
  const saldoAtual = situacao ? nativoDiv(situacao, situacao.restante) : null
  // valor total da dívida (o que ela era no começo): editável sem mexer no que já foi pago
  const totalAtual = situacao ? nativoDiv(situacao, situacao.saldoInicial) : null
  const [valorTotal, setValorTotal] = useState(() => (totalAtual !== null ? paraCampoMoeda(totalAtual, moedaInicial) : ''))
  const [mexeuSaldo, setMexeuSaldo] = useState(false)
  // Quando a dívida começou: o saldo mais antigo dela. Ao criar, abre no mês aberto; só vale a mudança se a pessoa mexer.
  const [comecou, setComecou] = useState(situacao?.inicioEm ?? dataPadrao(ano, mes))
  const [mexeuComecou, setMexeuComecou] = useState(false)
  // dívida nova que a pessoa já vinha pagando fora do app: quanto falta hoje
  const [faltaHoje, setFaltaHoje] = useState('')
  // vencimento da próxima parcela em aberto (ou a data combinada, sem parcela fixa)
  const [proxima, setProxima] = useState(cal?.proxima?.vencimento ?? (d ? '' : somaMesesData(hoje, 1)))
  const [data, setData] = useState(dataPadrao(ano, mes))
  const [erro, setErro] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const recebe = sentido === 'me_devem'
  // trava contra clique ou Enter duplo enquanto espera a rede (mover o início da dívida)
  const trava = useRef(false)
  const [salvando, setSalvando] = useState(false)

  const vp = parseNumero(parcela)
  const comJuros = semJuros === false && !recebe
  const jurosNum = juros.trim() ? parseNumero(juros.replace('%', '')) : null
  const jurosValidos = jurosNum !== null && jurosNum >= 0 && jurosNum <= 100
  const comCusto = semCusto === false
  const comAtraso = semAtraso === false && !recebe
  const emReais = atrasoUnidade === 'reais'
  const atrasoNum = atrasoJuros.trim() ? parseNumero(atrasoJuros.replace('%', '')) : null
  const multaNum = atrasoMulta.trim() ? parseNumero(atrasoMulta.replace('%', '')) : 0
  const atrasoValido = atrasoNum !== null && atrasoNum > 0 && (emReais ? !valorGrandeDemais(atrasoNum) : atrasoNum <= 100)
  const multaValida = multaNum !== null && multaNum >= 0 && multaNum <= 100
  const recebidoNum = recebido.trim() ? parseNumero(recebido) : null
  const nFaltam = inteiro(faltam)
  const nTotal = inteiro(total)
  // Prévia do que vai ficar: "falta R$ 3.600 (12 × R$ 300) · última em out de 2027"
  const n = nFaltam ?? atuais?.faltam
  const previa = parcelado === 'sim' && vp && vp > 0 && n
    ? (() => {
        const ultima = proxima ? somaMesesData(proxima, n - 1) : null
        const t = ano * 12 + (mes - 1) + n
        const [ua, um] = ultima ? ultima.split('-').map(Number) : [Math.floor(t / 12), (t % 12) + 1]
        return recebe
          ? tx('Falta receber {0} ({1} × {2}) · última parcela em {3}', fmtMoeda(vp * n, moeda), n, fmtMoeda(vp, moeda), fmtMesAno(ua, um))
          : tx('Falta pagar {0} ({1} × {2}) · última parcela em {3}', fmtMoeda(vp * n, moeda), n, fmtMoeda(vp, moeda), fmtMesAno(ua, um))
      })()
    : null

  // Juros já combinados: quanto vai devolver (parcelas × total delas, ou o valor total) contra o que recebeu
  const totalDeParcelasJuros = nTotal ?? (d ? d.total_parcelas ?? atuais?.total ?? null : nFaltam)
  const totalUmaVez = d ? (valorTotal.trim() ? parseNumero(valorTotal) : totalAtual) : parseNumero(saldo)
  const embutido = modoJuros === 'recebi' && recebidoNum
    ? jurosEmbutidos(recebidoNum, parcelado === 'sim'
      ? { parcela: vp ?? 0, parcelas: totalDeParcelasJuros ?? 0 }
      : { total: totalUmaVez ?? 0, dias: proxima && comecou && proxima > comecou ? diasEntre(comecou, proxima) : null })
    : null
  // o exemplo do atraso: R$ 100 atrasados há 1 mês (taxa ao mês) ou 10 dias (por dia)
  const exemploAtraso = atrasoModo === 'sim' && atrasoValido ? (() => {
    const dias = atrasoUnidade === 'mes' ? 30 : 10
    const base = 100
    const cresce = crescimentoPorDias(base, dias, {
      taxa: emReais ? 0 : atrasoNum!, periodo: atrasoUnidade === 'mes' ? 'mes' : 'dia', composto: !emReais && atrasoTipo === 'composto', reaisDia: emReais ? atrasoNum! : 0,
    }) + (multaValida ? (base * (multaNum ?? 0)) / 100 : 0)
    return dias === 30
      ? tx('Exemplo: {0} atrasados há 1 mês viram {1}.', fmtMoeda(base, moeda), fmtMoeda(base + cresce, moeda))
      : tx('Exemplo: {0} atrasados há {1} dias viram {2}.', fmtMoeda(base, moeda), dias, fmtMoeda(base + cresce, moeda))
  })() : null

  const corDivida = recebe ? COR.entradas : COR.divida
  const faltaNoPalco = parcelado === 'sim'
    ? (vp && n ? vp * n : 0)
    : parseNumero(saldo) ?? (d ? nativoDiv(situacao!, situacao!.restante) : 0)

  const salvar = async () => {
    if (trava.current) return
    trava.current = true
    setSalvando(true)
    try { await gravar() } finally { trava.current = false; setSalvando(false) }
  }

  // Valida tudo primeiro e só depois grava: uma validação que falha no meio não pode deixar metade da edição salva.
  const gravar = async () => {
    if (!descricao.trim()) return setErro(recebe ? tx('Dê um nome (ex.: computador que vendi).') : tx('Dê um nome para a dívida.'))
    if (comJuros && modoJuros === 'taxa' && !jurosValidos) return setErro(tx('Digite os juros por mês de 0 a 100 (ex.: 2,5), ou escolha "Sem juros".'))
    if (comCusto && modoJuros === 'recebi' && (recebidoNum === null || recebidoNum <= 0 || valorGrandeDemais(recebidoNum))) {
      return setErro(recebe ? tx('Digite quanto você emprestou.') : tx('Digite quanto você recebeu.'))
    }
    const atrasoLigado = comAtraso && atrasoModo === 'sim'
    if (atrasoLigado && !atrasoValido) {
      return setErro(emReais ? tx('Digite quanto é cobrado por dia de atraso.') : atrasoUnidade === 'dia'
        ? tx('Digite os juros do atraso por dia, de 0 a 100 (ex.: 5).') : tx('Digite os juros do atraso por mês, de 0 a 100 (ex.: 13).'))
    }
    if (atrasoLigado && !multaValida) return setErro(tx('Digite a multa de 0 a 100 (ex.: 2), ou deixe em branco.'))
    if (atrasoLigado && (!conferido || !dataPlausivel(conferido))) return setErro(tx('Escolha desde quando os juros do atraso contam (em Ajustes avançados).'))
    // sem a migração 22 (ou 36) as colunas nem entram; "Nada muda" (ou "me devem") faz a dívida parar de crescer sozinha
    const atraso = semAtraso === false
      ? (atrasoLigado
        ? {
            atraso_juros_mes: emReais ? 0 : atrasoNum, atraso_multa: multaNum ?? 0, atraso_tipo: emReais ? 'simples' as const : atrasoTipo,
            atraso_base: atrasoBase, conferido_em: conferido,
            ...(comCusto ? { atraso_periodo: atrasoUnidade === 'mes' ? 'mes' as const : 'dia' as const, atraso_reais_dia: emReais ? atrasoNum : null } : {}),
          }
        : { atraso_juros_mes: null, ...(comCusto ? { atraso_reais_dia: null } : {}) })
      : {}
    // os juros por mês valem para os conselhos: digitados ("sei a taxa") ou tirados do que recebeu (o banco aceita até 100)
    const jurosDoContrato = modoJuros === 'taxa' && jurosValidos ? jurosNum
      : modoJuros === 'recebi' && embutido?.aoMes != null ? Math.min(100, embutido.aoMes) : null
    const extras = {
      sentido, pessoa: pessoa.trim() || null,
      ...(semJuros === false ? { juros_mes: comJuros ? jurosDoContrato : null } : {}),
      ...(comCusto ? { valor_recebido: modoJuros === 'recebi' && recebidoNum ? recebidoNum : null } : {}),
      ...atraso,
    }
    if (!comecou) return setErro(tx('Escolha quando a dívida começou.'))
    if (!dataPlausivel(comecou) || (proxima && !dataPlausivel(proxima)) || (d && !dataPlausivel(data))) return setErro(erroDataFora())
    // muda o dia em que a dívida começou; chamado só depois das validações do caminho escolhido
    const moverInicio = async () => (d && situacao?.inicioEm && comecou !== situacao.inicioEm ? (await aoMoverInicio?.(d.id, comecou)) ?? null : null)
    if (parcelado === 'sim') {
      if (!vp || vp <= 0) return setErro(tx('Digite o valor da parcela.'))
      if (faltam.trim() && !nFaltam) return setErro(tx('Digite quantas parcelas faltam (um número inteiro).'))
      if (!d && !nFaltam) return setErro(tx('Digite quantas parcelas faltam.'))
      if (total.trim() && (!nTotal || (nFaltam && nTotal < nFaltam))) return setErro(tx('O total de parcelas não pode ser menor que as que faltam.'))
      const nf = nFaltam ?? atuais?.faltam ?? 0
      const totalN = nTotal ?? (d ? d.total_parcelas ?? atuais?.total ?? nf : nf)
      if (valorGrandeDemais(vp) || valorGrandeDemais(vp * Math.max(nf, totalN))) return setErro(erroValorGrande())
      // Com o total, registra o valor de quando a dívida começou: é isso que mostra "parcela 4 de 12".
      const inicio = proxima ? inicioPelaProxima(proxima, totalN - nf) : d?.inicio ?? null
      // Dívida nova com a 1ª parcela no passado: ela começou naquele mês (e não hoje), senão os pagamentos antigos não contam.
      const origem = !d && mexeuComecou ? comecou : !d && inicio && inicio < data ? `${inicio.slice(0, 7)}-01` : null
      const marcoInicial = nTotal && nTotal > nf ? { data: origem ?? mesesAntes(data, nTotal - nf), saldo: Math.round(vp * nTotal * 100) / 100 } : undefined
      const campos = { descricao: descricao.trim(), valor_parcela: vp, ...extras, moeda: moeda === perfil.moeda ? null : moeda, inicio, total_parcelas: totalN || null }
      const motivo = await moverInicio()
      if (motivo) return setErro(motivo)
      if (!d) {
        aoCriar({ ...campos, saldo: Math.round(vp * nf * 100) / 100, data: !marcoInicial && origem ? origem : data, marcoInicial })
      } else {
        aoEditar(d.id, campos)
        if (marcoInicial && marcoInicial.saldo > nativoDiv(situacao!, situacao!.saldoInicial)) aoNovoSaldo(d.id, marcoInicial.data, marcoInicial.saldo)
        // só grava um saldo novo se o que falta mudou de verdade: digitar o mesmo número de parcelas que já faltam gravava um saldo
        // com a data de hoje, e ele "engolia" os pagamentos já lançados (que pareciam não descontar e viravam ajustes de saldo)
        const novoSaldo = nFaltam ? Math.round(vp * nFaltam * 100) / 100 : null
        if (novoSaldo !== null && (saldoAtual === null || Math.abs(novoSaldo - saldoAtual) >= 0.005)) aoNovoSaldo(d.id, data, novoSaldo)
      }
    } else {
      const v = saldo.trim() ? parseNumero(saldo) : null
      if (saldo.trim() && (v === null || v < 0)) return setErro(tx('Digite um valor válido.'))
      if (!d && (v === null || v <= 0)) return setErro(recebe ? tx('Digite quanto falta receber.') : tx('Digite quanto falta pagar.'))
      const campos = { descricao: descricao.trim(), valor_parcela: null, ...extras, moeda: moeda === perfil.moeda ? null : moeda, inicio: proxima || null, total_parcelas: null }
      if (!d) {
        // o valor digitado é o da dívida quando ela começou; se já pagou parte fora do app, o que falta hoje entra como ajuste
        const hojeFalta = faltaHoje.trim() ? parseNumero(faltaHoje) : null
        if (faltaHoje.trim() && (hojeFalta === null || hojeFalta < 0 || hojeFalta > v!)) return setErro(tx('O que falta hoje não pode ser maior que o valor da dívida.'))
        if (valorGrandeDemais(v!)) return setErro(erroValorGrande())
        const motivo = await moverInicio()
        if (motivo) return setErro(motivo)
        if (hojeFalta !== null && hojeFalta < v! && hoje > comecou) aoCriar({ ...campos, saldo: hojeFalta, data: hoje, marcoInicial: { data: comecou, saldo: v! } })
        else aoCriar({ ...campos, saldo: v!, data: comecou })
      }
      else {
        // Valor total: a diferença entra em todos os saldos, e o que falta muda junto (a não ser que você também mexa nele).
        const t = valorTotal.trim() ? parseNumero(valorTotal) : null
        if (valorTotal.trim() && (t === null || t <= 0)) return setErro(tx('Digite um valor total válido.'))
        if ((t !== null && valorGrandeDemais(t)) || (v !== null && valorGrandeDemais(v))) return setErro(erroValorGrande())
        const delta = t !== null && totalAtual !== null && Math.abs(t - totalAtual) >= 0.005 ? Math.round((t - totalAtual) * 100) / 100 : 0
        const motivo = await moverInicio()
        if (motivo) return setErro(motivo)
        aoEditar(d.id, campos)
        if (delta) aoMudarValor?.(d.id, delta)
        // só grava um novo saldo se o "falta pagar" foi mudado à mão
        if (v !== null && (saldoAtual === null || Math.abs(v - (saldoAtual + delta)) >= 0.005)) aoNovoSaldo(d.id, data, v)
      }
    }
    aoFechar()
  }

  // pagamentos já lançados que ficariam antes do início: o cálculo não os conta
  const antesDoInicio = d && pagamentos ? pagamentos.filter((x) => x.divida_id === d.id && x.data && x.data < comecou).length : 0

  return (
    <Modal titulo={d ? (recebe ? tx('Editar a receber') : tx('Editar dívida')) : recebe ? tx('Alguém te deve') : tx('Adicionar dívida')} aoFechar={aoFechar}
      tamanho="tela" cor={corDivida} palco={
        <Palco icone={<Icone nome={recebe ? 'receber' : 'divida'} tamanho={44} />} cor={corDivida}>
          {descricao.trim() && <span className="palco-legenda">{descricao.trim()}{pessoa.trim() ? ` · ${pessoa.trim()}` : ''}</span>}
          <span className="palco-valor">
            <small>{recebe ? tx('Quanto falta receber') : tx('Quanto falta pagar')}</small>
            <strong>{fmtMoeda(faltaNoPalco, moeda)}</strong>
            {parcelado === 'sim' && vp && n ? <em>{n} × {fmtMoeda(vp, moeda)}</em> : null}
          </span>
        </Palco>
      }>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void salvar() }}>
        {!semExtras && (
          <Segmentado rotulo={tx('Quem deve')} valor={sentido} aoMudar={(v) => { setSentido(v); setErro(null) }}
            opcoes={[{ id: 'devo', nome: tx('Eu devo'), cor: COR.saidas }, { id: 'me_devem', nome: tx('Me devem'), cor: COR.entradas }]} />
        )}
        {moedas.length > 1 && !semMoeda && (
          <div className="campo">
            <span className="campo-rotulo">{d ? tx('Moeda da dívida') : tx('Em que moeda?')}</span>
            {/* depois de criada, a moeda não muda: os saldos já estão guardados nela */}
            <EscolhaMoeda moedas={d ? [moeda] : moedas} valor={moeda} aoMudar={(m) => { setMoeda(m); setParcela((t) => { const x = parseNumero(t); return x ? paraCampoMoeda(x, m) : t }); setSaldo((t) => { const x = parseNumero(t); return x ? paraCampoMoeda(x, m) : t }) }} />
          </div>
        )}
        <div className="form-linha">
          <label className="campo">
            <span className="campo-rotulo">{recebe ? tx('O quê') : tx('Nome')}</span>
            <input autoFocus={!d} value={descricao} onChange={(e) => setDescricao(e.target.value)}
              placeholder={recebe ? tx('Ex.: computador que vendi, empréstimo…') : tx('Ex.: notebook, empréstimo, acordo…')} />
          </label>
          {!semExtras && (
            <label className="campo">
              <span className="campo-rotulo">{recebe ? tx('Quem te deve') : tx('Com quem')} <small>(opcional)</small></span>
              <input value={pessoa} onChange={(e) => setPessoa(e.target.value)} maxLength={40} placeholder={recebe ? tx('Ex.: João') : tx('Ex.: Nubank, loja, Maria')} />
            </label>
          )}
        </div>
        <label className="campo">
          <span className="campo-rotulo">{tx('Quando começou?')}</span>
          <CampoData valor={comecou} aoMudar={(v) => { setComecou(v); setMexeuComecou(true) }} rotulo={tx('Quando começou?')} />
          <span className="campo-ajuda">{d
            ? tx('É daqui que o gráfico do ano passa a mostrar esta dívida. Os pagamentos já lançados continuam valendo.')
            : tx('Dívida de meses atrás? Coloque o dia em que ela começou: o gráfico do ano mostra ela desde lá. Depois, lance cada pagamento com a data certa.')}</span>
          {antesDoInicio > 0 && <span className="campo-ajuda" role="alert">{antesDoInicio === 1 ? tx('Há 1 pagamento anterior a esta data: ele deixa de contar.') : tx('Há {0} pagamentos anteriores a esta data: eles deixam de contar.', antesDoInicio)}</span>}
        </label>
        <div className="campo">
          <span className="campo-rotulo">{tx('É parcelado?')}</span>
          <Segmentado rotulo={tx('É parcelado?')} valor={parcelado} aoMudar={(v) => { setParcelado(v); setErro(null) }}
            opcoes={[{ id: 'sim', nome: tx('Sim, em parcelas') }, { id: 'nao', nome: recebe ? tx('Não, um valor só') : tx('Não, tenho um valor a pagar') }]} />
        </div>
        {parcelado === 'sim' ? (
          <>
            <div className="form-linha">
              <label className="campo">
                <span className="campo-rotulo">{tx('Valor da parcela')}</span>
                <span className="campo-caixa"><span className="prefixo">{simbolo(moeda)}</span>
                  <input autoFocus={Boolean(d) && !d?.valor_parcela} inputMode="decimal" value={parcela} onChange={(e) => setParcela(mascarar(e.target.value, casasDaMoeda(moeda)))} placeholder="0,00" />
                </span>
              </label>
              <label className="campo">
                <span className="campo-rotulo">{tx('Quantas faltam')}</span>
                <input inputMode="numeric" value={faltam} onChange={(e) => setFaltam(e.target.value)}
                  placeholder={atuais ? String(atuais.faltam) : d && vp ? String(Math.ceil(nativoDiv(situacao!, situacao!.restante) / vp - 0.001)) : tx('Ex.: 10')} />
              </label>
            </div>
            <div className="form-linha">
              <label className="campo">
                <span className="campo-rotulo">{tx('De quantas no total?')} <small>(opcional)</small></span>
                <input inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} placeholder={atuais ? String(atuais.total) : tx('Ex.: 12')} />
              </label>
              {!semExtras && (
                <label className="campo">
                  <span className="campo-rotulo">{tx('A próxima vence em')}</span>
                  <CampoData valor={proxima} aoMudar={setProxima} rotulo={tx('A próxima vence em')} />
                </label>
              )}
            </div>
            <span className="campo-ajuda">
              {semExtras ? tx('Se souber o total, o app mostra quanto já foi pago ("parcela 4 de 12").')
                : tx('Com o vencimento, o app mostra cada parcela {0}, pela metade ou atrasada.', recebe ? tx('recebida') : tx('paga'))}
            </span>
            {previa && <p className="divida-previa">{previa}</p>}
          </>
        ) : (
          <>
          {d && (
            <label className="campo">
              <span className="campo-rotulo">{recebe ? tx('Valor total a receber') : tx('Valor total da dívida')}</span>
              <span className="campo-caixa"><span className="prefixo">{simbolo(moeda)}</span>
                <input inputMode="decimal" value={valorTotal} onFocus={(e) => e.target.select()} placeholder="0,00"
                  onChange={(e) => {
                    const m = mascarar(e.target.value, casasDaMoeda(moeda))
                    setValorTotal(m)
                    // o que falta acompanha o total, a menos que você já tenha mexido nele
                    const novo = parseNumero(m)
                    if (!mexeuSaldo && novo && totalAtual !== null && saldoAtual !== null) setSaldo(paraCampoMoeda(Math.max(0, saldoAtual + (novo - totalAtual)), moeda))
                  }} />
              </span>
              <span className="campo-ajuda">{tx('Quanto era a dívida no começo. Mudar o total não apaga o que você já pagou: o que falta muda junto.')}</span>
            </label>
          )}
          <div className="form-linha">
            <label className="campo">
              <span className="campo-rotulo">{d ? (recebe ? tx('Quanto falta receber') : tx('Quanto falta pagar')) : (recebe ? tx('Valor total a receber') : tx('Valor total da dívida'))}{d && <small> {tx('(só se mudou)')}</small>}</span>
              <span className="campo-caixa"><span className="prefixo">{simbolo(moeda)}</span>
                <input inputMode="decimal" value={saldo} onChange={(e) => { setMexeuSaldo(true); setSaldo(mascarar(e.target.value, casasDaMoeda(moeda))) }} onFocus={(e) => e.target.select()} placeholder="0,00" />
              </span>
            </label>
            {!semExtras && (
              <label className="campo">
                <span className="campo-rotulo">{tx('Combinado para')} <small>(opcional)</small></span>
                <CampoData valor={proxima} aoMudar={setProxima} rotulo={tx('Combinado para')} />
              </label>
            )}
          </div>
          {!d && (
            <label className="campo">
              <span className="campo-rotulo">{recebe ? tx('Quanto falta receber hoje?') : tx('Quanto falta pagar hoje?')} <small>(opcional)</small></span>
              <span className="campo-caixa"><span className="prefixo">{simbolo(moeda)}</span>
                <input inputMode="decimal" value={faltaHoje} onChange={(e) => setFaltaHoje(mascarar(e.target.value, casasDaMoeda(moeda)))} placeholder="0,00" />
              </span>
              <span className="campo-ajuda">{tx('Só preencha se já pagou parte antes de usar o app. Para o gráfico mostrar a dívida descendo mês a mês, lance cada pagamento com a data certa.')}</span>
            </label>
          )}
          </>
        )}
        {(comJuros || comCusto || comAtraso) && (
          <section className="form-juros" aria-label={tx('Juros')}>
            <h3 className="form-juros-titulo"><Icone nome="calculadora" tamanho={17} /> {tx('Juros')}</h3>

            {/* 1. juros do empréstimo: o que já está combinado desde o começo */}
            {(comJuros || comCusto) && (
              <div className="form-juros-parte">
                <span className="campo-rotulo">{recebe ? tx('Você cobrou juros?') : tx('Tem juros no que você paga?')}</span>
                <Segmentado rotulo={recebe ? tx('Você cobrou juros?') : tx('Tem juros no que você paga?')} valor={modoJuros} aoMudar={(v) => { setModoJuros(v); setErro(null) }}
                  opcoes={[
                    { id: 'nao', nome: tx('Sem juros') },
                    ...(comCusto ? [{ id: 'recebi' as const, nome: recebe ? tx('Sei quanto emprestei') : tx('Sei quanto recebi') }] : []),
                    ...(comJuros ? [{ id: 'taxa' as const, nome: tx('Sei a taxa') }] : []),
                  ]} />
                {modoJuros === 'nao' && (
                  <span className="campo-ajuda">{recebe ? tx('Vão te devolver o mesmo valor que você emprestou.')
                    : tx('Também serve se você não souber. Dá para mudar depois.')}</span>
                )}
                {modoJuros === 'recebi' && comCusto && (
                  <label className="campo">
                    <span className="campo-rotulo">{recebe ? tx('Quanto você emprestou') : tx('Quanto você recebeu')}</span>
                    <span className="campo-caixa"><span className="prefixo">{simbolo(moeda)}</span>
                      <input inputMode="decimal" value={recebido} onFocus={(e) => e.target.select()} placeholder="0,00"
                        onChange={(e) => setRecebido(mascarar(e.target.value, casasDaMoeda(moeda)))} />
                    </span>
                    <span className="campo-ajuda">{recebe
                      ? tx('O dinheiro que saiu da sua mão. O valor da dívida, acima, é o que vão te devolver: a diferença são os juros.')
                      : tx('O dinheiro que chegou na sua mão (ou o preço à vista). O valor da dívida, acima, é o que você vai devolver: a diferença são os juros.')}</span>
                    {embutido && (embutido.juros > 0 ? (
                      <span className="form-juros-conta">
                        {recebe
                          ? tx('Vão te devolver {0} a mais: {1}% sobre o que você emprestou.', fmtMoeda(embutido.juros, moeda), fmtTaxa(embutido.sobreRecebido * 100))
                          : tx('Você devolve {0} a mais: {1}% sobre o que recebeu.', fmtMoeda(embutido.juros, moeda), fmtTaxa(embutido.sobreRecebido * 100))}
                        {embutido.aoMes !== null && embutido.aoMes > 0 && <> {tx('Dá cerca de {0}% ao mês.', fmtTaxa(embutido.aoMes))}</>}
                        {embutido.aoMes === null && parcelado === 'nao' && <> {tx('Com a data combinada, o app mostra quanto isso dá por mês.')}</>}
                      </span>
                    ) : <span className="form-juros-conta">{tx('Sem juros: o valor a devolver é igual ao que foi recebido (ou menor).')}</span>)}
                  </label>
                )}
                {modoJuros === 'taxa' && comJuros && (
                  <label className="campo">
                    <span className="campo-rotulo">{tx('Juros por mês (%)')}</span>
                    <span className="campo-caixa">
                      <input inputMode="decimal" value={juros} maxLength={6} placeholder={tx('Ex.: 2,5')} onFocus={(e) => e.target.select()}
                        onChange={(e) => setJuros(e.target.value.replace(/[^\d.,]/g, ''))} />
                      <span className="prefixo">%</span>
                    </span>
                    <span className="campo-ajuda">{tx('Está no contrato ou na fatura (procure por "juros ao mês" ou "a.m.").')}</span>
                    {jurosValidos && jurosNum > 0 && (
                      <span className="form-juros-conta">{tx('{0}% ao mês ≈ {1}% ao ano', fmtTaxa(jurosNum), fmtTaxaAno(jurosAoAno(jurosNum)))}</span>
                    )}
                  </label>
                )}
              </div>
            )}

            {/* 2. se atrasar: quanto a dívida cresce sozinha enquanto está atrasada */}
            {comAtraso && (
              <div className="form-juros-parte">
                <span className="campo-rotulo">{tx('Se atrasar, a dívida aumenta?')}</span>
                <Segmentado rotulo={tx('Se atrasar, a dívida aumenta?')} valor={atrasoModo} aoMudar={(v) => { setAtrasoModo(v); setErro(null) }}
                  opcoes={[{ id: 'nao', nome: tx('Não, nada muda') }, { id: 'sim', nome: tx('Sim, cobra juros') }]} />
                {atrasoModo === 'sim' && (
                  <>
                    <div className="campo">
                      <span className="campo-rotulo">{tx('Como é cobrado')}</span>
                      <Segmentado rotulo={tx('Como é cobrado')} valor={atrasoUnidade}
                        aoMudar={(v) => {
                          // trocar entre % e R$: o número digitado não vale mais
                          if ((v === 'reais') !== emReais) setAtrasoJuros('')
                          setAtrasoUnidade(v); setErro(null)
                        }}
                        opcoes={[
                          { id: 'mes', nome: tx('% ao mês') },
                          ...(comCusto ? [{ id: 'dia' as const, nome: tx('% ao dia') }, { id: 'reais' as const, nome: tx('{0} por dia', simbolo(moeda)) }] : []),
                        ]} />
                    </div>
                    <div className="form-linha">
                      <label className="campo">
                        <span className="campo-rotulo">{emReais ? tx('Quanto por dia') : atrasoUnidade === 'dia' ? tx('Juros por dia (%)') : tx('Juros por mês (%)')}</span>
                        <span className="campo-caixa">
                          {emReais && <span className="prefixo">{simbolo(moeda)}</span>}
                          <input inputMode="decimal" value={atrasoJuros} maxLength={emReais ? 14 : 6} placeholder={emReais ? '0,00' : atrasoUnidade === 'dia' ? tx('Ex.: 5') : tx('Ex.: 13')}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => setAtrasoJuros(emReais ? mascarar(e.target.value, casasDaMoeda(moeda)) : e.target.value.replace(/[^\d.,]/g, ''))} />
                          {!emReais && <span className="prefixo">%</span>}
                        </span>
                      </label>
                      <label className="campo">
                        <span className="campo-rotulo">{tx('Multa (%)')} <small>(opcional)</small></span>
                        <span className="campo-caixa">
                          <input inputMode="decimal" value={atrasoMulta} maxLength={6} placeholder="0" onFocus={(e) => e.target.select()}
                            onChange={(e) => setAtrasoMulta(e.target.value.replace(/[^\d.,]/g, ''))} />
                          <span className="prefixo">%</span>
                        </span>
                      </label>
                    </div>
                    <span className="campo-ajuda">{tx('A multa é cobrada uma vez, quando a parcela vence sem ser paga. Banco costuma cobrar 2%.')}</span>
                    {exemploAtraso && <p className="form-juros-conta">{exemploAtraso}</p>}
                    <p className="campo-ajuda">{tx('O app aumenta a dívida sozinho enquanto ela está atrasada. É uma estimativa: quando quiser, confira o valor real na ficha da dívida.')}</p>
                    <div className={`form-atraso ${avancado ? 'aberto' : ''}`}>
                      <button type="button" className="form-atraso-cab" aria-expanded={avancado} onClick={() => setAvancado((x) => !x)}>
                        <Icone nome="ajustes" tamanho={16} />
                        <span><b>{tx('Ajustes avançados')}</b> <small>{[
                          !emReais && (atrasoTipo === 'simples' ? tx('só sobre o valor devido') : tx('juros sobre juros')),
                          !emReais && (atrasoBase === 'parcela' ? tx('cada parcela atrasada') : tx('o saldo inteiro')),
                          tx('desde {0}', fmtDataLonga(conferido)),
                        ].filter(Boolean).join(' · ')}</small></span>
                        <Icone nome="abaixo" tamanho={16} />
                      </button>
                      {avancado && (
                        <div className="form-atraso-corpo">
                          {!emReais && (
                            <>
                              <div className="campo">
                                <span className="campo-rotulo">{tx('Como cresce')}</span>
                                <Segmentado rotulo={tx('Como cresce')} valor={atrasoTipo} aoMudar={setAtrasoTipo}
                                  opcoes={[{ id: 'simples', nome: tx('Só sobre o valor devido') }, { id: 'composto', nome: tx('Juros sobre juros') }]} />
                                <span className="campo-ajuda">{atrasoTipo === 'simples'
                                  ? tx('Os juros contam só sobre o que está atrasado. É o mais comum.')
                                  : tx('Os juros de cada dia (ou mês) também passam a render juros.')}</span>
                              </div>
                              <div className="campo">
                                <span className="campo-rotulo">{tx('Cresce sobre')}</span>
                                <Segmentado rotulo={tx('Cresce sobre')} valor={atrasoBase} aoMudar={setAtrasoBase}
                                  opcoes={[{ id: 'parcela', nome: tx('Cada parcela atrasada') }, { id: 'saldo', nome: tx('O saldo inteiro') }]} />
                                <span className="campo-ajuda">{atrasoBase === 'parcela'
                                  ? tx('Só o que venceu e não foi pago cresce (empréstimos, crediários, Pix parcelado).')
                                  : tx('A dívida toda cresce, como num cartão de crédito em atraso.')}</span>
                              </div>
                            </>
                          )}
                          <div className="campo">
                            <span className="campo-rotulo">{tx('Os juros contam desde')}</span>
                            <CampoData valor={conferido} aoMudar={setConferido} rotulo={tx('Os juros contam desde')} />
                            <span className="campo-ajuda">{tx('Dia em que o valor da dívida no app estava certo (igual ao do banco ou ao combinado). Antes dele, nada é somado.')}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        )}
        {d && (
          <label className="campo">
            <span className="campo-rotulo">{tx('Data do ajuste de saldo')}</span>
            <CampoData valor={data} aoMudar={setData} rotulo={tx('Data do ajuste de saldo')} />
            <span className="campo-ajuda">{recebe ? tx('Cada recebimento lançado') : tx('Os pagamentos lançados')} {tx('já abatem sozinhos. Mude o que falta só se houve juros, acordo ou se estava errado. A data é o mês em que o gráfico muda.')}</span>
          </label>
        )}
        {!d && sentido === 'devo' && naHora && <AvisoDoConsultor fala={naHora(parcelado === 'sim' ? vp : null, parcelado === 'sim' ? nFaltam : null, parcelado === 'sim' ? proxima || null : null)} />}
        {erro && <p className="form-erro">{erro}</p>}
        <div className="form-acoes">
          {d && (
            confirmar
              ? <button type="button" className="btn perigo" onClick={() => { aoExcluir(d.id); aoFechar() }}>{tx('Excluir mesmo')}</button>
              : <button type="button" className="btn perigo" onClick={() => setConfirmar(true)}>{tx('Excluir')}</button>
          )}
          {d && situacao!.restante > 0 && (
            <button type="button" className="btn" onClick={() => { aoNovoSaldo(d.id, data, 0); aoFechar() }}>{recebe ? tx('Já recebi tudo') : tx('Já quitei')}</button>
          )}
          <span className="espaco" />
          <button type="button" className="btn" onClick={aoFechar}>{tx('Cancelar')}</button>
          <button type="submit" className="btn primario" disabled={salvando}>{tx('Salvar')}</button>
        </div>
        {confirmar && <span className="campo-ajuda">{tx('Ela e todo o histórico dela serão excluídos. Os lançamentos continuam, só deixam de abater dela.')}</span>}
      </form>
    </Modal>
  )
}

/** Banco do lançamento: opcional, com atalho para cadastrar um novo. `grade`: ladrilhos com o logo do banco. */
export function EscolhaBanco({ bancos, valor, aoMudar, aoNovoBanco, grade }: {
  bancos: Banco[]; valor: string; aoMudar: (id: string) => void
  aoNovoBanco: (nome: string, cor: string) => Promise<Banco | undefined>
  grade?: boolean
}) {
  const novo = async () => {
    const nome = (await perguntar(tx('Nome do banco (ex.: Nubank, Itaú, Next, Dinheiro):'), { titulo: tx('Novo banco'), placeholder: tx('Nubank, Itaú, Next…') }))?.trim()
    if (!nome) return
    const existente = bancos.find((b) => mesmoNome(b.nome, nome))
    if (existente) return aoMudar(existente.id)
    const cor = bancoConhecido(nome)?.cor ?? CORES_LIVRES[bancos.length % CORES_LIVRES.length]
    const criado = await aoNovoBanco(bancoConhecido(nome)?.nome ?? nome, cor)
    if (criado) aoMudar(criado.id)
  }
  return (
    <div className="campo">
      <span className="campo-rotulo">{grade && <Icone nome="carteira" tamanho={15} />}{tx('Banco')} <small>(opcional)</small></span>
      <div className={`chips ${grade ? 'grade' : ''}`}>
        <button type="button" className={`chip ${valor === '' ? 'ativo' : ''}`} onClick={() => aoMudar('')}>
          {grade && <span className="chip-icone neutro"><Icone nome="fechar" tamanho={16} /></span>}{tx('Nenhum')}
        </button>
        {bancos.map((b) => (
          <button key={b.id} type="button" className={`chip ${valor === b.id ? 'ativo' : ''}`} onClick={() => aoMudar(b.id)}
            style={{ '--c': b.cor } as React.CSSProperties}>
            {grade ? <BancoIcone nome={b.nome} cor={b.cor} tamanho={34} /> : <i className="marcador" />}{b.nome}
            {b.principal && <span className="chip-principal" title={tx('Banco principal')} aria-label={tx('Banco principal')}><Icone nome="estrela" tamanho={11} /></span>}
          </button>
        ))}
        <button type="button" className="chip novo" onClick={novo}>
          {grade && <span className="chip-icone"><Icone nome="mais" tamanho={18} /></span>}{tx('+ Novo banco')}
        </button>
      </div>
    </div>
  )
}
