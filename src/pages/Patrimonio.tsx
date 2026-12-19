import { CenaCofre } from '../components/Vazios'
import { useMemo, useState } from 'react'
import { caixaDoBanco } from '../lib/calc'
import { gastoMensalMedio } from '../lib/conselheiro'
import { faturaEmAberto } from '../lib/previsao'
import { garantidoDo, hojeLocal, limiteDoCartao } from '../lib/cartoes'
import { comLeitura, lerGuardados, vistaDoLugar } from '../lib/caixinhas'
import { ehGuardado } from '../lib/guardado'
import { COR } from '../lib/charts'
import { fmtDataCurta, fmtValor, LOCAL_DAS_DATAS, MESES_CURTO, MESES_NOME, simbolo, noMeioDaFrase, mesEAno } from '../lib/format'
import { fmtTaxa } from '../lib/dinheiro'
import { converter, infoMoeda } from '../lib/moedas'
import { CATALOGO_BANCOS, PALETA_BANCOS } from '../lib/bancos'
import { mesmoNome, NOME_TIPO_CAIXA } from '../lib/rotulos'
import { grupoDoLugar, lugaresDoBanco, TIPOS_CAIXA, valoresDoBanco, type Banco, type Lancamento, type TipoBase, type TipoCaixa } from '../lib/types'
import { Icone } from '../components/Icone'
import { ItemLancamento } from '../components/ItemLancamento'
import { BancoIcone } from '../components/BancoIcone'
import { Bandeira } from '../components/Bandeira'
import { CartaoIlustrado } from '../components/CartaoIlustrado'
import { Numero } from '../components/Numero'
import { Anel, CampoValor, Cartao, Faisca, Interruptor, Kpi, Modal, Vazio, Palco } from '../components/ui'
import { BarraDividida, Colunas, Rosquinha, Vitrine } from '../components/Vitrine'
import { fmtCurto } from '../lib/visuais'
import { confirmar } from '../lib/avisos'
import type { Ctx } from './contexto'
import { tx } from '../lib/textos'
import { corDoLugar, COR_TIPO, EstrelaPrincipal, ICONE_TIPO, LugaresDoBanco, nomeDoLugar, ResumoDasCaixinhas, textoDaTaxa, useAcoesDoGuardado, type AcaoDoLugar } from './guardado/Caixinhas'

const SEM_BANCO = 'sem'
/** Marcadores para pôr negrito no meio de uma frase traduzida inteira (a ordem das partes muda de um idioma para outro). */
const NEGRITO = ['\uE000', '\uE001']
const comNegrito = (frase: string, ...partes: string[]) =>
  frase.split(/([\uE000\uE001])/).map((x, i) => {
    const k = NEGRITO.indexOf(x)
    return k >= 0 ? <b key={i}>{partes[k]}</b> : x
  })
