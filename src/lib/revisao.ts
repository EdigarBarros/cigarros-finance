/**
 * A revisão rápida: o ritual curto de pôr o mês em dia (docs/arquitetura-do-painel.md, 4.26). Sem Open Finance, o app só
 * sabe o que a pessoa lançou; então aqui nada adivinha o que falta. As contas são estas:
 *
 *  - **Quando foi a última revisão** e **quando foi o último registro** (o `created_at` do lançamento mais novo). São fatos.
 *  - **O que mudou desde a última revisão**: os lançamentos gravados depois dela (sem revisão, os com data nos últimos 7 dias).
 *  - **Sem movimentações × sem informações**: na revisão a pessoa pode confirmar que não faltou nada (`confirmouTudo`). Sem
 *    a confirmação, o app não diz que não houve gasto: diz só que nada foi lançado.
 *  - **Até a próxima entrada**: do que já está previsto no mês (contas sem baixa, fatura, parcelas, lançamentos com data à
 *    frente), quanto sai até o dia da próxima entrada prevista. É previsão do que está no app, não o saldo do banco.
 *  - **O convite**: aparece na Início quando passa o intervalo que a pessoa escolheu (todo dia, a cada 3 dias, toda semana ou
 *    nunca). "Agora não" adia para o dia seguinte. Não há sequência para perder nem castigo por ficar sem abrir: quem volta
 *    depois de muito tempo recebe um convite para recomeçar de hoje.
 *
 * Puro: não lê data nem tela (hoje entra como parâmetro). Fica em `perfis.revisao` (migração 51) e, sem a coluna, no aparelho.
 */
import { fmtDataCurta, LOCAL_DAS_DATAS } from './format'
import type { ItemPrevisto } from './previsao'
import { tx } from './textos'
import type { Lancamento } from './types'

export type Frequencia = 'diaria' | 'dias3' | 'semanal' | 'nunca'

export const FREQUENCIAS: { id: Frequencia; nome: () => string }[] = [
  { id: 'diaria', nome: () => tx('Todo dia') },
  { id: 'dias3', nome: () => tx('A cada 3 dias') },
  { id: 'semanal', nome: () => tx('Toda semana') },
  { id: 'nunca', nome: () => tx('Não convidar') },
]

/** De quantos em quantos dias o convite volta. */
export const DIAS_DA_FREQUENCIA: Record<Exclude<Frequencia, 'nunca'>, number> = { diaria: 1, dias3: 3, semanal: 7 }

/** A partir de quantos dias sem revisar (ou sem lançar) o convite vira "recomeçar de hoje". */
export const AUSENCIA_LONGA = 14

export interface Revisao {
  v: 1
  /** Quando a última revisão foi concluída (data e hora, ISO). */
  em: string | null
  /** Na última revisão, a pessoa confirmou que não faltava lançar nada até ali. */
  confirmouTudo: boolean
  /** A última revisão recomeçou de hoje: o período antes dela não foi conferido. */
  recomeco: boolean
  /** De quanto em quanto tempo o convite aparece na Início ('nunca' desliga). */
  frequencia: Frequencia
  /** "Agora não": o convite só volta depois deste dia (AAAA-MM-DD). */
  adiadoAte: string | null
  /** Quando esta cópia mudou: o aparelho e o banco ficam com a mais recente. */
  mudou: string
}

export const REVISAO_INICIAL: Revisao = { v: 1, em: null, confirmouTudo: false, recomeco: false, frequencia: 'dias3', adiadoAte: null, mudou: '' }

const ehData = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s))
const ehDia = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

/** Normaliza o que veio do banco ou do aparelho (o que não fizer sentido volta ao padrão; nada válido: null). */
export function normRevisao(x: unknown): Revisao | null {
  if (!x || typeof x !== 'object') return null
  const r = x as Partial<Record<keyof Revisao, unknown>>
  const frequencia = FREQUENCIAS.some((f) => f.id === r.frequencia) ? (r.frequencia as Frequencia) : REVISAO_INICIAL.frequencia
  return {
    v: 1,
    em: ehData(r.em) ? r.em : null,
    confirmouTudo: r.confirmouTudo === true,
    recomeco: r.recomeco === true,
    frequencia,
    adiadoAte: ehDia(r.adiadoAte) ? r.adiadoAte : null,
    mudou: ehData(r.mudou) ? r.mudou : '',
  }
}

/** Entre a cópia do aparelho e a do banco, a que mudou por último (empate: a do aparelho). */
export function revisaoMaisRecente(aparelho: Revisao | null, banco: Revisao | null): Revisao | null {
  if (!aparelho) return banco
  if (!banco) return aparelho
  return Date.parse(banco.mudou || '0') > Date.parse(aparelho.mudou || '0') ? banco : aparelho
}

