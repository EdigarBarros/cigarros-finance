import { CenaDividas } from '../components/Vazios'
import { FaturasComoDivida } from '../components/FaturasComoDivida'
import { useState } from 'react'
import {
  aproxDiv, atrasadoHoje, aumentaDivida, estadoDaDivida, resumoDasDividas, sugeridoParaPagar, fmtDiv, gruposDasPartes, inicioPelaProxima, meDevem, nativoDiv, parcelasDe, promessasDe, tomarLadoDividas, totalDeParcelas,
  type Calendario, type ParcelaDivida, type Promessas, type SituacaoDivida,
} from '../lib/dividas'
import { fmtConta, hojeLocal } from '../lib/contasFixas'
import { estiloDoBanco } from '../lib/estiloBanco'
import { fmtDataCurta, fmtDataLonga, fmtMesAno, fmtMoeda, fmtTaxa, fmtValor, MESES_CURTO, moedaAtual, noMeioDaFrase } from '../lib/format'
import { BancoIcone } from '../components/BancoIcone'
import { FormDivida } from '../components/Formularios'
import { PartesDaDivida } from '../components/PartesDaDivida'
import { LinhaDaPromessa, PromessasDaDivida } from '../components/PromessasDaDivida'
import { ConferenciasDaDivida } from '../components/ConferenciasDaDivida'
import { ConferirComBanco, SeloJuros } from '../components/JurosDoAtraso'
import { mioloDaDivida } from '../components/CartaoDaDivida'
import { regraDoAtraso } from '../lib/jurosAtraso'
import { Icone } from '../components/Icone'
import { Numero } from '../components/Numero'
import { Anel, Modal } from '../components/ui'
import { AnelVivo, BarraDividida, Colunas, LinhaDoTempo, Rosquinha, TituloDaSecao, Trilha, Vitrine } from '../components/Vitrine'
import { fmtCurto } from '../lib/visuais'
import { CampoData } from '../components/Escolhas'
import type { Ctx } from './contexto'
import { tx } from '../lib/textos'
import { naHoraDaDividaNova, naHoraDaPromessa } from '../lib/naHora'
import { sementeDe } from '../lib/kairoDiz'

type Lado = 'devo' | 'me_devem'
const CORES_PESSOA = ['#4c8dff', '#e255a1', '#14b8a6', '#f59e0b', '#8b5cf6', '#ef4444', '#22c55e', '#0ea5e9']
const hash = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7)
/** A cor de cada dívida nos gráficos: a do banco quando é um banco conhecido; senão uma da paleta, sempre a mesma pelo nome. */
export const corDe = (s: SituacaoDivida) => estiloDoBanco(s.divida.pessoa || s.divida.descricao)?.fundo[0] ?? estiloDoBanco(s.divida.descricao)?.fundo[0]
  ?? CORES_PESSOA[hash(s.divida.pessoa || s.divida.descricao) % CORES_PESSOA.length]
const chaveDoMes = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1

/** As barras da linha do tempo: da primeira à última parcela de cada dívida, com o pedaço já pago até hoje. */
function linhasDoTempo(lista: { s: SituacaoDivida; cal: Calendario | null }[], diaRef: string) {
  const com = lista.filter((x) => x.cal && x.cal.parcelas.length)
  if (!com.length) return { itens: [], eixo: ['', ''] as [string, string] }
  const ini = Math.min(...com.map((x) => chaveDoMes(x.cal!.parcelas[0].vencimento)))
  const fimK = Math.max(...com.map((x) => chaveDoMes(x.cal!.parcelas.at(-1)!.vencimento)))
  const total = Math.max(1, fimK - ini)
  const hoje = (chaveDoMes(diaRef) - ini) / total
  const nome = (k: number) => fmtMesAno(Math.floor(k / 12), (k % 12) + 1)
  return {
    eixo: [nome(ini), nome(fimK)] as [string, string],
    itens: com.map((x) => {
      const ps = x.cal!.parcelas
      const pagas = ps.filter((p) => p.estado === 'paga').length / ps.length
      const de = (chaveDoMes(ps[0].vencimento) - ini) / total
      const ate = (chaveDoMes(ps.at(-1)!.vencimento) - ini) / total
      return {
        rotulo: x.s.divida.descricao, cor: corDe(x.s), de, ate, hoje: Math.min(hoje, de + (ate - de) * Math.max(pagas, 0.001)),
        fim: nome(chaveDoMes(ps.at(-1)!.vencimento)),
      }
    }).sort((a, b) => a.ate - b.ate),
  }
}

const mesCurto = (iso: string) => `${noMeioDaFrase(MESES_CURTO[Number(iso.slice(5, 7)) - 1])}/${iso.slice(2, 4)}`

const estadoDe = estadoDaDivida

/**
 * Dívidas dos dois lados: o que você deve e o que te devem (venda parcelada, empréstimo que você fez). Cada uma tem o
 * calendário das parcelas (paga, pela metade, atrasada, a vencer), sai do pagamento ou recebimento lançado e tem um
 * botão só, que já sugere o valor certo. O que se recebe todo mês (aluguel) vem das contas fixas de entrada.
 */
