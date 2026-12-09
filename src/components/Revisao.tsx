/**
 * A revisão rápida e o que mostra o estado das informações (docs/arquitetura-do-painel.md, 4.26):
 *  - `FaixaDaRevisao`: na Início, quando foi a última revisão e o último lançamento; no dia do convite, o convite.
 *  - `RevisaoRapida`: o ritual em três passos (o que mudou, o que vem por aí, revisão concluída com o resumo).
 *  - `EfeitoDaAtualizacao`: depois de lançar, corrigir ou excluir, o que mudou no mês.
 * As contas ficam em lib/revisao.ts (puro) e lib/useMesDaInicio.ts (as mesmas da Início).
 */
import { useState } from 'react'
import { FormBaixa } from './FormBaixa'
import { Icone } from './Icone'
import { Kairo } from './Kairo'
import type { Humor } from '../lib/kairo'
import type { Reanalise } from '../lib/analise'
import { Modal } from './ui'
import { fmtDataCurta, fmtMesAno, fmtValor, MESES_NOME, noMeioDaFrase } from '../lib/format'
import type { SituacaoConta } from '../lib/contasFixas'
import { daquiA, type Tarefa } from '../lib/paraFazer'
import {
  ateAProximaEntrada, diaDe, FREQUENCIAS, fraseDoConvite, mudancaNoFim, novosDesde, type AteAEntrada, type FotoDoMes, type Frequencia,
} from '../lib/revisao'
import { tx } from '../lib/textos'
import type { Lancamento, Tipo } from '../lib/types'
import { useMesDaInicio } from '../lib/useMesDaInicio'
import type { Ctx } from '../pages/contexto'
import './revisao.css'

// ---------- a faixa da Início ----------

/** Na Início: o estado das informações (revisado quando, último lançamento) e, no dia, o convite para revisar. */
export function FaixaDaRevisao({ c }: { c: Ctx }) {
  const { estado, dados } = c.revisao
  const [ajustar, setAjustar] = useState(false)
  if (c.contaNova) return null
  const convite = estado.convidar ? fraseDoConvite(estado) : null
  return (
    <>
      {convite ? (
        <section className="revisao-convite" aria-label={tx('Revisão do mês')}>
          <span className="revisao-convite-icone" aria-hidden="true"><Icone nome="check" tamanho={22} /></span>
          <div className="revisao-convite-texto">
            <b>{convite.titulo}</b>
            <p>{convite.texto}</p>
            <small>{estado.revisado}{estado.registro ? ` · ${estado.registro}` : ''}</small>
          </div>
          <div className="revisao-convite-acoes">
            <button className="btn primario" onClick={c.revisar}>{convite.botao}</button>
            <button className="link" onClick={() => c.mudarRevisao({ adiadoAte: diaDe(new Date()) })}>{tx('Agora não')}</button>
            <button className="link" onClick={() => setAjustar(true)}>{tx('Ajustar convite')}</button>
          </div>
        </section>
      ) : (
        <div className="revisao-linha" role="status">
          <Icone nome={dados.em ? 'check' : 'relogio'} tamanho={16} />
          <span>
            <b>{estado.revisado}</b>
            {estado.registro && <> · {estado.registro}</>}
            {estado.nota && estado.dias !== null && estado.dias <= 1 && <small>{estado.nota}</small>}
          </span>
          <span className="revisao-linha-acoes">
            <button className="link" onClick={c.revisar}>{tx('Revisar')}</button>
            <button className="link revisao-linha-ajustar" onClick={() => setAjustar(true)} aria-label={tx('Ajustar convite')} title={tx('Ajustar convite')}>
              <Icone nome="ajustes" tamanho={16} />
            </button>
          </span>
        </div>
      )}
      {ajustar && <AjustarConvite atual={dados.frequencia} aoMudar={(f) => c.mudarRevisao({ frequencia: f, adiadoAte: null })} aoFechar={() => setAjustar(false)} />}
    </>
  )
}