const dois = (n: number) => String(n).padStart(2, '0')
/** AAAA-MM-DD no fuso do aparelho. */
export const diaDe = (d: Date) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`
/** Dias de calendário entre dois AAAA-MM-DD (positivo se `ate` vem depois). */
export const diasEntre = (de: string, ate: string) =>
  Math.round((Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10)) - Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10))) / 86400000)
/** O dia (no fuso do aparelho) de uma data e hora ISO. */
const diaDaHora = (iso: string) => diaDe(new Date(iso))
const somarDias = (dia: string, n: number) => diaDe(new Date(+dia.slice(0, 4), +dia.slice(5, 7) - 1, +dia.slice(8, 10) + n))

/** O lançamento gravado por último (pelo `created_at`), como data e hora ISO; null sem nenhum. */
export function ultimoRegistro(lancs: Pick<Lancamento, 'created_at'>[]): string | null {
  let mais: number | null = null
  for (const l of lancs) {
    const t = l.created_at ? Date.parse(l.created_at) : NaN
    if (!Number.isNaN(t) && (mais === null || t > mais)) mais = t
  }
  return mais === null ? null : new Date(mais).toISOString()
}

/** "hoje", "ontem", "há 5 dias" (pelo dia de calendário). */
function haQuanto(dias: number) {
  if (dias <= 0) return tx('hoje')
  if (dias === 1) return tx('ontem')
  return tx('há {0} dias', dias)
}

export interface EstadoDaRevisao {
  /** Dias de calendário desde a última revisão; null se nunca revisou. */
  dias: number | null
  /** Dias desde o último lançamento gravado; null sem nenhum. */
  diasDoRegistro: number | null
  /** O convite aparece hoje na Início. */
  convidar: boolean
  /** Voltou depois de um bom tempo: o convite é para recomeçar de hoje, sem cobrar o que passou. */
  retorno: boolean
  /** "Revisado hoje às 9:40", "Revisado ontem", "Revisado há 5 dias" ou "Ainda sem revisão". */
  revisado: string
  /** "Último lançamento hoje", "Último lançamento há 3 dias"; null sem lançamento. */
  registro: string | null
  /** O que a última revisão disse sobre o que ficou de fora (só quando há o que dizer). */
  nota: string | null
  /** Com o convite ligado: o dia em que ele volta (AAAA-MM-DD). */
  proxima: string | null
}

export function estadoDaRevisao({ revisao, ultimo, temDados, hoje }: {
  revisao: Revisao
  /** `ultimoRegistro` dos lançamentos. */
  ultimo: string | null
  /** A conta tem algum lançamento (conta nova não recebe convite: tem as boas-vindas). */
  temDados: boolean
  hoje: Date
}): EstadoDaRevisao {
  const hojeDia = diaDe(hoje)
  const dias = revisao.em ? Math.max(0, diasEntre(diaDaHora(revisao.em), hojeDia)) : null
  const diasDoRegistro = ultimo ? Math.max(0, diasEntre(diaDaHora(ultimo), hojeDia)) : null
  const f = revisao.frequencia
  const intervalo = f === 'nunca' ? null : DIAS_DA_FREQUENCIA[f]
  const adiado = Boolean(revisao.adiadoAte && revisao.adiadoAte >= hojeDia)
  const convidar = temDados && intervalo !== null && !adiado && (dias === null || dias >= intervalo)
  const retorno = (dias !== null && dias >= AUSENCIA_LONGA) || (dias === null && diasDoRegistro !== null && diasDoRegistro >= AUSENCIA_LONGA)
  let revisado = tx('Ainda sem revisão')
  if (revisao.em && dias !== null) {
    const hora = new Date(revisao.em).toLocaleTimeString(LOCAL_DAS_DATAS, { hour: '2-digit', minute: '2-digit' })
    revisado = dias === 0 ? tx('Revisado hoje às {0}', hora) : dias === 1 ? tx('Revisado ontem') : tx('Revisado há {0} dias', dias)
  }
  const registro = diasDoRegistro === null ? null
    : diasDoRegistro === 0 ? tx('último lançamento hoje') : diasDoRegistro === 1 ? tx('último lançamento ontem') : tx('último lançamento há {0} dias', diasDoRegistro)
  const nota = !revisao.em ? null
    : revisao.recomeco ? tx('Recomeçou do dia {0}: o que veio antes não foi conferido.', fmtDataCurta(diaDaHora(revisao.em)))
      : revisao.confirmouTudo ? tx('Você confirmou que não faltava lançar nada até {0}.', fmtDataCurta(diaDaHora(revisao.em)))
        : null
  const proxima = intervalo === null ? null
    : !revisao.em ? (adiado ? somarDias(revisao.adiadoAte!, 1) : hojeDia)
      : [somarDias(diaDaHora(revisao.em), intervalo), adiado ? somarDias(revisao.adiadoAte!, 1) : ''].sort().pop()!
  return { dias, diasDoRegistro, convidar, retorno, revisado, registro, nota, proxima }
}

/** O título e o texto do convite (concretos, sem cobrança). */
export function fraseDoConvite(e: Pick<EstadoDaRevisao, 'dias' | 'retorno' | 'diasDoRegistro'>): { titulo: string; texto: string; botao: string } {
  if (e.retorno) {
    const n = e.dias ?? e.diasDoRegistro ?? AUSENCIA_LONGA
    return {
      titulo: tx('Que bom ver você por aqui'),
      texto: tx('Faz {0} dias desde a última atualização. Não precisa recuperar tudo: comece pelo que vem pela frente e, se quiser, lance só os gastos maiores.', n),
      botao: tx('Recomeçar de hoje'),
    }
  }
  if (e.dias === null) {
    return {
      titulo: tx('Revise seu mês em poucos minutos'),
      texto: tx('Confira o que entrou e saiu, veja as contas que vêm aí e quanto deve sobrar no fim do mês.'),
      botao: tx('Revisar agora'),
    }
  }
  return {
    titulo: tx('Quer pôr o mês em dia?'),
    texto: e.dias === 1
      ? tx('Sua última revisão foi ontem. Confira o que mudou e o que vence nos próximos dias.')
      : tx('Sua última revisão foi {0}. Confira o que mudou e o que vence nos próximos dias.', haQuanto(e.dias)),
    botao: tx('Revisar agora'),
  }
}

/**
 * O que foi lançado desde a última revisão (pelo momento em que foi gravado). Sem revisão, o que tem data nos últimos 7 dias.
 * A compra parcelada aparece uma vez só (a parcela de número mais baixo que estiver carregada). Do mais novo para o mais antigo.
 */
export function novosDesde<L extends Pick<Lancamento, 'id' | 'data' | 'created_at' | 'compra_id' | 'parcela'>>(lancs: L[], desde: string | null, hojeDia: string): L[] {
  const marco = desde ? Date.parse(desde) : null
  const vistos = new Set<string>()
  const lista = lancs.filter((l) => {
    if (marco !== null) {
      const t = l.created_at ? Date.parse(l.created_at) : NaN
      return !Number.isNaN(t) && t > marco
    }
    return Boolean(l.data && l.data <= hojeDia && diasEntre(l.data, hojeDia) < 7)
  })
  return lista
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '') || (a.parcela ?? 1) - (b.parcela ?? 1) || (b.data ?? '').localeCompare(a.data ?? ''))
    .filter((l) => {
      if (!l.compra_id) return true
      if (vistos.has(l.compra_id)) return false
      vistos.add(l.compra_id)
      return true
    })
}

export interface AteAEntrada {
  /** A próxima entrada prevista no mês (conta de recebimento sem baixa ou lançamento com data à frente); null se não houver. */
  proxima: ItemPrevisto | null
  /** O que ainda sai até o dia dela (sem ela: até o fim do mês), contando o que já venceu e continua em aberto. */
  saidas: number
  /** Quantas contas são (a fatura de um cartão conta como uma). */
  quantas: number
  /** Recebimentos que já deviam ter caído e não foram marcados: a previsão conta com eles, este número não. */
  receberAtrasado: number
}

const centavos = (n: number) => Math.round(n * 100) / 100

/**
 * Até a próxima entrada: do que ainda vem no mês (`DiaADia.pendentes`), quanto sai até o dia em que a próxima entrada
 * prevista cai. Entrada atrasada (devia ter caído) não conta como próxima: ela vai em `receberAtrasado`.
 */
export function ateAProximaEntrada(pendentes: ItemPrevisto[], hojeDia: string): AteAEntrada {
  const entradas = pendentes
    .filter((i) => i.tipo === 'entrada' && i.valor > 0 && !i.atrasado && i.data && i.data >= hojeDia)
    .sort((a, b) => a.data!.localeCompare(b.data!) || b.valor - a.valor)
  const proxima = entradas[0] ?? null
  const ate = proxima?.data ?? null
  const saem = pendentes.filter((i) => i.tipo === 'saida' && (i.atrasado || !i.data || !ate || i.data <= ate))
  const grupos = new Set(saem.filter((i) => i.valor > 0).map((i) => (i.origem === 'fatura' ? `fatura:${i.cartaoId ?? ''}` : `${i.origem}:${i.descricao}:${i.data}`)))
  return {
    proxima,
    saidas: centavos(saem.reduce((t, i) => t + i.valor, 0)),
    quantas: grupos.size,
    receberAtrasado: centavos(pendentes.filter((i) => i.tipo === 'entrada' && i.atrasado).reduce((t, i) => t + i.valor, 0)),
  }
}

/** A foto do mês aberto num momento: o antes e o depois de um lançamento (ou de uma revisão). */
export interface FotoDoMes {
  ano: number
  mes: number
  momento: 'passado' | 'atual' | 'futuro'
  /** O que já entrou menos o que já saiu (não é o saldo do banco). */
  resultado: number
  /** Como o mês deve terminar com o que está lançado e previsto (num mês que acabou, igual ao resultado). */
  fim: number
  /** Dias do mês (para "no dia 31"). */
  dias: number
}

/** Quanto o fim do mês mudou entre duas fotos do mesmo mês (null em meses diferentes ou sem mudança). */
export function mudancaNoFim(antes: FotoDoMes | null, depois: FotoDoMes): number | null {
  if (!antes || antes.ano !== depois.ano || antes.mes !== depois.mes) return null
  const d = centavos(depois.fim - antes.fim)
  return Math.abs(d) < 0.005 ? null : d
}
