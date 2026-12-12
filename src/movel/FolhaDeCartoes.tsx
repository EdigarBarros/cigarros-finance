/**
 * A folha "Adicionar cartões" da Início (celular e computador): os cartões que não estão na tela, cada um com o nome, uma
 * linha sobre ele e a prévia de verdade (os dados da pessoa, sem dar para tocar dentro). A folha rola por dentro e fica
 * aberta: dá para pôr vários de uma vez, e cada um posto vira "Na sua Início". Ao fechar, a tela leva até o primeiro
 * posto. Cartão de módulo desligado aparece com o convite para ligar.
 *
 * (Antes a folha não rolava: com mais cartões do que cabiam na tela, os de baixo não dava para pôr; e as prévias
 * encostavam na borda.)
 */
import { useState } from 'react'
import { Modal } from '../components/ui'
import { Icone } from '../components/Icone'
import { tx } from '../lib/textos'
import { TAMANHO, type IdWidget } from '../lib/widgets'
import { IconeRedondo } from './primitivas'
import { WIDGETS, type Contexto } from './widgets'

const NOME_DO_MODULO = {
  contas: () => tx('Contas do mês'), cartoes: () => tx('Cartões'), dividas: () => tx('Dívidas'), metas: () => tx('Metas'),
  bancos: () => tx('Bancos'), investimentos: () => tx('Investimentos'), moedas: () => tx('Outras moedas'),
}

export function FolhaDeCartoes({ x, naTela, escondidos, aoAdicionar, aoFechar }: {
  x: Contexto
  /** Os que já estão na Início (com algo para mostrar). */
  naTela: IdWidget[]
  /** Os que estão na Início mas sem nada para mostrar agora (aparecem sozinhos quando tiverem). */
  escondidos: IdWidget[]
  aoAdicionar: (id: IdWidget) => void
  /** `adicionados`: os que a pessoa pôs, na ordem. */
  aoFechar: (adicionados: IdWidget[]) => void
}) {
  const { c } = x
  // a lista fica a de quando a folha abriu: o cartão posto continua no lugar, marcado, em vez de sumir debaixo do dedo
  const [fora] = useState(() => (Object.keys(WIDGETS) as IdWidget[]).filter((id) => !naTela.includes(id) && !escondidos.includes(id)))
  const [postos, setPostos] = useState<IdWidget[]>([])
  const pequenos = fora.filter((id) => TAMANHO[id] === 'pequeno')
  const grandes = fora.filter((id) => TAMANHO[id] === 'grande')
  const fechar = () => aoFechar(postos)

  const item = (id: IdWidget) => {
    const w = WIDGETS[id]
    const desligado = Boolean(w.modulo && !c.perfil.modulos[w.modulo])
    const tem = !desligado && w.disponivel(x)
    const posto = postos.includes(id)
    const adicionar = () => {
      if (posto) return
      if (desligado && w.modulo) c.ligarModulo(w.modulo)
      aoAdicionar(id)
      setPostos((p) => [...p, id])
    }
    return (
      <article key={id} className={`item-cartao ${TAMANHO[id]} ${posto ? 'posto' : ''}`}>
        <header className="item-cartao-topo">
          <IconeRedondo icone={w.icone} cor="var(--destaque)" tamanho={36} />
          <div>
            <b>{w.titulo()}</b>
            <span>{w.descricao()}</span>
          </div>
          <button type="button" className={`item-cartao-botao ${posto ? 'posto' : ''}`} onClick={adicionar} disabled={posto}
            aria-label={posto ? tx('{0} já está na sua Início', w.titulo()) : tx('Adicionar o cartão {0}', w.titulo())}>
            <Icone nome={posto ? 'check' : 'mais'} tamanho={18} />
            <span>{posto ? tx('Na Início') : tx('Adicionar')}</span>
          </button>
        </header>
        {tem ? (
          <div className="previa-cartao-corpo" inert><w.Corpo {...x} /></div>
        ) : (
          <p className="item-cartao-aviso">
            {desligado && w.modulo ? tx('Ao adicionar, liga {0}', NOME_DO_MODULO[w.modulo]()) : tx('Aparece quando houver dados no mês')}
          </p>
        )}
      </article>
    )
  }

  return (
    <Modal titulo={tx('Adicionar cartões')} aoFechar={fechar} tamanho="grande">
      <div className="folha-cartoes">
        {!fora.length && <p className="folha-nota">{tx('Todos os cartões já estão na sua Início.')}</p>}
        {pequenos.length > 0 && (
          <section>
            <h3 className="folha-secao">{tx('Números rápidos')}</h3>
            <div className="itens-cartao pequenos">{pequenos.map(item)}</div>
          </section>
        )}
        {grandes.length > 0 && (
          <section>
            <h3 className="folha-secao">{tx('Listas e gráficos')}</h3>
            <div className="itens-cartao grandes">{grandes.map(item)}</div>
          </section>
        )}
        {escondidos.length > 0 && (
          <p className="folha-nota">
            {tx('Já estão na sua Início e aparecem quando tiverem o que mostrar: {0}.', escondidos.map((id) => WIDGETS[id].titulo()).join(', '))}
          </p>
        )}
      </div>
      <footer className="folha-cartoes-pe">
        <span>{postos.length === 0 ? tx('Toque em Adicionar para pôr na sua Início.') : postos.length === 1 ? tx('1 cartão posto na sua Início.') : tx('{0} cartões postos na sua Início.', postos.length)}</span>
        <button className="btn primario" onClick={fechar}>{postos.length ? tx('Ver na Início') : tx('Fechar')}</button>
      </footer>
    </Modal>
  )
}