/** As opções do convite e o aviso de que ele só aparece dentro do app. */
function EscolhaDoConvite({ atual, aoMudar }: { atual: Frequencia; aoMudar: (f: Frequencia) => void }) {
  return (
    <div className="revisao-frequencia">
      <div className="chips" role="radiogroup" aria-label={tx('Convite para revisar')}>
        {FREQUENCIAS.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={atual === f.id} className={`chip ${atual === f.id ? 'ativo' : ''}`} onClick={() => aoMudar(f.id)}>
            {f.nome()}
          </button>
        ))}
      </div>
      <small>{tx('O convite aparece aqui na Início do app. Por enquanto o OpusCash não envia notificações para o celular.')}</small>
    </div>
  )
}

function AjustarConvite({ atual, aoMudar, aoFechar }: { atual: Frequencia; aoMudar: (f: Frequencia) => void; aoFechar: () => void }) {
  return (
    <Modal titulo={tx('Convite para revisar')} aoFechar={aoFechar}>
      <div className="revisao-ajustar">
        <p>{tx('De quanto em quanto tempo você quer o convite para pôr o mês em dia?')}</p>
        <EscolhaDoConvite atual={atual} aoMudar={aoMudar} />
        <div className="form-acoes"><span className="espaco" /><button className="btn primario" onClick={aoFechar}>{tx('Pronto')}</button></div>
      </div>
    </Modal>
  )
}

// ---------- frases que a revisão e o efeito dividem ----------

/** "Deve sobrar no dia 31" / "Pode faltar no dia 31" / "Sobrou em novembro"… */
function rotuloDoFim(f: FotoDoMes) {
  const nome = noMeioDaFrase(MESES_NOME[f.mes - 1])
  if (f.momento === 'passado') return f.fim >= 0 ? tx('Sobrou em {0}', nome) : tx('Faltou em {0}', nome)
  if (f.momento === 'futuro') return f.fim >= 0 ? tx('Deve sobrar em {0}', nome) : tx('Pode faltar em {0}', nome)
  return f.fim >= 0 ? tx('Deve sobrar no dia {0}', f.dias) : tx('Pode faltar no dia {0}', f.dias)
}

/** "Até 20 de dez (Salário), ainda saem R$ 850 em 3 contas." */
function fraseAteAEntrada(a: AteAEntrada) {
  const contas = a.quantas === 1 ? tx('1 conta') : tx('{0} contas', a.quantas)
  if (a.proxima?.data) {
    return a.saidas > 0
      ? tx('Até a próxima entrada ({0}, {1}), ainda saem {2} em {3}.', a.proxima.descricao, fmtDataCurta(a.proxima.data), fmtValor(a.saidas), contas)
      : tx('Nada previsto para sair até a próxima entrada ({0}, {1}).', a.proxima.descricao, fmtDataCurta(a.proxima.data))
  }
  return a.saidas > 0
    ? tx('Nenhuma entrada prevista até o fim do mês. Ainda saem {0} em {1}.', fmtValor(a.saidas), contas)
    : tx('Nenhuma entrada nem conta prevista até o fim do mês.')
}

const mudancaTexto = (d: number) => (d > 0 ? tx('{0} a mais do que antes', fmtValor(d)) : tx('{0} a menos do que antes', fmtValor(-d)))

// ---------- o efeito de um lançamento ----------

export interface ItemDoEfeito {
  acao: 'novo' | 'editado' | 'excluido'
  tipo: Tipo
  descricao: string
  valor: number
  ano: number
  mes: number
  /** Para "Corrigir" (o lançamento gravado). */
  lanc?: Lancamento
  /** Compra no cartão: em quantas vezes. */
  parcelas?: number
}

export interface Efeito {
  /** O mês antes da primeira gravação desta vez que o formulário ficou aberto. */
  antes: FotoDoMes
  itens: ItemDoEfeito[]
  /** Qual abertura do formulário (os salvos com "Salvar e lançar outro" somam no mesmo efeito). */
  sessao: number
  /** A hora da reanálise do Kairo que já existia ao abrir o formulário: uma mais nova aparece neste cartão. */
  desde: number
}

