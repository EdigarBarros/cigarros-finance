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
import { fmtDataCurta, fmtDataLonga, fmtValor, MESES_NOME } from '../../lib/format'
import { diasNoPeriodo, somarDias, type AnaliseDoPeriodo } from '../../lib/periodo'
import { SEM_CATEGORIA } from '../../lib/categorias'
import { tx } from '../../lib/textos'
import type { LeituraDoCairo } from '../../cairo'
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

  return (
    <section className="cartao apd" aria-label={tx('Análise do período')}>
      <header className="apd-cab">
        <span className="apd-icone"><Icone nome="kairo" tamanho={22} /></span>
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
          <div className="apd-numeros">
            <span className="apd-num entra">
              <small><Icone nome="receber" tamanho={14} /> {tx('Entrou')}</small>
              <b>{fmtValor(a.entrou)}</b>
            </span>
            <span className="apd-num sai">
              <small><Icone nome="enviar" tamanho={14} /> {tx('Gastou')}</small>
              <b>{fmtValor(a.gastou)}</b>
              {a.gastouNoCartao > 0 && <em>{tx('{0} na conta · {1} no cartão', fmtValor(a.gastouNaConta), fmtValor(a.gastouNoCartao))}</em>}
            </span>
            <span className={`apd-num ${falta ? 'sai' : 'entra'} apd-resultado`}>
              <small><Icone nome={falta ? 'desce' : 'sobe'} tamanho={14} /> {falta ? tx('Faltou') : tx('Sobrou')}</small>
              <b>{fmtValor(Math.abs(a.resultado))}</b>
              {a.guardouDaRenda !== null && !falta && a.resultado > 0 && <em>{tx('{0} do que entrou', pct(a.guardouDaRenda))}</em>}
            </span>
          </div>

          {(a.entrou > 0 || a.gastou > 0) && (
            <div className="apd-balanca" role="img" aria-label={tx('Entrou {0} e gastou {1}', fmtValor(a.entrou), fmtValor(a.gastou))}>
              <i className="entra" style={{ flexGrow: a.entrou }} />
              <i className="sai" style={{ flexGrow: a.gastou }} />
            </div>
          )}

          {achados.length > 0 && (
            <div className="apd-achados">
              <h4>{tx('O que o Kairo viu')}</h4>
              <ul>
                {achados.map((x, i) => (
                  <li key={x.id} className={x.tom ?? ''} style={{ animationDelay: `${i * 45}ms` }}>
                    <span className="apd-achado-ic"><Icone nome={x.icone} tamanho={15} /></span>
                    <span>{x.texto}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {topo.length > 0 && (
            <div className="apd-cats">
              <h4>{tx('Para onde foi')}</h4>
              {topo.map((k) => (
                <div key={k.id} className="apd-cat" style={{ '--c': k.cor || SEM_CATEGORIA.cor, '--p': maiorCat ? k.total / maiorCat : 0 } as CSSProperties}>
                  <span className="apd-cat-nome">{k.id === 'sem' ? SEM_CATEGORIA.nome : k.nome}</span>
                  <span className="apd-cat-valor">{fmtValor(k.total)}<small>{a.gastou ? pct(k.total / a.gastou) : ''}</small></span>
                  <span className="apd-cat-barra"><i /></span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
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