/** Meses de reserva com uma casa decimal, no jeito da língua da tela (6,5 · 6.5). */
const fmtMeses = (n: number) => n.toLocaleString(LOCAL_DAS_DATAS, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const semAcento = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const contem = (nome: string, busca: string) => semAcento(nome).includes(semAcento(busca.trim()))
const dois = (n: number) => String(n).padStart(2, '0')

/**
 * As contas do Dinheiro guardado (a tela do computador e a do celular usam as mesmas): os saldos de cada banco no mês,
 * gravar um saldo ou confirmar os herdados, os lançamentos de cada banco (compra no cartão conta no banco que pagou a
 * fatura), o total por tipo, o que tem em investimentos e outras moedas, a evolução e quantos meses a reserva cobre. E as
 * caixinhas pelo Cairo (lib/caixinhas.ts): o que dá para tirar, o que está preso, quanto rende e o que foi aprendido.
 */
export function useGuardado(c: Ctx) {
  const { v } = c
  const bancos = c.d.bancos
  const caixa = c.mesEf.caixa
  const herdado = c.mesEf.herdadoDe
  // Ao gravar o mês, o que ele herdou (caixa e moedas) passa a ser dele.
  const salvarCaixa = (id: string, t: TipoCaixa, valor: number) =>
    c.d.salvarMes(c.ano, c.mes, { caixa: { ...caixa, [id]: { ...caixa[id], [t]: valor } }, moedas: c.mesEf.moedas })
  const salvarMoeda = (m: string, valor: number) =>
    c.d.salvarMes(c.ano, c.mes, { caixa, moedas: { ...c.mesEf.moedas, [m]: valor } })
  const confirmar = () => c.d.salvarMes(c.ano, c.mes, { caixa, moedas: c.mesEf.moedas })

  // Compra no cartão não tem banco no lançamento: vale o banco que pagou a fatura (ou, sem ele, o banco do cartão). Compra em
  // fatura ainda aberta não saiu de banco nenhum: fica de fora, como no "Saiu" da Início (`faturaEmAberto`).
  const pagasCartao = new Set(c.cartoes.faturasPagas.map((p) => `${p.cartao_id}|${p.ano}|${p.mes}`))
  const hojeIso = hojeLocal()
  const [anoHoje, mesHoje] = hojeIso.split('-').map(Number)
  const agoraMes = anoHoje * 12 + mesHoje
  const deHoje = c.ano === anoHoje && c.mes === mesHoje
  const bancoDe = (l: (typeof c.lancsMes)[number]) => {
    if (l.banco_id || !l.cartao_id) return l.banco_id ?? null
    const paga = c.cartoes.faturasPagas.find((p) => p.cartao_id === l.cartao_id && p.ano === l.ano && p.mes === l.mes)
    return paga?.banco_id ?? c.cartoes.cartoes.find((k) => k.id === l.cartao_id)?.banco_id ?? null
  }
  const doMes = c.lancsMes.filter((l) => !faturaEmAberto(l, pagasCartao, Boolean(c.v.cartoes), agoraMes))
  const lancsDe = (id: string) =>
    doMes.filter((l) => { const b = bancoDe(l); return id === SEM_BANCO ? !b || !bancos.some((x) => x.id === b) : b === id })
  const soma = (ls: typeof c.lancsMes, t: 'entrada' | 'saida') => ls.filter((l) => l.tipo === t).reduce((a, l) => a + l.valor, 0)
  // Caixinha que vira limite de cartão (limite garantido ligado à caixinha do banco).
  const garantias = (bancoId: string) => c.cartoes.cartoes.filter((k) => k.ativo && k.garantia_caixinha && k.banco_id === bancoId)
  /** O que foi guardado ou resgatado no mês, de um banco (no lugar dele ou saindo da conta dele). */
  const movimentosDe = (id: string) => c.lancsMesComGuardados
    .filter((l) => ehGuardado(l) && (l.guardado_banco_id === id || l.banco_id === id))
    .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''))

  // ----- as caixinhas pelo Cairo -----
  const lancsDoGuardado = useMemo(() => {
    const vistos = new Set<string>()
    return [...c.d.lancs, ...c.d.lancsRecentes].filter((l) => l.guardado_banco_id && !vistos.has(l.id) && vistos.add(l.id))
  }, [c.d.lancs, c.d.lancsRecentes])
  const mesDoSaldo = herdado ? `${herdado[0]}-${dois(herdado[1])}` : `${c.ano}-${dois(c.mes)}`
  const leitura = useMemo(() => lerGuardados({
    bancos, caixa, mes: mesDoSaldo, lancs: lancsDoGuardado, faturasPagas: c.cartoes.faturasPagas, faturasParciais: c.cartoes.parciais,
    cartoes: v.cartoes ? c.cartoes.cartoes : [], indices: c.indices,
    usadoDoCartao: (k) => limiteDoCartao(k, c.cartoes.compras, c.cartoes.faturasPagas, hojeIso, garantidoDo(k, k.banco_id ? caixa[k.banco_id]?.caixinha : 0), c.cartoes.parciais).usado,
  }, hojeIso, c.perfil.moeda), [bancos, caixa, mesDoSaldo, lancsDoGuardado, c.cartoes, v.cartoes, c.indices, hojeIso, c.perfil.moeda])
  const vistaDe = (bancoId: string, tipo: TipoCaixa) => {
    const l = leitura.lugares.find((x) => x.banco === bancoId && x.tipo === tipo)
    return l ? vistaDoLugar(l, bancos.find((b) => b.id === bancoId)?.cofres?.[tipo], hojeIso) : null
  }
  const reais = (x: { centavos: number }) => x.centavos / 100
  const livre = reais(leitura.livre)
  const preso = reais(leitura.preso)
  const rendeNoMes = reais(leitura.rendeNoMes)
  const temLugar = v.bancos && leitura.lugares.some((l) => l.tipo !== 'cc')
  /** O valor que o banco mostra: acerta o saldo do mês e, na caixinha e no mês de hoje, guarda a conferência (o app aprende). */
  const conferir = async (b: Banco, t: TipoCaixa, valor: number) => {
    const ok = await salvarCaixa(b.id, t, valor)
    if (ok && deHoje && t !== 'cc') await c.d.salvarCofre(b.id, t, comLeitura(b.cofres?.[t], hojeIso, valor))
    return ok
  }
  /** Soma o rendimento estimado desde a última conferência (quem não confere com o banco). */
  const somarRendimento = async (b: Banco, t: TipoCaixa, valor: number) => {
    const ok = await salvarCaixa(b.id, t, Math.round(((caixa[b.id]?.[t] ?? 0) + valor) * 100) / 100)
    if (ok) await c.d.salvarCofre(b.id, t, { ...b.cofres?.[t], rendimentoAte: hojeIso })
  }

  const semBanco = lancsDe(SEM_BANCO)
  // as caixinhas criadas pela pessoa somam junto com a caixinha
  const porTipo: Record<TipoBase, number> = { cc: 0, caixinha: 0, reserva: 0 }
  for (const b of bancos) for (const [t, x] of valoresDoBanco(caixa[b.id])) porTipo[grupoDoLugar(t)] += x
  const investido = v.investimentos ? c.r.investimentos : 0
  const emMoedas = v.moedas ? c.r.moedasConvertido : 0
  // só os bancos que ainda existem (excluir um banco não limpa o que ficou guardado nele), como em porTipo
  const emBancos = v.bancos ? bancos.reduce((a, b) => a + caixaDoBanco(caixa, b.id), 0) : 0
  const total = emBancos + investido + emMoedas
  const valorDe = (x: NonNullable<Ctx['porMes'][number]>) => (v.bancos ? x.caixa : 0) + (v.investimentos ? x.investimentos : 0) + (v.moedas ? x.moedasConvertido : 0)
  const anterior = c.anterior ? valorDe(c.anterior) : 0
  const janela = Array.from({ length: Math.min(6, c.mes) }, (_, i) => c.mes - Math.min(6, c.mes) + i + 1)
  const tendencia = { valores: janela.map((m) => { const x = c.porMes[m - 1]; return x ? valorDe(x) : null }), meses: janela.map((m) => MESES_CURTO[m - 1]) }
  // Reserva de emergência: quantos meses de gastos ela cobre. O gasto do mês é o mesmo do Consultor: a média dos últimos
  // meses fechados (antes do mês de hoje) em que entrou e saiu dinheiro; sem eles, a média dos meses com gasto.
  const gastoMedio = gastoMensalMedio(c.porMes, c.ano)
  const reserva = porTipo.reserva
  const mesesReserva = gastoMedio > 0 ? reserva / gastoMedio : 0
  return {
    bancos, caixa, herdado, salvarCaixa, salvarMoeda, confirmar, bancoDe, lancsDe, soma, garantias, semBanco, porTipo, investido, emMoedas,
    emBancos, total, valorDe, anterior, janela, tendencia, gastoMedio, reserva, mesesReserva, movimentosDe,
    hojeIso, deHoje, leitura, vistaDe, livre, preso, rendeNoMes, temLugar, conferir, somarRendimento,
  }
}
export type Guardado = ReturnType<typeof useGuardado>

