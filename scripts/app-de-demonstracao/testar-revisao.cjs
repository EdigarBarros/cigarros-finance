// A revisão rápida (components/Revisao.tsx, lib/revisao.ts): o convite na Início (de volta depois de semanas: "Recomeçar de
// hoje"), os três passos, os atalhos "de sempre" no formulário, "Revisão concluída" com o resumo e o convite da próxima, o
// efeito depois de lançar (com "Corrigir"), "Agora não", a revisão guardada depois de recarregar, sem a migração 51 (só no
// aparelho) e o celular. Uso (depois do build com fake.supabase.co do README desta pasta):
//   node scripts/app-de-demonstracao/testar-revisao.cjs [pasta-para-fotos]
const R = require('path').join(__dirname, '..', '..')
const { iniciar } = require(R + '/scripts/app-de-demonstracao/servidor-falso.cjs')
const demo = require(R + '/scripts/app-de-demonstracao/dados-de-demonstracao.cjs')
const FOTOS = process.argv[2]
if (FOTOS) require('fs').mkdirSync(FOTOS, { recursive: true })
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) process.exitCode = 1 }
const foto = async (p, nome, alvo) => { if (FOTOS) await (alvo ?? p).screenshot({ path: `${FOTOS}/${nome}.png` }) }

async function computador() {
  const t = await iniciar({ perfil: demo.perfil, dados: structuredClone(demo.dados), porta: 4831 })
  const p = t.page, w = (ms = 700) => p.waitForTimeout(ms)
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  try {
    await p.goto(t.url + '#/inicio'); await w(2500)
    // os dados de demonstração param semanas antes de hoje: o convite é o do recomeço, sem cobrança
    const convite = p.locator('.revisao-convite')
    ok(await convite.isVisible(), 'a Início mostra o convite para revisar')
    const textoConvite = await convite.innerText()
    ok(/Que bom ver você por aqui/.test(textoConvite) && /Não precisa recuperar tudo/.test(textoConvite), 'quem volta depois de semanas recebe o recomeço')
    ok(!/atrasad|perdeu|sequência/i.test(textoConvite), 'o convite não cobra nem fala em sequência')
    await foto(p, 'pc-convite', convite)

    await convite.getByRole('button', { name: 'Recomeçar de hoje' }).click(); await w()
    const dlg = p.getByRole('dialog', { name: 'Revisão do mês' })
    ok(await dlg.isVisible(), 'abre a revisão')
    ok(await dlg.getByRole('heading', { name: 'Nos últimos 7 dias' }).isVisible(), 'sem revisão anterior: os lançamentos dos últimos 7 dias')
    ok(await dlg.locator('.revisao-dica').isVisible(), 'o recado do recomeço (não precisa lançar tudo)')
    await foto(p, 'pc-passo-1', dlg)

    // lançar pela revisão, com um atalho "de sempre"
    await dlg.getByRole('button', { name: 'Gasto' }).click(); await w()
    const form = p.getByRole('dialog', { name: 'Novo lançamento' })
    const atalhos = form.locator('.lf-sempre .chip')
    ok(await atalhos.count() > 0, 'o formulário oferece os de sempre')
    ok(await form.getByText('Só o valor é obrigatório').isVisible(), 'o formulário diz que só o valor é obrigatório')
    await foto(p, 'pc-form-atalhos', form)
    const nome = (await atalhos.first().innerText()).split('\n')[0].replace(/\s*R\$.*$/, '').trim()
    await atalhos.first().click(); await w(300)
    const desc = await form.getByRole('combobox').first().inputValue().catch(() => '') || await form.locator('input').nth(1).inputValue()
    const valor = await form.locator('input[placeholder="0,00"]').inputValue()
    ok(desc.trim().length > 0 && valor.length > 0, `o atalho preenche a descrição e o valor (${desc} · ${valor})`)
    await form.getByRole('button', { name: /^Salvar$/ }).click(); await w(1500)
    ok(await dlg.isVisible(), 'a revisão continua aberta depois de lançar')
    ok(await dlg.locator('.revisao-lista').getByText(nome).first().isVisible().catch(() => false), 'o lançamento novo aparece na revisão')
    ok(!(await p.locator('.efeito').isVisible().catch(() => false)), 'o efeito não aparece por cima da revisão')

    await dlg.getByRole('button', { name: 'Recomeçar de hoje' }).click()
    await dlg.getByRole('button', { name: /Continuar/ }).click(); await w()
    ok(await dlg.getByText('Contas atrasadas e dos próximos 7 dias').isVisible(), 'passo 2: as contas')
    await foto(p, 'pc-passo-2', dlg)
    await dlg.getByRole('button', { name: /Concluir revisão/ }).click(); await w()
    const pronto = p.getByRole('dialog', { name: 'Revisão concluída' })
    const txt = await pronto.innerText()
    ok(/Atualizado hoje/.test(txt), 'encerramento claro: atualizado hoje, pode fechar')
    ok(/(Deve sobrar|Pode faltar) no dia \d+/.test(txt), 'a previsão do fim do mês')
    ok(/próxima entrada|Nenhuma entrada/.test(txt), 'o que sai até a próxima entrada')
    ok(/não é o saldo do banco/.test(txt), 'diferencia o resultado do saldo do banco')
    ok(/1 lançamento novo nesta revisão/.test(txt), 'conta o que foi lançado na revisão')
    ok(/Recomeço registrado/.test(txt), 'registra o recomeço')
    ok(/não envia notificações/.test(txt), 'diz que o convite é só dentro do app')
    await foto(p, 'pc-concluida', pronto)
    const gravou = t.log.filter((x) => x[0] === 'PATCH' && x[1] === 'perfis' && x[2].revisao)
    ok(gravou.some((x) => x[2].revisao.em && x[2].revisao.recomeco === true), 'a revisão vai para o banco (perfis.revisao)')
    await pronto.getByRole('radio', { name: 'Toda semana' }).click(); await w(300)
    ok(t.log.some((x) => x[0] === 'PATCH' && x[1] === 'perfis' && x[2].revisao?.frequencia === 'semanal'), 'a frequência do convite é gravada')
    ok(/Próximo convite: \d+ de \w+/.test(await pronto.innerText()), 'mostra o dia do próximo convite')
    await pronto.getByRole('button', { name: 'Fechar', exact: true }).last().click(); await w()
    const linha = p.locator('.revisao-linha')
    ok(/Revisado hoje às \d\d:\d\d/.test(await linha.innerText()), 'a Início mostra "Revisado hoje às…"')
    await foto(p, 'pc-linha', linha)

    // o efeito de um lançamento fora da revisão
    await p.locator('.faixa-pc-acoes').getByRole('button', { name: 'Gasto' }).click(); await w()
    const f2 = p.getByRole('dialog', { name: 'Novo lançamento' })
    await f2.locator('input[placeholder="0,00"]').fill('87,50')
    await f2.getByRole('combobox').first().fill('Farmácia').catch(async () => { await f2.locator('input').nth(1).fill('Farmácia') })
    await f2.getByRole('button', { name: /^Salvar$/ }).click(); await w(1500)
    const ef = p.locator('.efeito')
    ok(await ef.isVisible(), 'depois de salvar aparece o que mudou')
    const te = await ef.innerText()
    ok(/Lançado: Farmácia/.test(te) && /(Deve sobrar|Pode faltar) no dia/.test(te), 'o efeito diz o lançamento e a previsão')
    ok(/87,50 a menos do que antes/.test(te), 'o efeito mostra quanto a previsão mudou')
    await foto(p, 'pc-efeito', ef)
    // um aviso só: a nota do Kairo vai numa linha do efeito, e o "Analisei a mudança" à parte não abre
    await w(1500)
    ok(!(await p.locator('.reanalise').isVisible().catch(() => false)), 'o aviso do Kairo não abre junto com o efeito')
    const kairo = ef.locator('.efeito-kairo')
    ok(await kairo.isVisible().catch(() => false) && /Kairo: /.test(await kairo.innerText()), 'a nota do Kairo aparece dentro do efeito')
    ok(await kairo.getByRole('button', { name: 'Ver análise' }).isVisible().catch(() => false), 'com o atalho "Ver análise"')
    await foto(p, 'pc-efeito-kairo', ef)
    await ef.getByRole('button', { name: 'Fechar' }).click(); await w(1500)
    ok(!(await p.locator('.reanalise').isVisible().catch(() => false)), 'fechar o efeito não abre o aviso do Kairo depois')
    // de novo, para o "Corrigir"
    await p.locator('.faixa-pc-acoes').getByRole('button', { name: 'Gasto' }).click(); await w()
    await f2.locator('input[placeholder="0,00"]').fill('12,00')
    await f2.getByRole('combobox').first().fill('Padaria').catch(async () => { await f2.locator('input').nth(1).fill('Padaria') })
    await f2.getByRole('button', { name: /^Salvar$/ }).click(); await w(1500)
    await ef.getByRole('button', { name: 'Corrigir' }).click(); await w()
    ok(await p.getByRole('dialog', { name: 'Editar lançamento' }).isVisible(), '"Corrigir" abre o lançamento para editar')
    await p.keyboard.press('Escape'); await w()

    // depois de recarregar, a revisão continua lá
    await p.reload(); await w(2500)
    ok(/Revisado hoje/.test(await p.locator('.revisao-linha').innerText()), 'depois de recarregar continua "Revisado hoje"')
    ok(erros.length === 0, 'sem erro na página' + (erros.length ? `: ${erros.join(' | ')}` : ''))
  } catch (e) { console.log('ERRO', e.message); process.exitCode = 1 } finally { await t.fechar() }
}

