/**
 * The hangout's scene: the lounge and office rooms, the avatars, their walks,
 * scene modes (dance, party, conga...), Tasks-style card bubbles and the click
 * hit-test positions. Pure string-building SVG, no DOM: scripts/build.mjs
 * transpiles it into lib/client.js together with src/panel.js.
 */
import type { Card, Doing, Mii, Scene, SceneMode, Screen } from './types'


const PANE = 'mii-hangout-opus'
const TITLE = 'Mii Hangout · Opus'
const MAIN = '__main__'
const DONE_LINGER_MS = 45_000
const TOOL_FRESH_MS = 90_000
const WAVE_S = 28 // finished agents wave this long, then walk out the door
const EXIT_S = 9
const DOOR: [number, number] = [290, 233]


// ---------- helpers ----------

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function rng(seed: number): () => number {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)] as T

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function clip(s: string, n: number): string {
  const one = s.replace(/\s+/g, ' ').trim()
  return one.length > n ? one.slice(0, n - 1) + '…' : one
}

function wrap(s: string, width: number, maxLines: number): string[] {
  const words = s.replace(/\s+/g, ' ').trim().split(' ')
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > width) {
      if (cur) lines.push(cur)
      cur = w.length > width ? w.slice(0, width - 1) + '…' : w
      if (lines.length === maxLines) break
    } else cur = (cur + ' ' + w).trim()
  }
  if (lines.length < maxLines && cur) lines.push(cur)
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1] ?? ''
    lines[maxLines - 1] = (last.length > width - 1 ? last.slice(0, width - 1) : last) + '…'
  }
  return lines.slice(0, maxLines)
}

