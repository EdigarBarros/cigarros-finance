/**
 * Consultor no celular. A proposta do Consultor é montar a própria tela (lib/jornada.ts escolhe os blocos e a ordem pelo
 * capítulo da vida financeira da pessoa; lib/composicao.ts escolhe o desenho e o tamanho de cada descoberta; lib/gosto.ts
 * aprende com o que a pessoa faz), então aqui o celular NÃO impõe cartões nem ordem: só põe o topo colorido com o capítulo
 * e o veredito do próprio Consultor (a nota e o plano de ação) e as ações, e logo abaixo vem a tela que ele montou, com as
 * mesmas peças e na mesma ordem da tela do computador (pages/Analise.tsx, SecoesDoConsultor).
 */
import { useRef, useState } from 'react'
import { faturaDoDestino } from '../../lib/faturasAPagar'
import { Planejamento } from '../../components/Planejamento'
import { Interruptor } from '../../components/ui'
import { semMovimento, useMovimento } from '../../lib/tema'
import { tx } from '../../lib/textos'
import { BLOCOS_DO_CONSULTOR_MOVEL, BotaoAtualizar, InterruptorDoKairo, OQueMudou, SecoesDoConsultor, useDesdeAUltimaVisita, useFestaDaFase, useHumorDoKairo, usePlanejarAoAbrir, useRedesenho } from '../../pages/Analise'
import { KairoMarca } from '../../components/Kairo'
import { KairoArrancavel } from '../../components/KairoArrancavel'
import { KairoApresentacao } from '../../components/KairoApresentacao'
import { CartaoDoAno } from '../../components/CartaoDoAno'
import { useTelaViva } from '../../pages/AnaliseTela'
import { useMaisDoKairo } from '../../pages/analiseApoio'
import { useJornada } from '../../pages/Jornada'
import type { IdCapitulo } from '../../lib/jornada'
import type { Ctx } from '../../pages/contexto'
import '../../pages/analise.css'
import { BotoesDeAcao, HeroDeslizante, type Acao, type PaginaDoHero } from '../primitivas'
import type { Tom } from '../tom'

/**
 * Leva a tela até uma parte do Consultor (o plano, o objetivo). Os cartões fora da vista só ganham a altura de verdade quando
 * chegam perto dela (content-visibility, movel.css): no caminho o alvo muda de lugar, então a rolagem se acerta no fim.
 */
const irAte = (seletor: string) => {
  const el = document.querySelector(seletor)
  if (!el) return
  const suave = !semMovimento()
  el.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' })
  window.setTimeout(() => {
    const b = el.getBoundingClientRect()
    if (b.top < 0 || b.top > window.innerHeight * 0.3) el.scrollIntoView({ block: 'start', behavior: 'auto' })
  }, suave ? 600 : 50)
}