/** O que o banco tem: a soma dos lugares, o que dá para tirar e o que rende por mês (pelo Cairo). */
export function contasDoBanco(g: Guardado, id: string) {
  const banco = g.bancos.find((b) => b.id === id)
  const vs = (banco ? lugaresDoBanco(banco, g.caixa[id]) : TIPOS_CAIXA).map((t) => g.vistaDe(id, t)).filter((x) => x !== null)
  const livre = vs.reduce((a, x) => a + (x.livre ?? 0), 0)
  const rende = vs.reduce((a, x) => a + (x.rendeNoMes ?? 0), 0)
  const preso = vs.reduce((a, x) => a + x.preso, 0)
  return { livre, rende, preso }
}

/** O que foi guardado e resgatado no mês num banco (tocar abre o lançamento). */
export function MovimentosDoGuardado({ c, banco, ls }: { c: Ctx; banco: Banco; ls: Lancamento[] }) {
  if (!ls.length) return null
  return (
    <Cartao titulo={tx('Guardado e resgatado no mês')}>
      <ul className="gd-movimentos">
        {ls.map((l) => {
          const entrou = l.guardado_banco_id === banco.id ? l.tipo === 'saida' : l.tipo === 'entrada'
          const lugar = nomeDoLugar(l.guardado_tipo ?? 'caixinha', c.d.bancos.find((b) => b.id === l.guardado_banco_id)?.cofres?.[l.guardado_tipo ?? 'caixinha'])
          return (
            <li key={l.id}>
              <button type="button" onClick={() => c.editarLancamento(l)}>
                <span className={`gd-mov-icone ${l.tipo === 'saida' ? 'guardou' : 'resgatou'}`}><Icone nome={l.tipo === 'saida' ? 'cofre' : 'receber'} tamanho={16} /></span>
                <span className="gd-mov-texto">
                  <strong>{l.descricao || (l.tipo === 'saida' ? tx('Guardado') : tx('Resgatado'))}</strong>
                  <small>{[l.data ? fmtDataCurta(l.data) : null, l.tipo === 'saida' ? tx('para {0}', lugar) : tx('de {0}', lugar)].filter(Boolean).join(' · ')}</small>
                </span>
                <b className={entrou ? 'bom' : ''}>{entrou ? '+' : '−'}{fmtValor(l.valor)}</b>
              </button>
            </li>
          )
        })}
      </ul>
    </Cartao>
  )
}

/**
 * Dinheiro guardado: o patrimônio do mês (bancos, investimentos e outras moedas) com a composição e a evolução, o que dá
 * para tirar e quanto rende, quantos meses a reserva cobre e cada banco com a conta, a caixinha e a reserva (toque para abrir,
 * guardar, resgatar, conferir com o banco e configurar). A estrela marca o banco principal.
 */
