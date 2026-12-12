/**
 * Os cartões da Início (lib/widgets.ts), com "Adicionar cartões", "Arrumar" e o rodapé do jeito de ver. O celular e o
 * computador usam a mesma lista e a mesma arrumação (guardada em perfis.celular): o que a pessoa arruma num aparece no
 * outro. Muda só a grade: no celular, uma coluna com os pequenos em pares; no computador, linhas de 12 colunas
 * (`linhasDoComputador`). O tamanho é de cada aparelho: no celular P, M ou G (`noCelular`); no computador colunas e
 * linhas (`tamanhos`).
 *
 * No Arrumar do celular cada cartão ganha a alça de arrastar (segurar e levar para cima ou para baixo, com a tela rolando
 * sozinha perto das bordas), subir/descer, tirar e o tamanho. No computador, a barra flutua no canto (largura pronta,
 * subir, descer e tirar) e o canto de baixo muda o tamanho (src/movel/GradeDoComputador.tsx).
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Icone } from '../components/Icone'
import { tx } from '../lib/textos'
import { semMovimento } from '../lib/tema'
import {
  adicionarCartao, cartoesDaInicio, GRAFICO_NO_CELULAR, linhasDaGrade, LINHAS_NO_CELULAR, linhasDoComputador, moverCartao, moverCartaoPara,
  proximaLargura, redimensionarCartao, redimensionarNoCelular, removerCartao, reordenarCartoes, tamanhoNoCelular, tamanhosDoCelular,
  tamanhosNoCelularDe, type ArrumacaoInicio, type IdWidget, type TamanhoNoCelular,
} from '../lib/widgets'
import { FolhaDeCartoes } from './FolhaDeCartoes'
import { GradeDoComputador } from './GradeDoComputador'
import { WIDGETS, type Contexto } from './widgets'

const NOME_DO_JEITO = { simples: () => tx('Simples'), equilibrado: () => tx('Equilibrado'), detalhado: () => tx('Detalhado') }
/** O nome de cada tamanho do celular, para o leitor de tela e a dica do botão. */
const NOME_DO_TAMANHO: Record<TamanhoNoCelular, () => string> = { P: () => tx('Pequeno'), M: () => tx('Médio'), G: () => tx('Grande') }
/** A letra de cada tamanho no botão (no inglês, S M L). */
const LETRA_DO_TAMANHO: Record<TamanhoNoCelular, () => string> = { P: () => tx('P'), M: () => tx('M'), G: () => tx('G') }
/** A largura do computador em palavras (o botão de largura mostra a fração). */
const FRACAO: Record<number, string> = { 3: '¼', 4: '⅓', 6: '½', 8: '⅔', 9: '¾', 12: '1' }
const fracaoDe = (c: number) => FRACAO[c] ?? `${c}/12`

