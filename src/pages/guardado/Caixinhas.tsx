/**
 * As caixinhas de cada banco na tela Dinheiro guardado (pedido do dono em 12/12/2026): cada lugar (conta, caixinha, reserva)
 * com o saldo, o que dá para tirar, o que está preso e quanto rende; e as quatro ações dele:
 *
 *  - **Guardar**: vira uma saída ligada ao lugar. Sai da conta escolhida (o banco principal ou o do próprio lugar) e não conta
 *    como gasto. "De nenhuma conta" só soma no lugar (dinheiro que estava fora do app).
 *  - **Resgatar**: vira uma entrada ligada ao lugar. Volta para a conta escolhida e não conta como entrada.
 *  - **Conferir com o banco**: o valor que o app do banco mostra hoje. Acerta o saldo e, nas caixinhas, guarda a conferência:
 *    com elas o Cairo aprende quanto o lugar rende (`cairo/aprendizado/rendimento.ts`), sem a pessoa precisar saber a taxa.
 *  - **Configurar**: o nome, quanto rende (se a pessoa souber) e se dá para tirar (tudo, só uma parte, nada até tal dia).
 *
 * Além da conta, da caixinha e da reserva de sempre, cada banco tem as caixinhas que a pessoa criar (pedido do dono em
 * 19/12/2026): id `cx-…` (`lib/types.ts`), a mesma configuração e as mesmas ações; apagar só com o saldo zerado.
 *
 * As contas são do Cairo (`lib/caixinhas.ts` → `cairo/fatos/guardado.ts`); esta tela só mostra e grava.
 */
import { useState, type ReactNode } from 'react'
import { BancoIcone } from '../../components/BancoIcone'
import { CampoData, Seletor } from '../../components/Escolhas'
import { Icone } from '../../components/Icone'
import { Numero } from '../../components/Numero'
import { Modal, Opcao } from '../../components/ui'
import { confirmar } from '../../lib/avisos'
import { diaParaMes, emPctDoCdi, semLeitura, type VistaDoLugar } from '../../lib/caixinhas'
import { COR } from '../../lib/charts'
import { mascarar } from '../../lib/dinheiro'
import { fmtDataCurta, fmtTaxa, fmtValor, paraCampo, parseNumero, simbolo } from '../../lib/format'
import { nomeDoLugar, rotuloDoTipo } from '../../lib/rotulos'
import { tx } from '../../lib/textos'
import { ehCaixinhaCriada, grupoDoLugar, lugaresDoBanco, novoIdDeCaixinha, type Banco, type Cofre, type Rende, type Resgate, type TipoBase, type TipoCaixa } from '../../lib/types'
import type { Ctx } from '../contexto'
import type { Guardado } from '../Patrimonio'
import './guardado.css'

export const ICONE_TIPO: Record<TipoBase, string> = { cc: 'carteira', caixinha: 'cofre', reserva: 'escudo' }
export const COR_TIPO: Record<TipoBase, string> = { cc: COR.caixa, caixinha: COR.entradas, reserva: COR.divida }
export const TEXTO_TIPO: Record<TipoBase, string> = {
  cc: tx('para o dia a dia'), caixinha: tx('rendendo, separado do dia a dia'), reserva: tx('só para imprevistos'),
}
export { nomeDoLugar }
/** Cores das caixinhas criadas (a de cada uma sai do id, então não muda de uma visita para outra). */
const CORES_CRIADAS = [COR.usd, COR.investimentos, '#e85d9b', '#22b35e', '#5b7cfa', '#d9a21b']
export function corDoLugar(t: TipoCaixa) {
  if (!ehCaixinhaCriada(t)) return COR_TIPO[t as TipoBase]
  let h = 0
  for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CORES_CRIADAS[h % CORES_CRIADAS.length]
}
export const iconeDoLugar = (t: TipoCaixa) => ICONE_TIPO[grupoDoLugar(t)]
const textoDoLugar = (t: TipoCaixa) => TEXTO_TIPO[grupoDoLugar(t)]
const centavos = (n: number) => Math.round(n * 100) / 100

/** Quanto rende, numa frase curta: "100% do CDI", "≈ 0,92% ao mês (aprendido)"; null sem saber. */
export function textoDaTaxa(v: VistaDoLugar | null, cofre: Cofre | undefined, c: Ctx): string | null {
  if (!v || v.taxaDia === null) return null
  if (cofre?.rende === 'nao' && v.fonte === 'declarada') return tx('Não rende')
  const mes = fmtTaxa(diaParaMes(v.taxaDia) * 100)
  if (v.fonte === 'declarada') {
    if (cofre?.rende === 'cdi' && typeof cofre.taxa === 'number') return tx('{0}% do CDI', fmtTaxa(cofre.taxa))
    if (cofre?.rende === 'ano' && typeof cofre.taxa === 'number') return tx('{0}% ao ano', fmtTaxa(cofre.taxa))
    return tx('{0}% ao mês', mes)
  }
  const cdi = emPctDoCdi(v.taxaDia, c.indices)
  return cdi !== null && cdi > 0
    ? tx('≈ {0}% ao mês, uns {1}% do CDI (aprendido)', mes, Math.round(cdi))
    : tx('≈ {0}% ao mês (aprendido)', mes)
}

// ---------- o que cada tela pede para abrir ----------

export type AcaoDoLugar =
  | { qual: 'guardar' | 'resgatar'; banco: string | null; lugar: TipoCaixa; conta?: string | null }
  | { qual: 'conferir' | 'configurar'; banco: string; lugar: TipoCaixa }
  | { qual: 'criar'; banco: string }

