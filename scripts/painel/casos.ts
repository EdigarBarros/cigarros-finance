/**
 * Cenários de teste da Início (rodar: `node scripts/painel/testar.mjs`): a situação do mês, a previsão e a sua composição,
 * a comparação com o mês anterior e a separação das contas em atrasadas / próximas / depois. Os números esperados foram
 * feitos à mão, não tirados das próprias funções. Achou uma conta errada? Monte o caso aqui antes de consertar.
 */
import { compararGastos, destaqueDaComparacao, fatiasDoPeriodo, maiorCategoria } from '../../src/lib/comparacao'
import { situacoesDoMes } from '../../src/lib/contasFixas'
import { aReceberPrevisto, calendarioDe, jurosEmbutidos, jurosQuePesam, parcelasDoMes, parcelasPorDia, situacaoDividas } from '../../src/lib/dividas'
import { regraDoAtraso } from '../../src/lib/jurosAtraso'
import { agruparTarefas, tarefasDoMes } from '../../src/lib/paraFazer'
import { comporPrevisao, diaADiaDoMes } from '../../src/lib/previsao'
import { situacaoDoMes } from '../../src/lib/situacaoDoMes'
import {
  adicionarCartao, cartoesDaInicio, colunasParaCaber, linhasDaGrade, linhasDoComputador, maisRecente, MODELOS, moverCartao, moverCartaoPara, normCelular,
  proximaLargura, redimensionarCartao, redimensionarNoCelular, removerCartao, TAMANHO, tamanhoNoCelular, type ArrumacaoInicio,
} from '../../src/lib/widgets'
import { comParcelasDoMes } from '../../src/lib/useMesDaInicio'
import { chaveDaDescricao as chaveDoCostume, costumeDe, historicoParaAprender } from '../../src/lib/costume'
import { montarCartao, ORCAMENTO, type TracosDaDivida } from '../../src/lib/cartaoDaDivida'
import {
  aprenderFator, contaNasSaidas, efeitoNaCaixinha, faturaDoMes, garantidoDo, lembreteDoLimite, limiteDoCartao, pularParcela, situacaoCartao, taxaParaPular, textoStatus, totalFaturasAPagar, voltarParcela,
  type SituacaoCartao,
} from '../../src/lib/cartoes'
import { ajustarMesesComEfeitos, efeitosNoSaldo, ehGuardou, ehResgatou, guardadoPelaDescricao } from '../../src/lib/guardado'
import { caixaDoBanco, somaCaixa } from '../../src/lib/calc'
import { caixaTemValor, ehLugar, lugaresDoBanco, novoIdDeCaixinha } from '../../src/lib/types'
import { comLeitura, movimentosDoLugar, normCofres, segurandoPeloCartao, semLeitura, taxaInformada, vistaDoLugar, lerGuardados, diaParaMes } from '../../src/lib/caixinhas'
import { fmtValor } from '../../src/lib/format'
import { falasDaTela, falasDoKairo, humorDe } from '../../src/lib/kairo'
import type { Conselho } from '../../src/lib/conselheiro'
import { previstosDoMes } from '../../src/lib/previstos'
import { analisarPeriodo, chaveDaDescricao, tamanhoDoPeriodo } from '../../src/lib/periodo'
import { pagoDaFatura } from '../../src/lib/cartoes'
import { previsaoDoAno } from '../../src/lib/previsao'
import { chaveDoMes, sobrasPorMes } from '../../src/lib/saldoCorrido'
import { acompanharContas, partesDoPlano, quadroDoPlano, atrasoDa, comExtras, comFeitos, irmaPaga, comGuardado, fotosDe, travada, conselhosDoPlanejamento, custoDa, dicasDe, falta, montarPraMim, mudarParte, normPlanejamentos, placarDe, por, quadroDoMes, sobra, valerPartes } from '../../src/lib/planejamento'
import { planejar, type PagamentoPlanejado, type Plano } from '../../src/lib/planejador'
import type { Banco, CartaoCredito, ContaFixa, Divida, FaturaParcial, Lancamento, Mes, Perfil, SaldoDivida } from '../../src/lib/types'
import { aprenderJuros, descontoParaQuitar, pistaDaConferencia, regimeDaConferencia } from '../../src/lib/jurosAprendido'
import { analisar, compararRetratos, retratoDe } from '../../src/lib/analise'
import { faltamDadosParaConselhos } from '../../src/lib/conselheiro'
import { juntarMemorias } from '../../src/lib/memoria'
import { historicoDaDivida } from '../../src/lib/conferencias'
import { compromissoDe, emDiasDeRenda, sinaisDe, type EntradaSinais } from '../../src/lib/sinais'
import { naHoraDaMeta, naHoraDaPromessa, naHoraDeParcelar, naHoraDePagarParte, naHoraDePular, naHoraDoLancamento } from '../../src/lib/naHora'
import { comentariosDaTela, cumprimento, ehRendaExtra, escolherComentario, nadaDeNovo, type MemoriaDoKairo } from '../../src/lib/kairoDiz'
import { desbloqueioDoAno, fatosDoAno, progressoDoAno, roteiroDoAno, sementeDoAno } from '../../src/lib/analiseDoAno'
import { situacaoMeta } from '../../src/lib/metas'
import type { SituacaoDivida } from '../../src/lib/dividas'
import { lerPlano, type Quadro } from '../../src/lib/planejamento'
import type { Analise } from '../../src/lib/analise'
import type { ConferenciaDivida, PromessaDivida } from '../../src/lib/types'
import { ateAProximaEntrada, estadoDaRevisao, fraseDoConvite, mudancaNoFim, normRevisao, novosDesde, REVISAO_INICIAL, revisaoMaisRecente, ultimoRegistro, type Revisao } from '../../src/lib/revisao'
import { deSempre } from '../../src/lib/deSempre'
import type { ItemPrevisto } from '../../src/lib/previsao'
import { curvaDe, frenteDoRoteiro, jornadaDe, pontoDeMudanca, roteiroDe } from '../../src/lib/jornada'
import type { Pagamento } from '../../src/lib/types'

// ---------- dados de mentira ----------
let seq = 0
const lanc = (data: string, tipo: 'entrada' | 'saida', valor: number, mais: Partial<Lancamento> = {}): Lancamento => ({
  id: `l${++seq}`, ano: +data.slice(0, 4), mes: +data.slice(5, 7), tipo, descricao: `${tipo} ${seq}`, valor, data, ...mais,
})
const conta = (descricao: string, tipo: 'entrada' | 'saida', valor: number, dia: number, mais: Partial<ContaFixa> = {}): ContaFixa => ({
  id: `c${++seq}`, tipo, descricao, valor, categoria_id: null, banco_id: null, dia, inicio: '2026-01-01', fim: null, ativa: true, ...mais,
})
const nada = () => {}
/** Cartão de mentira no jeito do PicPay: fecha dia 25, vence dia 5, limite de 1.000, garantido ligado à caixinha do banco b1. */
const PICPAY: CartaoCredito = {
  id: 'pp', nome: 'PicPay', cor: '#21c25e', banco_id: 'b1', limite: 1000, dia_fechamento: 25, dia_vencimento: 5, ativo: true,
  limite_garantido: 0, garantia_caixinha: true,
}
const compra = (venc: string, valor: number, mais: Partial<Lancamento> = {}) => lanc(venc, 'saida', valor, { cartao_id: 'pp', data_compra: venc, ...mais })
const parcial = (ano: number, mes: number, valor: number, pago_em: string, mais: Partial<FaturaParcial> = {}): FaturaParcial => ({
  id: `p${++seq}`, cartao_id: 'pp', ano, mes, valor, pago_em, banco_id: 'b1', da_caixinha: false, saldo_mexido: false, ...mais,
})

// ---------- conferir ----------
class Falha extends Error {}
const perto = (nome: string, obtido: number | null | undefined, esperado: number, tolerancia = 0.005) => {
  if (obtido === null || obtido === undefined || !Number.isFinite(obtido) || Math.abs(obtido - esperado) > tolerancia) throw new Falha(`${nome}: esperava ${esperado}, deu ${obtido}`)
}
const igual = <T>(nome: string, obtido: T, esperado: T) => {
  if (JSON.stringify(obtido) !== JSON.stringify(esperado)) throw new Falha(`${nome}: esperava ${JSON.stringify(esperado)}, deu ${JSON.stringify(obtido)}`)
}
const certo = (nome: string, condicao: unknown) => { if (!condicao) throw new Falha(nome) }

interface Caso { nome: string; rodar: () => void }

const HOJE = new Date(2026, 10, 14) // 14 de novembro de 2026
const base = { faturasPagas: [], comFaturas: true, taxas: {}, hoje: HOJE }

