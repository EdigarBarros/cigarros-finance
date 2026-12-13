import { declararMes } from '../cairo'
import { lazy, startTransition, Suspense, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { saldosDoAno, sobrasPorMes } from '../lib/saldoCorrido'
import { FormSaldoInicial } from './SaldoInicial'
import { sugestoes, type Sugestao } from '../lib/adaptacao'
import { mesEfetivo, resumoMes, saldoInformado } from '../lib/calc'
import { ajustarMeses, ajustarMesesComEfeitos, ehGuardado, type EfeitoDatado } from '../lib/guardado'
import { categoriaDe as categoriaDoLanc } from '../lib/categorias'
import {
  chaveAdiantada, chaveRecusa, comAdiantadas, ehChaveAdiantada, faltaPagarNoMes, pedirEntradaFixa, lancamentoDaBaixa, memoriaDasContas, parecidosNosOutrosMeses, situacoesDoMes, sugestoesDoMes,
  type SituacaoConta, type SugestaoVinculo,
} from '../lib/contasFixas'
import { faturasAPagar } from '../lib/faturasAPagar'
import { contaNasSaidas, garantidoDo, nomeDaFatura, renegociada, situacoesDoMes as situacoesDosCartoes, totalFaturasAPagar, totalFaturasDoMes } from '../lib/cartoes'
import { COR } from '../lib/charts'
import { analisar, compararRetratos, retratoDe, type Reanalise, type Retrato } from '../lib/analise'
import { naHoraDeParcelar, naHoraDoLancamento, type RascunhoDoLancamento } from '../lib/naHora'
import { desbloqueioDoAno, marcaDoAno, type EntradaDoAno, type EstadoDaAnaliseDoAno } from '../lib/analiseDoAno'
import { atualizarMemoria, type Objetivo } from '../lib/memoria'
import type { Firmeza } from '../lib/sinais'
import { avisosDispensadosNoMes, conselhos as conselhosDe, dispensarPorUmMes, faltamDadosParaConselhos } from '../lib/conselheiro'
import { jurosDoAtraso } from '../lib/jurosAtraso'
import { atrasadoHoje, aumentaDivida, calendarioDe, parcelasPorDia, pedirLadoDividas, sugeridoParaPagar, fimDoMes, inicioDaDivida, meDevem, pagamentoAntesDoInicioFicaDeFora, saldoMaisRecenteDaDivida, nativoDiv, situacaoDividas, type SituacaoDivida } from '../lib/dividas'
import { definirMoedaPrincipal, definirValoresOcultos, fmtDataCurta, fmtValor, MESES_CURTO, MESES_NOME, useValoresOcultos } from '../lib/format'
import { useCambio } from '../lib/moedas'
import { inferirPerfil, PERFIL_PADRAO, visao } from '../lib/perfil'
import type { Lancamento, Modulo, Perfil, SaldoInicial, Tipo } from '../lib/types'
import { useMobile } from '../lib/useMobile'
import { estadoDaRevisao, ultimoRegistro, type FotoDoMes } from '../lib/revisao'
import { useFotoDoMes } from '../lib/useFotoDoMes'
import type { Efeito, ItemDoEfeito } from './Revisao'
import { useRecolherAoRolar } from '../lib/botaoMais'
import { useBarraLateral } from '../lib/useBarraLateral'
import { LenteDe } from '../lib/useLente'
import { useBarraElastica } from '../lib/barraElastica'
import { definirTema, semMovimento, useTema } from '../lib/tema'
import { ehErroDeVersao, lembrarMes, mesAntesDeAtualizar } from '../lib/atualizacao'
import { noAppAndroid } from '../lib/appAndroid'
import { diasDePix, emPix, irParaStripe, type Assinatura } from '../lib/assinatura'
import { AvisoTeste } from './AvisoTeste'
import { FaixaSemInternet } from './SemInternet'
import { diaADiaDoMes, faturaEmAberto, previsaoDoAno } from '../lib/previsao'
import { useCartoes } from '../lib/useCartoes'
import { useContasFixas } from '../lib/useContasFixas'
import { useDados } from '../lib/useDados'
import { useIndices } from '../lib/invest/indices'
import { useCarteira, useInvestDados } from '../lib/useInvest'
import { efeitosDaOperacao, mesesComCarteira } from '../lib/invest/saldos'
import type { Operacao } from '../lib/invest/tipos'
import type { Ctx, MovimentoDoGuardado, Pagina } from '../pages/contexto'
import { BlocoCartoes } from './BlocoCartoes'
import { BlocoContasDoMes } from './BlocoContas'
import { Kpi } from './ui'
import { ArquivoPronto } from './ArquivoPronto'
import { avisar, confirmar } from '../lib/avisos'
import { atualizarConta, sairParaOsPerfis, useContasSalvas } from '../lib/contas'
import { ContasNoMenu } from './Contas'
import { BotaoIdioma } from './BotaoIdioma'
import { Icone } from './Icone'
import { useRespostasNovas } from '../lib/useSuporte'
import { CartaoDicas, type Dica } from './CartaoDicas'
import { Marca } from './Marca'
import { useSegurarAbertura } from '../lib/abertura'
import { tx } from '../lib/textos'
import { useHoje } from '../lib/useHoje'
import { AvisoReanalise } from './AvisoReanalise'
import { KairoFlutuante } from './KairoFlutuante'
import { humorDoTom } from '../lib/kairo'
import { marcarTela, marcarUso } from '../lib/uso'
import { PopupNovidade, useNovidade } from './Novidades'
import { planoDesfazerEstorno, planoDoEstorno, useSemEstorno, type MudancaDeEstorno } from '../lib/estorno'
import { BarraDeAbasMovel, FundoMovel, ListaDaFolha, TopoMovel, useCorDaBarraDoCelular } from '../movel/Casca'
import { corDoTopo, type Tom } from '../movel/tom'
import { Modal } from './ui'
import { textoDoErro } from '../lib/textoDoErro'
import { historicoParaAprender } from '../lib/costume'

// Cada tela e cada janela vira um pedaço à parte: o painel abre só com o que a pessoa vê e o resto chega sob demanda
// (e é baixado em segundo plano logo depois, veja `carregarRestante`).
const paginas = {
  Inicio: () => import('../pages/Inicio'),
  Lancamentos: () => import('../pages/Lancamentos'),
  Analise: () => import('../pages/Analise'),
  Invest: () => import('../pages/Invest'),
  Contas: () => import('../pages/Contas'),
  Cartoes: () => import('../pages/Cartoes'),
  Dividas: () => import('../pages/Dividas'),
  Metas: () => import('../pages/Metas'),
  Patrimonio: () => import('../pages/Patrimonio'),
  Ano: () => import('../pages/Ano'),
}
const Inicio = lazy(() => paginas.Inicio().then((m) => ({ default: m.Inicio })))
const Lancamentos = lazy(() => paginas.Lancamentos().then((m) => ({ default: m.Lancamentos })))
const PaginaAnalise = lazy(() => paginas.Analise().then((m) => ({ default: m.Analise })))
// a Análise do ano (tela cheia, só no fim do ano): carregada quando a pessoa abre
const AnaliseDoAno = lazy(() => import('../pages/AnaliseDoAno').then((m) => ({ default: m.AnaliseDoAno })))
const PaginaInvest = lazy(() => paginas.Invest().then((m) => ({ default: m.Invest })))
const Contas = lazy(() => paginas.Contas().then((m) => ({ default: m.Contas })))
const Cartoes = lazy(() => paginas.Cartoes().then((m) => ({ default: m.Cartoes })))
// o pagamento da fatura é o mesmo da tela Cartões, aberto de qualquer tela (Dívidas, Lançamentos, Planejamento)
const FormPagarFatura = lazy(() => paginas.Cartoes().then((m) => ({ default: m.FormPagarFatura })))
const Dividas = lazy(() => paginas.Dividas().then((m) => ({ default: m.Dividas })))
const Metas = lazy(() => paginas.Metas().then((m) => ({ default: m.Metas })))
const Patrimonio = lazy(() => paginas.Patrimonio().then((m) => ({ default: m.Patrimonio })))
const Ano = lazy(() => paginas.Ano().then((m) => ({ default: m.Ano })))
// as telas do celular (src/movel/telas): a que ainda não tem versão própria abre a do computador, dentro da moldura do celular
// as telas do celular (src/movel/telas): também baixadas em segundo plano, antes das outras quando o painel abre no celular
const telasMovel = {
  InicioMovel: () => import('../movel/telas/InicioMovel'),
  LancamentosMovel: () => import('../movel/telas/LancamentosMovel'),
  ConsultorMovel: () => import('../movel/telas/ConsultorMovel'),
  ContasMovel: () => import('../movel/telas/ContasMovel'),
  CartoesMovel: () => import('../movel/telas/CartoesMovel'),
  DividasMovel: () => import('../movel/telas/DividasMovel'),
  MetasMovel: () => import('../movel/telas/MetasMovel'),
  GuardadoMovel: () => import('../movel/telas/GuardadoMovel'),
  InvestMovel: () => import('../movel/telas/InvestMovel'),
  AnoMovel: () => import('../movel/telas/AnoMovel'),
}
const InicioMovel = lazy(() => telasMovel.InicioMovel().then((m) => ({ default: m.InicioMovel })))
const LancamentosMovel = lazy(() => telasMovel.LancamentosMovel().then((m) => ({ default: m.LancamentosMovel })))
const ContasMovel = lazy(() => telasMovel.ContasMovel().then((m) => ({ default: m.ContasMovel })))
const CartoesMovel = lazy(() => telasMovel.CartoesMovel().then((m) => ({ default: m.CartoesMovel })))
const DividasMovel = lazy(() => telasMovel.DividasMovel().then((m) => ({ default: m.DividasMovel })))
const MetasMovel = lazy(() => telasMovel.MetasMovel().then((m) => ({ default: m.MetasMovel })))
const GuardadoMovel = lazy(() => telasMovel.GuardadoMovel().then((m) => ({ default: m.GuardadoMovel })))
const ConsultorMovel = lazy(() => telasMovel.ConsultorMovel().then((m) => ({ default: m.ConsultorMovel })))
const InvestMovel = lazy(() => telasMovel.InvestMovel().then((m) => ({ default: m.InvestMovel })))
const AnoMovel = lazy(() => telasMovel.AnoMovel().then((m) => ({ default: m.AnoMovel })))
/** As telas que já têm versão de celular (com o topo colorido e a fileira de ações, sem o "+"). */
const TELAS_DO_CELULAR: Pagina[] = ['inicio', 'lancamentos', 'analise', 'invest', 'contas', 'cartoes', 'dividas', 'metas', 'patrimonio', 'ano']
const janelas = {
  Formularios: () => import('./Formularios'),
  Configuracoes: () => import('./Configuracoes'),
  Extrato: () => import('./Extrato'),
  Categorias: () => import('./Categorias'),
  VinculoConta: () => import('./VinculoConta'),
  Suporte: () => import('./Suporte'),
  Revisao: () => import('./Revisao'),
}
const RevisaoRapida = lazy(() => janelas.Revisao().then((m) => ({ default: m.RevisaoRapida })))
const EfeitoDaAtualizacao = lazy(() => janelas.Revisao().then((m) => ({ default: m.EfeitoDaAtualizacao })))
const FormLancamento = lazy(() => janelas.Formularios().then((m) => ({ default: m.FormLancamento })))
const Configuracoes = lazy(() => janelas.Configuracoes().then((m) => ({ default: m.Configuracoes })))
const ExcluirContaModal = lazy(() => janelas.Configuracoes().then((m) => ({ default: m.ExcluirContaModal })))
const ZerarDados = lazy(() => janelas.Configuracoes().then((m) => ({ default: m.ZerarDados })))
const ImportarExtrato = lazy(() => janelas.Extrato().then((m) => ({ default: m.ImportarExtrato })))
const OrganizarNomes = lazy(() => janelas.Extrato().then((m) => ({ default: m.OrganizarNomes })))
const GerenciarCategorias = lazy(() => janelas.Categorias().then((m) => ({ default: m.GerenciarCategorias })))
const ParecidosConta = lazy(() => janelas.VinculoConta().then((m) => ({ default: m.ParecidosConta })))
const Suporte = lazy(() => janelas.Suporte().then((m) => ({ default: m.Suporte })))
const Questionario = lazy(() => import('./Questionario').then((m) => ({ default: m.Questionario })))
const Tour = lazy(() => import('./Tour').then((m) => ({ default: m.Tour })))

/** Com o painel já na tela e o aparelho parado, baixa as outras telas e janelas para a troca de tela ser instantânea. */
function carregarRestante(celular: boolean) {
  // Configurações e o lançamento primeiro: são o que a pessoa mais abre e não pode clicar e ver nada acontecer.
  // No celular, as telas dele vêm antes de tudo (as do computador ficam por último: só servem de peças).
  const fila = celular
    ? [...Object.values(telasMovel), janelas.Formularios, janelas.Configuracoes, ...Object.values(janelas), ...Object.values(paginas)]
    : [janelas.Configuracoes, janelas.Formularios, ...Object.values(paginas), ...Object.values(janelas)]
  const proximo = () => {
    const f = fila.shift()
    if (!f) return
    void f().catch(() => {}) // sem rede agora: baixa quando a pessoa abrir
    agendar(proximo)
  }
  agendar(proximo)
}
const agendar = (f: () => void) => {
  const ric = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (ric) ric(f, { timeout: 1200 })
  else setTimeout(f, 300)
}

/**
 * A ordem daqui é a do menu e também a prioridade nas abas do celular (veja docs/arquitetura-do-painel.md):
 * o que se usa todo dia, depois o que tem prazo (do mais próximo ao mais distante), depois o que se constrói,
 * e por fim a retrospectiva.
 * O Consultor (`analise`) vem logo depois de Lançamentos: é a aba que cuida de tudo, e lançar e consultar andam juntos.
 * As páginas `contas` ("Contas do mês") e `cartoes` ("Cartões") entram entre `analise` e `dividas`.
 * O Invest (`invest`, só com o módulo de investimentos ligado) vem logo depois do Consultor: é a outra tela de análise.
 */
const PAGINAS: { id: Pagina; nome: string; curto: string; icone: string }[] = [
  { id: 'inicio', nome: tx('Início'), curto: tx('Início'), icone: 'inicio' },
  { id: 'lancamentos', nome: tx('Lançamentos'), curto: tx('Lançamentos'), icone: 'lista' },
  { id: 'analise', nome: tx('Kairo'), curto: tx('Kairo'), icone: 'kairo' },
  { id: 'invest', nome: tx('Invest'), curto: tx('Invest'), icone: 'investir' },
  { id: 'contas', nome: tx('Contas do mês'), curto: tx('Contas'), icone: 'calendario' },
  { id: 'cartoes', nome: tx('Cartões'), curto: tx('Cartões'), icone: 'cartao' },
  { id: 'dividas', nome: tx('Dívidas'), curto: tx('Dívidas'), icone: 'divida' },
  { id: 'metas', nome: tx('Metas'), curto: tx('Metas'), icone: 'meta' },
  { id: 'patrimonio', nome: tx('Dinheiro guardado'), curto: tx('Guardado'), icone: 'carteira' },
  { id: 'ano', nome: tx('Resumo do ano'), curto: tx('Ano'), icone: 'ano' },
]

const paginaDoHash = (): Pagina => {
  const h = location.hash.replace('#/', '') as Pagina
  return PAGINAS.some((p) => p.id === h) ? h : 'inicio'
}

/** O nome que aparece quando o círculo da barra de cima se estica (passar o mouse ou foco do teclado). */
function Rotulo({ children }: { children: ReactNode }) {
  return <span className="pilula-rotulo" aria-hidden="true">{children}</span>
}

export function Painel({ userId, email, nome: nomeConta, assinatura, confirmandoPagamento }: { userId: string; email: string; nome?: string; assinatura?: Assinatura | null; confirmandoPagamento?: boolean }) {
  // muda sozinho na virada do dia (a aba pode ficar aberta de um dia para o outro)
  const hoje = useHoje()
  const [pagina, setPagina] = useState<Pagina>(paginaDoHash)
  // depois de uma atualização automática, volta no mês que a pessoa estava olhando (senão, o mês de hoje)
  const [ano, setAno] = useState(() => mesAntesDeAtualizar()?.ano ?? hoje.getFullYear())
  const [mes, setMes] = useState(() => mesAntesDeAtualizar()?.mes ?? hoje.getMonth() + 1)
  useEffect(() => lembrarMes(ano, mes), [ano, mes])
  const [avisoFatura, setAvisoFatura] = useState<{ compraId: string; cartaoId: string; cartao: string; fechamento: number; depoisDoFechamento: boolean; ano: number; mes: number; anoCompra: number } | null>(null)
  const [form, setForm] = useState<{ inicial?: Lancamento; tipo?: Tipo; preset?: Partial<Lancamento>; cartaoId?: string } | null>(null)
  // A revisão rápida (components/Revisao.tsx) e o que mudou no mês depois de lançar, corrigir ou excluir.
  const [revisando, setRevisando] = useState(false)
  const [efeito, setEfeito] = useState<Efeito | null>(null)
  /** Cada abertura do formulário: o que for salvo com "Salvar e lançar outro" soma no mesmo efeito. */
  const sessaoDoForm = useRef(0)
  /** A reanálise do Kairo que já existia quando o formulário abriu: só uma mais nova entra no efeito. */
  const formAbertoEm = useRef(0)
  /** Gravações do formulário ainda em andamento (a reanálise que elas causam também é do efeito). */
  const salvandoDoForm = useRef(0)
  /** Abre o formulário de lançamento: começa um efeito novo (o de antes some). */
  const abrirForm = (f: NonNullable<typeof form>) => {
    sessaoDoForm.current += 1
    formAbertoEm.current = reanalise?.em.getTime() ?? 0
    setEfeito(null)
    setForm(f)
  }
  const anotarEfeito = (antes: FotoDoMes, item: ItemDoEfeito) =>
    setEfeito((e) => (e && e.sessao === sessaoDoForm.current ? { ...e, itens: [...e.itens, item] } : { antes, itens: [item], sessao: sessaoDoForm.current, desde: formAbertoEm.current }))
  const [menu, setMenu] = useState(false)
  const [mais, setMais] = useState(false)
  const [bancoAberto, setBancoAberto] = useState<string | null>(null)
  /** Cartão que a tela Cartões abre primeiro (o da compra que acabou de ser lançada). */
  const [cartaoAberto, setCartaoAberto] = useState<string | null>(null)
  // a fatura sendo paga de fora da tela Cartões (chave de lib/faturasAPagar.ts) e o que já veio preenchido
  const [pagandoFatura, setPagandoFatura] = useState<{ chave: string; inicial?: { valor?: number; data?: string; bancoId?: string | null }; depois?: () => void } | null>(null)
  /** Compra no cartão lançada na tela Lançamentos: a ida para a tela Cartões acontece quando o formulário fecha (com "Salvar e lançar outro" ele continua aberto). */
  const idaParaCartao = useRef<{ ano: number; mes: number; cartaoId: string; compraId: string } | null>(null)
  /** A compra recém-lançada que a tela Cartões destaca (rola até ela). */
  const [compraDestacada, setCompraDestacada] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  /** Configurações aberta; 'painel' abre direto na seção Painel (jeito de ver e o que aparece). */
  const [ajustes, setAjustes] = useState<boolean | 'painel' | 'assinatura'>(false)
  const [refazendo, setRefazendo] = useState(false)
  /** Tutorial guiado aberto. */
  const [tour, setTour] = useState(false)
  const [editarCategorias, setEditarCategorias] = useState(false)
  const [zerando, setZerando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [quadroMeses, setQuadroMeses] = useState(false)
  const [busca, setBusca] = useState('')
  const [extrato, setExtrato] = useState(false)
  // suporte (migração 33): a janela abre de qualquer tela; o aviso conta as respostas do suporte ainda não vistas
  const [suporte, setSuporte] = useState<false | 'lista' | 'novo'>(false)
  // no celular o idioma fica no menu "Mais opções" (o cabeçalho tem só mês, privacidade e avisos)
  // celular: a cor do topo (a página do resumo que está à vista na Início) e a folha da conta (aberta pela foto)
  const [tomMovel, setTomMovel] = useState<Tom | null>(null)
  const [corMovel, setCorMovel] = useState<string | null>(null)
  const mudarTom = useCallback((t: Tom, cor?: string) => { setTomMovel(t); setCorMovel(cor ?? null) }, [])
  const [contaMovel, setContaMovel] = useState(false)
  const [respostasNovas, conferirRespostas] = useRespostasNovas()
  const [editandoSaldoInicial, setEditandoSaldoInicial] = useState(false)
  const [organizar, setOrganizar] = useState(false)
  /** "Esses também são da pensão?": aberto depois de ligar um lançamento a uma conta do mês. */
  const [parecidos, setParecidos] = useState<{ modelo: Lancamento; itens: SugestaoVinculo[] } | null>(null)
  const arquivo = useRef<HTMLInputElement>(null)
  // pílula que desliza até o item ativo (menu lateral e abas do celular)
  const refNav = useRef<HTMLElement>(null)
  const { tema } = useTema()
  const ocultos = useValoresOcultos()
  const d = useDados(userId, ano)
  const contasDoBanco = useContasFixas(d.setErro)
  // Baixas em andamento e uma pausa curta depois de cada uma: ao dar baixa a conta sai da lista e a de baixo sobe, então um toque
  // duplo (ou apressado) não pode cair em "Paguei" de outra conta.
  const baixando = useRef(new Set<string>())
  const esfriando = useRef(false)
  const mobile = useMobile()
  // barra de cima do computador: os atalhos que se esticam ao passar o mouse (lib/barraElastica.ts)
  const refBarra = useRef<HTMLElement>(null)
  useBarraElastica(refBarra, !mobile)
  // a fila de telas para baixar em segundo plano depende só de como o painel abriu
  useEffect(() => carregarRestante(mobile), []) // eslint-disable-line react-hooks/exhaustive-deps
  // o "+" do celular recolhe enquanto a pessoa rola para baixo e some quando a tela já mostra os botões de lançar
  const recolherMais = useRecolherAoRolar(mobile)
  const barra = useBarraLateral()

  // Quem já tinha dados antes das perguntas existirem ganha um perfil com o que já usa, sem questionário.
  const temDados = d.lancs.length > 0 || d.bancos.length > 0 || d.dividas.length > 0 || d.meses.length > 0
  const perfil: Perfil = d.perfil ?? (temDados || d.perfilSemTabela ? inferirPerfil(d) : PERFIL_PADRAO)
  const precisaPerfil = !d.carregando && d.perfil === null && !d.perfilSemTabela && temDados
  // As contas com os meses que já foram recebidos ou pagos adiantado (as marcas ficam nas preferências).
  const dispensadas = perfil.dispensadas
  const contasComAdiantadas = useMemo(() => comAdiantadas(contasDoBanco.contas, dispensadas), [contasDoBanco.contas, dispensadas])
  const contas = { ...contasDoBanco, contas: contasComAdiantadas }
  // Antes do painel podem aparecer o carregamento e as perguntas do primeiro acesso.
  const carregandoPerfil = d.perfil === undefined && d.carregando
  const perguntar = (d.perfil === null && !temDados && !d.perfilSemTabela && !d.carregando) || refazendo
  const noPainel = !carregandoPerfil && !perguntar
  useEffect(() => {
    if (precisaPerfil) void d.salvarPerfil(perfil)
  }, [precisaPerfil]) // eslint-disable-line react-hooks/exhaustive-deps
  definirMoedaPrincipal(perfil.moeda)
  const v = visao(perfil)
  const cartoes = useCartoes({
    ativo: v.cartoes, ano, lancsDoAno: d.lancs, categoriasAntigas: d.categoriasAntigas,
    recarregarLancs: d.recarregar, aoErro: d.setErro,
  })
  const investDados = useInvestDados({ ativo: v.investimentos, userId, aoErro: d.setErro })
  const { taxas } = useCambio(perfil.moeda, v.moedas || d.lancs.some((l) => l.moeda_original) || d.metas.some((m) => m.moeda !== perfil.moeda)
    || investDados.ativos.some((x) => x.moeda && x.moeda !== perfil.moeda)
    || d.dividas.some((x) => x.moeda && x.moeda !== perfil.moeda) || contas.contas.some((x) => x.moeda && x.moeda !== perfil.moeda))
  // A carteira do Invest, e os meses como o painel deve ler: do mês da primeira operação em diante, o valor investido sai da
  // carteira no lugar do número digitado (lib/invest/saldos.ts), para o mesmo dinheiro não contar duas vezes.
  const invest = useCarteira(investDados, perfil.moeda, taxas, hoje)
  const legadoDoInvest = investDados.plano.legado
  const mesesVistos = useMemo(
    () => (v.investimentos && invest.valoresPorMes.size ? mesesComCarteira(d.meses, invest.valoresPorMes, legadoDoInvest) : d.meses),
    [d.meses, invest.valoresPorMes, legadoDoInvest, v.investimentos],
  )
  const paginas = PAGINAS.filter((p) =>
    p.id === 'invest' ? v.investimentos : p.id === 'contas' ? v.contas : p.id === 'cartoes' ? v.cartoes : p.id === 'dividas' ? v.dividas : p.id === 'metas' ? v.metas : p.id === 'patrimonio' ? v.bancos || v.investimentos || v.moedas : p.id === 'ano' ? v.paginaAno : true,
  )
  const paginaAtual = paginas.some((p) => p.id === pagina) ? pagina : 'inicio'
  // a faixa do relógio / ilha (iPhone) e a barra de status (Android) na cor do topo da tela aberta
  useCorDaBarraDoCelular(mobile, tema === 'escuro', TELAS_DO_CELULAR.includes(paginaAtual) ? corDoTopo(tomMovel, corMovel) : null)
  // O menu muda na hora; a página nova é montada em segundo plano (em pedaços), sem congelar a animação do menu.
  const paginaMostrada = useDeferredValue(paginaAtual)
  // a tela que a pessoa está vendo, para a medição de uso (lib/uso.ts): janelas abertas contam como telas próprias
  // Pop-up de novidade (publicada no painel de suporte): uma vez por pessoa, com o painel livre, depois do tutorial de quem acabou de chegar
  const recemChegou = perfil.onboarding_em ? Date.now() - new Date(perfil.onboarding_em).getTime() < 3 * 86400000 : false
  const novidade = useNovidade(noPainel && !d.carregando && Boolean(perfil.onboarding_em), perfil.dispensadas, mobile)
  const [novidadeLiberada, setNovidadeLiberada] = useState(false)
  useEffect(() => {
    if (!novidade) return
    const t = window.setTimeout(() => setNovidadeLiberada(true), 1500)
    return () => window.clearTimeout(t)
  }, [novidade])
  const mostrarNovidade = Boolean(novidade && novidadeLiberada && !tour && !form && !ajustes && !extrato && !organizar && !editarCategorias
    && !excluindo && !zerando && !quadroMeses && (perfil.dispensadas.includes('tour') || !recemChegou))
  const telaDeUso = carregandoPerfil ? 'carregando' : perguntar ? (refazendo ? 'questionario_refazer' : 'questionario')
    : tour ? 'tutorial' : mostrarNovidade ? 'novidade' : form ? (form.inicial ? 'editar_lancamento' : 'lancar') : extrato ? 'importar'
    : editarCategorias ? 'categorias' : ajustes ? 'configuracoes' : excluindo ? 'excluir_conta' : zerando ? 'zerar_dados'
    : quadroMeses ? 'meses' : paginaAtual
  useEffect(() => marcarTela(telaDeUso), [telaDeUso])
  // Quem terminou as perguntas há pouco e ainda não viu (nem pulou) o tutorial recebe o convite sozinho, uma vez por abertura.
  useEffect(() => {
    const recemChegou = perfil.onboarding_em ? Date.now() - new Date(perfil.onboarding_em).getTime() < 3 * 86400000 : false
    if (!noPainel || d.carregando || !recemChegou || perfil.dispensadas.includes('tour')) return
    const t = window.setTimeout(() => setTour(true), 1200)
    return () => window.clearTimeout(t)
  }, [noPainel, d.carregando, perfil.onboarding_em, perfil.dispensadas]) // eslint-disable-line react-hooks/exhaustive-deps
  const categoriaDe = (l: Lancamento) => categoriaDoLanc(l, d.categorias, d.categoriasAntigas)
  const idCategoria = (l: Lancamento) => categoriaDe(l)?.id ?? ''

  useEffect(() => {
    const aoMudar = () => setPagina(paginaDoHash())
    window.addEventListener('hashchange', aoMudar)
    return () => window.removeEventListener('hashchange', aoMudar)
  }, [])
  // Jeito simples no celular: o topo fica só com o mês e o olho; idioma, suporte, tema e configurações vão para o
  // "Mais" da barra de baixo (que então sempre aparece). Veja docs/arquitetura-do-painel.md, seção 4.1.

  // Ao trocar de mês, os blocos da página sobem de novo (mesma animação da entrada).
  const primeiraVez = useRef(true)
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false
      return
    }
    if (semMovimento()) return
    document.querySelectorAll<HTMLElement>('.pagina > *, .kpis > *').forEach((el, i) =>
      el.animate(
        // só opacidade e deslocamento: animar 'filter' em blocos grandes engasga em tablet
        [{ opacity: 0.35, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { duration: 400, delay: Math.min(i, 5) * 30, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards' },
      ),
    )
  }, [mes, ano])

  const rolarAoTopo = useRef(false)
  const irPara = (p: Pagina) => {
    idaParaCartao.current = null
    const trocar = () => {
      setBancoAberto(null)
      setCartaoAberto(null)
      setCompraDestacada(null)
      setMais(false)
      setMenu(false)
      barra.fechar()
      setPagina(p)
    }
    if (mobile) {
      // Celular: a troca inteira vai numa transição (um desenho só, com a tela nova, que o toque seguinte pode
      // interromper). A barra de abas já acende a aba sozinha (Casca.tsx), então nada espera por esse desenho. O endereço
      // muda sem o evento "hashchange", que faria um segundo desenho com urgência; a volta ao topo é no mesmo quadro em
      // que a tela nova aparece, para a antiga não pular para cima antes.
      if (p === paginaAtual) { trocar(); window.scrollTo({ top: 0, behavior: semMovimento() ? 'auto' : 'smooth' }); return } // tocar na aba aberta sobe ao topo
      if (location.hash !== `#/${p}`) history.pushState(null, '', `#/${p}`)
      rolarAoTopo.current = true
      startTransition(trocar)
      return
    }
    trocar()
    location.hash = `/${p}`
    window.scrollTo({ top: 0 })
  }
  useLayoutEffect(() => {
    if (!rolarAoTopo.current) return
    rolarAoTopo.current = false
    window.scrollTo({ top: 0 })
  }, [paginaMostrada])

  // Compras de fatura renegociada saem das contas do mês: a fatura virou dívida, e o que sai do bolso são as parcelas dela.
  const comFaturas = v.cartoes && !cartoes.semTabela
  // só as renegociações mudam a conta: a chave evita refazer tudo a cada fatura marcada como paga
  const chaveRenegociadas = cartoes.faturasPagas.filter(renegociada).map((p) => `${p.cartao_id}${p.ano}${p.mes}`).join()
  // (compra que outra pessoa paga também sai: está na fatura, mas o gasto não é seu)
  const lancsComGuardados = useMemo(
    () => (comFaturas ? d.lancs.filter(contaNasSaidas(cartoes.faturasPagas)) : d.lancs),
    [d.lancs, chaveRenegociadas, comFaturas], // eslint-disable-line react-hooks/exhaustive-deps
  )
  // Saída que é dinheiro indo para o seu dinheiro guardado (Itaú → porquinho do PicPay) só muda de lugar: aparece na lista de
  // Lançamentos (`lancsComGuardados`), mas fica fora de tudo o que soma o que entrou e o que saiu.
  const lancsContados = useMemo(() => lancsComGuardados.filter((l) => !ehGuardado(l)), [lancsComGuardados])

  // O que você deve entra nas contas do mês; o que te devem fica à parte (só vira entrada quando você recebe).
  const dividasDevo = useMemo(() => d.dividas.filter((x) => !meDevem(x)), [d.dividas])
  // Em espera: a pessoa não vai pagar agora. Ficam fora dos números do mês, dos gráficos, da Início e do "Para fazer"; a
  // página Dívidas mostra à parte (e soma no total geral). O consultor e o conselheiro filtram sozinhos (lib/analise.ts).
  const dividasAtivas = useMemo(() => dividasDevo.filter((x) => !x.em_espera), [dividasDevo])
  const dividasEmEspera = useMemo(() => dividasDevo.filter((x) => x.em_espera), [dividasDevo])
  const dividasMeDevem = useMemo(() => d.dividas.filter(meDevem), [d.dividas])

  // Dia que vale para dizer o que está atrasado: hoje, ou o fim do mês aberto quando ele já passou.
  const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`
  // Cada mês é calculado com dívidas e caixa contínuos: nada precisa ser copiado à mão.
  // Compra em fatura ainda aberta (do mês de hoje em diante) não saiu: ela "vem aí" (`previsaoDoAno`). Sem isto, o Resumo
  // do ano, a média de gasto da reserva e o "Gastos do mês" contavam como gasto a fatura de novembro e dezembro, que a
  // Início do mesmo mês mostra como R$ 0 saído.
  const porMesCompleto = useMemo(() => {
    const agora = hoje.getFullYear() * 12 + hoje.getMonth() + 1
    const pagas = new Set(cartoes.faturasPagas.map((p) => `${p.cartao_id}|${p.ano}|${p.mes}`))
    return MESES_NOME.map((_, i) => {
      const m = i + 1
      const l = lancsContados.filter((x) => x.mes === m && x.ano === ano && !faturaEmAberto(x, pagas, Boolean(comFaturas), agora))
      const sit = situacaoDividas(dividasAtivas, d.saldos, d.pagamentos, ano, m, taxas, hojeIso)
      const ef = mesEfetivo(mesesVistos, ano, m)
      const temProprio = d.meses.some((x) => x.ano === ano && x.mes === m)
      // Meses futuros sem lançamentos ficam em branco, como na planilha.
      const vazio = !l.length && !temProprio && (ano * 12 + m > agora || (!sit.length && !ef.herdadoDe))
      // Mês futuro sem saldo informado: o saldo é desconhecido, não zero (a linha do gráfico para em vez de despencar).
      return { sit, ef, resumo: vazio ? null : resumoMes(l, sit, ef, taxas, idCategoria, ano * 12 + m > agora && !saldoInformado(ef)) }
    })
  }, [lancsContados, dividasAtivas, d.saldos, d.pagamentos, d.meses, mesesVistos, ano, taxas, d.categorias, hoje, cartoes.faturasPagas, comFaturas]) // eslint-disable-line react-hooks/exhaustive-deps
  const porMes = porMesCompleto.map((x) => x.resumo)
  // O que já aconteceu e o que ainda vem em cada mês (gráficos de fluxo).
  const contasFixas = contasComAdiantadas
  const contasSemTabela = contasDoBanco.semTabela
  const { faturasPagas, parciais: faturasParciais } = cartoes
  const contasNaPrevisao = Boolean(v.contas) && !contasSemTabela
  const comFaturasNaPrevisao = Boolean(comFaturas)
  const previsto = useMemo(() => {
    const p = previsaoDoAno({ lancs: lancsContados, lancsBaixas: d.lancs, faturasPagas, faturasParciais, comFaturas: comFaturasNaPrevisao, contas: contasNaPrevisao ? contasFixas : [], ano, taxas, hoje })
    if (!v.dividas) return p
    // As parcelas de dívida que ainda vão sair (do mês de hoje em diante), como no "Previsto no dia 30" da Início: sem
    // elas, o "Vai sobrar" do quadro do mês e o saldo de fim de mês ficavam maiores que a previsão da própria Início.
    const agora = hoje.getFullYear() * 12 + hoje.getMonth() + 1
    return p.map((x, i) => {
      const este = ano * 12 + i + 1
      if (este < agora) return x
      const dias = new Date(ano, i + 1, 0).getDate()
      const parcelas = parcelasPorDia({ situacao: porMesCompleto[i].sit, ano, mes: i + 1, dias, hoje: este === agora ? hoje.getDate() : 0, diaRef: hojeIso, soDoMes: este > agora })
      const total = parcelas.reduce((t, n) => t + n, 0)
      return total ? { ...x, vaiSair: Math.round((x.vaiSair + total) * 100) / 100 } : x
    })
  }, [lancsContados, d.lancs, faturasPagas, faturasParciais, comFaturasNaPrevisao, contasNaPrevisao, contasFixas, ano, taxas, hoje, v.dividas, porMesCompleto, hojeIso])

  // O saldo que passa de um mês para o outro: parte do que a pessoa informou e soma o que sobrou em cada mês até o aberto.
  const sobrasAntes = useMemo(() => sobrasPorMes(d.lancsAntesDoAno, comFaturas ? faturasPagas : []), [d.lancsAntesDoAno, comFaturas, faturasPagas])
  const saldoCorrido = useMemo(() => ({
    porMes: saldosDoAno({ inicial: d.saldoInicial, ano, previsto, antes: sobrasAntes, hoje }),
    inicial: d.saldoInicial,
    salvar: (novo: SaldoInicial | null) => void d.salvarSaldoInicial(novo),
  }), [d.saldoInicial, ano, previsto, sobrasAntes, hoje]) // eslint-disable-line react-hooks/exhaustive-deps

  // o mês aberto dia a dia (gráfico do mês na Início): o que já aconteceu até hoje e o que ainda vem
  const diaADia = useMemo(
    () => diaADiaDoMes({ lancs: lancsContados, lancsBaixas: d.lancs, faturasPagas, faturasParciais, comFaturas: comFaturasNaPrevisao, contas: contasNaPrevisao ? contasFixas : [], ano, mes, taxas, hoje }),
    [lancsContados, d.lancs, faturasPagas, faturasParciais, comFaturasNaPrevisao, contasNaPrevisao, contasFixas, ano, mes, taxas, hoje],
  )

  const lancsMes = lancsContados.filter((l) => l.mes === mes && l.ano === ano)
  const lancsMesComGuardados = lancsComGuardados.filter((l) => l.mes === mes && l.ano === ano)
  const { sit: situacao, ef: mesEf } = porMesCompleto[mes - 1]
  const aReceber = useMemo(
    () => situacaoDividas(dividasMeDevem, d.saldos, d.pagamentos, ano, mes, taxas, hojeIso),
    [dividasMeDevem, d.saldos, d.pagamentos, ano, mes, taxas, hojeIso],
  )
  const emEspera = useMemo(
    () => (dividasEmEspera.length ? situacaoDividas(dividasEmEspera, d.saldos, d.pagamentos, ano, mes, taxas, hojeIso) : []),
    [dividasEmEspera, d.saldos, d.pagamentos, ano, mes, taxas, hojeIso],
  )
  const diaRef = fimDoMes(ano, mes) < hojeIso ? fimDoMes(ano, mes) : hojeIso
  // as dívidas como foram cadastradas (parcela na moeda delas), para as listas dos formulários
  const dividasAbertas = [...situacao, ...emEspera, ...aReceber].filter((s) => s.restante > 0).map((s) => s.original)

  const mudarMes = (delta: number) => {
    let [a, m] = [ano, mes + delta]
    if (m < 1) [a, m] = [a - 1, 12]
    if (m > 12) [a, m] = [a + 1, 1]
    setAno(a)
    setMes(m)
  }

  const tarefa = async (msg: string, fn: () => Promise<unknown>) => {
    setOcupado(msg)
    try {
      await fn()
    } catch (e) {
      d.setErro(ehErroDeVersao(e)
        ? tx('Saiu uma versão nova do OpusCash. Feche esta janela e ele se atualiza sozinho; depois é só tentar de novo.')
        : textoDoErro(e))
    } finally {
      setOcupado(null)
    }
  }

  const importar = (f: File) =>
    tarefa(tx('Lendo a planilha…'), async () => {
      // A biblioteca de planilhas é pesada; só baixa quando alguém importa ou exporta.
      const { lerPlanilha, gravarImportacao } = await import('../lib/planilha')
      const meses = await lerPlanilha(f)
      if (arquivo.current) arquivo.current.value = ''
      if (!meses.length) return avisar(tx('Não encontrei abas de mês com dados nessa planilha. Cada aba precisa ter o mês e o ano no nome (ex.: OUTUBRO26 ou NOV 26) ou no título (ex.: CONTROLE FINANCEIRO JANEIRO/2024).'), tx('Nada para importar'))
      const lista = meses.map((m) => (m.lancs.length === 1 ? tx('{0}/{1}: 1 lançamento', MESES_NOME[m.mes - 1], m.ano) : tx('{0}/{1}: {2} lançamentos', MESES_NOME[m.mes - 1], m.ano, m.lancs.length))).join('\n')
      if (!(await confirmar(meses.length === 1
        ? tx('Encontrei 1 mês:\n\n{0}\n\nOs dados desse mês no app serão substituídos pelos da planilha. Quer continuar?', lista)
        : tx('Encontrei {0} meses:\n\n{1}\n\nOs dados desses meses no app serão substituídos pelos da planilha. Quer continuar?', meses.length, lista), { titulo: tx('Importar planilha'), botao: tx('Importar') }))) return
      setOcupado(tx('Salvando…'))
      await gravarImportacao(userId, meses)
      const ultimo = meses[meses.length - 1]
      if (ultimo.ano === ano) await d.recarregar()
      setAno(ultimo.ano)
      setMes(ultimo.mes)
    })

  const situacoesContas = useMemo(
    () => situacoesDoMes(contasComAdiantadas, d.lancs, ano, mes, undefined, taxas),
    [contasComAdiantadas, d.lancs, ano, mes, taxas],
  )
  const esfriar = () => {
    esfriando.current = true
    setTimeout(() => { esfriando.current = false }, 800)
  }

  // Como cada conta aparece nos lançamentos: o nome dela e tudo o que a pessoa já ligou a ela (deste e dos outros anos).
  const memoriaContas = useMemo(
    () => memoriaDasContas(contasComAdiantadas, [...d.lancs.filter((l) => l.conta_fixa_id), ...d.vinculosOutrosAnos], taxas),
    [contasComAdiantadas, d.lancs, d.vinculosOutrosAnos, taxas],
  )
  // De onde o formulário aprende o costume de cada descrição ("Uber" no Pix): o ano aberto, os meses recentes de outros anos e
  // as compras no cartão de todos os anos (lib/costume.ts).
  const aprendizado = useMemo(() => historicoParaAprender(d.lancs, d.lancsRecentes, cartoes.compras), [d.lancs, d.lancsRecentes, cartoes.compras])
  // Lançamento do mês que parece ser de cada conta ainda sem baixa (veio do extrato, por exemplo).
  const sugestoesVinculo = useMemo(
    () => sugestoesDoMes(situacoesContas, d.lancs, ano, mes, memoriaContas, perfil.dispensadas),
    [situacoesContas, d.lancs, ano, mes, memoriaContas, perfil.dispensadas], // eslint-disable-line react-hooks/exhaustive-deps
  )
  /** Depois de ligar `salvo` a uma conta: procura os parecidos dos outros meses e pergunta se também são dela. */
  const perguntarParecidos = (salvo: Lancamento, lancs: Lancamento[]) => {
    const conta = contas.contas.find((x) => x.id === salvo.conta_fixa_id)
    if (!conta) return
    const mem = memoriaDasContas([conta], [...lancs.filter((l) => l.conta_fixa_id), ...d.vinculosOutrosAnos], taxas).get(conta.id)!
    // com `salvo` na lista: é ele que marca o mês dele como já resolvido (cada conta tem um lançamento por mês)
    const itens = parecidosNosOutrosMeses(conta, mem, lancs, perfil.dispensadas)
    if (itens.length) setParecidos({ modelo: salvo, itens })
  }
  /** A conta já tem um lançamento ligado nesse mês? (o banco aceita só um por mês) */
  const contaOcupada = (contaId: string, l: Pick<Lancamento, 'id' | 'ano' | 'mes'>) =>
    d.lancs.some((x) => x.conta_fixa_id === contaId && x.ano === l.ano && x.mes === l.mes && x.id !== l.id)
  const ligarAConta = (lancId: string, contaId: string) => {
    const l = d.lancs.find((x) => x.id === lancId)
    if (!l || contaOcupada(contaId, l)) return
    const ligado = { ...l, conta_fixa_id: contaId }
    void d.updLanc(lancId, { conta_fixa_id: contaId })
    perguntarParecidos(ligado, d.lancs.map((x) => (x.id === lancId ? ligado : x)))
  }
  const recusarVinculos = (lancIds: string[], contaId: string) => {
    if (lancIds.length) mudarPerfil({ ...perfil, dispensadas: [...new Set([...perfil.dispensadas, ...lancIds.map((id) => chaveRecusa(contaId, id))])] })
  }

  const pagarConta = async (s: SituacaoConta, mudancas?: { valor?: number; data?: string; cotacao?: number; banco_id?: string | null }) => {
    if (s.baixa || baixando.current.has(s.conta.id) || esfriando.current) return
    // O dinheiro já está num lançamento (veio do extrato, ou foi lançado à mão)? Em vez de lançar de novo, usa esse.
    const sugerido = sugestoesVinculo.get(s.conta.id)
    if (sugerido && !mudancas) {
      const { lanc } = sugerido
      esfriando.current = true
      const usar = await confirmar(s.conta.tipo === 'entrada'
        ? tx('Já existe “{0}” de {1} em {2}. Ele é o recebimento de {3}?', lanc.descricao, fmtValor(lanc.valor), fmtDataCurta(lanc.data), s.conta.descricao)
        : tx('Já existe “{0}” de {1} em {2}. Ele é o pagamento de {3}?', lanc.descricao, fmtValor(lanc.valor), fmtDataCurta(lanc.data), s.conta.descricao),
        { titulo: tx('Já está lançado?'), botao: tx('Sim, usar este'), cancelar: tx('Não, lançar outro') })
      esfriar()
      if (usar) return ligarAConta(lanc.id, s.conta.id)
      recusarVinculos([lanc.id], s.conta.id)
    }
    // Conta em outra moeda sem cotação (combinada ou do dia): não grava nada por 1 por 1, pede a cotação.
    const baixa = lancamentoDaBaixa(s.conta, ano, mes, mudancas, taxas)
    esfriar()
    if (!baixa) return d.setErro(tx('Ainda não temos a cotação de {0}. Toque no lápis (“Outro valor ou outra data”) e informe a cotação do pagamento.', s.moeda ?? ''))
    baixando.current.add(s.conta.id)
    void d.addLanc(baixa).finally(() => baixando.current.delete(s.conta.id))
  }
  const desfazerBaixa = (s: SituacaoConta) => {
    // adiantada: o lançamento é de um mês anterior; apaga ele e tira a marca do mês desta conta
    if (s.adiantada) {
      const mesDaConta = s.vencimento.slice(0, 7)
      mudarPerfil({ ...perfil, dispensadas: perfil.dispensadas.filter((x) => !(ehChaveAdiantada(x) && x.startsWith(`adiantada:${s.conta.id}:${mesDaConta}:`))) })
    }
    if (s.baixa) void d.delLanc(s.baixa.id)
  }

  const mudarPerfil = (p: Perfil) => void d.salvarPerfil(p)
  /** Guarda que a pessoa viu a novidade (e, com ela, todas as anteriores): só a marca mais recente fica. */
  const vistaNovidade = (id: number) => mudarPerfil({ ...perfil, dispensadas: [...perfil.dispensadas.filter((x) => !x.startsWith('novidade:')), `novidade:${id}`] })
  const ligarModulo = (m: Modulo) => mudarPerfil({ ...perfil, modulos: { ...perfil.modulos, [m]: true } })
  const sugestao = useMemo(
    () => sugestoes(perfil, d.lancs, porMes.filter(Boolean).length, (l) => categoriaDe(l)?.papel === 'divida')[0] ?? null,
    // perfil muda de identidade a cada render; o que importa são os dados e as escolhas da pessoa
    [d.lancs, d.categorias, porMesCompleto, perfil.modulos, perfil.moedas, perfil.detalhe, perfil.dispensadas], // eslint-disable-line react-hooks/exhaustive-deps
  )

  // Conselheiro: lê os últimos meses fechados (de qualquer ano) e o mês atual, sem depender do mês que está aberto na tela.
  const lancsDosConselhos = useMemo(() => {
    const abertos = new Set(lancsComGuardados.map((l) => l.id))
    const outros = d.lancsRecentes.filter((l) => !abertos.has(l.id))
    // os guardados vão junto: o conselheiro e o consultor os reconhecem (não são gasto) e o consultor conta quanto foi guardado
    return [...lancsComGuardados, ...(comFaturas ? outros.filter(contaNasSaidas(cartoes.faturasPagas)) : outros)]
  }, [lancsComGuardados, d.lancsRecentes, chaveRenegociadas, comFaturas]) // eslint-disable-line react-hooks/exhaustive-deps
  // a comparação com o mês anterior (Início) lê os mesmos lançamentos, sem os guardados (não são gasto)
  const lancsComparar = useMemo(() => lancsDosConselhos.filter((l) => !ehGuardado(l)), [lancsDosConselhos])
  const comContasFixas = v.contas && !contas.semTabela
  const conselhos = useMemo(() => conselhosDe({
    hoje, lancs: lancsDosConselhos, categorias: d.categorias, categoriaDe: idCategoria, dividas: d.dividas, saldos: d.saldos,
    pagamentos: d.pagamentos, taxas, meses: mesesVistos, metas: d.metas, movimentosMeta: d.movimentosMeta, perfil,
    dividasSemJuros: d.dividasSemJuros, conferencias: d.conferencias, contas: comContasFixas ? contas.contas : [],
    compras: comFaturas ? cartoes.compras.filter(contaNasSaidas(cartoes.faturasPagas)) : [],
  }), [lancsDosConselhos, d.categorias, d.dividas, d.saldos, d.conferencias, d.pagamentos, taxas, mesesVistos, d.metas, d.movimentosMeta, d.dividasSemJuros, perfil.modulos, perfil.moedas, perfil.dispensadas, comFaturas, cartoes.compras, chaveRenegociadas, comContasFixas, contas.contas]) // eslint-disable-line react-hooks/exhaustive-deps

  // "Agora não": o conselho some até o mês que vem (se ainda for verdade, volta).
  const dispensarConselho = (id: string) => mudarPerfil({ ...perfil, dispensadas: dispensarPorUmMes(perfil.dispensadas, id, hoje) })

  // Consultor (lib/analise.ts): a análise completa, refeita sempre que qualquer dado muda (lançamento, compra no cartão,
  // dívida, conta do mês, meta, saldo de banco). Lê os 12 meses fechados e o atual, sem depender do mês aberto na tela.
  // as respostas "o mês está completo?" (marcas em perfil.dispensadas) mudam os meses das médias
  const marcasDosMeses = perfil.dispensadas.filter((x) => x.startsWith('mes-')).join('|')
  // o CDI do Banco Central, só quando alguma caixinha rende "% do CDI" (a tela Dinheiro guardado e o Cairo usam)
  const rendeNoCdi = d.bancos.some((b) => Object.values(b.cofres ?? {}).some((c) => c?.rende === 'cdi'))
  const { indices } = useIndices(rendeNoCdi ? `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-01` : null)
  const analise = useMemo(() => analisar({
    hoje, lancs: lancsDosConselhos, categorias: d.categorias, categoriaDe: idCategoria, dividas: d.dividas, saldos: d.saldos,
    pagamentos: d.pagamentos, taxas, meses: mesesVistos, metas: d.metas, movimentosMeta: d.movimentosMeta, perfil,
    dividasSemJuros: d.dividasSemJuros, contas: comContasFixas ? contas.contas : [],
    compras: comFaturas ? cartoes.compras.filter(contaNasSaidas(cartoes.faturasPagas)) : [],
    cartoes: comFaturas ? cartoes.cartoes : [], faturasPagas: comFaturas ? cartoes.faturasPagas : [], faturasParciais: comFaturas ? cartoes.parciais : [],
    memoria: d.memoria, planejamento: d.planejamento, bancos: d.bancos, conferencias: d.conferencias, indices: rendeNoCdi ? indices : undefined,
  }), [d.memoria, d.planejamento, d.bancos, d.conferencias, rendeNoCdi, indices, lancsDosConselhos, d.categorias, d.dividas, d.saldos, d.pagamentos, taxas, mesesVistos, d.metas, d.movimentosMeta, d.dividasSemJuros, perfil.modulos, perfil.moedas, perfil.moeda, comFaturas, cartoes.compras, cartoes.cartoes, cartoes.faturasPagas, cartoes.parciais, comContasFixas, contas.contas, hoje, marcasDosMeses]) // eslint-disable-line react-hooks/exhaustive-deps

  // O que o Kairo lê para comentar (lib/kairoDiz.ts e lib/naHora.ts): os lançamentos da análise e as compras no cartão de
  // todos os anos (a compra conta no dia em que foi feita), sem repetir
  const lancsDoKairo = useMemo(() => {
    if (!comFaturas) return lancsDosConselhos
    const ja = new Set(lancsDosConselhos.map((l) => l.id))
    return [...lancsDosConselhos, ...cartoes.compras.filter((l) => !ja.has(l.id))]
  }, [lancsDosConselhos, comFaturas, cartoes.compras])
  // A Análise do ano (lib/analiseDoAno.ts, pages/AnaliseDoAno.tsx): abre de 1º de dezembro a 31 de janeiro para quem usou o
  // app no ano. O que ela lê fica congelado ao abrir (nada muda no meio da apresentação); ao fechar, fica marcada como vista
  // (o Kairo para de oferecer, e o Consultor passa a dizer "Rever").
  const desbloqueioAno = useMemo(() => desbloqueioDoAno(lancsDoKairo, hojeIso), [lancsDoKairo, hojeIso])
  const anoVisto = perfil.dispensadas.includes(marcaDoAno(desbloqueioAno.ano))
  const [entradaDoAno, setEntradaDoAno] = useState<EntradaDoAno | null>(null)
  const abrirAnaliseDoAno = () => {
    if (!desbloqueioAno.pronto) return
    setEntradaDoAno({
      a: analise, ano: desbloqueioAno.ano, hojeIso, lancs: lancsDoKairo, nomeCategoria: (l) => categoriaDe(l)?.nome ?? '',
      devo: situacao, meDevem: aReceber, pagamentos: d.pagamentos, movimentosMeta: d.movimentosMeta, moeda: perfil.moeda,
    })
  }
  const fecharAnaliseDoAno = () => {
    setEntradaDoAno(null)
    if (location.hash === '#/analise-do-ano') history.replaceState(null, '', `#/${paginaAtual}`)
    const marca = marcaDoAno(desbloqueioAno.ano)
    if (!perfil.dispensadas.includes(marca)) mudarPerfil({ ...perfil, dispensadas: [...perfil.dispensadas, marca] })
  }
  // o endereço #/analise-do-ano abre direto (o link da novidade e os testes)
  const abriuPeloEndereco = useRef(false)
  useEffect(() => {
    if (abriuPeloEndereco.current || d.carregando || !desbloqueioAno.pronto || location.hash !== '#/analise-do-ano') return
    abriuPeloEndereco.current = true
    abrirAnaliseDoAno()
  }) // eslint-disable-line react-hooks/exhaustive-deps
  const estadoDoAno: EstadoDaAnaliseDoAno = {
    estado: desbloqueioAno, vista: anoVisto, abrir: abrirAnaliseDoAno,
    mostrar: desbloqueioAno.pronto || (desbloqueioAno.aberta && desbloqueioAno.mesesUsados > 0) || (hoje.getMonth() + 1 >= 10 && desbloqueioAno.mesesUsados > 0),
  }

  const kairoNaHoraDoLancamento = (r: RascunhoDoLancamento, semente: number) => naHoraDoLancamento({
    a: analise, hojeIso, lancs: lancsDoKairo, nomeCategoria: (l) => categoriaDe(l)?.nome ?? '', dividas: [...situacao, ...aReceber], pagamentos: d.pagamentos, semente,
  }, r)

  // Reanálise: a cada mudança feita pela pessoa, compara com a análise anterior e conta o que mudou (aviso no canto e
  // "O que mudou" na aba). Troca de ano, virada do dia, cotação nova e dados chegando não são mudança da pessoa: só
  // renovam a base de comparação (a chave abaixo muda e nada é avisado).
  const ultimoRetrato = useRef<{ r: Retrato; chave: string } | null>(null)
  const [reanalise, setReanalise] = useState<Reanalise | null>(null)
  const [avisoReanalise, setAvisoReanalise] = useState(false)
  const avisosDaAnalise = !perfil.dispensadas.includes('aviso-reanalise')
  // mexer no plano do mês não é mudança nos dados: só renova a base (sem aviso)
  const chaveDaBase = `${ano}|${hojeIso}|${JSON.stringify(d.planejamento)}|${JSON.stringify(taxas)}|${cartoes.carregado}|${contas.carregando}|${JSON.stringify(perfil.modulos)}|${perfil.moeda}|${investDados.carregado}|${invest.indices?.baixadoEm ?? 0}`
  useEffect(() => {
    if (d.carregando || !noPainel) return
    const r = retratoDe(analise)
    const antes = ultimoRetrato.current
    ultimoRetrato.current = { r, chave: chaveDaBase }
    if (!antes || antes.chave !== chaveDaBase) return
    const mudancas = compararRetratos(antes.r, r)
    if (!mudancas.length) return
    // o aviso vem do que a pessoa acabou de fazer: só aqui, depois da mudança nos dados, o estado é atualizado
    setReanalise({ em: new Date(), mudancas, nota: r.nota, notaAntes: antes.r.nota })
    // mudança feita pelo formulário de lançamento ou na revisão rápida: a nota vai numa linha do cartão do efeito
    // (components/Revisao.tsx), para não abrir dois avisos sobre a mesma coisa
    const doEfeito = Boolean(form) || Boolean(efeito) || revisando || salvandoDoForm.current > 0
    if (!doEfeito) setAvisoReanalise(true)
  }, [analise, chaveDaBase, d.carregando, noPainel]) // eslint-disable-line react-hooks/exhaustive-deps
  const fecharAvisoReanalise = useCallback(() => setAvisoReanalise(false), [])
  // o Atualizar do Consultor: lê de novo o que pode ter mudado fora desta aba (outro aparelho, outra aba aberta)
  const atualizarDados = async () => {
    await Promise.all([d.recarregar(), comFaturas ? cartoes.recarregar() : null, comContasFixas ? contasDoBanco.recarregar() : null])
  }

  // Memória do consultor (lib/memoria.ts): a cada análise, confere os passos cujo mês fechou e começa a acompanhar os novos.
  // Só com tudo carregado (cartões e contas também): um número tirado de dados pela metade daria um "não deu certo" falso.
  const tudoCarregado = !d.carregando && Boolean(d.perfil) && (!comFaturas || cartoes.carregado) && !contas.carregando && (!v.investimentos || investDados.carregado || investDados.semTabela)
  useEffect(() => {
    if (!tudoCarregado) return
    const nova = atualizarMemoria(d.memoria, analise, hoje)
    if (nova !== d.memoria) void d.salvarMemoria(nova)
  }, [analise, tudoCarregado]) // eslint-disable-line react-hooks/exhaustive-deps
  const escolherObjetivo = (o: Objetivo | null) => void d.salvarMemoria({ ...d.memoria, objetivo: o, objetivoEm: o ? new Date().toISOString() : null })
  const escolherFirmeza = (f: Firmeza) => void d.salvarMemoria({ ...d.memoria, firmeza: f })
  const responderMes = (mes: string, r: 'completo' | 'incompleto' | null) => mudarPerfil({ ...perfil, dispensadas: declararMes(perfil.dispensadas, mes, r) })
  // o atalho "Planejar o mês" da Início: vai para o Consultor e ele abre a mesa ao montar
  const [planejarAoAbrir, setPlanejarAoAbrir] = useState(false)
  const abrirPlanejamento = () => { setPlanejarAoAbrir(true); irPara('analise') }
  // o Kairo solto no canto das outras telas (components/KairoFlutuante.tsx): "Esconder o Kairo" grava em perfil.dispensadas
  const kairoVisivel = !perfil.dispensadas.includes('kairo-flutuante')
  const mudarKairo = (ligado: boolean) => mudarPerfil({
    ...perfil, dispensadas: ligado ? perfil.dispensadas.filter((x) => x !== 'kairo-flutuante') : [...new Set([...perfil.dispensadas, 'kairo-flutuante'])],
  })
  // a fase nova que o Kairo já comemorou com a pessoa (pages/Jornada.tsx): uma marca só, a da última
  const faseVista = (marca: string) => {
    if (perfil.dispensadas.includes(marca)) return
    mudarPerfil({ ...perfil, dispensadas: [...perfil.dispensadas.filter((x) => !x.startsWith('fase-vista:')), marca] })
  }
  const mudarAvisosDaAnalise = (ligado: boolean) => mudarPerfil({
    ...perfil, dispensadas: ligado ? perfil.dispensadas.filter((x) => x !== 'aviso-reanalise') : [...new Set([...perfil.dispensadas, 'aviso-reanalise'])],
  })

  // Pagar (o que você deve) ou receber (o que te devem): o valor sugerido é o atrasado ou a próxima parcela.
  const pagarDivida = (s: SituacaoDivida, valor?: number) => {
    // sem calendário nem parcela fixa, o valor fica em branco: a pessoa paga quanto puder
    // com juros de atraso estimados, o atrasado já vem com os juros
    const sugerido = valor ?? (sugeridoParaPagar(s, calendarioDe(s, diaRef)) || undefined)
    const recebe = meDevem(s.divida)
    abrirForm({
      preset: {
        tipo: recebe ? 'entrada' : 'saida', divida_id: s.divida.id,
        ...(recebe ? {} : { categoria_id: d.categorias.find((c) => c.papel === 'divida')?.id ?? null }),
        descricao: recebe ? tx('{0} – recebido', `${s.divida.descricao}${s.divida.pessoa ? ` (${s.divida.pessoa})` : ''}`) : tx('{0} – parcela', s.divida.descricao),
        // sem cotação da moeda da dívida não há valor na moeda principal: o formulário pede a cotação (não assume 1 por 1)
        valor: sugerido && sugerido > 0 && !s.semCotacao ? sugerido : undefined,
        // dívida em outra moeda: o pagamento abre nessa moeda, com o valor sugerido nela
        ...(s.moeda && sugerido && sugerido > 0 ? { moeda_original: s.moeda, valor_original: nativoDiv(s, sugerido) } : {}),
      },
    })
  }

  // Limite garantido que vem da caixinha do banco do cartão: o valor guardado nela hoje (tela Dinheiro guardado).
  const caixaHoje = mesEfetivo(d.meses, hoje.getFullYear(), hoje.getMonth() + 1).caixa
  const garantidoDe = (k: (typeof cartoes.cartoes)[number]) => garantidoDo(k, k.banco_id ? caixaHoje[k.banco_id]?.caixinha : 0)
  const faturas = comFaturas ? situacoesDosCartoes(cartoes.cartoes, cartoes.compras, cartoes.faturasPagas, ano, mes, undefined, garantidoDe, cartoes.parciais) : []
  // as faturas com o que pagar hoje: em Dívidas, no "Isso paga…" das saídas e no Planejamento, como dívida
  const faturasParaPagar = useMemo(
    () => (comFaturas ? faturasAPagar(cartoes.cartoes, cartoes.compras, cartoes.faturasPagas, cartoes.parciais, hojeIso) : []),
    [comFaturas, cartoes.cartoes, cartoes.compras, cartoes.faturasPagas, cartoes.parciais, hojeIso],
  )
  // faturas que venceram sem pagar (em qualquer cartão), para o alerta das dicas
  const faturasAtrasadas = faturas.flatMap((s) => [...s.atrasadas, ...(s.status === 'atrasada' ? [s] : [])].map((f) => ({ ...f, cartao: s.cartao })))

  // Editar uma parcela pode mudá-la de ano; as compras de outros anos só são lidas de novo ao recarregar.
  // Ligou o lançamento a uma conta do mês? Em seguida o app pergunta pelos parecidos dos outros meses.
  /** Dívida de um empréstimo (recebido ou feito): nasce zerada na véspera do lançamento, que então soma o valor emprestado. */
  const criarEmprestimo = ({ quem, data, sentido }: { quem: string; data: string; sentido: 'devo' | 'me_devem' }) => {
    const vespera = new Date(`${data}T12:00:00`)
    vespera.setDate(vespera.getDate() - 1)
    const pad = (n: number) => String(n).padStart(2, '0')
    return d.addDivida({
      descricao: sentido === 'devo' ? tx('Empréstimo do {0}', quem) : tx('Empréstimo para {0}', quem), pessoa: quem, sentido, valor_parcela: null, inicio: null,
      saldo: 0, data: `${vespera.getFullYear()}-${pad(vespera.getMonth() + 1)}-${pad(vespera.getDate())}`,
    })
  }

  /**
   * Saída guardada (Itaú → porquinho do PicPay): o saldo do banco de destino sobe e o da conta de origem desce, no mês do
   * lançamento. Desfaz o que o lançamento de antes tinha feito e aplica o de agora, então editar ou apagar também acerta.
   */
  // Os meses como estão agora, mesmo entre uma gravação e a tela refazer (a fila de gravações abaixo parte sempre deste valor).
  const mesesAgora = useRef(d.meses)
  useEffect(() => { mesesAgora.current = d.meses }, [d.meses])
  const ajustarSaldos = async (antes?: Lancamento, depois?: Lancamento): Promise<boolean> => {
    let ok = true
    const r = ajustarMeses(mesesAgora.current, antes, depois)
    mesesAgora.current = r.meses
    for (const m of r.mudados) {
      if (!(await d.salvarMes(m.ano, m.mes, { caixa: m.caixa, moedas: m.moedas }))) ok = false
    }
    if (!ok) d.setErro(tx('O lançamento foi salvo, mas não consegui acertar os saldos em Dinheiro guardado. Confira lá.'))
    return ok
  }
  // Uma gravação por vez: "Salvar e lançar outro" ou duas edições seguidas não podem partir dos mesmos saldos.
  const fila = useRef<Promise<unknown>>(Promise.resolve())
  const emFila = (fazer: () => Promise<unknown>) => { fila.current = fila.current.then(fazer, fazer).catch(() => undefined) }
  /**
   * Operação de investimento ligada a uma conta (lib/invest/saldos.ts): aplicar tira o dinheiro da conta, resgatar e receber
   * provento põem de volta. Desfaz o que a operação de antes tinha feito e aplica o de agora, na mesma fila dos lançamentos.
   */
  const ajustarSaldosDaOperacao = (antes?: Operacao, depois?: Operacao) => emFila(async () => {
    const cotacao = (o: Operacao) => (o.moeda && o.moeda !== perfil.moeda ? taxas[o.moeda] ?? 1 : 1)
    const efeitos = [...(antes ? efeitosDaOperacao(antes, -1, cotacao(antes)) : []), ...(depois ? efeitosDaOperacao(depois, 1, cotacao(depois)) : [])]
    if (!efeitos.length) return
    const r = ajustarMesesComEfeitos(mesesAgora.current, efeitos)
    mesesAgora.current = r.meses
    let ok = true
    for (const m of r.mudados) {
      if (!(await d.salvarMes(m.ano, m.mes, { caixa: m.caixa, moedas: m.moedas }))) ok = false
    }
    if (!ok) d.setErro(tx('A operação foi salva, mas não consegui acertar o saldo da conta em Dinheiro guardado. Confira lá.'))
  })
  /**
   * Fatura paga com o cofrinho (a caixinha do banco): tira o valor da caixinha no mês do pagamento (ou devolve, ao desfazer).
   * Na mesma fila dos lançamentos. Devolve false se não deu para gravar os saldos.
   */
  const ajustarCaixinha = (efeitos: EfeitoDatado[]) => new Promise<boolean>((fim) => emFila(async () => {
    const r = ajustarMesesComEfeitos(mesesAgora.current, efeitos)
    mesesAgora.current = r.meses
    let ok = true
    for (const m of r.mudados) {
      if (!(await d.salvarMes(m.ano, m.mes, { caixa: m.caixa, moedas: m.moedas }))) ok = false
    }
    if (!ok) d.setErro(tx('O pagamento foi salvo, mas não consegui acertar a caixinha em Dinheiro guardado. Confira lá.'))
    fim(ok)
  }))

  /**
   * Guardar ou resgatar pela tela Dinheiro guardado: vira um lançamento ligado ao lugar (como "Dinheiro guardado" do
   * formulário), então sai da conta escolhida (ou volta para ela) e não conta como gasto nem como entrada. Sem conta, só o
   * lugar muda. Na mesma fila dos lançamentos. Devolve false se não gravou.
   */
  const moverGuardado = (m: MovimentoDoGuardado) => new Promise<boolean>((fim) => emFila(async () => {
    const [ano, mes] = [Number(m.data.slice(0, 4)), Number(m.data.slice(5, 7))]
    const salvo = await salvarLancamento({
      ano, mes, data: m.data, tipo: m.tipo === 'guardar' ? 'saida' : 'entrada', valor: Math.round(m.valor * 100) / 100,
      descricao: m.descricao, categoria_id: null, banco_id: m.conta, guardado_banco_id: m.banco, guardado_tipo: m.lugar, guardado_saldo: true,
    })
    fim(Boolean(salvo))
  }))

  // ---------- estorno (migração 40): a compra ou o gasto que voltou, inteiro ou em parte ----------
  const semEstorno = useSemEstorno()
  /** As parcelas da compra (de qualquer ano) ou o lançamento sozinho. */
  const partesDoEstorno = (l: Lancamento) => (l.compra_id ? cartoes.compras.filter((x) => x.compra_id === l.compra_id) : [l])
  const gravarEstorno = async (l: Lancamento, plano: MudancaDeEstorno[] | null): Promise<boolean> => {
    if (!plano?.length) return false
    if (l.cartao_id) return cartoes.moverParcelas(plano)
    let ok = true
    for (const m of plano) {
      const antes = d.lancs.find((x) => x.id === m.id)
      const gravou = await d.updLanc(m.id, m.patch)
      if (gravou && antes) await ajustarSaldos(antes, { ...antes, ...m.patch })
      ok &&= gravou
    }
    return ok
  }
  const estornar = (l: Lancamento, quanto: number, quando: string) => gravarEstorno(l, planoDoEstorno(partesDoEstorno(l), quanto, quando))
  const desfazerEstorno = (l: Lancamento) => gravarEstorno(l, planoDesfazerEstorno(partesDoEstorno(l)))

  const salvarLancamento = async (l: Omit<Lancamento, 'id'>, id?: string) => {
    const antes = id ? d.lancs.find((x) => x.id === id) : undefined
    const lancs = d.lancs
    let salvo: Lancamento | undefined
    // Pagamento de dívida com juros de atraso estimados: antes de gravar, os juros até o dia do pagamento viram valor real
    // (senão o pagamento abateria só o valor sem juros e o atraso pareceria pago).
    // (os juros só existem na situação do mês de hoje, que pode não ser o mês aberto nem do ano aberto)
    // todas as suas, inclusive as em espera: pagar uma delas também acerta os juros do atraso
    const situacaoHoje = situacaoDividas(dividasDevo, d.saldos, d.pagamentos, hoje.getFullYear(), hoje.getMonth() + 1, taxas, hojeIso)
    const sd = !id && l.divida_id && l.data ? situacaoHoje.find((x) => x.divida.id === l.divida_id) : undefined
    let lanc: Omit<Lancamento, 'id'> | null = l
    if (sd?.atraso && l.data && !aumentaDivida(l.tipo, sd.divida) && (!sd.divida.conferido_em || l.data > sd.divida.conferido_em)) {
      const quando = l.data < hojeIso ? l.data : hojeIso
      const cal = calendarioDe(sd, quando)
      const juros = quando === hojeIso ? sd.jurosAtraso : jurosDoAtraso(sd, cal, quando).total
      if (juros >= 0.01 && (sd.divida.partes?.length || sd.moeda)) {
        // com partes, os juros entram no valor de cada parcela atrasada (o calendário sai delas) e o pagamento abate tudo
        await d.conferirDivida(sd, cal, sd.restante + juros, quando, 'pagar')
      } else if (juros >= 0.01) {
        // Parcela fixa: o calendário não tem onde guardar juros de uma parcela. Os juros pagos viram uma saída à parte (como os
        // juros de fatura) e só o resto abate a dívida; o que ficar de juros sem pagar entra no saldo.
        const pagoDeJuros = Math.min(l.valor, Math.round(juros * 100) / 100)
        const resto = Math.round((l.valor - pagoDeJuros) * 100) / 100
        salvo = await d.addLanc({ ...l, divida_id: null, valor: pagoDeJuros, valor_original: null, moeda_original: null, descricao: tx('Juros do atraso – {0}', sd.divida.descricao) })
        const semPagar = Math.round((juros - pagoDeJuros) * 100) / 100
        if (semPagar >= 0.01) await d.ajustarValorDivida(sd.divida.id, semPagar)
        await d.updDivida(sd.divida.id, { conferido_em: quando })
        lanc = resto >= 0.01 ? { ...l, valor: resto } : null
      }
    }
    if (!id) {
      if (lanc) salvo = await d.addLanc(lanc)
      // só mexe nos saldos depois de o lançamento estar gravado (com o vínculo, para poder desfazer)
      // se os saldos não gravarem, o lançamento diz que não mexeu neles (senão apagar depois desfaria o que nunca foi feito)
      if (salvo && !(await ajustarSaldos(undefined, salvo)) && salvo.guardado_saldo) await d.updLanc(salvo.id, { guardado_saldo: false })
    } else {
      const gravou = await d.updLanc(id, l)
      if (antes) salvo = { ...antes, ...l }
      if (gravou) await ajustarSaldos(antes, salvo)
      // quem paga vale para a compra inteira: as outras parcelas acompanham (a parcela pode ser de outro ano)
      const parcela = antes ?? cartoes.compras.find((x) => x.id === id)
      if (gravou && parcela?.compra_id && 'pago_por' in l && (l.pago_por ?? null) !== (parcela.pago_por ?? null)) {
        await cartoes.atualizarCompra(parcela.compra_id, { pago_por: l.pago_por ?? null })
      }
      if (parcela?.cartao_id) await cartoes.recarregar()
    }
    if (salvo?.conta_fixa_id && salvo.conta_fixa_id !== antes?.conta_fixa_id) {
      perguntarParecidos(salvo, [...lancs.filter((x) => x.id !== salvo.id), salvo])
    }
    return salvo
  }
  /** Parcela que caiu antes da hora: o lançamento fica no mês em que caiu e a conta de `mes` (AAAA-MM) fica resolvida. */
  const marcarAdiantada = (contaId: string, mes: string, l: Lancamento) => {
    if (!l.data) return
    mudarPerfil({ ...perfil, dispensadas: [...perfil.dispensadas, chaveAdiantada(contaId, mes, l.id, l.data)] })
  }

  // Contas fixas e cartões entram na Início pelos lugares reservados para eles (zona "O que fazer" e indicadores).
  const comContas = v.contas && !contas.semTabela
  // a dívida já ligada ao lançamento aberto continua na lista, mesmo quitada
  const ligadaAoForm = form?.inicial?.divida_id ? d.dividas.find((x) => x.id === form.inicial?.divida_id) : undefined
  const dividasDoForm = ligadaAoForm && !dividasAbertas.some((x) => x.id === ligadaAoForm.id) ? [...dividasAbertas, ligadaAoForm] : dividasAbertas
  const comCartoes = comFaturas
  // Indicador zerado no topo só ocupa atenção: a fatura entra quando há fatura no mês.
  // pago em parte: o indicador mostra o que falta pagar, como a tela Cartões
  const emParte = faturas.some((f) => !f.paga && f.pagoEmParte > 0)
  const totalFaturas = comCartoes ? (emParte ? totalFaturasAPagar(faturas) : totalFaturasDoMes(faturas)) : 0
  const comKpiContas = comContas && situacoesContas.length > 0
  const kpisExtras = comKpiContas || totalFaturas > 0 ? (
    <>
      {comKpiContas && <Kpi rotulo={tx('Falta pagar no mês')} valor={faltaPagarNoMes(situacoesContas)} cor={COR.divida} icone="calendario" aoClicar={() => irPara('contas')} />}
      {totalFaturas > 0 && <Kpi rotulo={emParte ? tx('Falta da fatura') : tx('Fatura do cartão')} valor={totalFaturas} cor={COR.investimentos} icone="cartao" aoClicar={() => irPara('cartoes')} />}
    </>
  ) : undefined

  // quando foi a última revisão e o último lançamento gravado (lib/revisao.ts)
  const estadoRevisao = useMemo(
    () => estadoDaRevisao({ revisao: d.revisao, ultimo: ultimoRegistro([...d.lancs, ...d.lancsRecentes]), temDados, hoje }),
    [d.revisao, d.lancs, d.lancsRecentes, temDados, hoje],
  )

  const ctx: Ctx = {
    kpisExtras,
    blocos: {
      contas: comContas ? <BlocoContasDoMes completo={perfil.detalhe === 'detalhado'} situacoes={situacoesContas} aoAbrir={() => irPara('contas')} aoPagar={pagarConta} /> : undefined,
      cartoes: comCartoes ? <BlocoCartoes situacoes={faturas} aoAbrir={() => irPara('cartoes')} /> : undefined,
    },
    busca, setBusca,
    saldoCorrido,
    revisao: { dados: d.revisao, estado: estadoRevisao },
    revisar: () => {
      // a revisão é sempre do mês de hoje
      setAno(hoje.getFullYear()); setMes(hoje.getMonth() + 1)
      setEfeito(null); setRevisando(true)
    },
    mudarRevisao: d.salvarRevisao,
    ano, mes, d, cartoes, faturas, lancsMes, lancsAno: lancsContados, lancsComparar, lancsMesComGuardados, lancsAnoComGuardados: lancsComGuardados, situacao, aReceber, emEspera, diaRef, mesEf, porMes, previsto, diaADia, mobile,
    celular: d.celular, salvarCelular: d.salvarCelular,
    perfil, v, taxas, sugestao,
    aceitarSugestao: (s: Sugestao) => mudarPerfil(s.aplicar(perfil)),
    recusarSugestao: (s: Sugestao) => mudarPerfil({ ...perfil, dispensadas: [...perfil.dispensadas, s.id] }),
    dispensar: (id: string) => mudarPerfil({ ...perfil, dispensadas: [...new Set([...perfil.dispensadas, id])] }),
    conselhos, dispensarConselho,
    conselhosSemDados: faltamDadosParaConselhos({ lancs: lancsDosConselhos, dividas: d.dividas, hoje, categorias: d.categorias, categoriaDe: idCategoria, contas: comContasFixas ? contas.contas : [], marcas: perfil.dispensadas }),
    conselhosDispensados: avisosDispensadosNoMes(perfil.dispensadas, hoje),
    invest, ajustarSaldosDaOperacao, ajustarCaixinha, moverGuardado, indices: rendeNoCdi ? indices : undefined,
    analise, analiseDoAno: estadoDoAno, reanalise, atualizarDados, idUsuario: userId, avisosDaAnalise, mudarAvisosDaAnalise, kairoVisivel, mudarKairo, faseVista, memoria: d.memoria, escolherObjetivo, escolherFirmeza, responderMes,
    abrirPlanejamento, planejarAoAbrir, planejamentoAberto: () => setPlanejarAoAbrir(false), gosto: d.gosto, salvarGosto: d.salvarGosto, planejamento: d.planejamento, salvarPlanejamento: d.salvarPlanejamento,
    ligarModulo,
    personalizar: () => setAjustes('painel'),
    mudarDetalhe: (x) => mudarPerfil({ ...perfil, detalhe: x }),
    categorias: d.categorias,
    categoriaDe,
    gerenciarCategorias: () => (d.categoriasAntigas
      ? d.setErro(tx('Para criar e editar categorias, falta atualizar o banco de dados: rode supabase/migracao-05-categorias.sql no SQL Editor do Supabase.'))
      : setEditarCategorias(true)),
    importar: () => arquivo.current?.click(),
    importarExtrato: () => setExtrato(true),
    organizarNomes: () => setOrganizar(true),
    contaNova: !d.carregando && !temDados,
    r: resumoMes(lancsMes, situacao, mesEf, taxas, idCategoria),
    anterior: mes > 1 ? porMes[mes - 2] : null,
    irPara,
    irParaMes: setMes,
    irParaAno: setAno,
    novoLancamento: (tipo) => abrirForm({ tipo }),
    editarLancamento: (l) => abrirForm({ inicial: l }),
    novaCompraNoCartao: (cartaoId) => abrirForm({ tipo: 'saida', cartaoId }),
    pagarDivida,
    contas, situacoesContas, pagarConta, desfazerBaixa,
    memoriaContas,
    sugestaoDaConta: (id) => (comContas ? sugestoesVinculo.get(id) : undefined),
    ligarAConta,
    recusarVinculo: (lancId, contaId) => recusarVinculos([lancId], contaId),
    cartaoAberto, compraDestacada,
    faturasAPagar: faturasParaPagar,
    pagarFatura: (chave, inicial, depois) => setPagandoFatura({ chave, inicial, depois }),
    verCartao: (cartaoId) => { irPara('cartoes'); setCartaoAberto(cartaoId) },
    bancoAberto,
    abrirBanco: (id) => {
      irPara('patrimonio')
      setBancoAberto(id ?? 'sem')
    },
  }

  // a lista de contas deste aparelho (lib/contas.ts) mostra o nome e a foto como aqui
  const contasDoAparelho = useContasSalvas()
  // a foto do mês aberto: o antes e o depois de cada lançamento (o efeito que aparece ao fechar o formulário)
  const { foto: fotoAgora, ateEntrada } = useFotoDoMes(ctx, hoje)
  useEffect(() => { atualizarConta(userId, { nome: perfil.nome.trim() || undefined, foto: d.foto }) }, [userId, perfil.nome, d.foto, contasDoAparelho])

  // Primeiro acesso: as perguntas montam o painel antes de qualquer coisa.
  if (carregandoPerfil) return <Esqueleto />
  if (perguntar) {
    return (
      <Suspense fallback={<Esqueleto />}>
      <Questionario
        inicial={perfil.nome || !nomeConta ? perfil : { ...perfil, nome: nomeConta }}
        foto={d.foto}
        aoMudarFoto={(f) => void d.salvarFoto(f)}
        aoConcluir={(p, importar) => {
          marcarUso(refazendo ? 'questionario_refez' : 'questionario_terminou', { modo: p.detalhe })
          mudarPerfil(p); setRefazendo(false); irPara('inicio')
          if (importar) setExtrato(true)
          else if (!perfil.dispensadas.includes('tour')) window.setTimeout(() => setTour(true), 700)
        }}
        aoCancelar={refazendo ? () => setRefazendo(false) : undefined}
      />
      </Suspense>
    )
  }

  const trocarTema = (e: React.MouseEvent) => definirTema(tema === 'escuro' ? 'claro' : 'escuro', { x: e.clientX, y: e.clientY })
  const nome = perfil.nome.trim() || email.split('@')[0]
  const iniciais = nome.split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase() ?? '').join('')
  // contas atrasadas ou vencendo hoje: viram o alerta do Início
  const avisos = comContas ? situacoesContas.filter((s) => s.conta.tipo === 'saida' && (s.estado === 'atrasada' || s.estado === 'vence_hoje')) : []
  const buscar = (q: string) => {
    setBusca(q)
    // a busca de Lançamentos e a dos Cartões são a mesma: digitar em Cartões refina o resultado de lá
    if (paginaAtual !== 'lancamentos' && paginaAtual !== 'cartoes') irPara('lancamentos')
  }

  // Dicas que se revezam no pé do menu lateral: primeiro o que pede atenção, depois atalhos úteis.
  const faltaDividas = situacao.reduce((a, s) => a + s.restanteHoje, 0)
  const atrasoDevo = situacao.reduce((a, s) => a + atrasadoHoje(s, calendarioDe(s, diaRef)), 0)
  const atrasoReceber = aReceber.reduce((a, s) => a + (calendarioDe(s, diaRef)?.emAtraso ?? 0), 0)
  // Primeiro os alertas de hoje (contas, faturas, parcelas atrasadas); depois até 3 conselhos do conselheiro (lib/conselheiro.ts);
  // as dicas genéricas só aparecem enquanto o conselheiro não tem nada a dizer.
  const alertas: Dica[] = [
    ...(avisos.length ? [{
      id: 'contas', alerta: true, icone: 'sino', botao: tx('Ver contas'), acao: () => irPara('contas'),
      titulo: avisos.length === 1 ? tx('1 conta pede atenção.') : tx('{0} contas pedem atenção.', avisos.length),
    }] : []),
    ...(faturasAtrasadas.length ? [{
      id: 'faturas', alerta: true, icone: 'cartao', botao: tx('Resolver'), acao: () => irPara('cartoes'),
      titulo: faturasAtrasadas.length === 1
        ? tx('A fatura {0} de {1} venceu.', faturasAtrasadas[0].cartao.nome, nomeDaFatura(faturasAtrasadas[0].ano, faturasAtrasadas[0].mes, ano))
        : tx('{0} faturas venceram sem pagar.', faturasAtrasadas.length),
    }] : []),
    ...(v.dividas && atrasoDevo > 0 ? [{
      id: 'dividas-atraso', alerta: true, icone: 'relogio', botao: tx('Ver dívidas'), acao: () => irPara('dividas'),
      titulo: tx('{0} de parcelas atrasadas.', fmtValor(atrasoDevo)),
    }] : []),
    ...(v.dividas && atrasoReceber > 0 ? [{
      id: 'receber-atraso', icone: 'receber', botao: tx('Cobrar'), acao: () => irPara('dividas'),
      titulo: tx('Te devem {0} que já venceu.', fmtValor(atrasoReceber)),
    }] : []),
  ]
  const dicasDoConselheiro: Dica[] = conselhos.slice(0, 3).map((c) => ({
    id: c.id, alerta: c.gravidade === 'urgente', icone: c.icone, titulo: c.titulo, botao: c.botao, acao: () => irPara(c.destino), kairo: humorDoTom(c.gravidade),
    dispensar: () => dispensarConselho(c.id),
  }))
  const dicasGenericas: Dica[] = [
    { id: 'lancar', icone: 'mais', botao: tx('Lançar agora'), acao: () => abrirForm({}), titulo: tx('Lançou o que gastou hoje?') },
    ...(d.lancs.length < 40 ? [{ id: 'importar', icone: 'relatorio', botao: tx('Importar extrato'), acao: () => setExtrato(true), titulo: tx('Tem um extrato ou planilha? Traga tudo de uma vez.') }] : []),
    ...(v.dividas && faltaDividas > 0 ? [{
      id: 'dividas', icone: 'divida', botao: tx('Ver dívidas'), acao: () => irPara('dividas'), titulo: tx('Faltam {0} nas dívidas.', fmtValor(faltaDividas)),
    }] : []),
    v.metas
      ? { id: 'metas', icone: 'meta', botao: tx('Ver metas'), acao: () => irPara('metas'), titulo: tx('Guarde um pouco para as suas metas.') }
      : { id: 'metas', icone: 'meta', botao: tx('Criar meta'), acao: () => { ligarModulo('metas'); irPara('metas') }, titulo: tx('Tem um sonho para juntar dinheiro?') },
    { id: 'controle', icone: 'ajustes', botao: tx('Personalizar'), acao: () => setAjustes(true), titulo: tx('Mais controle para o seu dinheiro.') },
    {
      id: 'backup', icone: 'exportar', botao: tx('Baixar backup'), titulo: tx('Guarde uma cópia dos seus dados.'),
      acao: () => tarefa(tx('Preparando o backup…'), async () => (await import('../lib/planilha')).exportarBackup()),
    },
    {
      id: 'tema', icone: tema === 'escuro' ? 'sol' : 'lua', botao: tx('Trocar tema'), titulo: tema === 'escuro' ? tx('Que tal o tema claro?') : tx('Que tal o tema escuro?'),
      acao: () => definirTema(tema === 'escuro' ? 'claro' : 'escuro', { x: 130, y: innerHeight - 110 }),
    },
  ]
  const dicas: Dica[] = [...alertas, ...(dicasDoConselheiro.length ? dicasDoConselheiro : dicasGenericas)]

  // fora do Consultor (ele já está no topo de lá), fora do tutorial e enquanto o aviso "Analisei a mudança" (que é ele falando) não está na tela
  const kairoSolto = noPainel && kairoVisivel && !tour && paginaAtual !== 'analise' && !(avisoReanalise && reanalise && avisosDaAnalise) && !d.carregando && temDados && (
    <KairoFlutuante pagina={paginaAtual} nome={(perfil.nome.trim() || '').split(/\s+/)[0] ?? ''} a={analise} conselhos={conselhos} vistas={perfil.dispensadas} irPara={irPara} aoDispensar={dispensarConselho}
      aoPlanejar={abrirPlanejamento} aoEsconder={() => mudarKairo(false)} idUsuario={userId} aoAbrirAno={abrirAnaliseDoAno}
      dados={{
        lancs: lancsDoKairo, nomeCategoria: (l) => categoriaDe(l)?.nome ?? '', devo: situacao, meDevem: aReceber, pagamentos: d.pagamentos,
        metas: v.metas ? d.metas : [], movimentosMeta: d.movimentosMeta,
        // as contas do mês valem quando o mês aberto é o de hoje
        contas: comContasFixas && ano === hoje.getFullYear() && mes === hoje.getMonth() + 1 ? situacoesContas : [],
        // a Análise do ano pronta e ainda não vista: ele conta em qualquer tela
        anoPronto: desbloqueioAno.pronto && !anoVisto ? desbloqueioAno.ano : null,
      }} />
  )

  const menuItens = (
    <>
      <button onClick={() => setAjustes(true)}><Icone nome="engrenagem" /> {tx('Configurações')}</button>
      {assinatura && !noAppAndroid && <button onClick={() => setAjustes('assinatura')}><Icone nome="cartao" /> {tx('Assinatura')}</button>}
      <button onClick={() => setSuporte('lista')}><Icone nome="conversa" /> {tx('Suporte')}{respostasNovas > 0 && <span className="menu-aviso">{respostasNovas}</span>}</button>
      <button onClick={() => setTour(true)}><Icone nome="ideia" /> {tx('Ver o tutorial')}</button>
      <button onClick={trocarTema}><Icone nome={tema === 'escuro' ? 'sol' : 'lua'} /> {tema === 'escuro' ? tx('Tema claro') : tx('Tema escuro')}</button>
      <button onClick={() => setExtrato(true)}><Icone nome="relatorio" /> {tx('Importar extrato')}</button>
      <button onClick={() => arquivo.current?.click()}><Icone nome="importar" /> {tx('Importar planilha')}</button>
      <button onClick={() => tarefa(tx('Preparando o backup…'), async () => (await import('../lib/planilha')).exportarBackup())}>
        <Icone nome="exportar" /> {tx('Baixar backup')}
      </button>
      <ContasNoMenu userId={userId} />
      <button onClick={() => void sairParaOsPerfis()}><Icone nome="sair" /> {tx('Sair')}</button>
    </>
  )

  // Pedaços que o computador e o celular mostram iguais: avisos do topo, a tela aberta e as janelas.
  const faixasDoTopo = (
    <>
    <AvisoTeste assinatura={assinatura ?? null} userId={userId} moeda={perfil.moeda} adiar={tour} />

    {/* no app da Play Store não há link para pagamento (lib/appAndroid.ts) */}
    {assinatura?.status === 'past_due' && !noAppAndroid && (
      <div className="alerta" role="status">
        <span>{tx('Não conseguimos cobrar seu cartão. Atualize a forma de pagamento para não perder o acesso.')}</span>
        <button className="link" onClick={() => void irParaStripe('stripe-portal').then((m) => m && avisar(m))}>{tx('Atualizar cartão')}</button>
      </div>
    )}

    {/* o Pix de 30 dias não renova sozinho: avisa nos últimos dias */}
    {emPix(assinatura ?? null) && diasDePix(assinatura ?? null) <= 5 && !noAppAndroid && (
      <div className="alerta" role="status">
        <span>{diasDePix(assinatura ?? null) === 1 ? tx('Seu acesso por Pix termina em menos de 1 dia. Renove para não perder o acesso.') : tx('Seu acesso por Pix termina em {0} dias. Renove para não perder o acesso.', diasDePix(assinatura ?? null))}</span>
        <button className="link" onClick={() => void irParaStripe('stripe-checkout', 'BRL', 'pix').then((m) => m && avisar(m))}>{tx('Renovar com Pix')}</button>
        <button className="link" onClick={() => setAjustes('assinatura')}>{tx('Ver assinatura')}</button>
      </div>
    )}

    {d.perfilSemTabela && (
      <div className="alerta aviso-migracao" role="status">
        {tx('Falta atualizar o banco de dados para guardar suas preferências e usar outras moedas. Rode {0}', ' ')}<code>supabase/migracao-04-perfil-e-moedas.sql</code> {tx('no SQL Editor do Supabase.')}
      </div>
    )}

    {avisoFatura && (
      <div className="alerta aviso-ok" role="status">
        <span>
          {avisoFatura.depoisDoFechamento
            ? <>{tx('Compra lançada na fatura de')} <b>{nomeDaFatura(avisoFatura.ano, avisoFatura.mes, avisoFatura.anoCompra)}</b> {tx('do {0}, porque a fatura anterior já fechou (dia {1}).', avisoFatura.cartao, avisoFatura.fechamento)}</>
            : <>{tx('Compra lançada na fatura de')} <b>{nomeDaFatura(avisoFatura.ano, avisoFatura.mes, avisoFatura.anoCompra)}</b> {tx('do {0}.', avisoFatura.cartao)}</>}
        </span>
        <span>
          {!(paginaAtual === 'cartoes' && ano === avisoFatura.ano && mes === avisoFatura.mes && cartaoAberto === avisoFatura.cartaoId) && (
            <button className="link" onClick={() => {
              setAno(avisoFatura.ano); setMes(avisoFatura.mes); setAvisoFatura(null)
              irPara('cartoes'); setCartaoAberto(avisoFatura.cartaoId); setCompraDestacada(avisoFatura.compraId)
            }}>{tx('Ver fatura')}</button>
          )}
          {' '}<button className="link" onClick={() => setAvisoFatura(null)}>{tx('Fechar')}</button>
        </span>
      </div>
    )}

    <FaixaSemInternet />

    {d.erro && (
      <div className="alerta" role="alert">
        <span>{tx('Não deu certo. Tente de novo.')} <small>{tx('Detalhe: {0}', d.erro)}</small></span>
        <button className="link" onClick={() => d.setErro(null)}>{tx('Fechar')}</button>
      </div>
    )}
    </>
  )
  const telas = (noCelular: boolean) => (
    <Suspense fallback={null}>
    {paginaMostrada === 'inicio' && (noCelular ? <InicioMovel c={ctx} aoMudarTom={mudarTom} /> : <Inicio {...ctx} />)}
    {paginaMostrada === 'lancamentos' && (noCelular ? <LancamentosMovel c={ctx} aoMudarTom={mudarTom} /> : <Lancamentos {...ctx} />)}
    {paginaMostrada === 'analise' && (noCelular ? <ConsultorMovel c={ctx} aoMudarTom={mudarTom} /> : <PaginaAnalise {...ctx} />)}
    {paginaMostrada === 'invest' && (noCelular ? <InvestMovel c={ctx} aoMudarTom={mudarTom} /> : <PaginaInvest {...ctx} />)}
    {paginaMostrada === 'contas' && (noCelular ? <ContasMovel c={ctx} aoMudarTom={mudarTom} /> : <Contas {...ctx} />)}
    {paginaMostrada === 'cartoes' && (noCelular ? <CartoesMovel key={cartaoAberto ?? 'todos'} c={ctx} aoMudarTom={mudarTom} /> : <Cartoes key={cartaoAberto ?? 'todos'} {...ctx} />)}
    {paginaMostrada === 'dividas' && (noCelular ? <DividasMovel c={ctx} aoMudarTom={mudarTom} /> : <Dividas {...ctx} />)}
    {paginaMostrada === 'metas' && (noCelular ? <MetasMovel c={ctx} aoMudarTom={mudarTom} /> : <Metas {...ctx} />)}
    {paginaMostrada === 'patrimonio' && (noCelular ? <GuardadoMovel key={bancoAberto ?? 'todos'} c={ctx} aoMudarTom={mudarTom} /> : <Patrimonio key={bancoAberto ?? 'todos'} {...ctx} />)}
    {paginaMostrada === 'ano' && (noCelular ? <AnoMovel c={ctx} aoMudarTom={mudarTom} /> : <Ano {...ctx} />)}
    </Suspense>
  )
  const janelasDoPainel = (
    <>
    <input ref={arquivo} type="file" accept=".xlsx,.xlsm,.xls" hidden onChange={(e) => e.target.files?.[0] && importar(e.target.files[0])} />

    <Suspense fallback={null}>
    {entradaDoAno && (
      <AnaliseDoAno entrada={entradaDoAno} idUsuario={userId} firmeza={analise.firmeza} nome={(perfil.nome.trim() || '').split(/\s+/)[0] ?? ''}
        aoFechar={fecharAnaliseDoAno} />
    )}
    {revisando && (
      <RevisaoRapida c={ctx}
        aoConcluir={(r) => d.salvarRevisao({ em: new Date().toISOString(), confirmouTudo: r.confirmouTudo, recomeco: r.recomeco, adiadoAte: null })}
        aoFechar={() => { setRevisando(false); setEfeito(null) }} />
    )}
    {efeito && !form && !revisando && (
      <EfeitoDaAtualizacao c={ctx} efeito={efeito} agora={fotoAgora} ateEntrada={ateEntrada} aoFechar={() => setEfeito(null)}
        kairo={reanalise && avisosDaAnalise && reanalise.em.getTime() > efeito.desde ? { r: reanalise, aoVer: () => { setEfeito(null); irPara('analise') } } : null} />
    )}
    {pagandoFatura && (() => {
      const alvo = faturasParaPagar.find((x) => x.chave === pagandoFatura.chave)
      return alvo ? <FormPagarFatura c={ctx} alvo={{ cartao: alvo.cartao, f: alvo.f }} inicial={pagandoFatura.inicial}
        aoFechar={() => { const depois = pagandoFatura.depois; setPagandoFatura(null); depois?.() }} /> : null
    })()}
    {form && (
      <FormLancamento
        key={form.inicial?.id ?? form.preset?.divida_id ?? 'novo'}
        ano={ano}
        mes={mes}
        inicial={form.inicial}
        tipoInicial={form.tipo}
        preset={form.preset}
        historico={d.lancs}
        aprendizado={aprendizado}
        dividas={dividasDoForm}
        aoNovaDivida={criarEmprestimo}
        faturasAPagar={faturasParaPagar}
        aoPagarFatura={(chave, inicial) => setPagandoFatura({ chave, inicial })}
        // o aviso "começou depois deste lançamento" some na dívida cadastrada inteira: lá todo pagamento conta (lib/dividas.ts)
        inicioDivida={(id) => {
          const inicio = inicioDaDivida(d.saldos, id)
          const divida = d.dividas.find((x) => x.id === id)
          return inicio && pagamentoAntesDoInicioFicaDeFora(divida, d.saldos, '0000-01-01') ? inicio : null
        }}
        saldoDaDivida={(id) => saldoMaisRecenteDaDivida(d.saldos, id)}
        aoMoverInicioDivida={d.moverInicioDivida}
        perfil={perfil}
        taxas={taxas}
        aoMudarPerfil={mudarPerfil}
        categorias={d.categorias}
        categoriaDe={categoriaDe}
        aoNovaCategoria={d.categoriasAntigas ? undefined : d.addCategoria}
        bancos={d.bancos}
        aoNovoBanco={d.addBanco}
        // `sem`: o lançamento aberto, com o que ele já fez nos saldos desfeito (para a prévia do antes e depois ao editar)
        saldoDoMes={(a, m, sem) => mesEfetivo(sem ? ajustarMeses(d.meses, sem, undefined).meses : d.meses, a, m).caixa}
        aoSalvar={(l, id, adiantada) => {
          const antes = fotoAgora
          salvandoDoForm.current += 1
          emFila(async () => {
            try {
              const salvo = await salvarLancamento(l, id)
              if (salvo && adiantada) marcarAdiantada(adiantada.contaId, adiantada.mes, salvo)
              if (salvo) anotarEfeito(antes, { acao: id ? 'editado' : 'novo', tipo: salvo.tipo, descricao: salvo.descricao, valor: salvo.valor, ano: salvo.ano, mes: salvo.mes, lanc: salvo })
            } finally { salvandoDoForm.current -= 1 }
          })
        }}
        aoExcluir={(id) => {
          // a parcela de cartão apagada também sai dos totais dos outros anos, que só são lidos de novo ao recarregar
          const apagado = d.lancs.find((x) => x.id === id)
          const antes = fotoAgora
          salvandoDoForm.current += 1
          emFila(async () => {
            try {
              const apagou = await d.delLanc(id)
              if (apagou && apagado) await ajustarSaldos(apagado, undefined)
              if (!apagado || apagado.cartao_id) await cartoes.recarregar()
              if (apagou && apagado) anotarEfeito(antes, { acao: 'excluido', tipo: apagado.tipo, descricao: apagado.descricao, valor: apagado.valor, ano: apagado.ano, mes: apagado.mes })
            } finally { salvandoDoForm.current -= 1 }
          })
        }}
        cartoes={v.cartoes && !cartoes.semTabela ? cartoes.cartoes : undefined}
        cartaoInicial={form.cartaoId}
        aoSalvarCompra={async (parcelas) => {
          const antes = fotoAgora
          salvandoDoForm.current += 1
          try {
            const gravou = await cartoes.addCompra(parcelas)
            if (gravou && parcelas.length) {
              const total = Math.round(parcelas.reduce((t, x) => t + x.valor, 0) * 100) / 100
              anotarEfeito(antes, { acao: 'novo', tipo: 'saida', descricao: parcelas[0].descricao, valor: total, ano: parcelas[0].ano, mes: parcelas[0].mes, parcelas: parcelas.length })
            }
            return gravou
          } finally { salvandoDoForm.current -= 1 }
        }}
        semPagoPor={cartoes.semPagoPor}
        estorno={form.inicial && form.inicial.tipo === 'saida' && !semEstorno ? {
          partes: partesDoEstorno(form.inicial),
          aoEstornar: (quanto, quando) => estornar(form.inicial!, quanto, quando),
          aoDesfazer: () => desfazerEstorno(form.inicial!),
        } : undefined}
        aoExcluirCompra={cartoes.delCompra}
        comprasCartao={cartoes.compras}
        naHoraDeParcelar={(n) => naHoraDeParcelar(analise, n)}
        naHoraDoLancamento={kairoNaHoraDoLancamento}
        aoCompraSalva={(a) => {
          setAvisoFatura(a)
          // Compra no cartão lançada na tela Lançamentos: ao fechar o formulário, leva para a tela Cartões, no cartão e na fatura em que ela caiu
          if (paginaAtual === 'lancamentos') idaParaCartao.current = { ano: a.ano, mes: a.mes, cartaoId: a.cartaoId, compraId: a.compraId }
        }}
        aoNovoCartao={() => { setForm(null); irPara('cartoes') }}
        aoEntradaFixa={comContas ? () => { setForm(null); pedirEntradaFixa(); irPara('contas') } : undefined}
        aoAReceberParcelado={v.dividas ? () => { setForm(null); pedirLadoDividas('me_devem'); irPara('dividas') } : undefined}
        contasFixas={comContas ? contas.contas : undefined}
        memoriaContas={memoriaContas}
        aoFechar={() => {
          setForm(null)
          const ida = idaParaCartao.current
          idaParaCartao.current = null
          if (ida) {
            setAno(ida.ano); setMes(ida.mes)
            irPara('cartoes')
            setCartaoAberto(ida.cartaoId)
            setCompraDestacada(ida.compraId)
          }
        }}
      />
    )}

    {parecidos && (() => {
      const conta = contas.contas.find((x) => x.id === parecidos.modelo.conta_fixa_id)
      return conta && (
        <ParecidosConta conta={conta} modelo={parecidos.modelo} itens={parecidos.itens}
          aoLigar={(ids) => {
            // um por mês: pula o mês que já tem lançamento ligado (ou que já recebeu outro desta lista)
            const meses = new Set<number>()
            for (const id of ids) {
              const l = d.lancs.find((x) => x.id === id)
              if (!l || meses.has(l.ano * 12 + l.mes) || contaOcupada(conta.id, l)) continue
              meses.add(l.ano * 12 + l.mes)
              void d.updLanc(id, { conta_fixa_id: conta.id })
            }
          }}
          aoRecusar={(ids) => recusarVinculos(ids, conta.id)}
          aoFechar={() => setParecidos(null)} />
      )
    })()}

    {ajustes && (
      <Configuracoes
        secaoInicial={ajustes === 'painel' || ajustes === 'assinatura' ? ajustes : undefined}
        perfil={perfil}
        email={email}
        categorias={d.categorias}
        foto={d.foto}
        aoMudarFoto={(f) => void d.salvarFoto(f)}
        aoMudar={mudarPerfil}
        aoRefazer={() => { setAjustes(false); setRefazendo(true) }}
        aoTour={() => { setAjustes(false); setTour(true) }}
        saldoInicial={d.saldoInicial}
        aoSaldoInicial={() => { setAjustes(false); setEditandoSaldoInicial(true) }}
        aoCategorias={() => { setAjustes(false); ctx.gerenciarCategorias() }}
        aoBackup={async () => (await import('../lib/planilha')).exportarBackup()}
        aoImportar={() => { setAjustes(false); arquivo.current?.click() }}
        aoExtrato={() => { setAjustes(false); setExtrato(true) }}
        aoOrganizar={() => { setAjustes(false); setOrganizar(true) }}
        aoZerar={() => { setAjustes(false); setZerando(true) }}
        assinatura={assinatura}
        confirmandoPagamento={confirmandoPagamento}
        aoSuporte={() => { setAjustes(false); setSuporte('novo') }}
        aoSair={() => void sairParaOsPerfis()}
        aoExcluirConta={() => { setAjustes(false); setExcluindo(true) }}
        aoFechar={() => setAjustes(false)}
      />
    )}

    {extrato && <ImportarExtrato c={ctx} aoFechar={() => setExtrato(false)} />}
    {suporte && <Suporte inicial={suporte === 'novo' ? 'novo' : undefined} aoFechar={() => { setSuporte(false); conferirRespostas() }} aoMudar={conferirRespostas} />}
    {editandoSaldoInicial && (
      <FormSaldoInicial inicial={d.saldoInicial} mesSugerido={`${ano}-${String(Math.max(0, porMes.findIndex(Boolean)) + 1).padStart(2, '0')}`}
        aoSalvar={(novo) => void d.salvarSaldoInicial(novo)} aoFechar={() => setEditandoSaldoInicial(false)} />
    )}
    {tour && !form && !ajustes && !extrato && !organizar && (
      <Tour perfil={perfil} v={v} nome={perfil.nome.trim()} mobile={mobile} aoLigar={ligarModulo} aoIrPara={irPara}
        aoTerminar={(como, passo, total) => {
          setTour(false)
          marcarUso(perfil.dispensadas.includes('tour') ? 'tutorial_reviu' : como === 'terminou' ? 'tutorial_terminou' : 'tutorial_pulou',
            { como, passo, total })
          if (!perfil.dispensadas.includes('tour')) ctx.dispensar('tour')
        }} />
    )}
    {mostrarNovidade && novidade && (
      <PopupNovidade novidade={novidade}
        aoFechar={() => vistaNovidade(novidade.id)}
        aoVer={(tela) => {
          vistaNovidade(novidade.id)
          if (tela === 'configuracoes') setAjustes(true)
          else if (tela === 'suporte') setSuporte('lista')
          else irPara(paginas.some((p) => p.id === tela) ? tela as Pagina : 'inicio')
        }} />
    )}
    {organizar && <OrganizarNomes c={ctx} aoFechar={() => setOrganizar(false)} />}

    {excluindo && (
      <ExcluirContaModal email={email} aoBaixarBackup={async () => (await import('../lib/planilha')).exportarBackup()} aoFechar={() => setExcluindo(false)} />
    )}

    {zerando && (
      <ZerarDados
        contagem={{
          entradas: d.lancs.filter((l) => l.tipo === 'entrada').length,
          saidas: d.lancs.filter((l) => l.tipo === 'saida').length,
          dividas: d.dividas.length, cartoes: cartoes.cartoes.length, contas: contas.contas.length, metas: d.metas.length,
          guardado: d.meses.filter((m) => m.investimentos || Object.keys(m.moedas ?? {}).length || Object.keys(m.caixa ?? {}).length).length,
          investimentos: investDados.ativos.length,
        }}
        aoBaixarBackup={async () => (await import('../lib/planilha')).exportarBackup()}
        // depois de apagar, recarrega a página: todos os dados e o perfil voltam do zero
        aoZerar={async (escolha) => { if (escolha.tudo || escolha.investimentos) await investDados.zerar(); await d.zerarDados(escolha); location.hash = '/inicio'; location.reload() }}
        aoFechar={() => setZerando(false)}
      />
    )}

    {editarCategorias && (
      <GerenciarCategorias
        categorias={d.categorias}
        contagem={d.lancs.reduce<Record<string, number>>((m, l) => { const id = idCategoria(l); if (id) m[id] = (m[id] ?? 0) + 1; return m }, {})}
        aoCriar={d.addCategoria}
        aoEditar={d.updCategoria}
        aoExcluir={d.delCategoria}
        aoFechar={() => setEditarCategorias(false)}
      />
    )}
    </Suspense>
    {/* por último: o "Backup pronto" do iPhone fica por cima de Configurações, Zerar dados e Excluir conta */}
    <ArquivoPronto />
    </>
  )

  if (mobile) {
    const naAba = (['inicio', 'lancamentos', 'analise'] as Pagina[])
    const outras = paginas.filter((p) => !naAba.includes(p.id))
    const nomeDe = (id: Pagina) => PAGINAS.find((p) => p.id === id)!
    const temTopo = TELAS_DO_CELULAR.includes(paginaAtual)
    const comCor = temTopo && tomMovel !== null
    return (
      <div className={`app movel ${comCor ? 'com-cor' : ''}`}>
        <FundoMovel tom={temTopo ? tomMovel : null} cor={corMovel} />
        <div className="conteudo">
          <TopoMovel sobreCor={comCor} foto={d.foto} iniciais={iniciais} avisoConta={respostasNovas > 0} aoConta={() => setContaMovel(true)}
            busca={busca} aoBuscar={buscar} mes={`${MESES_CURTO[mes - 1]}${ano !== hoje.getFullYear() ? ` ${String(ano).slice(2)}` : ''}`}
            aoMes={() => setQuadroMeses(true)} ocultos={ocultos} aoOcultar={() => definirValoresOcultos(!ocultos)} />
          {faixasDoTopo}
          {telas(true)}
        </div>


        {kairoSolto}

        {avisoReanalise && reanalise && avisosDaAnalise && paginaAtual !== 'analise' && noPainel && (
          <AvisoReanalise r={reanalise} aoFechar={fecharAvisoReanalise}
            aoVer={() => { setAvisoReanalise(false); irPara('analise') }}
            aoDesligar={() => { setAvisoReanalise(false); mudarAvisosDaAnalise(false) }} />
        )}

        <BarraDeAbasMovel encolhida={recolherMais} abas={[
          ...naAba.map((id) => ({ id, nome: nomeDe(id).curto, icone: nomeDe(id).icone, ativo: paginaAtual === id, acao: () => irPara(id), tour: `nav-${id}` })),
          { id: 'mais', nome: tx('Mais'), icone: 'reticencias', ativo: !naAba.includes(paginaAtual) || mais, aberta: mais, acao: () => setMais(true), tour: 'mais' },
        ]} />

        {mais && (
          <Modal titulo={tx('Mais')} aoFechar={() => setMais(false)}>
            <div className="mais-grade">
              {outras.map((p) => (
                <button key={p.id} data-tour={`nav-${p.id}`} className={paginaAtual === p.id ? 'ativo' : ''} onClick={() => irPara(p.id)}
                  aria-current={paginaAtual === p.id ? 'page' : undefined}>
                  <span className="mais-grade-circulo" aria-hidden="true"><Icone nome={p.icone} tamanho={24} /></span>
                  <span>{p.curto}</span>
                </button>
              ))}
              <button data-tour="nav-config" onClick={() => { setMais(false); setAjustes(true) }}>
                <span className="mais-grade-circulo" aria-hidden="true"><Icone nome="engrenagem" tamanho={24} /></span>
                <span>{tx('Ajustes')}</span>
              </button>
            </div>
          </Modal>
        )}

        {contaMovel && (
          <Modal titulo={nome} aoFechar={() => setContaMovel(false)}>
            <p className="folha-email">{email}</p>
            <ListaDaFolha aoEscolher={() => setContaMovel(false)}>
              {menuItens}
            </ListaDaFolha>
            <div className="folha-idioma"><BotaoIdioma emLista /></div>
          </Modal>
        )}

        {quadroMeses && (
          <Modal titulo={tx('Escolher mês')} aoFechar={() => setQuadroMeses(false)}>
            <div className="meses-movel">
              <div className="quadro-meses-ano">
                <button className="icone-btn" onClick={() => setAno(ano - 1)} aria-label={tx('Ano anterior')}><Icone nome="esq" tamanho={18} /></button>
                {ano}
                <button className="icone-btn" onClick={() => setAno(ano + 1)} aria-label={tx('Próximo ano')}><Icone nome="dir" tamanho={18} /></button>
              </div>
              <div className="quadro-meses-grade">
                {MESES_CURTO.map((m, i) => (
                  <button key={m} className={`${i + 1 === mes ? 'ativo' : ''} ${porMes[i] ? 'com-dados' : ''}`}
                    onClick={() => { setMes(i + 1); setQuadroMeses(false) }} aria-current={i + 1 === mes ? 'date' : undefined}>
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </Modal>
        )}

        {janelasDoPainel}
      </div>
    )
  }

  return (
    <div className={`app ${paginaAtual === 'inicio' && perfil.detalhe === 'detalhado' ? 'inicio-detalhada' : ''} ${barra.trilho ? 'trilho' : ''} ${barra.retrato ? 'retrato' : ''}`}>
      {barra.retrato && !barra.trilho && <div className="lateral-fundo" onClick={barra.fechar} aria-hidden="true" />}
      <aside className="lateral">
        <div className="lateral-topo">
          <Marca />
          <button className="lateral-alternar" onClick={barra.alternarLateral}
            aria-expanded={!barra.trilho} aria-label={barra.trilho ? tx('Mostrar o menu') : tx('Esconder o menu')}
            title={barra.trilho ? tx('Mostrar o menu') : tx('Esconder o menu')}>
            <Icone nome={barra.trilho ? 'dir' : 'esq'} tamanho={18} />
          </button>
        </div>
        <nav ref={refNav} aria-label={tx('Páginas')}>
          <LenteDe caixa={refNav} seletor="button.ativo" chave={`${paginaAtual}|${paginas.length}|${noPainel}|${barra.trilho}|${barra.retrato}`} className="lente"
            alvos='button[data-tour^="nav-"]:not([data-tour="nav-config"])' />
          {paginas.map((p) => (
            <button key={p.id} data-tour={`nav-${p.id}`} className={paginaAtual === p.id ? 'ativo' : ''} onClick={() => irPara(p.id)}
              aria-current={paginaAtual === p.id ? 'page' : undefined} aria-label={p.nome} title={barra.trilho ? p.nome : undefined}>
              <Icone nome={p.icone} /> <span className="rotulo">{p.nome}</span>
            </button>
          ))}
          <button data-tour="nav-config" onClick={() => { barra.fechar(); setAjustes(true) }} aria-label={tx('Configurações')} title={barra.trilho ? tx('Configurações') : undefined}>
            <Icone nome="engrenagem" /> <span className="rotulo">{tx('Configurações')}</span>
          </button>
        </nav>
        <div className="lateral-rodape">
          <CartaoDicas dicas={dicas} />
        </div>
      </aside>

      <div className="conteudo">
        {/* Barra do computador: a busca à esquerda, o mês no meio e os atalhos à direita. Busca e atalhos são círculos que se
            esticam ao passar o mouse (ou com o foco do teclado) e mostram o nome; os vizinhos abrem espaço. */}
        <header className="barra" ref={refBarra}>
          <label className={`busca-topo ${busca ? 'cheia' : ''}`}>
            <Icone nome="busca" tamanho={18} />
            <input type="search" placeholder={tx('Pesquisar por nome, valor ou data…')} value={busca} onChange={(e) => buscar(e.target.value)} aria-label={tx('Buscar lançamentos')} />
          </label>
          <div className="seletor-mes">
            <button className="icone-btn" onClick={() => mudarMes(-1)} aria-label={tx('Mês anterior')}><Icone nome="esq" tamanho={18} /></button>
            <button className="seletor-mes-nome" onClick={() => setQuadroMeses(!quadroMeses)} aria-expanded={quadroMeses} aria-label={tx('Escolher mês')}>
              <Icone nome="calendario" tamanho={17} />{MESES_NOME[mes - 1]} <small>{ano}</small>
            </button>
            <button className="icone-btn" onClick={() => mudarMes(1)} aria-label={tx('Próximo mês')}><Icone nome="dir" tamanho={18} /></button>
            {quadroMeses && (
              <>
                <div className="fora" onClick={() => setQuadroMeses(false)} />
                <div className="quadro-meses" role="dialog" aria-label={tx('Meses')}>
                  <div className="quadro-meses-ano">
                    <button className="icone-btn" onClick={() => setAno(ano - 1)} aria-label={tx('Ano anterior')}><Icone nome="esq" tamanho={16} /></button>
                    {ano}
                    <button className="icone-btn" onClick={() => setAno(ano + 1)} aria-label={tx('Próximo ano')}><Icone nome="dir" tamanho={16} /></button>
                  </div>
                  <div className="quadro-meses-grade">
                    {MESES_CURTO.map((m, i) => (
                      <button key={m} className={`${i + 1 === mes ? 'ativo' : ''} ${porMes[i] ? 'com-dados' : ''}`}
                        onClick={() => { setMes(i + 1); setQuadroMeses(false) }} aria-current={i + 1 === mes ? 'date' : undefined}>
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
          <div className="barra-direita">
            {(ocupado || d.carregando) && <span className="carregando so-desktop">{ocupado ?? tx('Carregando…')}</span>}
            <button className="icone-btn pilula suporte-btn so-largo" data-elastico onClick={() => setSuporte('lista')}
              aria-label={respostasNovas ? (respostasNovas === 1 ? tx('Suporte: 1 resposta nova') : tx('Suporte: {0} respostas novas', respostasNovas)) : tx('Suporte')}>
              <Icone nome="conversa" />
              <Rotulo>{respostasNovas ? tx('O suporte respondeu') : tx('Suporte')}</Rotulo>
              {respostasNovas > 0 && <span className="sino-ponto" />}
            </button>
            <span className="so-largo"><BotaoIdioma /></span>
            <button className="icone-btn pilula" data-elastico onClick={() => definirValoresOcultos(!ocultos)} aria-pressed={ocultos}
              aria-label={ocultos ? tx('Mostrar valores') : tx('Ocultar valores')}>
              <Icone nome={ocultos ? 'olho-fechado' : 'olho'} />
              <Rotulo>{ocultos ? tx('Mostrar valores') : tx('Ocultar valores')}</Rotulo>
            </button>
            <button className="icone-btn pilula tema-btn" data-elastico onClick={trocarTema} aria-label={tema === 'escuro' ? tx('Usar tema claro') : tx('Usar tema escuro')}>
              <Icone nome={tema === 'escuro' ? 'sol' : 'lua'} />
              <Rotulo>{tema === 'escuro' ? tx('Tema claro') : tx('Tema escuro')}</Rotulo>
            </button>
            <button className="icone-btn pilula ajustes-btn" data-elastico onClick={() => setAjustes(true)} aria-label={tx('Configurações')}>
              <Icone nome="engrenagem" />
              <Rotulo>{tx('Configurações')}</Rotulo>
            </button>
            <div className="perfil-topo">
              <button className="perfil-botao" data-elastico data-tour="menu-conta" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label={tx('Sua conta')}>
                <span className="avatar" aria-hidden="true">{d.foto ? <img src={d.foto} alt="" /> : iniciais || '?'}</span>
                <Rotulo><span>{tx('Olá,')} <span translate="no">{nome}</span></span><Icone nome="abaixo" tamanho={18} /></Rotulo>
              </button>
              {menu && (
                <>
                  <div className="fora" onClick={() => setMenu(false)} />
                  <div className="menu-lista" onClick={() => setMenu(false)}>
                    <span className="email">{email}</span>
                    {menuItens}
                    {paginaAtual === 'inicio' && perfil.detalhe === 'detalhado' && <div onClick={e => e.stopPropagation()}><BotaoIdioma /></div>}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {faixasDoTopo}

        {telas(false)}
      </div>

      {kairoSolto}

      {avisoReanalise && reanalise && avisosDaAnalise && paginaAtual !== 'analise' && noPainel && (
        <AvisoReanalise r={reanalise} aoFechar={fecharAvisoReanalise}
          aoVer={() => { setAvisoReanalise(false); irPara('analise') }}
          aoDesligar={() => { setAvisoReanalise(false); mudarAvisosDaAnalise(false) }} />
      )}

      {janelasDoPainel}
    </div>
  )
}

/** Enquanto os dados chegam: a moldura do painel com blocos que brilham, em vez de uma tela vazia. */
function Esqueleto() {
  // na primeira carga a abertura (components/Abertura.tsx) fica por cima até os dados chegarem: o painel aparece pronto
  useSegurarAbertura()
  return (
    <div className="app" aria-busy="true" aria-label={tx('Carregando')}>
      <aside className="lateral"><Marca /></aside>
      <div className="conteudo">
        <div className="esqueleto-tela">
          <div className="esqueleto linha-titulo" />
          <div className="esqueleto-kpis">{[0, 1, 2, 3].map((i) => <div key={i} className="esqueleto" />)}</div>
          <div className="esqueleto-meio"><div className="esqueleto" /><div className="esqueleto" /></div>
        </div>
      </div>
    </div>
  )
}
