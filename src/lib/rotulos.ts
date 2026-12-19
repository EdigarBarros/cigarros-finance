import { tx } from './textos'
import { grupoDoLugar, type Cofre, type TipoBase, type TipoCaixa } from './types'

export const NOME_TIPO_CAIXA: Record<TipoBase, string> = {
  cc: tx('Conta corrente'),
  caixinha: tx('Caixinha'),
  reserva: tx('Reserva de emergência'),
}
/** O tipo do lugar, por extenso: as caixinhas criadas pela pessoa são "Caixinha". */
export const rotuloDoTipo = (t: TipoCaixa) => NOME_TIPO_CAIXA[grupoDoLugar(t)]
/** O nome que a pessoa deu ao lugar ("Cofrinho da viagem") ou o do tipo ("Caixinha"). */
export const nomeDoLugar = (t: TipoCaixa, cofre?: Cofre | null) => cofre?.nome || rotuloDoTipo(t)
/** O lugar no meio de uma frase ("Guardado em Itaú (reserva de emergência)"): a caixinha criada vai com o nome dela. */
export const lugarNaFrase = (t: TipoCaixa, cofre?: Cofre | null) => (t.startsWith('cx-') ? nomeDoLugar(t, cofre) : rotuloDoTipo(t).toLowerCase())

/** Bancos conhecidos e suas cores, para sugerir ao cadastrar e reconhecer "(Next)" nas descrições. */
export const BANCOS_CONHECIDOS: { nome: string; cor: string; apelidos?: string[] }[] = [
  { nome: 'Nubank', cor: '#9b4dde', apelidos: ['nu'] }, // sem-tx
  { nome: 'Itaú', cor: '#ec7000', apelidos: ['itau'] }, // sem-tx
  { nome: 'Inter', cor: '#ff7a00' }, // sem-tx
  { nome: 'Next', cor: '#00d26a' }, // sem-tx
  { nome: 'PicPay', cor: '#21c25e' }, // sem-tx
  { nome: 'Mercado Pago', cor: '#00b1ea' }, // sem-tx
  { nome: 'C6 Bank', cor: '#c8c8c8', apelidos: ['c6'] }, // sem-tx
  { nome: 'Bradesco', cor: '#cc092f' }, // sem-tx
  { nome: 'Santander', cor: '#ec0000' }, // sem-tx
  { nome: 'Caixa', cor: '#1c60ab', apelidos: ['caixa economica'] }, // sem-tx
  { nome: 'Banco do Brasil', cor: '#f8d117', apelidos: ['bb'] }, // sem-tx
  { nome: 'PagBank', cor: '#00a868', apelidos: ['pagseguro'] }, // sem-tx
  { nome: 'Dinheiro', cor: '#92d050', apelidos: ['especie', 'dinheiro vivo'] }, // sem-tx
]

/** Cores para bancos que não estão na lista acima. */
export const CORES_LIVRES = ['#4c8dff', '#e040e0', '#00b0f0', '#ffc000', '#ff6b6b', '#2dd4bf', '#a78bfa', '#f97316']

const normal = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()

export function bancoConhecido(nome: string) {
  const n = normal(nome)
  return BANCOS_CONHECIDOS.find((b) => normal(b.nome) === n || b.apelidos?.some((a) => normal(a) === n))
}

/** "Comércio de alimentos (Next)" -> "Next". Só reconhece bancos de verdade, não "(mãe)" ou "(irmã)". */
export function bancoNaDescricao(descricao: string, cadastrados: { nome: string }[] = []): string | undefined {
  for (const m of descricao.matchAll(/\(([^)]+)\)/g)) {
    const dentro = normal(m[1])
    const meu = cadastrados.find((b) => normal(b.nome) === dentro)
    if (meu) return meu.nome
    const conhecido = bancoConhecido(dentro)
    if (conhecido) return conhecido.nome
  }
  return undefined
}

export const mesmoNome = (a: string, b: string) => normal(a) === normal(b)