function tituloDoEfeito(itens: ItemDoEfeito[]) {
  if (itens.length > 1) {
    const novos = itens.filter((i) => i.acao === 'novo').length
    return novos === itens.length ? tx('{0} lançamentos salvos', novos) : tx('{0} mudanças salvas', itens.length)
  }
  const i = itens[0]
  const nome = i.descricao || (i.tipo === 'entrada' ? tx('Entrada') : tx('Saída'))
  if (i.acao === 'excluido') return tx('Excluído: {0}', nome)
  if (i.acao === 'editado') return tx('Corrigido: {0}', nome)
  return i.parcelas && i.parcelas > 1 ? tx('Lançado: {0} · {1}x', nome, i.parcelas) : tx('Lançado: {0}', nome)
}

/** Depois de salvar: o que mudou no mês aberto (previsão do fim do mês, antes e depois, e o que sai até a próxima entrada). */
export function EfeitoDaAtualizacao({ c, efeito, agora, ateEntrada, aoFechar, kairo }: {
  c: Ctx; efeito: Efeito; agora: FotoDoMes; ateEntrada: AteAEntrada | null; aoFechar: () => void
  /** O que o Kairo achou da mudança (a nota do Consultor): uma linha aqui, no lugar do aviso à parte. */
  kairo?: { r: Reanalise; aoVer: () => void } | null
}) {
  const itens = efeito.itens
  const doMes = itens.some((i) => i.ano === agora.ano && i.mes === agora.mes)
  const mudanca = mudancaNoFim(efeito.antes, agora)
  const unico = itens.length === 1 && itens[0].acao !== 'excluido' && itens[0].lanc ? itens[0] : null
  const fora = !doMes ? itens[0] : null
  const vermelho = agora.momento === 'atual' && agora.fim < 0
  return (
    <aside className="efeito" role="status" aria-live="polite">
      <header>
        <span className="efeito-icone" aria-hidden="true"><Icone nome="check" tamanho={18} /></span>
        <b>{tituloDoEfeito(itens)}</b>
        {itens.length === 1 && itens[0].acao !== 'excluido' && <span className={`efeito-valor ${itens[0].tipo}`}>{fmtValor(itens[0].valor)}</span>}
        <button className="icone-btn" onClick={aoFechar} aria-label={tx('Fechar')}><Icone nome="fechar" tamanho={18} /></button>
      </header>
      {fora ? (
        <p>{tx('Ficou em {0}. Os números de {1} não mudam.', fmtMesAno(fora.ano, fora.mes), noMeioDaFrase(MESES_NOME[agora.mes - 1]))}</p>
      ) : (
        <>
          <p className="efeito-numero">
            <span>{rotuloDoFim(agora)}</span>
            <b className={agora.fim < 0 ? 'neg' : ''}>{fmtValor(Math.abs(agora.fim))}</b>
          </p>
          {mudanca !== null && <p className="efeito-mudanca">{mudancaTexto(mudanca)}</p>}
          {ateEntrada && <p>{fraseAteAEntrada(ateEntrada)}</p>}
          {agora.momento !== 'passado' && <small>{tx('Previsão com o que está no app: o que não foi lançado não entra.')}</small>}
        </>
      )}
      {kairo && <LinhaDoKairo r={kairo.r} aoVer={kairo.aoVer} />}
      <div className="efeito-acoes">
        {unico?.lanc && <button className="link" onClick={() => { const l = unico.lanc!; aoFechar(); c.editarLancamento(l) }}><Icone nome="lapis" tamanho={15} />{tx('Corrigir')}</button>}
        {fora && <button className="link" onClick={() => { c.irParaAno(fora.ano); c.irParaMes(fora.mes); aoFechar() }}>{tx('Ver {0}', fmtMesAno(fora.ano, fora.mes))}</button>}
        {vermelho && <button className="link" onClick={() => { aoFechar(); c.revisar() }}>{tx('Revisar o mês')}</button>}
      </div>
    </aside>
  )
}