function describeTool(e: Record<string, unknown>): string {
  const tool = String(e.tool ?? '')
  const s = (k: string) => (typeof e[k] === 'string' ? (e[k] as string) : '')
  const base = (p: string) => p.split('/').filter(Boolean).pop() ?? p
  let arg = ''
  if (s('description')) arg = s('description')
  else if (s('command')) arg = s('command')
  else if (s('file_path')) arg = base(s('file_path'))
  else if (s('pattern')) arg = s('pattern')
  else if (s('query')) arg = s('query')
  else if (s('url')) arg = s('url').replace(/^https?:\/\//, '')
  else if (s('prompt')) arg = s('prompt')
  const nice = tool.startsWith('mcp__') ? tool.split('__').slice(-1)[0] : tool
  return arg ? `${nice ?? tool}: ${clip(arg, 40)}` : (nice ?? tool)
}

const NAMES = [
  'Pip', 'Mochi', 'Biscuit', 'Juniper', 'Noodle', 'Pebble', 'Clover', 'Sprout',
  'Tofu', 'Maple', 'Waffles', 'Bean', 'Kiwi', 'Pickle', 'Dumpling', 'Nori',
  'Basil', 'Figgy', 'Sunny', 'Ziggy', 'Olive', 'Bramble', 'Quill', 'Taffy',
]

// ---------- the room ----------

const W = 800
const H = 500
const FLOOR = 225

function roomSvg(): string {
  return `
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f3efe6"/><stop offset="1" stop-color="#e7dfcf"/>
    </linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d9c4a0"/><stop offset="1" stop-color="#c9ad80"/>
    </linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9fd3f5"/><stop offset="1" stop-color="#dff1fb"/>
    </linearGradient>
    <pattern id="boards" width="80" height="24" patternUnits="userSpaceOnUse">
      <rect width="80" height="24" fill="none"/>
      <path d="M0 23.5H80M40 0V24" stroke="#b8996a" stroke-opacity=".35" stroke-width="1"/>
    </pattern>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity=".18"/>
    </filter>
  </defs>
  <rect width="${W}" height="${FLOOR}" fill="url(#wall)"/>
  <rect y="${FLOOR - 14}" width="${W}" height="14" fill="#cfc2a8"/>
  <rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#floor)"/>
  <rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#boards)"/>
  <!-- window -->
  <g transform="translate(70 40)">
    <rect width="150" height="110" rx="8" fill="#fff" filter="url(#soft)"/>
    <rect x="8" y="8" width="134" height="94" rx="4" fill="url(#sky)"/>
    <circle cx="112" cy="34" r="12" fill="#ffe28a"/>
    <g fill="#fff" opacity=".9">
      <ellipse cx="45" cy="40" rx="18" ry="8"><animate attributeName="cx" values="30;120;30" dur="40s" repeatCount="indefinite"/></ellipse>
      <ellipse cx="85" cy="68" rx="14" ry="6"><animate attributeName="cx" values="110;25;110" dur="55s" repeatCount="indefinite"/></ellipse>
    </g>
    <path d="M75 8V102M8 55H142" stroke="#fff" stroke-width="5"/>
  </g>
  <!-- door -->
  <g transform="translate(262 ${FLOOR - 124})">
    <rect x="-5" y="-5" width="66" height="129" rx="5" fill="#cfb68c"/>
    <rect width="56" height="124" rx="3" fill="#b07d4f"/>
    <rect x="8" y="10" width="40" height="44" rx="3" fill="#c08c5c"/>
    <rect x="8" y="64" width="40" height="50" rx="3" fill="#c08c5c"/>
    <circle cx="46" cy="66" r="3.5" fill="#f2d27a"/>
  </g>
  <!-- clock -->
  <g transform="translate(400 70)">
    <circle r="26" fill="#fff" stroke="#c9b48e" stroke-width="4" filter="url(#soft)"/>
    <line y2="-15" stroke="#555" stroke-width="3" stroke-linecap="round">
      <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="60s" repeatCount="indefinite"/>
    </line>
    <line y2="-10" stroke="#333" stroke-width="4" stroke-linecap="round" transform="rotate(120)"/>
    <circle r="3" fill="#333"/>
  </g>
  <!-- poster -->
  <g transform="translate(560 45)">
    <rect width="90" height="115" rx="4" fill="#fff" filter="url(#soft)"/>
    <rect x="8" y="8" width="74" height="74" rx="3" fill="#ffd9b8"/>
    <path d="M45 22l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#ff9c5b"/>
    <rect x="16" y="92" width="58" height="6" rx="3" fill="#e8d9c4"/>
    <rect x="24" y="102" width="42" height="5" rx="2.5" fill="#efe4d4"/>
  </g>
  <!-- plant -->
  <g transform="translate(735 ${FLOOR + 30})">
    <ellipse cy="40" rx="26" ry="6" fill="#000" opacity=".12"/>
    <path d="M-18 8h36l-5 32h-26z" fill="#d97a4e"/>
    <g fill="#5fae6a">
      <ellipse cx="-12" cy="-12" rx="9" ry="22" transform="rotate(-25 -12 -12)"/>
      <ellipse cx="12" cy="-14" rx="9" ry="22" transform="rotate(25 12 -14)"/>
      <ellipse cx="0" cy="-22" rx="9" ry="26"/>
    </g>
  </g>
  <!-- couch -->
  <g transform="translate(28 ${FLOOR + 6})">
    <rect x="0" y="0" width="70" height="60" rx="14" fill="#7aa7d9" filter="url(#soft)"/>
    <rect x="8" y="22" width="54" height="28" rx="8" fill="#94bce6"/>
  </g>
  <!-- rug -->
  <ellipse cx="${W / 2}" cy="${FLOOR + 160}" rx="250" ry="70" fill="#e98f8f" opacity=".35"/>
  <ellipse cx="${W / 2}" cy="${FLOOR + 160}" rx="220" ry="56" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-dasharray="10 8"/>
  <!-- host desk -->
  <g transform="translate(${W / 2} ${FLOOR + 22})">
    <ellipse cy="34" rx="78" ry="7" fill="#000" opacity=".12"/>
  </g>`
}

function partySvg(): string {
  const beams = ['#ff6b6b', '#4dabf7', '#ffd43b', '#51cf66', '#cc5de8']
    .map((c, i) => `<polygon points="400,40 ${300 + i * 30},${H} ${380 + i * 30},${H}" fill="${c}" opacity=".22"><animateTransform attributeName="transform" type="rotate" values="${-35 + i * 8} 400 40;${35 - i * 6} 400 40;${-35 + i * 8} 400 40" dur="${3 + i * 0.7}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".12;.36;.12" dur="${0.9 + i * 0.3}s" repeatCount="indefinite"/></polygon>`)
    .join('')
  const spots = ['#ff6b6b', '#4dabf7', '#ffd43b', '#cc5de8']
    .map((c, i) => `<ellipse cx="400" cy="${FLOOR + 160}" rx="46" ry="14" fill="${c}" opacity=".55"><animate attributeName="cx" values="${180 + i * 120};${620 - i * 90};${180 + i * 120}" dur="${4 + i}s" repeatCount="indefinite"/><animate attributeName="cy" values="${FLOOR + 110 + i * 25};${FLOOR + 230 - i * 20};${FLOOR + 110 + i * 25}" dur="${3 + i * 0.8}s" repeatCount="indefinite"/></ellipse>`)
    .join('')
  const facets = Array.from({ length: 10 }, (_, k) => `<rect x="${-14 + (k % 4) * 7}" y="${-14 + Math.floor(k / 4) * 9}" width="5" height="6" fill="#fff" opacity=".7"><animate attributeName="opacity" values=".2;.9;.2" dur="${0.6 + (k % 5) * 0.2}s" repeatCount="indefinite"/></rect>`).join('')
  const stars = Array.from({ length: 14 }, (_, k) => `<circle cx="${(k * 97) % W}" cy="${20 + ((k * 53) % 170)}" r="${1 + (k % 3) * 0.6}" fill="#fff"><animate attributeName="opacity" values=".1;.9;.1" dur="${1.2 + (k % 4) * 0.5}s" begin="${-(k % 5) * 0.3}s" repeatCount="indefinite"/></circle>`).join('')
  return `
  <rect width="${W}" height="${H}" fill="#0c0b2e" opacity=".72"/>
  <rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="#251a4f" opacity=".35"/>
  ${stars}
  ${spots}${beams}
  <line x1="400" y1="0" x2="400" y2="26" stroke="#ced4da" stroke-width="2"/>
  <g transform="translate(400 40)"><circle r="16" fill="#adb5bd"/>${facets}
    <animateTransform attributeName="transform" type="rotate" additive="sum" values="0;360" dur="6s" repeatCount="indefinite"/></g>`
}

function hostDesk(): string {
  return `
  <g transform="translate(${W / 2} ${FLOOR + 22})">
    <rect x="-70" y="-6" width="140" height="38" rx="6" fill="#a87a4f" filter="url(#soft)"/>
    <rect x="-70" y="-10" width="140" height="10" rx="4" fill="#c49466"/>
    <rect x="-22" y="-34" width="44" height="26" rx="3" fill="#2f3542"/>
    <rect x="-19" y="-31" width="38" height="20" rx="2" fill="#5ec2ff">
      <animate attributeName="fill" values="#5ec2ff;#7fe0c4;#5ec2ff" dur="4s" repeatCount="indefinite"/>
    </rect>
    <rect x="-4" y="-10" width="8" height="4" fill="#2f3542"/>
  </g>`
}

// ---------- the avatars ----------

const SKIN = ['#fde0c5', '#f6cfa7', '#e8b48a', '#c98b5e', '#9a6340', '#6e4329']
const HAIR = ['#2b1d14', '#5a3825', '#a0672f', '#e3b25c', '#c4452f', '#3a3a3a', '#7b5bd6', '#2c6fb0']
const SHIRT = ['#ff6b6b', '#4dabf7', '#51cf66', '#fcc419', '#9775fa', '#ff922b', '#20c997', '#f06595', '#5c7cfa']
const PANTS = ['#364fc7', '#495057', '#5c3d2e', '#2b8a3e', '#343a40']

type Look = { skin: string; hair: string; shirt: string; pants: string; style: number; glasses: boolean }

function lookFor(id: string): Look {
  const r = rng(hash(id))
  return {
    skin: pick(r, SKIN),
    hair: pick(r, HAIR),
    shirt: pick(r, SHIRT),
    pants: pick(r, PANTS),
    style: Math.floor(r() * 4),
    glasses: r() < 0.25,
  }
}

function hairSvg(l: Look): string {
  const c = l.hair
  switch (l.style) {
    case 0: // short cap
      return `<path d="M-17 -60 Q-17 -78 0 -78 Q17 -78 17 -60 Q10 -68 0 -68 Q-10 -68 -17 -60Z" fill="${c}"/>`
    case 1: // side swoop
      return `<path d="M-18 -56 Q-20 -80 2 -79 Q20 -78 18 -58 Q8 -70 -6 -64 Q-12 -62 -18 -56Z" fill="${c}"/>`
    case 2: // bob
      return `<path d="M-19 -50 Q-22 -80 0 -79 Q22 -80 19 -50 L15 -50 Q14 -66 0 -68 Q-14 -66 -15 -50Z" fill="${c}"/>`
    default: // bun
      return `<circle cx="0" cy="-80" r="7" fill="${c}"/><path d="M-17 -60 Q-17 -78 0 -78 Q17 -78 17 -60 Q8 -70 0 -70 Q-8 -70 -17 -60Z" fill="${c}"/>`
  }
}

type Gait = { stride: number; bobH: number; doneSec?: number; act?: Act; delay?: number }
type Act = 'dance' | 'jump' | 'wave' | 'spin' | 'stand' | 'cheer' | 'type'

function gaitFor(id: string): Gait {
  const r = rng(hash(id + ':gait'))
  return { stride: 0.45 + r() * 0.25, bobH: 1.5 + r() * 2 }
}

function avatarSvg(l: Look, mood: Mii['mood'], phase: number, g: Gait = { stride: 0.55, bobH: 2.5 }): string {
  const walking = mood === 'walking'
  const done = mood === 'done'
  const st = g.stride.toFixed(3)
  const ds = g.doneSec ?? 0
  const walkOutAt = (WAVE_S - ds).toFixed(2) // seconds from this drawing's start
  const waveEnd = done ? ` end="${walkOutAt}s"` : ''
  const legSwing = (x: number, dir: number) =>
    walking
      ? `<animateTransform attributeName="transform" type="rotate" values="${12 * dir} ${x} -18;${-12 * dir} ${x} -18;${12 * dir} ${x} -18" dur="${st}s" begin="${-phase}s" repeatCount="indefinite"/>`
      : done
        ? `<animateTransform attributeName="transform" type="rotate" values="${12 * dir} ${x} -18;${-12 * dir} ${x} -18;${12 * dir} ${x} -18" dur="${st}s" begin="${walkOutAt}s" repeatCount="indefinite"/>`
        : ''
  const armSwing = (x: number, dir: number) =>
    walking
      ? `<animateTransform attributeName="transform" type="rotate" values="${-14 * dir} ${x} -38;${14 * dir} ${x} -38;${-14 * dir} ${x} -38" dur="${st}s" begin="${-phase}s" repeatCount="indefinite"/>`
      : done
        ? `<animateTransform attributeName="transform" type="rotate" values="${-150 * dir} ${x} -38;${-110 * dir} ${x} -38;${-150 * dir} ${x} -38" dur="0.6s" begin="${(-phase * (dir > 0 ? 1 : 0.5)).toFixed(2)}s" repeatCount="indefinite"${waveEnd}/>`
        : ''
  const bob = walking
    ? `<animateTransform attributeName="transform" type="translate" values="0 0;0 ${(-g.bobH).toFixed(2)};0 0" dur="${(g.stride / 2).toFixed(3)}s" begin="${-phase}s" repeatCount="indefinite"/>`
    : `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0" dur="2.4s" begin="${-phase}s" repeatCount="indefinite"/>`
  const sway = walking
    ? `<animateTransform attributeName="transform" type="rotate" values="-3 0 -62;3 0 -62;-3 0 -62" dur="${st}s" begin="${-phase}s" repeatCount="indefinite"/>`
    : ''
  let legA = legSwing(-5, 1)
  let legB = legSwing(5, -1)
  let armA = armSwing(-14, -1)
  let armB = armSwing(14, 1)
  let bobA = bob
  let body = ''
  const act = g.act
  if (act) {
    const ph = (-phase).toFixed(2)
    const rot = (x: number, y: number, vals: number[], dur: number, begin = ph) =>
      `<animateTransform attributeName="transform" type="rotate" values="${vals.map(v => `${v} ${x} ${y}`).join(';')}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>`
    const still = (x: number, y: number, v: number) => rot(x, y, [v, v], 1)
    if (act === 'dance') {
      legA = rot(-5, -18, [14, -10, 14], 0.5)
      legB = rot(5, -18, [-10, 14, -10], 0.5)
      armA = rot(-14, -38, [150, 110, 150], 0.5)
      armB = rot(14, -38, [-110, -150, -110], 0.5)
      bobA = `<animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 0" dur="0.5s" begin="${ph}s" repeatCount="indefinite"/>`
      body = `<animateTransform attributeName="transform" type="rotate" additive="sum" values="-12 0 0;12 0 0;-12 0 0" dur="1s" begin="${ph}s" repeatCount="indefinite"/>`
    } else if (act === 'jump' || act === 'wave') {
      const dur = act === 'jump' ? 0.75 : 2.6
      const kt = act === 'jump' ? '0;0.45;1' : '0;0.11;0.23;1'
      const vals = act === 'jump' ? '0 0;0 -32;0 0' : '0 0;0 -30;0 0;0 0'
      const ks = act === 'jump' ? '0.2 0.8 0.4 1;0.6 0 0.8 0.2' : '0.2 0.8 0.4 1;0.6 0 0.8 0.2;0 0 1 1'
      const begin = act === 'jump' ? ph : (g.delay ?? 0).toFixed(2)
      bobA = `<animateTransform attributeName="transform" type="translate" values="${vals}" keyTimes="${kt}" calcMode="spline" keySplines="${ks}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>`
      armA = still(-14, -38, 155)
      armB = still(14, -38, -155)
      legA = still(-5, -18, 8)
      legB = still(5, -18, -8)
    } else if (act === 'spin') {
      body = `<animateTransform attributeName="transform" type="scale" additive="sum" values="1 1;-1 1;1 1" dur="0.9s" begin="${ph}s" repeatCount="indefinite"/>`
      armA = still(-14, -38, 70)
      armB = still(14, -38, -70)
      bobA = `<animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="0.45s" begin="${ph}s" repeatCount="indefinite"/>`
    } else if (act === 'type') {
      // hands on the keyboard, fingers going
      armA = rot(-14, -38, [-28, -18, -28], 0.22)
      armB = rot(14, -38, [18, 28, 18], 0.27)
      legA = ''
      legB = ''
      bobA = `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0" dur="0.9s" begin="${ph}s" repeatCount="indefinite"/>`
    } else if (act === 'cheer') {
      armA = rot(-14, -38, [120, 160, 120], 0.6)
      armB = rot(14, -38, [-160, -120, -160], 0.6)
      bobA = `<animateTransform attributeName="transform" type="translate" values="0 0;0 -4;0 0" dur="0.6s" begin="${ph}s" repeatCount="indefinite"/>`
      legA = ''
      legB = ''
    } else {
      // stand: at attention, a tiny breath
      legA = ''
      legB = ''
      armA = ''
      armB = ''
      bobA = `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0" dur="2s" begin="${ph}s" repeatCount="indefinite"/>`
    }
  }
  const glasses = l.glasses
    ? `<g fill="none" stroke="#333" stroke-width="1.6"><circle cx="-6.5" cy="-57" r="5"/><circle cx="6.5" cy="-57" r="5"/><path d="M-1.5 -57H1.5"/></g>`
    : ''
  const mouth =
    mood === 'resting'
      ? `<path d="M-3 -48 H3" stroke="#7a3b2e" stroke-width="1.6" stroke-linecap="round"/>`
      : done || act === 'dance' || act === 'jump' || act === 'wave' || act === 'cheer'
        ? `<path d="M-5 -50 Q0 -43 5 -50Z" fill="#7a3b2e"/>`
        : `<path d="M-4 -49 Q0 -45 4 -49" fill="none" stroke="#7a3b2e" stroke-width="1.6" stroke-linecap="round"/>`
  const eyes =
    mood === 'resting'
      ? `<path d="M-9 -57 Q-6.5 -55 -4 -57M4 -57 Q6.5 -55 9 -57" fill="none" stroke="#2b1d14" stroke-width="1.8" stroke-linecap="round"/>`
      : `<g fill="#2b1d14"><ellipse cx="-6.5" cy="-57" rx="2" ry="3"><animate attributeName="ry" values="3;3;0.3;3" keyTimes="0;0.92;0.96;1" dur="${3.5 + (phase % 2)}s" repeatCount="indefinite"/></ellipse><ellipse cx="6.5" cy="-57" rx="2" ry="3"><animate attributeName="ry" values="3;3;0.3;3" keyTimes="0;0.92;0.96;1" dur="${3.5 + (phase % 2)}s" repeatCount="indefinite"/></ellipse></g>`
  const extra =
    mood === 'resting'
      ? `<text x="16" y="-78" font-size="12" font-weight="700" fill="#7c8db0" font-family="ui-rounded,system-ui">z<animate attributeName="opacity" values="0;1;0" dur="2s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 4;4 -6" dur="2s" repeatCount="indefinite"/></text>`
      : done
        ? `<g transform="translate(-26 -86)"><g transform="scale(0)"><animateTransform attributeName="transform" type="scale" values="0;1.4;0.9;1" keyTimes="0;0.55;0.8;1" dur="0.6s" begin="${(-ds).toFixed(2)}s" fill="freeze"/><circle r="8" fill="#51cf66"/><path d="M-3.5 0l2.5 2.5 4.5-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></g></g>`
        : ''
  return `
    <ellipse cx="0" cy="0" rx="15" ry="4.5" fill="#000" opacity=".18"/>
    <g>${bobA}${body}
      <rect x="-8" y="-19" width="6" height="18" rx="3" fill="${l.pants}">${legA}</rect>
      <rect x="2" y="-19" width="6" height="18" rx="3" fill="${l.pants}">${legB}</rect>
      <rect x="-17" y="-38" width="6" height="17" rx="3" fill="${l.shirt}">${armA}</rect>
      <rect x="11" y="-38" width="6" height="17" rx="3" fill="${l.shirt}">${armB}</rect>
      <rect x="-12" y="-42" width="24" height="26" rx="10" fill="${l.shirt}"/>
      <circle cx="0" cy="-58" r="17" fill="${l.skin}"/>
      <g>${sway}${hairSvg(l)}</g>
      ${eyes}
      <circle cx="-10" cy="-51" r="3" fill="#ff8a8a" opacity=".35"/>
      <circle cx="10" cy="-51" r="3" fill="#ff8a8a" opacity=".35"/>
      ${mouth}
      ${glasses}
      ${extra}
    </g>`
}

function bubbleSvg(tool: string, label: string, accent: string, lift: number): string {
  const head = tool ? clip(tool, 34) : ''
  const body = wrap(label, 34, head ? 2 : 3)
  const lines = [...(head ? [head] : []), ...body]
  if (lines.length === 0) return ''
  const longest = Math.max(...lines.map(s => s.length))
  const w = Math.min(232, Math.max(70, longest * 6.1 + 22))
  const lh = 14
  const h = lines.length * lh + 12
  const top = -92 - lift - h
  const texts = lines
    .map((s, i) => {
      const isHead = head && i === 0
      return `<text x="${-w / 2 + 11}" y="${top + 18 + i * lh}" font-size="11" font-family="ui-rounded,-apple-system,system-ui,sans-serif" ${
        isHead ? `font-weight="700" fill="${accent}"` : 'fill="#3b3f48"'
      }>${esc(s)}</text>`
    })
    .join('')
  return `
    <g filter="url(#soft)">
      <rect x="${-w / 2}" y="${top}" width="${w}" height="${h}" rx="10" fill="#fff"/>
      <path d="M-7 ${top + h - 0.5} L0 ${top + h + 9} L7 ${top + h - 0.5}Z" fill="#fff"/>
    </g>
    ${texts}`
}

const STATE_DOT: Record<Card['state'], string> = { running: '#4dabf7', idle: '#adb5bd', done: '#51cf66', error: '#fa5252' }

// The bubble as the Tasks pane draws a node card: badges, name, newest text, status bar.
function pillSvg(c: Card, accent: string, lift: number): string {
  const font = 'font-family="ui-rounded,-apple-system,system-ui,sans-serif"'
  const bar = clip(c.bar, 30)
  const w = Math.max(60, bar.length * 5.4 + 26)
  const top = -94 - lift - 18
  const pulse = c.state === 'running' ? '<animate attributeName="opacity" values="1;.35;1" dur="1.4s" repeatCount="indefinite"/>' : ''
  return `
    <g filter="url(#soft)" opacity=".94">
      <rect x="${-w / 2}" y="${top}" width="${w}" height="18" rx="9" fill="#fff" stroke="${accent}" stroke-opacity=".55"/>
      <path d="M-4 ${top + 17.5} L0 ${top + 23} L4 ${top + 17.5}Z" fill="#fff"/>
    </g>
    <circle cx="${-w / 2 + 10}" cy="${top + 9}" r="3" fill="${STATE_DOT[c.state]}">${pulse}</circle>
    <text x="${-w / 2 + 17}" y="${top + 12.5}" font-size="9.5" ${font} fill="${c.state === 'running' ? '#1c7ed6' : '#495057'}">${esc(bar)}</text>`
}

function cardBubbleSvg(c: Card, accent: string, lift: number): string {
  if (c.compact) return pillSvg(c, accent, lift)
  const font = 'font-family="ui-rounded,-apple-system,system-ui,sans-serif"'
  const title = clip(c.title, 40)
  const text = c.text ? wrap(c.text, 46, 2) : []
  const bar = clip(c.bar, 46)
  const badgeW = c.badges.map(b => b.length * 5.6 + 12)
  const w = Math.min(268, Math.max(150, title.length * 6.6 + 24, ...text.map(s => s.length * 5.5 + 24), bar.length * 5.6 + 40, badgeW.reduce((a, b) => a + b + 4, 20)))
  const h = 22 + 16 + text.length * 13 + (text.length ? 4 : 0) + 22
  const top = -92 - lift - h
  const x0 = -w / 2 + 10
  let bx = x0
  const badges = c.badges.map((b, i) => {
    const bw = badgeW[i] ?? 40
    const out = `<rect x="${bx}" y="${top + 7}" width="${bw}" height="13" rx="3" fill="none" stroke="${i === 0 ? accent : '#adb5bd'}" stroke-width="1"/><text x="${bx + 6}" y="${top + 16.5}" font-size="8.5" ${font} fill="${i === 0 ? accent : '#868e96'}">${esc(b)}</text>`
    bx += bw + 4
    return out
  }).join('')
  let y = top + 34
  const name = `<text x="${x0}" y="${y}" font-size="11.5" font-weight="700" ${font} fill="#212529">${esc(title)}</text>`
  const body = text.map((s, i) => `<text x="${x0}" y="${y + 14 + i * 13}" font-size="10" ${font} fill="#495057">${esc(s)}</text>`).join('')
  const barY = top + h - 11
  const pulse = c.state === 'running' ? '<animate attributeName="opacity" values="1;.35;1" dur="1.4s" repeatCount="indefinite"/>' : ''
  return `
    <g filter="url(#soft)">
      <rect x="${-w / 2}" y="${top}" width="${w}" height="${h}" rx="9" fill="#fff"/>
      <path d="M-7 ${top + h - 0.5} L0 ${top + h + 9} L7 ${top + h - 0.5}Z" fill="#fff"/>
    </g>
    <rect x="${-w / 2}" y="${top + h - 22}" width="${w}" height="22" rx="0" fill="#f1f3f5"/>
    <path d="M${-w / 2} ${top + h - 22} H${w / 2}" stroke="#e9ecef"/>
    <rect x="${-w / 2}" y="${top + h - 9}" width="${w}" height="9" rx="9" fill="#f1f3f5"/>
    ${badges}${name}${body}
    <circle cx="${x0 + 3}" cy="${barY - 3.5}" r="3" fill="${STATE_DOT[c.state]}">${pulse}</circle>
    <text x="${x0 + 11}" y="${barY}" font-size="10" ${font} fill="${c.state === 'running' ? '#1c7ed6' : '#495057'}">${esc(bar)}</text>`
}

function nameTag(name: string, color: string): string {
  const w = name.length * 6 + 14
  return `<g transform="translate(0 14)"><rect x="${-w / 2}" y="-8" width="${w}" height="15" rx="7.5" fill="${color}" opacity=".92"/><text y="3" text-anchor="middle" font-size="9.5" font-weight="700" fill="#fff" font-family="ui-rounded,system-ui,sans-serif">${esc(name)}</text></g>`
}

// A closed loop of waypoints with pauses, deterministic per agent, so a redraw
// with a negative `begin` keeps everyone exactly where they were walking.
type WalkPlan = { pts: [number, number][]; seg: number[]; total: number; dur: number; keyPoints: number[]; keyTimes: number[]; hopTimes: number[]; hopVals: string[] }

function walkPlan(id: string): WalkPlan {
  const r = rng(hash(id + ':walk'))
  const n = 5
  const pts: [number, number][] = []
  for (let i = 0; i < n; i++) pts.push([125 + r() * 550, FLOOR + 85 + r() * 175])
  pts.push([pts[0]![0], pts[0]![1]])
  const seg: number[] = []
  for (let i = 1; i < pts.length; i++) seg.push(Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]))
  const total = seg.reduce((a, b) => a + b, 0)
  const speed = 42
  const holds = seg.map(() => 1 + r() * 2.5)
  const dur = total / speed + holds.reduce((a, b) => a + b, 0)
  const keyPoints: number[] = [0]
  const keyTimes: number[] = [0]
  let dist = 0
  let t = 0
  const hopTimes: number[] = [0]
  const hopVals: string[] = ['0 0']
  seg.forEach((len, i) => {
    const hold = holds[i] ?? 0
    // a little hop as the avatar arrives at each stop
    if (hold > 0.6) {
      for (const [dt, y] of [[0.08, 0], [0.26, -10], [0.44, 0], [0.56, -3], [0.66, 0]] as const) {
        hopTimes.push((t + dt) / dur)
        hopVals.push(`0 ${y}`)
      }
    }
    t += hold
    keyPoints.push(dist / total)
    keyTimes.push(t / dur)
    dist += len
    t += len / speed
    keyPoints.push(Math.min(1, dist / total))
    keyTimes.push(Math.min(1, t / dur))
  })
  keyTimes[keyTimes.length - 1] = 1
  keyPoints[keyPoints.length - 1] = 1
  hopTimes.push(1)
  hopVals.push('0 0')
  return { pts, seg, total, dur, keyPoints, keyTimes, hopTimes, hopVals }
}

