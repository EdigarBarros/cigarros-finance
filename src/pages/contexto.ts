import type { ReactNode } from 'react'
import type { SaldoCorrido } from '../lib/saldoCorrido'
import type { EfeitoDatado } from '../lib/guardado'
import type { Indices } from '../lib/invest/indices'
import type { Sugestao } from '../lib/adaptacao'
import type { MesEfetivo, Resumo } from '../lib/calc'
import type { SituacaoCartao } from '../lib/cartoes'
import type { FaturaAPagar } from '../lib/faturasAPagar'
import type { Analise, Reanalise } from '../lib/analise'
import type { EstadoDaAnaliseDoAno } from '../lib/analiseDoAno'
import type { MemoriaConsultor, Objetivo } from '../lib/memoria'
import type { Planejamentos } from '../lib/planejamento'
import type { Firmeza } from '../lib/sinais'
import type { Gosto } from '../lib/gosto'
import type { Conselho } from '../lib/conselheiro'
import type { MemoriaConta, SituacaoConta, SugestaoVinculo } from '../lib/contasFixas'
import type { SituacaoDivida } from '../lib/dividas'
import type { Taxas } from '../lib/moedas'
import type { DiaADia, PrevisaoMes } from '../lib/previsao'
import type { Visao } from '../lib/perfil'
import type { DadosCartoes } from '../lib/useCartoes'
import type { ContasFixas } from '../lib/useContasFixas'
import type { Dados } from '../lib/useDados'
import type { Categoria, Detalhe, Lancamento, Modulo, Perfil, Tipo, TipoCaixa } from '../lib/types'
import type { Invest } from '../lib/useInvest'
import type { Operacao } from '../lib/invest/tipos'
import type { Celular } from '../lib/widgets'
import type { EstadoDaRevisao, Revisao } from '../lib/revisao'

export type Pagina = 'inicio' | 'lancamentos' | 'analise' | 'invest' | 'contas' | 'cartoes' | 'dividas' | 'metas' | 'patrimonio' | 'ano'

/** Guardar (sai da `conta` e vai para o lugar) ou resgatar (sai do lugar e volta para a `conta`); `conta` null: nenhuma. */
export interface MovimentoDoGuardado {
  tipo: 'guardar' | 'resgatar'
  banco: string
  lugar: TipoCaixa
  valor: number
  /** AAAA-MM-DD */
  data: string
  conta: string | null
  descricao: string
}