/** A nota do Kairo depois da mudança (ou, sem nota, o que mais mudou na análise), com o atalho para o Consultor. */
function LinhaDoKairo({ r, aoVer }: { r: Reanalise; aoVer: () => void }) {
  const delta = r.nota !== null && r.notaAntes !== null ? r.nota - r.notaAntes : 0
  const humor: Humor = delta > 0 ? 'feliz' : delta < 0 ? 'preocupado' : 'calmo'
  const texto = r.nota !== null
    ? (delta !== 0 ? tx('Kairo: nota {0} ({1})', r.nota, delta > 0 ? `+${delta}` : String(delta)) : tx('Kairo: nota {0}, sem mudança', r.nota))
    : r.mudancas[0] ? tx('Kairo: {0}', r.mudancas[0].texto) : null
  if (!texto) return null
  return (
    <p className="efeito-kairo">
      <span aria-hidden="true"><Kairo humor={humor} tamanho={22} /></span>
      <span className={delta > 0 ? 'bom' : delta < 0 ? 'ruim' : ''}>{texto}</span>
      <button className="link" onClick={aoVer}>{tx('Ver análise')}</button>
    </p>
  )
}

// ---------- a revisão ----------

type Passo = 'mudou' | 'vem' | 'pronto'
type Resposta = 'tudo' | 'pode-faltar' | 'recomecar'

