/*
 * Os bracinhos do Kairo arrancável (components/KairoArrancavel.tsx): uma forma cheia só, que sai de trás do corpo dele,
 * sem contorno e sem bolinha na mão. A largura muda ao longo do braço (grossa no ombro, fina na ponta) e cada jeito tem a sua:
 * - massinha: o próprio corpo esticando, grosso no ombro e afinando até a ponta arredondada;
 * - luvinha: braço fino do mesmo vidro, que termina numa mão de luva com polegarzinho (tudo uma forma só);
 * - luz: feito da luz ciano e verde da barriga dele, translúcido, afinando até a ponta.
 * Puro: recebe o ombro, a mão e a curva (em px, com o centro do Kairo em 0,0) e devolve os caminhos do SVG.
 */
export type JeitoDoBraco = 'massinha' | 'luvinha' | 'luz'
type P = { x: number; y: number }

export const JEITOS_DO_BRACO: JeitoDoBraco[] = ['massinha', 'luvinha', 'luz']

/** Quanto o ombro fica para dentro do corpo (atrás dele), em raios: o braço parece sair da silhueta. */
export const OMBRO_ATRAS = 0.5

/** A meia-largura do braço em t (0 = ombro, 1 = ponta), nos dois lados: [lado de cima, lado de baixo]. */
function larguras(jeito: JeitoDoBraco, t: number, r: number, lado: number): [number, number] {
  if (jeito === 'massinha') {
    // cheio, como o corpo esticando: grosso no ombro, ponta redonda (não pontuda)
    const w = r * (0.1 + 0.18 * Math.pow(1 - t, 1.25))
    return [w, w]
  }
  if (jeito === 'luz') {
    const w = r * (0.035 + 0.17 * Math.pow(1 - t, 1.2))
    return [w, w]
  }
  // luvinha: braço fino; a mão é uma luva comprida (não uma bola), com o polegar saindo de um lado
  const braco = r * (0.085 + 0.09 * Math.pow(1 - t, 2))
  const palma = t > 0.66 ? r * 0.075 * Math.min(1, (t - 0.66) / 0.08) : 0
  const pol = t > 0.64 && t < 0.84 ? r * 0.16 * Math.pow(Math.sin(((t - 0.64) / 0.2) * Math.PI), 0.8) : 0
  const w = braco + palma
  return lado < 0 ? [w + pol, w] : [w, w + pol]
}

const f = (n: number) => n.toFixed(1)

/** O ponto de controle da curva: no meio do caminho, puxado para o lado `curva` px. */
export function controle(s: P, h: P, curva: number): P {
  const dx = h.x - s.x, dy = h.y - s.y, L = Math.hypot(dx, dy) || 1
  return { x: (s.x + h.x) / 2 - (dy / L) * curva, y: (s.y + h.y) / 2 + (dx / L) * curva }
}

/**
 * A forma do braço (contorno fechado, para preencher) e o brilho (uma linha fina por cima, de vidro ou de luz).
 * `lado`: -1 o esquerdo, 1 o direito (decide de que lado fica o polegar da luvinha).
 */
export function formaDoBraco(jeito: JeitoDoBraco, s: P, h: P, curva: number, r: number, lado: number) {
  const c = controle(s, h, curva)
  const N = 18
  const cima: P[] = [], baixo: P[] = [], meio: P[] = []
  let wFim: [number, number] = [0, 0], wIni: [number, number] = [0, 0]
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t
    const p = { x: u * u * s.x + 2 * u * t * c.x + t * t * h.x, y: u * u * s.y + 2 * u * t * c.y + t * t * h.y }
    const tx = 2 * u * (c.x - s.x) + 2 * t * (h.x - c.x), ty = 2 * u * (c.y - s.y) + 2 * t * (h.y - c.y)
    const L = Math.hypot(tx, ty) || 1
    const n = { x: -ty / L, y: tx / L }
    const [a, b] = larguras(jeito, t, r, lado)
    if (i === 0) wIni = [a, b]
    if (i === N) wFim = [a, b]
    cima.push({ x: p.x + n.x * a, y: p.y + n.y * a })
    baixo.push({ x: p.x - n.x * b, y: p.y - n.y * b })
    meio.push(p)
  }
  const rf = (wFim[0] + wFim[1]) / 2, ri = (wIni[0] + wIni[1]) / 2
  let d = `M${f(cima[0].x)} ${f(cima[0].y)}`
  for (let i = 1; i <= N; i++) d += `L${f(cima[i].x)} ${f(cima[i].y)}`
  // a ponta redonda, passando pela frente
  d += `A${f(rf)} ${f(rf)} 0 0 0 ${f(baixo[N].x)} ${f(baixo[N].y)}`
  for (let i = N - 1; i >= 0; i--) d += `L${f(baixo[i].x)} ${f(baixo[i].y)}`
  d += `A${f(ri)} ${f(ri)} 0 0 0 ${f(cima[0].x)} ${f(cima[0].y)}Z`

  // o brilho: no vidro, uma linha clara pelo lado de cima; na luz, o miolo mais forte
  const de = jeito === 'luz' ? 2 : 4, ate = jeito === 'luz' ? N - 1 : N - 4
  let b = ''
  for (let i = de; i <= ate; i++) {
    const q = jeito === 'luz' ? meio[i] : { x: meio[i].x + (cima[i].x - meio[i].x) * 0.5, y: meio[i].y + (cima[i].y - meio[i].y) * 0.5 }
    b += `${i === de ? 'M' : 'L'}${f(q.x)} ${f(q.y)}`
  }
  return { d, brilho: b }
}

/** O jeito escolhido. Enquanto o dono escolhe, `?bracos=1|2|3` (ou o nome) na página troca, para comparar. */
export function jeitoDoBraco(): JeitoDoBraco {
  try {
    const q = new URLSearchParams(location.search).get('bracos')
    if (q) {
      const n = Number(q)
      if (n >= 1 && n <= 3) return JEITOS_DO_BRACO[n - 1]
      if ((JEITOS_DO_BRACO as string[]).includes(q)) return q as JeitoDoBraco
    }
  } catch { /* fora do navegador */ }
  return 'massinha'
}
