import { useMemo } from 'react'
import { comporPrevisao } from './previsao'
import { ateAProximaEntrada, diaDe, type FotoDoMes } from './revisao'
import { comParcelasDoMes } from './useMesDaInicio'
import type { Ctx } from '../pages/contexto'

/**
 * A foto do mês aberto (o resultado até hoje e como ele deve terminar) e o que sai até a próxima entrada: o mínimo para
 * dizer, depois de um lançamento, o que mudou. As mesmas contas da Início (`useMesDaInicio`), sem o resto.
 */
export function useFotoDoMes(c: Pick<Ctx, 'diaADia' | 'situacao' | 'ano' | 'mes' | 'diaRef' | 'v'>, hoje: Date) {
  const { diaADia, situacao, ano, mes, diaRef } = c
  const comDividas = Boolean(c.v.dividas)
  const dd = useMemo(
    () => (comDividas ? comParcelasDoMes(diaADia, { situacao, ano, mes, diaRef }) : diaADia),
    [diaADia, situacao, ano, mes, diaRef, comDividas],
  )
  const agora = hoje.getFullYear() * 12 + hoje.getMonth() + 1
  const este = ano * 12 + mes
  const hojeDia = diaDe(hoje)
  return useMemo(() => {
    const composicao = comporPrevisao(dd)
    const momento = este < agora ? 'passado' : este > agora ? 'futuro' : 'atual'
    const foto: FotoDoMes = {
      ano, mes, momento, dias: dd.dias,
      resultado: composicao.referencia,
      fim: momento === 'passado' ? composicao.referencia : composicao.resultado,
    }
    const ateEntrada = momento === 'atual' ? ateAProximaEntrada(dd.pendentes, hojeDia) : null
    return { foto, ateEntrada }
  }, [dd, ano, mes, este, agora, hojeDia])
}