export const CASOS: Caso[] = [

  // ==================== revisão rápida (lib/revisao.ts) e os de sempre (lib/deSempre.ts) ====================
  {
    nome: 'revisão: nunca revisou, com lançamentos: convida; conta nova: não',
    rodar() {
      const hoje = new Date(2026, 11, 9, 10, 0)
      const e = estadoDaRevisao({ revisao: REVISAO_INICIAL, ultimo: new Date(2026, 11, 8, 20, 0).toISOString(), temDados: true, hoje })
      igual('dias', e.dias, null)
      igual('convida', e.convidar, true)
      igual('não é retorno (lançou ontem)', e.retorno, false)
      igual('texto', e.revisado, 'Ainda sem revisão')
      igual('registro', e.registro, 'último lançamento ontem')
      igual('frase', fraseDoConvite(e).titulo, 'Revise seu mês em poucos minutos')
      igual('conta nova não é convidada', estadoDaRevisao({ revisao: REVISAO_INICIAL, ultimo: null, temDados: false, hoje }).convidar, false)
    },
  },
  {
    nome: 'revisão: o convite respeita a frequência, o "Agora não" e o desligado',
    rodar() {
      const hoje = new Date(2026, 11, 9, 10, 0)
      const r = (dias: number, mais: Partial<Revisao> = {}): Revisao => ({ ...REVISAO_INICIAL, em: new Date(2026, 11, 9 - dias, 21, 30).toISOString(), ...mais })
      const conv = (x: Revisao) => estadoDaRevisao({ revisao: x, ultimo: null, temDados: true, hoje }).convidar
      igual('a cada 3 dias, revisou há 2: não', conv(r(2)), false)
      igual('a cada 3 dias, revisou há 3: sim', conv(r(3)), true)
      igual('todo dia, revisou ontem (pelo calendário, mesmo com menos de 24 h): sim', conv(r(1, { frequencia: 'diaria' })), true)
      igual('todo dia, revisou hoje: não', conv(r(0, { frequencia: 'diaria' })), false)
      igual('toda semana, há 6 dias: não', conv(r(6, { frequencia: 'semanal' })), false)
      igual('desligado: nunca', conv(r(30, { frequencia: 'nunca' })), false)
      igual('agora não (hoje): não', conv(r(5, { adiadoAte: '2026-12-09' })), false)
      igual('agora não (ontem): volta', conv(r(5, { adiadoAte: '2026-12-08' })), true)
      const e = estadoDaRevisao({ revisao: r(2), ultimo: null, temDados: true, hoje })
      igual('próximo convite', e.proxima, '2026-12-10')
      igual('texto', e.revisado, 'Revisado há 2 dias')
      igual('desligado: sem próximo convite', estadoDaRevisao({ revisao: r(2, { frequencia: 'nunca' }), ultimo: null, temDados: true, hoje }).proxima, null)
    },
  },
  {
    nome: 'revisão: quem volta depois de muito tempo recebe o recomeço, sem cobrança',
    rodar() {
      const hoje = new Date(2026, 11, 9, 10, 0)
      const e = estadoDaRevisao({ revisao: { ...REVISAO_INICIAL, em: new Date(2026, 10, 20, 9, 0).toISOString() }, ultimo: null, temDados: true, hoje })
      igual('19 dias', e.dias, 19)
      igual('retorno', e.retorno, true)
      igual('botão', fraseDoConvite(e).botao, 'Recomeçar de hoje')
      certo('fala dos dias, sem culpa', fraseDoConvite(e).texto.startsWith('Faz 19 dias') && !/perdeu|atrasad|sequência/i.test(fraseDoConvite(e).texto))
      const nunca = estadoDaRevisao({ revisao: REVISAO_INICIAL, ultimo: new Date(2026, 9, 1).toISOString(), temDados: true, hoje })
      igual('nunca revisou e o último lançamento é antigo: retorno', nunca.retorno, true)
    },
  },
  {
    nome: 'revisão: sem movimentações (confirmado) × sem informações',
    rodar() {
      const hoje = new Date(2026, 11, 9, 10, 0)
      const em = new Date(2026, 11, 8, 21, 0).toISOString()
      const confirmou = estadoDaRevisao({ revisao: { ...REVISAO_INICIAL, em, confirmouTudo: true }, ultimo: null, temDados: true, hoje })
      certo('confirmou: diz que não faltava nada', confirmou.nota?.includes('não faltava lançar nada'))
      const naoConfirmou = estadoDaRevisao({ revisao: { ...REVISAO_INICIAL, em }, ultimo: null, temDados: true, hoje })
      igual('sem confirmar: não afirma nada', naoConfirmou.nota, null)
      const recomeco = estadoDaRevisao({ revisao: { ...REVISAO_INICIAL, em, recomeco: true }, ultimo: null, temDados: true, hoje })
      certo('recomeço: diz que o antes não foi conferido', recomeco.nota?.includes('não foi conferido'))
    },
  },
  {
    nome: 'revisão: o banco e o aparelho ficam com a mais recente; lixo vira o padrão',
    rodar() {
      const a = { ...REVISAO_INICIAL, mudou: '2026-12-09T10:00:00.000Z', frequencia: 'diaria' as const }
      const b = { ...REVISAO_INICIAL, mudou: '2026-12-09T11:00:00.000Z', frequencia: 'semanal' as const }
      igual('banco mais novo', revisaoMaisRecente(a, b)?.frequencia, 'semanal')
      igual('aparelho mais novo', revisaoMaisRecente(b, a)?.frequencia, 'semanal')
      igual('sem banco', revisaoMaisRecente(a, null)?.frequencia, 'diaria')
      const n = normRevisao({ em: 'ontem', frequencia: 'toda hora', adiadoAte: '9/12', confirmouTudo: 'sim' })
      igual('normalizado', n, { ...REVISAO_INICIAL })
      igual('nada', normRevisao(null), null)
    },
  },
  {
    nome: 'revisão: o que mudou desde a última (pelo momento em que foi gravado; compra parcelada uma vez)',
    rodar() {
      const l = (id: string, created_at: string, data: string, mais: Partial<Lancamento> = {}): Lancamento =>
        ({ id, ano: +data.slice(0, 4), mes: +data.slice(5, 7), tipo: 'saida', descricao: id, valor: 10, data, created_at, ...mais })
      const lancs = [
        l('velho', '2026-12-01T10:00:00Z', '2026-12-01'),
        l('novo-com-data-antiga', '2026-12-08T22:00:00Z', '2026-11-28'),
        l('p1', '2026-12-08T23:00:00Z', '2027-01-10', { compra_id: 'k', parcela: 1, parcelas: 3 }),
        l('p2', '2026-12-08T23:00:00Z', '2027-02-10', { compra_id: 'k', parcela: 2, parcelas: 3 }),
      ]
      igual('desde a revisão', novosDesde(lancs, '2026-12-05T12:00:00Z', '2026-12-09').map((x) => x.id), ['p1', 'novo-com-data-antiga'])
      igual('sem revisão: data nos últimos 7 dias', novosDesde(lancs, null, '2026-12-09').map((x) => x.id), [])
      igual('sem revisão, dia 3 (data nos 7 dias antes)', novosDesde(lancs, null, '2026-12-03').map((x) => x.id), ['novo-com-data-antiga', 'velho'])
      igual('último registro', ultimoRegistro(lancs), '2026-12-08T23:00:00.000Z')
      igual('sem created_at', ultimoRegistro([{}]), null)
    },
  },
  {
    nome: 'revisão: até a próxima entrada (o que vence antes dela, a fatura conta como uma conta)',
    rodar() {
      const i = (tipo: 'entrada' | 'saida', descricao: string, valor: number, data: string | null, mais: Partial<ItemPrevisto> = {}): ItemPrevisto =>
        ({ origem: 'conta', tipo, descricao, valor, data, atrasado: false, ...mais })
      const pend = [
        i('saida', 'Luz', 120, '2026-12-05', { atrasado: true }),
        i('saida', 'Internet', 100, '2026-12-12'),
        i('saida', 'Compra 1', 50, '2026-12-15', { origem: 'fatura', cartaoId: 'nu' }),
        i('saida', 'Compra 2', 30, '2026-12-15', { origem: 'fatura', cartaoId: 'nu' }),
        i('entrada', 'Salário', 3000, '2026-12-20'),
        i('saida', 'Aluguel', 1500, '2026-12-22'),
        i('entrada', 'Freela', 400, '2026-12-03', { atrasado: true }),
      ]
      const a = ateAProximaEntrada(pend, '2026-12-09')
      igual('próxima', a.proxima?.descricao, 'Salário')
      perto('saem antes dela (com a atrasada, sem o aluguel)', a.saidas, 300)
      igual('3 contas (fatura = 1)', a.quantas, 3)
      perto('recebimento atrasado à parte', a.receberAtrasado, 400)
      const sem = ateAProximaEntrada(pend.filter((x) => x.descricao !== 'Salário'), '2026-12-09')
      igual('sem entrada no mês', sem.proxima, null)
      perto('até o fim do mês', sem.saidas, 1800)
    },
  },
  {
    nome: 'revisão: o efeito de um lançamento compara o fim do mês antes e depois',
    rodar() {
      const f = (fim: number, mes = 12) => ({ ano: 2026, mes, momento: 'atual' as const, resultado: 0, fim, dias: 31 })
      perto('120 a menos', mudancaNoFim(f(1320), f(1200)), -120)
      igual('igual: sem mudança', mudancaNoFim(f(10), f(10)), null)
      igual('outro mês: sem comparação', mudancaNoFim(f(10, 11), f(50)), null)
    },
  },
  {
    nome: 'os de sempre: repetidos nos últimos 120 dias, mais usados primeiro, com o último valor',
    rodar() {
      const l = (descricao: string, valor: number, data: string, mais: Partial<Lancamento> = {}): Lancamento =>
        ({ id: `${descricao}${data}`, ano: +data.slice(0, 4), mes: +data.slice(5, 7), tipo: 'saida', descricao, valor, data, ...mais })
      const h = [
        l('Mercado', 200, '2026-11-01'), l('mercado ', 180, '2026-11-20'), l('Mercado', 150, '2026-12-05'),
        l('Padaria', 12, '2026-12-01'), l('Padaria', 12, '2026-12-08'),
        l('Cinema', 40, '2026-12-02'),
        l('Notebook', 300, '2026-12-01', { compra_id: 'x', cartao_id: 'c' }), l('Notebook', 300, '2026-12-01', { compra_id: 'x', cartao_id: 'c' }),
        l('Academia', 90, '2026-05-01'), l('Academia', 90, '2026-06-01'),
        l('Salário', 3000, '2026-11-05', { tipo: 'entrada' }), l('Salário', 3000, '2026-12-05', { tipo: 'entrada' }),
        l('Futuro', 1, '2026-12-20'), l('Futuro', 1, '2026-12-21'),
      ]
      const s = deSempre(h, 'saida', '2026-12-09')
      igual('lista', s.map((x) => x.descricao), ['Mercado', 'Padaria'])
      perto('último valor do mercado', s[0].valor, 150)
      igual('mercado varia', s[0].varia, true)
      igual('padaria não', s[1].varia, false)
      igual('entradas', deSempre(h, 'entrada', '2026-12-09').map((x) => x.descricao), ['Salário'])
    },
  },
  // ==================== situação do mês ====================
  {
    nome: 'conta nova / mês sem nada: sem dados, sem elogio',
    rodar() {
      const s = situacaoDoMes({ momento: 'atual', entrou: 0, saiu: 0, vaiEntrar: 0, vaiSair: 0 })
      igual('estado', s.estado, 'sem_dados')
      igual('selo vazio', s.selo, '')
    },
  },
  {
    nome: 'até hoje sobrou, mas a previsão fecha negativa: crítico, nunca "caminho certo"',
    rodar() {
      // entrou 3.000, saiu 1.000; ainda vem 800 e vão sair 3.445,56 → 2.000 + 800 − 3.445,56 = −645,56
      const s = situacaoDoMes({ momento: 'atual', entrou: 3000, saiu: 1000, vaiEntrar: 800, vaiSair: 3445.56 })
      igual('estado', s.estado, 'critico')
      perto('previsto', s.previsto, -645.56)
      igual('motivo principal', s.motivos[0].id, 'previsto_negativo')
      certo('nenhum motivo favorável junto', !s.motivos.some((m) => m.peso === 'favoravel'))
    },
  },
  {
    nome: 'exemplo do pedido: 212,67 + 800 − 3.445,56 = −2.432,89',
    rodar() {
      const s = situacaoDoMes({ momento: 'atual', entrou: 212.67, saiu: 0, vaiEntrar: 800, vaiSair: 3445.56 })
      perto('previsto', s.previsto, -2432.89)
      igual('estado', s.estado, 'critico')
    },
  },
  {
    nome: 'sobra prevista menor que 5% do que entra: atenção (mês apertado)',
    rodar() {
      // entra 6.850 no mês (0 + 6.850), sobra 160,70 → 2,3%
      const s = situacaoDoMes({ momento: 'atual', entrou: 0, saiu: 0, vaiEntrar: 6850, vaiSair: 6689.3 })
      igual('estado', s.estado, 'atencao')
      igual('motivo', s.motivos[0].id, 'margem_pequena')
    },
  },
  {
    nome: 'previsão positiva só com o salário atrasado: atenção (recebimento atrasado)',
    rodar() {
      const s = situacaoDoMes({ momento: 'atual', entrou: 0, saiu: 1000, vaiEntrar: 6500, vaiSair: 1000, receberAtrasado: 6500 })
      // 0 − 1.000 + 6.500 − 1.000 = 4.500 (69%): sem o salário atrasado seria −2.000
      igual('estado', s.estado, 'atencao')
      certo('avisa o recebimento atrasado', s.motivos.some((m) => m.id === 'recebimento_atrasado'))
      certo('avisa que até hoje saiu mais', s.motivos.some((m) => m.id === 'negativo_ate_agora'))
    },
  },
  {
    nome: 'conta atrasada deixa um mês bom em atenção',
    rodar() {
      const s = situacaoDoMes({ momento: 'atual', entrou: 5000, saiu: 1000, vaiEntrar: 0, vaiSair: 500, atrasadas: 2 })
      igual('estado', s.estado, 'atencao')
      igual('motivo', s.motivos[0].id, 'atrasadas')
    },
  },
  {
    nome: 'mês bom de verdade: favorável',
    rodar() {
      const s = situacaoDoMes({ momento: 'atual', entrou: 5000, saiu: 1000, vaiEntrar: 0, vaiSair: 500 })
      igual('estado', s.estado, 'favoravel')
      perto('previsto', s.previsto, 3500)
    },
  },
  {
    nome: 'mês que acabou: no vermelho pelo que aconteceu, sem previsão',
    rodar() {
      const s = situacaoDoMes({ momento: 'passado', entrou: 2000, saiu: 2300, vaiEntrar: 0, vaiSair: 0 })
      igual('estado', s.estado, 'critico')
      igual('sem previsão', s.previsto, null)
      igual('motivo', s.motivos[0].id, 'resultado_negativo')
    },
  },
  {
    nome: 'mês que ainda não começou: sem dados (não julga)',
    rodar() {
      igual('estado', situacaoDoMes({ momento: 'futuro', entrou: 0, saiu: 0, vaiEntrar: 100, vaiSair: 900 }).estado, 'sem_dados')
    },
  },
  {
    nome: 'mês de hoje sem nenhuma entrada lançada nem prevista: atenção, não crítico',
    rodar() {
      const s = situacaoDoMes({ momento: 'atual', entrou: 0, saiu: 1800, vaiEntrar: 0, vaiSair: 300 })
      igual('estado', s.estado, 'atencao')
      igual('motivo', s.motivos[0].id, 'sem_entradas')
    },
  },
  {
    nome: 'valores altos não perdem centavos',
    rodar() {
      const s = situacaoDoMes({ momento: 'atual', entrou: 12_345_678.91, saiu: 2_345_678.9, vaiEntrar: 0.01, vaiSair: 1_000_000 })
      perto('previsto', s.previsto, 9_000_000.02)
    },
  },

  // ==================== previsão e composição ====================
  {
    nome: 'composição: nada contado duas vezes e soma igual ao previsto',
    rodar() {
      const aluguel = conta('Aluguel', 'saida', 1800, 5)
      const luz = conta('Luz', 'saida', 200, 20)
      const salario = conta('Salário', 'entrada', 5000, 5)
      const lancs = [
        lanc('2026-11-05', 'saida', 1800, { conta_fixa_id: aluguel.id, descricao: 'Aluguel' }), // baixa do aluguel: já saiu
        lanc('2026-11-10', 'saida', 300, { descricao: 'Mercado' }), // já saiu
        lanc('2026-11-25', 'saida', 150, { descricao: 'Academia (agendado)' }), // data à frente: vem aí
        lanc('2026-11-20', 'saida', 400, { cartao_id: 'k1', descricao: 'Compra no cartão' }), // fatura de novembro em aberto
      ]
      const dd = diaADiaDoMes({ ...base, lancs, contas: [aluguel, luz, salario], ano: 2026, mes: 11 })
      perto('entrou', dd.entrou, 0)
      perto('saiu', dd.saiu, 2100)
      // luz 200 + academia 150 + cartão 400
      perto('vaiSair', dd.vaiSair, 750)
      perto('vaiEntrar (salário sem baixa)', dd.vaiEntrar, 5000)
      const c = comporPrevisao(dd)
      perto('total a pagar = vaiSair', c.totalPagar, dd.vaiSair)
      perto('total a receber = vaiEntrar', c.totalReceber, dd.vaiEntrar)
      perto('resultado', c.resultado, 0 - 2100 + 5000 - 750)
      certo('aluguel pago não aparece como pendente', !dd.pendentes.some((i) => i.descricao === 'Aluguel'))
      igual('grupos a pagar', c.pagar.map((g) => g.chave), ['conta', 'fatura:k1', 'lancamento'])
      perto('salário atrasado (era dia 5)', c.receberAtrasado, 5000)
    },
  },
  {
    nome: 'previsão: fatura já paga não é pendente, a compra vira "saiu"',
    rodar() {
      const lancs = [lanc('2026-11-10', 'saida', 400, { cartao_id: 'k1' })]
      const dd = diaADiaDoMes({ ...base, faturasPagas: [{ cartao_id: 'k1', ano: 2026, mes: 11 } as never], lancs, contas: [], ano: 2026, mes: 11 })
      perto('saiu', dd.saiu, 400)
      perto('vaiSair', dd.vaiSair, 0)
      igual('pendentes', dd.pendentes.length, 0)
    },
  },
  {
    nome: 'parcelas de dívida: lista nomeada e soma por dia dão o mesmo total, a atrasada cai em hoje',
    rodar() {
      const d: Divida = { id: 'd1', descricao: 'Empréstimo', valor_parcela: 500, inicio: '2026-09-10', total_parcelas: 6 }
      const saldos: SaldoDivida[] = [{ id: 's1', divida_id: 'd1', data: '2026-09-01', saldo: 3000 }]
      // pagou só a de setembro: outubro (10/10) está atrasada; novembro vence dia 10 (já passou: atrasada também)
      const sit = situacaoDividas([d], saldos, [{ id: 'p1', divida_id: 'd1', data: '2026-09-10', valor: 500, tipo: 'saida' }], 2026, 11, {}, '2026-11-14')
      const args = { situacao: sit, ano: 2026, mes: 11, dias: 30, hoje: 14, diaRef: '2026-11-14' }
      const lista = parcelasDoMes(args)
      igual('parcelas', lista.map((p) => p.n), [2, 3])
      certo('as duas atrasadas', lista.every((p) => p.atrasada))
      const porDia = parcelasPorDia(args)
      perto('mesmo total', porDia.reduce((t, n) => t + n, 0), lista.reduce((t, p) => t + p.valor, 0))
      perto('caem no dia de hoje', porDia[13], 1000)
      // num mês que ainda não começou, só a que vence nele (a atrasada já está no mês de hoje)
      const dez = parcelasDoMes({ ...args, mes: 12, dias: 31, hoje: 0, soDoMes: true })
      igual('dezembro', dez.map((p) => p.n), [4])
    },
  },

  {
    nome: 'dívida cadastrada inteira (48 × 643,95, "começou" em 27/11): a 1ª paga no dia 23 desconta e fica verde',
    rodar() {
      // o caso do cliente da moto: cadastrou o contrato todo com o começo no dia da 1ª parcela e pagou adiantado, dia 23
      const d: Divida = { id: 'm1', descricao: 'Moto', valor_parcela: 643.95, inicio: '2026-11-27', total_parcelas: 48 }
      const saldos: SaldoDivida[] = [{ id: 's1', divida_id: 'm1', data: '2026-11-27', saldo: 30909.6 }]
      const pag = [{ id: 'p1', divida_id: 'm1', data: '2026-11-23', valor: 643.95, tipo: 'saida' as const }]
      const sit = situacaoDividas([d], saldos, pag, 2026, 11, {}, '2026-11-30')[0]
      perto('falta pagar', sit.restante, 30265.65)
      const cal = calendarioDe(sit, '2026-11-30')!
      igual('1ª paga', cal.parcelas[0].estado, 'paga')
      igual('nada atrasado', cal.atrasadas.length, 0)
      // sem o pagamento, a 1ª (vencida em 27/11) fica atrasada
      const sem = situacaoDividas([d], saldos, [], 2026, 11, {}, '2026-11-30')[0]
      igual('sem pagar, atrasada', calendarioDe(sem, '2026-11-30')!.parcelas[0].estado, 'atrasada')
      // dívida cadastrada no meio (o saldo é só o que faltava): o pagamento de antes do começo já está descontado nele
      const meio: Divida = { ...d, id: 'm2' }
      const s2 = situacaoDividas([meio], [{ id: 's2', divida_id: 'm2', data: '2026-11-27', saldo: 30265.65 }],
        [{ ...pag[0], divida_id: 'm2' }], 2026, 11, {}, '2026-11-30')[0]
      perto('no meio, não desconta de novo', s2.restante, 30265.65)
    },
  },

  {
    nome: 'empréstimo com juros já combinados: pegou 250 e devolve 270; em parcelas, a taxa da tabela Price',
    rodar() {
      const a = jurosEmbutidos(250, { total: 270, dias: 30 })
      perto('juros', a?.juros, 20)
      perto('8% sobre o que recebeu', a?.sobreRecebido, 0.08)
      perto('8% ao mês em 30 dias', a?.aoMes, 8)
      perto('em 15 dias, 16,64% ao mês', jurosEmbutidos(250, { total: 270, dias: 15 })?.aoMes, 16.64)
      igual('sem prazo, sem taxa ao mês', jurosEmbutidos(250, { total: 270, dias: null })?.aoMes, null)
      // R$ 1.000 em 12 × R$ 100: cerca de 2,92% ao mês
      perto('Price', jurosEmbutidos(1000, { parcela: 100, parcelas: 12 })?.aoMes, 2.92)
      igual('devolve o mesmo: sem juros', jurosEmbutidos(300, { total: 300, dias: 30 }), { juros: 0, sobreRecebido: 0, aoMes: 0 })
      igual('sem valor recebido', jurosEmbutidos(0, { total: 300, dias: 30 }), null)
    },
  },
  {
    nome: 'juros de atraso por dia: % ao dia (simples e composto) e valor fixo por dia, com multa',
    rodar() {
      const base: Divida = {
        id: 'z1', descricao: 'Zé', valor_parcela: 270, inicio: '2026-11-01', total_parcelas: 1,
        atraso_juros_mes: 5, atraso_periodo: 'dia', atraso_multa: 0, atraso_tipo: 'simples', atraso_base: 'parcela', conferido_em: '2026-10-01',
      }
      const saldos: SaldoDivida[] = [{ id: 'zs', divida_id: 'z1', data: '2026-10-01', saldo: 270 }]
      const juros = (d: Divida) => situacaoDividas([d], saldos, [], 2026, 11, {}, '2026-11-11')[0]
      // venceu 01/11, hoje 11/11: 10 dias
      perto('5% ao dia, 10 dias: 270 × 5% × 10', juros(base).jurosAtraso, 135)
      perto('1% ao dia, juros sobre juros', juros({ ...base, atraso_juros_mes: 1, atraso_tipo: 'composto' }).jurosAtraso, 28.25)
      perto('% ao mês continua como antes (30 dias = 1 mês)', juros({ ...base, atraso_periodo: 'mes', atraso_juros_mes: 30 }).jurosAtraso, 27)
      const fixo = { ...base, atraso_juros_mes: 0, atraso_reais_dia: 20 }
      perto('R$ 20 por dia, 10 dias', juros(fixo).jurosAtraso, 200)
      perto('com multa de 2%', juros({ ...fixo, atraso_multa: 2 }).jurosAtraso, 205.4)
      perto('falta pagar hoje', juros(fixo).restanteHoje, 470)
      // os juros contam desde a conferência, se ela for depois do vencimento
      perto('conferido em 06/11: 5 dias', juros({ ...fixo, conferido_em: '2026-11-06' }).jurosAtraso, 100)
      igual('regra por dia', regraDoAtraso(base), 'No atraso: 5% ao dia sobre cada parcela atrasada · conferido em 1 de out')
      igual('regra em reais', regraDoAtraso(fixo)?.replace(/\s/g, ' '), 'No atraso: R$ 20,00 por dia · conferido em 1 de out')
      // para os conselhos: o mesmo em % ao mês
      perto('5% ao dia pesam 150% ao mês', jurosQuePesam(juros(base)), 150)
      perto('R$ 20 por dia em R$ 270 pesam cerca de 222% ao mês', jurosQuePesam(juros(fixo)), 222.22)
    },
  },

  // ==================== comparação ====================
  {
    nome: 'comparação do mês correndo: mesmo intervalo do mês anterior',
    rodar() {
      const lancs = [
        lanc('2026-11-02', 'saida', 300, { categoria_id: 'mercado' }),
        lanc('2026-11-12', 'saida', 200, { categoria_id: 'transporte' }),
        lanc('2026-11-20', 'saida', 999, { categoria_id: 'mercado' }), // depois de hoje: fora
        lanc('2026-10-03', 'saida', 100, { categoria_id: 'mercado' }),
        lanc('2026-10-14', 'saida', 300, { categoria_id: 'transporte' }), // dia 14 entra (até o dia 14)
        lanc('2026-10-25', 'saida', 5000, { categoria_id: 'mercado' }), // depois do dia 14 de outubro: fora
      ]
      const c = compararGastos({ lancs, ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: (l) => l.categoria_id ?? undefined })!
      igual('corte', [c.ateDia, c.ateDiaAnterior], [14, 14])
      perto('atual', c.atual, 500)
      perto('anterior', c.anterior, 400)
      perto('variação', c.variacao, 0.25)
      igual('maior alta', c.maiorAlta?.id, 'mercado')
      perto('alta de mercado', c.maiorAlta?.diferenca, 200)
      igual('maior queda', c.maiorQueda?.id, 'transporte')
      igual('lançamentos da alta', c.maiorAlta?.lancsAtual.map((l) => l.valor), [300])
    },
  },
  {
    nome: 'comparação: dia 31 contra mês de 30 dias corta no dia 30',
    rodar() {
      const lancs = [lanc('2026-12-31', 'saida', 10), lanc('2026-11-30', 'saida', 20)]
      const c = compararGastos({ lancs, ano: 2026, mes: 12, hoje: '2026-12-31', categoriaDe: () => undefined })!
      igual('corte', [c.ateDia, c.ateDiaAnterior], [31, 30])
      perto('anterior', c.anterior, 20)
    },
  },
  {
    nome: 'comparação: sem gasto no anterior não vira porcentagem; sem lançamento no anterior não compara',
    rodar() {
      const soEntrada = [lanc('2026-10-05', 'entrada', 1000), lanc('2026-11-05', 'saida', 120, { categoria_id: 'lazer' })]
      const c = compararGastos({ lancs: soEntrada, ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: (l) => l.categoria_id ?? undefined })!
      igual('sem porcentagem', c.variacao, null)
      igual('tem base', c.semBase, false)
      const vazio = compararGastos({ lancs: [lanc('2026-11-05', 'saida', 120)], ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: () => undefined })!
      igual('sem base', vazio.semBase, true)
      igual('sem destaque', vazio.maiorAlta, null)
    },
  },
  {
    nome: 'comparação: janeiro olha dezembro do ano anterior; mês fechado compara inteiro; mês futuro não compara',
    rodar() {
      const lancs = [lanc('2026-01-20', 'saida', 100), lanc('2025-12-28', 'saida', 80)]
      const jan = compararGastos({ lancs, ano: 2026, mes: 1, hoje: '2026-11-14', categoriaDe: () => undefined })!
      igual('mês anterior', [jan.anoAnterior, jan.mesAnterior], [2025, 12])
      igual('inteiro', jan.ateDia, null)
      perto('anterior inteiro', jan.anterior, 80)
      igual('futuro', compararGastos({ lancs, ano: 2026, mes: 12, hoje: '2026-11-14', categoriaDe: () => undefined }), null)
    },
  },

  // ==================== cartão: pular compra, pagar parte, pagar com o cofrinho ====================
  {
    nome: 'cartão: pular compra tira 100 da fatura de 800 e põe na próxima; voltar desfaz',
    rodar() {
      const a = compra('2026-12-05', 700, { descricao: 'Mercado' })
      const b = compra('2026-12-05', 100, { descricao: 'Tênis' })
      const patch = pularParcela(b, PICPAY)
      igual('vai para janeiro, no vencimento dela, lembrando de onde saiu', patch, { ano: 2027, mes: 1, data: '2027-01-05', pulada_de: '2026-12-05' })
      const pulada = { ...b, ...patch }
      const dez = faturaDoMes(PICPAY, [a, pulada], [], 2026, 12, '2026-11-14')
      const jan = faturaDoMes(PICPAY, [a, pulada], [], 2027, 1, '2026-11-14')
      perto('dezembro fica com 700', dez.valor, 700)
      perto('janeiro ganha os 100', jan.valor, 100)
      igual('dezembro sabe o que pulou', dez.puladas.map((l) => l.descricao), ['Tênis'])
      igual('janeiro não acha que pulou dele', jan.puladas.length, 0)
      // pular de novo (de janeiro para fevereiro): continua lembrando de dezembro, e voltar leva direto para lá
      const deNovo = { ...pulada, ...pularParcela(pulada, PICPAY) }
      igual('pulou de novo', [deNovo.ano, deNovo.mes, deNovo.pulada_de], [2027, 2, '2026-12-05'])
      igual('voltar', voltarParcela(deNovo), { ano: 2026, mes: 12, data: '2026-12-05', pulada_de: null })
      igual('compra que não pulou não volta', voltarParcela(a), null)
      // a taxa do banco para pular entra como compra à vista na fatura seguinte
      const t = taxaParaPular(PICPAY, { ano: 2026, mes: 12 }, 4.9, '2026-11-14')
      igual('taxa na fatura de janeiro', [t.ano, t.mes, t.data, t.valor, t.parcelas, t.cartao_id], [2027, 1, '2027-01-05', 4.9, 1, 'pp'])
    },
  },
  {
    nome: 'cartão: pular uma parcela só muda aquela parcela; as outras ficam onde estão',
    rodar() {
      const ps = ['2026-11-05', '2026-12-05', '2027-01-05'].map((d, i) => compra(d, 100, { compra_id: 'fone', parcela: i + 1, parcelas: 3, data_compra: '2026-10-20' }))
      const movida = ps.map((l) => (l.parcela === 2 ? { ...l, ...pularParcela(l, PICPAY) } : l))
      igual('valores por fatura', [[2026, 11], [2026, 12], [2027, 1], [2027, 2]].map(([a, m]) => faturaDoMes(PICPAY, movida, [], a, m, '2026-11-14').valor), [100, 0, 200, 0])
      igual('a 3ª continua a 3ª', movida.filter((l) => l.mes === 1).map((l) => l.parcela).sort(), [2, 3])
    },
  },
  {
    nome: 'cartão: pagar parte deixa a fatura em aberto pelo que falta (status, limite e "falta pagar")',
    rodar() {
      const lancs = [compra('2026-12-05', 800)]
      const ps = [parcial(2026, 12, 300, '2026-11-10')]
      const s = situacaoCartao(PICPAY, lancs, [], 2026, 12, '2026-11-14', 0, ps)
      perto('pago em parte', s.pagoEmParte, 300)
      perto('falta', s.falta, 500)
      igual('continua aberta', s.status, 'aberta')
      igual('o selo diz quanto falta', textoStatus(s), `Faltam ${fmtValor(500)} · vence em 21 dias`)
      perto('limite usado só pelo que falta', s.limiteUsado, 500)
      perto('falta pagar no topo', totalFaturasAPagar([s]), 500)
      // sem o pagamento de parte, tudo como antes
      const antes = situacaoCartao(PICPAY, lancs, [], 2026, 12, '2026-11-14', 0)
      perto('sem parte: falta tudo', antes.falta, 800)
      perto('sem parte: limite usado inteiro', antes.limiteUsado, 800)
    },
  },
  {
    nome: 'cartão: fatura vencida paga em parte continua atrasada pelo resto; coberta, não fica atrasada',
    rodar() {
      const lancs = [compra('2026-10-05', 400)]
      const metade = faturaDoMes(PICPAY, lancs, [], 2026, 10, '2026-11-14', [parcial(2026, 10, 100, '2026-10-05')])
      igual('atrasada', metade.status, 'atrasada')
      perto('pelo resto', metade.falta, 300)
      perto('o limite conta o resto', limiteDoCartao(PICPAY, lancs, [], '2026-11-14', 0, [parcial(2026, 10, 100, '2026-10-05')]).usado, 300)
      const coberta = faturaDoMes(PICPAY, lancs, [], 2026, 10, '2026-11-14', [parcial(2026, 10, 400, '2026-10-05')])
      igual('coberta: não fica atrasada', coberta.status, 'fechada')
      perto('nada falta', coberta.falta, 0)
      // pagamento de outra fatura (ou de outro cartão) não entra
      const outra = faturaDoMes(PICPAY, lancs, [], 2026, 10, '2026-11-14', [parcial(2026, 9, 100, '2026-09-05'), { ...parcial(2026, 10, 100, '2026-10-05'), cartao_id: 'outro' }])
      perto('só os desta fatura', outra.falta, 400)
    },
  },
  {
    nome: 'cartão: pagar com o cofrinho tira da caixinha no mês do pagamento, e o limite garantido diminui junto',
    rodar() {
      const pago = { valor: 100, pago_em: '2026-11-10', banco_id: 'b1', da_caixinha: true, saldo_mexido: true }
      igual('tira', efeitoNaCaixinha(pago), [{ ano: 2026, mes: 11, efeitos: [{ banco: 'b1', tipo: 'caixinha', delta: -100 }] }])
      igual('desfazer devolve', efeitoNaCaixinha(pago, -1), [{ ano: 2026, mes: 11, efeitos: [{ banco: 'b1', tipo: 'caixinha', delta: 100 }] }])
      // pago pela conta: sai da conta corrente do banco (antes não saía de lugar nenhum, e o saldo ficava maior do que era)
      igual('da conta: tira da conta, não da caixinha', efeitoNaCaixinha({ ...pago, da_caixinha: false }), [{ ano: 2026, mes: 11, efeitos: [{ banco: 'b1', tipo: 'cc', delta: -100 }] }])
      igual('o app não mexeu: desfazer não devolve nada', efeitoNaCaixinha({ ...pago, saldo_mexido: false }, -1), [])
      igual('sem banco: nada', efeitoNaCaixinha({ ...pago, banco_id: null }), [])
      const meses: Mes[] = [{ ano: 2026, mes: 11, investimentos: 0, moedas: {}, meta_usd: 0, caixa: { b1: { cc: 50, caixinha: 300 } } }]
      const r = ajustarMesesComEfeitos(meses, efeitoNaCaixinha(pago), HOJE)
      const nov = r.meses.find((m) => m.ano === 2026 && m.mes === 11)!
      igual('caixinha 300 → 200, conta igual', nov.caixa.b1, { cc: 50, caixinha: 200 })
      perto('limite garantido acompanha a caixinha', garantidoDo(PICPAY, nov.caixa.b1?.caixinha), 200)
    },
  },
  {
    nome: 'cartão: conferir o limite com o banco ensina quanto o cofrinho vale de limite (PicPay: R$ 50 viram R$ 55)',
    rodar() {
      // o caso do dono: 300 aprovados, 70,48 no cofrinho, o PicPay mostra "Máximo R$ 377" (arredonda 377,53 para baixo)
      const r = aprenderFator(377, 300, 70.48)
      certo('aprendeu', r.ok)
      if (!r.ok) return
      perto('110%', r.fator, 1.1)
      igual('não bateu com o um para um', r.bateu, false)
      perto('limite 300 + 77,53', r.limite, 377.53)
      const pp = { ...PICPAY, limite: 300, garantia_fator: 1.1 }
      perto('R$ 50 no cofrinho viram R$ 55', garantidoDo(pp, 50), 55)
      perto('e R$ 70,48 viram R$ 77,53', garantidoDo(pp, 70.48), 77.53)
      perto('valor fixo não usa o fator', garantidoDo({ ...pp, garantia_caixinha: false, limite_garantido: 40 }, 999), 40)
      perto('sem fator, um para um', garantidoDo(PICPAY, 70.48), 70.48)
      // conferir de novo com o mesmo número: bateu
      const de_novo = aprenderFator(377, 300, 70.48, 1.1)
      igual('bateu', de_novo.ok && de_novo.bateu, true)
      // o banco parou de dar o bônus: volta para um para um
      const sem_bonus = aprenderFator(370, 300, 70.48, 1.1)
      igual('voltou a 1', sem_bonus.ok && sem_bonus.fator, 1)
      // regra que não é redonda: a conta crua
      const cru = aprenderFator(1260, 1000, 200)
      igual('130%', cru.ok && cru.fator, 1.3)
      const estranho = aprenderFator(1237, 1000, 200)
      igual('118,5% vira 1,19', estranho.ok && estranho.fator, 1.19)
      igual('cofrinho vazio: não dá para saber', aprenderFator(377, 300, 0), { ok: false, motivo: 'sem-caixinha' })
      igual('número que não fecha', aprenderFator(5000, 300, 70.48), { ok: false, motivo: 'nao-fecha' })
      igual('menor que o aprovado', aprenderFator(200, 300, 70.48), { ok: false, motivo: 'nao-fecha' })
    },
  },
  {
    nome: 'cartão: lembrete de conferir o limite depois de guardar no cofrinho',
    rodar() {
      const guardar = (data: string, mais: Partial<Lancamento> = {}) => lanc(data, 'saida', 20, { banco_id: 'b9', guardado_banco_id: 'b1', guardado_tipo: 'caixinha', ...mais })
      const nunca = { ...PICPAY }
      igual('nunca conferiu e nada guardado: sem lembrete', lembreteDoLimite(nunca, [], '2026-12-02'), null)
      igual('nunca conferiu, guardou um: lembra', lembreteDoLimite(nunca, [guardar('2026-12-01')], '2026-12-02'), { depositos: 1, desde: null })
      igual('guardou faz mais de 30 dias: não', lembreteDoLimite(nunca, [guardar('2026-10-01')], '2026-12-02'), null)
      const conferido = { ...PICPAY, limite_conferido_em: '2026-11-20T15:00:00' }
      igual('conferiu, guardou um: ainda não', lembreteDoLimite(conferido, [guardar('2026-11-25')], '2026-12-02'), null)
      igual('conferiu, guardou dois: lembra', lembreteDoLimite(conferido, [guardar('2026-11-25'), guardar('2026-12-01')], '2026-12-02'), { depositos: 2, desde: '2026-11-20' })
      igual('antes da conferência não conta', lembreteDoLimite(conferido, [guardar('2026-11-10'), guardar('2026-12-01')], '2026-12-02'), null)
      igual('na reserva ou em outro banco não conta',
        lembreteDoLimite(conferido, [guardar('2026-11-25', { guardado_tipo: 'reserva' }), guardar('2026-12-01', { guardado_banco_id: 'b2' }), guardar('2026-12-01')], '2026-12-02'), null)
      igual('entrada não conta', lembreteDoLimite(nunca, [guardar('2026-12-01', { tipo: 'entrada' })], '2026-12-02'), null)
      igual('cartão sem caixinha ligada: nunca lembra', lembreteDoLimite({ ...nunca, garantia_caixinha: false }, [guardar('2026-12-01')], '2026-12-02'), null)
      igual('cartão arquivado: nunca lembra', lembreteDoLimite({ ...nunca, ativo: false }, [guardar('2026-12-01')], '2026-12-02'), null)
    },
  },
  {
    nome: 'cartão: compra que outra pessoa paga fica na fatura e no limite, fora dos seus gastos',
    rodar() {
      const prime = compra('2026-12-05', 19.9, { descricao: 'Amazon Prime', pago_por: 'Mãe' })
      const lancs = [compra('2026-12-05', 300, { descricao: 'Mercado' }), prime, compra('2026-12-05', 10, { pago_por: '  ' })]
      const f = faturaDoMes(PICPAY, lancs, [], 2026, 12, '2026-11-14')
      perto('a fatura do banco tem tudo', f.valor, 329.9)
      igual('de quem é', f.deOutros, [{ nome: 'Mãe', valor: 19.9 }])
      perto('o limite usa tudo', limiteDoCartao(PICPAY, lancs, [], '2026-11-14', 0).usado, 329.9)
      const conta = contaNasSaidas([])
      igual('nos seus gastos, só as suas (nome em branco é você)', lancs.filter(conta).map((l) => l.valor), [300, 10])
      // o mês: entra 3.000, a fatura é de 329,90 mas 19,90 é da mãe → sobra 3.000 − 310
      const mes = [lanc('2026-12-02', 'entrada', 3000), ...lancs]
      perto('sobra do mês', sobrasPorMes(mes, []).get(chaveDoMes(2026, 12)), 2690)
      const dd = diaADiaDoMes({ ...base, lancs: mes.filter(conta), contas: [], ano: 2026, mes: 12 })
      perto('a previsão não espera os 19,90', dd.vaiSair, 310)
    },
  },
  {
    nome: 'previsão: fatura paga em parte sai do "vem aí" e entra no "já saiu" (nada conta duas vezes)',
    rodar() {
      const lancs = [compra('2026-11-20', 800), lanc('2026-11-02', 'entrada', 3000)]
      const ps = [parcial(2026, 11, 300, '2026-11-10')]
      const dd = diaADiaDoMes({ ...base, lancs, faturasParciais: ps, contas: [], ano: 2026, mes: 11 })
      perto('já saiu', dd.saiu, 300)
      perto('vem aí', dd.vaiSair, 500)
      perto('saiu no dia do pagamento', dd.saiuDia[9], 300)
      const comp = comporPrevisao(dd)
      perto('fatura no "a pagar"', comp.totalPagar, 500)
      perto('resultado: 3.000 − 800', comp.resultado, 2200)
      const ano = previsaoDoAno({ ...base, lancs, faturasParciais: ps, contas: [], ano: 2026 })[10]
      igual('ano: saiu e vai sair', [ano.saiu, ano.vaiSair], [300, 500])
      // compra pulada depois do pagamento de parte: o "vem aí" não fica negativo
      const pouco = diaADiaDoMes({ ...base, lancs: [compra('2026-11-20', 200)], faturasParciais: ps, contas: [], ano: 2026, mes: 11 })
      igual('limitado ao que está em aberto', [pouco.saiu, pouco.vaiSair], [200, 0])
    },
  },

  // ==================== contas: atrasadas, próximas, depois ====================
  {
    nome: 'fatura de outubro não entra em "próximos 7 dias": vai para atrasadas, com os dias',
    rodar() {
      const internet = conta('Internet', 'saida', 120, 9)
      const agua = conta('Água', 'saida', 90, 18)
      const iptu = conta('IPTU', 'saida', 300, 28)
      const contas = situacoesDoMes([internet, agua, iptu], [], 2026, 11, '2026-11-14')
      const cartao = {
        cartao: { id: 'k1', nome: 'Itaú' }, valor: 960, falta: 960, status: 'aberta', vencimento: '2026-11-20',
        atrasadas: [{ ano: 2026, mes: 10, valor: 1400, falta: 1400, vencimento: '2026-10-27' }],
      } as unknown as SituacaoCartao
      const { lista } = tarefasDoMes({
        ano: 2026, mes: 11, contas, faturas: [cartao], dividas: [], diaRef: '2026-11-14', hoje: '2026-11-14',
        aoPagarConta: nada, aoPagarDivida: nada, aoVerCartoes: nada,
      })
      const g = agruparTarefas(lista, '2026-11-21')
      igual('atrasadas', g.atrasadas.map((t) => [t.titulo.includes('Itaú') ? 'fatura' : t.titulo, t.diasAtraso]), [['fatura', 18], ['Internet', 5]])
      igual('próximos 7 dias', g.proximas.map((t) => t.titulo.includes('Itaú') ? 'fatura' : t.titulo), ['Água', 'fatura'])
      igual('depois', g.depois.map((t) => t.titulo), ['IPTU'])
      igual('cada uma em um grupo só', g.atrasadas.length + g.proximas.length + g.depois.length, lista.length)
    },
  },
  {
    nome: 'conta paga não fica pendente',
    rodar() {
      const internet = conta('Internet', 'saida', 120, 9)
      const contas = situacoesDoMes([internet], [lanc('2026-11-09', 'saida', 120, { conta_fixa_id: internet.id })], 2026, 11, '2026-11-14')
      const { lista } = tarefasDoMes({
        ano: 2026, mes: 11, contas, faturas: [], dividas: [], diaRef: '2026-11-14', hoje: '2026-11-14',
        aoPagarConta: nada, aoPagarDivida: nada, aoVerCartoes: nada,
      })
      igual('nada a fazer', lista.length, 0)
    },
  },
  {
    nome: 'comparação: o destaque segue a direção do total; queda em "sem categoria" é reclassificação, não economia',
    rodar() {
      const cat = (l: Lancamento) => l.categoria_id ?? undefined
      const sobe = [lanc('2026-10-03', 'saida', 100, { categoria_id: 'mercado' }), lanc('2026-11-03', 'saida', 400, { categoria_id: 'mercado' }),
        lanc('2026-10-04', 'saida', 50, { categoria_id: 'lazer' }), lanc('2026-11-04', 'saida', 30, { categoria_id: 'lazer' })]
      const d1 = destaqueDaComparacao(compararGastos({ lancs: sobe, ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: cat }))
      igual('alta', [d1?.tipo, d1?.id], ['alta', 'mercado'])
      perto('diferença', d1?.diferenca, 300)
      const cai = [lanc('2026-10-03', 'saida', 900), lanc('2026-11-03', 'saida', 100), lanc('2026-10-05', 'saida', 100, { categoria_id: 'lazer' }), lanc('2026-11-05', 'saida', 120, { categoria_id: 'lazer' })]
      const d2 = destaqueDaComparacao(compararGastos({ lancs: cai, ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: cat }))
      igual('reclassificação', [d2?.tipo, d2?.id], ['reclassificacao', ''])
      const semBase = compararGastos({ lancs: [lanc('2026-11-03', 'saida', 100)], ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: cat })
      igual('sem base, sem destaque', destaqueDaComparacao(semBase), null)
    },
  },
  {
    nome: 'principais gastos: partes do mesmo total, demais categorias somam o resto',
    rodar() {
      const cat = (l: Lancamento) => l.categoria_id ?? undefined
      const lancs = [lanc('2026-10-03', 'saida', 10), ...[['a', 610], ['b', 200], ['c', 100], ['d', 60], ['e', 30]].map(([id, v]) => lanc('2026-11-03', 'saida', v as number, { categoria_id: id as string })),
        lanc('2026-11-20', 'saida', 999, { categoria_id: 'a' })]
      const f = fatiasDoPeriodo(compararGastos({ lancs, ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: cat })!)
      igual('as 3 maiores', f.principais.map((x) => x.id), ['a', 'b', 'c'])
      perto('a é 61% do total (o lançamento do dia 20 ainda não aconteceu)', f.principais[0].parte, 0.61)
      igual('demais', [f.demais?.quantas, f.demais?.valor], [2, 90])
      perto('tudo soma 100%', f.principais.reduce((t, x) => t + x.parte, 0) + (f.demais?.parte ?? 0), 1)
    },
  },
  {
    nome: 'a frase da categoria que mais pesou: nome no meio da frase, sigla intacta, sem categoria e mês sem gastos',
    rodar() {
      const cat = (l: Lancamento) => l.categoria_id ?? undefined
      const comp = (lancs: Lancamento[]) => compararGastos({ lancs, ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: cat })
      const cats = [{ id: 'm', nome: 'Moradia' }, { id: 'p', nome: 'PIX enviados' }]
      const a = maiorCategoria(comp([lanc('2026-10-03', 'saida', 10), lanc('2026-11-03', 'saida', 700, { categoria_id: 'm' }), lanc('2026-11-04', 'saida', 300, { categoria_id: 'p' })]), cats, 'novembro')
      igual('moradia', a, { id: 'm', frase: 'Em novembro, moradia concentra a maior parte das suas despesas.' })
      const b = maiorCategoria(comp([lanc('2026-11-03', 'saida', 900, { categoria_id: 'p' }), lanc('2026-11-04', 'saida', 100, { categoria_id: 'm' })]), cats, 'novembro')
      igual('sigla fica como está', b?.frase, 'Em novembro, PIX enviados concentra a maior parte das suas despesas.')
      const c = maiorCategoria(comp([lanc('2026-11-03', 'saida', 500)]), cats, 'novembro')
      igual('sem categoria', c?.frase, 'Em novembro, a maior parte das suas despesas está sem categoria.')
      igual('sem gastos, sem frase', maiorCategoria(comp([lanc('2026-11-03', 'entrada', 500)]), cats, 'novembro'), null)
      igual('sem comparação, sem frase', maiorCategoria(null, cats, 'novembro'), null)
    },
  },
  {
    nome: 'comparação: pagamento de fatura lançado como saída junto com compras no cartão avisa dupla contagem',
    rodar() {
      const lancs = [lanc('2026-10-03', 'saida', 100), lanc('2026-11-03', 'saida', 300, { cartao_id: 'k1' }),
        lanc('2026-11-10', 'saida', 300, { descricao: 'Pagamento fatura Nubank' })]
      igual('em dobro', compararGastos({ lancs, ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: () => undefined })!.faturaEmDobro, true)
      igual('sem cartão, não', compararGastos({ lancs: [lancs[0], lancs[2]], ano: 2026, mes: 11, hoje: '2026-11-14', categoriaDe: () => undefined })!.faturaEmDobro, false)
    },
  },

  // ==================== Início do celular ====================
  {
    nome: 'celular: pequenos vizinhos viram par, pequeno sem vizinho fica sozinho, ordem da lista mantida',
    rodar() {
      igual('linhas', linhasDaGrade(['entrou-saiu', 'gasto-dia', 'contas', 'nota', 'metas', 'comparacao']), [
        { tipo: 'par', ids: ['entrou-saiu', 'gasto-dia'] }, { tipo: 'grande', ids: ['contas'] }, { tipo: 'sozinho', ids: ['nota'] },
        { tipo: 'grande', ids: ['metas'] }, { tipo: 'sozinho', ids: ['comparacao'] },
      ])
      igual('três pequenos: par e sozinho', linhasDaGrade(['nota', 'gasto-dia', 'comparacao']).map((l) => l.tipo), ['par', 'sozinho'])
      igual('vazio', linhasDaGrade([]), [])
    },
  },
  {
    nome: 'computador: pequeno sozinho fica com meia linha (não a linha toda) e pequeno sem par não abre degrau',
    rodar() {
      const larguras = (ids: Parameters<typeof linhasDoComputador>[0], t?: Parameters<typeof linhasDoComputador>[1]) =>
        linhasDoComputador(ids, t).map((l) => l.map((k) => `${k.id}:${k.colunas}`))
      // o pequeno posto no fim pela folha "Adicionar cartões" ocupava as 12 colunas
      igual('pequeno no fim', larguras(['contas', 'ultimos', 'entrou-saiu']), [['contas:6', 'ultimos:6'], ['entrou-saiu:6']])
      // pequeno ao lado de um grande: os dois com meia linha (antes 3 + 9, e o resto da grade ficava em degrau)
      igual('pequeno e grande', larguras(['nota', 'orientacao']), [['nota:6', 'orientacao:6']])
      igual('dois pequenos dividem', larguras(['nota', 'gasto-dia']), [['nota:6', 'gasto-dia:6']])
      igual('par de pequenos ao lado de um grande', larguras(['nota', 'gasto-dia', 'metas']), [['nota:3', 'gasto-dia:3', 'metas:6']])
      igual('grande sozinho no fim ocupa a linha', larguras(['contas', 'ultimos', 'guardado']), [['contas:6', 'ultimos:6'], ['guardado:12']])
      igual('gráfico e resumo', larguras(['evolucao', 'resumo-mes']), [['evolucao:8', 'resumo-mes:4']])
    },
  },
  {
    nome: 'computador: o cartão livre se ajusta ao lado do que a pessoa alargou (sem buraco)',
    rodar() {
      const larguras = (ids: Parameters<typeof linhasDoComputador>[0], t?: Parameters<typeof linhasDoComputador>[1]) =>
        linhasDoComputador(ids, t).map((l) => l.map((k) => `${k.id}:${k.colunas}`))
      // metas alargada para ⅔: 'Te devem' (antes) encolhe para ⅓ em vez de ficar sozinho na linha de cima
      igual('alargado depois', larguras(['receber', 'metas', 'guardado'], { metas: { c: 8 } }), [['receber:4', 'metas:8'], ['guardado:12']])
      // alargado antes: o próximo livre pega a sobra
      igual('alargado antes', larguras(['metas', 'guardado', 'contas'], { metas: { c: 8 } }), [['metas:8', 'guardado:4'], ['contas:12']])
      // sobra menor que o mínimo do cartão: ele vai para a linha de baixo
      igual('não cabe', larguras(['metas', 'contas'], { metas: { c: 10 } }), [['metas:10'], ['contas:12']])
      // dois escolhidos que somam mais de 12 não encolhem um ao outro
      igual('dois escolhidos', larguras(['metas', 'contas'], { metas: { c: 8 }, contas: { c: 8 } }), [['metas:8'], ['contas:8']])
    },
  },
  {
    nome: 'computador: largura pronta (¼ ⅓ ½ ⅔ inteira) e colunas mínimas numa janela estreita',
    rodar() {
      igual('metade → dois terços', proximaLargura('metas', 6), 8)
      igual('inteira → a menor que cabe', proximaLargura('metas', 12), 4)
      igual('pequeno começa em ¼', proximaLargura('nota', 12), 3)
      igual('gráfico do ano não fica com ¼', proximaLargura('evolucao', 12), 6)
      igual('largura fora da lista vai para a próxima', proximaLargura('contas', 7), 8)
      // colunas de 78 px (tela de 1440): 3 colunas bastam; de 40 px (tela estreita): o grande precisa de 5
      igual('largo', colunasParaCaber('contas', 78), 3)
      igual('estreito', colunasParaCaber('contas', 40), 5)
      igual('pequeno estreito', colunasParaCaber('nota', 40), 3)
      const a = redimensionarCartao(undefined, 'equilibrado', 'metas', { c: 8 }, '1')
      igual('guardado', a.tamanhos, { metas: { c: 8 } })
    },
  },
  {
    nome: 'celular: tamanho P, M e G (lista, gráfico e pequeno na linha inteira); o de sempre não fica guardado',
    rodar() {
      const a = redimensionarNoCelular(undefined, 'equilibrado', 'contas', 'P', '1')
      igual('guardou P', a.noCelular, { contas: 'P' })
      igual('lê P', tamanhoNoCelular(a, 'equilibrado', 'contas'), 'P')
      igual('outro jeito não vale', tamanhoNoCelular(a, 'simples', 'contas'), 'M')
      const b = redimensionarNoCelular(a, 'equilibrado', 'contas', 'M', '2')
      igual('o de sempre apaga', b.noCelular, undefined)
      igual('resumo do mês tem um tamanho só', redimensionarNoCelular(undefined, 'equilibrado', 'resumo-mes', 'G', '1').noCelular, undefined)
      // o computador guarda à parte: mudar um não apaga o outro
      const c = redimensionarCartao(redimensionarNoCelular(undefined, 'equilibrado', 'nota', 'G', '1'), 'equilibrado', 'metas', { c: 8 }, '2')
      igual('os dois', [c.noCelular, c.tamanhos], [{ nota: 'G' }, { metas: { c: 8 } }])
      igual('tirar um cartão mantém os tamanhos', removerCartao(c, 'equilibrado', 'metas', '3').noCelular, { nota: 'G' })
      // pequeno em G ocupa a linha: não faz par com o vizinho
      igual('linhas', linhasDaGrade(['nota', 'gasto-dia', 'comparacao'], { nota: 'G' }).map((l) => l.tipo), ['grande', 'par'])
      const n = normCelular({ v: 1, inicio: { base: 'simples', ordem: [], removidos: [], em: '1', noCelular: { contas: 'G', nota: 'M', metas: 'X', zzz: 'P', 'resumo-mes': 'P' } } })!
      igual('normalizado', n.inicio!.noCelular, { contas: 'G' })
    },
  },
  {
    nome: 'celular: arrastar leva o cartão para a posição, pulando os escondidos',
    rodar() {
      // simples: evolucao, resumo-mes, contas, ultimos, orientacao, metas; 'ultimos' escondido
      const visiveis = ['evolucao', 'resumo-mes', 'contas', 'orientacao', 'metas'] as const
      const a = moverCartaoPara(undefined, 'simples', 'metas', 0, [...visiveis], '1')!
      igual('para o topo', cartoesDaInicio(a, 'simples'), ['metas', 'evolucao', 'resumo-mes', 'ultimos', 'contas', 'orientacao'])
      const b = moverCartaoPara(undefined, 'simples', 'evolucao', 2, [...visiveis], '1')!
      igual('para o meio', cartoesDaInicio(b, 'simples'), ['resumo-mes', 'contas', 'evolucao', 'ultimos', 'orientacao', 'metas'])
      igual('mesmo lugar', moverCartaoPara(undefined, 'simples', 'contas', 2, [...visiveis], '1'), null)
    },
  },
  // ==================== o costume de cada descrição no formulário de lançamento (lib/costume.ts) ====================
  {
    nome: 'costume: Uber sempre no Pix não vira crédito por causa de uma corrida no cartão',
    rodar() {
      // a corrida no cartão é gravada com a data do vencimento da fatura (no futuro): antes ela ficava "por último" e vencia
      const pix = [1, 4, 8, 12, 15].map((d) => lanc(`2026-11-${String(d).padStart(2, '0')}`, 'saida', 25, { descricao: 'Uber', forma: 'pix', banco_id: 'nu', categoria_id: 'transp' }))
      const cartao = lanc('2026-12-10', 'saida', 30, { descricao: 'Uber', cartao_id: 'pp', data_compra: '2026-11-06', compra_id: 'k1', parcela: 1, parcelas: 1, categoria_id: 'transp' })
      const c = costumeDe([...pix, cartao], 'uber', 'saida', (l) => l.categoria_id ?? undefined)!
      igual('forma', c.forma, 'pix')
      igual('banco do Pix', c.bancoId, 'nu')
      igual('categoria', c.categoriaId, 'transp')
      igual('vezes', c.vezes, 6)
      igual('sem cartão', c.cartaoId, null)
    },
  },
  {
    nome: 'costume: o que é sempre no cartão continua no cartão, e a compra parcelada conta uma vez',
    rodar() {
      // 3 meses de Netflix no cartão + uma compra de 10 parcelas (não pode valer 10 votos)
      const netflix = ['2026-08-14', '2026-09-14', '2026-10-14'].map((d, i) => lanc(`2026-${String(9 + i).padStart(2, '0')}-05`, 'saida', 55.9,
        { descricao: 'Netflix', cartao_id: 'pp', data_compra: d, compra_id: `n${i}`, parcela: 1, parcelas: 1 }))
      const c = costumeDe(netflix, 'NETFLIX ', 'saida', () => undefined)!
      igual('crédito', c.forma, 'credito')
      igual('o cartão', c.cartaoId, 'pp')
      const parcelas = Array.from({ length: 10 }, (_, i) => lanc(`2027-${String(1 + i).padStart(2, '0')}-05`, 'saida', 100,
        { descricao: 'Geladeira', cartao_id: 'pp', data_compra: '2026-11-20', compra_id: 'g', parcela: i + 1, parcelas: 10 }))
      const pix = [lanc('2026-10-01', 'saida', 900, { descricao: 'Geladeira', forma: 'pix' }), lanc('2026-09-01', 'saida', 900, { descricao: 'Geladeira', forma: 'pix' })]
      const g = costumeDe([...parcelas, ...pix], 'Geladeira', 'saida', () => undefined)!
      igual('parcelada conta uma', g.vezes, 3)
      // pesos: cartão (a mais recente) 1, Pix .75 + .5625: o crédito não passa da metade
      igual('crédito não é maioria', g.forma, 'pix')
    },
  },
  {
    nome: 'costume: o hábito novo pega em poucas vezes, e a vez sem forma conta contra o crédito',
    rodar() {
      const antigas = ['2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01'].map((d) => lanc(d, 'saida', 40, { descricao: 'Academia', forma: 'debito', banco_id: 'it' }))
      const novas = ['2026-07-01', '2026-08-01', '2026-09-01'].map((d) => lanc(d, 'saida', 40, { descricao: 'Academia', forma: 'pix', banco_id: 'nu' }))
      const c = costumeDe([...antigas, ...novas], 'academia', 'saida', () => undefined)!
      igual('mudou para o Pix', c.forma, 'pix')
      igual('o banco do Pix', c.bancoId, 'nu')
      igual('o banco do débito também', c.bancoPorForma.debito, 'it')
      // uma vez no cartão e a última sem forma informada: o crédito não passa da metade e não é sugerido
      const meio = [lanc('2026-10-01', 'saida', 20, { descricao: 'Padaria', cartao_id: 'pp', data_compra: '2026-09-01', compra_id: 'p1' }),
        lanc('2026-09-10', 'saida', 20, { descricao: 'Padaria', forma: null })]
      igual('sem forma pesa contra', costumeDe(meio, 'padaria', 'saida', () => undefined)!.forma, null)
    },
  },
  {
    nome: 'costume: maiúscula, acento e parcela no nome são a mesma descrição; entrada e saída não se misturam',
    rodar() {
      igual('acento', chaveDoCostume('  Farmácia São João '), 'farmacia sao joao')
      igual('parcela', chaveDoCostume('Notebook – 3x'), 'notebook')
      igual('n/m', chaveDoCostume('Curso (2/10)'), 'curso')
      const l = [lanc('2026-10-01', 'entrada', 100, { descricao: 'Pix Ana', forma: 'pix' }), lanc('2026-10-02', 'saida', 50, { descricao: 'Pix Ana', forma: 'dinheiro' })]
      igual('só a saída', costumeDe(l, 'pix ana', 'saida', () => undefined)!.forma, 'dinheiro')
      igual('nunca lançou', costumeDe(l, 'Uber', 'saida', () => undefined), null)
      // o cartão de dois anos atrás não volta: só conta o que foi feito até um ano antes da última vez
      const velho = ['2024-05-01', '2024-06-01', '2024-07-01'].map((d) => lanc(d, 'saida', 30, { descricao: 'Cinema', cartao_id: 'pp', data_compra: d, compra_id: d }))
      const c = costumeDe([...velho, lanc('2026-10-01', 'saida', 30, { descricao: 'Cinema', forma: 'pix' })], 'cinema', 'saida', () => undefined)!
      igual('janela de um ano', [c.forma, c.vezes], ['pix', 1])
    },
  },
  {
    nome: 'costume: em janeiro, dezembro ainda ensina (histórico junto, sem repetir)',
    rodar() {
      const dez = lanc('2026-12-20', 'saida', 25, { descricao: 'Uber', forma: 'pix' })
      const jan = lanc('2027-01-03', 'saida', 25, { descricao: 'Uber', forma: 'pix' })
      const compraDez = lanc('2027-01-10', 'saida', 30, { descricao: 'Uber', cartao_id: 'pp', data_compra: '2026-12-28', compra_id: 'u' })
      const h = historicoParaAprender([jan, compraDez], [dez], [compraDez])
      igual('sem repetir', h.map((l) => l.id).sort(), [jan.id, dez.id, compraDez.id].sort())
      igual('Pix vence', costumeDe(h, 'Uber', 'saida', () => undefined)!.forma, 'pix')
    },
  },
  {
    nome: 'celular: os modelos dos três jeitos só usam cartões que existem e não repetem',
    rodar() {
      for (const [jeito, ids] of Object.entries(MODELOS)) {
        certo(`${jeito}: todos existem`, ids.every((id) => id in TAMANHO))
        igual(`${jeito}: sem repetir`, new Set(ids).size, ids.length)
      }
      certo('simples mostra menos que o detalhado', MODELOS.simples.length < MODELOS.detalhado.length)
      // os três abrem igual: gráfico, resumo do mês, contas por data e últimos lançamentos
      for (const ids of Object.values(MODELOS)) igual('começo', ids.slice(0, 4), ['evolucao', 'resumo-mes', 'contas', 'ultimos'])
    },
  },
  {
    nome: 'celular e computador: sem parcela no mês, o dia a dia volta igual',
    rodar() {
      const dd = diaADiaDoMes({ ...base, lancs: [lanc('2026-11-03', 'saida', 100)], contas: [], ano: 2026, mes: 11 })
      igual('mesmo objeto', comParcelasDoMes(dd, { situacao: [], ano: 2026, mes: 11, diaRef: '2026-11-14' }) === dd, true)
    },
  },
  {
    nome: 'celular: sem arrumação, ou arrumada em outro jeito, vale o modelo do jeito',
    rodar() {
      igual('sem nada', cartoesDaInicio(undefined, 'simples'), MODELOS.simples)
      const outra: ArrumacaoInicio = { base: 'detalhado', ordem: ['metas'], removidos: [], em: '2026-11-16T10:00:00Z' }
      igual('outro jeito', cartoesDaInicio(outra, 'simples'), MODELOS.simples)
    },
  },
  {
    nome: 'celular: tirar, pôr de volta (no fim) e o tirado não volta sozinho',
    rodar() {
      const a = removerCartao(undefined, 'simples', 'ultimos', '1')
      igual('sem últimos', cartoesDaInicio(a, 'simples'), ['evolucao', 'resumo-mes', 'contas', 'orientacao', 'metas'])
      igual('lembra que tirou', a.removidos, ['ultimos'])
      const b = adicionarCartao(a, 'simples', 'ultimos', '2')
      igual('volta no fim', cartoesDaInicio(b, 'simples'), ['evolucao', 'resumo-mes', 'contas', 'orientacao', 'metas', 'ultimos'])
      igual('sai dos tirados', b.removidos, [])
      const c = adicionarCartao(b, 'simples', 'guardado', '3')
      igual('cartão de fora do modelo entra no fim', cartoesDaInicio(c, 'simples').at(-1), 'guardado')
    },
  },
  {
    nome: 'celular: subir e descer pulam os cartões escondidos; nas pontas não fazem nada',
    rodar() {
      // 'ultimos' escondido (sem nada para mostrar): descer 'contas' troca com 'orientacao', o próximo que está na tela
      const d = moverCartao(undefined, 'simples', 'contas', 1, ['contas', 'orientacao', 'metas'], '1')!
      igual('trocou com o visível', cartoesDaInicio(d, 'simples'), ['evolucao', 'resumo-mes', 'orientacao', 'ultimos', 'contas', 'metas'])
      igual('primeiro não sobe', moverCartao(undefined, 'simples', 'contas', -1, ['contas', 'metas'], '1'), null)
      igual('último não desce', moverCartao(undefined, 'simples', 'metas', 1, ['contas', 'metas'], '1'), null)
    },
  },
  {
    nome: 'celular: cartão novo do app entra junto do vizinho do modelo; id desconhecido e repetido somem',
    rodar() {
      // arrumação antiga, de quando o equilibrado não tinha 'categorias' (e com lixo de outra versão)
      const a = { base: 'equilibrado', ordem: ['metas', 'contas', 'gasto-mes', 'gasto-mes', 'cartao-que-nao-existe'], removidos: ['entrou-saiu', 'gasto-dia', 'orientacao', 'ultimos', 'dividas', 'guardado'], em: '1' } as unknown as ArrumacaoInicio
      // 'evolucao' e 'resumo-mes' (novos, no começo do modelo) entram antes de 'contas', o primeiro vizinho que a pessoa tem
      igual('categorias depois de gasto-mes', cartoesDaInicio(a, 'equilibrado'), ['metas', 'evolucao', 'resumo-mes', 'contas', 'gasto-mes', 'categorias'])
      const n = normCelular({ v: 1, inicio: a })!
      igual('normalizado', n.inicio!.ordem, ['metas', 'contas', 'gasto-mes'])
      igual('formato errado vira vazio', normCelular({ inicio: { base: 'outro', ordem: 3 } }), { v: 1 })
      igual('nada', normCelular(null), null)
    },
  },
  {
    nome: 'celular: entre o aparelho e o banco vale a arrumação mais recente',
    rodar() {
      const velha = { v: 1 as const, inicio: { base: 'simples' as const, ordem: [], removidos: [], em: '2026-11-16T10:00:00Z' } }
      const nova = { v: 1 as const, inicio: { ...velha.inicio, em: '2026-11-16T11:00:00Z' } }
      igual('banco mais novo', maisRecente(velha, nova) === nova, true)
      igual('aparelho mais novo', maisRecente(nova, velha) === nova, true)
      igual('só o banco', maisRecente(null, velha) === velha, true)
      igual('só o aparelho', maisRecente(velha, { v: 1 }) === velha, true)
    },
  },

  // ---------- cartão de cada dívida (lib/cartaoDaDivida.ts): cada tipo ganha o seu desenho ----------
  {
    nome: 'dívida: cada tipo ganha o destaque e as peças que servem a ele',
    rodar() {
      const base: TracosDaDivida = {
        recebe: false, quitada: false, restanteHoje: 1000, restante: 1000, inicial: 1000, pago: 0, parcelas: null, proxima: null,
        temData: false, vencido: null, jurosContrato: null, jurosAtraso: null, emprestimo: null, partes: [], quitacao: null,
        mesesRestantes: null, hoje: '2026-11-19',
      }
      const t = (x: Partial<TracosDaDivida>) => montarCartao({ ...base, ...x })
      const parcelas = (total: number, pagas: number, atrasadas = 0) => ({
        total, pagas, atrasadas, estados: Array.from({ length: total }, (_, i) => (i < pagas ? 'paga' : i < pagas + atrasadas ? 'atrasada' : 'aberta') as 'paga' | 'atrasada' | 'aberta'),
      })

      // valor único sem data (Facio): "paga quando puder", anel de progresso, nada de data
      const livre = t({})
      igual('sem data: peça livre', livre.pecas.includes('livre'), true)
      igual('sem data: sem próxima nem atraso', livre.pecas.some((p) => p === 'proxima' || p === 'atraso'), false)

      // valor único com data e no prazo (Agiota sem juros altos): a folhinha do dia, e a próxima não se repete
      const folhinha = t({ temData: true, proxima: { data: '2026-11-25', valor: 390 } })
      igual('data única: folhinha', folhinha.destaque, 'folhinha')
      igual('data única: sem repetir a próxima', folhinha.pecas.includes('proxima'), false)

      // juros do contrato altos (100% ao mês): a taxa no destaque e o "hoje × em 1 mês"
      const agiota = t({ temData: true, proxima: { data: '2026-11-25', valor: 390 }, jurosContrato: 100 })
      igual('agiota: taxa', agiota.destaque, 'taxa')
      igual('agiota: hoje × em 1 mês', agiota.pecas.includes('jurosContrato'), true)

      // atrasada sem nada pago (Inconveniência): dias de atraso no lugar de um anel em 0%
      const atrasada = t({ temData: true, vencido: { valor: 30, desde: '2026-11-10' } })
      igual('atrasada sem pagar: dias', atrasada.destaque, 'dias')
      igual('atrasada: peça do atraso', atrasada.pecas.includes('atraso'), true)

      // atrasada com juros de atraso (Cartão Nubank): as barrinhas subindo e o "Conferi com o banco"
      const juros = t({ temData: true, vencido: { valor: 720, desde: '2026-07-27' }, jurosAtraso: { total: 20, porDia: 0.06 } })
      igual('juros do atraso: peça', juros.pecas.includes('crescendo'), true)
      igual('juros do atraso: conferir', juros.conferir, true)

      // parcelada em dia, com parcelas pagas (Acordo Vivo): anel de fatias, próxima e quando termina; sem tracinhos repetidos
      const vivo = t({ temData: true, parcelas: parcelas(5, 3), pago: 600, proxima: { data: '2026-11-26', valor: 31 }, quitacao: [2027, 2], mesesRestantes: 3 })
      igual('parcelada: fatias', vivo.destaque, 'fatias')
      igual('parcelada: sem os tracinhos (as fatias já mostram)', vivo.pecas.includes('parcelas'), false)
      igual('parcelada: próxima', vivo.pecas.includes('proxima'), true)
      igual('parcelada: termina em', vivo.pecas.includes('chegada'), true)

      // parcelada toda atrasada, nada pago (Atlética, 15 de 15): dias e os tracinhos com a legenda
      const atletica = t({ temData: true, parcelas: parcelas(15, 0, 15), vencido: { valor: 478, desde: '2026-09-20' } })
      igual('parcelas atrasadas sem pagar: dias', atletica.destaque, 'dias')
      igual('parcelas atrasadas: tracinhos', atletica.pecas.includes('parcelas'), true)

      // feita de partes: a barra das partes
      igual('partes', t({ partes: [{ nome: 'Microfone', valor: 300 }, { nome: 'Mouse', valor: 120 }] }).pecas.includes('partes'), true)

      // empréstimo com o valor recebido: recebeu × devolve
      igual('empréstimo', t({ emprestimo: { recebido: 250, total: 270 } }).pecas.includes('emprestimo'), true)

      // quitada: festa e a linha de tudo pago, nada mais
      const quitada = t({ quitada: true, restante: 0, restanteHoje: 0, pago: 1000 })
      igual('quitada: festa', quitada.destaque, 'festa')
      igual('quitada: só a linha', quitada.pecas, ['quitada'])
      igual('quitada: sem conferir', quitada.conferir, false)

      // regras de montagem: nunca passa do espaço, nunca duas da mesma família
      const cheia = t({ temData: true, parcelas: parcelas(6, 1, 2), pago: 100, vencido: { valor: 50, desde: '2026-10-01' }, jurosContrato: 12,
        jurosAtraso: { total: 5, porDia: 0.2 }, emprestimo: { recebido: 800, total: 1000 }, partes: [{ nome: 'a', valor: 1 }, { nome: 'b', valor: 2 }] })
      const ALTURA: Record<string, number> = { crescendo: 2, jurosContrato: 2, emprestimo: 2, partes: 2 }
      certo('cabe no espaço', cheia.pecas.reduce((a, p) => a + (ALTURA[p] ?? 1), 0) <= ORCAMENTO)
      certo('uma de custo só', cheia.pecas.filter((p) => ['crescendo', 'jurosContrato', 'emprestimo'].includes(p)).length <= 1)
      igual('mesmos traços, mesmo cartão', JSON.stringify(cheia), JSON.stringify(t({ temData: true, parcelas: parcelas(6, 1, 2), pago: 100, vencido: { valor: 50, desde: '2026-10-01' }, jurosContrato: 12,
        jurosAtraso: { total: 5, porDia: 0.2 }, emprestimo: { recebido: 800, total: 1000 }, partes: [{ nome: 'a', valor: 1 }, { nome: 'b', valor: 2 }] })))
    },
  },
  {
    nome: 'planejamento do mês: fatiar cada entrada',
    rodar: () => {
      // hoje 19/11, R$ 300 na conta; Salário 3.200 no dia 20, Freela 800 no dia 25, Pensão 600 no dia 28 e um dinheiro de dezembro
      const pg = (descricao: string, valor: number, vence: string, mais: Partial<PagamentoPlanejado> = {}): PagamentoPlanejado => ({
        descricao, valor, vence, origem: 'conta', pagarEm: null, atraso: 0, custo: 0, taxaMes: 1, multa: 0.02, estimada: true, fonte: null, fonteData: null, ...mais,
      })
      const plano = {
        comSaldo: true,
        fontes: [
          { data: '2026-11-19', valor: 300, descricao: 'o saldo de hoje' }, { data: '2026-11-20', valor: 3200, descricao: 'Salário' },
          { data: '2026-11-25', valor: 800, descricao: 'Freela' }, { data: '2026-11-28', valor: 600, descricao: 'Pensão' },
          { data: '2026-12-05', valor: 3200, descricao: 'Salário' },
        ],
        pagamentos: [pg('Aluguel', 1400, '2026-11-22'), pg('Internet', 119.9, '2026-11-21'), pg('Luz', 180, '2026-11-30'), pg('Aluguel', 1400, '2026-12-22')],
        semDinheiro: [pg('Fatura do Nubank', 1170.73, '2026-11-10', { origem: 'cartao', taxaMes: 14 }), pg('Agiota', 500, '2026-11-24', { origem: 'parcela', taxaMes: 20, estimada: false })],
      } as unknown as Plano
      const q = quadroDoMes(plano, '2026-11-19', 'este', { metas: [{ id: 'm1', nome: 'Reserva' }], abertas: [{ nome: 'Cheque especial', saldo: 400, juros: 8 }] })
      igual('fontes do mês (com o saldo, sem dezembro)', q.fontes.map((f) => `${f.nome}:${f.valor}`), ['O que está na conta:300', 'Salário:3200', 'Freela:800', 'Pensão:600'])
      igual('contas do mês (atrasada entra, dezembro não)', q.destinos.filter((d) => d.tipo === 'conta').map((d) => d.nome), ['Fatura do Nubank', 'Internet', 'Aluguel', 'Agiota', 'Luz'])
      igual('nubank atrasada', q.destinos[0].atrasada, true)
      igual('dívida aberta e meta entram', q.destinos.filter((d) => d.tipo !== 'conta').map((d) => `${d.tipo}:${d.nome}`), ['divida:Cheque especial', 'meta:Reserva'])
      const proximo = quadroDoMes(plano, '2026-11-19', 'proximo')
      igual('mês que vem: só o de dezembro', proximo.fontes.map((f) => f.nome), ['Salário'])
      igual('mês que vem: aluguel de dezembro e o Guardar', proximo.destinos.map((d) => d.nome), ['Aluguel', 'Guardar'])

      const id = (nome: string) => q.destinos.find((d) => d.nome === nome)!.id
      const fid = (nome: string) => q.fontes.find((f) => f.nome === nome)!.id
      // pôr o aluguel no Freela: cabe 800 de 1.400 e atrasa 3 dias
      let r = por(q, [], id('Aluguel'), fid('Freela'))
      perto('coube só o que tinha', r.valor, 800)
      perto('falta do aluguel', falta(r.partes, q.destinos.find((d) => d.nome === 'Aluguel')!), 600)
      igual('atrasa 3 dias', atrasoDa(q, r.partes[0]), 3)
      perto('custo do atraso: 2% + 1% × 3/30', custoDa(q, r.partes[0]), 800 * 0.02 + 800 * 0.01 * 0.1, 0.01)
      // o resto no Salário (chega a tempo): conta fechada
      r = por(q, r.partes, id('Aluguel'), fid('Salário'))
      perto('o resto', r.valor, 600)
      perto('sobra do salário', sobra(r.partes, q.fontes[1]), 2600)
      // puxar a borda: Freela paga 500, não passa do máximo
      let partes = mudarParte(q, r.partes, fid('Freela'), id('Aluguel'), 500)
      perto('diminuiu', partes.find((p) => p.entrada === fid('Freela'))!.valor, 500)
      partes = mudarParte(q, partes, fid('Freela'), id('Aluguel'), 99999)
      perto('não passa do que falta', partes.find((p) => p.entrada === fid('Freela'))!.valor, 800)
      partes = mudarParte(q, partes, fid('Freela'), id('Aluguel'), 0)
      igual('zero tira a parte', partes.length, 1)

      // montar pra mim: Nubank (atrasada) e Agiota (20%) primeiro, cada conta com o dinheiro que chega a tempo
      const m = montarPraMim(q)
      const pl = placarDe(q, m)
      igual('tudo coberto', pl.pct, 100)
      igual('nada atrasa', pl.atrasos, 0)
      igual('fechado', pl.fechado, true)
      igual('nubank sai do saldo e do salário', m.filter((p) => p.conta === id('Fatura do Nubank')).map((p) => p.entrada), [fid('O que está na conta'), fid('Salário')])
      certo('internet sai de quem chega antes do dia 21', m.filter((p) => p.conta === id('Internet')).every((p) => p.entrada === fid('Salário') || p.entrada === fid('O que está na conta')))
      igual('o que sobra adianta a dívida cara', m.some((p) => p.conta === id('Cheque especial')), true)
      perto('o dinheiro todo tem destino', pl.semDestino, 0)

      // o plano guardado contra um quadro que mudou: a conta sumiu (foi paga), a parte sai; valor maior que o que falta encolhe
      const certas = valerPartes(q, [{ entrada: fid('Salário'), conta: 'c:2026-11-01:sumiu', valor: 100 }, { entrada: fid('Salário'), conta: id('Internet'), valor: 500 }])
      igual('valer: tira e encolhe', certas, [{ entrada: fid('Salário'), conta: id('Internet'), valor: 119.9 }])

      // dicas: sem plano, o convite; com atraso, o aviso e o atalho para quem chega a tempo
      const fmt = (n: number) => `R$ ${n.toFixed(2)}`, data = (iso: string) => iso.slice(8)
      igual('dica de começar', dicasDe(q, [], fmt, data).map((d) => d.id), ['comecar'])
      const comAtraso = por(q, [], id('Aluguel'), fid('Freela')).partes
      const ds = dicasDe(q, comAtraso, fmt, data)
      certo('dica do atraso', ds.some((d) => d.id === `atraso:${id('Aluguel')}` && d.acao?.entrada === fid('Salário')))
      certo('dica da atrasada cara primeiro', ds[0].tom === 'ruim')
      igual('fechado: a dica boa', dicasDe(q, m, fmt, data).map((d) => d.id), ['fechado'])

      // o Consultor lendo o plano
      igual('consultor sem plano: convite', conselhosDoPlanejamento(q, undefined, fmt, data).map((c) => c.id), ['planejar'])
      igual('consultor com atraso e falta', conselhosDoPlanejamento(q, { partes: comAtraso, em: '' }, fmt, data).map((c) => c.id), [`atraso:${id('Aluguel')}`, 'sem-dinheiro'])
      igual('consultor com plano fechado: nada', conselhosDoPlanejamento(q, { partes: m, em: '' }, fmt, data), [])

      // guardar: só o mês de hoje e o próximo, partes estranhas saem
      const n = normPlanejamentos({ '2026-10': { partes: [], em: 'x' }, '2026-11': { partes: [{ entrada: 'a', conta: 'b', valor: 10 }, { entrada: 1, conta: 'b', valor: 5 }, { entrada: 'a', conta: 'b', valor: -1 }], em: 'y' }, lixo: 3 }, '2026-11-19')
      igual('norm', n, { '2026-11': { em: 'y', partes: [{ entrada: 'a', conta: 'b', valor: 10 }] } })
    },
  },
  {
    nome: 'planejamento do mês: parcelas atrasadas da mesma dívida numa ficha só',
    rodar: () => {
      // a dívida do Mercado Pago feita de várias compras: 3 dias de vencimento atrasados (6 parcelas) e 1 deste mês
      const pg = (descricao: string, valor: number, vence: string, mais: Partial<PagamentoPlanejado> = {}): PagamentoPlanejado => ({
        descricao, valor, vence, origem: 'parcela', pagarEm: null, atraso: 0, custo: 0, taxaMes: 17.5, multa: 0.02, estimada: false, fonte: null, fonteData: null, ...mais,
      })
      const plano = {
        comSaldo: false,
        fontes: [{ data: '2026-11-20', valor: 1000, descricao: 'Salário' }],
        pagamentos: [],
        semDinheiro: [
          pg('Mercado Pago', 87.82, '2026-03-02', { grupo: 'mp', pecas: 2 }), pg('Mercado Pago', 189.04, '2026-03-30', { grupo: 'mp', pecas: 4 }),
          pg('Mercado Pago', 100, '2026-04-28', { grupo: 'mp', pecas: 1 }), pg('Mercado Pago', 50, '2026-11-28', { grupo: 'mp', pecas: 1 }),
          pg('Acordo Vivo', 31.04, '2026-10-26', { grupo: 'vivo', pecas: 1 }), pg('Aluguel', 900, '2026-11-22', { origem: 'conta' }),
        ],
      } as unknown as Plano
      const q = quadroDoMes(plano, '2026-11-19', 'este')
      const mp = q.destinos.filter((d) => d.nome === 'Mercado Pago')
      igual('mercado pago: a ficha das atrasadas e a deste mês', mp.length, 2)
      perto('a ficha soma as atrasadas', mp[0].valor, 376.86)
      igual('conta as parcelas de verdade', mp[0].juntas?.parcelas, 7)
      igual('desde a mais antiga', mp[0].vence, '2026-03-02')
      igual('atrasada', mp[0].atrasada, true)
      certo('vencimento médio entre a mais antiga e a mais nova', mp[0].juntas!.venceMedio > '2026-03-02' && mp[0].juntas!.venceMedio < '2026-04-28')
      igual('a deste mês fica separada', mp[1].juntas, undefined)
      igual('uma atrasada sozinha não vira grupo', q.destinos.find((d) => d.nome === 'Acordo Vivo')?.juntas, undefined)
      // pagar a ficha: entra o que cabe, uma vez só
      const r = por(q, [], mp[0].id, q.fontes[0].id)
      perto('paga a ficha inteira', r.valor, 376.86)
      certo('o custo conta do vencimento médio', custoDa(q, r.partes[0]) > 0)
    },
  },
  {
    nome: 'planejamento do mês: usar o dinheiro guardado',
    rodar: () => {
      // R$ 1.000 de salário no dia 20 e R$ 1.500 de contas; R$ 2.000 na caixinha do Nubank e R$ 300 investidos
      const pg = (descricao: string, valor: number, vence: string, mais: Partial<PagamentoPlanejado> = {}): PagamentoPlanejado => ({
        descricao, valor, vence, origem: 'conta', pagarEm: null, atraso: 0, custo: 0, taxaMes: 1, multa: 0.02, estimada: true, fonte: null, fonteData: null, ...mais,
      })
      const plano = {
        comSaldo: false,
        fontes: [{ data: '2026-11-20', valor: 1000, descricao: 'Salário' }],
        pagamentos: [pg('Aluguel', 900, '2026-11-22')],
        semDinheiro: [pg('Luz', 200, '2026-11-25'), pg('Fatura', 400, '2026-11-26', { origem: 'cartao', taxaMes: 14 })],
      } as unknown as Plano
      const guardados = [{ id: 'nu', nome: 'Guardado: Nubank', valor: 2000 }, { id: 'investimentos', nome: 'Investimentos', valor: 300 }, { id: 'vazio', nome: 'x', valor: 0 }]
      const q = quadroDoMes(plano, '2026-11-19', 'este', { metas: [{ id: 'm1', nome: 'Viagem' }], abertas: [{ nome: 'Cheque especial', saldo: 1000, juros: 8 }], guardados })
      igual('guardado fica fora das entradas', q.fontes.map((f) => f.nome), ['Salário'])
      igual('os lugares com dinheiro guardado', q.guardados.map((f) => `${f.nome}:${f.valor}`), ['Guardado: Nubank:2000', 'Investimentos:300'])
      igual('mês que vem: sem guardado (seria contado duas vezes)', quadroDoMes(plano, '2026-11-19', 'proximo', { guardados }).guardados, [])

      // desligado: o dinheiro acaba e a dica oferece usar o guardado
      const fmt = (n: number) => `R$ ${n.toFixed(2)}`, data = (iso: string) => iso.slice(8)
      const sem = montarPraMim(q)
      const plSem = placarDe(q, sem)
      certo('sem o guardado falta dinheiro', plSem.pct < 100)
      igual('sem o guardado não tira nada dele', plSem.doGuardado, 0)
      const dicaUsar = dicasDe(q, sem, fmt, data).find((d) => d.id === 'usar-guardado')
      certo('dica de usar o guardado', !!dicaUsar && !!dicaUsar.acao && 'usarGuardado' in dicaUsar.acao)

      // ligado: paga o que falta com o guardado, nada a mais
      const qg = comGuardado(q, true)
      igual('ligado: as barras do guardado entram', qg.fontes.map((f) => f.nome), ['Salário', 'Guardado: Nubank', 'Investimentos'])
      igual('ligar duas vezes não duplica', comGuardado(qg, true).fontes.length, 3)
      igual('desligar tira', comGuardado(qg, false).fontes.map((f) => f.nome), ['Salário'])
      const m = montarPraMim(qg)
      const pl = placarDe(qg, m)
      igual('tudo coberto com o guardado', pl.pct, 100)
      perto('tira só o que falta das contas (1.500 − 1.000)', pl.doGuardado, 500)
      certo('guardado não adianta dívida nem vai para meta', m.filter((p) => p.entrada.startsWith('g:')).every((p) => qg.destinos.find((d) => d.id === p.conta)!.tipo === 'conta'))
      perto('guardado que sobra não conta como sem destino', pl.semDestino, 0)
      certo('dica: o plano tira do guardado', dicasDe(qg, m, fmt, data).some((d) => d.id === 'tirou-do-guardado'))

      // guardado não vai para meta, nem à mão
      const meta = qg.destinos.find((d) => d.tipo === 'meta')!
      igual('pôr meta no guardado: não entra', por(qg, [], meta.id, qg.guardados[0].id).valor, 0)
      // mas pode adiantar dívida à mão
      const cheque = qg.destinos.find((d) => d.tipo === 'divida')!
      perto('adiantar dívida com o guardado à mão', por(qg, [], cheque.id, qg.guardados[0].id).valor, 1000)

      // o plano guardado lembra a escolha; o Consultor lê o plano com o guardado
      const n = normPlanejamentos({ '2026-11': { partes: m, em: 'z', comGuardado: true }, '2026-12': { partes: [], em: 'w', comGuardado: 'sim' } }, '2026-11-19')
      igual('norm guarda a escolha', [n['2026-11'].comGuardado, n['2026-12'].comGuardado], [true, undefined])
      igual('consultor: plano com o guardado fechado', conselhosDoPlanejamento(q, { partes: m, em: '', comGuardado: true }, fmt, data), [])
      certo('consultor: sem a escolha, as partes do guardado não valem', conselhosDoPlanejamento(q, { partes: m, em: '' }, fmt, data).some((c) => c.id === 'sem-dinheiro'))
    },
  },

  {
    nome: 'planejamento do mês: a entrada que cai hoje continua no plano',
    rodar: () => {
      // meia-noite do dia 25: a pensão do dia 25 ainda não caiu (senão estaria lançada e não viria como prevista)
      const pl = planejar({
        hoje: '2026-11-25', fim: '2026-12-31', saldoInicial: 100, ritmoDia: 0, porDiaDoMes: null, gastouHoje: 0, abertas: [],
        entradas: [{ data: '2026-11-25', valor: 800, descricao: 'Pensão' }, { data: '2026-11-24', valor: 50, descricao: 'Velha' }],
        compromissos: [{ descricao: 'Fatura', valor: 187.08, vence: '2026-11-25', origem: 'cartao', jurosMes: null }],
      })
      igual('o saldo e a pensão de hoje são entradas', pl.fontes.map((f) => f.descricao), ['o saldo de hoje', 'Pensão'])
      const q = quadroDoMes(pl, '2026-11-25', 'este')
      igual('a mesa mostra a pensão', q.fontes.map((f) => f.nome), ['O que está na conta', 'Pensão'])
      igual('a fatura de hoje não fica sem dinheiro', pl.semDinheiro.length, 0)
    },
  },
  {
    nome: 'planejamento do mês: o que já aconteceu fica travado',
    rodar: () => {
      const hoje = '2026-11-25'
      const pg = (descricao: string, valor: number, vence: string): PagamentoPlanejado => ({
        descricao, valor, vence, origem: 'conta', pagarEm: null, atraso: 0, custo: 0, taxaMes: 1, multa: 0.02, estimada: true, fonte: null, fonteData: null,
      })
      const fmt = (n: number) => `R$ ${n.toFixed(2)}`, data = (iso: string) => iso.slice(8)
      // antes: a pensão (800, dia 25) paga a fatura (187,08) e o agiota (390); o freela (300, dia 28) paga a luz (200)
      const antes = {
        comSaldo: false, fontes: [{ data: hoje, valor: 800, descricao: 'Pensão' }, { data: '2026-11-28', valor: 300, descricao: 'Freela' }],
        pagamentos: [pg('Fatura', 187.08, hoje), pg('Agiota', 390, hoje), pg('Luz', 200, '2026-11-29')], semDinheiro: [],
      } as unknown as Plano
      const q0 = quadroDoMes(antes, hoje, 'este', { metas: [{ id: 'm1', nome: 'Viagem' }] })
      const id = (nome: string) => q0.fontes.find((f) => f.nome === nome)?.id ?? q0.destinos.find((d) => d.nome === nome)!.id
      const partes = [
        { entrada: id('Pensão'), conta: id('Fatura'), valor: 187.08 }, { entrada: id('Pensão'), conta: id('Agiota'), valor: 390 },
        { entrada: id('Freela'), conta: id('Luz'), valor: 200 },
      ]
      const salvo = { partes, em: 'x', fotos: fotosDe(q0, partes) }
      igual('as fotos guardam só o que tem fatia', [Object.keys(salvo.fotos.fontes).length, Object.keys(salvo.fotos.destinos).length], [2, 3])
      igual('norm guarda as fotos', normPlanejamentos({ '2026-11': salvo }, hoje)['2026-11'].fotos, salvo.fotos)

      // depois: a pensão foi lançada (caiu) e a fatura foi paga; o planejador não as prevê mais
      const depois = {
        comSaldo: false, fontes: [{ data: '2026-11-28', valor: 300, descricao: 'Freela' }],
        pagamentos: [pg('Agiota', 390, hoje), pg('Luz', 200, '2026-11-29')], semDinheiro: [],
      } as unknown as Plano
      const q = comFeitos(quadroDoMes(depois, hoje, 'este', { metas: [{ id: 'm1', nome: 'Viagem' }] }), salvo)
      const pensao = q.fontes.find((f) => f.nome === 'Pensão')!, fatura = q.destinos.find((d) => d.nome === 'Fatura')!
      certo('a pensão continua, como já caiu', !!pensao?.feito)
      certo('a fatura continua, como paga', !!fatura?.feito)
      const certas = valerPartes(q, partes)
      igual('nenhuma fatia some', certas.length, 3)
      certo('a fatia da fatura paga fica travada', travada(q, certas[0]) && mudarParte(q, certas, certas[0].entrada, certas[0].conta, 10) === certas)
      igual('na entrada que caiu não entra conta nova', por(q, certas, 'm:m1', pensao.id).valor, 0)
      igual('nem na conta paga', por(q, certas, fatura.id, id('Freela')).valor, 0)
      const re = montarPraMim(q, certas)
      certo('Montar pra mim mantém o que já aconteceu', re.some((p) => p.conta === fatura.id && p.valor === 187.08) && re.some((p) => p.entrada === pensao.id && p.conta === id('Agiota')))
      const pl = placarDe(q, certas)
      igual('placar: tudo coberto (a paga conta como coberta)', [pl.pct, pl.fechado], [100, true])
      perto('a sobra da pensão que já caiu não é "sem destino"', pl.semDestino, 100)
      igual('sem plano salvo, nada volta', comFeitos(quadroDoMes(depois, hoje, 'este'), undefined).fontes.length, 1)
      const l = lerPlano(q, salvo)!
      igual('o próximo passo do Consultor é o freela (a pensão já caiu)', l.proximo!.fonte.nome, 'Freela')
      igual('consultor: nada a reclamar', conselhosDoPlanejamento(quadroDoMes(depois, hoje, 'este', { metas: [{ id: 'm1', nome: 'Viagem' }] }), salvo, fmt, data), [])
    },
  },
  {
    nome: 'planejamento do mês: a fatura cresce depois de salvo o plano e o plano acompanha',
    rodar: () => {
      const hoje = '2026-12-02'
      const pg = (descricao: string, valor: number, vence: string, origem = 'cartao'): PagamentoPlanejado => ({
        descricao, valor, vence, origem, pagarEm: null, atraso: 0, custo: 0, taxaMes: 1, multa: 0.02, estimada: true, fonte: null, fonteData: null,
      } as PagamentoPlanejado)
      const fontes = [{ data: '2026-12-05', valor: 1000, descricao: 'Salário' }, { data: '2026-12-20', valor: 300, descricao: 'Freela' }]
      const plano = (fatura: number, luz = 200) => ({ comSaldo: false, fontes, pagamentos: [pg('Fatura do PicPay', fatura, '2026-12-22'), pg('Luz', luz, '2026-12-10', 'conta')], semDinheiro: [] } as unknown as Plano)
      const q0 = quadroDoMes(plano(500), hoje, 'este')
      const fat = q0.destinos.find((d) => d.nome === 'Fatura do PicPay')!.id
      const luz = q0.destinos.find((d) => d.nome === 'Luz')!.id
      const [sal, free] = q0.fontes.map((f) => f.id)
      // salvo: a fatura (500) inteira com o salário; a luz só em parte (100 de 200), de propósito
      const partes = [{ entrada: sal, conta: fat, valor: 500 }, { entrada: sal, conta: luz, valor: 100 }]
      const salvo = { partes, em: 'x', fotos: fotosDe(q0, partes) }

      // compras novas: a fatura vai a 620 e a luz a 260
      const q = quadroDoPlano(quadroDoMes(plano(620, 260), hoje, 'este'), salvo)
      const r = acompanharContas(q, salvo, valerPartes(q, salvo.partes))
      const de = (entrada: string, conta: string) => r.partes.find((p) => p.entrada === entrada && p.conta === conta)?.valor ?? 0
      perto('a fatura passa a 620 no salário', de(sal, fat), 620)
      perto('a luz, que estava em parte, não muda', de(sal, luz), 100)
      igual('avisa só da fatura', r.subiram.map((x) => [x.nome, x.antes, x.agora, x.faltou]), [['Fatura do PicPay', 500, 620, 0]])
      igual('o Consultor lê o mesmo', partesDoPlano(q, salvo), r.partes)

      // cresce além do que sobra no salário (1000 − 100 da luz = 900 cabem): 950 → faltam 50, sem inventar dinheiro
      const q2 = quadroDoPlano(quadroDoMes(plano(950), hoje, 'este'), salvo)
      const r2 = acompanharContas(q2, salvo, valerPartes(q2, salvo.partes))
      perto('vai até o que sobra no salário', r2.partes.find((p) => p.entrada === sal && p.conta === fat)!.valor, 900)
      perto('e avisa o que faltou', r2.subiram[0].faltou, 50)
      igual('o freela, que a pessoa não escolheu, fica de fora', r2.partes.some((p) => p.entrada === free), false)

      // estorno: a fatura cai para 450, o plano corta (como antes) e não avisa de subida
      const q3 = quadroDoPlano(quadroDoMes(plano(450), hoje, 'este'), salvo)
      const r3 = acompanharContas(q3, salvo, valerPartes(q3, salvo.partes))
      perto('a fatura menor', r3.partes.find((p) => p.conta === fat)!.valor, 450)
      igual('sem aviso', r3.subiram.length, 0)

      // salvou de novo com 620: a foto passa a ser 620 e não há mais o que acompanhar
      const salvo2 = { partes: r.partes, em: 'y', fotos: fotosDe(q, r.partes) }
      igual('depois de salvar, nada para acompanhar', acompanharContas(q, salvo2, valerPartes(q, salvo2.partes)).subiram.length, 0)
    },
  },
  {
    nome: 'planejamento do mês: fatura paga em parte que também ganhou compras',
    rodar: () => {
      const hoje = '2026-12-02'
      const pg = (valor: number, jaPago: number): PagamentoPlanejado => ({
        descricao: 'Fatura do PicPay', valor, vence: '2026-12-22', origem: 'cartao', pagarEm: null, atraso: 0, custo: 0, taxaMes: 1, multa: 0.02,
        estimada: true, fonte: null, fonteData: null, ...(jaPago ? { jaPago } : {}),
      } as PagamentoPlanejado)
      const fontes = [{ data: '2026-12-05', valor: 1000, descricao: 'Salário' }, { data: '2026-12-20', valor: 600, descricao: 'Freela' }]
      const plano = (valor: number, jaPago: number) => ({ comSaldo: false, fontes, pagamentos: [pg(valor, jaPago)], semDinheiro: [] } as unknown as Plano)
      // salvo: fatura de 655,28 inteira, 400 do salário e 255,28 do freela
      const q0 = quadroDoMes(plano(655.28, 0), hoje, 'este')
      const fat = q0.destinos[0].id
      const [sal, free] = q0.fontes.map((f) => f.id)
      const partes = [{ entrada: sal, conta: fat, valor: 400 }, { entrada: free, conta: fat, valor: 255.28 }]
      const salvo = { partes, em: 'x', fotos: fotosDe(q0, partes) }
      igual('a foto guarda o já pago', salvo.fotos.destinos[fat].jaPago, 0)

      // pagou 468,20 em parte e entraram 300 de compras: falta 655,28 − 468,20 + 300 = 487,08
      const q = quadroDoPlano(quadroDoMes(plano(487.08, 468.2), hoje, 'este'), salvo)
      const irma = q.destinos.find((d) => d.id === irmaPaga(fat))!
      perto('a parte paga é o que foi pago (antes dava 168,20)', irma.valor!, 468.2)
      const certas = partesDoPlano(q, salvo)
      const de = (entrada: string, conta: string) => certas.find((p) => p.entrada === entrada && p.conta === conta)?.valor ?? 0
      perto('o salário (que cai antes) vai para a parte paga', de(sal, irma.id), 400)
      perto('o freela completa a parte paga', de(free, irma.id), 68.2)
      perto('e cobre a fatura que sobrou, crescida: 187,08 + 300', de(free, fat), 487.08)
      igual('a dica fala da fatura inteira', acompanharContas(q, salvo, valerPartes(q, salvo.partes)).subiram.map((x) => [x.antes, x.agora, x.faltou]), [[655.28, 955.28, 0]])
      igual('placar: tudo coberto', placarDe(q, certas).pct, 100)

      // só pagou em parte (sem compra nova): não é "subiu"
      const q2 = quadroDoPlano(quadroDoMes(plano(187.08, 468.2), hoje, 'este'), salvo)
      igual('pagar em parte não é subir', acompanharContas(q2, salvo, valerPartes(q2, salvo.partes)).subiram.length, 0)
      perto('e a parte paga é a mesma', q2.destinos.find((d) => d.id === irmaPaga(fat))!.valor!, 468.2)

      // plano salvo antes desta mudança (foto sem o já pago): o plano deduz como antes, pela diferença
      const antigo = { ...salvo, fotos: { ...salvo.fotos, destinos: { [fat]: { ...salvo.fotos.destinos[fat], jaPago: undefined } } } }
      perto('plano antigo: a parte paga pela diferença', quadroDoPlano(quadroDoMes(plano(187.08, 468.2), hoje, 'este'), antigo).destinos.find((d) => d.id === irmaPaga(fat))!.valor!, 468.2)
      const n = normPlanejamentos({ '2026-12': salvo }, hoje)['2026-12']
      igual('o já pago volta do banco', n.fotos!.destinos[fat].jaPago, 0)
    },
  },
  {
    nome: 'planejamento do mês: conta paga em parte fica travada na parte paga',
    rodar: () => {
      const hoje = '2026-11-20'
      const pg = (descricao: string, valor: number, vence: string, origem = 'cartao', jaPago = 0): PagamentoPlanejado => ({
        descricao, valor, vence, origem, pagarEm: null, atraso: 0, custo: 0, taxaMes: 1, multa: 0.02, estimada: true, fonte: null, fonteData: null,
        ...(jaPago ? { jaPago } : {}),
      } as PagamentoPlanejado)
      const fontes = [{ data: hoje, valor: 500, descricao: 'Pix' }, { data: '2026-11-25', valor: 800, descricao: 'Pensão' }]
      // a fatura de 655,28: `jaPago` é o que já foi pago em parte (Cartões), e o valor é só o que falta
      const plano = (fatura: number, jaPago = 655.28 - fatura) => ({ comSaldo: false, fontes, pagamentos: [pg('Fatura do PicPay', fatura, '2026-11-25', 'cartao', Math.round(jaPago * 100) / 100)], semDinheiro: [] } as unknown as Plano)
      // o plano: a fatura de 655,28 sai 400 do Pix (dia 20) e 255,28 da pensão (dia 25)
      const q0 = quadroDoMes(plano(655.28), hoje, 'este')
      const fat = q0.destinos.find((d) => d.nome === 'Fatura do PicPay')!.id
      const [pix, pensao] = q0.fontes.map((f) => f.id)
      const partes = [{ entrada: pensao, conta: fat, valor: 255.28 }, { entrada: pix, conta: fat, valor: 400 }]
      const salvo = { partes, em: 'x', fotos: fotosDe(q0, partes) }

      // pagou 468,20 em parte: a fatura passa a prever só 187,08
      const q = comFeitos(quadroDoMes(plano(187.08), hoje, 'este'), salvo)
      const irma = q.destinos.find((d) => d.id === irmaPaga(fat))!
      certo('a parte paga vira uma ficha travada', !!irma?.feito)
      perto('com o valor pago', irma.valor!, 468.2)
      const certas = valerPartes(q, partes)
      const de = (entrada: string, conta: string) => certas.find((p) => p.entrada === entrada && p.conta === conta)?.valor ?? 0
      perto('o Pix (que cai antes) vai todo para a parte paga', de(pix, irma.id), 400)
      perto('a pensão completa a parte paga', de(pensao, irma.id), 68.2)
      perto('e o resto da pensão fica na fatura, solto', de(pensao, fat), 187.08)
      certo('a parte paga não muda', travada(q, { entrada: pensao, conta: irma.id, valor: 68.2 }) && mudarParte(q, certas, pensao, irma.id, 0) === certas)
      certo('a parte solta muda', mudarParte(q, certas, pensao, fat, 100) !== certas)
      igual('placar: tudo coberto', placarDe(q, certas).pct, 100)

      // salvar de novo e pagar mais 87,08: a parte paga cresce, sem duplicar
      const salvo2 = { partes: certas, em: 'y', fotos: fotosDe(q, certas) }
      const q2 = comFeitos(quadroDoMes(plano(100), hoje, 'este'), salvo2)
      igual('uma ficha paga só', q2.destinos.filter((d) => d.id === irmaPaga(fat)).length, 1)
      perto('que agora tem 555,28', q2.destinos.find((d) => d.id === irmaPaga(fat))!.valor!, 555.28)
      perto('e a fatura solta fica com 100', valerPartes(q2, certas).filter((p) => p.conta === fat).reduce((s, p) => s + p.valor, 0), 100)

      // pagou tudo: a fatura some e a ficha original volta como paga, junto com a irmã
      const q3 = comFeitos(quadroDoMes({ comSaldo: false, fontes, pagamentos: [], semDinheiro: [] } as unknown as Plano, hoje, 'este'), salvo2)
      igual('paga inteira: as duas fichas pagas', q3.destinos.filter((d) => d.feito).map((d) => d.id).sort(), [fat, irmaPaga(fat)].sort())
      igual('e nada fica sem dinheiro', placarDe(q3, valerPartes(q3, certas)).pct, 100)
    },
  },
  {
    nome: 'fatura paga em parte: o dia a dia e o aviso mostram só o que falta',
    rodar: () => {
      const cartao = { id: 'pp', nome: 'PicPay' } as unknown as CartaoCredito
      const fatura = { cartao, ano: 2026, mes: 11, valor: 655.28, pagoEmParte: 468.2, falta: 187.08, paga: null, vencimento: '2026-11-25' }
      const prev = previstosDoMes({ ano: 2026, mes: 11, contas: [], dividas: [], faturas: [fatura as never], diaRef: '2026-11-25', hoje: '2026-11-25' })
      igual('no dia 25, sai só o que falta', [...prev.values()].flat().map((p) => p.valor), [187.08])
      const quitada = previstosDoMes({ ano: 2026, mes: 11, contas: [], dividas: [], faturas: [{ ...fatura, pagoEmParte: 655.28, falta: 0 } as never], diaRef: '2026-11-25', hoje: '2026-11-25' })
      igual('paga toda em partes, nada sai', [...quitada.values()].flat().length, 0)
      certo('o aviso diz quanto já pagou e quanto falta', /468,20.*187,08/.test(pagoDaFatura([fatura])))
      igual('sem pagamento em parte, o aviso não muda', pagoDaFatura([{ ...fatura, pagoEmParte: 0, falta: 655.28 }]), '')
    },
  },
  {
    nome: 'planejamento do mês: contar com quem me deve',
    rodar: () => {
      const hoje = '2026-11-19'
      // João: R$ 600 em 3 parcelas de R$ 200 desde 10/10 (pagou 1): a de 10/11 atrasada, a de 10/12 a vencer
      const joao: Divida = { id: 'jo', descricao: 'Empréstimo', pessoa: 'João', sentido: 'me_devem', valor_parcela: 200, total_parcelas: 3, inicio: '2026-10-10' }
      // Maria: R$ 300 sem data; Ana: R$ 500 com promessa para 28/11 de R$ 150
      const maria: Divida = { id: 'ma', descricao: 'Maria', sentido: 'me_devem', valor_parcela: null }
      const prom: PromessaDivida = { id: 'p1', divida_id: 'an', data: '2026-11-28', valor: 150, obs: null, created_at: '2026-11-15T10:00:00Z' }
      const ana: Divida = { id: 'an', descricao: 'Ana', sentido: 'me_devem', valor_parcela: null, inicio: '2026-11-01', promessas: [prom] }
      const saldos: SaldoDivida[] = [
        { id: 's1', divida_id: 'jo', data: '2026-10-01', saldo: 600 }, { id: 's2', divida_id: 'ma', data: '2026-10-01', saldo: 300 },
        { id: 's3', divida_id: 'an', data: '2026-10-01', saldo: 500 },
      ]
      const pags = [{ id: 'x1', divida_id: 'jo', data: '2026-10-10', valor: 200, tipo: 'entrada' as const }]
      const sits = situacaoDividas([joao, maria, ana], saldos, pags, 2026, 11, {}, hoje)
      const prev = sits.flatMap((s) => aReceberPrevisto(s, pags, hoje, '2026-12-31'))
      igual('João: o atrasado sem dia e a parcela de dezembro', prev.filter((r) => r.nome === 'João').map((r) => `${r.data}:${r.valor}`), ['null:200', '2026-12-10:200'])
      igual('Maria: tudo, sem dia', prev.filter((r) => r.nome === 'Maria').map((r) => `${r.data}:${r.valor}`), ['null:300'])
      igual('Ana: a promessa, no dia prometido', prev.filter((r) => r.nome === 'Ana').map((r) => `${r.data}:${r.valor}`), ['2026-11-28:150'])

      const pg = (descricao: string, valor: number, vence: string): PagamentoPlanejado => ({
        descricao, valor, vence, origem: 'conta', pagarEm: null, atraso: 0, custo: 0, taxaMes: 1, multa: 0.02, estimada: true, fonte: null, fonteData: null,
      })
      // a pensão (R$ 1.000 no dia 20) não paga o aluguel (900) e a luz (400, dia 30)
      const plano = {
        comSaldo: false, fontes: [{ data: '2026-11-20', valor: 1000, descricao: 'Pensão' }],
        pagamentos: [pg('Aluguel', 900, '2026-11-22')], semDinheiro: [pg('Luz', 400, '2026-11-30')],
      } as unknown as Plano
      const q = quadroDoMes(plano, hoje, 'este', { aReceber: prev })
      igual('o que te devem fica fora das entradas', q.fontes.map((f) => f.nome), ['Pensão'])
      igual('este mês: a promessa e os sem dia (no fim do mês)', q.aReceber.map((f) => `${f.nome}:${f.data}:${f.valor}`),
        ['A receber: Ana:2026-11-28:150', 'A receber: Maria:2026-11-30:300', 'A receber: João:2026-11-30:200'])
      certo('sem dia fica marcado', q.aReceber.filter((f) => f.semDia).length === 2)
      igual('mês que vem: só a parcela de dezembro', quadroDoMes(plano, hoje, 'proximo', { aReceber: prev }).aReceber.map((f) => `${f.data}:${f.valor}`), ['2026-12-10:200'])

      const fmt = (n: number) => `R$ ${n.toFixed(2)}`, data = (iso: string) => iso.slice(8)
      const sem = montarPraMim(q)
      const dica = dicasDe(q, sem, fmt, data).find((d) => d.id === 'usar-a-receber')
      certo('desligado: falta dinheiro e a dica oferece contar com quem deve', placarDe(q, sem).pct < 100 && !!dica?.acao && 'usarAReceber' in dica.acao)

      const qr = comExtras(q, { guardado: false, aReceber: true })
      igual('ligado: as barras entram depois do dinheiro do mês', qr.fontes.map((f) => f.nome), ['Pensão', 'A receber: Ana', 'A receber: Maria', 'A receber: João'])
      const m = montarPraMim(qr)
      const pl = placarDe(qr, m)
      igual('tudo coberto contando com quem deve', pl.pct, 100)
      perto('usa só o que a pensão não cobre (1.300 − 1.000)', pl.doAReceber, 300)
      certo('a luz sai primeiro da Ana, que paga antes do vencimento', m.some((p) => p.entrada.includes(':an:') && qr.destinos.find((d) => d.id === p.conta)!.nome === 'Luz'))
      certo('dica: o plano conta com quem deve', dicasDe(qr, m, fmt, data).some((d) => d.id === 'conta-com-a-receber'))

      const n = normPlanejamentos({ '2026-11': { partes: m, em: 'z', comAReceber: true } }, hoje)
      igual('norm guarda a escolha', n['2026-11'].comAReceber, true)
      igual('consultor: com a escolha, o plano fecha', conselhosDoPlanejamento(q, { partes: m, em: '', comAReceber: true }, fmt, data), [])
      certo('consultor: sem a escolha, as partes de quem deve não valem', conselhosDoPlanejamento(q, { partes: m, em: '' }, fmt, data).some((c) => c.id === 'sem-dinheiro'))
      igual('ligar o guardado não tira o que te devem', comGuardado(qr, true).fontes.filter((f) => f.aReceber).length, 3)
    },
  },

  // ==================== o consultor que aprende (juros de verdade, sinais, na hora, plano) ====================
  {
    nome: 'juros aprendidos: o banco cobra mais do que a regra informada',
    rodar() {
      // Mercado Pago: a regra informada é 0,4% ao dia sobre o saldo; o banco está cobrando ~0,7%
      const mp: Divida = {
        id: 'mp', descricao: 'Mercado Pago', valor_parcela: 1000, inicio: '2026-10-01', total_parcelas: 1,
        atraso_juros_mes: 0.4, atraso_periodo: 'dia', atraso_multa: 0, atraso_tipo: 'simples', atraso_base: 'saldo', conferido_em: '2026-10-31',
      }
      const saldos: SaldoDivida[] = [{ id: 's1', divida_id: 'mp', data: '2026-09-01', saldo: 1000 }, { id: 's2', divida_id: 'mp', data: '2026-10-31', saldo: 1220 }]
      const hoje = '2026-11-11'
      const s = situacaoDividas([mp], saldos, [], 2026, 11, {}, hoje)[0]
      const cal = calendarioDe(s, hoje)
      perto('pela regra informada cresce 1220 × 0,4% por dia', s.atraso!.diario, 4.88)
      const conf = (id: string, data: string, antes: number, depois: number, mais: Partial<ConferenciaDivida> = {}): ConferenciaDivida =>
        ({ id, divida_id: 'mp', data, antes, depois, origem: 'conferir', created_at: `${data}T12:00:00Z`, ...mais })
      const cs = [
        // antiga, sem a pista (antes da migração 44): com regra informada, não ensina
        conf('c0', '2026-10-05', 1000, 1010),
        // 20 dias sobre 1000: o app estimou 80 (0,4%), o banco mostrou 1140 → cobrou 140 = 0,7% ao dia
        conf('c1', '2026-10-21', 1080, 1140, { juros_estimado: 80, base_juros: 1000, dias_juros: 20 }),
        // 10 dias sobre 1140: o app estimou 45,60, o banco mostrou 1220 → cobrou 80 ≈ 0,7018% ao dia
        conf('c2', '2026-10-31', 1185.6, 1220, { juros_estimado: 45.6, base_juros: 1140, dias_juros: 10 }),
        // o valor para quitar hoje não ensina juros
        conf('q1', '2026-11-05', 1260, 1000, { qual_valor: 'quitar' }),
      ]
      const a = aprenderJuros(s, cal, cs)!
      certo('aprendeu', a)
      igual('2 conferências serviram', a.amostras, 2)
      // o acerto antes de um pagamento é a estimativa do próprio app: não ensina
      igual('"pagar" não ensina', aprenderJuros(s, cal, [...cs, conf('pg', '2026-11-08', 1250, 1200, { origem: 'pagar', juros_estimado: 30, base_juros: 1220, dias_juros: 8 })])!.amostras, 2)
      igual('o valor para quitar fica fora do histórico', historicoDaDivida(cs, 'mp').map((m) => m.conferencia.id), ['c2', 'c1', 'c0'])
      igual('modelo: percentual por dia', a.modelo, 'pct')
      // média pesada pelos dias: (0,7% × 20 + 0,70175% × 10) ÷ 30 = 0,700585%
      perto('taxa por dia', a.taxaDia, 0.00700585, 0.0000001)
      perto('cresce hoje 1220 × 0,700585%', a.porDiaHoje, 8.55)
      igual('o banco cobra mais', a.diverge, 'mais')
      igual('sugere a regra de 0,7006% ao dia', a.sugestao, { atraso_juros_mes: 0.7006, atraso_periodo: 'dia', atraso_tipo: 'simples', atraso_reais_dia: null })
      // erro do app: 10 ÷ 1010 = 0,990%; 60 ÷ 1140 = 5,263%; 34,40 ÷ 1220 = 2,820% → média 3,024%
      perto('erro médio das estimativas', a.erroMedio, 0.030243, 0.00001)
      igual('confiança média com 2', a.confianca, 'media')
      perto('equivale a ~21% ao mês', a.taxaMes, 21.02)
      perto('IOF diário possível: 1220 × 0,0082%', a.iofDia, 0.1)
      const q = descontoParaQuitar(cs)!
      perto('desconto para quitar', q.desconto, 260)
      // com a regra já certa, não sugere trocar
      const certa = situacaoDividas([{ ...mp, atraso_juros_mes: 0.7006 }], saldos, [], 2026, 11, {}, hoje)[0]
      const b = aprenderJuros(certa, calendarioDe(certa, hoje), cs)!
      igual('regra certa: bate', [b.diverge, b.sugestao], [null, null])
      // sem regra nenhuma: as conferências antigas servem (o app não estimava nada)
      const semRegra = situacaoDividas([{ ...mp, atraso_juros_mes: null, conferido_em: null }], saldos, [], 2026, 11, {}, hoje)[0]
      const c = aprenderJuros(semRegra, calendarioDe(semRegra, hoje), [conf('a', '2026-10-01', 1000, 1000), conf('b', '2026-10-11', 1000, 1050)])!
      perto('sem regra: 50 em 10 dias sobre 1000 = 0,5% ao dia', c.taxaDia, 0.005, 0.0000001)
      igual('sem regra: avisa que cresce', c.diverge, 'mais')
    },
  },
  {
    nome: 'juros aprendidos: a pista pesa cada parcela atrasada pelos dias dela',
    rodar() {
      // duas parcelas de 100: venceram em 01/10 e 01/11; conferido em 01/10; hoje 11/11
      // exposição = 100 × 41 + 100 × 10 = 5.100 real-dias em 41 dias → base média 124,39
      const d: Divida = { id: 'e2', descricao: 'Loja', valor_parcela: 100, inicio: '2026-10-01', total_parcelas: 2, atraso_juros_mes: 1, atraso_periodo: 'dia', atraso_multa: 0, atraso_tipo: 'simples', atraso_base: 'parcela', conferido_em: '2026-10-01' }
      const s = situacaoDividas([d], [{ id: 'x', divida_id: 'e2', data: '2026-09-15', saldo: 200 }], [], 2026, 11, {}, '2026-11-11')[0]
      const cal = calendarioDe(s, '2026-11-11')
      const p = pistaDaConferencia(s, cal, '2026-11-11')
      igual('41 dias', p.dias_juros, 41)
      perto('base média', p.base_juros, 124.39)
      // 1% ao dia: 100 × 1% × 41 + 100 × 1% × 10 = 51, e 51 ÷ (124,39 × 41) = 1% ao dia
      perto('juros estimados', p.juros_estimado, 51)
      perto('a taxa volta certa', p.juros_estimado / (p.base_juros * p.dias_juros!), 0.01, 0.00002)
    },
  },
  {
    nome: 'sinais: ritmo da dívida, dívida sobre dívida, futuro já gasto, pular compra, fatura pela metade e promessas',
    rodar() {
      const hoje = '2026-11-11'
      const mp: Divida = { id: 'mp', descricao: 'Mercado Pago', valor_parcela: 1000, inicio: '2026-10-01', total_parcelas: 1 }
      const nova: Divida = {
        id: 'loja', descricao: 'Crédito da loja', valor_parcela: 300, inicio: '2026-12-10', total_parcelas: 6,
        promessas: [
          { id: 'p1', divida_id: 'loja', data: '2026-10-10', valor: null, obs: null, created_at: '2026-10-01T10:00:00Z' },
          { id: 'p2', divida_id: 'loja', data: '2026-10-20', valor: null, obs: null, created_at: '2026-10-12T10:00:00Z' },
        ] as PromessaDivida[],
      }
      const saldos: SaldoDivida[] = [{ id: 's1', divida_id: 'mp', data: '2026-09-01', saldo: 1000 }, { id: 's2', divida_id: 'loja', data: '2026-11-08', saldo: 1800 }]
      // compra de 3x 100 feita em 05/11 (dezembro, janeiro, fevereiro) e duas compras puladas para a fatura de dezembro
      const compras: Lancamento[] = [
        ...[12, 1, 2].map((m, i) => lanc(`${m === 12 ? 2026 : 2027}-${String(m).padStart(2, '0')}-05`, 'saida', 100, { cartao_id: 'pp', compra_id: 'c1', parcela: i + 1, parcelas: 3, data_compra: '2026-11-05', descricao: 'Fone' })),
        lanc('2026-12-05', 'saida', 80, { cartao_id: 'pp', compra_id: 'c2', parcela: 1, parcelas: 1, data_compra: '2026-10-20', pulada_de: '2026-11-05' }),
        lanc('2026-12-05', 'saida', 70, { cartao_id: 'pp', compra_id: 'c3', parcela: 1, parcelas: 1, data_compra: '2026-10-22', pulada_de: '2026-11-05' }),
      ]
      const e: EntradaSinais = {
        hojeIso: hoje, renda: 1000, lancs: [], compras, faturasPagas: [],
        faturasParciais: [parcial(2026, 9, 200, '2026-09-05'), parcial(2026, 10, 150, '2026-10-05'), parcial(2026, 11, 90, '2026-11-05'), parcial(2026, 10, 50, '2026-10-06', { cartao_id: 'outro' })],
        dividas: [mp, nova], saldos, pagamentos: [], taxas: {}, conferencias: [], firmeza: 'direto', nome: 'Edigar Teste', lancamentosPorMes: 0, jurosCaro: 3,
      }
      const ss = sinaisDe(e)
      const ids = ss.map((x) => x.id.split(':')[0])
      const de = (id: string) => ss.find((x) => x.id.startsWith(id))!
      for (const id of ['ritmo-divida', 'divida-sobre-divida', 'futuro-comprometido', 'pulou-compra', 'fatura-parcial', 'promessas']) certo(`tem ${id} (veio: ${ids.join(', ')})`, ids.includes(id))
      certo('sem lançamentos frequentes, não fala de dados velhos', !ids.includes('dados-velhos'))
      // ritmo: set 1000 (Mercado Pago nasceu) + nov 1800 (loja) + 300 (fone) = 3100 de dívida nova, nada pago
      certo('ritmo: 3.100 novas, 0 pagas', de('ritmo-divida').dado.forma === 'comparacao' && (de('ritmo-divida').dado as { agora: { valor: number } }).agora.valor === 3100)
      certo('ritmo entra no plano', de('ritmo-divida').acao)
      // dívida sobre dívida: a loja (1.800) e o fone (300) enquanto o Mercado Pago está atrasado
      igual('dívida sobre dívida: 2 novas, 2.100', [(de('divida-sobre-divida').dado as { valor: number }).valor, de('divida-sobre-divida').frase.includes('Mercado Pago')], [2100, true])
      // futuro: dezembro = 100 (fone) + 300 (loja) = 40% de 1.000
      certo('futuro: 40% em dezembro', de('futuro-comprometido').frase.includes('40%'))
      igual('futuro: tom médio', de('futuro-comprometido').tom, 'medio')
      certo('pulou 2 compras (150)', de('pulou-compra').frase.includes('2 compras') && de('pulou-compra').frase.includes('150'))
      // setembro e outubro no PicPay; a de novembro ainda está sendo paga; o outro cartão não emenda a sequência
      igual('2 faturas seguidas pela metade', (de('fatura-parcial').dado as { valor: number }).valor, 2)
      // um amigo devolvendo dinheiro ("me devem") não é dívida nova
      const amigo: Divida = { id: 'amigo', descricao: 'Rafa', valor_parcela: null, sentido: 'me_devem' }
      const devolveu = sinaisDe({ ...e, dividas: [mp], saldos: [saldos[0], { id: 'sa', divida_id: 'amigo', data: '2026-08-01', saldo: 300 }], compras: [],
        lancs: [lanc('2026-11-09', 'entrada', 300, { divida_id: 'amigo' })] }).concat(sinaisDe({ ...e, dividas: [mp, amigo], compras: [],
        saldos: [saldos[0], { id: 'sa', divida_id: 'amigo', data: '2026-08-01', saldo: 300 }], lancs: [lanc('2026-11-09', 'entrada', 300, { divida_id: 'amigo' })] }))
      certo('devolução de quem te deve não vira dívida nova', !devolveu.some((x) => x.id === 'divida-sobre-divida'))
      // dívida quitada: as promessas antigas não voltam
      const quitada = sinaisDe({ ...e, saldos: [...saldos, { id: 'zero', divida_id: 'loja', data: '2026-11-10', saldo: 0 }] })
      certo('promessas de dívida quitada não aparecem', !quitada.some((x) => x.id.startsWith('promessas')))
      // em espera: o Mercado Pago (atrasado) e a loja saem dos sinais e do compromisso, mas o fone (cartão) continua
      const espera = { ...e, dividas: [{ ...mp, em_espera: true }, { ...nova, em_espera: true }] }
      const se = sinaisDe(espera)
      certo('em espera: sem dívida sobre dívida (nada atrasado que conte)', !se.some((x) => x.id === 'divida-sobre-divida'))
      certo('em espera: sem promessas', !se.some((x) => x.id.startsWith('promessas')))
      const ce = compromissoDe(espera)
      igual('em espera: dezembro só com o fone', ce.meses[0].valor, 100)
      igual('em espera: nada atrasado', ce.atrasadas, [])
      igual('promessas: 2 não cumpridas', (de('promessas').dado as { valor: number }).valor, 2)
      // a firmeza muda só o chamado
      const gentil = sinaisDe({ ...e, firmeza: 'gentil' }).find((x) => x.id === 'ritmo-divida')!
      const semFiltro = sinaisDe({ ...e, firmeza: 'sem-filtro' }).find((x) => x.id === 'ritmo-divida')!
      igual('mesmo fato nos três', [gentil.frase, semFiltro.frase], [de('ritmo-divida').frase, de('ritmo-divida').frase])
      certo('chamados diferentes', gentil.chamado !== semFiltro.chamado && gentil.chamado !== de('ritmo-divida').chamado)
      certo('sem filtro chama pelo primeiro nome', semFiltro.chamado.startsWith('Edigar,'))
      // compromisso: 3 parcelas correndo (o fone, a loja com parcela e o Mercado Pago atrasado)
      const cp = compromissoDe(e)
      igual('compromisso de dezembro', cp.meses[0], { ano: 2026, mes: 12, valor: 400 })
      igual('o atrasado aparece', cp.atrasadas.map((x) => x.descricao), ['Mercado Pago'])

      // gasto miúdo: Uber 4× 20 e Padaria 3× 15 neste mês, com o Mercado Pago atrasado
      const miudos = [1, 3, 6, 9].map((d) => lanc(`2026-11-0${d}`, 'saida', 20, { descricao: 'Uber' }))
        .concat([2, 4, 8].map((d) => lanc(`2026-11-0${d}`, 'saida', 15, { descricao: 'Padaria' })))
      const m = sinaisDe({ ...e, renda: 3000, lancs: miudos }).find((x) => x.id === 'miudo-x-divida')!
      certo(`miúdo contra a dívida (${m?.frase})`, m && m.frase.replace(/\s/g, ' ').includes('R$ 125,00') && m.frase.includes('Uber') && m.frase.includes('Mercado Pago'))
      // dados velhos: costuma lançar 10 por mês e o último foi em 01/11
      const velhos = sinaisDe({ ...e, lancamentosPorMes: 10, lancs: [lanc('2026-11-01', 'saida', 10, { created_at: '2026-11-01T09:00:00Z' })], compras: [] })
      certo('10 dias sem lançar', velhos.find((x) => x.id === 'dados-velhos')?.frase.includes('10 dias'))
    },
  },
  {
    nome: 'consultor na hora: parcelar, pular compra, pagar parte da fatura e promessa',
    rodar() {
      const a = {
        firmeza: 'direto', renda: 1000, dividas: null,
        compromisso: { meses: [12, 1, 2, 3, 4, 5].map((m) => ({ ano: m === 12 ? 2026 : 2027, mes: m, valor: 400 })), esteMes: 0, parcelasAtivas: 3, atrasadas: [] },
      } as unknown as Analise
      const f = naHoraDeParcelar(a, [{ ano: 2026, mes: 12, valor: 100 }, { ano: 2027, mes: 1, valor: 100 }])!
      certo('4ª parcela', f.texto.includes('4ª'))
      certo('dezembro com 50%', f.texto.includes('50%') && f.texto.includes('dezembro'))
      igual('50% é ruim', f.tom, 'ruim')
      igual('à vista e sem atraso: nada a dizer', naHoraDeParcelar(a, [{ ano: 2026, mes: 12, valor: 100 }]), null)
      certo('pagar parte: 500 no rotativo, uns 60 em 30 dias', naHoraDePagarParte(a, 500)!.texto.replace(/\s/g, ' ').includes('R$ 60,00'))
      igual('pular de novo é ruim', naHoraDePular(a, 300, 'dezembro', 1)!.tom, 'ruim')
      igual('promessa: 2 falhas', naHoraDaPromessa(a, { cumpridas: 1, falhas: 2 }, false)!.tom, 'ruim')
      igual('promessa: sem falha, nada a dizer', naHoraDaPromessa(a, { cumpridas: 2, falhas: 0 }, false), null)
      igual('100 de 3.000 por mês: 1 dia', emDiasDeRenda(100, 3000), '1 dia do que você ganha')
      igual('500 de 3.000: 5 dias', emDiasDeRenda(500, 3000), '5 dias do que você ganha')
      igual('6.000 de 3.000: 2 meses', emDiasDeRenda(6000, 3000), '2 meses do que você ganha')
      igual('pouco demais: nada', emDiasDeRenda(10, 3000), null)
    },
  },
  {
    nome: 'kairo: o que ele diz em cada tela e o humor',
    rodar() {
      const acao = (id: string, urgencia: 'urgente' | 'importante' | 'sugestao', destino: string, titulo: string, prioridade = 50) =>
        ({ id, urgencia, prioridade, icone: 'ideia', titulo, porque: 'porque', destino, botao: 'Ir' })
      const conselho = (id: string, gravidade: 'urgente' | 'atencao' | 'elogio', destino: string, titulo: string): Conselho =>
        ({ id, gravidade, prioridade: 60, icone: 'ideia', titulo, porque: 'porque', destino: destino as Conselho['destino'], botao: 'Ir' })
      const a = {
        temFluxo: true, tom: 'medio', atrasoTotal: 0, nota: 60, rotulo: 'Razoável',
        acoes: [acao('cortar', 'importante', 'lancamentos', 'Corte R$ 200 por mês'), acao('atrasos', 'urgente', 'dividas', 'Pague o que está atrasado', 90), acao('juros', 'sugestao', 'dividas', 'Informe os juros')],
        sinais: [
          { id: 'ritmo', tom: 'ruim', forca: 70, titulo: 'Dívida nova mais rápido que a paga', frase: 'Fato.', chamado: 'Faça isso.', destino: 'dividas' },
          { id: 'com-passo', tom: 'ruim', forca: 90, titulo: 'Tem passo', frase: 'x', chamado: '', destino: 'dividas', acao: {} },
        ],
      } as unknown as Analise
      const conselhos = [conselho('pague-atrasado', 'urgente', 'dividas', 'Pague o que está ATRASADO!'), conselho('reserva', 'atencao', 'metas', 'Reserva abaixo de 3 meses')]
      const todas = falasDoKairo(a, conselhos)
      igual('urgente primeiro', todas[0].id, 'plano:atrasos')
      certo('mesmo assunto do conselheiro não repete', !todas.some((f) => f.id === 'conselho:pague-atrasado'))
      certo('sinal com passo não repete (o passo já está no plano)', !todas.some((f) => f.id === 'sinal:com-passo'))
      certo('sinal sem passo entra', todas.some((f) => f.id === 'sinal:ritmo' && f.texto === 'Fato. Faça isso.'))
      const dividas = falasDaTela('dividas', todas)
      certo('na tela de dívidas, só o que leva a ela', dividas.daqui.every((f) => f.destino === 'dividas') && dividas.daqui.length === 3)
      igual('e 1 importante de outra tela', dividas.deOutras.length, 1)
      const ano = falasDaTela('ano', todas)
      certo('tela sem nada: até 2 de outras, sem sugestão', ano.daqui.length === 0 && ano.deOutras.length === 2 && ano.deOutras.every((f) => f.tom !== 'info'))
      igual('na Início, o mais importante de tudo (até 3, para o painel não virar lista sem fim)', falasDaTela('inicio', todas).daqui.length, 3)
      igual('urgente: preocupado', humorDe(a, todas), 'preocupado')
      const bom = { ...a, tom: 'bom', acoes: [], sinais: [] } as unknown as Analise
      igual('tudo em ordem: feliz', humorDe(bom, []), 'feliz')
      igual('atraso deixa preocupado mesmo com nota boa', humorDe({ ...bom, atrasoTotal: 50 } as Analise, []), 'preocupado')
      igual('sem dados: calmo', humorDe({ ...a, temFluxo: false } as Analise, []), 'calmo')
    },
  },
  {
    nome: 'kairo diz: os comentários de cada tela, as variações e a memória',
    rodar() {
      const hojeIso = '2026-12-12'
      const ifood = (dia: number) => lanc(`2026-12-${String(dia).padStart(2, '0')}`, 'saida', 45, { descricao: 'iFood' })
      const lancs = [ifood(2), ifood(5), ifood(8), ifood(10), lanc('2026-12-03', 'saida', 900, { descricao: 'Mercado' }), lanc('2026-12-04', 'saida', 50, { descricao: 'Padaria' }),
        lanc('2026-12-06', 'saida', 30, { descricao: 'Uber' })]
      const traj = (mes: number, sobra: number) => ({ ano: 2026, mes, atual: mes === 12, entradas: 5000, saidas: 5000 - sobra, sobra, noFluxo: mes !== 12, lancado: true, guardou: 0, divida: null, pagouDivida: 0, dividaNova: 0, quitou: [], guardado: null, naConta: null, jurosPagos: 0 })
      const a = {
        firmeza: 'sem-filtro', hoje: { ano: 2026, mes: 12 }, renda: 5000, plano: null, agenda: null, mes: null, formigas: [], semCategoria: 0, cairam: [], diasSemLancar: 0,
        categorias: [], cartao: null, compromisso: { parcelasAtivas: 0, meses: [], atrasadas: [] }, dividas: null, metas: null, reserva: null, patrimonio: null, assinaturasPorMes: 0,
        trajetoria: [traj(8, 300), traj(9, 200), traj(10, 400), traj(11, 150), traj(12, 0)],
      } as unknown as Analise
      const lanc_ = comentariosDaTela('lancamentos', { a, hojeIso, lancs })
      const repete = lanc_.find((c) => c.id === 'lanc:repete:ifood')
      certo('o que mais se repete no mês: iFood (4 vezes)', repete && repete.frases.every((f) => f.includes('4')))
      certo('sem filtro tem frases a mais', repete!.frases.length >= 3)
      const inicio = comentariosDaTela('inicio', { a, hojeIso, lancs })
      certo('na Início, 4 meses seguidos no azul', inicio.some((c) => c.id === 'geral:azul-seguido' && c.frases[0].includes('4')))
      certo('fora da Início, o geral pesa menos que o da tela', lanc_[0].id === 'lanc:repete:ifood')
      // memória: o mesmo assunto não volta no mesmo dia; volta depois de 3 dias com a frase seguinte
      let mem: MemoriaDoKairo = {}
      const r1 = escolherComentario(lanc_, mem, hojeIso, 0)!
      mem = r1.memoria
      igual('o primeiro dito é o de maior peso', r1.c.id, 'lanc:repete:ifood')
      const r2 = escolherComentario(lanc_, mem, hojeIso, 0)!
      certo('no mesmo dia, outro assunto', r2.c.id !== r1.c.id)
      const r3 = escolherComentario(lanc_, r2.memoria, '2026-12-15', 0)!
      igual('3 dias depois, o assunto volta', r3.c.id, 'lanc:repete:ifood')
      certo('…com outra frase', r3.texto !== r1.texto)
      // tudo dito: o assunto mais antigo; sem nada: as frases de "tudo em ordem", que também mudam
      const nada = nadaDeNovo('direto')
      const n1 = escolherComentario([], {}, hojeIso, 1, nada)!, n2 = escolherComentario([], n1.memoria, hojeIso, 1, nada)!
      certo('sem assunto: "tudo em ordem" com frases diferentes', n1.c.id === 'nada' && n1.texto !== n2.texto)
      certo('a memória esquece o que tem mais de 45 dias', !('velho' in escolherComentario(lanc_, { velho: { em: '2026-09-01', n: 3 } }, hojeIso, 0)!.memoria))
      igual('primeira vez: se apresenta', cumprimento('Ana', 9, true, 0), 'Oi, Ana! Eu sou o Kairo.')
      certo('depois: bom dia pela hora', cumprimento('Ana', 9, false, 0).startsWith('Bom dia'))
      certo('renda extra pelo nome ou por não se repetir', ehRendaExtra({ descricao: 'Freela de design', tipo: 'entrada' }, '', 9) && !ehRendaExtra({ descricao: 'Salário', tipo: 'entrada' }, '', 1) && ehRendaExtra({ descricao: 'Pix do João', tipo: 'entrada' }, '', 1))
    },
  },
  {
    nome: 'análise do ano: quando abre, os fatos e um roteiro que nunca se repete',
    rodar() {
      // um ano inventado: iFood toda semana, o mercado, um notebook parcelado em junho, freela a partir de junho e uma dívida
      // que dispara em março
      const ls: Lancamento[] = []
      const nomeCat = new Map<string, string>()
      const gasto = (data: string, valor: number, descricao: string, cat: string, mais: Partial<Lancamento> = {}) => {
        const l = lanc(data, 'saida', valor, { descricao, ...mais }); nomeCat.set(l.id, cat); ls.push(l); return l
      }
      for (let m = 1; m <= 12; m++) {
        const mm = String(m).padStart(2, '0')
        ls.push(lanc(`2026-${mm}-05`, 'entrada', 5000, { descricao: 'Salário' }))
        gasto(`2026-${mm}-08`, 1500, 'Aluguel', 'Moradia', { conta_fixa_id: 'c-aluguel' })
        gasto(`2026-${mm}-10`, 700 + (m >= 7 ? 500 : 0), 'Mercado', 'Mercado')
        if (m <= 11) for (const dia of [3, 10, 17, 24, 28]) gasto(`2026-${mm}-${dia}`, 40, 'iFood', 'Delivery')
        if (m >= 6 && m <= 11) ls.push(lanc(`2026-${mm}-20`, 'entrada', 400, { descricao: 'Freela de design' }))
      }
      // o notebook: 10x de 450 a partir de julho (a compra é de junho)
      for (let p = 1; p <= 10; p++) {
        const mes = 6 + p, ano = mes > 12 ? 2027 : 2026, mm = String(((mes - 1) % 12) + 1).padStart(2, '0')
        const l = lanc(`${ano}-${mm}-05`, 'saida', 450, { descricao: 'Notebook', cartao_id: 'pp', compra_id: 'cp-note', parcela: p, parcelas: 10, data_compra: '2026-06-14' })
        nomeCat.set(l.id, 'Eletrônicos'); ls.push(l)
      }
      const traj = (mes: number) => {
        const entradas = 5000 + (mes >= 6 && mes <= 11 ? 400 : 0), saidas = mes === 12 ? 2000 : 1500 + 700 + (mes >= 7 ? 950 : 0) + (mes <= 11 ? 200 : 0)
        return { ano: 2026, mes, atual: mes === 12, entradas, saidas, sobra: entradas - saidas, noFluxo: mes !== 12, lancado: true, guardou: mes % 2 ? 100 : 0,
          divida: mes < 3 ? 2000 : 2000 + 3000 - (mes - 3) * 200, pagouDivida: mes >= 3 ? 200 : 0, dividaNova: mes === 3 ? 3000 : 0, quitou: mes === 9 ? ['Celular da loja'] : [],
          guardado: 1000 + mes * 50, naConta: null, jurosPagos: mes >= 3 ? 30 : 0 }
      }
      const a = {
        firmeza: 'direto', hoje: { ano: 2026, mes: 12 }, renda: 5200, assinaturasPorMes: 60, metas: null,
        trajetoria: [{ ...traj(1), ano: 2025, mes: 12, atual: false }, ...Array.from({ length: 12 }, (_, i) => traj(i + 1))],
      } as unknown as Analise
      const nomeCategoria = (l: Lancamento) => nomeCat.get(l.id) ?? ''

      // quando abre
      const dez = desbloqueioDoAno(ls, '2026-12-12')
      certo('em dezembro, com o ano usado: abre a de 2026', dez.ano === 2026 && dez.aberta && dez.pronto && dez.mesesUsados === 12)
      const jan = desbloqueioDoAno(ls, '2027-01-20')
      certo('em janeiro, ainda é a de 2026', jan.ano === 2026 && jan.pronto)
      const nov = desbloqueioDoAno(ls, '2026-11-20')
      certo('em novembro, ainda fechada (abre em dezembro)', !nov.aberta && !nov.pronto && progressoDoAno(nov).titulo.includes('dezembro'))
      const pouco = desbloqueioDoAno(ls.filter((l) => l.mes >= 10), '2026-12-12')
      certo('só 3 meses usados: não abre e diz quanto falta', !pouco.pronto && pouco.mesesUsados === 3 && progressoDoAno(pouco).texto.includes('1 mês'))
      const soNoComeco = desbloqueioDoAno(ls.filter((l) => l.mes <= 6 && l.ano === 2026), '2026-12-12')
      certo('usou só no começo do ano: não abre', !soNoComeco.pronto && !soNoComeco.noFim)

      // os fatos
      const f = fatosDoAno({ a, ano: 2026, hojeIso: '2026-12-12', lancs: ls, nomeCategoria })
      igual('entrou no ano (os 12 meses da trajetória)', f.entrou, 12 * 5000 + 6 * 400)
      igual('meses fechados no azul: todos os 11', f.azul, 11)
      igual('a categoria campeã', f.categorias.find((c) => c.nome)?.nome, 'Moradia')
      igual('o notebook conta inteiro, no mês da compra', f.maiorCompra?.valor, 4500)
      certo('o hábito do ano: iFood, 55 vezes', f.frequente?.descricao === 'iFood' && f.frequente.vezes === 55)
      certo('o aluguel não é hábito (conta fixa)', f.frequente?.descricao !== 'Aluguel')
      certo('a renda extra começou em junho', f.extra?.comecou === true && f.extra.primeiroMes === 6 && f.extra.total === 2400)
      certo('o salário não é renda extra', f.extra!.vezes === 6)
      certo('o mercado disparou no 2º semestre', f.cresceu?.nome === 'Mercado' && f.cresceu.depois > f.cresceu.antes)
      certo('uma compra grande sozinha não é costume: nada foi "domado"', f.caiu === null)
      certo('a dívida disparou em março', f.divida?.disparou?.mes === 3 && f.divida.disparou.valor === 3000)
      // dois meses com dívida nova parecida: nenhum dos dois "disparou" sozinho
      const dois = { ...a, trajetoria: a.trajetoria.map((t) => (t.ano === 2026 && t.mes === 6 ? { ...t, dividaNova: 2600 } : t)) } as Analise
      certo('dois meses parecidos: a dívida não "disparou" num mês só', fatosDoAno({ a: dois, ano: 2026, hojeIso: '2026-12-12', lancs: ls, nomeCategoria }).divida?.disparou === null)
      certo('a dívida quitada no ano', f.divida?.quitadas.includes('Celular da loja') === true)
      certo('parcelas do notebook que caem em 2027', f.cartao?.paraOProximo === 4 * 450)
      igual('assinaturas no ano', f.assinaturas, 720)

      // o roteiro
      const s1 = sementeDoAno('pessoa-1', f), s2 = sementeDoAno('pessoa-2', f)
      certo('duas pessoas com os mesmos números têm sementes diferentes', s1 !== s2)
      const r1 = roteiroDoAno(f, { firmeza: 'direto', semente: s1, nome: 'Ana' })
      const ids = r1.cenas.map((c) => c.id)
      certo('abre com a abertura, os números e o mês a mês', ids[0] === 'abertura' && ids[1] === 'numeros' && ids[2] === 'meses')
      certo('fecha com o filme do ano, o conselho e a constelação', ids.slice(-3).join() === 'arquetipo,conselho,fim')
      certo('no máximo 8 destaques', ids.length <= 3 + 8 + 3)
      certo('os fatos que mais interessam entram', ['divida-disparou', 'quitou', 'extra', 'categoria'].every((id) => ids.includes(id)))
      certo('nenhuma frase com buraco', r1.cenas.every((c) => ![c.titulo, c.fala, c.detalhe ?? '', c.rotulo].some((t) => /undefined|NaN|\{\d\}/.test(t))))
      certo('sem duas notícias pesadas seguidas', r1.cenas.every((c, i) => i === 0 || !(['ruim', 'medio'].includes(c.tom) && ['ruim', 'medio'].includes(r1.cenas[i - 1].tom) && c.id !== 'arquetipo')))
      certo('o conselho fala da dívida', /dívida/.test(r1.cenas.find((c) => c.id === 'conselho')!.titulo))
      const r2 = roteiroDoAno(f, { firmeza: 'direto', semente: s2, nome: 'Ana' })
      certo('outra pessoa: outra edição (código diferente)', r1.codigo !== r2.codigo)
      const textos = (r: typeof r1) => r.cenas.map((c) => c.titulo + c.fala).join('|')
      const varias = new Set(Array.from({ length: 6 }, (_, i) => textos(roteiroDoAno(f, { firmeza: 'direto', semente: sementeDoAno(`p${i}`, f) }))))
      certo('seis pessoas, seis roteiros diferentes', varias.size === 6)
      const deNovo = roteiroDoAno(f, { firmeza: 'direto', semente: s1, nome: 'Ana', vez: 1 })
      certo('assistir de novo: as mesmas cores e o mesmo código, outras frases', deNovo.codigo === r1.codigo && deNovo.paleta === r1.paleta && textos(deNovo) !== textos(r1))
      const semFiltro = roteiroDoAno(f, { firmeza: 'sem-filtro', semente: s1 })
      certo('a firmeza muda o jeito de dizer', textos(semFiltro) !== textos(roteiroDoAno(f, { firmeza: 'gentil', semente: s1 })))
    },
  },
  {
    nome: 'kairo na hora: lançamento, dívida, meta e promessa',
    rodar() {
      const hojeIso = '2026-12-12'
      const a = { firmeza: 'direto', hoje: { ano: 2026, mes: 12 }, renda: 5000, plano: null, mes: null, categorias: [] } as unknown as Analise
      const lancs: Lancamento[] = []
      for (const d of ['02', '05', '08', '10']) lancs.push(lanc(`2026-12-${d}`, 'saida', 45, { descricao: 'iFood' }))
      for (const m of ['07', '08', '09', '10', '11']) lancs.push(lanc(`2026-${m}-10`, 'saida', 300, { descricao: 'Mercado' }))
      const ctx = { a, hojeIso, lancs, semente: 0 }
      const quinto = naHoraDoLancamento(ctx, { tipo: 'saida', valor: 50, descricao: 'iFood', data: hojeIso })!
      certo(`5ª vez de iFood no mês (${quinto.texto})`, /5ª/.test(quinto.texto) && quinto.tom === 'medio')
      const mercado = naHoraDoLancamento(ctx, { tipo: 'saida', valor: 620, descricao: 'Mercado', data: hojeIso })!
      certo(`o mercado muito acima do costume (${mercado.texto})`, /costume|costuma/.test(mercado.texto))
      certo('a conta do mês não conta como "de novo"', !/ª vez/.test(naHoraDoLancamento(ctx, { tipo: 'saida', valor: 45, descricao: 'iFood', data: hojeIso, contaFixa: true })?.texto ?? ''))
      // dívida: quantas parcelas faltam depois deste, e quando acaba
      const s = { divida: { id: 'd1', descricao: 'Moto', sentido: 'devo', valor_parcela: 250 }, restante: 1000 } as unknown as SituacaoDivida
      const parc = naHoraDoLancamento({ ...ctx, dividas: [s] }, { tipo: 'saida', valor: 250, descricao: 'Parcela', data: hojeIso, dividaId: 'd1' })!
      certo(`faltam 3 parcelas (${parc.texto})`, parc.texto.includes('3') && parc.tom === 'bom')
      const quita = naHoraDoLancamento({ ...ctx, dividas: [s] }, { tipo: 'saida', valor: 1000, descricao: 'Parcela', data: hojeIso, dividaId: 'd1' })!
      certo('o pagamento que quita comemora', quita.cara === 'comemorando' && quita.texto.includes('🎉'))
      const freela = naHoraDoLancamento(ctx, { tipo: 'entrada', valor: 800, descricao: 'Freela', data: hojeIso })!
      certo(`renda extra (${freela.texto})`, /renda extra/i.test(freela.texto))
      igual('sem valor: nada', naHoraDoLancamento(ctx, { tipo: 'saida', valor: 0, descricao: 'iFood', data: hojeIso }), null)
      // meta: bater, quanto falta, retiradas
      const meta = { id: 'm1', nome: 'Viagem', icone: '', cor: '', moeda: 'BRL', alvo: 1000, prazo: null, ordem: 0 } as unknown as Parameters<typeof situacaoMeta>[0]
      const movs = [{ id: 'x1', meta_id: 'm1', data: '2026-10-01', valor: 300 }, { id: 'x2', meta_id: 'm1', data: '2026-11-01', valor: 300 }, { id: 'x3', meta_id: 'm1', data: '2026-11-20', valor: -50 }] as unknown as Parameters<typeof situacaoMeta>[1]
      const sm = situacaoMeta(meta, movs, hojeIso)
      certo('guardar o que falta: batida', naHoraDaMeta(a, sm, 450, false, hojeIso)!.texto.includes('🎉'))
      certo('maior depósito', /maior depósito|Recorde/.test(naHoraDaMeta(a, sm, 400, false, hojeIso)!.texto))
      certo('2ª retirada no ano', naHoraDaMeta(a, sm, 20, true, hojeIso)!.texto.includes('2ª'))
      // promessa: "já é a 5ª promessa", com as variações
      const textos = [0, 1, 2, 3, 4, 5].map((k) => naHoraDaPromessa({ ...a, firmeza: 'sem-filtro' } as Analise, { cumpridas: 1, falhas: 3 }, true, k)!.texto)
      certo(`a 5ª promessa aparece (${textos[1]})`, textos.some((t) => t.includes('5ª promessa')))
      certo('sem filtro: "só acredito quando cair"', textos.some((t) => /Só acredito quando cair/.test(t)))
      certo('as frases variam com a semente', new Set(textos).size >= 3)
    },
  },
  {
    nome: 'o consultor lê o plano: o próximo passo que a pessoa decidiu',
    rodar() {
      const destino = (id: string, nome: string, valor: number, vence: string, i: number) => ({
        id, nome, tipo: 'conta' as const, valor, vence, atrasada: false, juros: null, multa: 0, estimada: false, origem: 'conta' as const, indice: i,
      })
      const q: Quadro = {
        qual: 'este', mes: '2026-11', hoje: '2026-11-19', guardados: [], aReceber: [],
        fontes: [{ id: 'sal', nome: 'Salário', valor: 1000, data: '2026-11-25' }, { id: 'extra', nome: 'Freela', valor: 300, data: '2026-11-28' }],
        destinos: [destino('luz', 'Luz', 200, '2026-11-27', 0), destino('mp', 'Mercado Pago', 500, '2026-11-26', 1), destino('net', 'Internet', 100, '2026-11-30', 2)],
      }
      igual('sem plano: nada', lerPlano(q, undefined), null)
      const l = lerPlano(q, { em: 'x', partes: [{ entrada: 'extra', conta: 'net', valor: 100 }, { entrada: 'sal', conta: 'mp', valor: 500 }, { entrada: 'sal', conta: 'luz', valor: 200 }] })!
      igual('próximo dinheiro com conta: o Salário', l.proximo!.fonte.nome, 'Salário')
      igual('paga o Mercado Pago e a Luz, o maior primeiro', l.proximo!.pagar.map((x) => x.nome), ['Mercado Pago', 'Luz'])
      perto('total do passo', l.proximo!.total, 700)
      igual('placar: tudo com dinheiro e nada atrasa', [l.placar.pct, l.placar.fechado], [100, true])
    },
  },
  // ==================== Cairo (src/cairo): meses que contam, devolução, juros em dia, memória entre aparelhos ====================
  {
    nome: 'cairo: mês sem renda bem lançado entra na média; mês mal lançado não',
    rodar() {
      // hoje 15/11/2026: 3 últimos fechados = ago, set, out. Freela em ago e out; em setembro nada entrou, mas os gastos foram lançados
      const perfil = { nome: 'T', moeda: 'BRL', moedas: [], detalhe: 'detalhado', modulos: { dividas: true, contas: true, cartoes: false, bancos: false, investimentos: false, moedas: false, metas: false }, dispensadas: [], onboarding_em: '2026-01-01' } as unknown as Perfil
      const lancs: Lancamento[] = []
      for (const m of [5, 6, 7, 8, 9, 10]) {
        const mm = String(m).padStart(2, '0')
        if (m !== 9) lancs.push(lanc(`2026-${mm}-10`, 'entrada', 3000, { descricao: 'Freela' }))
        for (let d = 1; d <= 20; d++) lancs.push(lanc(`2026-${mm}-${String(d).padStart(2, '0')}`, 'saida', 100, { descricao: 'Mercado' }))
      }
      const entrada = (ls: Lancamento[]) => analisar({
        hoje: new Date(2026, 10, 15), lancs: ls, compras: [], cartoes: [], faturasPagas: [], contas: [], categorias: [], categoriaDe: () => '',
        dividas: [], saldos: [], pagamentos: [], taxas: {}, meses: [], metas: [], movimentosMeta: [], perfil,
      })
      const a = entrada(lancs)
      igual('os 3 meses fechados entram (setembro é mês sem renda de verdade)', a.mesesAnalisados, 6)
      perto('a renda média conta o zero de setembro: (3000 + 0 + 3000) ÷ 3', a.renda, 2000)
      certo('o Cairo também leu', a.cairo)
      igual('e diz que setembro é renda zero de verdade', a.cairo!.qualidade.meses.find((m) => m.mes === '2026-09')?.renda, 'zero_real')
      // agosto mal lançado: só 2 saídas (o típico é 20) e o freela
      const mal = lancs.filter((l) => !(l.mes === 8 && l.tipo === 'saida' && Number(l.data!.slice(8, 10)) > 2))
      const b = entrada(mal)
      igual('agosto mal lançado fica de fora: sobram setembro e outubro', b.serie.filter((x) => x.comDados && x.mes >= 8).map((x) => x.mes), [9, 10])
      perto('renda média de setembro e outubro', b.renda, 1500)
      // quem tem salário de conta fixa e não lançou: o mês sem entrada fica "não registrado", não vira mês sem renda
      const c = analisar({
        hoje: new Date(2026, 10, 15), lancs, compras: [], cartoes: [], faturasPagas: [], categorias: [], categoriaDe: () => '',
        contas: [conta('Salário', 'entrada', 3000, 10)],
        dividas: [], saldos: [], pagamentos: [], taxas: {}, meses: [], metas: [], movimentosMeta: [], perfil,
      })
      perto('com salário fixo sem baixa em setembro: média de agosto e outubro', c.renda, 3000)
      igual('o conselheiro concorda (mesmo critério)', faltamDadosParaConselhos({ lancs, dividas: [], hoje: new Date(2026, 10, 15) }), false)
    },
  },
  {
    nome: 'cairo: a pessoa responde se o mês está completo, e as médias mudam',
    rodar() {
      const perfil = (marcas: string[]) => ({ nome: 'T', moeda: 'BRL', moedas: [], detalhe: 'detalhado', modulos: { dividas: true, contas: true, cartoes: false, bancos: false, investimentos: false, moedas: false, metas: false }, dispensadas: marcas, onboarding_em: '2026-01-01' } as unknown as Perfil)
      const lancs: Lancamento[] = []
      for (const m of [3, 4, 5, 6, 7, 8, 9, 10]) {
        const mm = String(m).padStart(2, '0')
        lancs.push(lanc(`2026-${mm}-05`, 'entrada', 4000, { descricao: 'Salário' }))
        // outubro: só 5 compras (o normal é 30)
        for (let d = 1; d <= (m === 10 ? 5 : 30); d++) lancs.push(lanc(`2026-${mm}-${String(Math.min(28, d)).padStart(2, '0')}`, 'saida', 50, { descricao: 'Compra' }))
      }
      const rodar = (marcas: string[]) => analisar({
        hoje: new Date(2026, 10, 15), lancs, compras: [], cartoes: [], faturasPagas: [], contas: [], categorias: [], categoriaDe: () => '',
        dividas: [], saldos: [], pagamentos: [], taxas: {}, meses: [], metas: [], movimentosMeta: [], perfil: perfil(marcas),
      })
      const a = rodar([])
      igual('outubro sozinho com poucas saídas: fora das médias, e o Cairo pergunta', [a.serie.find((x) => x.mes === 10)?.comDados, a.cairo!.qualidade.meses.find((m) => m.mes === '2026-10')?.pergunta?.motivo], [false, 'poucas_saidas'])
      perto('gasto médio de agosto e setembro', a.gastos, 1500)
      const b = rodar(['mes-completo:2026-10'])
      igual('"está tudo lançado": outubro entra', b.serie.find((x) => x.mes === 10)?.comDados, true)
      perto('e o gasto médio cai: (1500 + 1500 + 250) ÷ 3', b.gastos, 1083.33, 0.01)
      igual('a pergunta some', b.cairo!.qualidade.meses.find((m) => m.mes === '2026-10')?.pergunta, undefined)
      igual('o conselheiro concorda com a resposta', faltamDadosParaConselhos({ lancs, dividas: [], hoje: new Date(2026, 10, 15), marcas: ['mes-incompleto:2026-09', 'mes-incompleto:2026-08'] }), true)
    },
  },
  {
    nome: 'cairo: empréstimo e devolução marcados para o futuro entram no caixa dos cenários, sem virar renda',
    rodar() {
      const perfil = { nome: 'T', moeda: 'BRL', moedas: [], detalhe: 'detalhado', modulos: { dividas: true, contas: false, cartoes: false, bancos: false, investimentos: false, moedas: false, metas: false }, dispensadas: [], onboarding_em: '2026-01-01' } as unknown as Perfil
      const banco: Divida = { id: 'bc', descricao: 'Banco', sentido: 'devo', valor_parcela: null }
      const ana: Divida = { id: 'an', descricao: 'Ana', sentido: 'me_devem', pessoa: 'Ana', valor_parcela: null }
      const lancs: Lancamento[] = [
        lanc('2026-11-20', 'entrada', 1500, { descricao: 'Empréstimo liberado', divida_id: 'bc' }),
        lanc('2026-11-22', 'saida', 200, { descricao: 'Pix Ana', divida_id: 'an' }),
        lanc('2026-11-25', 'entrada', 100, { descricao: 'Ana devolve', divida_id: 'an' }),
        lanc('2026-11-26', 'entrada', 800, { descricao: 'Freela marcado' }),
      ]
      const a = analisar({
        hoje: new Date(2026, 10, 15), lancs, compras: [], cartoes: [], faturasPagas: [], contas: [], categorias: [], categoriaDe: () => '',
        dividas: [banco, ana], saldos: [], pagamentos: [], taxas: {}, meses: [], metas: [], movimentosMeta: [], perfil,
      })
      const m = a.cairo!.cenarios.gerar(1, 1)[0]
      const de = (d: string) => m.fluxos.find((f) => f.descricao === d)
      igual('empréstimo liberado: crédito recebido', de('Empréstimo liberado')?.natureza, 'credito_recebido')
      igual('pix para a Ana: empréstimo concedido', de('Pix Ana')?.natureza, 'emprestimo_concedido')
      igual('devolução da Ana: recebimento incerto', a.cairo!.cenarios.esperados.find((f) => f.descricao === 'Ana devolve')?.natureza, 'a_receber')
      igual('o freela marcado continua renda', de('Freela marcado')?.natureza, 'renda')
    },
  },
  {
    nome: 'cairo: receber de volta o que você emprestou não é renda',
    rodar() {
      const perfil = { nome: 'T', moeda: 'BRL', moedas: [], detalhe: 'detalhado', modulos: { dividas: true, contas: false, cartoes: false, bancos: false, investimentos: false, moedas: false, metas: false }, dispensadas: [], onboarding_em: '2026-01-01' } as unknown as Perfil
      const joao: Divida = { id: 'jo', descricao: 'João', sentido: 'me_devem', valor_parcela: null }
      const lancs: Lancamento[] = []
      for (const m of [8, 9, 10]) {
        const mm = String(m).padStart(2, '0')
        lancs.push(lanc(`2026-${mm}-05`, 'entrada', 4000, { descricao: 'Salário' }))
        for (let d = 1; d <= 10; d++) lancs.push(lanc(`2026-${mm}-${String(d + 10).padStart(2, '0')}`, 'saida', 200, { descricao: 'Gasto' }))
      }
      lancs.push(lanc('2026-08-20', 'saida', 900, { descricao: 'Pix João', divida_id: 'jo' }))
      lancs.push(lanc('2026-10-20', 'entrada', 900, { descricao: 'Pix João', divida_id: 'jo' }))
      const a = analisar({
        hoje: new Date(2026, 10, 15), lancs, compras: [], cartoes: [], faturasPagas: [], contas: [], categorias: [], categoriaDe: () => '',
        dividas: [joao], saldos: [], pagamentos: [], taxas: {}, meses: [], metas: [], movimentosMeta: [], perfil,
      })
      perto('renda: só o salário (a devolução de 900 fica de fora)', a.renda, 4000)
      perto('gastos: o empréstimo ao João também fica de fora', a.gastos, 2000)
    },
  },
  {
    nome: 'cairo: conferência com a dívida em dia não ensina juros de atraso',
    rodar() {
      // dívida aberta com 3% ao mês do contrato, sem nada atrasado: crescer é o contrato, não o atraso
      const d: Divida = { id: 'ab', descricao: 'Cheque especial', valor_parcela: null, juros_mes: 3 }
      const saldos: SaldoDivida[] = [{ id: 's', divida_id: 'ab', data: '2026-09-01', saldo: 1000 }]
      const s = situacaoDividas([d], saldos, [], 2026, 11, {}, '2026-11-11')[0]
      const conf = (id: string, data: string, antes: number, depois: number, mais: Partial<ConferenciaDivida> = {}): ConferenciaDivida =>
        ({ id, divida_id: 'ab', data, antes, depois, origem: 'conferir', created_at: `${data}T12:00:00Z`, ...mais })
      // com a pista da migração 44: base 0 = nada atrasado
      igual('pista com base 0: não ensina', aprenderJuros(s, calendarioDe(s, '2026-11-11'), [conf('a', '2026-10-01', 1000, 1000, { juros_estimado: 0, base_juros: 0, dias_juros: null }), conf('b', '2026-10-31', 1000, 1030, { juros_estimado: 0, base_juros: 0, dias_juros: 30 })]), null)
      // antiga, sem pista: dívida aberta com juros do contrato e sem parcela atrasada estava em dia
      igual('antiga, dívida aberta em dia: não ensina', aprenderJuros(s, calendarioDe(s, '2026-11-11'), [conf('a', '2026-10-01', 1000, 1000), conf('b', '2026-10-31', 1000, 1030)]), null)
      igual('o regime é "em dia"', regimeDaConferencia(conf('b', '2026-10-31', 1000, 1030), d, calendarioDe(s, '2026-11-11')), 'em_dia')
    },
  },
  {
    nome: 'cairo: a memória do consultor junta dois aparelhos sem perder nada',
    rodar() {
      const passo = (id: string, desde: string, resultado?: 'funcionou' | 'nao') => ({ id, desde, avaliar: 1, base: 100, alvo: 10, titulo: id, ...(resultado ? { resultado } : {}) })
      const pc = { objetivo: 'dividas' as const, objetivoEm: '2026-11-01T10:00:00Z', acompanhados: [passo('corte', '2026-10-01', 'funcionou'), passo('reserva', '2026-11-02')] }
      const cel = { objetivo: 'guardar' as const, objetivoEm: '2026-11-10T10:00:00Z', acompanhados: [passo('corte', '2026-10-01'), passo('reserva', '2026-11-05'), passo('atrasos', '2026-11-06', 'nao')] }
      const j = juntarMemorias(pc, cel)
      igual('o conferido no computador fica; o do celular também', j.acompanhados.map((x) => `${x.id}:${x.resultado ?? 'aberto'}`), ['corte:funcionou', 'reserva:aberto', 'atrasos:nao'])
      igual('o passo aberto nos dois fica uma vez, o mais antigo', j.acompanhados.find((x) => x.id === 'reserva')?.desde, '2026-11-02')
      igual('o objetivo escolhido por último vale', j.objetivo, 'guardar')
      igual('sem nada no banco, fica o do aparelho', juntarMemorias(pc, null), pc)
    },
  },
  // ==================== análise de um período (lib/periodo.ts) ====================
  {
    nome: 'período: renda, gasto na conta e no cartão, dívida paga, empréstimo e caixinha fora das somas',
    rodar() {
      const L = (id: string, tipo: 'entrada' | 'saida', valor: number, data: string, extra: Partial<Lancamento> = {}): Lancamento =>
        ({ id, ano: 2026, mes: Number(data.slice(5, 7)), tipo, descricao: id, valor, data, ...extra })
      const dividas = [
        { id: 'banco', descricao: 'Empréstimo banco', valor_parcela: 300, sentido: 'devo' as const },
        { id: 'joao', descricao: 'João', valor_parcela: null, sentido: 'me_devem' as const },
      ]
      const lancs = [
        L('salario', 'entrada', 3000, '2026-11-05', { categoria_id: 'renda' }),
        L('mercado', 'saida', 400, '2026-11-06', { categoria_id: 'mercado' }),
        L('aluguel', 'saida', 1200, '2026-11-10', { categoria_id: 'casa' }),
        L('parcela', 'saida', 300, '2026-11-12', { divida_id: 'banco' }),
        L('emprestimo', 'entrada', 2000, '2026-11-08', { divida_id: 'banco' }), // dinheiro do banco: não é renda
        L('emprestei', 'saida', 150, '2026-11-09', { divida_id: 'joao' }), // emprestei: não é gasto
        L('devolveu', 'entrada', 50, '2026-11-11', { divida_id: 'joao' }), // voltou: não é renda
        L('caixinha', 'saida', 500, '2026-11-07', { guardado_banco_id: 'nu' }), // guardado: não é gasto
        L('fora', 'saida', 999, '2026-11-20', { categoria_id: 'mercado' }), // depois do período
        L('agendado', 'saida', 80, '2026-11-16', { categoria_id: 'casa' }), // dentro do período, mas depois de hoje
      ]
      // compra de 600 em 3x no dia 7 (parcelas vencem em dez, jan e fev): conta inteira no dia da compra
      const compras = [1, 2, 3].map((n) => L(`tv${n}`, 'saida', 200, n === 1 ? '2026-12-10' : n === 2 ? '2027-01-10' : '2027-02-10', { cartao_id: 'c1', compra_id: 'tv', parcela: n, parcelas: 3, data_compra: '2026-11-07', categoria_id: 'casa' }))
      const cats: Record<string, { id: string; nome: string; cor: string }> = { mercado: { id: 'mercado', nome: 'Mercado', cor: '#0a0' }, casa: { id: 'casa', nome: 'Casa', cor: '#00a' }, renda: { id: 'renda', nome: 'Salário', cor: '#0f0' } }
      const a = analisarPeriodo({
        de: '2026-11-16', ate: '2026-11-05', hoje: '2026-11-14', lancs, compras, dividas: dividas as Divida[],
        saldos: [{ id: 's1', divida_id: 'banco', data: '2026-11-08', saldo: 2400 }],
        categoriaDe: (l) => (l.categoria_id ? cats[l.categoria_id] : undefined),
      })
      igual('em ordem', [a.de, a.ate], ['2026-11-05', '2026-11-16'])
      igual('conta até hoje', [a.ateContado, a.dias, a.diasContados], ['2026-11-14', 12, 10])
      perto('entrou: só o salário', a.entrou, 3000)
      perto('gasto na conta: 400 + 1200 + 300', a.gastouNaConta, 1900)
      perto('no cartão: a compra inteira', a.gastouNoCartao, 600)
      perto('gastou', a.gastou, 2500)
      perto('sobrou', a.resultado, 500)
      perto('pegou emprestado', a.dividas.pegouEmprestado, 2000)
      perto('pagou de dívida', a.dividas.pagou, 300)
      igual('dívida nova', a.dividas.novas.map((d) => [d.nome, d.valor]), [['Empréstimo banco', 2400]])
      perto('emprestou', a.emprestou, 150)
      perto('recebeu de volta', a.recebeuDeVolta, 50)
      perto('guardou', a.guardou, 500)
      igual('agendado', a.agendado, { entra: 0, sai: 80, n: 1 })
      igual('compras', a.compras, { quantas: 1, parceladas: 1, aindaVaiCair: 600 })
      igual('categorias', a.categorias.map((k) => [k.id, k.total]), [['casa', 1800], ['mercado', 400], ['sem', 300]])
      igual('maior gasto', [a.maiorGasto?.descricao, a.maiorGasto?.valor], ['aluguel', 1200])
      igual('dia mais caro: aluguel', a.diaMaisCaro, { data: '2026-11-10', valor: 1200 })
      perto('média por dia (2500 / 10)', a.mediaPorDia, 250)
      igual('dias sem gasto: 10 dias, gasto em 6, 7, 10 e 12', a.diasSemGasto, 6)
      igual('sem comparação: o período não passou inteiro', a.anterior, null)
      // dia a dia: do dia 5 até hoje (14), a compra no cartão no dia da compra, o agendado fora
      igual('série: 10 dias, do primeiro ao último contado', [a.serie.length, a.serie[0].data, a.serie[9].data], [10, '2026-11-05', '2026-11-14'])
      igual('série: entrou só o salário, no dia 5', a.serie.filter((d) => d.entrou).map((d) => [d.data, d.entrou]), [['2026-11-05', 3000]])
      igual('série: gastos de cada dia', a.serie.filter((d) => d.gastou).map((d) => [d.data, d.gastou]), [['2026-11-06', 400], ['2026-11-07', 600], ['2026-11-10', 1200], ['2026-11-12', 300]])
      perto('série: a soma dos dias é o gasto', a.serie.reduce((x, d) => x + d.gastou, 0), a.gastou)
    },
  },
  {
    nome: 'período: compara com os mesmos dias logo antes, se estiverem carregados',
    rodar() {
      const L = (id: string, tipo: 'entrada' | 'saida', valor: number, data: string): Lancamento => ({ id, ano: 2026, mes: Number(data.slice(5, 7)), tipo, descricao: id, valor, data })
      const lancs = [L('a', 'saida', 100, '2026-11-01'), L('b', 'saida', 300, '2026-11-08'), L('c', 'entrada', 1000, '2026-11-09'), L('d', 'saida', 50, '2026-10-31')]
      const base = { lancs, compras: [], dividas: [], saldos: [], hoje: '2026-11-14', categoriaDe: () => undefined }
      const a = analisarPeriodo({ ...base, de: '2026-11-08', ate: '2026-11-14' })
      igual('7 dias antes', [a.anterior?.de, a.anterior?.ate], ['2026-11-01', '2026-11-07'])
      perto('gastou antes', a.anterior?.gastou, 100)
      perto('guardou da renda (700 de 1000)', a.guardouDaRenda, 0.7)
      igual('fora do carregado: sem comparação', analisarPeriodo({ ...base, de: '2026-11-08', ate: '2026-11-14', cobertoDesde: '2026-11-05' }).anterior, null)
      const futuro = analisarPeriodo({ ...base, de: '2026-11-20', ate: '2026-11-25' })
      igual('período todo no futuro: nada contado', [futuro.ateContado, futuro.gastou, futuro.diasContados, futuro.serie.length], [null, 0, 0, 0])
    },
  },
  {
    nome: 'período: tamanho, movimentos, o normal, dia da semana, pequenos e repetidos',
    rodar() {
      const L = (id: string, tipo: 'entrada' | 'saida', valor: number, data: string, extra: Partial<Lancamento> = {}): Lancamento =>
        ({ id, ano: 2026, mes: Number(data.slice(5, 7)), tipo, descricao: id, valor, data, ...extra })
      igual('tamanho: 3 curto, 7 curto, 8 médio, 45 médio, 46 longo', [3, 7, 8, 45, 46].map(tamanhoDoPeriodo), ['curto', 'curto', 'medio', 'medio', 'longo'])
      igual('a descrição sem acento, número e pontuação', chaveDaDescricao('Café  Pão-de-Açúcar #12'), 'cafe pao de acucar')
      // o normal: de 1/8 a 31/10 (92 dias antes do período, ficam 90), 9 de mercado a cada 3 dias = 270 + 900 de salário
      const antes: Lancamento[] = []
      for (let d = 0; d < 90; d += 3) {
        const dia = new Date(2026, 9, 31 - d, 12)
        antes.push(L(`m${d}`, 'saida', 9, `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`, { categoria_id: 'mercado' }))
      }
      antes.push(L('salario-out', 'entrada', 900, '2026-10-05'))
      const no = [
        L('Café', 'saida', 6, '2026-11-01', { categoria_id: 'mercado' }), // domingo
        L('café 2', 'saida', 7, '2026-11-02', { categoria_id: 'mercado' }),
        L('Aluguel', 'saida', 1000, '2026-11-02', { categoria_id: 'casa' }),
        L('salario', 'entrada', 3000, '2026-11-03'),
      ]
      const compra = L('cel1', 'saida', 100, '2026-12-10', { cartao_id: 'c', compra_id: 'cel', parcela: 1, parcelas: 2, data_compra: '2026-11-03', descricao: 'Celular' })
      const cats: Record<string, { id: string; nome: string; cor: string }> = { mercado: { id: 'mercado', nome: 'Mercado', cor: '#0a0' }, casa: { id: 'casa', nome: 'Casa', cor: '#00a' } }
      const a = analisarPeriodo({
        de: '2026-11-01', ate: '2026-11-03', hoje: '2026-11-20', lancs: [...antes, ...no], compras: [compra, { ...compra, id: 'cel2', parcela: 2, data: '2027-01-10' }],
        dividas: [], saldos: [], categoriaDe: (l) => (l.categoria_id ? cats[l.categoria_id] : undefined), cobertoDesde: '2026-08-03',
      })
      igual('3 dias: curto', a.tamanho, 'curto')
      igual('movimentos por data, o maior primeiro no dia', a.movimentos.map((m) => [m.data, m.descricao, m.valor, m.sentido]), [
        ['2026-11-01', 'Café', 6, 'gastou'], ['2026-11-02', 'Aluguel', 1000, 'gastou'], ['2026-11-02', 'café 2', 7, 'gastou'],
        ['2026-11-03', 'salario', 3000, 'entrou'], ['2026-11-03', 'Celular', 200, 'gastou'],
      ])
      igual('a compra no cartão: inteira, com as parcelas', [a.movimentos[4].noCartao, a.movimentos[4].parcelas], [true, 2])
      igual('o normal: do que está carregado (3/8) até a véspera', [a.normal?.de, a.normal?.ate, a.normal?.dias], ['2026-08-03', '2026-10-31', 90])
      perto('o normal: 270 de mercado em 90 dias = 3 por dia', a.normal?.gastoPorDia, 3)
      perto('o normal: 900 de renda em 90 dias', a.normal?.entrouPorDia, 10)
      perto('o normal de mercado por dia', a.normal?.categoriaPorDia.mercado, 3)
      igual('domingo (1/11), segunda (2/11), terça (3/11)', [a.semana[0], a.semana[1], a.semana[2]], [{ gastou: 6, dias: 1 }, { gastou: 1007, dias: 1 }, { gastou: 200, dias: 1 }])
      igual('pequenos: os dois cafés', a.pequenos, { n: 2, total: 13 })
      igual('repetidos: "Café" e "café 2" são a mesma coisa', a.repetidos, [{ descricao: 'Café', n: 2, total: 13 }])
      igual('sem dados antes: sem normal', analisarPeriodo({ de: '2026-11-01', ate: '2026-11-03', hoje: '2026-11-20', lancs: no, compras: [], dividas: [], saldos: [], categoriaDe: () => undefined, cobertoDesde: '2026-10-20' }).normal, null)
    },
  },
  {
    nome: 'período: contas fixas (uma vez por mês) ficam fora do normal e do que se repete',
    rodar() {
      const L = (id: string, valor: number, data: string, descricao: string, categoria_id: string): Lancamento =>
        ({ id, ano: 2026, mes: Number(data.slice(5, 7)), tipo: 'saida', descricao, valor, data, categoria_id })
      const lancs = [
        // aluguel: um por mês (agosto, setembro, outubro e no período) → fixa
        L('a8', 1500, '2026-08-05', 'Aluguel', 'casa'), L('a9', 1500, '2026-09-05', 'Aluguel', 'casa'), L('a10', 1500, '2026-10-05', 'Aluguel', 'casa'),
        L('a11', 1500, '2026-11-05', 'Aluguel', 'casa'),
        // mercado: toda semana → não é fixa
        ...Array.from({ length: 14 }, (_, i) => { const d = new Date(2026, 7, 6 + i * 7, 12); return L(`m${i}`, 90, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, 'Mercado', 'mercado') }),
        L('m-no', 120, '2026-11-06', 'Mercado', 'mercado'), L('m-no2', 60, '2026-11-07', 'Mercado', 'mercado'),
      ]
      const cats: Record<string, { id: string; nome: string; cor: string }> = { casa: { id: 'casa', nome: 'Casa', cor: '#00a' }, mercado: { id: 'mercado', nome: 'Mercado', cor: '#0a0' } }
      const a = analisarPeriodo({ de: '2026-11-05', ate: '2026-11-07', hoje: '2026-11-20', lancs, compras: [], dividas: [], saldos: [],
        categoriaDe: (l) => (l.categoria_id ? cats[l.categoria_id] : undefined), cobertoDesde: '2026-08-01' })
      // o mercado da semana também cai no dia 5 (6/8 + 13 semanas)
      igual('o aluguel é fixo; o mercado não', a.movimentos.map((m) => [m.descricao, m.fixa]), [['Aluguel', true], ['Mercado', false], ['Mercado', false], ['Mercado', false]])
      perto('gasto sem as fixas: só o mercado', a.gastouVariavel, 270)
      igual('o que se repete: só o mercado', a.repetidos.map((r) => r.descricao), ['Mercado'])
      // o normal vai de 7/8 a 4/11 (90 dias): 12 mercados de 90
      perto('o normal sem as fixas: o mercado por dia', a.normal?.variavelPorDia, 12)
      perto('o normal com as fixas: mais o aluguel de setembro e outubro', a.normal?.gastoPorDia, (1080 + 3000) / 90)
      perto('o normal de casa sem as fixas: nada', a.normal?.categoriaVariavelPorDia.casa ?? 0, 0)
    },
  },
  {
    nome: 'período: compra que outra pessoa paga não é gasto seu',
    rodar() {
      const c = (id: string, pago_por?: string): Lancamento => ({ id, ano: 2026, mes: 12, tipo: 'saida', descricao: id, valor: 90, data: '2026-12-10', cartao_id: 'c', data_compra: '2026-11-03', pago_por })
      const a = analisarPeriodo({ de: '2026-11-01', ate: '2026-11-10', hoje: '2026-11-14', lancs: [], compras: [c('minha'), c('da-mae', 'Mãe')], dividas: [], saldos: [], categoriaDe: () => undefined })
      perto('só a minha', a.gastouNoCartao, 90)
      igual('uma compra', a.compras.quantas, 1)
    },
  },
  // ==================== a jornada (lib/trajetoria.ts e lib/jornada.ts) ====================
  {
    nome: 'jornada: o ponto de mudança acha o mês em que o patamar mudou, e ignora um mês fora da curva',
    rodar() {
      const m = pontoDeMudanca([30, 28, 33, 31, 29, 30, 62, 66, 64, 70])
      igual('a virada é o 7º ponto', m?.k, 6)
      certo('para cima', (m?.diferenca ?? 0) > 25)
      igual('um mês bom no meio de meses ruins não é virada', pontoDeMudanca([30, 28, 33, 80, 29, 30, 31, 29]), null)
      igual('oscilação pequena não é virada', pontoDeMudanca([50, 55, 48, 52, 57, 51, 49, 54]), null)
      igual('pouca história: nada', pontoDeMudanca([20, 80, 80]), null)
    },
  },
  {
    nome: 'jornada: quem estava afundado em dívidas, passou a ganhar mais, pagou e guardou está em "A virada"',
    rodar() {
      const r = pessoaDaVirada()
      const a = r.a
      igual('o capítulo', a.capitulo.id, 'virada')
      certo('veio de um capítulo difícil', ['tempestade', 'reconstrucao', 'alerta'].includes(a.capitulo.transicao?.de ?? ''))
      igual('a virada foi em setembro', [a.capitulo.transicao?.em.ano, a.capitulo.transicao?.em.mes], [2026, 9])
      igual('e é recente', a.capitulo.transicao?.recente, true)
      const j = jornadaDe(a)
      certo('o fôlego subiu bastante', j.transicao!.folegoDepois - j.transicao!.folegoAntes >= 15)
      const ids = j.conquistas.map((c) => c.id)
      certo(`a dívida que caiu é conquista (${ids})`, ids.includes('divida-caiu'))
      certo(`as quitadas também (${ids})`, ids.includes('quitou'))
      igual('quitou o cheque especial', [...new Set(a.trajetoria.flatMap((m) => m.quitou))], ['Cheque especial'])
      certo(`guardou (${ids})`, ids.includes('guardou') || ids.includes('guardado'))
      const sobra = j.antesEAgora?.find((x) => x.id === 'sobra')
      certo('antes × agora: a sobra virou positiva', sobra && sobra.antes < 0 && sobra.agora > 0)
      certo('o mês que vem fecha no azul', (j.proximoMes?.sobra ?? -1) > 0)
      certo('com a faixa entre um mês puxado e um bom', j.proximoMes?.faixa && j.proximoMes.faixa[0] <= j.proximoMes.sobra && j.proximoMes.faixa[1] >= j.proximoMes.sobra)
      certo('6 meses de projeção', j.seisMeses?.pontos.length === 6)
      certo('a dívida cai mês a mês na projeção', j.seisMeses!.pontos.every((p, i, xs) => i === 0 || (p.divida ?? 0) <= (xs[i - 1].divida ?? 0)))
      certo('e o ritmo é o de depois da virada', j.seisMeses?.base.desdeAVirada)
      certo('o mês sem dívidas aparece', j.seisMeses?.semDividasEm)
      certo('a história tem dois capítulos ou mais', j.historia.length >= 2 && j.numero >= 2)
      const r1 = roteiroDe(j, { objetivo: null, temPlanejamento: false, nivel: 'equilibrado' })
      igual('a tela começa pelo que ela fez', r1.slice(0, 3), ['abertura', 'conquistas', 'antes-agora'])
      certo('sem planejamento salvo, o bloco do plano do mês não entra', !r1.includes('planejamento'))
      const r2 = roteiroDe(j, { objetivo: 'fechar-mes', temPlanejamento: true, nivel: 'simples' })
      igual('o objetivo puxa o mês que vem para cima, sem passar o começo do capítulo', r2.slice(0, 3), ['abertura', 'conquistas', 'proximo-mes'])
      certo('no simples, sem a história', !r2.includes('historia'))
    },
  },
  {
    nome: 'jornada: dívida crescendo, atraso e mês no vermelho é "Apagando incêndios"',
    rodar() {
      const lancs: Lancamento[] = []
      const pagamentos: Pagamento[] = []
      for (let k = 0; k < 12; k++) {
        const { ano, mes } = mesDaJanela(k)
        const mm = `${ano}-${String(mes).padStart(2, '0')}`
        lancs.push(lanc(`${mm}-05`, 'entrada', 3000, { descricao: 'Salário' }))
        for (let d = 1; d <= 20; d++) lancs.push(lanc(`${mm}-${String(d + 5).padStart(2, '0')}`, 'saida', 160, { descricao: 'Mercado' }))
        // a cada 3 meses pega mais dinheiro emprestado
        if (k % 3 === 2) { const l = lanc(`${mm}-20`, 'entrada', 800, { descricao: 'Empréstimo', divida_id: 'emp' }); lancs.push(l); pagamentos.push({ id: l.id, divida_id: 'emp', data: l.data, valor: 800, tipo: 'entrada' }) }
      }
      const emp: Divida = { id: 'emp', descricao: 'Empréstimo', sentido: 'devo', valor_parcela: 400, total_parcelas: 20, inicio: '2025-12-10', juros_mes: 6 }
      const a = analisarJornada({ lancs, pagamentos, dividas: [emp], saldos: [{ id: 's1', divida_id: 'emp', data: '2025-12-01', saldo: 8000 }] })
      igual('o capítulo', a.capitulo.id, 'tempestade')
      const j = jornadaDe(a)
      certo('o Kairo começa pelo problema', j.narrativa.length >= 2)
      const r = roteiroDe(j, { objetivo: null, temPlanejamento: true, nivel: 'equilibrado' })
      igual('a tela começa pelo que não pode esperar', r.slice(0, 4), ['abertura', 'planejamento', 'agora', 'passo'])
      // de cara, só o que importa; o resto em "Ver mais do Kairo"
      const { frente, depois } = frenteDoRoteiro(r, { nivel: 'equilibrado', urgente: true })
      igual('com algo urgente, o passo sobe para logo depois da abertura', frente.slice(0, 2), ['abertura', 'passo'])
      igual('e de cara ficam a abertura, o passo e mais 4', frente.length, 6)
      certo('perfil, objetivo e jeito de falar nunca de cara', ['perfil', 'objetivo', 'firmeza'].every((s) => depois.includes(s as never) || !r.includes(s as never)) && !frente.some((s) => ['perfil', 'objetivo', 'firmeza'].includes(s)))
      certo('nada se perde: frente + depois = o roteiro inteiro, cada um uma vez', frente.length + depois.length === r.length && r.every((s) => frente.includes(s) !== depois.includes(s)))
      certo('a ordem do roteiro continua nos dois lados', depois.every((s, i) => i === 0 || r.indexOf(s) > r.indexOf(depois[i - 1])))
      igual('no simples, 3 depois da abertura (sem urgência)', frenteDoRoteiro(r, { nivel: 'simples', urgente: false }).frente.length, 4)
      igual('no detalhado, 6', frenteDoRoteiro(r, { nivel: 'detalhado', urgente: false }).frente.length, 7)
      const comPergunta = frenteDoRoteiro(['abertura', 'pergunta', 'agora', 'passo', 'proximo-mes', 'seis-meses', 'historia', 'faixas'], { nivel: 'simples', urgente: false })
      igual('a pergunta do mês não conta no limite', comPergunta.frente, ['abertura', 'pergunta', 'agora', 'passo', 'proximo-mes'])
      certo('o próximo capítulo diz o que falta', j.proximo && j.proximo.falta.length > 0)
    },
  },
  {
    nome: 'jornada: quem ia bem e passou a gastar mais do que ganha está "Ajustando a rota"',
    rodar() {
      const lancs: Lancamento[] = []
      for (let k = 0; k < 12; k++) {
        const { ano, mes } = mesDaJanela(k)
        const mm = `${ano}-${String(mes).padStart(2, '0')}`
        lancs.push(lanc(`${mm}-05`, 'entrada', 5000, { descricao: 'Salário' }))
        // até agosto gasta 3.800; de setembro em diante, 5.600
        const gasto = k >= 9 ? 280 : 190
        for (let d = 1; d <= 20; d++) lancs.push(lanc(`${mm}-${String(d + 5).padStart(2, '0')}`, 'saida', gasto, { descricao: 'Compras' }))
      }
      const a = analisarJornada({ lancs })
      igual('o capítulo', a.capitulo.id, 'alerta')
      igual('caiu em setembro', [a.capitulo.transicao?.em.mes, a.capitulo.transicao?.recente], [9, true])
      const j = jornadaDe(a)
      certo('o fôlego caiu', j.transicao!.folegoDepois < j.transicao!.folegoAntes)
      certo('a tela mostra o antes × agora logo depois da abertura', roteiroDe(j, { objetivo: null, temPlanejamento: false, nivel: 'equilibrado' })[1] === 'antes-agora')
    },
  },
  {
    nome: 'jornada: cadastrar hoje uma dívida antiga não vira "dívida nova" nem queda de fôlego',
    rodar() {
      const lancs: Lancamento[] = []
      for (let k = 0; k < 12; k++) {
        const { ano, mes } = mesDaJanela(k)
        const mm = `${ano}-${String(mes).padStart(2, '0')}`
        lancs.push(lanc(`${mm}-05`, 'entrada', 5000, { descricao: 'Salário' }))
        for (let d = 1; d <= 20; d++) lancs.push(lanc(`${mm}-${String(d + 5).padStart(2, '0')}`, 'saida', 180, { descricao: 'Compras' }))
      }
      // financiamento de 24 × 500 que já vinha de antes, cadastrado em novembro de 2026 com o que falta (4.000); paga a de novembro
      const fin: Divida = { id: 'fin', descricao: 'Financiamento', sentido: 'devo', valor_parcela: 500, total_parcelas: 24, inicio: '2026-11-10' }
      const parcela = lanc('2026-11-10', 'saida', 500, { descricao: 'Parcela do financiamento', divida_id: 'fin' })
      lancs.push(parcela)
      const a = analisarJornada({ lancs, dividas: [fin], saldos: [{ id: 's1', divida_id: 'fin', data: '2026-11-05', saldo: 4000 }], pagamentos: [{ id: parcela.id, divida_id: 'fin', data: parcela.data, valor: 500, tipo: 'saida' }] })
      const nov = a.trajetoria.find((m) => m.ano === 2026 && m.mes === 11)!
      perto('novembro não teve dívida nova', nov.dividaNova, 0)
      perto('e antes do cadastro ela já valia o primeiro saldo', a.trajetoria.find((m) => m.ano === 2026 && m.mes === 3)!.divida, 4000)
      certo(`o capítulo não é "Ajustando a rota" (${a.capitulo.id})`, a.capitulo.id !== 'alerta' && a.capitulo.id !== 'tempestade')
      igual('nem mudança de fase', a.capitulo.transicao, null)
    },
  },
  {
    nome: 'jornada: o "O que mudou" conta o capítulo novo primeiro',
    rodar() {
      const a = pessoaDaVirada().a
      const depois = retratoDe(a)
      const antes = { ...depois, capitulo: 'tempestade' as const }
      const lista = compararRetratos(antes, depois)
      certo(`a primeira mudança é o capítulo (${lista[0]?.texto})`, /Capítulo novo/.test(lista[0]?.texto ?? '') && /A virada/.test(lista[0].texto) && lista[0].tom === 'bom')
      igual('retrato antigo (sem capítulo) não inventa mudança', compararRetratos({ ...depois, capitulo: undefined }, depois).some((m) => /Capítulo novo/.test(m.texto)), false)
    },
  },
  {
    nome: 'jornada: o Kairo conta a fase nova em qualquer tela e comemora',
    rodar() {
      const a = pessoaDaVirada().a
      const todas = falasDoKairo(a, [])
      const fase = todas.find((f) => f.id === 'sinal:fase-nova')
      certo(`a fala existe e leva ao Consultor (${fase?.titulo})`, Boolean(fase) && fase!.destino === 'analise' && /A virada/.test(fase!.titulo) && fase!.tom === 'bom')
      certo('fixa até a pessoa ver: primeira do que vem de outra tela, e na Início', falasDaTela('dividas', todas).deOutras[0]?.id === 'sinal:fase-nova' && falasDaTela('inicio', todas).daqui[0]?.id === 'sinal:fase-nova')
      const vista = falasDoKairo(a, [], [`fase-vista:virada:${String(a.capitulo.transicao!.em.ano)}-${String(a.capitulo.transicao!.em.mes).padStart(2, '0')}`]).find((f) => f.id === 'sinal:fase-nova')
      certo('depois de vista no Consultor, deixa de ser fixa (mas continua entre as falas)', Boolean(vista) && !vista!.fixa)
      igual('o humor: com uma parcela atrasada, a preocupação vem antes', humorDe(a, todas), a.atrasoTotal > 0 ? 'preocupado' : 'comemorando')
      igual('o humor: em dia, ele comemora', humorDe({ ...a, atrasoTotal: 0 }, todas.filter((f) => f.tom !== 'urgente')), 'comemorando')
      const semFase = { ...a, capitulo: { ...a.capitulo, transicao: null } }
      igual('sem mudança recente, sem a fala', falasDoKairo(semFase, []).some((f) => f.id === 'sinal:fase-nova'), false)
    },
  },
  {
    nome: 'jornada: com um mês só lançado, "Primeiros passos" e sem projeções',
    rodar() {
      const lancs: Lancamento[] = [lanc('2026-11-05', 'entrada', 3000, { descricao: 'Salário' }), lanc('2026-11-10', 'saida', 900, { descricao: 'Aluguel' })]
      const a = analisarJornada({ lancs })
      igual('o capítulo', a.capitulo.id, 'primeiros-passos')
      const j = jornadaDe(a)
      igual('sem projeções', [j.proximoMes, j.seisMeses], [null, null])
      certo('o próximo passo é lançar mais meses', j.proximo?.capitulo === 'cruzeiro')
      certo('a curva existe, mas é curta', curvaDe(a).filter((p) => p.folego !== null).length <= 2)
    },
  },

  {
    nome: 'guardado: guardar sai da conta, resgatar volta para ela, e nenhum dos dois é entrada nem saída',
    rodar() {
      const guardar = lanc('2026-11-10', 'saida', 200, { banco_id: 'b1', guardado_banco_id: 'b1', guardado_tipo: 'caixinha', guardado_saldo: true })
      const resgatar = lanc('2026-11-12', 'entrada', 50, { banco_id: 'b1', guardado_banco_id: 'b1', guardado_tipo: 'caixinha', guardado_saldo: true })
      igual('guardar: caixinha +200, conta −200', efeitosNoSaldo(guardar), [{ banco: 'b1', tipo: 'caixinha', delta: 200 }, { banco: 'b1', tipo: 'cc', delta: -200 }])
      igual('resgatar: caixinha −50, conta +50', efeitosNoSaldo(resgatar), [{ banco: 'b1', tipo: 'caixinha', delta: -50 }, { banco: 'b1', tipo: 'cc', delta: 50 }])
      igual('sem conta de origem: só a caixinha muda', efeitosNoSaldo({ ...guardar, banco_id: null }), [{ banco: 'b1', tipo: 'caixinha', delta: 200 }])
      igual('quem é quem', [ehGuardou(guardar), ehResgatou(guardar), ehGuardou(resgatar), ehResgatou(resgatar)], [true, false, false, true])
      const meses: Mes[] = [{ ano: 2026, mes: 11, investimentos: 0, moedas: {}, meta_usd: 0, caixa: { b1: { cc: 1000, caixinha: 300 } } }]
      const um = ajustarMesesComEfeitos(meses, [{ ano: 2026, mes: 11, efeitos: [...efeitosNoSaldo(guardar), ...efeitosNoSaldo(resgatar)] }], HOJE)
      igual('os dois juntos', um.meses[0].caixa.b1, { cc: 850, caixinha: 450 })
      // a revisão do período: guardou 200, resgatou 50 → guardou 150 no mês
      const p = analisarPeriodo({
        lancs: [lanc('2026-11-05', 'entrada', 3000, { descricao: 'Salário' }), guardar, resgatar], compras: [], dividas: [], saldos: [],
        de: '2026-11-01', ate: '2026-11-30', hoje: '2026-11-14', categoriaDe: () => undefined,
      })
      perto('a entrada do mês é só o salário', p.entrou, 3000)
      perto('guardou 200 e tirou 50: guardou 150', p.guardou, 150)
      perto('e nada disso foi gasto', p.gastou, 0)
    },
  },
  {
    nome: 'guardado: caixinhas criadas pela pessoa contam como qualquer lugar do banco',
    rodar() {
      const id = novoIdDeCaixinha(Date.UTC(2026, 11, 19))
      certo('id novo é válido', ehLugar(id) && /^cx-[a-z0-9]{1,16}$/.test(id))
      certo('nome qualquer não vira lugar', !ehLugar('cx-') && !ehLugar('outra') && !ehLugar('cx-ABC'))
      igual('configuração da caixinha criada fica, mesmo vazia; chave estranha sai',
        normCofres({ 'cx-a1': { nome: 'Viagem', rende: 'cdi', taxa: 100 }, 'cx-b2': {}, 'cx-ABC': { nome: 'x' }, outra: { nome: 'y' } }),
        { 'cx-a1': { nome: 'Viagem', rende: 'cdi', taxa: 100 }, 'cx-b2': {} })
      const banco = { id: 'nu', nome: 'Nubank', cor: '#000', ordem: 0, cofres: { 'cx-b2': { nome: 'Pedido de namoro' }, 'cx-a1': { nome: 'Viagem' } } } as Banco
      igual('lugares: os três de sempre e as criadas pela ordem de criação', lugaresDoBanco(banco), ['cc', 'caixinha', 'reserva', 'cx-a1', 'cx-b2'])
      igual('caixinha apagada com saldo continua; zerada some', lugaresDoBanco({ cofres: null }, { cc: 10, 'cx-z9': 5, 'cx-y8': 0 }), ['cc', 'caixinha', 'reserva', 'cx-z9'])
      const caixa = { nu: { cc: 100, caixinha: 50, 'cx-a1': 400.05, 'cx-b2': 119.96 } }
      perto('o banco soma as criadas', caixaDoBanco(caixa, 'nu'), 670.01)
      perto('e o total também', somaCaixa(caixa), 670.01)
      certo('só a caixinha criada já conta como informado', caixaTemValor({ nu: { 'cx-a1': 0 } }))
      igual('guardar na criada mexe nela e na conta', efeitosNoSaldo({ tipo: 'saida', valor: 30, banco_id: 'it', guardado_banco_id: 'nu', guardado_tipo: 'cx-a1', guardado_saldo: true }),
        [{ banco: 'nu', tipo: 'cx-a1', delta: 30 }, { banco: 'it', tipo: 'cc', delta: -30 }])
      igual('o nome da caixinha na descrição escolhe ela', guardadoPelaDescricao('Guardei no Nubank (viagem)', [banco])?.tipo, 'cx-a1')
      igual('sem o nome, a caixinha de sempre', guardadoPelaDescricao('Guardei no Nubank', [banco])?.tipo, 'caixinha')
      const g = lerGuardados({ bancos: [banco], caixa, mes: '2026-12', lancs: [] }, '2026-12-19', 'BRL')
      igual('o Cairo recebe as criadas', g.lugares.map((l) => l.tipo), ['cc', 'caixinha', 'cx-a1', 'cx-b2'])
    },
  },
  {
    nome: 'guardado: caixinha aprende com as conferências, sabe o que o cartão segura e lê a taxa informada',
    rodar() {
      igual('configuração estranha some', normCofres({ caixinha: { rende: 'xyz', taxa: -1, resgate: 'parte', preso: 10.005, leituras: [['2026-11-01', 100], ['ruim', 1]] }, outra: {} }),
        { caixinha: { resgate: 'parte', preso: 10.01, leituras: [['2026-11-01', 100]] } })
      let c = comLeitura(undefined, '2026-11-01', 1000, 1)
      c = comLeitura(c, '2026-11-10', 1010, 2)
      c = comLeitura(c, '2026-11-10', 1012, 3)
      igual('uma conferência por dia (a última vale)', c.leituras, [['2026-11-01', 1000, 1], ['2026-11-10', 1012, 3]])
      igual('o rendimento conta até a última conferência', c.rendimentoAte, '2026-11-10')
      igual('apagar a última volta o "até" para a anterior', semLeitura(c, '2026-11-10').rendimentoAte, '2026-11-01')
      perto('1% ao mês informado vira ≈ 0,0332% ao dia', (taxaInformada({ rende: 'mes', taxa: 1 }) as { taxaDia: number }).taxaDia, 0.000332, 0.000001)
      perto('e volta a 1% ao mês', diaParaMes((taxaInformada({ rende: 'mes', taxa: 1 }) as { taxaDia: number }).taxaDia), 0.01, 1e-9)
      igual('"% do CDI" sem o CDI baixado: não dá para saber agora', taxaInformada({ rende: 'cdi', taxa: 100 }), null)
      igual('"não rende"', taxaInformada({ rende: 'nao' }), 'nao')
      // movimentos: guardou, resgatou e pagou a fatura com o cofrinho
      const lancs = [
        lanc('2026-11-03', 'saida', 100, { banco_id: 'b2', guardado_banco_id: 'b1', guardado_tipo: 'caixinha', guardado_saldo: true }),
        lanc('2026-11-05', 'entrada', 30, { banco_id: 'b1', guardado_banco_id: 'b1', guardado_tipo: 'caixinha', guardado_saldo: true }),
        lanc('2026-11-06', 'saida', 500, { banco_id: 'b1', guardado_banco_id: 'b1', guardado_tipo: 'caixinha', guardado_saldo: false }),
      ]
      const pagas = [{ id: 'f1', cartao_id: 'pp', ano: 2026, mes: 11, valor: 40, pago_em: '2026-11-07', banco_id: 'b1', da_caixinha: true, saldo_mexido: true }]
      igual('na caixinha', movimentosDoLugar('b1', 'caixinha', lancs, { pagas }).map((m) => [m.dia, m.valor, m.origem]),
        [['2026-11-03', 100, 'guardou'], ['2026-11-05', -30, 'resgatou'], ['2026-11-07', -40, 'fatura']])
      igual('na conta de onde saiu', movimentosDoLugar('b2', 'cc', lancs).map((m) => m.valor), [-100])
      // o PicPay: limite aprovado de 1.000, usando 1.300 → o cofrinho segura 300
      perto('o cofrinho segura o que passa do limite aprovado', segurandoPeloCartao(PICPAY, 1300), 300)
      perto('dentro do limite aprovado, não segura nada', segurandoPeloCartao(PICPAY, 800), 0)
      // a leitura completa: caixinha de 1.000 com 300 segurados pelo cartão, 1% ao mês
      const g = lerGuardados({
        bancos: [{ id: 'b1', nome: 'PicPay', cor: '#0f0', ordem: 0, cofres: { caixinha: { rende: 'mes', taxa: 1 } } }],
        caixa: { b1: { cc: 200, caixinha: 1000 } }, mes: '2026-11', lancs: [], cartoes: [PICPAY], usadoDoCartao: () => 1300,
      }, '2026-11-14', 'BRL')
      perto('livre: conta 200 + caixinha 700', g.livre.centavos / 100, 900)
      perto('preso pelo cartão', g.preso.centavos / 100, 300)
      const v = vistaDoLugar(g.lugares.find((l) => l.tipo === 'caixinha')!, { rende: 'mes', taxa: 1, rendimentoAte: '2026-11-04' }, '2026-11-14')
      perto('rende uns 10 no mês', v.rendeNoMes, 10, 0.02)
      perto('rendeu uns 3,32 em 10 dias desde a última conferência', v.rendeuDesde?.valor, 3.32, 0.02)
    },
  },
  {
    nome: 'guardado: a reserva não conta o que a pessoa disse que está preso',
    rodar() {
      const lancs: Lancamento[] = ['09', '10', '11'].flatMap((m) => [lanc(`2026-${m}-05`, 'entrada', 3000, { descricao: 'Salário' }), lanc(`2026-${m}-10`, 'saida', 1000, { descricao: 'Aluguel' })])
      const meses: Mes[] = [{ ano: 2026, mes: 11, investimentos: 0, moedas: {}, meta_usd: 0, caixa: { b1: { cc: 0, caixinha: 3000, reserva: 2000 } } }]
      const banco = { id: 'b1', nome: 'Itaú', cor: '#f60', ordem: 0 }
      const livre = analisarJornada({ lancs, meses, bancos: [banco] })
      const preso = analisarJornada({ lancs, meses, bancos: [{ ...banco, cofres: { reserva: { resgate: 'preso' as const } } }] })
      perto('com tudo livre, conta 5.000', livre.reserva?.tem ?? null, 5000)
      perto('com a reserva presa, só a caixinha', preso.reserva?.tem ?? null, 3000)
      igual('o Cairo leu a conta, a caixinha e a reserva', preso.cairo?.guardado?.lugares.map((l) => l.tipo), ['cc', 'caixinha', 'reserva'])
    },
  },
]