/** As janelas das ações (as mesmas no computador e no celular). */
export function useAcoesDoGuardado(c: Ctx, g: Guardado) {
  const [acao, setAcao] = useState<AcaoDoLugar | null>(null)
  const fechar = () => setAcao(null)
  let janela: ReactNode = null
  if (acao?.qual === 'guardar' || acao?.qual === 'resgatar') {
    janela = <JanelaMovimento key={`${acao.qual}-${acao.banco}-${acao.lugar}`} c={c} g={g} acao={acao} aoFechar={fechar} />
  } else if (acao?.qual === 'criar') {
    const banco = g.bancos.find((b) => b.id === acao.banco)
    if (banco) janela = <JanelaConfigurar key={`criar-${banco.id}`} c={c} g={g} banco={banco} tipo={novoIdDeCaixinha()} nova aoFechar={fechar} />
  } else if (acao) {
    const banco = g.bancos.find((b) => b.id === acao.banco)
    if (banco) janela = acao.qual === 'conferir'
      ? <JanelaConferir c={c} g={g} banco={banco} tipo={acao.lugar} aoFechar={fechar} aoConfigurar={() => setAcao({ ...acao, qual: 'configurar' })} />
      : <JanelaConfigurar c={c} g={g} banco={banco} tipo={acao.lugar} aoFechar={fechar} />
  }
  return { abrir: setAcao, janela }
}

// ---------- um lugar (conta, caixinha ou reserva) de um banco ----------

export function CartaoDoLugar({ c, g, banco, tipo, abrir, indice = 0 }: {
  c: Ctx; g: Guardado; banco: Banco; tipo: TipoCaixa; abrir: (a: AcaoDoLugar) => void; indice?: number
}) {
  const cofre = banco.cofres?.[tipo]
  const v = g.vistaDe(banco.id, tipo)
  const saldo = g.caixa[banco.id]?.[tipo] ?? 0
  const informado = typeof g.caixa[banco.id]?.[tipo] === 'number'
  const taxa = textoDaTaxa(v, cofre, c)
  const cc = tipo === 'cc'
  const garantias = tipo === 'caixinha' ? g.garantias(banco.id) : []
  const preso = v?.preso ?? 0
  const presoPor = v?.lugar.preso.por
  const ate = v?.lugar.preso.ate
  const conferido = v?.lugar.conferidoEm
  return (
    <article className="cartao gd-lugar" style={{ '--t': corDoLugar(tipo), animationDelay: `${indice * 70}ms` } as React.CSSProperties}>
      <header className="gd-lugar-cab">
        <span className="gd-tipo-icone"><Icone nome={iconeDoLugar(tipo)} tamanho={22} /></span>
        <span className="gd-tipo-texto">
          <strong>{nomeDoLugar(tipo, cofre)}</strong>
          <small>{taxa ?? (cofre?.nome ? rotuloDoTipo(tipo) : textoDoLugar(tipo))}</small>
        </span>
        {!cc && (
          <button type="button" className="icone-btn" aria-label={tx('Configurar {0}', nomeDoLugar(tipo, cofre))} title={tx('Configurar')}
            onClick={() => abrir({ qual: 'configurar', banco: banco.id, lugar: tipo })}>
            <Icone nome="engrenagem" tamanho={17} />
          </button>
        )}
      </header>

      <span className="gd-lugar-saldo">
        <b>{informado ? <Numero valor={saldo} formato={fmtValor} /> : '—'}</b>
        {!informado && <small>{tx('Ainda não informado')}</small>}
      </span>

      {(preso > 0 || garantias.length > 0) && (
        <span className="gd-lugar-chips">
          {preso > 0 && (
            <span className="chip-info gd-preso">
              <Icone nome={presoPor === 'cartao' ? 'cartao' : 'relogio'} tamanho={12} />
              {presoPor === 'cartao'
                ? tx('{0} segurando o limite do cartão', fmtValor(preso))
                : ate ? tx('{0} presos até {1}', fmtValor(preso), fmtDataCurta(ate)) : tx('{0} presos', fmtValor(preso))}
            </span>
          )}
          {preso > 0 && v?.livre !== null && v?.livre !== undefined && v.livre >= 0.01 && (
            <span className="chip-info bom"><Icone nome="check" tamanho={12} /> {tx('Dá para tirar {0}', fmtValor(v.livre))}</span>
          )}
          {preso <= 0 && garantias.map((k) => (
            <span key={k.id} className="chip-info bom"><Icone nome="escudo" tamanho={12} /> {tx('vira limite no {0}', k.nome)}</span>
          ))}
        </span>
      )}

      {!cc && (
        <div className="gd-lugar-rende">
          {v?.rendeNoMes !== null && v?.rendeNoMes !== undefined && v.rendeNoMes > 0 ? (
            <span className="gd-rende-linha"><Icone nome="sobe" tamanho={14} /> {tx('Rende uns {0} por mês', fmtValor(v.rendeNoMes))}</span>
          ) : cofre?.rende === 'nao' ? null : informado && saldo > 0 ? (
            <button type="button" className="link" onClick={() => abrir({ qual: 'configurar', banco: banco.id, lugar: tipo })}>
              {tx('Dizer quanto rende')} <Icone nome="seta" tamanho={13} />
            </button>
          ) : null}
          {v?.rendeuDesde && v.rendeuDesde.valor >= 0.01 && (
            <span className="gd-rendeu">
              <span>{tx('Rendeu uns {0} desde {1}', fmtValor(v.rendeuDesde.valor), fmtDataCurta(v.rendeuDesde.dia))}</span>
              <button type="button" className="link" onClick={() => void g.somarRendimento(banco, tipo, v.rendeuDesde!.valor)}>{tx('Somar ao saldo')}</button>
            </span>
          )}
          <small className="gd-conferido">
            {conferido ? tx('Conferido com o banco em {0}', fmtDataCurta(conferido)) : tx('Ainda não conferido com o banco')}
          </small>
        </div>
      )}

      <div className="gd-lugar-acoes">
        {cc ? (
          <>
            <button type="button" className="btn" onClick={() => abrir({ qual: 'conferir', banco: banco.id, lugar: tipo })}>
              <Icone nome="atualizar" tamanho={15} /> {tx('Conferir saldo')}
            </button>
            <button type="button" className="btn" onClick={() => abrir({ qual: 'guardar', banco: banco.id, lugar: 'caixinha', conta: banco.id })}>
              <Icone nome="cofre" tamanho={15} /> {tx('Guardar daqui')}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn primario" onClick={() => abrir({ qual: 'guardar', banco: banco.id, lugar: tipo })}>
              <Icone nome="mais" tamanho={15} /> {tx('Guardar')}
            </button>
            <button type="button" className="btn" disabled={!(saldo > 0)} onClick={() => abrir({ qual: 'resgatar', banco: banco.id, lugar: tipo })}>
              <Icone nome="receber" tamanho={15} /> {tx('Resgatar')}
            </button>
            <button type="button" className="btn" onClick={() => abrir({ qual: 'conferir', banco: banco.id, lugar: tipo })}>
              <Icone nome="atualizar" tamanho={15} /> {tx('Conferir')}
            </button>
          </>
        )}
      </div>
    </article>
  )
}

