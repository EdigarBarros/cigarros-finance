import type { CSSProperties } from 'react'
import { progressoDoAno, type EstadoDaAnaliseDoAno } from '../lib/analiseDoAno'
import { tx } from '../lib/textos'
import { Icone } from './Icone'
import { Kairo } from './Kairo'
import './cartao-do-ano.css'

/** A Análise do ano no Consultor e na tela Ano (pages/AnaliseDoAno.tsx): pronta, trancada com o progresso ou o aviso de dezembro. */
export function CartaoDoAno({ a }: { a: EstadoDaAnaliseDoAno }) {
  const { estado, vista } = a
  if (!a.mostrar) return null
  if (estado.pronto) {
    return (
      <section className="cartao cda cda-pronta">
        <div className="cda-palco" aria-hidden="true">
          <span className="cda-aro" /><span className="cda-aro dois" />
          <b className="cda-ano">{estado.ano}</b>
          <span className="cda-kairo"><Kairo careta={vista ? 'piscadela' : 'comemorando'} tamanho={44} /></span>
        </div>
        <div className="cda-texto">
          <small>{tx('Análise do ano')}</small>
          <strong>{vista ? tx('Rever a sua Análise de {0}', estado.ano) : tx('A sua Análise de {0} está pronta.', estado.ano)}</strong>
          <p>{vista ? tx('A cada vez que você assiste, o Kairo conta de outro jeito.') : tx('O Kairo leu o seu ano inteiro e montou uma retrospectiva só sua.')}</p>
        </div>
        <button className="btn primario cda-botao" onClick={a.abrir}>
          <Icone nome="estrela" tamanho={16} /> {vista ? tx('Ver de novo') : tx('Ver a minha análise')}
        </button>
      </section>
    )
  }
  const p = progressoDoAno(estado)
  const parte = Math.min(1, estado.mesesUsados / Math.max(1, estado.precisa))
  return (
    <section className="cartao cda cda-trancada">
      <span className="cda-cadeado" aria-hidden="true"><Icone nome="escudo" tamanho={22} /></span>
      <div className="cda-texto">
        <small>{tx('Análise do ano')}</small>
        <strong>{p.titulo}</strong>
        <p>{p.texto}</p>
        {estado.mesesUsados < estado.precisa && (
          <span className="cda-barra" role="progressbar" aria-valuemin={0} aria-valuemax={estado.precisa} aria-valuenow={estado.mesesUsados}
            aria-label={tx('Meses com lançamentos')} style={{ '--parte': parte } as CSSProperties}><i /></span>
        )}
      </div>
    </section>
  )
}