function walkAnim(id: string, nowSec: number): { motion: string; hop: string } {
  const { pts, dur, keyPoints, keyTimes, hopTimes, hopVals } = walkPlan(id)
  const begin = `${(-nowSec).toFixed(2)}s`
  const d = 'M' + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')
  const f = (xs: number[]) => xs.map(x => x.toFixed(4)).join(';')
  return {
    motion: `<animateMotion path="${d}" dur="${dur.toFixed(2)}s" begin="${begin}" repeatCount="indefinite" calcMode="linear" keyPoints="${f(keyPoints)}" keyTimes="${f(keyTimes)}"/>`,
    hop: `<animateTransform attributeName="transform" type="translate" values="${hopVals.join(';')}" keyTimes="${f(hopTimes)}" dur="${dur.toFixed(2)}s" begin="${begin}" repeatCount="indefinite"/>`,
  }
}

function walkPos(id: string, nowSec: number): [number, number] {
  const p = walkPlan(id)
  const t = (((nowSec % p.dur) + p.dur) % p.dur) / p.dur
  let k = 0
  while (k < p.keyTimes.length - 2 && (p.keyTimes[k + 1] ?? 1) < t) k++
  const t0 = p.keyTimes[k] ?? 0
  const t1 = p.keyTimes[k + 1] ?? 1
  const f0 = p.keyPoints[k] ?? 0
  const f1 = p.keyPoints[k + 1] ?? 1
  const frac = t1 > t0 ? f0 + ((t - t0) / (t1 - t0)) * (f1 - f0) : f1
  let dist = frac * p.total
  for (let i = 0; i < p.seg.length; i++) {
    const len = p.seg[i] ?? 0
    const a = p.pts[i]!
    const b = p.pts[i + 1]!
    if (dist <= len || i === p.seg.length - 1) {
      const u = len > 0 ? Math.min(1, dist / len) : 0
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
    }
    dist -= len
  }
  return [p.pts[0]![0], p.pts[0]![1]]
}