/** A revisão rápida, sempre no mês de hoje (quem abre já troca o mês). */
export function RevisaoRapida({ c, aoConcluir, aoFechar }: {
  c: Ctx
  aoConcluir: (r: { confirmouTudo: boolean; recomeco: boolean }) => void
  aoFechar: () => void
}) {
  const m = useMesDaInicio(c)
  const { estado, dados } = c.revisao
  const hojeDia = m.hojeIso
  // o que valia ao abrir: a revisão anterior, os lançamentos que já existiam, as contas e a previsão
  const [inicio] = useState(() => ({
    em: dados.em,
    revisado: estado.revisado,
    retorno: estado.retorno,
    dias: estado.dias ?? estado.diasDoRegistro,
    ids: new Set(c.d.lancs.map((l) => l.id)),
    tarefas: new Set(m.tarefas.lista.map((t) => t.chave)),
    fim: m.composicao.resultado,
  }))
  const [passo, setPasso] = useState<Passo>('mudou')
  const [resposta, setResposta] = useState<Resposta | null>(null)
  const [conferir, setConferir] = useState<SituacaoConta | null>(null)

  const novos = novosDesde(c.d.lancs, inicio.em, hojeDia)
  const lancadosAgora = novosDesde(c.d.lancs.filter((l) => !inicio.ids.has(l.id)), '1970-01-01T00:00:00Z', hojeDia).length
  const limite = daquiA(7)
  const proximas = m.tarefas.lista.filter((t) => t.estado === 'atrasada' || t.vencimento <= limite)
  const depois = m.tarefas.lista.filter((t) => !proximas.includes(t))
  const resolvidas = [...inicio.tarefas].filter((k) => !m.tarefas.lista.some((t) => t.chave === k)).length
  const ateEntrada = ateAProximaEntrada(m.ddMes.pendentes, hojeDia)
  const fim = m.composicao.resultado
  const foto: FotoDoMes = { ano: c.ano, mes: c.mes, momento: 'atual', resultado: m.composicao.referencia, fim, dias: m.ddMes.dias }
  const mudouNaRevisao = mudancaNoFim({ ...foto, fim: inicio.fim }, foto)
  const saldo = c.saldoCorrido.porMes[c.mes - 1]
  const temContas = Boolean(c.v.contas || c.v.cartoes || c.v.dividas)

  const agir = (t: Tarefa) => {
    if (t.origem === 'conta' && t.conta) return setConferir(t.conta)
    if (t.origem === 'fatura') {
      const id = t.chave.split(':')[1]
      const f = c.faturasAPagar.find((x) => x.cartao.id === id && x.f.vencimento === t.vencimento) ?? c.faturasAPagar.find((x) => x.cartao.id === id)
      if (f) return c.pagarFatura(f.chave)
      aoFechar()
    }
    t.botao.acao()
  }
  const concluir = () => {
    aoConcluir({ confirmouTudo: resposta === 'tudo', recomeco: resposta === 'recomecar' })
    setPasso('pronto')
  }
  const passos: { id: Passo; nome: string }[] = [
    { id: 'mudou', nome: tx('O que mudou') },
    { id: 'vem', nome: tx('O que vem por aí') },
    { id: 'pronto', nome: tx('Resumo') },
  ]
  const nomeMes = noMeioDaFrase(MESES_NOME[c.mes - 1])

  return (
    <>
      <Modal titulo={passo === 'pronto' ? tx('Revisão concluída') : tx('Revisão do mês')} aoFechar={aoFechar}>
        <div className="revisao">
          <ol className="revisao-passos" aria-label={tx('Passos da revisão')}>
            {passos.map((p, i) => (
              <li key={p.id} className={p.id === passo ? 'atual' : passos.findIndex((x) => x.id === passo) > i ? 'feito' : ''} aria-current={p.id === passo ? 'step' : undefined}>
                <span>{i + 1}</span>{p.nome}
              </li>
            ))}
          </ol>

          {passo === 'mudou' && (
            <section>
              <h3>{inicio.em ? tx('Desde a última revisão') : tx('Nos últimos 7 dias')}</h3>
              <p className="revisao-sub">{inicio.em ? inicio.revisado : tx('Ainda não há revisão anterior: aqui estão os lançamentos com data nos últimos 7 dias.')}</p>
              {inicio.retorno && (
                <p className="revisao-dica">
                  <Icone nome="ideia" tamanho={16} />
                  <span>{tx('Faz {0} dias. Não precisa lançar tudo o que passou: se quiser, lance só os gastos maiores e siga daqui.', inicio.dias ?? 14)}</span>
                </p>
              )}
              {novos.length ? (
                <ul className="revisao-lista">
                  {novos.slice(0, 8).map((l) => {
                    const cat = c.categoriaDe(l)
                    const completar = !l.descricao?.trim() || !cat || /^outros$/i.test(cat.nome)
                    return (
                      <li key={l.id}>
                        <button onClick={() => c.editarLancamento(l)}>
                          <Icone nome={l.tipo === 'entrada' ? 'receber' : 'enviar'} tamanho={18} />
                          <span className="revisao-item">
                            <b>{l.descricao?.trim() || tx('Sem descrição')}</b>
                            <small>{fmtDataCurta(l.data)}{cat ? ` · ${cat.nome}` : ''}{(l.parcelas ?? 1) > 1 ? ` · ${tx('{0}x no cartão', l.parcelas)}` : ''}</small>
                          </span>
                          {completar && <span className="revisao-completar">{tx('Completar')}</span>}
                          <span className={`revisao-valor ${l.tipo}`}>{fmtValor(l.valor)}</span>
                        </button>
                      </li>
                    )
                  })}
                  {novos.length > 8 && (
                    <li><button className="link" onClick={() => { aoFechar(); c.irPara('lancamentos') }}>{tx('Ver os {0} em Lançamentos', novos.length)}</button></li>
                  )}
                </ul>
              ) : (
                <p className="revisao-vazio">{inicio.em ? tx('Nenhum lançamento novo desde a última revisão.') : tx('Nenhum lançamento nos últimos 7 dias.')}</p>
              )}
              <div className="revisao-lancar">
                <button className="btn saida" onClick={() => c.novoLancamento('saida')}><Icone nome="mais" tamanho={16} />{tx('Gasto')}</button>
                <button className="btn entrada" onClick={() => c.novoLancamento('entrada')}><Icone nome="mais" tamanho={16} />{tx('Entrada')}</button>
              </div>
              <fieldset className="revisao-pergunta">
                <legend>{tx('Ficou faltando lançar alguma coisa?')}</legend>
                <div className="chips">
                  {([
                    ['tudo', tx('Não, está tudo aqui')],
                    ['pode-faltar', tx('Pode faltar, lanço depois')],
                    ...(inicio.retorno ? [['recomecar', tx('Recomeçar de hoje')]] : []),
                  ] as [Resposta, string][]).map(([id, nome]) => (
                    <button key={id} type="button" className={`chip ${resposta === id ? 'ativo' : ''}`} aria-pressed={resposta === id} onClick={() => setResposta(resposta === id ? null : id)}>{nome}</button>
                  ))}
                </div>
                <small>
                  {resposta === 'tudo' ? tx('O app vai mostrar que não houve outras movimentações até hoje.')
                    : resposta === 'recomecar' ? tx('O que ficou para trás não entra nas contas, e tudo bem: daqui em diante o app acompanha.')
                      : tx('Sem a sua confirmação, o app não supõe que não houve gasto: só mostra o que foi lançado.')}
                </small>
              </fieldset>
              <div className="form-acoes"><span className="espaco" /><button className="btn primario" onClick={() => setPasso('vem')}>{tx('Continuar')}<Icone nome="dir" tamanho={16} /></button></div>
            </section>
          )}

          {passo === 'vem' && (
            <section>
              <h3>{tx('Contas atrasadas e dos próximos 7 dias')}</h3>
              {proximas.length ? (
                <ul className="revisao-lista">
                  {proximas.map((t) => (
                    <li key={t.chave} className={t.estado === 'atrasada' ? 'atrasada' : ''}>
                      <div className="revisao-conta">
                        <Icone nome={t.origem === 'fatura' ? 'cartao' : t.origem === 'parcela' ? 'divida' : t.entrada ? 'receber' : 'calendario'} tamanho={18} />
                        <span className="revisao-item"><b>{t.titulo}</b><small>{t.frase}</small></span>
                        <span className={`revisao-valor ${t.entrada ? 'entrada' : 'saida'}`}>{t.valor}</span>
                        <button className="btn" onClick={() => agir(t)}>
                          {t.origem === 'conta' ? (t.entrada ? tx('Já recebi') : tx('Já paguei')) : t.origem === 'fatura' ? tx('Paguei a fatura') : tx('Paguei')}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="revisao-vazio">{temContas ? tx('Nada atrasado e nada vencendo nos próximos 7 dias.') : tx('Sem contas cadastradas. Cadastre as que se repetem (aluguel, luz, internet) e o app mostra aqui antes de vencerem.')}</p>
              )}
              {depois.length > 0 && <p className="revisao-sub">{depois.length === 1 ? tx('Mais 1 conta até o fim de {0}.', nomeMes) : tx('Mais {0} contas até o fim de {1}.', depois.length, nomeMes)}</p>}
              {!temContas && <button className="link" onClick={() => c.ligarModulo('contas')}>{tx('Ligar Contas do mês')}</button>}
              <div className="form-acoes">
                <button className="btn" onClick={() => setPasso('mudou')}><Icone nome="esq" tamanho={16} />{tx('Voltar')}</button>
                <span className="espaco" />
                <button className="btn primario" onClick={concluir}><Icone nome="check" tamanho={16} />{tx('Concluir revisão')}</button>
              </div>
            </section>
          )}

          {passo === 'pronto' && (
            <section className="revisao-pronto">
              <p className="revisao-feito"><Icone nome="check" tamanho={20} /> {tx('Atualizado hoje. Tudo anotado: pode fechar o app.')}</p>

              <div className={`revisao-fim ${fim < 0 ? 'neg' : ''}`}>
                <span>{rotuloDoFim(foto)}</span>
                <b>{fmtValor(Math.abs(fim))}</b>
                <small>{tx('Previsão: o que entrou − o que saiu + o que vai entrar − o que vai sair em {0}.', nomeMes)}</small>
                {mudouNaRevisao !== null && <small>{tx('Com o que você atualizou agora: {0}.', mudancaTexto(mudouNaRevisao))}</small>}
              </div>

              <ul className="revisao-resumo">
                <li><Icone nome="calendario" tamanho={18} /><span>{fraseAteAEntrada(ateEntrada)}</span></li>
                {ateEntrada.receberAtrasado > 0 && (
                  <li><Icone nome="alerta" tamanho={18} /><span>{tx('A previsão conta com {0} que já devia ter entrado. Se não entrou, marque quando cair ou mude a data.', fmtValor(ateEntrada.receberAtrasado))}</span></li>
                )}
                <li>
                  <Icone nome="balanca" tamanho={18} />
                  <span>
                    {tx('Até hoje em {0}: entrou {1} e saiu {2}. Isso não é o saldo do banco.', nomeMes, fmtValor(m.ddMes.entrou), fmtValor(m.ddMes.saiu))}
                    {saldo && <> {tx('Saldo calculado pelo app: {0} (a partir do saldo que você informou).', fmtValor(saldo.fim))}</>}
                  </span>
                </li>
              </ul>

              {m.situacao.estado === 'critico' || m.situacao.estado === 'atencao' ? (
                <div className={`revisao-situacao ${m.situacao.estado}`}>
                  <b>{m.situacao.selo}</b>
                  <p>{m.situacao.motivos[0]?.texto}</p>
                  {m.situacao.estado === 'critico'
                    ? <button className="btn" onClick={() => { aoFechar(); c.abrirPlanejamento() }}>{tx('Decidir o que pagar primeiro')}</button>
                    : m.atrasadasAPagar > 0 && c.v.contas && <button className="btn" onClick={() => { aoFechar(); c.irPara('contas') }}>{tx('Ver contas atrasadas')}</button>}
                </div>
              ) : m.situacao.estado === 'favoravel' && <p className="revisao-sub">{tx('Com o que está lançado e previsto, o mês fecha no azul.')}</p>}

              {lancadosAgora > 0 && (
                <p className="revisao-sub">{lancadosAgora === 1 ? tx('1 lançamento novo nesta revisão.') : tx('{0} lançamentos novos nesta revisão.', lancadosAgora)}</p>
              )}
              {resolvidas > 0 && (
                <p className="revisao-sub">{resolvidas === 1 ? tx('1 conta resolvida nesta revisão.') : tx('{0} contas resolvidas nesta revisão.', resolvidas)}</p>
              )}
              <p className="revisao-sub">
                {resposta === 'tudo' ? tx('Você confirmou que não faltava lançar nada.')
                  : resposta === 'recomecar' ? tx('Recomeço registrado: o app acompanha a partir de hoje.')
                    : tx('O que ainda não foi lançado fica fora dessas contas.')}
              </p>

              <details className="revisao-limites">
                <summary>{tx('De onde vêm esses números')}</summary>
                <p>{tx('Só do que está no app: lançamentos, contas do mês sem baixa, faturas em aberto e parcelas de dívida. O app não lê seu banco, então gastos que ainda não foram lançados não entram, e ele não sabe se falta algum.')}</p>
              </details>

              <div className="revisao-convite-ajuste">
                <b>{tx('Convite para a próxima revisão')}</b>
                <EscolhaDoConvite atual={dados.frequencia} aoMudar={(f) => c.mudarRevisao({ frequencia: f, adiadoAte: null })} />
                {estado.proxima && dados.frequencia !== 'nunca' && <small>{tx('Próximo convite: {0}.', fmtDataCurta(estado.proxima))}</small>}
              </div>

              <div className="form-acoes"><span className="espaco" /><button className="btn primario" onClick={aoFechar}>{tx('Fechar')}</button></div>
            </section>
          )}
        </div>
      </Modal>
      {conferir && <FormBaixa c={c} s={conferir} conferir aoFechar={() => setConferir(null)} />}
    </>
  )
}