export function GradeDeCartoes({ x, computador = false }: { x: Contexto; computador?: boolean }) {
  const { c } = x
  const [folha, setFolha] = useState(false)
  const [arrumando, setArrumando] = useState(false)
  // no Arrumar, o Kairo do canto sai da frente (cobria o "Pronto" e os botões do último cartão)
  useEffect(() => {
    document.documentElement.classList.toggle('arrumando-cartoes', arrumando)
    return () => document.documentElement.classList.remove('arrumando-cartoes')
  }, [arrumando])
  // a arrumação da pessoa (ou o modelo do jeito); o cartão sem nada para mostrar agora some, mas guarda o lugar
  const detalhe = c.perfil.detalhe
  const arrumacao = c.celular?.inicio
  const lista = c.contaNova ? [] : cartoesDaInicio(arrumacao, detalhe)
  const ids = lista.filter((id) => WIDGETS[id].disponivel(x))
  const escondidos = lista.filter((id) => !ids.includes(id))
  const noCelular = tamanhosNoCelularDe(arrumacao, detalhe)
  const tamanhosPc = arrumacao?.base === detalhe ? arrumacao.tamanhos : undefined
  const agora = () => new Date().toISOString()
  const guardar = (a: ArrumacaoInicio | null) => { if (a) c.salvarCelular({ ...c.celular, v: 1, inicio: a }) }
  /** Leva até o cartão e acende a borda dele por um instante (o cartão que entrou ou que mudou de lugar). */
  const mostrar = (id: IdWidget) => window.setTimeout(() => {
    const el = document.querySelector<HTMLElement>(`[data-cartao="${id}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' })
    el.classList.remove('cartao-novo')
    void el.offsetWidth
    el.classList.add('cartao-novo')
    window.setTimeout(() => el.classList.remove('cartao-novo'), 2200)
  }, 380)
  const adicionar = (id: IdWidget) => {
    // a cada um, a partir da arrumação que já tem os anteriores (a folha continua aberta para pôr vários)
    guardar(adicionarCartao(c.celular?.inicio, detalhe, id, agora()))
  }

  // ---------- arrastar no celular (pela alça, no Arrumar) ----------
  const linhasRef = useRef(new Map<IdWidget, HTMLDivElement>())
  const arrastoCel = useRef<{
    id: IdWidget; y0: number; rolagem0: number; tops: number[]; alturas: number[]; de: number; para: number; quadro: number; borda: number; y: number
  } | null>(null)
  const limparDepois = useRef(false)
  // a ordem nova chegou do React: tira os deslocamentos antes de pintar (o cartão já está no lugar novo da lista)
  useLayoutEffect(() => {
    if (!limparDepois.current) return
    limparDepois.current = false
    for (const el of linhasRef.current.values()) { el.style.transition = 'none'; el.style.transform = ''; el.classList.remove('arrastando') }
    requestAnimationFrame(() => { for (const el of linhasRef.current.values()) el.style.transition = '' })
  })
  const VAO_CELULAR = 12
  const desenharArrasto = () => {
    const a = arrastoCel.current
    if (!a) return
    a.quadro = 0
    const dy = a.y - a.y0 + (window.scrollY - a.rolagem0)
    const meio = a.tops[a.de] + dy + a.alturas[a.de] / 2
    // a posição nova: quantos dos outros têm o meio acima do meio do cartão na mão
    let para = 0
    ids.forEach((_, i) => { if (i !== a.de && a.tops[i] + a.alturas[i] / 2 < meio) para++ })
    a.para = para
    const passo = a.alturas[a.de] + VAO_CELULAR
    ids.forEach((id, i) => {
      const el = linhasRef.current.get(id)
      if (!el) return
      if (i === a.de) { el.style.transform = `translate3d(0, ${dy}px, 0) scale(1.02)`; return }
      const desloca = a.de < para && i > a.de && i <= para ? -passo : a.de > para && i >= para && i < a.de ? passo : 0
      el.style.transform = desloca ? `translate3d(0, ${desloca}px, 0)` : ''
    })
  }
  // perto da borda de cima ou de baixo, a tela rola sozinha (o cartão vai junto com o dedo)
  const rolarNaBorda = () => {
    const a = arrastoCel.current
    if (!a) return
    a.borda = 0
    const h = window.innerHeight, zona = 96
    const v = a.y < zona ? -Math.ceil((zona - a.y) / 5) : a.y > h - zona ? Math.ceil((a.y - (h - zona)) / 5) : 0
    if (!v) return
    window.scrollBy(0, v)
    if (!a.quadro) a.quadro = requestAnimationFrame(desenharArrasto)
    a.borda = requestAnimationFrame(rolarNaBorda)
  }
  const moverArrasto = (e: PointerEvent) => {
    const a = arrastoCel.current
    if (!a) return
    e.preventDefault()
    a.y = e.clientY
    if (!a.quadro) a.quadro = requestAnimationFrame(desenharArrasto)
    if (!a.borda) a.borda = requestAnimationFrame(rolarNaBorda)
  }
  const soltarArrasto = () => {
    const a = arrastoCel.current
    window.removeEventListener('pointermove', moverArrasto)
    window.removeEventListener('pointerup', soltarArrasto)
    window.removeEventListener('pointercancel', soltarArrasto)
    document.documentElement.classList.remove('arrastando-cartao-celular')
    if (!a) return
    cancelAnimationFrame(a.quadro)
    cancelAnimationFrame(a.borda)
    arrastoCel.current = null
    const nova = a.para !== a.de ? moverCartaoPara(arrumacao, detalhe, a.id, a.para, ids, agora()) : null
    if (nova) {
      // o cartão desliza até a vaga; a ordem nova vem do React logo depois (o efeito acima tira os deslocamentos)
      const el = linhasRef.current.get(a.id)
      if (el) {
        const alvo = a.para > a.de ? a.tops[a.para] + a.alturas[a.para] - a.alturas[a.de] - a.tops[a.de] : a.tops[a.para] - a.tops[a.de]
        el.classList.remove('arrastando')
        el.style.transform = `translate3d(0, ${alvo}px, 0)`
      }
      window.setTimeout(() => { limparDepois.current = true; guardar(nova) }, semMovimento() ? 0 : 200)
    } else {
      for (const el of linhasRef.current.values()) { el.style.transform = ''; el.classList.remove('arrastando') }
    }
  }
  const pegarNoCelular = (id: IdWidget) => (e: React.PointerEvent) => {
    if (e.button !== 0 || arrastoCel.current) return
    e.preventDefault()
    const de = ids.indexOf(id)
    if (de < 0) return
    const tops: number[] = [], alturas: number[] = []
    for (const k of ids) {
      const r = linhasRef.current.get(k)?.getBoundingClientRect()
      tops.push(r ? r.top + window.scrollY : 0)
      alturas.push(r ? r.height : 0)
    }
    arrastoCel.current = { id, y0: e.clientY, rolagem0: window.scrollY, tops, alturas, de, para: de, quadro: 0, borda: 0, y: e.clientY }
    linhasRef.current.get(id)?.classList.add('arrastando')
    document.documentElement.classList.add('arrastando-cartao-celular')
    window.addEventListener('pointermove', moverArrasto, { passive: false })
    window.addEventListener('pointerup', soltarArrasto)
    window.addEventListener('pointercancel', soltarArrasto)
  }

  /** O tamanho no celular: P, M e G lado a lado (só os que o cartão tem). */
  const tamanhoCelular = (id: IdWidget) => {
    const opcoes = tamanhosDoCelular(id)
    if (!opcoes.length) return null
    const atual = tamanhoNoCelular(arrumacao, detalhe, id)
    return (
      <div className="arrumar-tamanho" role="group" aria-label={tx('Tamanho do cartão {0}', WIDGETS[id].titulo())}>
        <span aria-hidden="true">{tx('Tamanho')}</span>
        {opcoes.map((t) => (
          <button key={t} type="button" className={t === atual ? 'ativo' : ''} aria-pressed={t === atual} aria-label={NOME_DO_TAMANHO[t]()}
            onClick={() => guardar(redimensionarNoCelular(arrumacao, detalhe, id, t, agora()))}>{LETRA_DO_TAMANHO[t]()}</button>
        ))}
      </div>
    )
  }

  /** A largura no computador: um toque passa para a próxima largura pronta (¼, ⅓, ½, ⅔, a linha inteira). */
  const larguraPc = (id: IdWidget) => {
    const atual = tamanhosPc?.[id]?.c ?? linhasDoComputador(ids, tamanhosPc).flat().find((k) => k.id === id)?.colunas ?? 6
    const proxima = proximaLargura(id, atual)
    return (
      <button type="button" className="arrumar-largura" title={tx('Mudar a largura')}
        aria-label={tx('Largura do cartão {0}: {1}. Toque para mudar.', WIDGETS[id].titulo(), fracaoDe(atual))}
        onClick={() => guardar(redimensionarCartao(arrumacao, detalhe, id, { c: proxima, l: tamanhosPc?.[id]?.l }, agora()))}>
        {/* a largura desenhada: a barra cheia até a fração da linha que o cartão ocupa */}
        <svg viewBox="0 0 24 12" width="24" height="12" aria-hidden="true">
          <rect x="1" y="1.5" width="22" height="9" rx="3" />
          <rect className="cheio" x="2.6" y="3.1" width={Math.max(2, 18.8 * atual / 12)} height="5.8" rx="1.6" />
        </svg>
      </button>
    )
  }

  const barra = (id: IdWidget) => (
    <div className="arrumar-barra">
      {!computador && (
        <button type="button" className="arrumar-alca" onPointerDown={pegarNoCelular(id)} onContextMenu={(e) => e.preventDefault()}
          aria-label={tx('Arrastar o cartão {0} para outro lugar', WIDGETS[id].titulo())} tabIndex={-1}>
          <Icone nome="arrastar" tamanho={22} />
        </button>
      )}
      <span>{WIDGETS[id].titulo()}</span>
      {computador && larguraPc(id)}
      <button onClick={() => guardar(moverCartao(arrumacao, detalhe, id, -1, ids, agora()))} disabled={ids[0] === id}
        aria-label={tx('Subir o cartão {0}', WIDGETS[id].titulo())}><Icone nome="cima" tamanho={20} /></button>
      <button onClick={() => guardar(moverCartao(arrumacao, detalhe, id, 1, ids, agora()))} disabled={ids[ids.length - 1] === id}
        aria-label={tx('Descer o cartão {0}', WIDGETS[id].titulo())}><Icone nome="abaixo" tamanho={20} /></button>
      <button className="tirar" onClick={() => guardar(removerCartao(arrumacao, detalhe, id, agora()))}
        aria-label={tx('Tirar o cartão {0}', WIDGETS[id].titulo())}><Icone nome="fechar" tamanho={18} /></button>
    </div>
  )
  /** O cartão do celular no tamanho escolhido: a lista mostra 2, 4 ou 8 linhas; o gráfico fica baixo, normal ou alto. */
  const noTamanho = (id: IdWidget): Contexto => {
    const t = noCelular?.[id]
    if (!t || t === 'M') return x
    return { ...x, limite: LINHAS_NO_CELULAR[t], alturaDoGrafico: GRAFICO_NO_CELULAR[t] }
  }
  const celula = (id: IdWidget, estilo?: CSSProperties) => (
    <div key={id} className={`widget-celula cel-${noCelular?.[id] ?? 'M'}`} data-cartao={id} style={estilo}>
      {arrumando && barra(id)}
      {arrumando && tamanhoCelular(id)}
      <div inert={arrumando || undefined}><WidgetDaLista id={id} x={noTamanho(id)} /></div>
    </div>
  )

  const voltarAoModelo = arrumacao?.base === detalhe
    ? <button className="link" onClick={() => c.salvarCelular({ v: 1 })}>{tx('Voltar ao modelo {0}', NOME_DO_JEITO[detalhe]())}</button>
    : null

  let grade
  if (computador) {
    // os cartões se encaixam como bloquinhos; no Arrumar, arrasta para mudar o lugar e puxa o canto para mudar o tamanho
    grade = (
      <GradeDoComputador ids={ids} tamanhos={tamanhosPc} arrumando={arrumando} tituloDe={(id) => WIDGETS[id].titulo()} barra={barra}
        conteudo={(id, fixo) => <div inert={arrumando || undefined}><WidgetDaLista id={id} x={fixo ? { ...x, limite: 12 } : x} /></div>}
        aoReordenar={(ordem) => guardar(reordenarCartoes(arrumacao, detalhe, ordem, agora()))}
        aoRedimensionar={(id, t, ordem) => {
          const a = redimensionarCartao(arrumacao, detalhe, id, t, agora())
          guardar(ordem ? reordenarCartoes(a, detalhe, ordem, agora()) : a)
        }} />
    )
  } else {
    // arrumando, um cartão por linha: arrastar, subir e descer ficam claros
    const linhas = arrumando ? ids.map((id) => ({ tipo: 'grande' as const, ids: [id] as IdWidget[] })) : linhasDaGrade(ids, noCelular)
    grade = (
      <div className={`widgets-movel ${arrumando ? 'arrumando' : ''}`}>
        {linhas.map((l) => (
          <div key={l.ids.join()} className={`widgets-linha ${l.tipo}`}
            ref={arrumando ? (el) => { if (el) linhasRef.current.set(l.ids[0], el); else linhasRef.current.delete(l.ids[0]) } : undefined}>
            {l.ids.map((id) => celula(id))}
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      {grade}

      {!c.contaNova && (arrumando ? (
        // a barra do Arrumar fica presa no pé da tela enquanto a pessoa mexe nos cartões
        <div className={`cartoes-acoes arrumar-fixo ${computador ? '' : 'no-celular'}`}>
          <p className="arrumar-dica">
            {computador
              ? tx('Arraste um cartão para mudar o lugar. Puxe o canto de baixo, ou use o botão de largura, para mudar o tamanho.')
              : tx('Segure a alça para levar o cartão a outro lugar. P, M e G mudam o tamanho.')}
          </p>
          <button className="btn primario" onClick={() => setArrumando(false)}>{tx('Pronto')}</button>
          {computador && voltarAoModelo}
        </div>
      ) : (
        <div className="cartoes-acoes">
          <button className="cartoes-adicionar" onClick={() => setFolha(true)}><Icone nome="mais" tamanho={18} /> {tx('Adicionar cartões')}</button>
          {ids.length > 1 && <button className="cartoes-arrumar" onClick={() => setArrumando(true)}><Icone nome="ajustes" tamanho={18} /> {tx('Arrumar')}</button>}
        </div>
      ))}

      {!c.contaNova && arrumando && !computador && voltarAoModelo && <div className="cartoes-acoes">{voltarAoModelo}</div>}

      {!c.contaNova && (
        <p className="rodape-movel">
          {tx('Jeito {0}', NOME_DO_JEITO[detalhe]())} · <button className="link" onClick={c.personalizar}>{tx('Trocar')}</button>
        </p>
      )}

      {folha && (
        <FolhaDeCartoes x={x} naTela={ids} escondidos={escondidos} aoAdicionar={adicionar}
          aoFechar={(adicionados) => { setFolha(false); if (adicionados.length) mostrar(adicionados[0]) }} />
      )}
    </>
  )
}

/** Cada cartão é um componente: o corpo pode ter os seus próprios ganchos sem mexer na ordem dos ganchos da tela. */
function WidgetDaLista({ id, x }: { id: IdWidget; x: Contexto }) {
  const Corpo = WIDGETS[id].Corpo
  return <Corpo {...x} />
}