export function Patrimonio(c: Ctx) {
  const { v } = c
  const [aberto, setAberto] = useState<string | null>(c.bancoAberto)
  const [gerenciar, setGerenciar] = useState<Banco | 'novo' | null>(null)
  const g = useGuardado(c)
  const { abrir, janela: janelaDaAcao } = useAcoesDoGuardado(c, g)
  const {
    bancos, caixa, lancsDe, soma, garantias, semBanco, investido, emMoedas, total, anterior, janela,
    tendencia, porTipo,
  } = g
  const faixaHerdado = <FaixaHerdado g={g} />

  // ---------- detalhe de um banco ----------
  if (aberto) {
    const banco = bancos.find((b) => b.id === aberto)
    const ls = lancsDe(aberto).sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''))
    const ent = soma(ls, 'entrada')
    const sai = soma(ls, 'saida')
    const nome = banco?.nome ?? tx('Sem banco')
    const cor = banco?.cor ?? '#55555f'
    const contas = banco ? contasDoBanco(g, banco.id) : null
    return (
      <div className="pagina pg-guardado" style={{ '--c': cor } as React.CSSProperties}>
        <header className="pagina-topo">
          <div>
            <button className="link voltar" onClick={() => setAberto(null)}><Icone nome="esq" tamanho={16} /> {tx('Todos os bancos')}</button>
            <h1 className="gd-titulo-banco">{banco ? <BancoIcone nome={banco.nome} cor={banco.cor} tamanho={40} /> : <span className="gd-sem-banco"><Icone nome="carteira" tamanho={22} /></span>}{nome}</h1>
            <p className="sub">{mesEAno(c.ano, c.mes, true)}</p>
          </div>
          {banco && (
            <div className="gd-topo-acoes">
              <EstrelaPrincipal c={c} banco={banco} comTexto />
              <button className="btn" onClick={() => setGerenciar(banco)}><Icone nome="lapis" tamanho={15} /> {tx('Editar banco')}</button>
            </div>
          )}
        </header>
        <div className="kpis">
          {banco && <Kpi rotulo={tx('Guardado')} valor={caixaDoBanco(caixa, banco.id)} cor={cor} icone="carteira" />}
          {banco && contas && contas.preso > 0 && <Kpi rotulo={tx('Dá para tirar hoje')} valor={contas.livre} cor={COR.entradas} icone="check" />}
          {banco && contas && contas.rende > 0 && <Kpi rotulo={tx('Rende por mês')} valor={contas.rende} cor={COR.investimentos} icone="sobe" />}
          <Kpi rotulo={tx('Entrou')} valor={ent} cor={COR.entradas} icone="receber" />
          <Kpi rotulo={tx('Saiu')} valor={sai} cor={COR.saidas} icone="enviar" />
        </div>
        {banco && (
          <>
            {faixaHerdado}
            <LugaresDoBanco c={c} g={g} banco={banco} abrir={abrir} />
            <MovimentosDoGuardado c={c} banco={banco} ls={g.movimentosDe(banco.id)} />
            <CartoesDoBanco c={c} banco={banco} />
          </>
        )}
        <Cartao titulo={tx('Lançamentos ({0})', ls.length)}>
          {ls.length ? (
            <ul className="lista-lanc">
              {ls.map((l) => <ItemLancamento key={l.id} l={l} categoria={c.categoriaDe(l)} aoClicar={() => c.editarLancamento(l)} />)}
            </ul>
          ) : (
            <Vazio>{banco ? tx('Nenhum lançamento no {0} neste mês.', nome) : tx('Nenhum lançamento sem banco neste mês.')}</Vazio>
          )}
        </Cartao>
        {janelaDaAcao}
        {gerenciar && <FormBanco c={c} banco={gerenciar === 'novo' ? undefined : gerenciar} aoFechar={() => setGerenciar(null)} aoExcluir={() => setAberto(null)} />}
      </div>
    )
  }

  // ---------- visão geral ----------
  const partes = [
    ...(v.bancos ? TIPOS_CAIXA.map((t) => ({ id: t, nome: NOME_TIPO_CAIXA[t], valor: porTipo[t], cor: COR_TIPO[t] })) : []),
    ...(v.investimentos ? [{ id: 'inv', nome: tx('Investimentos'), valor: investido, cor: COR.investimentos }] : []),
    ...(v.moedas ? [{ id: 'moedas', nome: tx('Outras moedas'), valor: emMoedas, cor: COR.usd }] : []),
  ].filter((p) => p.valor > 0)
  const nivel = c.perfil.detalhe
  // o banco principal primeiro
  const ordenados = [...bancos].sort((a, b) => Number(Boolean(b.principal)) - Number(Boolean(a.principal)))

  return (
    <div className="pagina pg-guardado">
      <header className="pagina-topo">
        <div>
          <h1>{tx('Dinheiro guardado')}</h1>
          <p className="sub">{tx('Como está em {0} de {1}.', noMeioDaFrase(MESES_NOME[c.mes - 1]), c.ano)}{v.bancos && (' ' + tx('Toque num banco para ver só ele.'))}</p>
        </div>
        {v.bancos && (
          <div className="gd-topo-acoes">
            {bancos.length > 0 && <button className="btn primario" onClick={() => abrir({ qual: 'guardar', banco: null, lugar: 'caixinha' })}><Icone nome="cofre" tamanho={16} /> {tx('Guardar dinheiro')}</button>}
            <button className={`btn ${bancos.length ? '' : 'primario'}`} onClick={() => setGerenciar('novo')}><Icone nome="mais" tamanho={16} /> {tx('Adicionar banco')}</button>
          </div>
        )}
      </header>

      <Vitrine cor="var(--caixa)" className="gd-vitrine"
        visual={partes.length > 0 ? (
          <Rosquinha tamanho={c.mobile ? 130 : 150} partes={partes.map((p) => ({ rotulo: p.nome, valor: p.valor, cor: p.cor }))}>
            <Icone nome="carteira" tamanho={22} /><small>{partes.length === 1 ? tx('1 lugar') : tx('{0} lugares', partes.length)}</small>
          </Rosquinha>
        ) : undefined}
        rotulo={<><Icone nome="carteira" tamanho={16} /> {tx('Tudo o que você tem')}</>}
        valor={total} formato={fmtValor}
        sub={anterior > 0 && Math.abs(total - anterior) >= 0.01
          ? <span className={`gd-variacao ${total > anterior ? 'bom' : 'ruim'}`}><Icone nome={total > anterior ? 'sobe' : 'desce'} tamanho={13} /> {fmtValor(Math.abs(total - anterior))} {total > anterior ? tx('a mais') : tx('a menos')} {tx('que em {0}', noMeioDaFrase(MESES_CURTO[c.mes - 2]))}</span>
          : partes.length === 0 ? tx('Atualize os saldos abaixo para ver tudo junto aqui.') : null}
        pilulas={partes.map((p) => ({ icone: p.id === 'inv' ? 'investir' : p.id === 'moedas' ? 'globo' : ICONE_TIPO[p.id as TipoBase], rotulo: p.nome, valor: fmtValor(p.valor), cor: p.cor }))} />

      <ResumoDasCaixinhas g={g} />

      {v.bancos && faixaHerdado}

      {v.bancos && !bancos.length && (
        <section className="cartao gd-vazio">
          <CenaCofre />
          <h2>{tx('Seu dinheiro guardado começa aqui')}</h2>
          <span className="gd-vazio-selos" aria-hidden="true">
            {[tx('Nubank'), tx('Itaú'), tx('PicPay'), tx('Inter')].map((n, i) => <BancoIcone key={n} nome={n} tamanho={38 + (i % 2) * 6} />)}
          </span>
          <strong className="gd-vazio-sub">{tx('Separe por banco')}</strong>
          <p>{tx('Bancos são opcionais: servem para ver cada um separado e guardar quanto tem em conta, caixinha e reserva.')}</p>
          <button className="btn primario" onClick={() => setGerenciar('novo')}><Icone nome="mais" tamanho={16} /> {tx('Adicionar o primeiro banco')}</button>
        </section>
      )}

      {v.bancos && (bancos.length > 0 || semBanco.length > 0) && (
        <div className="gd-bancos">
          {ordenados.map((b, i) => <CartaoDoBanco key={b.id} c={c} g={g} banco={b} indice={i} aoAbrir={() => setAberto(b.id)} abrir={abrir} garantias={garantias(b.id).map((k) => k.nome)} />)}
          {semBanco.length > 0 && (
            <button className="cartao gd-banco gd-banco-sem" style={{ '--c': '#6b7a99' } as React.CSSProperties} onClick={() => setAberto(SEM_BANCO)}>
              <span className="gd-banco-cab">
                <span className="gd-sem-banco"><Icone nome="carteira" tamanho={20} /></span>
                <strong>{tx('Sem banco')}</strong>
                <Icone nome="dir" tamanho={16} />
              </span>
              <span className="gd-banco-saldo"><small>{tx('sem banco definido')}</small><b>{tx('{0} lançamentos', semBanco.length)}</b></span>
              <span className="gd-banco-mov">
                <span><Icone nome="receber" tamanho={14} /> {fmtValor(soma(semBanco, 'entrada'))}</span>
                <span><Icone nome="enviar" tamanho={14} /> {fmtValor(soma(semBanco, 'saida'))}</span>
              </span>
            </button>
          )}
        </div>
      )}

      <section className="vt-grade gd-graficos">
        {v.bancos && <ReservaDeEmergencia c={c} g={g} />}
        {nivel !== 'simples' && tendencia.valores.filter((x) => x !== null).length > 1 && (
          <div className="cartao vt-cartao">
            <h3><Icone nome="ano" tamanho={17} /> {tx('Como tem mudado')}</h3>
            <Colunas cor="var(--caixa)" altura={c.mobile ? 110 : 130} formato={fmtCurto}
              itens={janela.map((m, i) => ({ rotulo: noMeioDaFrase(MESES_CURTO[m - 1]).slice(0, 3), valor: Math.max(0, tendencia.valores[i] ?? 0), destaque: m === c.mes }))} />
          </div>
        )}
        {nivel === 'detalhado' && partes.length > 1 && (
          <div className="cartao vt-cartao">
            <h3><Icone nome="relatorio" tamanho={17} /> {tx('Onde está cada parte')}</h3>
            <BarraDividida partes={partes.map((p) => ({ rotulo: p.nome, valor: p.valor, cor: p.cor }))} formato={fmtValor} />
          </div>
        )}
      </section>

      <ExtrasDoGuardado c={c} g={g} />

      {janelaDaAcao}
      {gerenciar && <FormBanco c={c} banco={gerenciar === 'novo' ? undefined : gerenciar} aoFechar={() => setGerenciar(null)} />}
    </div>
  )
}

