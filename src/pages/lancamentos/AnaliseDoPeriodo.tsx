/**
 * A análise de um período (pedido do dono, 02/12/2026): a pessoa liga "Analisar período" no calendário de Lançamentos,
 * escolhe o primeiro e o último dia (tocando no calendário ou nos campos de data, que passam de um mês para o outro) e a
 * análise sai na hora: quanto entrou, quanto gastou (na conta e no cartão), o que sobrou, e o que o Kairo viu no período
 * (comparação com os dias de antes, para onde foi o dinheiro, maior gasto, dívidas feitas e pagas, empréstimos, o guardado,
 * o que ainda vai cair no cartão e os meses que parecem mal lançados).
 *
 * As contas saem de `lib/periodo.ts` (com a regra de cada lançamento do Cairo). Aqui só se escreve.
 */
import type { CSSProperties } from 'react'
import { Icone } from '../../components/Icone'
import { Kairo } from '../../components/Kairo'
import { Numero } from '../../components/Numero'
import { fmtDataCurta, fmtDataLonga, fmtValor, MESES_NOME } from '../../lib/format'
import { diasNoPeriodo, somarDias, type AnaliseDoPeriodo } from '../../lib/periodo'
import { SEM_CATEGORIA } from '../../lib/categorias'
import { tx } from '../../lib/textos'
import type { LeituraDoCairo } from '../../cairo'
import type { Humor } from '../../lib/kairo'
import './periodo.css'

interface Achado { id: string; icone: string; texto: string; tom?: 'bom' | 'ruim' | 'atencao' }

const pct = (n: number) => `${Math.round(n * 100)}%`