/** Tudo que as páginas precisam do mês aberto. */
export interface Ctx {
  /** Texto da busca do topo (filtra a página Lançamentos). */
  busca: string
  setBusca: (q: string) => void
  ano: number
  mes: number
  d: Dados
  /** Cartões de crédito e suas faturas pagas (só carrega com o módulo ligado). */
  cartoes: DadosCartoes
  /** Fatura, limite e parcelas de cada cartão ativo no mês aberto (vazio sem o módulo). */
  faturas: SituacaoCartao[]
  lancsMes: Lancamento[]
  /** Todos os lançamentos do ano aberto (a busca procura no ano inteiro). */
  lancsAno: Lancamento[]
  /**
   * Lançamentos para comparar um mês com o anterior (sem os guardados): o ano aberto e, de outros anos, os dos últimos 12
   * meses fechados (janeiro compara com dezembro do ano anterior).
   */
  lancsComparar: Lancamento[]
  /** Os mesmos, mais as saídas que são dinheiro indo para o seu dinheiro guardado (para a lista; elas não entram nas somas). */
  lancsMesComGuardados: Lancamento[]
  lancsAnoComGuardados: Lancamento[]
  /** Dívidas como estão neste mês (saldo calculado com os pagamentos). */
  situacao: SituacaoDivida[]
  /** Dinheiro que te devem (dívidas com sentido 'me_devem') como está neste mês. Fica fora de `r.divida`. */
  aReceber: SituacaoDivida[]
  /** Dívidas suas em espera (a pessoa não vai pagar agora), como estão neste mês. Ficam fora de `situacao` e de `r.divida`. */
  emEspera: SituacaoDivida[]
  /** Dia para dizer o que está atrasado: hoje, ou o fim do mês aberto quando ele já passou. */
  diaRef: string
  /** Valores do mês, com caixa/US$ herdados do último mês informado. */
  mesEf: MesEfetivo
  r: Resumo
  /** Resumo do mês anterior (só dentro do mesmo ano) para comparar. */
  anterior: Resumo | null
  porMes: (Resumo | null)[]
  /** Por mês do ano: o que já aconteceu e o que ainda vem (gráficos de fluxo). */
  previsto: PrevisaoMes[]
  /** O mês aberto dia a dia: o que já aconteceu até hoje e o que ainda vem (gráfico do mês na Início). */
  diaADia: DiaADia
  mobile: boolean
  /** O que a pessoa arrumou no celular (cartões da Início; migração 35, ou só no aparelho sem ela). */
  celular: Celular | null
  salvarCelular: (c: Celular | null) => void
  perfil: Perfil
  /** O que aparece na tela, conforme o perfil. */
  v: Visao
  /** Cotação do dia das outras moedas, na moeda principal. */
  taxas: Taxas
  /** Sugestão do momento, tirada do uso ("Começou a investir?"). */
  sugestao: Sugestao | null
  aceitarSugestao: (s: Sugestao) => void
  recusarSugestao: (s: Sugestao) => void
  /** Esconde de vez um convite ou dica avulsa (guardado no perfil, junto com as sugestões recusadas). */
  dispensar: (id: string) => void
  ligarModulo: (m: Modulo) => void
  /** Conselhos do conselheiro financeiro (lib/conselheiro.ts), do mais para o menos importante, já sem os dispensados. */
  conselhos: Conselho[]
  /** "Agora não": esconde o conselho até o mês que vem. */
  dispensarConselho: (id: string) => void
  /** Poucos meses fechados com entradas e saídas: o conselheiro não tem base para opinar (a lista vem vazia). */
  conselhosSemDados: boolean
  /** Quantos conselhos a pessoa escondeu até o mês que vem. */
  conselhosDispensados: number
  /** A carteira de investimentos (lib/useInvest.ts): dados, posições, linha do tempo e índices. Vazia sem o módulo. */
  invest: Invest
  /** Acerta o saldo da conta ligada a uma operação de investimento: desfaz o que `antes` fez e aplica o que `depois` faz. */
  ajustarSaldosDaOperacao: (antes?: Operacao, depois?: Operacao) => void
  /** Fatura paga com o cofrinho: tira (ou devolve) o valor da caixinha do banco, no mês do pagamento. False se não gravou. */
  ajustarCaixinha: (efeitos: EfeitoDatado[]) => Promise<boolean>
  /** Guardar ou resgatar pela tela Dinheiro guardado: um lançamento ligado ao lugar, que mexe nos saldos. False se não gravou. */
  moverGuardado: (m: MovimentoDoGuardado) => Promise<boolean>
  /** CDI do Banco Central, quando alguma caixinha rende "% do CDI" (undefined sem ele). */
  indices?: Indices
  /** A análise completa do consultor (lib/analise.ts), refeita a cada mudança nos dados. */
  analise: Analise
  /** O saldo que passa de um mês para o outro (lib/saldoCorrido.ts): o de cada mês do ano aberto e o ponto de partida. */
  saldoCorrido: SaldoCorrido
  /** A revisão rápida (lib/revisao.ts): a última, o convite e como abrir ou mudar. */
  revisao: { dados: Revisao; estado: EstadoDaRevisao }
  /** Abre a revisão rápida no mês de hoje. */
  revisar: () => void
  /** Muda a revisão guardada (frequência do convite, "Agora não"). */
  mudarRevisao: (patch: Partial<Revisao>) => void
  /** O que o consultor aprendeu com a pessoa: o objetivo e os passos acompanhados (lib/memoria.ts). */
  memoria: MemoriaConsultor
  /** O que a tela do Consultor aprendeu com o uso (lib/gosto.ts): desenhos e assuntos preferidos, favoritos e escondidos. */
  gosto: Gosto
  salvarGosto: (g: Gosto) => void
  /** O plano do mês: com qual dinheiro sai cada conta, por mês 'AAAA-MM' (lib/planejamento.ts). */
  planejamento: Planejamentos
  salvarPlanejamento: (p: Planejamentos) => void
  /** Escolhe (ou tira, com null) o objetivo que guia o consultor. */
  escolherObjetivo: (o: Objetivo | null) => void
  /** Escolhe como o consultor fala: gentil, direto ou sem filtro (lib/sinais.ts). */
  escolherFirmeza: (f: Firmeza) => void
  /** A resposta da pessoa sobre um mês ("está tudo lançado" / "faltou lançar"; null desfaz): vai para o perfil e muda as médias. */
  responderMes: (mes: string, r: 'completo' | 'incompleto' | null) => void
  /** Abre o Consultor já com o Planejar o mês aberto (atalho da Início). */
  abrirPlanejamento: () => void
  /** O Kairo solto no canto das outras telas (components/KairoFlutuante.tsx); o pé do Consultor liga e desliga. */
  kairoVisivel: boolean
  mudarKairo: (ligado: boolean) => void
  /** Marca a fase nova como já comemorada (`fase-vista:<capítulo>:<AAAA-MM>` em perfil.dispensadas; troca a anterior). */
  faseVista: (marca: string) => void
  /** O Planejar o mês foi pedido de outra tela: o Consultor abre a mesa ao montar. */
  planejarAoAbrir: boolean
  /** O Consultor já abriu a mesa pedida. */
  planejamentoAberto: () => void
  /** O que a última mudança nos dados fez com a análise (null até a primeira mudança desta visita). */
  reanalise: Reanalise | null
  /** Lê tudo do banco de novo (o que foi lançado em outro aparelho, por exemplo): o botão Atualizar do Consultor. */
  atualizarDados: () => Promise<void>
  /** Para guardar no navegador o retrato da última visita à aba Consultor. */
  idUsuario: string
  /** A Análise do ano (pages/AnaliseDoAno.tsx): se está pronta, se já foi vista e como abrir (components/CartaoDoAno.tsx). */
  analiseDoAno: EstadoDaAnaliseDoAno
  /** O aviso "Analisei a mudança" está ligado. */
  avisosDaAnalise: boolean
  mudarAvisosDaAnalise: (ligado: boolean) => void
  categorias: Categoria[]
  /** Categoria de um lançamento (undefined = sem categoria). */
  categoriaDe: (l: Lancamento) => Categoria | undefined
  gerenciarCategorias: () => void
  personalizar: () => void
  /** Troca o jeito de ver (simples, equilibrado, detalhado) e guarda no perfil. */
  mudarDetalhe: (d: Detalhe) => void
  irPara: (p: Pagina) => void
  /** Abre a escolha de arquivo da planilha. */
  importar: () => void
  /** Importar extrato do banco (PDF, CSV, Excel, Word, OFX) e organizar os nomes dos lançamentos. */
  importarExtrato: () => void
  organizarNomes: () => void
  /** Conta sem nenhum dado ainda (primeiro acesso). */
  contaNova: boolean
  irParaMes: (mes: number) => void
  /** Troca o ano aberto (a tela Ano do celular tem "Ano anterior" e "Próximo ano"). */
  irParaAno: (ano: number) => void
  novoLancamento: (tipo?: Tipo) => void
  editarLancamento: (l: Lancamento) => void
  /** Abre o formulário de saída já no cartão escolhido. */
  novaCompraNoCartao: (cartaoId: string) => void
  /** Cartão a mostrar ao abrir a tela Cartões (depois de lançar uma compra nele); null = o primeiro. */
  cartaoAberto: string | null
  /** Faturas de cartão com o que pagar hoje (atrasadas, a do mês ou a que está correndo): aparecem como dívida. */
  faturasAPagar: FaturaAPagar[]
  /**
   * Abre o pagamento da fatura (o mesmo da tela Cartões: pagar parte, quitar, juros, cofrinho), de qualquer tela.
   * `inicial` já preenche valor, dia e banco.
   */
  pagarFatura: (chave: string, inicial?: { valor?: number; data?: string; bancoId?: string | null }, depois?: () => void) => void
  /** Vai para a tela Cartões, no cartão escolhido. */
  verCartao: (cartaoId: string) => void
  /** Compra no cartão recém-lançada (id da compra): a tela Cartões rola até ela e a destaca. */
  compraDestacada: string | null
  /** Banco aberto na tela Bancos ('sem' = lançamentos sem banco). */
  bancoAberto: string | null
  abrirBanco: (id: string | null) => void
  /** Abre o formulário de saída já ligado à dívida, com o valor da parcela. */
  /** Abre o lançamento já ligado à dívida: saída para pagar, entrada para receber; `valor` troca o sugerido. */
  pagarDivida: (s: SituacaoDivida, valor?: number) => void
  /** Contas fixas (aluguel, luz, salário…) e a situação de cada uma no mês aberto. */
  contas: ContasFixas
  situacoesContas: SituacaoConta[]
  /** "Paguei" / "Recebi": cria o lançamento da conta neste mês (valor e data podem ser trocados). */
  pagarConta: (s: SituacaoConta, mudancas?: { valor?: number; data?: string; cotacao?: number; banco_id?: string | null }) => void
  /** Apaga o lançamento da baixa, e a conta volta a ficar em aberto. */
  desfazerBaixa: (s: SituacaoConta) => void
  /** Como cada conta aparece nos lançamentos (nomes e valores já ligados a ela), pelo id da conta. */
  memoriaContas: Map<string, MemoriaConta>
  /** Lançamento do mês aberto que parece ser desta conta ainda sem baixa ("Pix de João" → Pensão). */
  sugestaoDaConta: (contaId: string) => SugestaoVinculo | undefined
  /** Liga um lançamento que já existe à conta: vira a baixa dela no mês (sem lançar de novo). Depois pergunta pelos parecidos. */
  ligarAConta: (lancId: string, contaId: string) => void
  /** "Não é dessa conta": o app não sugere mais esse lançamento para ela. */
  recusarVinculo: (lancId: string, contaId: string) => void
  /**
   * Indicadores de outros módulos ("Falta pagar no mês", "Fatura do cartão"): um ou mais `<Kpi>`,
   * logo depois de Saiu, em todos os jeitos de ver.
   */
  kpisExtras?: ReactNode
  /**
   * Blocos de outros módulos. Cada um é um único elemento raiz (`Bloco`, `<section className="bloco">` ou `Cartao`).
   * Ficam na zona "O que fazer", antes das dívidas: primeiro `contas`, depois `cartoes`.
   */
  blocos?: { contas?: ReactNode; cartoes?: ReactNode }
}