/** Um banco na visão geral: o total, a divisão, cada lugar com o que rende e os atalhos para guardar e abrir. */
function CartaoDoBanco({ c, g, banco, indice, aoAbrir, abrir, garantias }: {
  c: Ctx; g: Guardado; banco: Banco; indice: number; aoAbrir: () => void; abrir: (a: AcaoDoLugar) => void; garantias: string[]
}) {
  const { caixa, lancsDe, soma } = g
  const guardado = caixaDoBanco(caixa, banco.id)
  const ls = lancsDe(banco.id)
  const informado = Boolean(caixa[banco.id])
  return (
    <article className={`cartao gd-banco ${banco.principal ? 'principal' : ''}`} style={{ '--c': banco.cor, animationDelay: `${Math.min(indice, 8) * 60}ms` } as React.CSSProperties}>
      <span className="gd-banco-cab">
        <BancoIcone nome={banco.nome} cor={banco.cor} tamanho={38} />
        <button type="button" className="gd-banco-abrir" onClick={aoAbrir}>
          <strong>{banco.nome}</strong>
          {banco.principal && <small>{tx('Banco principal')}</small>}
        </button>
        <EstrelaPrincipal c={c} banco={banco} />
        <Icone nome="dir" tamanho={16} />
      </span>
      <span className="gd-banco-saldo">
        <small>{tx('guardado')}</small>
        <b>{informado ? <Numero valor={guardado} formato={fmtValor} /> : tx('Não informado')}</b>
      </span>
      {guardado > 0 && (
        <span className="gd-banco-barra" aria-hidden="true">
          {lugaresDoBanco(banco, caixa[banco.id]).map((t) => (caixa[banco.id]?.[t] ?? 0) > 0 && <i key={t} style={{ flexGrow: caixa[banco.id]?.[t] ?? 0, background: corDoLugar(t) }} title={nomeDoLugar(t, banco.cofres?.[t])} />)}
        </span>
      )}
      <ul className="gd-banco-lugares">
        {lugaresDoBanco(banco, caixa[banco.id]).filter((t) => (t === 'cc' ? typeof caixa[banco.id]?.[t] === 'number' : (caixa[banco.id]?.[t] ?? 0) !== 0 || banco.cofres?.[t])).map((t) => {
          const cofre = banco.cofres?.[t]
          const vista = g.vistaDe(banco.id, t)
          const taxa = t === 'cc' ? null : textoDaTaxa(vista, cofre, c)
          return (
            <li key={t} style={{ '--t': corDoLugar(t) } as React.CSSProperties}>
              <i aria-hidden="true" />
              <span>{nomeDoLugar(t, cofre)}{taxa && <small>{taxa}</small>}</span>
              <b>{fmtValor(caixa[banco.id]?.[t] ?? 0)}</b>
            </li>
          )
        })}
      </ul>
      {garantias.length > 0 && <span className="chip-info bom"><Icone nome="escudo" tamanho={12} /> {tx('caixinha vira limite no {0}', garantias.join(', '))}</span>}
      <span className="gd-banco-mov">
        <span><Icone nome="receber" tamanho={14} /> {fmtValor(soma(ls, 'entrada'))}</span>
        <button type="button" className="btn pequeno" onClick={() => abrir({ qual: 'guardar', banco: banco.id, lugar: 'caixinha' })}>
          <Icone nome="cofre" tamanho={14} /> {tx('Guardar')}
        </button>
        <span><Icone nome="enviar" tamanho={14} /> {fmtValor(soma(ls, 'saida'))}</span>
      </span>
    </article>
  )
}