export function ConsultorMovel({ c, aoMudarTom }: { c: Ctx; aoMudarTom: (t: Tom, cor?: string) => void }) {
  const a = c.analise
  const nivel = c.perfil.detalhe
  const movimento = useMovimento()
  const anoNoTopo = c.analiseDoAno.estado.pronto && !c.analiseDoAno.vista
  const desdeAVisita = useDesdeAUltimaVisita(c.idUsuario, a)
  // a tela que o Consultor monta (a mesma da aba do computador): o gosto é lido na abertura e gravado ao sair
  const tela = useTelaViva(c, a)
  const [planejando, setPlanejando] = useState(false)
  const [resumoInteiro, setResumoInteiro] = useState(false)
  // o Kairo redesenha a tela (pages/Analise.tsx, useRedesenho): ele sai da faixa dele e, ao abrir a aba, a tela rola até a obra
  const raiz = useRef<HTMLDivElement>(null)
  const obra = useRedesenho(c, desdeAVisita, tela, { raiz, blocos: BLOCOS_DO_CONSULTOR_MOVEL, casa: '.an-kairo-faixa .kairo', ancora: '.an-kairo-faixa', pausada: planejando }) // sem-tx
  // os passos do plano que falam do Planejamento (destino 'analise') abrem a mesa em vez de navegar
  const irPara: Ctx['irPara'] = (p) => (p === 'analise' ? setPlanejando(true) : c.irPara(p))
  usePlanejarAoAbrir(c, setPlanejando)
  const humor = useHumorDoKairo(c)
  const pl = a.planoDoMes
  // o capítulo da vida financeira (lib/jornada.ts): monta a tela e abre o topo
  const j = useJornada(a)
  const festa = useFestaDaFase(c, j, obra.fase === 'parada' || obra.fase === 'pronta', planejando)
  // o plano e o objetivo podem estar em "Ver mais do Kairo": o atalho abre antes de rolar até eles
  const [mais, setMais] = useMaisDoKairo()
  const irAteAbrindo = (seletor: string) => {
    if (document.querySelector(seletor)) { irAte(seletor); return }
    setMais(true)
    window.setTimeout(() => irAte(seletor), 60)
  }
  const PLANO = '.consultor-movel .an-plano, .consultor-movel .an-passo' // sem-tx

  // ---------- topo: o capítulo e o veredito do próprio Consultor ----------
  const paginas: PaginaDoHero[] = [
    ...(!c.contaNova ? [{
      id: 'capitulo', tom: TOM_DO_CAPITULO[j.capitulo.id], rotulo: tx('Capítulo {0}', j.numero), valor: j.capitulo.nome, sub: j.titulo,
      ...(j.folego !== null ? { pilula: { texto: tx('Fôlego {0}', j.folego), acao: () => irAte('.consultor-movel .jn-abertura') } } : {}),
    }] : []),
    a.nota !== null
      ? { id: 'nota', tom: a.tom === 'bom' ? 'sobra' : a.tom === 'ruim' ? 'falta' : 'dividas', rotulo: tx('Saúde do seu dinheiro'), valor: `${a.nota}/100`, sub: a.rotulo }
      : { id: 'nota', tom: 'invest', rotulo: tx('Saúde do seu dinheiro'), valor: '—', sub: tx('Lance mais um mês e o Kairo começa a dar a nota.') },
    // o plano do mês que a pessoa montou (ou o convite para montar), logo depois da nota
    ...(a.quadros ? [{
      id: 'planejar', tom: (pl?.placar.fechado ? 'sobra' : 'invest') as Tom, rotulo: tx('Seu plano do mês'),
      valor: pl ? tx('{0}% com dinheiro', pl.placar.pct) : tx('Sem plano'),
      sub: pl?.proximo ? tx('Próximo: {0}', pl.proximo.pagar.map((x) => x.nome).slice(0, 2).join(', ')) : tx('Diga com qual dinheiro sai cada conta.'),
      pilula: { texto: pl ? tx('Abrir o plano') : tx('Planejar o mês'), acao: () => setPlanejando(true) },
    }] : []),
    ...(a.acoes.length ? [{
      id: 'plano', tom: 'invest' as const, rotulo: tx('Seu plano de ação'),
      valor: a.acoes.length === 1 ? tx('1 passo') : tx('{0} passos', a.acoes.length), sub: a.acoes[0].titulo,
      pilula: { texto: tx('Ver o plano'), acao: () => irAteAbrindo(PLANO) },
    }] : []),
  ]
  const acoes: Acao[] = c.contaNova ? [
    { id: 'lancar', icone: 'mais', rotulo: tx('Lançar'), acao: () => c.novoLancamento('saida') },
    { id: 'importar', icone: 'relatorio', rotulo: tx('Importar'), acao: c.importarExtrato },
  ] : [
    { id: 'planejar', icone: 'calendario', rotulo: tx('Planejar'), acao: () => setPlanejando(true) },
    { id: 'plano', icone: 'ideia', rotulo: tx('Plano'), acao: () => irAteAbrindo(PLANO) },
    { id: 'objetivo', icone: 'meta', rotulo: tx('Objetivo'), acao: () => irAteAbrindo('.consultor-movel .an-obj, .consultor-movel .an-obj-faixa') },
    { id: 'avisos', icone: 'sino', rotulo: c.avisosDaAnalise ? tx('Avisos ligados') : tx('Avisos desligados'), acao: () => c.mudarAvisosDaAnalise(!c.avisosDaAnalise) },
  ]

  return (
    <div ref={raiz} className={`pagina analise obra-raiz an-${nivel} consultor-movel capitulo-${j.capitulo.id} ${movimento === 'reduzido' ? 'parado' : ''}`}>
      {obra.camada}
      <HeroDeslizante paginas={paginas} aoMudar={(p) => aoMudarTom(p.tom)} />
      <BotoesDeAcao acoes={acoes} />
      {!c.contaNova && <div className="an-kairo-faixa">
        {/* ele reage a tudo e dá para arrancá-lo da faixa com o dedo (components/KairoArrancavel.tsx) */}
        <KairoArrancavel humor={obra.fase !== 'parada' && obra.fase !== 'pronta' ? 'pensando' : humor} tamanho={46} travado={obra.fase !== 'parada' && obra.fase !== 'pronta'} />
        <span>
          <KairoMarca sub={false} />
          {/* o resumo em 2 linhas; tocar mostra inteiro */}
          <button className={`an-kairo-resumo ${resumoInteiro ? 'inteiro' : ''}`} onClick={() => setResumoInteiro(!resumoInteiro)} aria-expanded={resumoInteiro}>
            {a.resumo[0] ?? tx('Estou de olho nos seus números.')}
          </button>
        </span>
        <BotaoAtualizar obra={obra} compacto />
      </div>}

      {c.contaNova ? (
        <section className="cartao an-vazio an-apresenta">
          <KairoApresentacao />
          <h2>{tx('O Kairo começa no primeiro lançamento')}</h2>
          <p>{tx('Lance o que entra e o que sai. A cada lançamento, os gráficos se refazem sozinhos.')}</p>
        </section>
      ) : (
        <div className="consultor-movel-tela">
          {/* a Análise do ano pronta e ainda não vista abre a tela; vista ("Rever") ou trancada, fica no fim */}
          {anoNoTopo && <CartaoDoAno a={c.analiseDoAno} />}
          {/* daqui para baixo, a tela que o Consultor montou: mesmas peças e mesma ordem do computador */}
          {obra.noTopo && <OQueMudou reanalise={c.reanalise} desdeAVisita={desdeAVisita} max={nivel === 'detalhado' ? 4 : 3} fase={obra.fase} />}
          <SecoesDoConsultor c={c} j={j} tela={tela} irPara={irPara} aoPlanejar={() => setPlanejando(true)} mais={mais} aoMais={setMais}
            depoisDaAbertura={!obra.noTopo && <OQueMudou reanalise={c.reanalise} desdeAVisita={desdeAVisita} max={nivel === 'detalhado' ? 4 : 2} />} />
          {!anoNoTopo && <CartaoDoAno a={c.analiseDoAno} />}
          <footer className="an-rodape">
            <label className="an-avisos">
              <Interruptor ligado={c.avisosDaAnalise} aoMudar={c.mudarAvisosDaAnalise} rotulo={tx('Avisar quando a análise mudar')} />
              <span>{tx('Avisar quando a análise mudar')}</span>
            </label>
            <InterruptorDoKairo c={c} />
            <p>{tx('Orientações de educação financeira, feitas com o que você lançou. Não é recomendação de investimento.')}</p>
          </footer>
        </div>
      )}
      {planejando && (
        <Planejamento a={a} planejamento={c.planejamento} salvar={c.salvarPlanejamento} aoFechar={() => setPlanejando(false)}
          aoLancarEntrada={() => { setPlanejando(false); c.novoLancamento('entrada') }}
          faturaDe={(d) => faturaDoDestino(c.faturasAPagar, d)}
          aoPagarFatura={(chave) => { setPlanejando(false); c.pagarFatura(chave, undefined, () => setPlanejando(true)) }} />
      )}
      {festa}
    </div>
  )
}

/** A cor do topo em cada capítulo. */
const TOM_DO_CAPITULO: Record<IdCapitulo, Tom> = {
  'primeiros-passos': 'invest', tempestade: 'falta', alerta: 'dividas', virada: 'sobra', reconstrucao: 'dividas', base: 'guardado', crescimento: 'invest', cruzeiro: 'sobra',
}