// ---------- pessoas da jornada ----------
const HOJE_DA_JORNADA = new Date(2026, 11, 11) // 11 de dezembro de 2026: a janela vai de dezembro de 2025 a novembro de 2026
/** O k-ésimo mês fechado da janela (0 = dezembro de 2025). */
const mesDaJanela = (k: number) => ({ ano: k === 0 ? 2025 : 2026, mes: k === 0 ? 12 : k })
function analisarJornada(o: { lancs: Lancamento[]; dividas?: Divida[]; saldos?: SaldoDivida[]; pagamentos?: Pagamento[]; bancos?: boolean | Banco[]; meses?: Mes[] }) {
  const perfil = { nome: 'T', moeda: 'BRL', moedas: [], detalhe: 'equilibrado', modulos: { dividas: true, contas: false, cartoes: false, bancos: Boolean(o.bancos), investimentos: false, moedas: false, metas: false }, dispensadas: [], onboarding_em: '2025-11-01' } as unknown as Perfil
  return analisar({
    hoje: HOJE_DA_JORNADA, lancs: o.lancs, compras: [], cartoes: [], faturasPagas: [], contas: [], categorias: [], categoriaDe: () => '',
    dividas: o.dividas ?? [], saldos: o.saldos ?? [], pagamentos: o.pagamentos ?? [], taxas: {}, meses: o.meses ?? [], metas: [], movimentosMeta: [], perfil,
    ...(Array.isArray(o.bancos) ? { bancos: o.bancos } : {}),
  })
}
/**
 * A pessoa do pedido do dono: até agosto, muitas dívidas, gastando mais do que ganhava e pegando mais emprestado. Em
 * setembro começou a entrar mais dinheiro: pagou o cheque especial e o empréstimo, passou a guardar todo mês e ficou com
 * pouca dívida (o cartão renegociado).
 */