/** Os saldos já vêm de um mês anterior: "Continua igual" grava os mesmos neste mês. */
export function FaixaHerdado({ g }: { g: Guardado }) {
  const { herdado, confirmar } = g
  if (!herdado) return null
  return (
    <div className="faixa-herdado">
      <span>{tx('Os saldos vêm de')} <b>{mesEAno(herdado[0], herdado[1])}</b>{tx('. Se nada mudou, confirme; se mudou, edite.')}</span>
      <button className="btn" onClick={confirmar}><Icone nome="check" tamanho={16} /> {tx('Continua igual')}</button>
    </div>
  )
}

/** Os cartões de crédito do banco, com a fatura do mês. */
export function CartoesDoBanco({ c, banco }: { c: Ctx; banco: Banco }) {
  const cartoesDoBanco = c.cartoes.cartoes.filter((k) => k.ativo && k.banco_id === banco.id)
  if (!cartoesDoBanco.length) return null
  return (
    <section className="cartao gd-cartoes-banco">
      <h3 className="ccd-titulo">{tx('Cartões deste banco')}</h3>
      <div className="gd-cartoes-lista">
        {cartoesDoBanco.map((k) => {
          const f = c.faturas.find((x) => x.cartao.id === k.id)
          return (
            <button key={k.id} className="gd-cartao-mini" onClick={() => c.irPara('cartoes')}>
              <CartaoIlustrado nome={k.nome} cor={k.cor} banco={banco.nome} compacto titular={c.perfil.nome}
                conteudo={f ? <span className="cc-plastico-fatura"><small>{tx('fatura')}</small><b>{fmtValor(f.valor)}</b></span> : undefined} />
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** Quantos meses de gastos a reserva cobre (o ideal são 6). */
export function ReservaDeEmergencia({ c, g }: { c: Ctx; g: Guardado }) {
  const { gastoMedio, reserva, mesesReserva } = g
  const { v } = c
  return (
    <div className="cartao gd-reserva">
      <h3 className="ccd-titulo"><Icone nome="escudo" tamanho={18} /> {tx('Reserva de emergência')}</h3>
      <div className="gd-reserva-corpo">
        <Anel valor={Math.min(1, mesesReserva / 6)} cor={mesesReserva >= 6 ? COR.entradas : mesesReserva >= 3 ? COR.caixa : COR.divida} tamanho={104}>
          <span className="gd-reserva-meses"><b>{mesesReserva >= 10 ? Math.round(mesesReserva) : fmtMeses(mesesReserva)}</b><small>{fmtMeses(mesesReserva) === fmtMeses(1) ? tx('mês') : tx('meses')}</small></span>
        </Anel>
        <span className="gd-reserva-texto">
          <span>{reserva > 0
            ? comNegrito(mesesReserva >= 6
              ? tx('Sua reserva de {0} cobre mais de {1} do que você gasta.', NEGRITO[0], NEGRITO[1])
              : tx('Sua reserva de {0} cobre {1} do que você gasta.', NEGRITO[0], NEGRITO[1]),
            fmtValor(reserva), fmtMeses(mesesReserva) === fmtMeses(1) ? tx('1 mês') : tx('{0} meses', fmtMeses(mesesReserva)))
            : comNegrito(tx('Marque em cada banco quanto é {0}: o app mostra quantos meses de gastos ela cobre.', NEGRITO[0]), tx('reserva'))}</span>
          <small>{gastoMedio > 0 ? tx('O ideal são 6 meses: {0}.', fmtValor(gastoMedio * 6)) : tx('Lance seus gastos para o app calcular.')}</small>
          {v.metas && reserva < gastoMedio * 6 && gastoMedio > 0 && (
            <button className="link" onClick={() => c.irPara('metas')}>{tx('Criar meta para a reserva')} <Icone nome="seta" tamanho={14} /></button>
          )}
        </span>
      </div>
    </div>
  )
}

/** Investimentos e outras moedas: o valor do mês (ou o da carteira do Invest) e o campo para atualizar. */
export function ExtrasDoGuardado({ c, g }: { c: Ctx; g: Guardado }) {
  const { v } = c
  const { salvarMoeda, janela } = g
  if (!v.investimentos && !v.moedas) return null
  return (
    <div className="gd-extras">
      {v.investimentos && (
        <section className="cartao gd-extra" style={{ '--c': COR.investimentos } as React.CSSProperties}>
          <h3 className="ccd-titulo"><span className="gd-extra-icone"><Icone nome="investir" tamanho={18} /></span> {tx('Investimentos')}</h3>
          {c.mesEf.investimentosDaCarteira ? (
            // com operações no Invest, o valor vem da carteira: digitar aqui contaria o mesmo dinheiro duas vezes
            <div className="gd-extra-invest">
              <strong>{fmtValor(c.r.investimentos)}</strong>
              <small>{tx('Vem da sua carteira no Invest, pelo valor no fim do mês.')}</small>
              <button className="btn" onClick={() => c.irPara('invest')}><Icone nome="investir" tamanho={15} /> {tx('Abrir o Invest')}</button>
            </div>
          ) : (
            <CampoValor rotulo={tx('Quanto você tem investido neste mês')} prefixo={simbolo()} valor={c.r.investimentos}
              aoSalvar={(investimentos) => c.d.salvarMes(c.ano, c.mes, { investimentos })} />
          )}
          {(() => {
            const serie = { valores: janela.map((m) => c.porMes[m - 1]?.investimentos ?? null), meses: janela.map((m) => MESES_CURTO[m - 1]) }
            return serie.valores.filter((x) => x).length > 1 ? <span className="gd-extra-faisca"><Faisca {...serie} cor={COR.investimentos} /></span> : null
          })()}
          {c.mesEf.investimentosDaCarteira
            ? null
            : <p className="dica">{tx('Aceita contas:')} <code>=1500+320</code> · <button className="link" onClick={() => c.irPara('invest')}>{tx('Detalhar no Invest')}</button></p>}
        </section>
      )}
      {v.moedas && (
        <section className="cartao gd-extra" style={{ '--c': COR.usd } as React.CSSProperties}>
          <h3 className="ccd-titulo"><span className="gd-extra-icone"><Icone nome="globo" tamanho={18} /></span> {tx('Outras moedas')} <small>≈ {fmtValor(c.r.moedasConvertido)}</small></h3>
          <ul className="gd-moedas">
            {c.perfil.moedas.map((m) => {
              const conv = converter(c.mesEf.moedas[m] ?? 0, m, c.taxas)
              return (
                <li key={m}>
                  <Bandeira moeda={m} tamanho={34} />
                  <CampoValor rotulo={infoMoeda(m).nome} prefixo={simbolo(m)} moeda={m} valor={c.mesEf.moedas[m] ?? 0} aoSalvar={(valor) => salvarMoeda(m, valor)} />
                  <span className="gd-moeda-conv">
                    <b>{conv === null ? '—' : `≈ ${fmtValor(conv)}`}</b>
                    <small>{c.taxas[m] ? (c.taxas[m] < 0.2 ? `1 ${simbolo()} = ${fmtTaxa(1 / c.taxas[m])} ${m}` : `1 ${m} = ${fmtTaxa(c.taxas[m])} ${simbolo()}`) : tx('sem cotação agora')}</small>
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="dica">{tx('Cotação do dia por')} <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">{tx('ExchangeRate-API')}</a>{tx('. Para mudar as moedas, use')} <button className="link" onClick={c.personalizar}>{tx('Configurações')}</button>.</p>
        </section>
      )}
    </div>
  )
}

export function FormBanco({ c, banco, aoFechar, aoExcluir }: { c: Ctx; banco?: Banco; aoFechar: () => void; aoExcluir?: () => void }) {
  const [nome, setNome] = useState(banco?.nome ?? '')
  const [cor, setCor] = useState(banco?.cor ?? PALETA_BANCOS[c.d.bancos.length % PALETA_BANCOS.length])
  const [outro, setOutro] = useState(Boolean(banco))
  const [busca, setBusca] = useState('')
  const [erro, setErro] = useState('')
  // o primeiro banco já nasce principal (é o que a pessoa usa); depois, ela escolhe
  const [principal, setPrincipal] = useState(banco ? Boolean(banco.principal) : !c.d.bancos.some((b) => b.principal) && !c.d.bancos.length)
  const outros = c.d.bancos.filter((b) => b.id !== banco?.id)
  const repetido = (n: string) => outros.some((b) => mesmoNome(b.nome, n))
  const lista = CATALOGO_BANCOS.filter((b) => contem(b.nome, busca))

  const salvar = async () => {
    const n = nome.trim()
    if (!n) { setErro(outro ? tx('Digite o nome do banco.') : tx('Escolha um banco da lista ou toque em "Outro banco".')); return }
    if (repetido(n)) { setErro(tx('Você já tem um banco chamado "{0}".', n)); return }
    const id = banco ? (await c.d.updBanco(banco.id, { nome: n, cor }), banco.id) : (await c.d.addBanco(n, cor))?.id
    if (id && principal !== Boolean(banco?.principal)) await c.d.definirPrincipal(principal ? id : null)
    aoFechar()
  }

  return (
    <Modal titulo={banco ? tx('Editar banco') : tx('Adicionar banco')} aoFechar={aoFechar} tamanho="tela" cor={cor} palco={
      <Palco cor={cor} icone={<BancoIcone nome={nome.trim() || '?'} cor={cor} tamanho={84} />}>
        {nome.trim() && <span className="palco-legenda">{nome.trim()}</span>}
      </Palco>
    }>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void salvar() }}>
        {!banco && (
          <div className="campo">
            <span className="campo-rotulo">{tx('Qual é o banco?')}</span>
            <input type="search" value={busca} placeholder={tx('Buscar banco…')} onChange={(e) => setBusca(e.target.value)} />
            <div className="cc-sugestoes gd-escolha-banco">
              {lista.map((b) => {
                const tem = repetido(b.nome)
                return (
                  <button key={b.nome} type="button" disabled={tem} title={tem ? tx('Você já cadastrou este banco') : undefined}
                    className={`cc-sugestao ${!outro && nome === b.nome ? 'ativo' : ''}`}
                    onClick={() => { setOutro(false); setNome(b.nome); setCor(b.cor); setErro('') }}>
                    <BancoIcone nome={b.nome} cor={b.cor} tamanho={30} />
                    <span>{b.nome}</span>
                  </button>
                )
              })}
              <button type="button" className={`cc-sugestao ${outro ? 'ativo' : ''}`}
                onClick={() => { setOutro(true); setNome(''); setErro('') }}>
                <span className="gd-sem-banco"><Icone nome="mais" tamanho={16} /></span><span>{tx('Outro banco')}</span>
              </button>
            </div>
          </div>
        )}
        {outro && (
          <label className="campo">
            <span className="campo-rotulo">{tx('Nome do banco')}</span>
            <input autoFocus value={nome} placeholder={tx('Ex.: Cooperativa da cidade, Dinheiro…')}
              onChange={(e) => { setNome(e.target.value); setErro('') }} />
          </label>
        )}
        {(outro || banco) && (
          <div className="campo">
            <span className="campo-rotulo">{tx('Cor')}</span>
            <div className="chips" style={{ alignItems: 'center' }}>
              {[...new Set([cor, ...PALETA_BANCOS])].map((k) => (
                <button key={k} type="button" className={`cor ${cor === k ? 'ativo' : ''}`} style={{ background: k }} aria-label={tx('Cor {0}', k)}
                  onClick={() => setCor(k)} />
              ))}
              <input type="color" value={cor} aria-label={tx('Escolher outra cor')} onChange={(e) => setCor(e.target.value)}
                style={{ width: 30, height: 30, padding: 0, border: 0, background: 'none', borderRadius: '50%' }} />
            </div>
          </div>
        )}
        {(outro || banco || nome.trim()) && (
          <div className="campo gd-principal-campo">
            <span className="gd-principal-texto">
              <strong><Icone nome="estrela" tamanho={15} /> {tx('É o banco que eu mais uso')}</strong>
              <small>{tx('O dinheiro sai dele e volta para ele quando você não escolher outro. Ao usar o cartão, o app pergunta qual.')}</small>
            </span>
            <Interruptor ligado={principal} aoMudar={setPrincipal} rotulo={tx('É o banco que eu mais uso')} />
          </div>
        )}
        {erro && <p role="alert" style={{ margin: 0, color: '#ff6b6b', fontSize: 13 }}>{erro}</p>}
        <div className="form-acoes">
          {banco && (
            <button type="button" className="btn perigo" onClick={async () => {
              if (await confirmar(tx('Excluir "{0}"? Os lançamentos dele continuam, só ficam sem banco.', banco.nome), { botao: tx('Excluir'), perigo: true })) {
                void c.d.delBanco(banco.id)
                aoExcluir?.()
                aoFechar()
              }
            }}>{tx('Excluir')}</button>
          )}
          <span className="espaco" />
          <button type="button" className="btn" onClick={aoFechar}>{tx('Cancelar')}</button>
          <button type="submit" className="btn primario">{tx('Salvar')}</button>
        </div>
      </form>
    </Modal>
  )
}

