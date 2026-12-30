import type { StarSource } from '@/modules/yearbook/components/opening/yearbookStar'

export interface Point { x: number; y: number }
export interface PaperSize { width: number; height: number }

export const flightMs = 2020
export const wakeMs = 2940
export const colourMs = 1370
export const dryMs = 1100
export const soakMs = 440
export const raySpeed = .8

export function clamp(value: number) {
  return Math.max(0, Math.min(1, value))
}
export function smooth(value: number) {
  const t = clamp(value)
  return t * t * (3 - 2 * t)
}

// 从扉页的星纹出发，沿同一条弧线滑到所选日期。两端速度归零，末帧与节点等大。
export function starFlight(from: StarSource, to: Point, sheet: PaperSize, progress: number) {
  const t = smooth(progress)
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  const arc = Math.min(sheet.height * .15, distance * .29, Math.max(0, Math.min(from.y, to.y) - 24))
  const lift = 4 * t * (1 - t)
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t - arc * lift,
    radius: from.radius * (1 - t) + 7 * t + Math.min(5, distance * .025) * lift,
    angle: Math.sign(to.x - from.x) * 6 * lift,
  }
}

export function grain(x: number, y: number) {
  let bits = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177)
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296 - .5
}
function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y)
  const u = smooth(x - i), v = smooth(y - j)
  return (grain(i, j) * (1 - u) + grain(i + 1, j) * u) * (1 - v)
    + (grain(i, j + 1) * (1 - u) + grain(i + 1, j + 1) * u) * v
}

// 颜色从溪谷和远山的纸纹渗出，近草稍迟。两侧的笔触不齐、天空和近景不沿同一条线移动。
export function wakeField(sheet: PaperSize, node: Point, routeY: (x: number) => number) {
  const route = Array.from({ length: 65 }, (_, i) => routeY(sheet.width * i / 64) / sheet.height)
  return (x: number, y: number) => {
    const u = clamp(x / sheet.width), v = clamp(y / sheet.height)
    const index = Math.round(u * 64)
    const terrain = (v - route[index])
    const pockets = noise(u * 7, v * 4) * 380 + noise(u * 15, v * 11) * 210
      + noise(u * 34, v * 19) * 115
    return Math.max(0, 145 + 870 * Math.abs(u - node.x / sheet.width)
      + Math.abs(terrain + .07) * 480 + 350 * smooth((v - .60) / .34)
      + pockets + grain(Math.floor(u * 205), Math.floor(v * 160)) * 58)
  }
}

// 以离开的刻度为最早落墨点。沿山势横向先铺开，再渗向天空和前景。
// 扰动随距离渐强，避免远处的噪声比星星下方更早露纸。
export function dryField(sheet: PaperSize, node: Point, routeY: (x: number) => number) {
  const { width, height } = sheet
  const ox = clamp(node.x / width), oy = clamp(node.y / height)
  const ridge = Array.from({ length: 65 }, (_, i) => routeY(width * i / 64) / height)
  const distance = (dx: number, dy: number) => Math.hypot(dx, dy * .72)
  const extent = distance(Math.max(ox, 1 - ox), Math.max(oy, 1 - oy))
  return (x: number, y: number) => {
    const u = clamp(x / width), v = clamp(y / height)
    const along = smooth(Math.abs(u - ox) * 5)
    const bend = (ridge[Math.round(u * 64)] - oy) * along * .6
    const depth = distance(u - ox, v - oy - bend) / extent
    const wash = noise(u * 6, v * 5) * .24 + noise(u * 17, v * 11) * .13
      + noise(u * 43, v * 24) * .065 + grain(Math.floor(u * 200), Math.floor(v * 150)) * .032
    return (dryMs - soakMs) * clamp(depth + wash * smooth(depth / .32))
  }
}
