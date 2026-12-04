/*
 * Os bracinhos do Kairo arrancável (components/KairoArrancavel.tsx), de luvinha: uma forma cheia só (braço fino do vidro
 * dele, mão de luva comprida com o polegar saindo de um lado), sem contorno e sem bolinha na mão.
 *
 * Eles fazem parte do corpo: cada ombro é um ponto na superfície da esfera, que gira com ele em 3D (`ombro3D`). Virado
 * para um lado, um ombro vem para a frente (o braço passa por cima do corpo) e o outro vai para trás (o braço sai de trás
 * da silhueta); de costas, os dois ficam atrás. Puro: tudo em px, com o centro do Kairo em 0,0.
 */
type P = { x: number; y: number }

/** A meia-largura do braço em t (0 = ombro, 1 = ponta), dos dois lados: [lado de cima, lado de baixo]. */
function larguras(t: number, r: number, lado: number): [number, number] {
  // braço fino, um pouco mais grosso no ombro (onde nasce do corpo)
  const braco = r * (0.085 + 0.11 * Math.pow(1 - t, 2.2))
  // a mão é uma luva comprida (não uma bola), com o polegar saindo de um lado
  const palma = t > 0.66 ? r * 0.075 * Math.min(1, (t - 0.66) / 0.08) : 0
  const pol = t > 0.64 && t < 0.84 ? r * 0.16 * Math.pow(Math.sin(((t - 0.64) / 0.2) * Math.PI), 0.8) : 0
  const w = braco + palma
  return lado < 0 ? [w + pol, w] : [w, w + pol]
}

const f = (n: number) => n.toFixed(1)

/**
 * A forma do braço (contorno fechado, para preencher) e o brilho (uma linha clara pelo lado de cima).
 * `curva`: quanto o cotovelo puxa para o lado (px); `lado`: de que lado fica o polegar.
 */
export function formaDoBraco(s: P, h: P, curva: number, r: number, lado: number) {
  const dx = h.x - s.x, dy = h.y - s.y, L0 = Math.hypot(dx, dy) || 1
  const c = { x: (s.x + h.x) / 2 - (dy / L0) * curva, y: (s.y + h.y) / 2 + (dx / L0) * curva }
  const N = 18
  const cima: P[] = [], baixo: P[] = [], meio: P[] = []
  let wFim: [number, number] = [0, 0], wIni: [number, number] = [0, 0]
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t
    const p = { x: u * u * s.x + 2 * u * t * c.x + t * t * h.x, y: u * u * s.y + 2 * u * t * c.y + t * t * h.y }
    const tx = 2 * u * (c.x - s.x) + 2 * t * (h.x - c.x), ty = 2 * u * (c.y - s.y) + 2 * t * (h.y - c.y)
    const L = Math.hypot(tx, ty) || 1
    const n = { x: -ty / L, y: tx / L }
    const [a, b] = larguras(t, r, lado)
    if (i === 0) wIni = [a, b]
    if (i === N) wFim = [a, b]
    cima.push({ x: p.x + n.x * a, y: p.y + n.y * a })
    baixo.push({ x: p.x - n.x * b, y: p.y - n.y * b })
    meio.push(p)
  }
  const rf = (wFim[0] + wFim[1]) / 2, ri = (wIni[0] + wIni[1]) / 2
  let d = `M${f(cima[0].x)} ${f(cima[0].y)}`
  for (let i = 1; i <= N; i++) d += `L${f(cima[i].x)} ${f(cima[i].y)}`
  d += `A${f(rf)} ${f(rf)} 0 0 0 ${f(baixo[N].x)} ${f(baixo[N].y)}`
  for (let i = N - 1; i >= 0; i--) d += `L${f(baixo[i].x)} ${f(baixo[i].y)}`
  d += `A${f(ri)} ${f(ri)} 0 0 0 ${f(cima[0].x)} ${f(cima[0].y)}Z`
  let brilho = ''
  for (let i = 3; i <= N - 5; i++) {
    const q = { x: meio[i].x + (cima[i].x - meio[i].x) * 0.5, y: meio[i].y + (cima[i].y - meio[i].y) * 0.5 }
    brilho += `${i === 3 ? 'M' : 'L'}${f(q.x)} ${f(q.y)}`
  }
  return { d, brilho }
}

/**
 * O ombro na esfera, girada em 3D. `lado`: -1 o ombro esquerdo, 1 o direito (com ele de frente). `giro`: para os lados
 * (rad; positivo = o rosto vai para a direita; π = de costas). `inclina`: para cima (rad; positivo = olha para cima).
 * `frente`: quanto o ombro fica para a frente do corpo (0 = bem do lado). Devolve o ponto na tela (em raios) e a
 * profundidade (z > 0: na frente do corpo).
 */
export function ombro3D(lado: number, giro: number, inclina: number, frente = 0.15) {
  const L = Math.hypot(0.93, 0.08, frente)
  const x = (lado * 0.93) / L, y = 0.08 / L, z = frente / L
  const x1 = x * Math.cos(giro) + z * Math.sin(giro)
  const z1 = -x * Math.sin(giro) + z * Math.cos(giro)
  const y2 = y * Math.cos(inclina) - z1 * Math.sin(inclina)
  const z2 = y * Math.sin(inclina) + z1 * Math.cos(inclina)
  return { x: x1, y: y2, z: z2 }
}

/** O rosto na esfera girada: onde o centro dele vai (em unidades do desenho, 0–100), quanto achata e se aparece. */
export function rosto3D(giro: number, inclina: number) {
  const cy = Math.cos(giro), cp = Math.cos(inclina)
  return {
    x: Math.sin(giro) * cp * 30,
    y: -Math.sin(inclina) * cy * 24,
    sx: Math.max(0.12, Math.abs(cy)),
    sy: Math.max(0.3, cp),
    // some quando vira de costas (passou de uns 75° para o lado)
    opacidade: Math.max(0, Math.min(1, cy * cp * 3)),
  }
}