function miiPos(m: Mii, nowSec: number, nowMs: number): [number, number] {
  if (m.mood === 'walking') return walkPos(m.id, nowSec)
  const [x, y] = restSpot(m.id)
  if (m.mood === 'done' && m.doneAt) {
    const since = (nowMs - m.doneAt) / 1000 - WAVE_S
    if (since > 0) {
      const u = Math.min(1, since / EXIT_S)
      return [x + (DOOR[0] - x) * u, y + (DOOR[1] - y) * u]
    }
  }
  return [x, y]
}

// ---------- conducted scenes: where everyone stands ----------

const RUG: [number, number] = [W / 2, FLOOR + 160]
const GLIDE_S = 1.2
const CONGA_S = 18

function polyAt(pts: [number, number][], frac: number): [number, number] {
  const seg: number[] = []
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1])
    seg.push(l)
    total += l
  }
  let d = (((frac % 1) + 1) % 1) * total
  for (let i = 0; i < seg.length; i++) {
    const l = seg[i] ?? 0
    if (d <= l || i === seg.length - 1) {
      const u = l > 0 ? Math.min(1, d / l) : 0
      const a = pts[i]!
      const b = pts[i + 1]!
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
    }
    d -= l
  }
  return [pts[0]![0], pts[0]![1]]
}