function pessoaDaVirada() {
  const lancs: Lancamento[] = []
  const pagamentos: Pagamento[] = []
  const pagar = (data: string, valor: number, divida: string, descricao: string) => {
    const l = lanc(data, 'saida', valor, { descricao, divida_id: divida })
    lancs.push(l)
    pagamentos.push({ id: l.id, divida_id: divida, data, valor, tipo: 'saida' })
  }
  for (let k = 0; k < 13; k++) {
    const { ano, mes } = k === 12 ? { ano: 2026, mes: 12 } : mesDaJanela(k)
    const mm = `${ano}-${String(mes).padStart(2, '0')}`
    const virou = k >= 9 // setembro
    if (k === 12) { lancs.push(lanc(`${mm}-05`, 'entrada', 6000, { descricao: 'Salário' })); pagar(`${mm}-10`, 600, 'cartao', 'Parcela do cartão'); break }
    lancs.push(lanc(`${mm}-05`, 'entrada', virou ? 6000 : 3200, { descricao: 'Salário' }))
    for (let d = 1; d <= 20; d++) lancs.push(lanc(`${mm}-${String(d + 5).padStart(2, '0')}`, 'saida', virou ? 130 : 160, { descricao: 'Mercado e contas' }))
    pagar(`${mm}-10`, 600, 'cartao', 'Parcela do cartão')
    if (!virou) {
      pagar(`${mm}-15`, 500, 'emp', 'Parcela do empréstimo')
      // fevereiro e maio: mais dinheiro emprestado para fechar o mês
      if (k === 2 || k === 5) { const l = lanc(`${mm}-20`, 'entrada', 1500, { descricao: 'Empréstimo novo', divida_id: 'emp' }); lancs.push(l); pagamentos.push({ id: l.id, divida_id: 'emp', data: l.data, valor: 1500, tipo: 'entrada' }) }
    } else {
      // de setembro em diante: guarda 700 e põe o resto do que sobra nas dívidas (o cheque especial primeiro)
      lancs.push(lanc(`${mm}-25`, 'saida', 700, { descricao: 'Guardar na caixinha', guardado_banco_id: 'b1' }))
    }
    if (k === 9) { pagar(`${mm}-12`, 2100, 'cheque', 'Cheque especial'); pagar(`${mm}-15`, 500, 'emp', 'Parcela do empréstimo') }
    if (k === 10) { pagar(`${mm}-12`, 400, 'cheque', 'Cheque especial'); pagar(`${mm}-15`, 1700, 'emp', 'Parcela do empréstimo') }
    if (k === 11) pagar(`${mm}-15`, 2100, 'emp', 'Parcela do empréstimo')
  }
  const dividas: Divida[] = [
    { id: 'cartao', descricao: 'Cartão renegociado', sentido: 'devo', valor_parcela: 600, total_parcelas: 18, inicio: '2025-12-10', juros_mes: 2 },
    { id: 'emp', descricao: 'Empréstimo pessoal', sentido: 'devo', valor_parcela: 500, total_parcelas: 12, inicio: '2025-12-15', juros_mes: 4 },
    { id: 'cheque', descricao: 'Cheque especial', sentido: 'devo', valor_parcela: null, juros_mes: 8 },
  ]
  const saldos: SaldoDivida[] = [
    { id: 's1', divida_id: 'cartao', data: '2025-12-01', saldo: 10800 },
    { id: 's2', divida_id: 'emp', data: '2025-12-01', saldo: 6000 },
    { id: 's3', divida_id: 'cheque', data: '2025-12-01', saldo: 2500 },
  ]
  const a = analisarJornada({ lancs, pagamentos, dividas, saldos })
  return { a, lancs }
}

export function rodar(filtro?: string): number {
  let falhas = 0
  const casos = CASOS.filter((c) => !filtro || c.nome.includes(filtro))
  for (const c of casos) {
    try {
      c.rodar()
      if (filtro) console.log(`✓ ${c.nome}`)
    } catch (e) {
      falhas++
      console.log(`✗ ${c.nome}\n    ${e instanceof Falha ? e.message : e instanceof Error ? e.stack : e}`)
    }
  }
  console.log(`\n${casos.length - falhas} de ${casos.length} casos certos`)
  return falhas
}