export function Dividas(c: Ctx) {
  const [lado, setLado] = useState<Lado>(tomarLadoDividas)
  const [editando, setEditando] = useState<SituacaoDivida | 'nova' | null>(null)
  const [aberta, setAberta] = useState<string | null>(null)
  // a ficha abre já no "Conferi com o banco" quando o botão do cartão é usado
  const [conferindo, setConferindo] = useState(false)
  const recebe = lado === 'me_devem'
  const lista = recebe ? c.aReceber : c.situacao
  // os números do lado aberto (os mesmos do celular): lib/dividas.ts
  const { comCal, itens, quitadas, falta, registrado, inicial, emAtraso, nAtraso, noMes, porMes, projecao, fim, pct } = resumoDasDividas(lista, c.diaRef)
  // em espera (só "eu devo"): fora dos números e dos gráficos de cima; aparecem à parte e somam no total geral
  const espera = recebe ? null : resumoDasDividas(c.emEspera, c.diaRef)
  const esperaAbertas = espera ? espera.comCal.filter((x) => x.s.restante > 0) : []
  const totalGeral = falta + (espera?.falta ?? 0)
  const aberto = comCal.find((x) => x.s.divida.id === aberta) ?? espera?.comCal.find((x) => x.s.divida.id === aberta)
  const contasEntrada = c.situacoesContas.filter((s) => s.conta.tipo === 'entrada' && s.estado !== 'fora')
  const nivel = c.perfil.detalhe
  const composicao = lista.filter((s) => s.restanteHoje > 0)
    .sort((a, b) => b.restanteHoje - a.restanteHoje)
    .map((s) => ({ rotulo: s.divida.descricao, valor: s.restanteHoje, cor: corDe(s) }))
  const linhas = linhasDoTempo(comCal.filter((x) => x.s.restante > 0), c.diaRef)

  return (
    <div className="pagina pg-dividas">
      <header className="pagina-topo">
        <div>
          <h1>{tx('Dívidas')}</h1>
          <p className="sub">{recebe ? tx('Quem te deve, quanto falta receber e o que já venceu.') : tx('Quanto falta em cada uma, o que venceu e quando você fica livre.')}</p>
        </div>
        <div className="dv-topo-acoes">
          {!c.d.dividasSemExtras && (
            <div className="dv-lados" role="tablist" aria-label={tx('Lado')}>
              <span className="dv-lados-lente" style={{ transform: `translateX(${recebe ? 100 : 0}%)` }} aria-hidden="true" />
              <button role="tab" aria-selected={!recebe} className={!recebe ? 'ativo' : ''} onClick={() => setLado('devo')}>
                <Icone nome="enviar" tamanho={16} /> {tx('Eu devo')} {c.situacao.length > 0 && <small>{c.situacao.filter((s) => s.restante > 0).length}</small>}
              </button>
              <button role="tab" aria-selected={recebe} className={recebe ? 'ativo' : ''} onClick={() => setLado('me_devem')}>
                <Icone nome="receber" tamanho={16} /> {tx('Me devem')} {c.aReceber.length > 0 && <small>{c.aReceber.filter((s) => s.restante > 0).length}</small>}
              </button>
            </div>
          )}
          <button className="btn primario" onClick={() => setEditando('nova')}><Icone nome="mais" tamanho={16} /> {recebe ? tx('Alguém me deve') : tx('Adicionar dívida')}</button>
        </div>
      </header>

      {c.d.dividasSemExtras && (
        <p className="cc-aviso-migracao">
          <Icone nome="ideia" tamanho={16} />
          <span>{tx('Para registrar quem te deve e ver cada parcela como paga, pela metade ou atrasada, rode')} <code>supabase/migracao-10-dividas-e-a-receber.sql</code> {tx('no SQL Editor do Supabase.')}</span>
        </p>
      )}

      {!recebe && <FaturasComoDivida c={c} />}

      {!lista.length && !esperaAbertas.length ? (
        <VazioLado recebe={recebe} aoNova={() => setEditando('nova')} />
      ) : (
        <Vitrine key={`v-${lado}`} cor={recebe ? 'var(--entrada)' : falta > 0 ? 'var(--divida)' : 'var(--entrada)'} className="dv-vitrine"
          visual={
            <AnelVivo valor={pct} cor={recebe ? 'var(--entrada)' : 'var(--entrada)'} cor2={recebe ? 'var(--caixa)' : 'var(--divida)'} tamanho={c.mobile ? 136 : 168} espessura={11}>
              <b><Numero valor={Math.round(pct * 100)} formato={(n) => `${Math.round(n)}%`} /></b>
              <small>{recebe ? tx('já recebido') : tx('já pago')}</small>
            </AnelVivo>
          }
          rotulo={<><Icone nome={recebe ? 'receber' : 'divida'} tamanho={16} /> {recebe ? tx('Falta receber') : esperaAbertas.length ? tx('Você deve nas dívidas ativas') : tx('Você deve no total')}</>}
          valor={falta} formato={fmtValor}
          sub={falta <= 0 ? (recebe ? tx('Tudo recebido. 🎉') : esperaAbertas.length ? tx('Nenhuma dívida ativa. As em espera estão logo abaixo.') : tx('Sem dívidas. 🎉')) : fim ? <>{recebe ? tx('Tudo recebido em') : tx('Sem dívidas em')} <b>{fmtMesAno(fim[0], fim[1])}</b></> : null}
          pilulas={[
            // o total geral: as ativas e as em espera, nada de fora
            ...(esperaAbertas.length ? [{ icone: 'camadas', rotulo: tx('Total geral, com as em espera'), valor: fmtValor(totalGeral), cor: 'var(--divida)' }] : []),
            { icone: 'calendario', rotulo: recebe ? tx('Entra por mês') : tx('Parcelas por mês'), valor: fmtValor(porMes), cor: 'var(--caixa)' },
            ...(emAtraso > 0 || nivel !== 'simples' ? [{ icone: 'relogio', rotulo: nAtraso ? tx('Atrasado ({0} {1})', nAtraso, nAtraso === 1 ? tx('parcela') : tx('parcelas')) : tx('Atrasado'), valor: fmtValor(emAtraso), cor: emAtraso ? 'var(--saida)' : 'var(--entrada)', tom: emAtraso ? 'ruim' as const : 'bom' as const }] : []),
            ...(nivel !== 'simples' ? [{ icone: 'check', rotulo: recebe ? tx('Recebido no mês') : tx('Pago no mês'), valor: fmtValor(noMes), cor: 'var(--entrada)' }] : []),
            ...(nivel === 'detalhado' ? [{ icone: 'historico', rotulo: recebe ? tx('Já recebido') : tx('Já pago'), valor: fmtValor(inicial - registrado), cor: 'var(--violeta)' }] : []),
          ]}>
          {falta > 0 && fim && nivel !== 'simples' && (
            <div className="dv-vitrine-trilha">
              <Trilha progresso={pct} cor={recebe ? 'var(--entrada)' : 'var(--entrada)'}
                inicio={<>{tx('Começo')} <b>{fmtValor(inicial)}</b></>}
                fim={<>{recebe ? tx('Tudo recebido') : tx('Livre')} <b>{fmtMesAno(fim[0], fim[1])}</b></>}
                marcos={[{ em: 0.25, rotulo: '25%' }, { em: 0.5, rotulo: '50%' }, { em: 0.75, rotulo: '75%' }]} />
            </div>
          )}
        </Vitrine>
      )}

      {lista.length > 0 && nivel !== 'simples' && falta > 0 && (
        <section className="vt-grade-2" key={`g2-${lado}`}>
          <div className="cartao vt-cartao">
            <h3><Icone nome="calendario" tamanho={17} /> {recebe ? tx('Quanto entra nos próximos meses') : tx('Quanto sai nos próximos meses')}</h3>
            {projecao.some((v) => v.valor > 0)
              ? <Colunas cor={recebe ? 'var(--entrada)' : 'var(--divida)'} altura={c.mobile ? 110 : 140} formato={fmtCurto}
                  itens={projecao.map((v, i) => ({ rotulo: noMeioDaFrase(MESES_CURTO[v.mes - 1]).slice(0, 3), valor: v.valor, destaque: i === 0, titulo: `${fmtMesAno(v.ano, v.mes)}: ${fmtValor(v.valor)}` }))} />
              : <p className="quadro-vazio">{tx('Nada com data marcada pela frente.')}</p>}
          </div>
          <div className="cartao vt-cartao">
            <h3><Icone nome="relatorio" tamanho={17} /> {recebe ? tx('Quem te deve') : tx('Do que é feita a sua dívida')}</h3>
            <div className="dv-composicao">
              <Rosquinha tamanho={c.mobile ? 120 : 140} partes={composicao}>
                <b>{fmtCurto(falta)}</b><small>{recebe ? tx('a receber') : tx('falta pagar')}</small>
              </Rosquinha>
              <BarraDividida partes={composicao} formato={fmtCurto} />
            </div>
          </div>
        </section>
      )}

      {nivel === 'detalhado' && linhas.itens.length > 0 && (
        <section className="cartao vt-cartao" key={`t-${lado}`}>
          <h3><Icone nome="historico" tamanho={17} /> {recebe ? tx('Quando cada uma termina de entrar') : tx('Quando cada dívida acaba')}</h3>
          <LinhaDoTempo itens={linhas.itens} eixo={linhas.eixo} />
        </section>
      )}

      {itens.length > 0 && nivel === 'simples' && (
        <div className="vt-tiles" key={`s-${lado}`}>
          {itens.map((x, i) => (
            <TileDivida key={x.s.divida.id} s={x.s} cal={x.cal} estado={x.estado} recebe={recebe} indice={i}
              aoAbrir={() => { setConferindo(false); setAberta(x.s.divida.id) }} aoPagar={() => c.pagarDivida(x.s)} />
          ))}
        </div>
      )}

      {itens.length > 0 && nivel !== 'simples' && (
        <>
          <TituloDaSecao icone="lista">{recebe ? tx('Cada valor a receber') : tx('Cada dívida')}</TituloDaSecao>
          <div className="dv-grade" key={`g-${lado}`}>
            {itens.map((x, i) => (
              <CartaoDivida key={x.s.divida.id} s={x.s} cal={x.cal} estado={x.estado} recebe={recebe} indice={i}
                prom={promessasDe(x.s, c.d.pagamentos, hojeLocal())}
                aoAbrir={() => { setConferindo(false); setAberta(x.s.divida.id) }} aoPagar={() => c.pagarDivida(x.s)}
                aoConferir={() => { setConferindo(true); setAberta(x.s.divida.id) }} />
            ))}
          </div>
        </>
      )}

      {esperaAbertas.length > 0 && (
        <section className="dv-espera">
          <TituloDaSecao icone="relogio">{tx('Em espera')}</TituloDaSecao>
          <p className="campo-ajuda dv-espera-nota">
            {esperaAbertas.length === 1
              ? tx('1 dívida que você não vai pagar agora: {0}. Ela continua correndo juros, mas fica fora do Kairo, dos gráficos e da Início.', fmtValor(espera!.falta))
              : tx('{0} dívidas que você não vai pagar agora: {1}. Elas continuam correndo juros, mas ficam fora do Kairo, dos gráficos e da Início.', esperaAbertas.length, fmtValor(espera!.falta))}
          </p>
          <div className="dv-grade">
            {esperaAbertas.map((x, i) => (
              <CartaoDivida key={x.s.divida.id} s={x.s} cal={x.cal} estado={estadoDe(x.s, x.cal)} recebe={false} indice={i}
                aoAbrir={() => { setConferindo(false); setAberta(x.s.divida.id) }} aoPagar={() => c.pagarDivida(x.s)} />
            ))}
          </div>
        </section>
      )}

      {recebe && (
        <section className="cartao dv-todo-mes">
          <h3 className="ccd-titulo"><Icone nome="calendario" tamanho={18} /> {tx('Recebe todo mês')} <small>{tx('aluguel, mesada, salário')}</small></h3>
          {c.v.contas && contasEntrada.length ? (
            <ul>
              {contasEntrada.map((s) => (
                <li key={s.conta.id}>
                  <span className={`dv-todo-dia ${s.estado}`}><b>{String(s.dia).padStart(2, '0')}</b><small>{noMeioDaFrase(MESES_CURTO[c.mes - 1])}</small></span>
                  <span className="dv-todo-texto"><strong>{s.conta.descricao}</strong><small>{s.estado === 'paga' ? tx('recebido') : s.estado === 'atrasada' ? (s.diasAtraso === 1 ? tx('atrasado 1 dia') : tx('atrasado {0} dias', s.diasAtraso)) : s.estado === 'vence_hoje' ? tx('cai hoje') : (s.diasRestantes === 1 ? tx('cai amanhã') : tx('cai em {0} dias', s.diasRestantes))}</small></span>
                  <span className="dv-todo-valor">{fmtConta(s)}</span>
                  {s.estado === 'paga'
                    ? <span className="chip-estado paga">{tx('Recebido')}</span>
                    : <button className="btn" onClick={() => c.pagarConta(s)}><Icone nome="check" tamanho={15} /> {tx('Recebi')}</button>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="quadro-vazio">{tx('Aluguel, mesada ou qualquer valor que cai todo mês fica em')} <b>{tx('Contas do mês')}</b>{tx(', como recebimento: o app lembra o dia e você dá baixa com “Recebi”.')}</p>
          )}
          <button className="link" onClick={() => { if (!c.v.contas) c.ligarModulo('contas'); c.irPara('contas') }}>
            {contasEntrada.length ? tx('Ver em Contas do mês') : tx('Cadastrar um recebimento mensal')} <Icone nome="seta" tamanho={14} />
          </button>
        </section>
      )}

      {nivel === 'simples' && lista.length > 0 && (
        <button className="vt-mais-detalhe" onClick={c.personalizar}>
          <Icone nome="ano" tamanho={16} /> {tx('Quer ver gráficos e quando cada dívida acaba? Mudar o jeito de ver')}
        </button>
      )}

      {quitadas.length > 0 && (
        <section className="dv-quitadas">
          <h2 className="secao-titulo">{recebe ? tx('Recebidas neste mês') : tx('Quitadas neste mês')} 🎉</h2>
          <div className="dv-grade">
            {quitadas.map((x, i) => (
              <CartaoDivida key={x.s.divida.id} s={x.s} cal={x.cal} estado={estadoDe(x.s, x.cal)} recebe={recebe} indice={i}
                aoAbrir={() => { setConferindo(false); setAberta(x.s.divida.id) }} aoPagar={() => c.pagarDivida(x.s)} />
            ))}
          </div>
        </section>
      )}

      {aberto && (
        <Ficha c={c} s={aberto.s} cal={aberto.cal} recebe={recebe} conferir={conferindo} aoFechar={() => setAberta(null)}
          aoEditar={() => { setAberta(null); setEditando(aberto.s) }} />
      )}

      {editando && (
        <FormDivida
          ano={c.ano}
          mes={c.mes}
          naHora={(p, n, primeira) => naHoraDaDividaNova(c.analise, p, n, primeira)}
          situacao={editando === 'nova' ? undefined : editando}
          sentidoInicial={lado}
          semExtras={c.d.dividasSemExtras}
          perfil={c.perfil}
          semMoeda={c.d.dividasSemMoeda}
          semJuros={c.d.dividasSemJuros}
          semAtraso={c.d.dividasSemAtraso}
          semCusto={c.d.dividasSemCusto}
          aoCriar={async (d) => {
            if (d.sentido && d.sentido !== lado) setLado(d.sentido)
            return c.d.addDivida(d)
          }}
          aoEditar={c.d.updDivida}
          aoNovoSaldo={c.d.addSaldo}
          aoMudarValor={c.d.ajustarValorDivida}
          aoMoverInicio={c.d.moverInicioDivida}
          pagamentos={c.d.pagamentos}
          aoExcluir={c.d.delDivida}
          aoFechar={() => setEditando(null)}
        />
      )}
    </div>
  )
}

export function VazioLado({ recebe, aoNova }: { recebe: boolean; aoNova: () => void }) {
  return (
    <section className="cartao dv-vazio">
      <CenaDividas recebe={recebe} />
      <h2>{recebe ? tx('Ninguém te deve nada por aqui') : tx('Nenhuma dívida por aqui 🎉')}</h2>
      <p>{recebe
        ? tx('Vendeu algo parcelado ou emprestou dinheiro? Registre quem te deve: cada valor recebido entra como entrada e abate sozinho.')
        : tx('Tem empréstimo, parcelamento ou acordo? Adicione e acompanhe cada parcela até quitar.')}</p>
      <button className="btn primario" onClick={aoNova}><Icone nome="mais" tamanho={16} /> {recebe ? tx('Alguém me deve') : tx('Adicionar dívida')}</button>
    </section>
  )
}

/** Selo de quem: o do banco quando é um banco conhecido; senão as iniciais da pessoa num círculo colorido. */
function Quem({ s, tamanho = 42 }: { s: SituacaoDivida; tamanho?: number }) {
  const nome = s.divida.pessoa || s.divida.descricao
  if (estiloDoBanco(nome) || estiloDoBanco(s.divida.descricao)) {
    return <BancoIcone nome={nome} reserva={s.divida.descricao} tamanho={tamanho} />
  }
  const iniciais = nome.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('')
  return (
    <span className="dv-quem" style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.36, '--c': CORES_PESSOA[hash(nome) % CORES_PESSOA.length] } as React.CSSProperties}>
      {iniciais || '?'}
    </span>
  )
}

/**
 * Empréstimo com juros já combinados (migração 36): "Você recebeu R$ 250 e vai devolver R$ 270: R$ 20 de juros (8%)." O total
 * a devolver é o das parcelas (valor × quantas no total) ou o valor da dívida quando começou. null sem o valor recebido.
 */
const custoDoEmprestimo = (s: SituacaoDivida, recebe: boolean) => {
  const o = s.original
  const r = o.valor_recebido
  if (r == null || r <= 0) return null
  const moeda = o.moeda || moedaAtual()
  const total = o.valor_parcela && o.total_parcelas ? o.valor_parcela * o.total_parcelas : nativoDiv(s, s.saldoInicial)
  const juros = Math.max(0, Math.round((total - r) * 100) / 100)
  if (juros <= 0) return recebe ? tx('Você emprestou {0}, sem juros.', fmtMoeda(r, moeda)) : tx('Você recebeu {0}, sem juros.', fmtMoeda(r, moeda))
  const p = fmtTaxa((juros / r) * 100)
  return recebe
    ? tx('Você emprestou {0} e vai receber {1}: {2} de juros ({3}%).', fmtMoeda(r, moeda), fmtMoeda(total, moeda), fmtMoeda(juros, moeda), p)
    : tx('Você recebeu {0} e vai devolver {1}: {2} de juros ({3}%).', fmtMoeda(r, moeda), fmtMoeda(total, moeda), fmtMoeda(juros, moeda), p)
}

/** "1,8% ao mês" quando a pessoa informou os juros de uma dívida que ela deve e ainda não quitou; senão null. */
const jurosDaDivida = (s: SituacaoDivida) => {
  const j = s.divida.juros_mes
  return !meDevem(s.divida) && s.restante > 0 && typeof j === 'number' && j > 0 ? tx('{0}% ao mês', fmtTaxa(j)) : null
}

function CartaoDivida({ s, cal, estado, recebe, indice, prom, aoAbrir, aoPagar, aoConferir }: {
  s: SituacaoDivida; cal: Calendario | null; estado: ReturnType<typeof estadoDe>; recebe: boolean; indice: number
  /** Promessas de pagamento: a que vale agora aparece embaixo da linha do atraso. */
  prom?: Promessas
  aoAbrir: () => void; aoPagar: () => void; aoConferir?: () => void
}) {
  const p = parcelasDe(s)
  const nPartes = s.divida.partes?.length ? gruposDasPartes(s.divida.partes).length : 0
  const quitada = s.restante <= 0
  // sem parcela nem data, não há valor certo a sugerir: a pessoa digita quanto pagou; atrasada, já vem com os juros
  const sugerido = sugeridoParaPagar(s, cal)
  const verbo = recebe ? tx('Receber') : tx('Pagar')
  const { montagem, miolo } = mioloDaDivida(s, cal, recebe, hojeLocal())
  return (
    <article className={`cartao dv-cartao ${estado.id}`} style={{ animationDelay: `${Math.min(indice, 8) * 60}ms` }}>
      <button className="dv-cartao-corpo" onClick={aoAbrir} aria-label={tx('Ver {0}', s.divida.descricao)}>
        <header className="dv-cartao-cab">
          <Quem s={s} />
          <span className="dv-cartao-nome">
            <strong>{s.divida.descricao}</strong>
            <small>{[s.divida.pessoa, nPartes ? (nPartes === 1 ? tx('1 parte') : tx('{0} partes', nPartes)) : null, p && !quitada ? tx('parcela {0} de {1}', p.proxima, totalDeParcelas(s)) : null, jurosDaDivida(s)].filter(Boolean).join(' · ') || (s.divida.valor_parcela ? tx('parcelado') : tx('valor único'))}</small>
          </span>
          <span className={`chip-estado dv ${estado.id}`}>{estado.texto}</span>
        </header>
        {/* o miolo é montado para esta dívida (lib/cartaoDaDivida.ts): o destaque e as peças que servem a ela */}
        {miolo}
        {prom && !quitada && <LinhaDaPromessa s={s} p={prom} recebe={recebe} hoje={hojeLocal()} />}
      </button>
      {!quitada && (
        <button className={`btn ${estado.id === 'atrasada' ? 'perigo-forte' : 'primario'} dv-cartao-botao`} onClick={aoPagar}>
          <Icone nome={recebe ? 'receber' : 'check'} tamanho={16} /> {sugerido ? `${verbo} ${fmtDiv(s, sugerido)}` : recebe ? tx('Lançar recebimento') : tx('Lançar pagamento')}
        </button>
      )}
      {montagem.conferir && aoConferir && (
        <button className="link dv-cartao-conferir" onClick={aoConferir}><Icone nome="check" tamanho={14} /> {tx('Conferi com o banco')}</button>
      )}
    </article>
  )
}

/** Jeito simples: a dívida num quadro grande, com o selo de quem, quanto falta, a barra do que já foi e um botão só. */
function TileDivida({ s, cal, estado, recebe, indice, aoAbrir, aoPagar }: {
  s: SituacaoDivida; cal: Calendario | null; estado: ReturnType<typeof estadoDe>; recebe: boolean; indice: number; aoAbrir: () => void; aoPagar: () => void
}) {
  const pct = s.saldoInicial > 0 ? (s.saldoInicial - s.restante) / s.saldoInicial : 1
  const sugerido = sugeridoParaPagar(s, cal)
  const atrasada = estado.id === 'atrasada'
  return (
    <article className={`vt-tile dv-tile ${estado.id}`} style={{ '--c': atrasada ? 'var(--saida)' : corDe(s), '--i': indice } as React.CSSProperties}>
      <button className="dv-tile-corpo" onClick={aoAbrir} aria-label={tx('Ver {0}', s.divida.descricao)}>
        <span className="vt-tile-topo">
          <Quem s={s} tamanho={44} />
          <span><strong>{s.divida.descricao}</strong><small>{estado.texto}</small></span>
          <Anel valor={pct} cor="var(--entrada)" tamanho={46}>{Math.round(pct * 100)}%</Anel>
        </span>
        <span className="dv-tile-valor">
          <small>{recebe ? tx('falta receber') : tx('falta pagar')}</small>
          <b className="vt-tile-valor"><Numero valor={s.restanteHoje} formato={(n) => fmtDiv(s, n)} /></b>
        </span>
        {cal?.proxima && !atrasada && <span className="dv-tile-data"><Icone nome="calendario" tamanho={14} /> {fmtDataCurta(cal.proxima.vencimento)}</span>}
        {atrasada && cal && <span className="dv-tile-data ruim"><Icone nome="relogio" tamanho={14} /> {tx('desde {0}', fmtDataCurta(cal.atrasadas[0].vencimento))}</span>}
      </button>
      <button className={`btn ${atrasada ? 'perigo-forte' : 'primario'}`} onClick={aoPagar}>
        <Icone nome={recebe ? 'receber' : 'check'} tamanho={16} /> {sugerido ? (recebe ? tx('Receber {0}', fmtDiv(s, sugerido)) : tx('Pagar {0}', fmtDiv(s, sugerido))) : recebe ? tx('Lançar recebimento') : tx('Lançar pagamento')}
      </button>
    </article>
  )
}

const ROTULO_PARCELA: Record<ParcelaDivida['estado'], string> = {
  paga: tx('paga'), parcial: tx('pela metade'), atrasada: tx('atrasada'), vence_hoje: tx('vence hoje'), a_vencer: tx('a vencer'),
}

/**
 * Tudo de uma dívida: quanto falta, cada parcela com a situação, o que já foi pago ou recebido e o botão de pagar.
 * Dívida sem vencimento pede só "quando vence a próxima?" para montar o calendário.
 */
export function Ficha({ c, s, cal, recebe, conferir, aoFechar, aoEditar }: {
  c: Ctx; s: SituacaoDivida; cal: Calendario | null; recebe: boolean; conferir?: boolean; aoFechar: () => void; aoEditar: () => void
}) {
  const [proxima, setProxima] = useState('')
  const [conferindo, setConferindo] = useState(Boolean(conferir))
  const comJuros = s.jurosAtraso > 0
  const regra = regraDoAtraso(s.divida)
  const p = parcelasDe(s)
  const lancs = c.d.lancs.filter((l) => l.divida_id === s.divida.id)
  const outrosAnos = c.d.pagamentos.filter((x) => x.divida_id === s.divida.id && !lancs.some((l) => l.id === x.id))
  const movimentos = [
    ...lancs.map((l) => ({ id: l.id, data: l.data, texto: l.moeda_original && l.valor_original ? fmtMoeda(l.valor_original, l.moeda_original) : fmtValor(l.valor), descricao: l.descricao, lanc: l, aumenta: aumentaDivida(l.tipo, s.original), sinal: aumentaDivida(l.tipo, s.original) ? '+ ' : '' })),
    ...outrosAnos.map((x) => ({ id: x.id, data: x.data, texto: x.moeda_original && x.valor_original ? fmtMoeda(x.valor_original, x.moeda_original) : fmtValor(x.valor), descricao: '', lanc: null, aumenta: aumentaDivida(x.tipo, s.original), sinal: aumentaDivida(x.tipo, s.original) ? '+ ' : '' })),
    // juros, acordo, desconto: mudanças de saldo sem lançamento, para a linha do gráfico ter explicação
    ...s.ajustes.map((a) => ({ id: `aj-${a.data}-${a.valor}`, data: a.data, texto: fmtDiv(s, Math.abs(a.valor)), descricao: tx('ajuste de saldo'), lanc: null, aumenta: a.valor > 0, sinal: a.valor > 0 ? '+ ' : '− ' })),
  ].sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''))
  const quitada = s.restante <= 0
  const sugerido = sugeridoParaPagar(s, cal)
  const definirVencimento = () => {
    if (!proxima) return
    void c.d.updDivida(s.divida.id, {
      inicio: inicioPelaProxima(proxima, s.divida.valor_parcela ? p?.pagas ?? 0 : 0),
      total_parcelas: s.divida.valor_parcela ? totalDeParcelas(s) : null,
    })
  }

  return (
    <Modal titulo={recebe ? tx('A receber') : tx('Dívida')} aoFechar={aoFechar}>
      <div className="dv-ficha">
        <header className="dv-ficha-cab">
          <Quem s={s} tamanho={52} />
          <span className="dv-ficha-nome">
            <h3>{s.divida.descricao}</h3>
            <small>{[s.divida.pessoa ? `${recebe ? tx('quem deve') : tx('com')}: ${s.divida.pessoa}` : recebe ? tx('a receber') : tx('dívida'), jurosDaDivida(s)].filter(Boolean).join(' · ')}</small>
          </span>
          <button className="btn" onClick={aoEditar}><Icone nome="lapis" tamanho={15} /> {tx('Editar')}</button>
        </header>

        <div className="dv-ficha-numeros">
          <span><small>{recebe ? tx('falta receber') : comJuros ? tx('falta pagar hoje') : tx('falta pagar')}</small><strong>{fmtDiv(s, s.restanteHoje)}</strong>{s.moeda && <small className="dv-aprox">{aproxDiv(s, s.restanteHoje)}</small>}<SeloJuros s={s} /></span>
          <span><small>{recebe ? tx('já recebido') : tx('já pago')}</small><strong className="bom">{fmtDiv(s, Math.max(0, s.saldoInicial - s.restante))}</strong></span>
          <span><small>{s.divida.valor_parcela ? tx('parcela') : tx('total')}</small><strong>{fmtDiv(s, s.divida.valor_parcela ?? s.saldoInicial)}</strong></span>
        </div>

        {!recebe && !quitada && !c.d.dividasSemEspera && (
          <section className={`dv-espera-ficha ${s.divida.em_espera ? 'ligada' : ''}`}>
            <span className="dv-espera-ficha-texto">
              <strong><Icone nome="relogio" tamanho={15} /> {s.divida.em_espera ? tx('Em espera') : tx('Não vai pagar esta agora?')}</strong>
              <small>{s.divida.em_espera
                ? tx('Fica fora do Kairo, dos gráficos e da Início. Continua correndo juros e somando no total geral.')
                : tx('Ponha em espera: ela continua aqui, correndo juros, mas o Kairo e os gráficos deixam de contar com ela.')}</small>
            </span>
            <button className="btn" onClick={() => void c.d.updDivida(s.divida.id, { em_espera: !s.divida.em_espera })}>
              {s.divida.em_espera ? tx('Voltar a contar') : tx('Pôr em espera')}
            </button>
          </section>
        )}

        {custoDoEmprestimo(s, recebe) && <p className="campo-ajuda dv-custo"><Icone nome="calculadora" tamanho={14} /> {custoDoEmprestimo(s, recebe)}</p>}

        {!recebe && !quitada && !c.d.dividasSemAtraso && (
          <section className="dv-atraso">
            <p className="campo-ajuda">
              <Icone nome="relogio" tamanho={14} /> {regra ?? tx('Confira com o banco de tempos em tempos: eu aprendo quanto essa dívida cresce de verdade.')}
              {comJuros && <> · {tx('{0} de juros estimados até hoje (registrado: {1})', fmtDiv(s, s.jurosAtraso), fmtDiv(s, s.restante))}</>}
            </p>
            {conferindo
              ? <ConferirComBanco s={s} cal={cal} d={c.d} aoFechar={() => setConferindo(false)} />
              : <button className="btn" onClick={() => setConferindo(true)}><Icone nome="check" tamanho={15} /> {tx('Conferi com o banco')}</button>}
          </section>
        )}

        {cal ? (
          <section>
            <h4 className="dv-ficha-titulo">{cal.parcelas.length > 1 ? tx('Parcelas') : tx('Combinado')}
              {cal.atrasadas.length > 0 && <span className="chip-estado dv atrasada">{tx('{0} atrasado', fmtDiv(s, atrasadoHoje(s, cal)))}</span>}
            </h4>
            <ol className="dv-calendario">
              {cal.parcelas.map((x, i) => (
                <li key={x.n} className={x.estado} style={{ '--p': `${(x.pago / x.valor) * 100}%`, animationDelay: `${Math.min(i, 24) * 25}ms` } as React.CSSProperties}>
                  <span className="dv-cal-n">{cal.parcelas.length > 1 ? `${x.n}ª` : <Icone nome="calendario" tamanho={13} />}</span>
                  <span className="dv-cal-mes">{s.divida.partes?.length ? fmtDataCurta(x.vencimento) : mesCurto(x.vencimento)}</span>
                  <span className="dv-cal-valor">{x.estado === 'paga' ? <Icone nome="check" tamanho={14} /> : fmtDiv(s, x.falta + (s.atraso?.porParcela.get(x.n) ?? 0)).replace(/,00$/, '')}</span>
                  <span className="dv-cal-estado">{s.atraso?.porParcela.get(x.n)
                    ? (x.pago > 0 ? tx('{0} pago, com juros', fmtDiv(s, x.pago).replace(/,00$/, '')) : tx('atrasada, com juros'))
                    : x.pago > 0 && x.estado !== 'paga' ? (recebe ? tx('{0} recebido', fmtDiv(s, x.pago).replace(/,00$/, '')) : tx('{0} pago', fmtDiv(s, x.pago).replace(/,00$/, ''))) : ROTULO_PARCELA[x.estado]}</span>
                </li>
              ))}
            </ol>
            <p className="campo-ajuda">{(recebe ? tx('O que você recebe cobre as parcelas da mais antiga para a mais nova: pagou metade, a parcela fica pela metade; pagou a mais, adianta as próximas.') : tx('O que você paga cobre as parcelas da mais antiga para a mais nova: pagou metade, a parcela fica pela metade; pagou a mais, adianta as próximas.'))}</p>
          </section>
        ) : !c.d.dividasSemExtras && !quitada && !s.divida.partes?.length ? (
          <section className="dv-sem-data">
            <Icone nome="calendario" tamanho={20} />
            <span>
              <b>{s.divida.valor_parcela ? tx('Quando vence a próxima parcela?') : tx('Tem data combinada?')}</b>
              <small>{tx('Com a data, o app mostra o que está em dia e o que atrasou.')}</small>
            </span>
            <CampoData valor={proxima} aoMudar={setProxima} rotulo={tx('Vencimento')} />
            <button className="btn" onClick={definirVencimento} disabled={!proxima}>{tx('Salvar')}</button>
          </section>
        ) : null}

        {!c.d.dividasSemExtras && (() => {
          const pr = promessasDe(s, c.d.pagamentos, hojeLocal())
          const vencidas = pr.lista.filter((x) => x.estado !== 'aguardando' && x.estado !== 'hoje')
          // a frase muda de um dia para o outro (e entre dívidas), mas não enquanto a pessoa digita
          const fala = naHoraDaPromessa(c.analise, { cumpridas: vencidas.filter((x) => x.estado === 'cumprida').length, falhas: vencidas.filter((x) => x.estado === 'nao_cumprida' || x.estado === 'trocada').length }, recebe, sementeDe(`${s.divida.id}|${hojeLocal()}`))
          return <PromessasDaDivida s={s} p={pr} d={c.d} recebe={recebe} hoje={hojeLocal()} fala={fala} />
        })()}

        {!c.d.dividasSemExtras && <PartesDaDivida s={s} cal={cal} d={c.d} recebe={recebe} />}

        <ConferenciasDaDivida s={s} cal={cal} d={c.d} />

        <section>
          <h4 className="dv-ficha-titulo">{recebe ? tx('Recebimentos') : tx('Pagamentos')} <small>{movimentos.length || ''}</small></h4>
          {movimentos.length ? (
            <ul className="dv-movimentos">
              {movimentos.slice(0, 12).map((m) => (
                <li key={m.id}>
                  <button disabled={!m.lanc} onClick={() => { if (m.lanc) { aoFechar(); c.editarLancamento(m.lanc) } }}>
                    <span className="ccd-hist-icone ok"><Icone nome={m.aumenta ? 'receber' : recebe ? 'receber' : 'check'} tamanho={15} /></span>
                    <span className="ccd-hist-texto"><strong>{m.data ? fmtDataLonga(m.data) : tx('sem data')}</strong><small>{m.descricao || (m.aumenta ? tx('emprestado a mais') : recebe ? tx('recebido') : tx('pago'))}</small></span>
                    <span className="ccd-hist-valor">{m.sinal}{m.texto}</span>
                    {m.lanc && <Icone nome="lapis" tamanho={14} />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="quadro-vazio">{tx('Nada {0} ainda. Use o botão abaixo: o valor já vem sugerido e dá para trocar (pagar parte ou mais de uma parcela).', recebe ? tx('recebido') : tx('pago'))}</p>
          )}
        </section>

        <div className="form-acoes">
          <span className="espaco" />
          {!quitada && (
            <button className="btn primario" onClick={() => { aoFechar(); c.pagarDivida(s) }}>
              <Icone nome={recebe ? 'receber' : 'check'} tamanho={16} /> {recebe ? tx('Receber') : tx('Pagar')}{sugerido ? ` ${fmtDiv(s, sugerido)}` : ''}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
