/**
 * Início do computador e do tablet deitado (≥ 861 px), no desenho do celular (docs/arquitetura-do-painel.md, 4.0):
 * - a faixa do topo, sempre no verde-água da marca, com o estado do mês escrito num selo ("Mês no azul", "Previsão no
 *   vermelho"…; a cor não muda com o estado desde 18/11/2026, porque o coral com "Sobrou" escrito confundia): o número grande do mês com a
 *   previsão e "Entender a conta" à esquerda, os outros resumos (guardado, dívidas, investimentos) lado a lado à direita
 *   e as ações redondas embaixo; no celular essas mesmas páginas deslizam (src/movel/resumosDaInicio.ts);
 * - as dicas (convite para importar, sugestão do momento);
 * - os cartões do jeito escolhido (lib/widgets.ts), numa grade de 12 colunas, com a mesma arrumação do celular.
 * A conta nova continua na boas-vindas de pages/Inicio.tsx.
 */
import { useEffect, useRef, useState } from 'react'
import { EntenderMes } from './EntenderMes'
import { FormBaixa } from './FormBaixa'
import { Icone } from './Icone'
import { PilulaDoJeito } from './InicioEquilibrado'
import { FaixaDaRevisao } from './Revisao'
import type { SituacaoConta } from '../lib/contasFixas'
import { fmtValor, LOCAL_DAS_DATAS } from '../lib/format'
import { Numero } from './Numero'
import type { Tarefa } from '../lib/paraFazer'
import { tx } from '../lib/textos'
import { useMesDaInicio } from '../lib/useMesDaInicio'
import { ligarMola3d } from '../lib/mola3d'
import type { Ctx } from '../pages/contexto'
import { GradeDeCartoes } from '../movel/GradeDeCartoes'
import { CarrosselDeDicas, SeloDoMes } from '../movel/primitivas'
import { acoesDaInicio, dicasDaInicio, resumosDaInicio } from '../movel/resumosDaInicio'
import type { Contexto } from '../movel/widgets'
import './inicio-pc.css'

export function InicioPC({ c }: { c: Ctx }) {
  const m = useMesDaInicio(c)
  const [entender, setEntender] = useState(false)
  const [conferir, setConferir] = useState<SituacaoConta | null>(null)
  const { ddMes, composicao, situacao, nomeMes, hoje } = m

  const [principal, ...outros] = resumosDaInicio(c, m, () => setEntender(true))
  // no computador cabem todas: sem o "Mais" (que só existe sem o módulo de cartões), importar fica à vista
  const acoes = acoesDaInicio(c, () => {}).filter((a) => a.id !== 'mais')
  if (!acoes.some((a) => a.id === 'importar')) acoes.push({ id: 'importar', icone: 'relatorio', rotulo: tx('Importar'), acao: c.importarExtrato })
  const dicas = dicasDaInicio(c)

  // conta do mês clicada: abre a conferência (nunca dá baixa direto)
  const agir = (t: Tarefa) => {
    if (t.origem === 'conta' && t.conta) setConferir(t.conta)
    else t.botao.acao()
  }
  const x: Contexto = { c, m, agir, computador: true }
  const nomeDoCartao = (id?: string) => c.cartoes.cartoes.find((k) => k.id === id)?.nome ?? ''
  const hojePorExtenso = hoje.toLocaleDateString(LOCAL_DAS_DATAS, { day: 'numeric', month: 'long', year: 'numeric' })
  // o número conta até o valor ao abrir e ao trocar de mês (o mesmo Numero do resto do app)
  const valor = (p: { valor: string; numero?: number }) => (p.numero === undefined ? p.valor : <Numero valor={p.numero} formato={fmtValor} />)

  // o "pulinho 3D" dos cartões, da faixa e do que está dentro dela (resumos e botões redondos): uma mola de verdade, que emenda entrar e sair sem tranco (lib/mola3d.ts)
  const refRaiz = useRef<HTMLDivElement>(null)
  useEffect(() => (refRaiz.current ? ligarMola3d(refRaiz.current, '.widgets-pc:not(.arrumando) .widget, .faixa-pc, .faixa-pc-resumo, .faixa-pc-acoes button') : undefined), [])

  return (
    <div className="pagina inicio inicio-pc" ref={refRaiz}>
      {/* a faixa inteira flutua pouco (é grande); os resumos e os botões dentro dela, mais */}
      <section className="faixa-pc" data-t={principal.tom} data-3d="1.2" data-sobe="4" data-cresce="0.004" aria-label={tx('Resumo')}>
        <header className="faixa-pc-topo">
          <h1>
            {c.perfil.nome ? <>{tx('Olá,')} <span translate="no">{c.perfil.nome}</span>!</> : tx('Olá!')}
          </h1>
          {principal.selo && <SeloDoMes selo={principal.selo} />}
          <PilulaDoJeito atual={c.perfil.detalhe} aoMudar={c.mudarDetalhe} />
          <span className="faixa-pc-data"><Icone nome="calendario" tamanho={16} /> {hojePorExtenso}</span>
        </header>

        <div className={`faixa-pc-corpo ${outros.length ? '' : 'so-um'}`}>
          <div className="faixa-pc-principal">
            <p className="faixa-pc-rotulo">{principal.rotulo}</p>
            <p className="faixa-pc-valor">{valor(principal)}</p>
            {principal.sub && (
              <p className={`faixa-pc-sub ${principal.subAlerta ? 'vai-faltar' : ''}`}>{principal.subAlerta && <Icone nome="alerta" tamanho={17} />}{principal.sub}</p>
            )}
            {principal.pilula && <button className="faixa-pc-pilula" onClick={principal.pilula.acao}>{principal.pilula.texto}</button>}
          </div>
          {outros.length > 0 && (
            <div className="faixa-pc-resumos">
              {outros.map((p) => (
                <button key={p.id} className="faixa-pc-resumo" data-t={p.tom} data-3d="7" onClick={p.pilula?.acao}>
                  <span className="faixa-pc-resumo-rotulo">{p.rotulo}</span>
                  <b>{valor(p)}</b>
                  {p.sub && <small>{p.sub}</small>}
                  {p.pilula && <span className="faixa-pc-resumo-ir">{p.pilula.texto}<Icone nome="dir" tamanho={14} /></span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="faixa-pc-acoes">
          {acoes.map((a) => (
            <button key={a.id} onClick={a.acao} data-tour={a.tour} data-3d="14" data-sobe="5" data-cresce="0.06">
              <span className="faixa-pc-circulo" aria-hidden="true"><Icone nome={a.icone} tamanho={22} /></span>
              <span>{a.rotulo}</span>
            </button>
          ))}
        </div>
      </section>

      <FaixaDaRevisao c={c} />
      <CarrosselDeDicas dicas={dicas} />

      <div className="inicio-pc-cartoes">
        <GradeDeCartoes x={x} computador />
      </div>

      {entender && (
        <EntenderMes situacao={situacao} composicao={composicao} nomeMes={nomeMes} dias={ddMes.dias} nomeDoCartao={nomeDoCartao} aoFechar={() => setEntender(false)} />
      )}
      {conferir && <FormBaixa c={c} s={conferir} conferir aoFechar={() => setConferir(null)} />}
    </div>
  )
}