// The conga loop: an ellipse around the rug as a closed polygon, walked at constant speed.
const CONGA_PTS: [number, number][] = (() => {
  const out: [number, number][] = []
  for (let k = 0; k <= 72; k++) {
    const a = (k / 72) * Math.PI * 2
    out.push([RUG[0] + 235 * Math.cos(a), RUG[1] + 70 * Math.sin(a)])
  }
  return out
})()

function congaGap(n: number): number {
  return Math.min(0.085, 0.9 / Math.max(1, n))
}

function congaPos(i: number, n: number, nowSec: number): [number, number] {
  return polyAt(CONGA_PTS, nowSec / CONGA_S - i * congaGap(n))
}

function formationPos(mode: SceneMode, i: number, n: number, id: string): [number, number] {
  if (mode === 'lineup' || mode === 'wave') {
    const perRow = Math.min(n, 8)
    const rows = Math.ceil(n / perRow)
    const row = Math.floor(i / perRow)
    const inRow = Math.min(perRow, n - row * perRow)
    const col = i % perRow
    const span = Math.min(620, 130 * inRow)
    return [RUG[0] - span / 2 + (span * (col + 0.5)) / inRow, FLOOR + 150 + row * 80 - (rows - 1) * 30]
  }
  if (mode === 'huddle') {
    const r = Math.min(170, 70 + 16 * n)
    const a = (i / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2
    return [RUG[0] + r * Math.cos(a), RUG[1] + 8 + r * 0.42 * Math.sin(a)]
  }
  if (mode === 'nap') return restSpot(id)
  // dance, party, jump, spin: a smiling arc across the front of the rug
  // (two staggered rows for a big crowd), well clear of Main's desk
  const perRow = n > 7 ? Math.ceil(n / 2) : n
  const row = Math.floor(i / perRow)
  const inRow = Math.min(perRow, n - row * perRow)
  const col = i - row * perRow
  const span = Math.min(600, 170 * inRow)
  const u = (col + 0.5) / inRow
  return [RUG[0] - span / 2 + span * u + (row ? 40 : 0), RUG[1] + 30 + 28 * Math.sin(Math.PI * u) - row * 70]
}

/** Main's feet position in each view. */
function hostPos(view?: string): [number, number] {
  return view === 'office' ? [705, FLOOR + 96] : [W / 2, FLOOR + 18]
}

/** Where one Mii stands under a scene mode, ignoring transitions. */
function modePos(mode: SceneMode, m: Mii, i: number, n: number, nowSec: number): [number, number] {
  if (mode === 'wander') return m.mood === 'walking' ? walkPos(m.id, nowSec) : restSpot(m.id)
  if (mode === 'conga') return congaPos(i, n, nowSec)
  return formationPos(mode, i, n, m.id)
}

/** The on-stage roster order every scene uses: everyone in the room (finished agents too) by start time. */
function stageOrder(list: Mii[]): Mii[] {
  return [...list].sort((a, b) => a.startTime - b.startTime)
}

/** Feet position of every Mii right now (viewBox units), transitions included: for click hit-tests. */
function scenePositions(list: Mii[], scene: Scene | undefined, epochMs: number, nowMs: number): { id: string; x: number; y: number }[] {
  const nowSec = (nowMs - epochMs) / 1000
  const stage = stageOrder(list)
  const out: { id: string; x: number; y: number }[] = []
  for (const m of list) {
    if (scene && scene.view === 'office') {
      const [x, y] = deskSlot(stage.indexOf(m), stage.length)
      out.push({ id: m.id, x, y })
      continue
    }
    if (!scene || scene.mode === 'wander') {
      const [x, y] = miiPos(m, nowSec, nowMs)
      out.push({ id: m.id, x, y })
      continue
    }
    const i = stage.indexOf(m)
    const n = stage.length
    const target = modePos(scene.mode, m, i, n, nowSec)
    const since = (nowMs - scene.at) / 1000
    if (scene.mode !== 'conga' && since < GLIDE_S) {
      const from = modePos(scene.prev, m, i, n, (scene.at - epochMs) / 1000)
      const u = Math.max(0, since / GLIDE_S)
      out.push({ id: m.id, x: from[0] + (target[0] - from[0]) * u, y: from[1] + (target[1] - from[1]) * u })
    } else out.push({ id: m.id, x: target[0], y: target[1] })
  }
  return out
}

// ---------- the office view ----------

const OFFICE_MODES: SceneMode[] = ['wander', 'dance', 'party', 'jump', 'wave', 'spin', 'nap']

/** A worker's seat (feet position): rows back to front, the glass corner office kept clear. */
function deskSlot(i: number, n: number): [number, number] {
  const rows = Math.min(3, Math.max(1, Math.ceil(n / 4)))
  const cols = Math.max(1, Math.ceil(n / rows))
  const row = Math.floor(i / cols)
  const inRow = Math.min(cols, n - row * cols)
  const col = i - row * cols
  const left = 30
  const right = 560
  const pitch = Math.min(165, (right - left) / Math.max(1, inRow))
  const span = pitch * inRow
  const x = left + (right - left - span) / 2 + pitch * (col + 0.5)
  const y = FLOOR + 96 + row * 92 + (3 - rows) * 30
  return [x, y]
}

function officeRoomSvg(): string {
  const sky = Array.from({ length: 9 }, (_, k) => {
    const x = 8 + k * 15
    const h = 30 + ((k * 37) % 45)
    const lit = Array.from({ length: 4 }, (_, j) => `<rect x="${x + 3}" y="${102 - h + 6 + j * 9}" width="3" height="3" fill="#ffe8a3" opacity="${(k + j) % 3 ? 0.85 : 0.2}"/>`).join('')
    return `<rect x="${x}" y="${102 - h}" width="12" height="${h}" fill="#6c7a96"/>${lit}`
  }).join('')
  const win = (x: number) => `<g transform="translate(${x} 34)"><rect width="150" height="110" rx="4" fill="#dfe7f1"/><rect x="6" y="6" width="138" height="98" fill="url(#osky)"/><g transform="translate(6 6)">${sky}</g><path d="M75 6V104" stroke="#dfe7f1" stroke-width="4"/></g>`
  return `
  <defs>
    <linearGradient id="owall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef2f6"/><stop offset="1" stop-color="#dfe5ec"/></linearGradient>
    <linearGradient id="osky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ec5ff"/><stop offset="1" stop-color="#d7ecff"/></linearGradient>
    <pattern id="ocarpet" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#9aa5b4"/><path d="M0 0L20 20M20 0L0 20" stroke="#8e99a8" stroke-width="1"/></pattern>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity=".18"/></filter>
    <clipPath id="oscreen"><rect width="${MON_W}" height="${MON_H}" rx="2"/></clipPath>
  </defs>
  <rect width="${W}" height="${FLOOR}" fill="url(#owall)"/>
  <rect y="${FLOOR - 10}" width="${W}" height="10" fill="#c3ccd8"/>
  <rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="url(#ocarpet)"/>
  ${[120, 400, 680].map(x => `<rect x="${x - 40}" y="0" width="80" height="6" rx="3" fill="#fff"/><rect x="${x - 40}" y="6" width="80" height="2" fill="#fff8d6" opacity=".9"/>`).join('')}
  ${win(28)}${win(196)}
  <!-- whiteboard -->
  <g transform="translate(372 44)"><rect width="150" height="96" rx="4" fill="#fff" stroke="#b8c2cf" stroke-width="3" filter="url(#soft)"/>
    <path d="M14 28h60M14 44h90M14 60h44" stroke="#4dabf7" stroke-width="3" stroke-linecap="round"/>
    <path d="M100 66l14-22 14 14 10-20" fill="none" stroke="#fa5252" stroke-width="3" stroke-linecap="round"/>
    <circle cx="122" cy="26" r="8" fill="none" stroke="#51cf66" stroke-width="3"/>
    <rect x="40" y="96" width="70" height="5" rx="2" fill="#adb5bd"/></g>
  <!-- clock -->
  <g transform="translate(560 64)"><circle r="18" fill="#fff" stroke="#9aa5b4" stroke-width="3"/><line y2="-10" stroke="#333" stroke-width="2.5" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="60s" repeatCount="indefinite"/></line><line y2="-7" stroke="#333" stroke-width="3" stroke-linecap="round" transform="rotate(200)"/></g>
  <!-- glass corner office (Main) -->
  <g transform="translate(612 ${FLOOR - 128})">
    <rect width="186" height="${H - FLOOR + 128}" fill="#cfe3f5" opacity=".35"/>
    <path d="M0 0V${H - FLOOR + 128}" stroke="#9fb6cc" stroke-width="4"/>
    <path d="M0 0H186" stroke="#9fb6cc" stroke-width="4"/>
    <rect x="14" y="10" width="80" height="16" rx="3" fill="#fff" opacity=".9"/><text x="54" y="22" text-anchor="middle" font-size="9" font-weight="700" fill="#d97757" font-family="ui-rounded,system-ui,sans-serif">MAIN AGENT</text>
  </g>
  <!-- water cooler + plant -->
  <g transform="translate(580 ${FLOOR + 6})"><rect x="-10" y="-6" width="20" height="40" rx="3" fill="#e9ecef"/><rect x="-8" y="-30" width="16" height="26" rx="6" fill="#74c0fc" opacity=".85"/></g>
  <g transform="translate(22 ${FLOOR + 30})"><path d="M-12 6h24l-4 24h-16z" fill="#868e96"/><g fill="#5fae6a"><ellipse cx="-8" cy="-10" rx="7" ry="18" transform="rotate(-20 -8 -10)"/><ellipse cx="8" cy="-10" rx="7" ry="18" transform="rotate(20 8 -10)"/><ellipse cx="0" cy="-16" rx="7" ry="20"/></g></g>`
}

/** Chair behind a seated worker. */
function chairSvg(): string {
  return `<rect x="-20" y="-66" width="40" height="44" rx="10" fill="#343a40"/><rect x="-3" y="-22" width="6" height="16" fill="#495057"/><ellipse cx="0" cy="-4" rx="18" ry="4" fill="#212529" opacity=".5"/>`
}

const MON_W = 80
const MON_H = 48

/** Desk, monitor and keyboard in front of a seated worker; the monitor shows what they're doing. */
function deskSvg(state: 'running' | 'done' | 'idle', accent: string, seed: number, sc?: Screen): string {
  const mono = 'font-family="ui-monospace,Menlo,monospace"'
  const sans = 'font-family="ui-rounded,-apple-system,system-ui,sans-serif"'
  let screen: string
  if (state === 'running') {
    // faint code scrolling behind the live readout
    const lines = Array.from({ length: 8 }, (_, k) => `<rect x="${4 + ((k * 7 + seed) % 10)}" y="${16 + k * 5}" width="${14 + ((k * 13 + seed) % 30)}" height="1.6" rx=".8" fill="${['#69db7c', '#74c0fc', '#ffd43b', '#e599f7', '#ffffff'][(k + seed) % 5]}" opacity=".18"/>`).join('')
    const scroll = `<g>${lines}${lines.replace(/y="(\d+)"/g, (_m, y) => `y="${Number(y) + 40}"`)}<animateTransform attributeName="transform" type="translate" values="0 0;0 -40" dur="${3 + (seed % 5) * 0.4}s" repeatCount="indefinite"/></g>`
    const title = clip(sc?.title || 'Working', 26)
    const detail = clip(sc?.detail || '', 20)
    const text = sc?.text ? wrap(sc.text, 30, 2) : []
    screen = `<rect width="${MON_W}" height="${MON_H}" rx="2" fill="#141b26"/>
      <g clip-path="url(#oscreen)">${scroll}
        <rect width="${MON_W}" height="10" fill="${accent}" opacity=".9"/>
        <text x="3" y="7.3" font-size="5.6" font-weight="700" ${sans} fill="#fff">${esc(title)}</text>
        ${detail ? `<text x="3" y="19" font-size="6" ${mono} fill="#8ce99a">$ ${esc(detail)}<tspan fill="#8ce99a">▍<animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite"/></tspan></text>` : `<text x="3" y="19" font-size="6" ${mono} fill="#8ce99a">▍<animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite"/></text>`}
        ${text.map((s, k) => `<text x="3" y="${30 + k * 7}" font-size="5.2" ${sans} fill="#ced4da">${esc(s)}</text>`).join('')}
      </g>`
  } else if (state === 'done') {
    const title = clip(sc?.title || 'Finished', 26)
    const text = sc?.text ? wrap(sc.text, 30, 3) : []
    screen = `<rect width="${MON_W}" height="${MON_H}" rx="2" fill="#ebfbee"/>
      <g clip-path="url(#oscreen)">
        <rect width="${MON_W}" height="10" fill="#37b24d"/>
        <text x="3" y="7.3" font-size="5.6" font-weight="700" ${sans} fill="#fff">✓ Done · ${esc(title)}</text>
        ${text.map((s, k) => `<text x="3" y="${19 + k * 7}" font-size="5.2" ${sans} fill="#2b8a3e">${esc(s)}</text>`).join('')}
      </g>`
  } else {
    screen = `<rect width="${MON_W}" height="${MON_H}" rx="2" fill="#25262b"/><circle cx="40" cy="24" r="5" fill="${accent}" opacity=".6"><animate attributeName="cx" values="8;72;8" dur="7s" repeatCount="indefinite"/><animate attributeName="cy" values="8;40;8" dur="4.3s" repeatCount="indefinite"/></circle><text x="40" y="44" text-anchor="middle" font-size="5" ${sans} fill="#868e96">idle</text>`
  }
  return `
    <rect x="-50" y="-34" width="148" height="10" rx="3" fill="#c49466"/>
    <rect x="-46" y="-24" width="140" height="26" rx="2" fill="#a87a4f"/>
    <rect x="-40" y="-20" width="128" height="2" fill="#8c623d" opacity=".6"/>
    <g transform="translate(16 -${MON_H + 44})"><rect x="-2.5" y="-2.5" width="${MON_W + 5}" height="${MON_H + 5}" rx="3.5" fill="#2f3542"/>${screen}<rect x="${MON_W / 2 - 3}" y="${MON_H + 2}" width="6" height="8" fill="#2f3542"/><rect x="${MON_W / 2 - 11}" y="${MON_H + 9}" width="22" height="3" rx="1.5" fill="#2f3542"/></g>
    <rect x="-22" y="-37" width="30" height="5" rx="1.5" fill="#dee2e6"/>
    <circle cx="-36" cy="-38" r="5" fill="#fff" stroke="#ced4da"/><path d="M-31 -39q4 0 3 3" stroke="#ced4da" fill="none"/>`
}

function restSpot(id: string): [number, number] {
  const r = rng(hash(id + ':rest'))
  return [130 + r() * 540, FLOOR + 95 + r() * 160]
}

function officeSceneSvg(list: Mii[], host: string, nowSec: number, compact: boolean, nowMs: number, selected: string | undefined, hostCard: Card | undefined, scene: Scene): string {
  const parts: string[] = [officeRoomSvg()]
  const mode: SceneMode = OFFICE_MODES.includes(scene.mode) ? scene.mode : 'wander'
  if (mode === 'party') parts.push(partySvg())
  const stage = stageOrder(list)
  const n = stage.length
  const bubbles: string[] = []
  let top = ''
  const ring = `<ellipse cx="0" cy="0" rx="30" ry="8" fill="none" stroke="#ffd43b" stroke-width="3"><animate attributeName="stroke-opacity" values="1;.35;1" dur="1.2s" repeatCount="indefinite"/></ellipse>`
  const actOf: Partial<Record<SceneMode, Act>> = { dance: 'dance', party: 'dance', jump: 'jump', wave: 'wave', spin: 'spin' }

  // Main at the corner-office desk
  const [hx, hy] = hostPos('office')
  const hostLook: Look = { skin: '#f6cfa7', hair: '#d97757', shirt: '#d97757', pants: '#495057', style: 1, glasses: true }
  const hostAct: Act | undefined = actOf[mode] ?? (hostCard?.state === 'running' ? 'type' : 'stand')
  parts.push(`<g transform="translate(${hx} ${hy})">${selected === '__host__' ? ring : ''}${chairSvg()}${avatarSvg(hostLook, mode === 'nap' ? 'resting' : 'walking', 0.3, { stride: 0.55, bobH: 2, act: mode === 'nap' ? undefined : hostAct })}${deskSvg(hostCard?.state === 'running' ? 'running' : 'done', '#d97757', 3, hostCard ? { title: hostCard.bar, detail: '', text: hostCard.text } : undefined)}${nameTag('Main', '#d97757').replace('translate(0 14)', 'translate(0 -10)')}</g>`)
  const hostBubble = compact ? '' : hostCard ? cardBubbleSvg(hostCard, '#d97757', -10) : bubbleSvg(host, host ? '' : 'Coordinating…', '#d97757', -10)
  if (hostBubble) {
    const g = `<g transform="translate(${hx} ${hy})">${hostBubble}</g>`
    if (hostCard && !hostCard.compact) top = g
    else bubbles.push(g)
  }

  // workers, back row first so nearer desks overlap farther ones
  const seats = stage.map((m, i) => ({ m, i, pos: deskSlot(i, n) })).sort((a, b) => a.pos[1] - b.pos[1])
  let pills = 0
  for (const { m, i, pos } of seats) {
    const [x, y] = pos
    const l = lookFor(m.id)
    const phase = (hash(m.id) % 1000) / 1000
    const state: 'running' | 'done' | 'idle' = m.mood === 'walking' ? 'running' : m.mood === 'done' ? 'done' : 'idle'
    const sceneAct = actOf[mode]
    const act: Act | undefined = mode === 'nap' ? undefined : sceneAct ?? (state === 'running' ? 'type' : state === 'done' ? 'stand' : undefined)
    const face: Mii['mood'] = mode === 'nap' || (state === 'idle' && !sceneAct) ? 'resting' : state === 'done' ? 'done' : 'walking'
    const gait: Gait = { ...gaitFor(m.id), doneSec: 0, ...(act ? { act } : {}), ...(act === 'wave' ? { delay: i * 0.18 - nowSec } : {}) }
    parts.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${m.id === selected ? ring : ''}${chairSvg()}${avatarSvg(l, face, phase, gait)}${deskSvg(state, l.shirt, hash(m.id) % 97, m.screen)}${nameTag(m.name, l.shirt).replace('translate(0 14)', 'translate(0 -10)')}</g>`)
    if (compact) continue
    const isPill = !!(m.card && m.card.compact)
    const lift = isPill ? (pills++ % 2) * 18 : 0
    const bubble = m.card ? cardBubbleSvg(m.card, l.shirt, lift + 8) : bubbleSvg(m.mood === 'done' ? 'Finished!' : m.tool, m.label, l.shirt, lift + 8)
    const g = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${bubble}</g>`
    if (m.card && !m.card.compact) top = top + g
    else bubbles.push(g)
  }
  if (n === 0) {
    parts.push(`<text x="320" y="${FLOOR + 150}" text-anchor="middle" font-size="15" fill="#495057" font-family="ui-rounded,system-ui,sans-serif">The office is empty — subagents clock in when spawned.</text>`)
  }
  parts.push(...bubbles, top)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`
}

function sceneSvg(list: Mii[], host: string, nowSec: number, compact: boolean, nowMs: number = Date.now(), selected?: string, hostCard?: Card, scene?: Scene): string {
  if (scene && scene.view === 'office') return officeSceneSvg(list, host, nowSec, compact, nowMs, selected, hostCard, scene)
  const parts: string[] = [roomSvg()]
  // host (main agent) behind the desk
  const hostLook: Look = { skin: '#f6cfa7', hair: '#d97757', shirt: '#d97757', pants: '#495057', style: 1, glasses: true }
  if (selected === '__host__') parts.push(`<ellipse cx="${W / 2}" cy="${FLOOR + 18}" rx="26" ry="8" fill="none" stroke="#ffd43b" stroke-width="3"/>`)
  parts.push(`<g transform="translate(${W / 2} ${FLOOR + 18})">${avatarSvg(hostLook, 'resting', 0.3).replace(/<path d="M-9 -57[^>]*\/>/, '<g fill="#2b1d14"><circle cx="-6.5" cy="-57" r="2"/><circle cx="6.5" cy="-57" r="2"/></g>').replace(/<text[^]*?<\/text>/, '')}</g>`)
  parts.push(hostDesk())
  parts.push(`<g transform="translate(${W / 2} ${FLOOR + 18})">${nameTag('Main', '#d97757').replace('translate(0 14)', 'translate(0 44)')}</g>`)
  // Two layers: every body first, then every bubble, so no card hides a character.
  // A bubble's group repeats its body's placement and motion, so it tracks it exactly.
  const bodies: string[] = []
  const bubbles: string[] = []
  let top = ''
  const hostBubble = compact ? '' : hostCard ? cardBubbleSvg(hostCard, '#d97757', -6) : bubbleSvg(host, host ? '' : 'Coordinating…', '#d97757', -6)
  if (hostBubble) {
    const g = `<g transform="translate(${W / 2} ${FLOOR + 18})">${hostBubble}</g>`
    if (hostCard && !hostCard.compact) top = g
    else bubbles.push(g)
  }

  const sorted = [...list].sort((a, b) => a.startTime - b.startTime)
  const sc = scene && scene.mode !== 'wander' ? scene : undefined
  const stage = stageOrder(list)
  const epochMs = nowMs - nowSec * 1000
  if (sc && sc.mode === 'party') parts.push(partySvg())
  let pills = 0
  sorted.forEach((m, i) => {
    const l = lookFor(m.id)
    const phase = (hash(m.id) % 1000) / 1000
    const isPill = !!(m.card && m.card.compact)
    const lift = isPill ? (pills++ % 2) * 20 : m.card ? (i % 3) * 18 : (i % 3) * 26
    const doneSec = m.doneAt ? Math.max(0, (nowMs - m.doneAt) / 1000) : 0
    const si = stage.indexOf(m)
    const actOf: Partial<Record<SceneMode, Act>> = { dance: 'dance', party: 'dance', jump: 'jump', wave: 'wave', spin: 'spin', lineup: 'stand', huddle: 'cheer' }
    const act = sc ? actOf[sc.mode] : undefined
    const gait: Gait = { ...gaitFor(m.id), doneSec, ...(act ? { act } : {}), ...(act === 'wave' ? { delay: si * 0.18 - nowSec } : {}) }
    const ring = m.id === selected
      ? `<ellipse cx="0" cy="0" rx="24" ry="8" fill="none" stroke="#ffd43b" stroke-width="3"><animate attributeName="stroke-opacity" values="1;.35;1" dur="1.2s" repeatCount="indefinite"/></ellipse>`
      : ''
    // in a scene a finished agent joins in (keeping its green check unless it naps or congas)
    const faceMood: Mii['mood'] = !sc ? m.mood
      : sc.mode === 'nap' ? 'resting'
      : m.mood === 'done' && sc.mode !== 'conga' ? 'done'
      : 'walking'
    const avatar = ring + avatarSvg(l, faceMood, phase, gait)
    const tag = nameTag(m.name, l.shirt)
    const bubble = compact ? '' : m.card ? cardBubbleSvg(m.card, l.shirt, lift) : bubbleSvg(m.mood === 'done' ? 'Finished!' : m.tool, m.label, l.shirt, lift)
    let body: string
    let bub = ''
    if (sc) {
      const n = stage.length
      if (sc.mode === 'conga') {
        const d = 'M' + CONGA_PTS.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')
        const motion = `<animateMotion path="${d}" dur="${CONGA_S}s" begin="${(-(nowSec - si * congaGap(n) * CONGA_S)).toFixed(2)}s" repeatCount="indefinite" calcMode="paced"/>`
        body = `<g>${motion}${avatar}${tag}</g>`
        if (bubble) bub = `<g>${motion}${bubble}</g>`
      } else {
        const [tx, ty] = formationPos(sc.mode, si, n, m.id)
        const since = (nowMs - sc.at) / 1000
        let glide = ''
        if (since < GLIDE_S) {
          const [fx, fy] = modePos(sc.prev, m, si, n, (sc.at - epochMs) / 1000)
          glide = `<animateMotion path="M${(fx - tx).toFixed(1)} ${(fy - ty).toFixed(1)} L0 0" dur="${GLIDE_S}s" begin="${(-since).toFixed(2)}s" fill="freeze"/>`
        }
        body = `<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)})"><g>${glide}${avatar}${tag}</g></g>`
        if (bubble) bub = `<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)})"><g>${glide}${bubble}</g></g>`
      }
    } else if (m.mood === 'walking') {
      const { motion, hop } = walkAnim(m.id, nowSec)
      body = `<g>${motion}<g>${hop}${avatar}</g>${tag}</g>`
      if (bubble) bub = `<g>${motion}${bubble}</g>`
    } else if (m.mood === 'done') {
      const [x, y] = restSpot(m.id)
      const at = `${(WAVE_S - doneSec).toFixed(2)}s`
      const dx = (DOOR[0] - x).toFixed(1)
      const dy = (DOOR[1] - y).toFixed(1)
      body =
        `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g>` +
        `<animateMotion path="M0 0 L${dx} ${dy}" begin="${at}" dur="${EXIT_S}s" fill="freeze"/>` +
        `<animate attributeName="opacity" values="1;1;0" keyTimes="0;0.8;1" begin="${at}" dur="${EXIT_S}s" fill="freeze"/>` +
        `${avatar}${tag}</g></g>`
      if (bubble) bub = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g><set attributeName="opacity" to="0" begin="${at}" fill="freeze"/>${bubble}</g></g>`
    } else {
      const [x, y] = restSpot(m.id)
      body = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${avatar}${tag}</g>`
      if (bubble) bub = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${bubble}</g>`
    }
    bodies.push(body)
    if (!bub) return
    // the speaker's full card goes on top of every pill
    if (m.card && !m.card.compact && (sorted.length > 2 || m.id === selected)) top = top ? top + bub : bub
    else bubbles.push(bub)
  })
  parts.push(...bodies, ...bubbles, top)

  if (list.length === 0) {
    parts.push(
      `<text x="${W / 2}" y="${H - 40}" text-anchor="middle" font-size="15" fill="#8a7458" font-family="ui-rounded,system-ui,sans-serif">The room is quiet — subagents will wander in when spawned.</text>`,
    )
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`
}