// ---------- o total do guardado nos bancos: dá para tirar, preso e rende ----------

export function ResumoDasCaixinhas({ g }: { g: Guardado }) {
  const { livre, preso, rendeNoMes, temLugar } = g
  if (!temLugar) return null
  return (
    <div className="gd-resumo" role="list">
      <span className="gd-resumo-item" role="listitem" style={{ '--c': COR.entradas } as React.CSSProperties}>
        <span className="gd-resumo-icone"><Icone nome="check" tamanho={16} /></span>
        <small>{tx('Dá para tirar hoje')}</small>
        <b><Numero valor={livre} formato={fmtValor} /></b>
      </span>
      <span className="gd-resumo-item" role="listitem" style={{ '--c': COR.divida } as React.CSSProperties}>
        <span className="gd-resumo-icone"><Icone nome="relogio" tamanho={16} /></span>
        <small>{tx('Preso agora')}</small>
        <b><Numero valor={preso} formato={fmtValor} /></b>
      </span>
      <span className="gd-resumo-item" role="listitem" style={{ '--c': COR.investimentos } as React.CSSProperties}>
        <span className="gd-resumo-icone"><Icone nome="sobe" tamanho={16} /></span>
        <small>{tx('Rende por mês')}</small>
        <b>{rendeNoMes > 0 ? <>≈ <Numero valor={rendeNoMes} formato={fmtValor} /></> : '—'}</b>
      </span>
    </div>
  )
}

/** A estrela do banco principal: o banco que a pessoa mais usa (de onde sai e para onde volta o dinheiro, por padrão). */
export function EstrelaPrincipal({ c, banco, comTexto }: { c: Ctx; banco: Banco; comTexto?: boolean }) {
  const e = Boolean(banco.principal)
  return (
    <button type="button" className={`gd-estrela ${e ? 'ativo' : ''} ${comTexto ? 'com-texto' : ''}`} aria-pressed={e}
      title={e ? tx('Banco principal. Toque para deixar de ser.') : tx('Marcar como o banco que você mais usa')}
      aria-label={e ? tx('Deixar de ser o banco principal') : tx('Marcar {0} como banco principal', banco.nome)}
      onClick={(ev) => { ev.stopPropagation(); void c.d.definirPrincipal(e ? null : banco.id) }}>
      <Icone nome="estrela" tamanho={comTexto ? 15 : 16} />
      {comTexto && <span>{e ? tx('Banco principal') : tx('Tornar principal')}</span>}
    </button>
  )
}

// ---------- campo de dinheiro das janelas ----------

function CampoDinheiro({ rotulo, texto, aoMudar, autoFocus, ajuda }: {
  rotulo: string; texto: string; aoMudar: (t: string) => void; autoFocus?: boolean; ajuda?: ReactNode
}) {
  return (
    <label className="campo-valor gd-campo-dinheiro">
      <span className="campo-rotulo">{rotulo}</span>
      <span className="campo-caixa">
        <span className="prefixo">{simbolo()}</span>
        <input inputMode="decimal" placeholder="0,00" value={texto} autoFocus={autoFocus}
          onFocus={(e) => e.target.select()} onChange={(e) => aoMudar(mascarar(e.target.value, 2))} />
      </span>
      {ajuda && <span className="campo-ajuda">{ajuda}</span>}
    </label>
  )
}

/** "Itaú → Caixinha: R$ 1.000 → R$ 1.200". */
function Antes({ rotulo, de, para }: { rotulo: string; de: number; para: number }) {
  return (
    <li>
      <span>{rotulo}</span>
      <span className="gd-antes-valores">{fmtValor(de)} <Icone nome="seta" tamanho={12} /> <b className={para >= de ? 'bom' : 'ruim'}>{fmtValor(para)}</b></span>
    </li>
  )
}