async function agoraNaoESemMigracao() {
  const t = await iniciar({ perfil: demo.perfil, dados: structuredClone(demo.dados), porta: 4832, semColunas: { perfis: ['revisao'] } })
  const p = t.page, w = (ms = 700) => p.waitForTimeout(ms)
  try {
    await p.goto(t.url + '#/inicio'); await w(2500)
    await p.locator('.revisao-convite').getByRole('button', { name: 'Agora não' }).click(); await w()
    ok(!(await p.locator('.revisao-convite').isVisible().catch(() => false)), '"Agora não" esconde o convite')
    ok(await p.locator('.revisao-linha').isVisible(), 'fica só a linha discreta com o estado')
    ok(!(await p.getByText('Não deu certo').isVisible().catch(() => false)), 'sem a migração 51 não aparece erro')
    await p.reload(); await w(2500)
    ok(!(await p.locator('.revisao-convite').isVisible().catch(() => false)), 'sem a migração, o "Agora não" fica guardado no aparelho')
  } catch (e) { console.log('ERRO', e.message); process.exitCode = 1 } finally { await t.fechar() }
}

async function celular() {
  const t = await iniciar({ perfil: demo.perfil, dados: structuredClone(demo.dados), porta: 4833, dpr: 2 })
  const p = t.page, w = (ms = 700) => p.waitForTimeout(ms)
  try {
    await p.setViewportSize({ width: 390, height: 844 })
    await p.goto(t.url + '#/inicio'); await w(2500)
    ok(await p.locator('.inicio-movel .revisao-convite').isVisible(), 'no celular o convite fica logo abaixo das ações')
    await foto(p, 'celular-inicio')
    await p.locator('.revisao-convite').getByRole('button', { name: 'Recomeçar de hoje' }).click(); await w()
    const dlg = p.getByRole('dialog', { name: 'Revisão do mês' })
    await dlg.getByRole('button', { name: /Continuar/ }).click(); await w()
    await foto(p, 'celular-passo-2')
    await dlg.getByRole('button', { name: /Concluir revisão/ }).click(); await w()
    await foto(p, 'celular-concluida')
    const caixa = await p.getByRole('dialog', { name: 'Revisão concluída' }).boundingBox()
    ok(caixa && caixa.width <= 390, 'a revisão cabe na largura do celular')
    await p.getByRole('dialog', { name: 'Revisão concluída' }).getByRole('button', { name: 'Fechar', exact: true }).last().click(); await w()
    await p.locator('.acoes-movel, .botoes-acao').getByRole('button', { name: 'Gasto' }).first().click().catch(async () => { await p.getByRole('button', { name: 'Gasto' }).first().click() })
    await w()
    const f = p.getByRole('dialog', { name: 'Novo lançamento' })
    await f.locator('input[placeholder="0,00"]').fill('20,00')
    await f.getByRole('button', { name: /^Salvar$/ }).click(); await w(1500)
    const ef = p.locator('.efeito')
    const b = await ef.boundingBox()
    const abas = await p.locator('.abas-movel').first().boundingBox()
    ok(b && abas && b.y + b.height <= abas.y + 1, 'no celular o efeito fica acima das abas')
    await foto(p, 'celular-efeito')
  } catch (e) { console.log('ERRO', e.message); process.exitCode = 1 } finally { await t.fechar() }
}

;(async () => {
  await computador()
  await agoraNaoESemMigracao()
  await celular()
})()