export function AnaliseDoPeriodo({ a, escolhendoFim, ano, hoje, limites, cairo, aoMudar, aoFechar }: {
  a: AnaliseDoPeriodo
  /** A pessoa tocou no primeiro dia e ainda falta o último. */
  escolhendoFim: boolean
  /** O ano aberto (datas de outro ano levam o ano junto). */
  ano: number
  hoje: string
  limites: { min: string; max: string }
  /** A leitura do Cairo (qualidade dos meses e avisos de contagem); null se ele falhou. */
  cairo: LeituraDoCairo | null
  aoMudar: (p: { de: string; ate: string }) => void
  aoFechar: () => void
}) {
  const data = (iso: string) => (Number(iso.slice(0, 4)) === ano ? fmtDataLonga(iso) : `${fmtDataCurta(iso)} ${iso.slice(0, 4)}`)
  const umDia = a.de === a.ate
  const titulo = umDia ? data(a.de) : tx('De {0} a {1}', data(a.de), data(a.ate))
  const falta = a.resultado < 0
  const semNada = a.lancamentos === 0 && a.agendado.n === 0 && !a.dividas.novas.length

  // atalhos: só os que cabem no que o app tem carregado
  const inicioMes = `${hoje.slice(0, 8)}01`
  const mesPassado = new Date(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 2, 1)
  const iniPassado = `${mesPassado.getFullYear()}-${String(mesPassado.getMonth() + 1).padStart(2, '0')}-01`
  const atalhos = [
    { id: '7', nome: tx('Últimos 7 dias'), de: somarDias(hoje, -6), ate: hoje },
    { id: '30', nome: tx('Últimos 30 dias'), de: somarDias(hoje, -29), ate: hoje },
    { id: 'mes', nome: tx('Este mês'), de: inicioMes, ate: hoje },
    { id: 'passado', nome: tx('Mês passado'), de: iniPassado, ate: somarDias(inicioMes, -1) },
    { id: 'ano', nome: tx('Este ano'), de: `${hoje.slice(0, 4)}-01-01`, ate: hoje },
  ].filter((x) => x.de >= limites.min && x.ate <= limites.max)

  const achados = escolhendoFim || semNada ? [] : oQueOKairoViu(a, cairo, data)
  const topo = a.categorias.slice(0, 5)
  const maiorCat = topo[0]?.total ?? 0
  // a cara do Kairo acompanha o resultado do período
  const humor: Humor = escolhendoFim || a.ateContado === null || semNada ? 'pensando'
    : falta ? 'preocupado' : a.guardouDaRenda !== null && a.guardouDaRenda >= 0.2 ? 'comemorando' : a.resultado > 0 ? 'feliz' : 'calmo'
  // a chave refaz os desenhos (e as animações deles) quando o período muda
  const chave = `${a.de}:${a.ate}`

  return (
    <section className="cartao apd" aria-label={tx('Análise do período')}>
      <header className="apd-cab">
        <span className="apd-icone"><Kairo humor={humor} tamanho={40} vivo /></span>
        <span className="apd-titulo">
          <small>{tx('Análise do período')}</small>
          <strong>{titulo}</strong>
          <small>{a.dias === 1 ? tx('1 dia') : tx('{0} dias', a.dias)}{a.ateContado && a.ateContado < a.ate ? ' · ' + tx('contado até hoje') : ''}</small>
        </span>
        <button className="icone-btn" onClick={aoFechar} aria-label={tx('Fechar a análise')} title={tx('Fechar a análise')}><Icone nome="fechar" tamanho={16} /></button>
      </header>

      <div className="apd-datas">
        <label>
          <span>{tx('De')}</span>
          <input type="date" value={a.de} min={limites.min} max={limites.max} onChange={(e) => e.target.value && aoMudar({ de: e.target.value, ate: a.ate })} />
        </label>
        <label>
          <span>{tx('Até')}</span>
          <input type="date" value={a.ate} min={limites.min} max={limites.max} onChange={(e) => e.target.value && aoMudar({ de: a.de, ate: e.target.value })} />
        </label>
        <div className="apd-atalhos">
          {atalhos.map((x) => (
            <button key={x.id} type="button" className={`apd-atalho ${x.de === a.de && x.ate === a.ate ? 'ativo' : ''}`} onClick={() => aoMudar({ de: x.de, ate: x.ate })}>{x.nome}</button>
          ))}
        </div>
      </div>

      {escolhendoFim ? (
        <p className="apd-dica"><Icone nome="calendario" tamanho={16} /> {tx('Agora toque no último dia do período no calendário.')}</p>
      ) : a.ateContado === null ? (
        <p className="apd-dica"><Icone nome="relogio" tamanho={16} /> {a.agendado.n
          ? tx('Esse período ainda não chegou. Já está marcado: entra {0} e sai {1}.', fmtValor(a.agendado.entra), fmtValor(a.agendado.sai))
          : tx('Esse período ainda não chegou e não há nada marcado para ele.')}</p>
      ) : semNada ? (
        <p className="apd-dica"><Icone nome="info" tamanho={16} /> {tx('Nada lançado nesse período.')}</p>
      ) : (
        <>
          <div className="apd-topo">
            {(a.entrou > 0 || a.gastou > 0) && <Balanca key={chave} entrou={a.entrou} gastou={a.gastou} />}
            <div className="apd-numeros">
              <span className="apd-num entra">
                <small><Icone nome="receber" tamanho={14} /> {tx('Entrou')}</small>
                <b><Numero valor={a.entrou} formato={fmtValor} duracao={900} /></b>
              </span>
              <span className="apd-num sai">
                <small><Icone nome="enviar" tamanho={14} /> {tx('Gastou')}</small>
                <b><Numero valor={a.gastou} formato={fmtValor} duracao={900} /></b>
                {a.gastouNoCartao > 0 && (
                  <span className="apd-num-partes" role="img" aria-label={tx('{0} na conta · {1} no cartão', fmtValor(a.gastouNaConta), fmtValor(a.gastouNoCartao))}>
                    <i className="na-conta" style={{ flexGrow: a.gastouNaConta }} /><i className="no-cartao" style={{ flexGrow: a.gastouNoCartao }} />
                  </span>
                )}
                {a.gastouNoCartao > 0 && <em>{tx('{0} na conta · {1} no cartão', fmtValor(a.gastouNaConta), fmtValor(a.gastouNoCartao))}</em>}
              </span>
              <span className={`apd-num ${falta ? 'sai' : 'entra'} apd-resultado`}>
                <small><Icone nome={falta ? 'desce' : 'sobe'} tamanho={14} /> {falta ? tx('Faltou') : tx('Sobrou')}</small>
                <b><Numero valor={Math.abs(a.resultado)} formato={fmtValor} duracao={900} /></b>
                {a.guardouDaRenda !== null && !falta && a.resultado > 0 && (
                  <>
                    <span className="apd-num-medidor" role="img" aria-label={tx('{0} do que entrou', pct(a.guardouDaRenda))}><i style={{ '--p': Math.min(1, a.guardouDaRenda) } as CSSProperties} /></span>
                    <em>{tx('{0} do que entrou', pct(a.guardouDaRenda))}</em>
                  </>
                )}
              </span>
            </div>
          </div>

          {a.serie.length > 1 && a.gastou > 0 && <Ritmo key={chave} a={a} data={data} />}

          {(topo.length > 0 || a.anterior) && (
            <div className="apd-par">
              {topo.length > 0 && (
                <div className="apd-cats">
                  <h4>{tx('Para onde foi')}</h4>
                  <div className="apd-cats-corpo">
                    <Rosca key={chave} a={a} />
                    <div className="apd-cats-lista">
                      {topo.map((k, i) => (
                        <div key={k.id} className="apd-cat" style={{ '--c': k.cor || SEM_CATEGORIA.cor, '--p': maiorCat ? k.total / maiorCat : 0, '--i': i } as CSSProperties}>
                          <span className="apd-cat-nome"><i className="apd-cat-ponto" />{k.id === 'sem' ? SEM_CATEGORIA.nome : k.nome}</span>
                          <span className="apd-cat-valor">{fmtValor(k.total)}<small>{a.gastou ? pct(k.total / a.gastou) : ''}</small></span>
                          <span className="apd-cat-barra"><i /></span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {a.anterior && <AntesEAgora key={chave} a={a} />}
            </div>
          )}

          {achados.length > 0 && (
            <div className="apd-achados">
              <h4>{tx('O que o Kairo viu')}</h4>
              <ul>
                {achados.map((x, i) => (
                  <li key={x.id} className={x.tom ?? ''} style={{ animationDelay: `${300 + i * 60}ms` }}>
                    <span className="apd-achado-ic"><Icone nome={x.icone} tamanho={15} /></span>
                    <span>{x.texto}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

        </>
      )}
    </section>
  )
}

/**
 * A balança: o que entrou num prato (moedas verdes), o que foi gasto no outro (vermelhas). O braço pende para o lado mais
 * pesado, balançando um pouco antes de parar; as moedas caem uma a uma. Desenho só: os números estão ao lado.
 */
function Balanca({ entrou, gastou }: { entrou: number; gastou: number }) {
  const maior = Math.max(entrou, gastou, 0.01)
  // até 14 graus, positivo quando o lado do gasto desce; a diferença é ampliada (17% já inclina uns 7 graus) e qualquer
  // diferença de verdade (1% ou mais) inclina pelo menos 3, para se ver de longe para que lado pendeu
  const dif = (gastou - entrou) / maior
  const ang = Math.abs(dif) < 0.01 ? 0 : Math.sign(dif) * Math.max(3, Math.min(14, Math.abs(dif) * 40))
  const BRACO = 74
  const dy = Math.sin((ang * Math.PI) / 180) * BRACO
  const moedas = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.round((v / maior) * 6)))
  const pilha = (n: number, cx: number, lado: 'entra' | 'sai') => Array.from({ length: n }, (_, k) => (
    <ellipse key={k} className={`apd-moeda ${lado}`} cx={cx + (k % 2 ? 2 : -2)} cy={-6 - k * 6} rx="15" ry="5" style={{ '--k': k } as CSSProperties} />
  ))
  return (
    <svg className="apd-balanca-desenho" viewBox="0 0 220 168" role="img" aria-label={tx('Entrou {0} e gastou {1}', fmtValor(entrou), fmtValor(gastou))}
      style={{ '--ang': `${ang}deg`, '--dy': `${dy}px`, '--dy-esq': `${-dy}px` } as CSSProperties}>
      {/* o pé e a coluna */}
      <path className="apd-bal-pe" d="M78 160 Q110 146 142 160 Z" />
      <rect className="apd-bal-coluna" x="106" y="40" width="8" height="114" rx="4" />
      {/* o braço, que gira no topo da coluna */}
      <g className="apd-bal-braco">
        <rect x={110 - BRACO - 4} y="36" width={BRACO * 2 + 8} height="7" rx="3.5" />
      </g>
      <circle className="apd-bal-pino" cx="110" cy="39" r="7" />
      {/* os pratos ficam de pé: só sobem e descem com a ponta do braço */}
      <g className="apd-bal-prato esq">
        <path className="apd-bal-fio" d={`M${110 - BRACO} 40 L${110 - BRACO - 22} 96 M${110 - BRACO} 40 L${110 - BRACO + 22} 96`} />
        <g transform={`translate(${110 - BRACO} 100)`}>
          {pilha(moedas(entrou), 0, 'entra')}
          <path className="apd-bal-bacia entra" d="M-30 -4 H30 Q26 10 0 10 Q-26 10 -30 -4 Z" />
        </g>
      </g>
      <g className="apd-bal-prato dir">
        <path className="apd-bal-fio" d={`M${110 + BRACO} 40 L${110 + BRACO - 22} 96 M${110 + BRACO} 40 L${110 + BRACO + 22} 96`} />
        <g transform={`translate(${110 + BRACO} 100)`}>
          {pilha(moedas(gastou), 0, 'sai')}
          <path className="apd-bal-bacia sai" d="M-30 -4 H30 Q26 10 0 10 Q-26 10 -30 -4 Z" />
        </g>
      </g>
    </svg>
  )
}

/** As datas curtas do eixo ("3 dez"). */
const curta = (iso: string) => fmtDataCurta(iso)

/**
 * O ritmo dos dias: uma barra por dia (ou por mês, num período longo) com o que foi gasto; o dia mais caro em destaque, a
 * linha da média e um pontinho verde nos dias em que entrou dinheiro. As barras crescem da esquerda para a direita.
 */
function Ritmo({ a, data }: { a: AnaliseDoPeriodo; data: (iso: string) => string }) {
  const porMes = a.serie.length > 62
  const barras = porMes
    ? [...a.serie.reduce((m, d) => {
      const k = d.data.slice(0, 7)
      const x = m.get(k) ?? { data: `${k}-01`, entrou: 0, gastou: 0 }
      x.entrou += d.entrou; x.gastou += d.gastou
      return m.set(k, x)
    }, new Map<string, { data: string; entrou: number; gastou: number }>()).values()]
    : a.serie
  const max = Math.max(...barras.map((b) => b.gastou), 0.01)
  const pico = barras.reduce((p, b, i) => (b.gastou > barras[p].gastou ? i : p), 0)
  const media = porMes ? 0 : a.mediaPorDia
  const nome = (iso: string) => (porMes ? `${MESES_NOME[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : data(iso))
  const passo = Math.max(1, Math.ceil(barras.length / 40))
  const rotulos = barras.length <= 7 ? barras.map((_, i) => i) : [0, Math.floor((barras.length - 1) / 2), barras.length - 1]
  return (
    <div className="apd-ritmo">
      <div className="apd-ritmo-cab">
        <h4>{porMes ? tx('Gasto de cada mês') : tx('Gasto de cada dia')}</h4>
        {!porMes && <span className="apd-ritmo-media"><i /> {tx('Média: {0} por dia', fmtValor(media))}</span>}
        {!porMes && a.diasSemGasto > 0 && <span className="apd-ritmo-zero"><i /> {tx('Dia sem gasto')}</span>}
      </div>
      <div className="apd-ritmo-area" role="img" aria-label={tx('O mais caro: {0}, {1}', nome(barras[pico].data), fmtValor(barras[pico].gastou))}
        style={{ '--n': barras.length, '--media': media / max } as CSSProperties}>
        {media > 0 && <span className="apd-ritmo-linha" />}
        {barras.map((b, i) => (
          <span key={b.data} className={`apd-ritmo-col ${i === pico ? 'pico' : ''} ${b.gastou === 0 ? 'zero' : ''}`} title={`${nome(b.data)}: ${fmtValor(b.gastou)}`}
            style={{ '--h': b.gastou / max, '--i': Math.floor(i / passo) } as CSSProperties}>
            {i === pico && <b className="apd-ritmo-pico">{fmtValor(b.gastou)}</b>}
            <i className="apd-ritmo-barra" />
            {b.entrou > 0 && <i className="apd-ritmo-entrou" title={`${tx('Entrou')}: ${fmtValor(b.entrou)}`} />}
          </span>
        ))}
      </div>
      <div className="apd-ritmo-eixo" style={{ '--n': barras.length } as CSSProperties}>
        {rotulos.map((i) => <span key={i} style={{ gridColumn: `${i + 1} / span 1` } as CSSProperties}>{porMes ? MESES_NOME[Number(barras[i].data.slice(5, 7)) - 1].slice(0, 3) : curta(barras[i].data)}</span>)}
      </div>
    </div>
  )
}

/** Para onde foi, em rosca: as maiores categorias e o resto em "Outros"; no meio, o total gasto. As fatias se desenham em volta. */
function Rosca({ a }: { a: AnaliseDoPeriodo }) {
  const R = 42, C = 2 * Math.PI * R
  const topo = a.categorias.slice(0, 5)
  const resto = a.categorias.slice(5).reduce((s, k) => s + k.total, 0)
  const fatias = [...topo.map((k) => ({ id: k.id, cor: k.cor || SEM_CATEGORIA.cor, total: k.total })), ...(resto > 0 ? [{ id: 'outros', cor: 'var(--texto-3)', total: resto }] : [])]
  const soma = fatias.reduce((s, f) => s + f.total, 0) || 1
  const folga = fatias.length > 1 ? 2.5 : 0
  let ini = 0
  return (
    <div className="apd-rosca">
      <svg viewBox="0 0 110 110" aria-hidden="true">
        <circle cx="55" cy="55" r={R} className="apd-rosca-fundo" />
        {fatias.map((f, i) => {
          const len = Math.max(0.5, (f.total / soma) * C - folga)
          const el = (
            <circle key={f.id} cx="55" cy="55" r={R} className="apd-rosca-fatia"
              style={{ stroke: f.cor, strokeDasharray: `${len} ${C}`, strokeDashoffset: -ini, '--len': len, '--C': C, '--i': i } as CSSProperties} />
          )
          ini += (f.total / soma) * C
          return el
        })}
      </svg>
      <span className="apd-rosca-meio">
        <b>{fmtValor(a.gastou)}</b>
        <small>{tx('gasto no total')}</small>
      </span>
    </div>
  )
}

/** Os mesmos dias logo antes: duas barras de gasto lado a lado e quanto mudou. */
function AntesEAgora({ a }: { a: AnaliseDoPeriodo }) {
  const ant = a.anterior!
  const n = diasNoPeriodo(ant.de, ant.ate)
  const max = Math.max(ant.gastou, a.gastou, ant.entrou, a.entrou, 0.01)
  const dif = ant.gastou > 0 ? a.gastou / ant.gastou - 1 : null
  const tom = dif === null || Math.abs(dif) < 0.05 ? 'igual' : dif > 0 ? 'ruim' : 'bom'
  const linha = (rotulo: string, entrou: number, gastou: number, agora: boolean) => (
    <div className={`apd-aa-linha ${agora ? 'agora' : ''}`}>
      <span className="apd-aa-rotulo">{rotulo}</span>
      <span className="apd-aa-barras">
        <span className="apd-aa-barra entra" style={{ '--p': entrou / max } as CSSProperties}><i /><small>{fmtValor(entrou)}</small></span>
        <span className="apd-aa-barra sai" style={{ '--p': gastou / max } as CSSProperties}><i /><small>{fmtValor(gastou)}</small></span>
      </span>
    </div>
  )
  return (
    <div className="apd-aa">
      <h4>{tx('Comparado com os {0} dias antes', n)}</h4>
      <span className={`apd-aa-selo ${tom}`}>
        <Icone nome={tom === 'ruim' ? 'sobe' : tom === 'bom' ? 'desce' : 'balanca'} tamanho={15} />
        {dif === null || tom === 'igual' ? tx('Gasto quase igual') : dif > 0 ? tx('Gasto {0} maior', pct(dif)) : tx('Gasto {0} menor', pct(-dif))}
      </span>
      {linha(tx('Antes'), ant.entrou, ant.gastou, false)}
      {linha(tx('Agora'), a.entrou, a.gastou, true)}
      <span className="apd-aa-legenda"><i className="entra" /> {tx('Entrou')} <i className="sai" /> {tx('Gastou')}</span>
    </div>
  )
}

/** As frases do período, da mais importante para a menor. Cada uma só aparece quando tem o que dizer. */
function oQueOKairoViu(a: AnaliseDoPeriodo, cairo: LeituraDoCairo | null, data: (iso: string) => string): Achado[] {
  const out: Achado[] = []
  const dias = a.diasContados

  // o resultado
  if (a.entrou > 0 && a.resultado < 0) out.push({ id: 'resultado', icone: 'alerta', tom: 'ruim', texto: tx('Você gastou {0} a mais do que entrou.', fmtValor(-a.resultado)) })
  else if (a.entrou > 0 && a.guardouDaRenda !== null && a.guardouDaRenda >= 0.2) out.push({ id: 'resultado', icone: 'estrela', tom: 'bom', texto: tx('Sobraram {0} de cada 100 que entraram. Bom período.', Math.round(a.guardouDaRenda * 100)) })
  else if (a.entrou === 0 && a.gastou > 0) out.push({ id: 'resultado', icone: 'info', tom: 'atencao', texto: tx('Não entrou nada nesse período: tudo o que foi gasto saiu do que você já tinha.') })

  // comparação com os mesmos dias logo antes
  if (a.anterior && a.anterior.gastou > 0 && a.gastou > 0) {
    const dif = a.gastou / a.anterior.gastou - 1
    const nDias = diasNoPeriodo(a.anterior.de, a.anterior.ate)
    if (Math.abs(dif) >= 0.05) {
      out.push(dif > 0
        ? { id: 'anterior', icone: 'sobe', tom: dif >= 0.2 ? 'ruim' : 'atencao', texto: tx('Gastou {0} a mais que nos {1} dias antes ({2}).', pct(dif), nDias, fmtValor(a.anterior.gastou)) }
        : { id: 'anterior', icone: 'desce', tom: 'bom', texto: tx('Gastou {0} a menos que nos {1} dias antes ({2}).', pct(-dif), nDias, fmtValor(a.anterior.gastou)) })
    } else out.push({ id: 'anterior', icone: 'balanca', texto: tx('Gastou quase o mesmo que nos {0} dias antes ({1}).', nDias, fmtValor(a.anterior.gastou)) })
  }

  // para onde foi
  const k = a.categorias[0]
  if (k && a.gastou > 0 && a.categorias.length > 1) {
    out.push({ id: 'categoria', icone: 'barras', texto: tx('A maior parte foi para {0}: {1}, {2} do que você gastou.', k.id === 'sem' ? SEM_CATEGORIA.nome : k.nome, fmtValor(k.total), pct(k.total / a.gastou)) })
  }
  if (a.maiorGasto && a.lancamentos > 1) {
    const g = a.maiorGasto
    out.push({ id: 'maior', icone: g.noCartao ? 'cartao' : 'enviar', texto: g.noCartao
      ? tx('O maior gasto foi {0}, {1}, no cartão em {2}.', g.descricao || tx('uma compra'), fmtValor(g.valor), data(g.data))
      : tx('O maior gasto foi {0}, {1}, em {2}.', g.descricao || tx('uma saída'), fmtValor(g.valor), data(g.data)) })
  }
  if (dias > 1 && a.gastou > 0) {
    out.push({ id: 'media', icone: 'calculadora', texto: a.diasSemGasto > 0
      ? tx('Média de {0} por dia. Em {1} dos {2} dias você não gastou nada.', fmtValor(a.mediaPorDia), a.diasSemGasto, dias)
      : tx('Média de {0} por dia, com gasto em todos os dias.', fmtValor(a.mediaPorDia)) })
  }
  if (a.diaMaisCaro && dias > 2 && a.diaMaisCaro.valor > a.mediaPorDia * 2) {
    out.push({ id: 'dia', icone: 'calendario', texto: tx('O dia mais caro foi {0}: {1}.', data(a.diaMaisCaro.data), fmtValor(a.diaMaisCaro.valor)) })
  }

  // cartão
  if (a.compras.quantas > 0) {
    const compras = a.compras.quantas === 1 ? tx('1 compra no cartão ({0})', fmtValor(a.gastouNoCartao)) : tx('{0} compras no cartão ({1})', a.compras.quantas, fmtValor(a.gastouNoCartao))
    out.push({ id: 'cartao', icone: 'cartao', tom: a.compras.aindaVaiCair > 0 ? 'atencao' : undefined, texto: a.compras.aindaVaiCair > 0
      ? tx('{0}. Ainda vão cair {1} nas próximas faturas.', compras, fmtValor(a.compras.aindaVaiCair))
      : compras + '.' })
  }

  // dívidas
  const novas = a.dividas.novas
  if (novas.length === 1) out.push({ id: 'novas', icone: 'divida', tom: 'atencao', texto: tx('Começou uma dívida nova: {0}, de {1}.', novas[0].nome, fmtValor(novas[0].valor)) })
  else if (novas.length > 1) out.push({ id: 'novas', icone: 'divida', tom: 'atencao', texto: tx('Começaram {0} dívidas novas, somando {1} (a maior: {2}).', novas.length, fmtValor(novas.reduce((s, d) => s + d.valor, 0)), novas[0].nome) })
  if (a.dividas.pegouEmprestado > 0) out.push({ id: 'emprestado', icone: 'divida', tom: 'atencao', texto: tx('Entraram {0} de empréstimo. Não contei como renda: é dinheiro que volta a sair.', fmtValor(a.dividas.pegouEmprestado)) })
  if (a.dividas.pagou > 0) out.push({ id: 'pagou', icone: 'check', tom: 'bom', texto: a.dividas.pagamentos === 1 ? tx('Pagou {0} de dívida.', fmtValor(a.dividas.pagou)) : tx('Pagou {0} de dívidas, em {1} pagamentos.', fmtValor(a.dividas.pagou), a.dividas.pagamentos) })

  // dinheiro que só mudou de lugar
  if (a.emprestou > 0) out.push({ id: 'emprestou', icone: 'acordo', texto: tx('Emprestou {0} a alguém. Não contei como gasto.', fmtValor(a.emprestou)) })
  if (a.recebeuDeVolta > 0) out.push({ id: 'devolveram', icone: 'receber', texto: tx('Recebeu de volta {0} do que tinha emprestado. Não contei como renda.', fmtValor(a.recebeuDeVolta)) })
  if (a.guardou > 0) out.push({ id: 'guardou', icone: 'cofre', tom: 'bom', texto: tx('Guardou {0} na caixinha ou na reserva.', fmtValor(a.guardou)) })
  if (a.agendado.n > 0) out.push({ id: 'agendado', icone: 'relogio', texto: tx('Até o fim do período ainda está marcado: entra {0} e sai {1}.', fmtValor(a.agendado.entra), fmtValor(a.agendado.sai)) })

  // a qualidade do que foi lançado, pelo Cairo
  if (cairo) {
    const mesesDoPeriodo = new Set<string>()
    for (let d = a.de.slice(0, 7); d <= (a.ateContado ?? a.ate).slice(0, 7); d = somarDias(`${d}-28`, 7).slice(0, 7)) mesesDoPeriodo.add(d)
    const fracos = cairo.qualidade.meses.filter((m) => mesesDoPeriodo.has(m.mes) && m.gastos === 'parcial' && !m.incerto && m.declarado !== 'completo')
    if (fracos.length) {
      const nomes = fracos.map((m) => MESES_NOME[Number(m.mes.slice(5, 7)) - 1]).join(', ')
      out.push({ id: 'qualidade', icone: 'exclamacao', tom: 'atencao', texto: fracos.length === 1
        ? tx('{0} tem bem menos saídas lançadas do que o seu normal. Se faltou lançar algo, os números ficam baixos.', nomes)
        : tx('{0} têm bem menos saídas lançadas do que o seu normal. Se faltou lançar algo, os números ficam baixos.', nomes) })
    }
    const dobro = cairo.contagem.avisos.find((m) => m.codigo === 'contagem.fatura-lancada-como-gasto' && typeof m.params.dia === 'string' && m.params.dia >= a.de && m.params.dia <= a.ate)
    if (dobro && a.compras.quantas > 0) out.push({ id: 'dobro', icone: 'alerta', tom: 'atencao', texto: tx('Parece que a fatura paga em {0} também foi lançada como saída: esse dinheiro pode estar contado duas vezes.', data(String(dobro.params.dia))) })
  }
  return out
}