// ---------- guardar e resgatar ----------

function JanelaMovimento({ c, g, acao, aoFechar }: {
  c: Ctx; g: Guardado; acao: Extract<AcaoDoLugar, { qual: 'guardar' | 'resgatar' }>; aoFechar: () => void
}) {
  const guardar = acao.qual === 'guardar'
  const bancos = g.bancos
  const principal = bancos.find((b) => b.principal)
  const [bancoId, setBancoId] = useState(acao.banco ?? principal?.id ?? bancos[0]?.id ?? '')
  const [lugar, setLugar] = useState<TipoCaixa>(acao.lugar === 'cc' ? 'caixinha' : acao.lugar)
  // de onde sai (ou para onde volta): o pedido, senão a conta do próprio banco (a caixinha costuma sair da conta dele), e o
  // banco principal quando o do lugar não tem conta informada
  const contaPadrao = (id: string) => {
    if (acao.conta !== undefined) return acao.conta ?? ''
    const temConta = typeof g.caixa[id]?.cc === 'number'
    return temConta || !principal ? id : principal.id
  }
  const [conta, setConta] = useState<string>(() => contaPadrao(acao.banco ?? principal?.id ?? bancos[0]?.id ?? ''))
  const [texto, setTexto] = useState('')
  const [data, setData] = useState(g.hojeIso)
  const banco = bancos.find((b) => b.id === bancoId)
  const cofre = banco?.cofres?.[lugar]
  const nome = nomeDoLugar(lugar, cofre)
  const [descricao, setDescricao] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const valor = parseNumero(texto) ?? 0
  const v = banco ? g.vistaDe(banco.id, lugar) : null
  const saldoLugar = banco ? g.caixa[banco.id]?.[lugar] ?? 0 : 0
  const doMesAberto = data.slice(0, 7) === `${c.ano}-${String(c.mes).padStart(2, '0')}`
  const contaBanco = bancos.find((b) => b.id === conta)
  const saldoConta = contaBanco ? g.caixa[contaBanco.id]?.cc ?? 0 : 0
  const padrao = guardar
    ? tx('Guardar em {0} ({1})', banco?.nome ?? '', nome)
    : tx('Resgate de {0} ({1})', banco?.nome ?? '', nome)
  const tirandoDemais = !guardar && v?.livre !== null && v?.livre !== undefined && valor > v.livre + 0.005

  const salvar = async () => {
    if (!banco) return setErro(tx('Escolha o banco.'))
    if (!(valor > 0)) return setErro(tx('Digite quanto.'))
    if (!data) return setErro(tx('Escolha o dia.'))
    setSalvando(true)
    const ok = await c.moverGuardado({
      tipo: acao.qual, banco: banco.id, lugar, valor: centavos(valor), data, conta: conta || null, descricao: descricao.trim() || padrao,
    })
    setSalvando(false)
    if (ok) aoFechar()
    else setErro(tx('Não consegui gravar agora. Tente de novo.'))
  }

  const titulo = guardar ? tx('Guardar dinheiro') : tx('Resgatar dinheiro')
  return (
    <Modal titulo={titulo} aoFechar={aoFechar} cor={banco?.cor}>
      <form className="form gd-janela" onSubmit={(e) => { e.preventDefault(); void salvar() }}>
        {acao.banco === null && (
          <div className="campo">
            <span className="campo-rotulo">{guardar ? tx('Onde vai guardar') : tx('De onde vai tirar')}</span>
            <Seletor valor={bancoId} rotulo={guardar ? tx('Onde vai guardar') : tx('De onde vai tirar')}
              aoMudar={(id) => { setBancoId(id); setConta(contaPadrao(id)) }}
              opcoes={bancos.map((b) => ({ valor: b.id, rotulo: b.nome, cor: b.cor }))} />
          </div>
        )}
        {(acao.banco === null || acao.lugar === 'cc') && (
          <div className="chips" role="radiogroup" aria-label={tx('Em qual lugar')}>
            {(banco ? lugaresDoBanco(banco, g.caixa[banco.id]) : (['caixinha', 'reserva'] as TipoCaixa[])).filter((t) => t !== 'cc').map((t) => (
              <button key={t} type="button" role="radio" aria-checked={lugar === t} className={`chip ${lugar === t ? 'ativo' : ''}`} onClick={() => setLugar(t)}>
                <Icone nome={iconeDoLugar(t)} tamanho={14} /> {nomeDoLugar(t, banco?.cofres?.[t])}
              </button>
            ))}
          </div>
        )}
        {banco && acao.banco !== null && (
          <p className="gd-janela-onde">
            <BancoIcone nome={banco.nome} cor={banco.cor} tamanho={30} />
            <span><b>{nome}</b><small>{banco.nome} · {tx('tem {0}', fmtValor(saldoLugar))}</small></span>
          </p>
        )}

        <CampoDinheiro rotulo={guardar ? tx('Quanto vai guardar') : tx('Quanto vai resgatar')} texto={texto} autoFocus
          aoMudar={(t) => { setTexto(t); setErro(null) }}
          ajuda={!guardar && v?.livre !== null && v?.livre !== undefined && v.preso > 0 ? tx('Dá para tirar até {0} agora.', fmtValor(v.livre)) : undefined} />
        {tirandoDemais && <p className="gd-aviso" role="status"><Icone nome="alerta" tamanho={14} /> {tx('Mais do que dá para tirar agora: o banco pode não deixar. Se deixou, tudo bem, grave assim.')}</p>}

        <div className="campo">
          <span className="campo-rotulo">{guardar ? tx('De qual conta saiu?') : tx('Para qual conta voltou?')}</span>
          <div className="chips gd-contas" role="radiogroup" aria-label={guardar ? tx('De qual conta saiu?') : tx('Para qual conta voltou?')}>
            {bancos.map((b) => (
              <button key={b.id} type="button" role="radio" aria-checked={conta === b.id} className={`chip ${conta === b.id ? 'ativo' : ''}`} onClick={() => setConta(b.id)}>
                <BancoIcone nome={b.nome} cor={b.cor} tamanho={18} /> {b.nome}{b.principal && <Icone nome="estrela" tamanho={11} />}
              </button>
            ))}
            <button type="button" role="radio" aria-checked={conta === ''} className={`chip ${conta === '' ? 'ativo' : ''}`} onClick={() => setConta('')}>
              {guardar ? tx('De nenhuma') : tx('Nenhuma')}
            </button>
          </div>
          <span className="campo-ajuda">
            {conta
              ? (guardar ? tx('Sai da conta e entra aqui. Não conta como gasto: o dinheiro só mudou de lugar.') : tx('Sai daqui e volta para a conta. Não conta como entrada: o dinheiro já era seu.'))
              : (guardar ? tx('Só soma aqui: use quando o dinheiro não estava em nenhuma conta do app.') : tx('Só tira daqui: use quando o dinheiro não foi para nenhuma conta do app.'))}
          </span>
        </div>

        <div className="gd-janela-linha">
          <CampoData valor={data} aoMudar={setData} rotulo={tx('Dia')} max={g.hojeIso} obrigatorio />
          <label className="campo">
            <span className="campo-rotulo">{tx('Descrição')} <small>(opcional)</small></span>
            <input value={descricao} placeholder={padrao} maxLength={80} onChange={(e) => setDescricao(e.target.value)} />
          </label>
        </div>

        {valor > 0 && banco && doMesAberto && (
          <ul className="gd-antes">
            <Antes rotulo={tx('{0} em {1}', nome, banco.nome)} de={saldoLugar} para={centavos(saldoLugar + (guardar ? valor : -valor))} />
            {contaBanco && (
              <Antes rotulo={tx('Conta no {0}', contaBanco.nome)} de={saldoConta} para={centavos(saldoConta + (guardar ? -valor : valor))} />
            )}
          </ul>
        )}

        {erro && <p role="alert" className="gd-erro">{erro}</p>}
        <div className="form-acoes">
          <span className="espaco" />
          <button type="button" className="btn" onClick={aoFechar}>{tx('Cancelar')}</button>
          <button type="submit" className="btn primario" disabled={salvando}>
            {guardar ? tx('Guardar') : tx('Resgatar')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- conferir com o banco ----------

function JanelaConferir({ c, g, banco, tipo, aoFechar, aoConfigurar }: {
  c: Ctx; g: Guardado; banco: Banco; tipo: TipoCaixa; aoFechar: () => void; aoConfigurar: () => void
}) {
  const cofre = banco.cofres?.[tipo]
  const nome = nomeDoLugar(tipo, cofre)
  const v = g.vistaDe(banco.id, tipo)
  const saldo = g.caixa[banco.id]?.[tipo] ?? 0
  const estimado = v?.rendeuDesde ? centavos(saldo + v.rendeuDesde.valor) : saldo
  const [texto, setTexto] = useState(paraCampo(estimado))
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const valor = parseNumero(texto)
  const cc = tipo === 'cc'
  const leituras = [...(cofre?.leituras ?? [])].reverse()
  const ultima = leituras[0]
  const aprendido = v?.lugar.aprendido
  const taxa = textoDaTaxa(v, cofre, c)
  const descartados = v?.lugar.motivos.find((m) => m.codigo === 'guardado.conferencias-que-nao-fecham')?.params.n

  const salvar = async () => {
    if (valor === null || valor < 0) return setErro(tx('Digite o valor que o banco mostra (pode ser 0).'))
    setSalvando(true)
    const ok = await g.conferir(banco, tipo, centavos(valor))
    setSalvando(false)
    if (ok) aoFechar()
    else setErro(tx('Não consegui gravar agora. Tente de novo.'))
  }
  const apagar = async (dia: string) => {
    if (!cofre || !(await confirmar(tx('Apagar a conferência de {0}?', fmtDataCurta(dia)), { botao: tx('Apagar'), perigo: true }))) return
    await c.d.salvarCofre(banco.id, tipo, semLeitura(cofre, dia))
  }

  return (
    <Modal titulo={cc ? tx('Conferir o saldo da conta') : tx('Conferir com o banco')} aoFechar={aoFechar} cor={banco.cor}>
      <form className="form gd-janela" onSubmit={(e) => { e.preventDefault(); void salvar() }}>
        <p className="gd-janela-onde">
          <BancoIcone nome={banco.nome} cor={banco.cor} tamanho={30} />
          <span><b>{nome}</b><small>{banco.nome} · {tx('no app agora: {0}', fmtValor(saldo))}</small></span>
        </p>
        <CampoDinheiro rotulo={tx('Quanto o app do {0} mostra hoje?', banco.nome)} texto={texto} autoFocus
          aoMudar={(t) => { setTexto(t); setErro(null) }}
          ajuda={v?.rendeuDesde ? tx('Já vem com o rendimento estimado desde {0}. Troque pelo valor exato do banco.', fmtDataCurta(v.rendeuDesde.dia)) : undefined} />
        {valor !== null && Math.abs(valor - saldo) >= 0.01 && (
          <ul className="gd-antes">
            <Antes rotulo={nome} de={saldo} para={valor} />
          </ul>
        )}
        {!cc && (
          <p className="gd-explica">
            <Icone nome="ideia" tamanho={15} />
            <span>{tx('Não sabe quanto rende? Confira de vez em quando (uma vez por semana já basta): o app separa o que você guardou do que rendeu e aprende a taxa sozinho.')}</span>
          </p>
        )}
        {!cc && (aprendido || taxa) && (
          <div className="gd-aprendido">
            {taxa && <strong>{taxa}</strong>}
            {aprendido && (
              <small>
                {aprendido.confianca === 'alta' ? tx('Aprendido com {0} conferências em {1} dias: dá para confiar.', aprendido.intervalos + 1, aprendido.dias)
                  : aprendido.confianca === 'media' ? tx('Aprendido com {0} conferências em {1} dias: vai ficando mais certo.', aprendido.intervalos + 1, aprendido.dias)
                    : tx('Ainda são poucos dias ({0}): o número vai mudar até firmar.', aprendido.dias)}
              </small>
            )}
            {descartados ? <small className="gd-aviso-texto">{Number(descartados) === 1 ? tx('Uma conferência não fechou com os lançamentos (dinheiro que entrou ou saiu sem lançar?) e ficou de fora.') : tx('{0} conferências não fecharam com os lançamentos (dinheiro que entrou ou saiu sem lançar?) e ficaram de fora.', descartados)}</small> : null}
            {!cofre?.rende && <button type="button" className="link" onClick={aoConfigurar}>{tx('Sei a taxa: informar')} <Icone nome="seta" tamanho={13} /></button>}
          </div>
        )}
        {!cc && leituras.length > 0 && (
          <div className="campo">
            <span className="campo-rotulo">{tx('Conferências')}</span>
            <ul className="gd-leituras">
              {leituras.slice(0, 8).map(([dia, val], i) => {
                const anterior = leituras[i + 1]
                return (
                  <li key={dia}>
                    <span>{fmtDataCurta(dia)}</span>
                    <b>{fmtValor(val)}</b>
                    <small className={anterior && val - anterior[1] >= 0 ? 'bom' : anterior ? 'ruim' : ''}>
                      {anterior ? `${val - anterior[1] >= 0 ? '+' : '−'}${fmtValor(Math.abs(val - anterior[1]))}` : ''}
                    </small>
                    <button type="button" className="icone-btn" aria-label={tx('Apagar a conferência de {0}', fmtDataCurta(dia))} onClick={() => void apagar(dia)}>
                      <Icone nome="lixeira" tamanho={14} />
                    </button>
                  </li>
                )
              })}
            </ul>
            {ultima && leituras.length > 8 && <small className="campo-ajuda">{tx('E mais {0} antes.', leituras.length - 8)}</small>}
          </div>
        )}
        {!g.deHoje && <p className="gd-aviso" role="status"><Icone nome="calendario" tamanho={14} /> {tx('Você está vendo outro mês: o valor vale para ele, e a conferência só ensina quando é a de hoje.')}</p>}
        {erro && <p role="alert" className="gd-erro">{erro}</p>}
        <div className="form-acoes">
          <span className="espaco" />
          <button type="button" className="btn" onClick={aoFechar}>{tx('Cancelar')}</button>
          <button type="submit" className="btn primario" disabled={salvando}>{tx('Salvar o valor')}</button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- configurar ----------

const RENDES: { id: Rende; icone: string }[] = [
  { id: 'aprender', icone: 'ideia' }, { id: 'cdi', icone: 'investir' }, { id: 'mes', icone: 'calendario' }, { id: 'ano', icone: 'ano' }, { id: 'nao', icone: 'fechar' },
]
const nomeDoRende = (r: Rende) => r === 'aprender' ? tx('Não sei: o app aprende')
  : r === 'cdi' ? tx('Uma porcentagem do CDI') : r === 'mes' ? tx('Uma taxa ao mês') : r === 'ano' ? tx('Uma taxa ao ano') : tx('Não rende')
const textoDoRende = (r: Rende) => r === 'aprender' ? tx('Confira com o banco de vez em quando e o app calcula quanto rende.')
  : r === 'cdi' ? tx('Como "100% do CDI", que muitas caixinhas e cofrinhos pagam.') : r === 'mes' ? tx('Como "0,9% ao mês".')
    : r === 'ano' ? tx('Como "12% ao ano".') : tx('Dinheiro parado, sem rendimento.')

function JanelaConfigurar({ c, g, banco, tipo, nova, aoFechar }: { c: Ctx; g: Guardado; banco: Banco; tipo: TipoCaixa; nova?: boolean; aoFechar: () => void }) {
  const cofre = banco.cofres?.[tipo]
  const criada = ehCaixinhaCriada(tipo)
  const [nome, setNome] = useState(cofre?.nome ?? '')
  const [rende, setRende] = useState<Rende>(cofre?.rende ?? 'aprender')
  const [taxa, setTaxa] = useState(typeof cofre?.taxa === 'number' ? String(cofre.taxa).replace('.', ',') : '')
  const [resgate, setResgate] = useState<Resgate>(cofre?.resgate ?? 'livre')
  const [presoTexto, setPresoTexto] = useState(paraCampo(cofre?.preso ?? 0))
  const [presoAte, setPresoAte] = useState(cofre?.presoAte ?? '')
  // O saldo de agora, para quem anotou o que tem e não lançou cada vez que guardou ou tirou: muda só o número, sem lançamento.
  const saldoAntes = g.caixa[banco.id]?.[tipo] ?? 0
  const [saldoTexto, setSaldoTexto] = useState(paraCampo(saldoAntes))
  const [erro, setErro] = useState<string | null>(null)
  const garantias = tipo === 'caixinha' ? g.garantias(banco.id) : []
  const v = g.vistaDe(banco.id, tipo)
  const segurando = v?.lugar.motivos.filter((m) => m.codigo === 'guardado.preso-pelo-cartao').reduce((t, m) => t + Number(m.params.valor ?? 0), 0) ?? 0
  const precisaTaxa = rende === 'cdi' || rende === 'mes' || rende === 'ano'

  const salvar = async () => {
    if (nova && !nome.trim()) return setErro(tx('Dê um nome para a caixinha.'))
    const t = parseNumero(taxa)
    if (precisaTaxa && (t === null || t <= 0)) return setErro(tx('Digite a taxa (só o número).'))
    if (rende === 'cdi' && t !== null && t > 300) return setErro(tx('Porcentagem do CDI alta demais. Ex.: 100 para 100% do CDI.'))
    if ((rende === 'mes' && t !== null && t > 10) || (rende === 'ano' && t !== null && t > 200)) return setErro(tx('Essa taxa parece alta demais. Confira.'))
    const preso = parseNumero(presoTexto) ?? 0
    if (resgate === 'parte' && !(preso > 0)) return setErro(tx('Digite quanto está preso.'))
    const saldo = parseNumero(saldoTexto)
    if (saldo === null || saldo < 0) return setErro(tx('Digite quanto tem aqui (pode ser 0).'))
    const mudouSaldo = Math.abs(centavos(saldo) - saldoAntes) >= 0.005
    if (mudouSaldo && !(await g.salvarCaixa(banco.id, tipo, centavos(saldo)))) return setErro(tx('Não consegui gravar agora. Tente de novo.'))
    // Com o saldo acertado à mão, as conferências de antes não fecham mais com ele: o app recomeça a aprender daqui.
    const novo: Cofre = {
      ...(mudouSaldo
        ? (g.deHoje ? { leituras: [[g.hojeIso, centavos(saldo), Date.now()]] as Cofre['leituras'], rendimentoAte: g.hojeIso } : {})
        : { ...(cofre?.leituras ? { leituras: cofre.leituras } : {}), ...(cofre?.rendimentoAte ? { rendimentoAte: cofre.rendimentoAte } : {}) }),
      ...(nome.trim() ? { nome: nome.trim() } : {}),
      rende,
      ...(precisaTaxa && t !== null ? { taxa: t } : {}),
      ...(resgate !== 'livre' || cofre?.resgate ? { resgate } : {}),
      ...(resgate === 'parte' ? { preso: centavos(preso) } : {}),
      ...(resgate !== 'livre' && presoAte ? { presoAte } : {}),
    }
    await c.d.salvarCofre(banco.id, tipo, novo)
    aoFechar()
  }
  const apagarCaixinha = async () => {
    if (Math.abs(saldoAntes) >= 0.005) return setErro(tx('Ainda tem {0} aqui. Resgate ou passe para outro lugar antes de apagar.', fmtValor(saldoAntes)))
    if (!(await confirmar(tx('Apagar a caixinha {0}? Os lançamentos que já foram para ela continuam no app.', nomeDoLugar(tipo, cofre)), { botao: tx('Apagar a caixinha'), perigo: true }))) return
    if (typeof g.caixa[banco.id]?.[tipo] === 'number' && !(await g.salvarCaixa(banco.id, tipo, 0))) return setErro(tx('Não consegui gravar agora. Tente de novo.'))
    await c.d.salvarCofre(banco.id, tipo, null)
    aoFechar()
  }

  return (
    <Modal titulo={nova ? tx('Nova caixinha') : tx('Configurar {0}', nomeDoLugar(tipo, cofre))} aoFechar={aoFechar} cor={banco.cor}>
      <form className="form gd-janela" onSubmit={(e) => { e.preventDefault(); void salvar() }}>
        <p className="gd-janela-onde">
          <BancoIcone nome={banco.nome} cor={banco.cor} tamanho={30} />
          <span><b>{nova ? (nome.trim() || tx('Nova caixinha')) : nomeDoLugar(tipo, cofre)}</b><small>{banco.nome} · {rotuloDoTipo(tipo)}</small></span>
        </p>
        <label className="campo">
          <span className="campo-rotulo">{tx('Nome')} {!nova && <small>(opcional)</small>}</span>
          <input value={nome} maxLength={40} autoFocus={nova} placeholder={tipo === 'reserva' ? tx('Ex.: Reserva de emergência') : tx('Ex.: Cofrinho da viagem')} onChange={(e) => { setNome(e.target.value); setErro(null) }} />
        </label>

        <CampoDinheiro rotulo={tx('Quanto tem aqui')} texto={saldoTexto} aoMudar={(t) => { setSaldoTexto(t); setErro(null) }}
          ajuda={tx('Muda só o valor, sem criar lançamento. Use quando você guardou ou tirou dinheiro sem lançar no app.')} />

        <div className="campo">
          <span className="campo-rotulo">{tx('Quanto rende?')}</span>
          <div className="gd-opcoes">
            {RENDES.map((r) => (
              <Opcao key={r.id} ativo={rende === r.id} aoClicar={() => { setRende(r.id); setErro(null) }} icone={r.icone} titulo={nomeDoRende(r.id)} texto={textoDoRende(r.id)} />
            ))}
          </div>
          {precisaTaxa && (
            <label className="campo-valor gd-campo-taxa">
              <span className="campo-rotulo">{rende === 'cdi' ? tx('Quantos % do CDI') : rende === 'mes' ? tx('Quantos % ao mês') : tx('Quantos % ao ano')}</span>
              <span className="campo-caixa">
                <input inputMode="decimal" autoFocus value={taxa} placeholder={rende === 'cdi' ? '100' : rende === 'mes' ? '0,9' : '12'}
                  onChange={(e) => { setTaxa(e.target.value.replace(/[^\d,.]/g, '')); setErro(null) }} />
                <span className="prefixo">%</span>
              </span>
              {rende === 'cdi' && (
                <span className="campo-ajuda">
                  {c.indices?.cdi ? tx('O app busca o CDI no Banco Central e faz a conta.') : tx('O app busca o CDI no Banco Central. Sem internet, usa o que aprendeu nas conferências.')}
                </span>
              )}
            </label>
          )}
        </div>

        <div className="campo">
          <span className="campo-rotulo">{tx('Dá para tirar o dinheiro?')}</span>
          <div className="gd-opcoes">
            <Opcao ativo={resgate === 'livre'} aoClicar={() => setResgate('livre')} icone="check" titulo={tx('Tudo, quando eu quiser')} />
            <Opcao ativo={resgate === 'parte'} aoClicar={() => setResgate('parte')} icone="balanca" titulo={tx('Só uma parte')}
              texto={tx('O banco segura uma parte (por exemplo, como garantia do cartão).')} />
            <Opcao ativo={resgate === 'preso'} aoClicar={() => setResgate('preso')} icone="relogio" titulo={tx('Nada por enquanto')}
              texto={tx('Fica preso até uma data, ou até você mudar aqui.')} />
          </div>
          {resgate === 'parte' && (
            <CampoDinheiro rotulo={tx('Quanto está preso')} texto={presoTexto} aoMudar={(t) => { setPresoTexto(t); setErro(null) }} />
          )}
          {resgate !== 'livre' && (
            <CampoData valor={presoAte} aoMudar={setPresoAte} rotulo={tx('Preso até (opcional)')} min={g.hojeIso} />
          )}
          {garantias.length > 0 && (
            <span className="campo-ajuda gd-garantia">
              <Icone nome="cartao" tamanho={13} />
              {resgate === 'livre' && !cofre?.resgate
                ? tx('Esta caixinha garante o limite do {0}. Enquanto você não disser, o app considera preso o que o cartão usa além do limite aprovado (agora, {1}): no PicPay, ele só volta depois da fatura paga.', garantias.map((k) => k.nome).join(', '), fmtValor(segurando / 100))
                : tx('Esta caixinha garante o limite do {0}: o que você disser aqui vale mais que a conta do app.', garantias.map((k) => k.nome).join(', '))}
            </span>
          )}
        </div>

        {erro && <p role="alert" className="gd-erro">{erro}</p>}
        <div className="form-acoes">
          {criada && !nova && (
            <button type="button" className="btn perigo" onClick={() => void apagarCaixinha()}>{tx('Apagar a caixinha')}</button>
          )}
          {!criada && cofre && (
            <button type="button" className="btn perigo" onClick={async () => {
              if (await confirmar(tx('Voltar {0} ao jeito de antes? O nome, a taxa e as conferências deste lugar são apagados (o saldo fica).', nomeDoLugar(tipo, cofre)), { botao: tx('Apagar a configuração'), perigo: true })) {
                await c.d.salvarCofre(banco.id, tipo, null)
                aoFechar()
              }
            }}>{tx('Apagar')}</button>
          )}
          <span className="espaco" />
          <button type="button" className="btn" onClick={aoFechar}>{tx('Cancelar')}</button>
          <button type="submit" className="btn primario">{nova ? tx('Criar caixinha') : tx('Salvar')}</button>
        </div>
      </form>
    </Modal>
  )
}

/**
 * Os lugares de um banco, lado a lado: a conta, a caixinha e a reserva sempre aparecem (dá para começar a guardar em qualquer
 * um), depois as caixinhas criadas e o botão de criar mais uma.
 */
export function LugaresDoBanco({ c, g, banco, abrir }: { c: Ctx; g: Guardado; banco: Banco; abrir: (a: AcaoDoLugar) => void }) {
  const lugares = lugaresDoBanco(banco, g.caixa[banco.id])
  return (
    <section className="gd-lugares">
      {lugares.map((t, i) => <CartaoDoLugar key={t} c={c} g={g} banco={banco} tipo={t} abrir={abrir} indice={i} />)}
      <button type="button" className="gd-lugar-novo" style={{ animationDelay: `${lugares.length * 70}ms` }} onClick={() => abrir({ qual: 'criar', banco: banco.id })}>
        <span className="gd-tipo-icone"><Icone nome="mais" tamanho={22} /></span>
        <strong>{tx('Nova caixinha')}</strong>
        <small>{tx('Separe dinheiro para um objetivo: viagem, presente, conserto.')}</small>
      </button>
    </section>
  )
}
