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

// ---------- more settings ----------

const SOFT = `<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity=".18"/></filter>`

function beachRoomSvg(): string {
  const waves = [0, 1, 2].map(k => `<path d="M-40 ${FLOOR - 52 + k * 18} q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#fff" stroke-opacity="${0.5 - k * 0.12}" stroke-width="2"><animateTransform attributeName="transform" type="translate" values="0 0;40 0" dur="${3 + k}s" repeatCount="indefinite"/></path>`).join('')
  const umbrella = (x: number, y: number, c: string) => `<g transform="translate(${x} ${y})"><path d="M0 0V-70" stroke="#adb5bd" stroke-width="3"/><path d="M-46 -62 Q0 -104 46 -62 Q34 -70 23 -62 Q12 -72 0 -62 Q-12 -72 -23 -62 Q-34 -70 -46 -62Z" fill="${c}"/><path d="M-23 -62 Q0 -100 0 -62 M23 -62 Q0 -100 0 -62" fill="#fff" opacity=".55"/><ellipse cx="6" cy="2" rx="34" ry="7" fill="#000" opacity=".1"/></g>`
  const palm = (x: number, flip: number) => `<g transform="translate(${x} ${FLOOR + 40}) scale(${flip} 1)"><path d="M0 0 Q-8 -70 10 -140" stroke="#8d6e4c" stroke-width="10" fill="none" stroke-linecap="round"/><g fill="#40c057"><path d="M10 -140 q-50 -10 -70 20 q35 -30 70 -20z"/><path d="M10 -140 q50 -12 70 18 q-35 -28 -70 -18z"/><path d="M10 -140 q-20 -40 -60 -36 q35 0 60 36z"/><path d="M10 -140 q30 -36 64 -24 q-36 -4 -64 24z"/></g><circle cx="6" cy="-132" r="5" fill="#8d6e4c"/><circle cx="15" cy="-134" r="5" fill="#8d6e4c"/></g>`
  return `
  <defs>
    <linearGradient id="bsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74c0fc"/><stop offset="1" stop-color="#d0ebff"/></linearGradient>
    <linearGradient id="bsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c7ed6"/><stop offset="1" stop-color="#4dabf7"/></linearGradient>
    <linearGradient id="bsand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe8b3"/><stop offset="1" stop-color="#f7d38a"/></linearGradient>
    ${SOFT}
  </defs>
  <rect width="${W}" height="${FLOOR - 80}" fill="url(#bsky)"/>
  <circle cx="660" cy="62" r="34" fill="#ffd43b"/><circle cx="660" cy="62" r="46" fill="#ffd43b" opacity=".25"><animate attributeName="r" values="44;52;44" dur="4s" repeatCount="indefinite"/></circle>
  <g fill="#fff" opacity=".9"><ellipse cx="120" cy="50" rx="34" ry="10"><animate attributeName="cx" values="80;260;80" dur="60s" repeatCount="indefinite"/></ellipse><ellipse cx="420" cy="34" rx="24" ry="8"><animate attributeName="cx" values="460;300;460" dur="70s" repeatCount="indefinite"/></ellipse></g>
  <g transform="translate(520 ${FLOOR - 96})"><path d="M0 8h40l-6 8h-28z" fill="#fff"/><path d="M18 8V-14l14 14z" fill="#ff6b6b"/><animateTransform attributeName="transform" type="translate" values="520 ${FLOOR - 96};540 ${FLOOR - 98};520 ${FLOOR - 96}" dur="9s" repeatCount="indefinite"/></g>
  <rect y="${FLOOR - 80}" width="${W}" height="90" fill="url(#bsea)"/>
  ${waves}
  <path d="M0 ${FLOOR + 6} Q200 ${FLOOR - 6} 400 ${FLOOR + 4} T800 ${FLOOR}V${H}H0Z" fill="url(#bsand)"/>
  <path d="M0 ${FLOOR + 6} Q200 ${FLOOR - 6} 400 ${FLOOR + 4} T800 ${FLOOR}" fill="none" stroke="#fff" stroke-width="5" stroke-opacity=".8"><animate attributeName="stroke-opacity" values=".8;.3;.8" dur="3s" repeatCount="indefinite"/></path>
  ${palm(40, 1)}${palm(760, -1)}
  ${umbrella(150, FLOOR + 120, '#ff6b6b')}${umbrella(640, FLOOR + 150, '#cc5de8')}
  <g transform="translate(560 ${FLOOR + 230})"><path d="M-14 0h28l-4 -12h-20z" fill="#ff922b"/><path d="M-10 -12l4 -10h12l4 10" fill="#ffd8a8"/></g>
  <circle cx="250" cy="${FLOOR + 230}" r="12" fill="#fff"/><path d="M238 ${FLOOR + 230}h24M250 ${FLOOR + 218}v24" stroke="#fa5252" stroke-width="3"/>`
}

function lifeguardSvg(): string {
  return `<g transform="translate(${W / 2} ${FLOOR + 40})"><path d="M-30 0L-20 -52M30 0L20 -52M-26 -20H26M-23 -36H23" stroke="#e9ecef" stroke-width="5"/><rect x="-28" y="-60" width="56" height="10" rx="2" fill="#fa5252"/><rect x="-24" y="-92" width="6" height="34" fill="#fa5252"/><rect x="18" y="-92" width="6" height="34" fill="#fa5252"/><rect x="-24" y="-92" width="48" height="6" fill="#fa5252"/></g>`
}

function campRoomSvg(): string {
  const stars = Array.from({ length: 40 }, (_, k) => `<circle cx="${(k * 89) % W}" cy="${8 + ((k * 47) % 140)}" r="${0.8 + (k % 3) * 0.5}" fill="#fff"><animate attributeName="opacity" values=".2;1;.2" dur="${1.6 + (k % 5) * 0.6}s" begin="${-(k % 7) * 0.4}s" repeatCount="indefinite"/></circle>`).join('')
  const pines = Array.from({ length: 14 }, (_, k) => { const x = k * 62 - 10, hgt = 70 + ((k * 31) % 50); return `<path d="M${x} ${FLOOR + 6} l${-24} 0 l24 ${-hgt} l24 ${hgt}z" fill="${k % 2 ? '#0b2b1f' : '#103a2a'}"/>` }).join('')
  const flies = Array.from({ length: 10 }, (_, k) => `<circle r="2" fill="#ffe066"><animateMotion path="M${60 + k * 70} ${FLOOR + 40 + (k % 3) * 40} q30 -30 60 0 t-20 30 t-40 -30" dur="${6 + k % 4}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;0" dur="${1.4 + (k % 3) * 0.5}s" repeatCount="indefinite"/></circle>`).join('')
  const [fx, fy] = CAMPFIRE
  return `
  <defs>
    <linearGradient id="nsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1026"/><stop offset="1" stop-color="#25335c"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
    ${SOFT}
  </defs>
  <rect width="${W}" height="${FLOOR + 10}" fill="url(#nsky)"/>
  ${stars}
  <circle cx="110" cy="60" r="24" fill="#fff9db"/><circle cx="120" cy="54" r="22" fill="#1a2242"/>
  ${pines}
  <rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="#2b3a22"/>
  <ellipse cx="${fx}" cy="${fy}" rx="300" ry="120" fill="url(#glow)"><animate attributeName="opacity" values=".85;1;.8;1;.85" dur="1.3s" repeatCount="indefinite"/></ellipse>
  <ellipse cx="${fx}" cy="${fy + 4}" rx="44" ry="12" fill="#1c1c1c" opacity=".5"/>
  ${flies}
  <g transform="translate(${W - 150} ${FLOOR + 40})"><path d="M0 30L40 -20L80 30Z" fill="#e8590c"/><path d="M40 -20V30" stroke="#c2410c" stroke-width="2"/><path d="M28 30L40 6L52 30Z" fill="#7c2d12"/></g>`
}

const CAMPFIRE: [number, number] = [W / 2, FLOOR + 150]

function fireSvg(): string {
  const [fx, fy] = CAMPFIRE
  const flame = (dx: number, h: number, c: string, d: number) => `<path d="M${dx - 12} 0 Q${dx - 14} ${-h * 0.5} ${dx} ${-h} Q${dx + 14} ${-h * 0.5} ${dx + 12} 0Z" fill="${c}"><animateTransform attributeName="transform" type="scale" values="1 1;1.08 .88;.94 1.1;1 1" dur="${d}s" repeatCount="indefinite" additive="sum"/></path>`
  const sparks = Array.from({ length: 6 }, (_, k) => `<circle r="1.6" fill="#ffd43b"><animateMotion path="M${-10 + k * 4} -20 q${k % 2 ? 10 : -10} -40 ${k % 2 ? -6 : 6} -90" dur="${1.4 + k * 0.3}s" begin="${-k * 0.3}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="${1.4 + k * 0.3}s" begin="${-k * 0.3}s" repeatCount="indefinite"/></circle>`).join('')
  return `<g transform="translate(${fx} ${fy})"><path d="M-30 4L30 -6M-30 -6L30 4" stroke="#6b4226" stroke-width="9" stroke-linecap="round"/>${flame(0, 58, '#ff6b00', 0.5)}${flame(-8, 40, '#ff922b', 0.42)}${flame(9, 44, '#ff922b', 0.47)}${flame(0, 30, '#ffd43b', 0.36)}${sparks}</g>`
}

function spaceRoomSvg(): string {
  const stars = Array.from({ length: 60 }, (_, k) => `<circle cx="${(k * 131) % W}" cy="${(k * 71) % H}" r="${0.6 + (k % 3) * 0.5}" fill="#fff" opacity="${0.3 + (k % 4) * 0.15}"/>`).join('')
  return `
  <defs>
    <radialGradient id="planet" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#74c0fc"/><stop offset=".6" stop-color="#1971c2"/><stop offset="1" stop-color="#0b2e59"/></radialGradient>
    <linearGradient id="hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ced4da"/><stop offset="1" stop-color="#adb5bd"/></linearGradient>
    <clipPath id="porthole"><rect width="340" height="170" rx="40"/></clipPath>
    ${SOFT}
  </defs>
  <rect width="${W}" height="${H}" fill="#070b1a"/>
  <g>${stars}<animateTransform attributeName="transform" type="translate" values="0 0;-40 0;0 0" dur="120s" repeatCount="indefinite"/></g>
  <rect width="${W}" height="${H}" fill="url(#hull)" opacity=".16"/>
  <!-- big window -->
  <g transform="translate(230 18)"><rect width="340" height="170" rx="40" fill="#0a1128" stroke="#dee2e6" stroke-width="10"/>
    <g clip-path="url(#porthole)"><circle cx="250" cy="200" r="150" fill="url(#planet)"/><path d="M110 170 q60 -30 120 -10 t110 -20" stroke="#69db7c" stroke-width="12" fill="none" opacity=".5" stroke-linecap="round"/>
    <circle cx="60" cy="50" r="10" fill="#e9ecef"/></g>
    <rect width="340" height="170" rx="40" fill="none" stroke="#dee2e6" stroke-width="10"/></g>
  <!-- floor panels + rails -->
  <rect y="${FLOOR + 60}" width="${W}" height="${H - FLOOR - 60}" fill="#343a40" opacity=".55"/>
  ${Array.from({ length: 8 }, (_, k) => `<rect x="${k * 100 + 4}" y="${FLOOR + 64}" width="92" height="${H - FLOOR - 68}" rx="6" fill="none" stroke="#495057"/>`).join('')}
  <!-- airlock -->
  <g transform="translate(26 ${FLOOR - 40})"><rect width="80" height="110" rx="14" fill="#495057" stroke="#868e96" stroke-width="4"/><circle cx="40" cy="50" r="22" fill="#212529" stroke="#868e96" stroke-width="3"/><rect x="8" y="94" width="64" height="8" rx="2" fill="#fcc419"/><circle cx="68" cy="14" r="4" fill="#fa5252"><animate attributeName="opacity" values="1;.2;1" dur="1.2s" repeatCount="indefinite"/></circle></g>
  <!-- blinking console lights -->
  ${Array.from({ length: 6 }, (_, k) => `<circle cx="${640 + k * 22}" cy="${FLOOR - 30}" r="4" fill="${['#51cf66', '#4dabf7', '#fcc419'][k % 3]}"><animate attributeName="opacity" values="1;.25;1" dur="${0.8 + k * 0.3}s" repeatCount="indefinite"/></circle>`).join('')}`
}

function consoleSvg(): string {
  return `<g transform="translate(${W / 2} ${FLOOR + 40})"><rect x="-80" y="-22" width="160" height="30" rx="8" fill="#495057" filter="url(#soft)"/><rect x="-70" y="-48" width="60" height="30" rx="4" fill="#0b7285"/><rect x="10" y="-48" width="60" height="30" rx="4" fill="#0b7285"/>${[-60, -40, -20, 20, 40, 60].map((x, k) => `<circle cx="${x}" cy="-8" r="3" fill="${['#51cf66', '#fcc419', '#fa5252'][k % 3]}"><animate attributeName="opacity" values="1;.3;1" dur="${0.7 + k * 0.2}s" repeatCount="indefinite"/></circle>`).join('')}<path d="M-64 -36h20M-64 -30h34M16 -36h40M16 -28h24" stroke="#99e9f2" stroke-width="2"/></g>`
}

// little accessories drawn over an avatar, positioned in its own coordinates
const HELMET = `<circle cx="0" cy="-58" r="23" fill="#a5d8ff" fill-opacity=".16" stroke="#e7f5ff" stroke-opacity=".8" stroke-width="2"/><path d="M-12 -74 q6 -6 14 -4" stroke="#fff" stroke-width="2.5" fill="none" opacity=".8" stroke-linecap="round"/>`
const SHADES = `<g><rect x="-12" y="-61" width="10" height="6" rx="2.5" fill="#212529"/><rect x="2" y="-61" width="10" height="6" rx="2.5" fill="#212529"/><path d="M-2 -58H2" stroke="#212529" stroke-width="1.5"/></g>`
const MUG = `<g transform="translate(12 -28)"><rect x="-4" y="-6" width="9" height="10" rx="2" fill="#fff" stroke="#ced4da"/><path d="M5 -3q4 0 3 4" stroke="#ced4da" fill="none"/><path d="M-1 -9q-2 -4 1 -7M3 -9q-2 -4 1 -7" stroke="#adb5bd" stroke-width="1.2" fill="none"><animate attributeName="opacity" values=".9;.2;.9" dur="1.8s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="1.8s" repeatCount="indefinite"/></path></g>`
const SLICE = `<g transform="translate(13 -30) rotate(15)"><path d="M0 -10L-7 8H7Z" fill="#ffd43b" stroke="#e8590c" stroke-width="1.5"/><circle cx="-1" cy="1" r="1.6" fill="#e03131"/><circle cx="2" cy="-3" r="1.4" fill="#e03131"/></g>`
const SWEAT = `<path d="M15 -70q3 5 0 7q-3 -2 0 -7z" fill="#74c0fc"><animateTransform attributeName="transform" type="translate" values="0 0;0 10" dur="1.1s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1.1s" repeatCount="indefinite"/></path>`
const TOWEL = (c: string) => `<rect x="-26" y="-6" width="52" height="16" rx="3" fill="${c}" opacity=".85"/><path d="M-26 -1h52M-26 5h52" stroke="#fff" stroke-opacity=".6"/>`

function pizzaTableSvg(x: number, y: number): string {
  const box = (dx: number, dy: number) => `<g transform="translate(${dx} ${dy})"><rect x="-18" y="-6" width="36" height="14" rx="2" fill="#f1d3a1" stroke="#c9a46a"/><circle cx="0" cy="1" r="9" fill="#ffd43b" stroke="#e8590c" stroke-width="2"/>${[-4, 3, 0].map((cx, k) => `<circle cx="${cx}" cy="${[-2, 2, 4][k]}" r="1.7" fill="#e03131"/>`).join('')}</g>`
  return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="10" rx="96" ry="18" fill="#000" opacity=".12"/><rect x="-90" y="-18" width="180" height="26" rx="6" fill="#ffffff" stroke="#dee2e6" stroke-width="2"/><rect x="-84" y="8" width="8" height="14" fill="#adb5bd"/><rect x="76" y="8" width="8" height="14" fill="#adb5bd"/>${box(-50, -6)}${box(0, -8)}${box(48, -5)}<rect x="66" y="-26" width="10" height="14" rx="2" fill="#4dabf7"/><rect x="-78" y="-24" width="10" height="12" rx="2" fill="#ff6b6b"/></g>`
}

function crunchSvg(hh: number = H): string {
  const papers = Array.from({ length: 6 }, (_, k) => `<rect width="14" height="18" rx="1" fill="#fff" stroke="#ced4da"><animateMotion path="M${-30} ${FLOOR - 40 + k * 40} q300 -${60 + k * 10} 860 ${30 + k * 12}" dur="${3 + k * 0.6}s" begin="${-k * 0.7}s" repeatCount="indefinite" rotate="auto"/></rect>`).join('')
  return `<rect width="${W}" height="${hh}" fill="#e03131" opacity=".08"><animate attributeName="opacity" values=".04;.22;.04" dur="1s" repeatCount="indefinite"/></rect>
  ${papers}
  <g transform="translate(${W / 2 - 110} 150)"><rect width="220" height="34" rx="8" fill="#e03131" filter="url(#soft)"><animate attributeName="fill" values="#e03131;#ff8787;#e03131" dur="1s" repeatCount="indefinite"/></rect><text x="110" y="23" text-anchor="middle" font-size="17" font-weight="800" fill="#fff" font-family="ui-rounded,system-ui,sans-serif">⚠ DEADLINE: 5 MIN</text></g>`
}

function partySvg(hh: number = H): string {
  const beams = ['#ff6b6b', '#4dabf7', '#ffd43b', '#51cf66', '#cc5de8']
    .map((c, i) => `<polygon points="400,40 ${300 + i * 30},${hh} ${380 + i * 30},${hh}" fill="${c}" opacity=".22"><animateTransform attributeName="transform" type="rotate" values="${-35 + i * 8} 400 40;${35 - i * 6} 400 40;${-35 + i * 8} 400 40" dur="${3 + i * 0.7}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".12;.36;.12" dur="${0.9 + i * 0.3}s" repeatCount="indefinite"/></polygon>`)
    .join('')
  const spots = ['#ff6b6b', '#4dabf7', '#ffd43b', '#cc5de8']
    .map((c, i) => `<ellipse cx="400" cy="${FLOOR + 160}" rx="46" ry="14" fill="${c}" opacity=".55"><animate attributeName="cx" values="${180 + i * 120};${620 - i * 90};${180 + i * 120}" dur="${4 + i}s" repeatCount="indefinite"/><animate attributeName="cy" values="${FLOOR + 110 + i * 25};${FLOOR + 230 - i * 20};${FLOOR + 110 + i * 25}" dur="${3 + i * 0.8}s" repeatCount="indefinite"/></ellipse>`)
    .join('')
  const facets = Array.from({ length: 10 }, (_, k) => `<rect x="${-14 + (k % 4) * 7}" y="${-14 + Math.floor(k / 4) * 9}" width="5" height="6" fill="#fff" opacity=".7"><animate attributeName="opacity" values=".2;.9;.2" dur="${0.6 + (k % 5) * 0.2}s" repeatCount="indefinite"/></rect>`).join('')
  const stars = Array.from({ length: 14 }, (_, k) => `<circle cx="${(k * 97) % W}" cy="${20 + ((k * 53) % 170)}" r="${1 + (k % 3) * 0.6}" fill="#fff"><animate attributeName="opacity" values=".1;.9;.1" dur="${1.2 + (k % 4) * 0.5}s" begin="${-(k % 5) * 0.3}s" repeatCount="indefinite"/></circle>`).join('')
  return `
  <rect width="${W}" height="${hh}" fill="#0c0b2e" opacity=".72"/>
  <rect y="${FLOOR}" width="${W}" height="${hh - FLOOR}" fill="#251a4f" opacity=".35"/>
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

type Gait = { stride: number; bobH: number; doneSec?: number; act?: Act; delay?: number; wear?: string }
type Act = 'dance' | 'jump' | 'wave' | 'spin' | 'stand' | 'cheer' | 'type' | 'crunch' | 'roast' | 'float' | 'point'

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
    } else if (act === 'crunch') {
      // deadline typing: twice as fast, a nervous jitter
      armA = rot(-14, -38, [-30, -14, -30], 0.11)
      armB = rot(14, -38, [14, 30, 14], 0.13)
      legA = ''
      legB = ''
      bobA = `<animateTransform attributeName="transform" type="translate" values="0 0;-0.6 -1;0.6 0;0 0" dur="0.18s" begin="${ph}s" repeatCount="indefinite"/>`
    } else if (act === 'roast') {
      // a marshmallow on a stick, held out to the fire, slowly turning
      armA = still(-14, -38, 0)
      armB = rot(14, -38, [-62, -56, -62], 2.4)
      legA = ''
      legB = ''
      bobA = `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0" dur="2.4s" begin="${ph}s" repeatCount="indefinite"/>`
    } else if (act === 'float') {
      // zero-G: arms drifting out, legs dangling, a slow tumble
      armA = rot(-14, -38, [40, 70, 40], 3.2)
      armB = rot(14, -38, [-70, -40, -70], 3.6)
      legA = rot(-5, -18, [10, -6, 10], 2.8)
      legB = rot(5, -18, [-8, 8, -8], 3.1)
      bobA = `<animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="4s" begin="${ph}s" repeatCount="indefinite"/>`
      body = `<animateTransform attributeName="transform" type="rotate" additive="sum" values="-8 0 -40;8 0 -40;-8 0 -40" dur="6s" begin="${ph}s" repeatCount="indefinite"/>`
    } else if (act === 'point') {
      // presenting: one arm up at the board
      armA = still(-14, -38, 10)
      armB = rot(14, -38, [-118, -104, -118], 1.6)
      legA = ''
      legB = ''
      bobA = `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1.5;0 0" dur="1.6s" begin="${ph}s" repeatCount="indefinite"/>`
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
      ${act === 'roast'
        ? `<g>${armB.replace('<animateTransform', '<animateTransform')}<rect x="11" y="-38" width="6" height="17" rx="3" fill="${l.shirt}"/><path d="M14 -22 L14 18" stroke="#8d5524" stroke-width="2" stroke-linecap="round"/><rect x="10" y="14" width="8" height="9" rx="3" fill="#fff8e7" stroke="#e8c48a"><animate attributeName="fill" values="#fff8e7;#f2c078;#fff8e7" dur="5s" repeatCount="indefinite"/></rect></g>`
        : `<rect x="11" y="-38" width="6" height="17" rx="3" fill="${l.shirt}">${armB}</rect>`}
      <rect x="-12" y="-42" width="24" height="26" rx="10" fill="${l.shirt}"/>
      <circle cx="0" cy="-58" r="17" fill="${l.skin}"/>
      <g>${sway}${hairSvg(l)}</g>
      ${eyes}
      <circle cx="-10" cy="-51" r="3" fill="#ff8a8a" opacity=".35"/>
      <circle cx="10" cy="-51" r="3" fill="#ff8a8a" opacity=".35"/>
      ${mouth}
      ${glasses}
      ${extra}
      ${g.wear ?? ''}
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

// In a crowd the text pills would pile up: each Mii shows a small activity badge instead.
const KIND_ICON: Record<string, string> = {
  thinking: '💭', read: '📖', readImage: '🖼', search: '🔍', write: '✏️', edit: '✏️', commands: '▶️', code: '⚙️',
  webSearch: '🌐', webFetch: '🌐', subagents: '👥', plan: '🗺', questions: '❓', tools: '🔧', done: '✅'
}
function badgeSvg(c: Card, accent: string, lift: number): string {
  const ic = KIND_ICON[c.kind ?? (c.state === 'running' ? 'thinking' : 'done')] ?? (c.state === 'running' ? '💭' : '✅')
  const cy = -94 - lift - 8
  const pulse = c.state === 'running'
    ? `<circle cx="0" cy="${cy}" r="12" fill="none" stroke="${accent}" stroke-width="2"><animate attributeName="r" values="11;15;11" dur="1.6s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".8;0;.8" dur="1.6s" repeatCount="indefinite"/></circle>`
    : ''
  return `${pulse}<g filter="url(#soft)"><circle cx="0" cy="${cy}" r="11" fill="#fff" stroke="${accent}" stroke-opacity=".7" stroke-width="1.5"/></g>`
    + `<text x="0" y="${cy + 4.5}" text-anchor="middle" font-size="12" font-family="'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif">${ic}</text>`
}

function cardBubbleSvg(c: Card, accent: string, lift: number, crowd = false): string {
  if (c.compact) return crowd ? badgeSvg(c, accent, lift) : pillSvg(c, accent, lift)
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

/** Where finished agents leave the room in each setting. */
function doorFor(view?: string): [number, number] {
  if (view === 'beach') return [W / 2 + 160, FLOOR - 4]
  if (view === 'campfire') return [W - 110, FLOOR + 72]
  if (view === 'space') return [66, FLOOR + 40]
  return DOOR
}

function miiPos(m: Mii, nowSec: number, nowMs: number, door: [number, number] = DOOR, from?: [number, number]): [number, number] {
  if (m.mood === 'walking' && !from) return walkPos(m.id, nowSec)
  const [x, y] = from ?? restSpot(m.id)
  if (m.mood === 'done' && m.doneAt) {
    const since = (nowMs - m.doneAt) / 1000 - WAVE_S
    if (since > 0) {
      const u = Math.min(1, since / EXIT_S)
      return [x + (door[0] - x) * u, y + (door[1] - y) * u]
    }
  }
  return [x, y]
}

// ---------- conducted scenes: where everyone stands ----------

const RUG: [number, number] = [W / 2, FLOOR + 160]
const GLIDE_S = 1.2
// past this many Miis, collapsed bubbles become icon badges
const CROWD = 6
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
  if (mode === 'camp' && n > 8) {
    // a big circle: a wide front arc, and the rest on the far side, either side of the boss
    const nf = Math.ceil(n * 0.6)
    const [cx, cy] = [CAMPFIRE[0], CAMPFIRE[1] + 4]
    if (i < nf) {
      const a = Math.PI / 2 + (nf === 1 ? 0 : (i / (nf - 1) - 0.5) * 2.7)
      return [cx + 300 * Math.cos(a), cy + 92 * Math.sin(a)]
    }
    const k = i - nf
    const nb = n - nf
    const nl = Math.ceil(nb / 2)
    const left = k < nl
    const m = left ? nl : nb - nl
    const j = left ? k : k - nl
    const off = 0.42 + (m === 1 ? 0.35 : (j / (m - 1)) * 0.7)
    const a = -Math.PI / 2 + (left ? -off : off)
    return [cx + 270 * Math.cos(a), cy + 80 * Math.sin(a)]
  }
  if (mode === 'camp') {
    // around the fire, filling from the front; Main keeps the back
    const rx = Math.min(250, 125 + 18 * n)
    const step = Math.min(0.62, (Math.PI * 2 - 1.5) / Math.max(1, n))
    const a = Math.PI / 2 + (i - (n - 1) / 2) * step
    return [CAMPFIRE[0] + rx * Math.cos(a), CAMPFIRE[1] + 4 + rx * 0.4 * Math.sin(a)]
  }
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

// ---------- the boss (Main) ----------

const BOSS_LOOK: Look = { skin: '#f6cfa7', hair: '#5a3825', shirt: '#2b3a55', pants: '#1f2937', style: 1, glasses: true }
// white collar, red tie, gold tie-pin
const BOSS_TIE = `<path d="M-6 -42 L0 -36 L6 -42Z" fill="#fff"/><path d="M-1.8 -38.5 L1.8 -38.5 L3.4 -26 L0 -21 L-3.4 -26Z" fill="#e03131"/><rect x="-3" y="-31" width="6" height="1.6" fill="#fcc419"/>`
const BOSS_GOLD = '#c99a06'
/** Scenes where the boss leaves their post to take part. */
const BOSS_AWAY: SceneMode[] = ['conga', 'huddle', 'lineup', 'wave']

/** The boss, a size up from everyone else. */
function bossSvg(mood: Mii['mood'], act: Act | undefined, over = ''): string {
  return `<g transform="scale(1.12)">${avatarSvg(BOSS_LOOK, mood, 0.3, { stride: 0.6, bobH: 2, ...(act ? { act } : {}), wear: BOSS_TIE })}${over}</g>`
}

function bossTag(dy = 14): string {
  return nameTag('★ Boss', BOSS_GOLD).replace('translate(0 14)', `translate(0 ${dy})`)
}

/** Where the boss is right now (feet), in any setting and scene: for drawing and for clicks. */
function bossPos(view: string | undefined, mode: SceneMode, nowSec: number, n: number): [number, number] {
  const tri = (period: number, a: number, b: number) => {
    const f = (((nowSec / period) % 1) + 1) % 1
    return f < 0.5 ? a + (b - a) * 2 * f : b - (b - a) * 2 * (f - 0.5)
  }
  if (view === 'office') {
    if (mode === 'coffee') return [598, FLOOR + 92]
    if (mode === 'pizza') return [PIZZA[0] - 172, PIZZA[1] + 8]
    if (mode === 'crunch') return [tri(12, 70, 560), OFFICE_Y0 + 26]
    return hostPos('office', mode)
  }
  if (mode === 'conga') return polyAt(CONGA_PTS, nowSec / CONGA_S + congaGap(n))
  if (mode === 'huddle') return [RUG[0], RUG[1] + 10]
  if (mode === 'lineup') return [tri(10, 150, 650), FLOOR + 228]
  if (mode === 'wave') return [RUG[0], FLOOR + 236]
  return hostPos(view)
}

/** Main's feet position in each view (and office scene). */
function hostPos(view?: string, mode?: SceneMode): [number, number] {
  if (view === 'office') return mode === 'standup' ? [352, FLOOR + 24] : [636, OFFICE_Y0 - 22]
  if (view === 'beach') return [W / 2, FLOOR - 12]
  if (view === 'campfire') return [W / 2, FLOOR + 62]
  return [W / 2, FLOOR + 18]
}

/** Where one Mii stands under a scene mode, ignoring transitions. */
function modePos(mode: SceneMode, m: Mii, i: number, n: number, nowSec: number, view?: string): [number, number] {
  if (mode === 'wander' && view === 'campfire') return formationPos('camp', i, n, m.id)
  if (mode === 'wander') return m.mood === 'walking' ? walkPos(m.id, nowSec) : restSpot(m.id)
  if (mode === 'conga') return congaPos(i, n, nowSec)
  return formationPos(mode, i, n, m.id)
}

/** The mode the lounge-style renderer acts on: the campfire's default is sitting round the fire. */
function effectiveMode(scene: Scene | undefined): SceneMode {
  const mode = scene?.mode ?? 'wander'
  return scene?.view === 'campfire' && mode === 'wander' ? 'camp' : mode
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
      const i = stage.indexOf(m)
      const n = stage.length
      const mode: SceneMode = OFFICE_MODES.includes(scene.mode) ? scene.mode : 'wander'
      const prev: SceneMode = OFFICE_MODES.includes(scene.prev) ? scene.prev : 'wander'
      const to = officePos(mode, i, n)
      const since = (nowMs - scene.at) / 1000
      const from = officePos(prev, i, n)
      const u = since < GLIDE_S ? Math.max(0, since / GLIDE_S) : 1
      out.push({ id: m.id, x: from[0] + (to[0] - from[0]) * u, y: from[1] + (to[1] - from[1]) * u })
      continue
    }
    const eff = effectiveMode(scene)
    if (eff === 'wander') {
      const [x, y] = miiPos(m, nowSec, nowMs, doorFor(scene?.view))
      out.push({ id: m.id, x, y })
      continue
    }
    const i = stage.indexOf(m)
    const n = stage.length
    if (eff === 'camp') {
      const [x, y] = miiPos(m, nowSec, nowMs, doorFor('campfire'), formationPos('camp', i, n, m.id))
      out.push({ id: m.id, x, y })
      continue
    }
    if (!scene) continue
    const target = modePos(scene.mode, m, i, n, nowSec)
    const since = (nowMs - scene.at) / 1000
    if (scene.mode !== 'conga' && since < GLIDE_S) {
      const from = modePos(scene.prev, m, i, n, (scene.at - epochMs) / 1000, scene.view)
      const u = Math.max(0, since / GLIDE_S)
      out.push({ id: m.id, x: from[0] + (target[0] - from[0]) * u, y: from[1] + (target[1] - from[1]) * u })
    } else out.push({ id: m.id, x: target[0], y: target[1] })
  }
  return out
}

// ---------- the office view ----------

const OFFICE_MODES: SceneMode[] = ['wander', 'coffee', 'standup', 'pizza', 'crunch', 'dance', 'party', 'jump', 'wave', 'spin', 'nap']
const OFFICE_STAND: SceneMode[] = ['coffee', 'standup', 'pizza']
const COOLER: [number, number] = [580, FLOOR + 6]
const PIZZA: [number, number] = [300, FLOOR + 175]

/** Where a worker stands for an office get-together (feet position). */
function officeStandPos(mode: SceneMode, i: number, n: number): [number, number] {
  if (mode === 'coffee') {
    const rx = Math.min(130, 60 + 10 * n)
    const a = Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2
    return [Math.min(575, 500 + rx * Math.cos(a) * 0.9), FLOOR + 92 + 40 * Math.sin(a)]
  }
  if (mode === 'pizza') {
    const a = -Math.PI / 2 + ((i + 0.5) / Math.max(1, n)) * Math.PI * 2
    return [PIZZA[0] + 138 * Math.cos(a), PIZZA[1] + 6 + 62 * Math.sin(a)]
  }
  // stand-up: an arc facing the whiteboard (two rows for a crowd)
  const perRow = n > 7 ? Math.ceil(n / 2) : n
  const row = Math.floor(i / perRow)
  const inRow = Math.min(perRow, n - row * perRow)
  const col = i - row * perRow
  const span = Math.min(440, 76 * inRow)
  const u = (col + 0.5) / inRow
  return [Math.max(70, Math.min(588, 455 - span / 2 + span * u)), FLOOR + 92 + 22 * Math.sin(Math.PI * u) + row * 64]
}

/** Where a worker is in the office under a mode, ignoring transitions. */
function officePos(mode: SceneMode, i: number, n: number): [number, number] {
  return OFFICE_STAND.includes(mode) ? officeStandPos(mode, i, n) : deskSlot(i, n)
}

const OFFICE_ROW = 140
const OFFICE_Y0 = FLOOR + 142

function officeCols(n: number): number {
  // never more than 3: a 4th column would squeeze the monitors into each other and the boss's office
  return n <= 2 ? Math.max(1, n) : n <= 4 ? 2 : 3
}

/** A worker's seat (feet position): rows back to front, the glass corner office kept clear. */
function deskSlot(i: number, n: number): [number, number] {
  const cols = officeCols(n)
  const row = Math.floor(i / cols)
  const inRow = Math.min(cols, n - row * cols)
  const col = i - row * cols
  const left = 36
  const right = 580
  const pitch = Math.min(270, (right - left) / cols)
  const span = pitch * inRow
  // the worker sits at the left of their desk; the monitor fills the right
  const x = left + (right - left - span) / 2 + pitch * col + Math.min(46, pitch * 0.22)
  return [x, OFFICE_Y0 + row * OFFICE_ROW]
}

/** The office canvas height: as tall as its rows need (never shorter than the other rooms). */
function officeHeight(n: number): number {
  const rows = Math.max(1, Math.ceil(Math.max(1, n) / officeCols(n)))
  return Math.max(H, OFFICE_Y0 + (rows - 1) * OFFICE_ROW + 40)
}

function officeRoomSvg(hh: number = H): string {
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
  <rect y="${FLOOR}" width="${W}" height="${hh - FLOOR}" fill="url(#ocarpet)"/>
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
    <rect width="186" height="${hh - FLOOR + 128}" fill="#cfe3f5" opacity=".35"/>
    <path d="M0 0V${hh - FLOOR + 128}" stroke="#9fb6cc" stroke-width="4"/>
    <path d="M0 0H186" stroke="#9fb6cc" stroke-width="4"/>
    <rect x="14" y="10" width="80" height="16" rx="3" fill="#fff" opacity=".9"/><text x="54" y="22" text-anchor="middle" font-size="9" font-weight="700" fill="#c99a06" font-family="ui-rounded,system-ui,sans-serif">★ BOSS</text>
  </g>
  <!-- water cooler + plant -->
  <g transform="translate(580 ${FLOOR + 6})"><rect x="-10" y="-6" width="20" height="40" rx="3" fill="#e9ecef"/><rect x="-8" y="-30" width="16" height="26" rx="6" fill="#74c0fc" opacity=".85"/></g>
  <g transform="translate(22 ${FLOOR + 30})"><path d="M-12 6h24l-4 24h-16z" fill="#868e96"/><g fill="#5fae6a"><ellipse cx="-8" cy="-10" rx="7" ry="18" transform="rotate(-20 -8 -10)"/><ellipse cx="8" cy="-10" rx="7" ry="18" transform="rotate(20 8 -10)"/><ellipse cx="0" cy="-16" rx="7" ry="20"/></g></g>`
}

/** Chair behind a seated worker. */
function chairSvg(): string {
  return `<rect x="-20" y="-66" width="40" height="44" rx="10" fill="#343a40"/><rect x="-3" y="-22" width="6" height="16" fill="#495057"/><ellipse cx="0" cy="-4" rx="18" ry="4" fill="#212529" opacity=".5"/>`
}

const MON_W = 136
const MON_H = 86

/** Desk, monitor and keyboard in front of a seated worker; the monitor shows what they're doing. */
function deskSvg(state: 'running' | 'done' | 'idle', accent: string, seed: number, sc?: Screen, name?: string): string {
  const mono = 'font-family="ui-monospace,SFMono-Regular,Menlo,monospace"'
  const sans = 'font-family="ui-rounded,-apple-system,system-ui,sans-serif"'
  const head = (bg: string, label: string) =>
    `<rect width="${MON_W}" height="15" fill="${bg}"/>` +
    `<text x="5" y="11" font-size="9" font-weight="800" ${sans} fill="#fff">${esc(clip(name ?? '', 12))}</text>` +
    `<text x="${MON_W - 5}" y="11" text-anchor="end" font-size="8.5" font-weight="600" ${sans} fill="#fff" opacity=".95">${esc(label)}</text>`
  const foot = (fill: string) => sc?.stats ? `<text x="5" y="${MON_H - 4}" font-size="7.5" ${sans} fill="${fill}">${esc(clip(sc.stats, 34))}</text>` : ''
  let screen: string
  if (state === 'running') {
    const lines = Array.from({ length: 10 }, (_, k) => `<rect x="${6 + ((k * 7 + seed) % 14)}" y="${20 + k * 7}" width="${20 + ((k * 13 + seed) % 50)}" height="2" rx="1" fill="${['#69db7c', '#74c0fc', '#ffd43b', '#e599f7', '#ffffff'][(k + seed) % 5]}" opacity=".1"/>`).join('')
    const scroll = `<g>${lines}${lines.replace(/y="(\d+)"/g, (_m, y) => `y="${Number(y) + 70}"`)}<animateTransform attributeName="transform" type="translate" values="0 0;0 -70" dur="${4 + (seed % 5) * 0.4}s" repeatCount="indefinite"/></g>`
    const title = clip(sc?.title || 'Working', 22)
    const detail = clip(sc?.detail || '', 21)
    const text = sc?.text ? wrap(sc.text, 27, 3) : []
    screen = `<rect width="${MON_W}" height="${MON_H}" rx="3" fill="#121821"/>
      <g clip-path="url(#oscreen)">${scroll}
        ${head(accent, '● ' + title)}
        <rect x="3" y="19" width="${MON_W - 6}" height="14" rx="2" fill="#0b2b1a" opacity=".9"/>
        <text x="7" y="29.5" font-size="9" ${mono} fill="#8ce99a">$ ${esc(detail)}<tspan>▍<animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite"/></tspan></text>
        ${text.map((s, k) => `<text x="5" y="${45 + k * 10.5}" font-size="8.5" ${sans} fill="#e9ecef">${esc(s)}</text>`).join('')}
        ${foot('#868e96')}
      </g>`
  } else if (state === 'done') {
    const title = clip(sc?.title || 'Finished', 22)
    const text = sc?.text ? wrap(sc.text, 27, 4) : []
    screen = `<rect width="${MON_W}" height="${MON_H}" rx="3" fill="#ebfbee"/>
      <g clip-path="url(#oscreen)">
        ${head('#2f9e44', '✓ Done')}
        <text x="5" y="28" font-size="8.5" font-weight="700" ${sans} fill="#2b8a3e">${esc(title)}</text>
        ${text.map((s, k) => `<text x="5" y="${40 + k * 10.5}" font-size="8.5" ${sans} fill="#2b8a3e">${esc(s)}</text>`).join('')}
        ${foot('#2b8a3e')}
      </g>`
  } else {
    const text = sc?.text ? wrap(sc.text, 27, 2) : []
    screen = `<rect width="${MON_W}" height="${MON_H}" rx="3" fill="#1f2024"/>
      <g clip-path="url(#oscreen)">
        ${head('#495057', 'Waiting')}
        <circle cx="${MON_W / 2}" cy="50" r="7" fill="${accent}" opacity=".5"><animate attributeName="cx" values="12;${MON_W - 12};12" dur="9s" repeatCount="indefinite"/><animate attributeName="cy" values="24;${MON_H - 10};24" dur="5.3s" repeatCount="indefinite"/></circle>
        ${text.map((s, k) => `<text x="5" y="${30 + k * 10.5}" font-size="8.5" ${sans} fill="#868e96">${esc(s)}</text>`).join('')}
      </g>`
  }
  // the worker sits at x=0; the desk runs right under the monitor
  const mx = 24
  return `
    <rect x="-46" y="-34" width="${mx + MON_W + 54}" height="10" rx="3" fill="#c49466"/>
    <rect x="-42" y="-24" width="${mx + MON_W + 46}" height="26" rx="2" fill="#a87a4f"/>
    <rect x="-36" y="-20" width="${mx + MON_W + 34}" height="2" fill="#8c623d" opacity=".6"/>
    <g transform="translate(${mx} -${MON_H + 48})"><rect x="-3.5" y="-3.5" width="${MON_W + 7}" height="${MON_H + 7}" rx="5" fill="#2f3542"/>${screen}<rect x="${MON_W / 2 - 4}" y="${MON_H + 3}" width="8" height="10" fill="#2f3542"/><rect x="${MON_W / 2 - 16}" y="${MON_H + 11}" width="32" height="4" rx="2" fill="#2f3542"/></g>
    <rect x="-18" y="-37" width="34" height="5" rx="1.5" fill="#dee2e6"/>
    <circle cx="-34" cy="-38" r="5" fill="#fff" stroke="#ced4da"/><path d="M-29 -39q4 0 3 3" stroke="#ced4da" fill="none"/>`
}

function restSpot(id: string): [number, number] {
  const r = rng(hash(id + ':rest'))
  return [130 + r() * 540, FLOOR + 95 + r() * 160]
}

function officeSceneSvg(list: Mii[], host: string, nowSec: number, compact: boolean, nowMs: number, selected: string | undefined, hostCard: Card | undefined, scene: Scene): string {
  const hh = officeHeight(list.length)
  const parts: string[] = [officeRoomSvg(hh)]
  const mode: SceneMode = OFFICE_MODES.includes(scene.mode) ? scene.mode : 'wander'
  const prev: SceneMode = OFFICE_MODES.includes(scene.prev) ? scene.prev : 'wander'
  const standing = OFFICE_STAND.includes(mode)
  const since = (nowMs - scene.at) / 1000
  if (mode === 'party') parts.push(partySvg(hh))
  const stage = stageOrder(list)
  const n = stage.length
  const bubbles: string[] = []
  let top = ''
  const ring = `<ellipse cx="0" cy="0" rx="30" ry="8" fill="none" stroke="#ffd43b" stroke-width="3"><animate attributeName="stroke-opacity" values="1;.35;1" dur="1.2s" repeatCount="indefinite"/></ellipse>`
  const actOf: Partial<Record<SceneMode, Act>> = { dance: 'dance', party: 'dance', jump: 'jump', wave: 'wave', spin: 'spin' }
  const glideFrom = (to: [number, number], from: [number, number]) =>
    since < GLIDE_S && (from[0] !== to[0] || from[1] !== to[1])
      ? `<animateMotion path="M${(from[0] - to[0]).toFixed(1)} ${(from[1] - to[1]).toFixed(1)} L0 0" dur="${GLIDE_S}s" begin="${(-since).toFixed(2)}s" fill="freeze"/>`
      : ''
  const prop = mode === 'coffee' ? MUG : mode === 'pizza' ? SLICE : ''

  // The boss (Main): at the corner-office desk; presenting at the stand-up, at the cooler for coffee,
  // at the head of the pizza table, or pacing the aisle at crunch time.
  const deskPos = hostPos('office')
  const [hx, hy] = bossPos('office', mode, nowSec, n)
  const hostScreen = hostCard ? { title: hostCard.bar, detail: '', text: hostCard.text } : undefined
  const hostDeskState = hostCard?.state === 'running' ? 'running' : 'done'
  const bossUp = mode === 'standup' || mode === 'coffee' || mode === 'pizza' || mode === 'crunch'
  const bossRing = selected === '__host__' ? ring : ''
  const pacing = mode === 'crunch'
    ? `<animateMotion path="M70 ${OFFICE_Y0 + 26} L560 ${OFFICE_Y0 + 26} L70 ${OFFICE_Y0 + 26}" dur="12s" begin="${(-nowSec).toFixed(2)}s" repeatCount="indefinite"/>`
    : ''
  const bossGlide = !pacing && (bossUp || OFFICE_STAND.includes(prev)) ? glideFrom([hx, hy], bossPos('office', prev === 'crunch' ? 'wander' : prev, nowSec, n)) : ''
  const placeBoss = (inner: string) => pacing ? `<g>${pacing}${inner}</g>` : `<g transform="translate(${hx.toFixed(1)} ${hy.toFixed(1)})"><g>${bossGlide}${inner}</g></g>`
  let bossStanding = ''
  if (bossUp) {
    parts.push(`<g transform="translate(${deskPos[0]} ${deskPos[1]})">${chairSvg()}${deskSvg(hostDeskState, BOSS_GOLD, 3, hostScreen, 'Boss')}</g>`)
    const act: Act = mode === 'coffee' || mode === 'pizza' ? 'stand' : 'point'
    const hold = mode === 'coffee' ? MUG : mode === 'pizza' ? SLICE : ''
    bossStanding = placeBoss(bossRing + bossSvg('walking', act, hold) + bossTag(18))
  } else {
    const hostAct: Act | undefined = mode === 'nap' ? undefined : actOf[mode] ?? (hostCard?.state === 'running' ? 'type' : 'stand')
    parts.push(`<g transform="translate(${hx} ${hy})">${bossRing}${chairSvg()}${bossSvg(mode === 'nap' ? 'resting' : 'walking', hostAct)}${deskSvg(hostDeskState, BOSS_GOLD, 3, hostScreen, 'Boss')}${bossTag(-10)}</g>`)
  }
  const hostBubble = compact || !hostCard || hostCard.compact ? '' : cardBubbleSvg(hostCard, BOSS_GOLD, bossUp ? 6 : -10)
  if (hostBubble) top = placeBoss(hostBubble)

  // desks, back row first so nearer desks overlap farther ones
  const seats = stage.map((m, i) => ({ m, i, pos: deskSlot(i, n) })).sort((a, b) => a.pos[1] - b.pos[1])
  const people: { y: number; svg: string }[] = []
  for (const { m, i, pos } of seats) {
    const [dx, dy] = pos
    const l = lookFor(m.id)
    const phase = (hash(m.id) % 1000) / 1000
    const state: 'running' | 'done' | 'idle' = m.mood === 'walking' ? 'running' : m.mood === 'done' ? 'done' : 'idle'
    const sceneAct = actOf[mode]
    const act: Act | undefined = mode === 'nap' ? undefined
      : standing ? 'stand'
      : sceneAct ?? (state === 'running' ? (mode === 'crunch' ? 'crunch' : 'type') : state === 'done' ? 'stand' : mode === 'crunch' ? 'crunch' : undefined)
    const face: Mii['mood'] = mode === 'nap' || (state === 'idle' && !sceneAct && !standing && mode !== 'crunch') ? 'resting' : state === 'done' ? 'done' : 'walking'
    const gait: Gait = { ...gaitFor(m.id), doneSec: 0, ...(act ? { act } : {}), ...(act === 'wave' ? { delay: i * 0.18 - nowSec } : {}) }
    const tagSeat = nameTag(m.name, l.shirt).replace('translate(0 14)', 'translate(0 -10)')
    const avatar = avatarSvg(l, face, phase, gait) + (mode === 'crunch' && state !== 'done' ? SWEAT : '') + prop
    const sel = m.id === selected ? ring : ''
    const to = officePos(mode, i, n)
    const glide = glideFrom(to, officePos(prev, i, n))
    if (standing) {
      // the desk stays, its monitor still showing the work; the worker stands elsewhere
      parts.push(`<g transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)})">${chairSvg()}${deskSvg(state, l.shirt, hash(m.id) % 97, m.screen, m.name)}</g>`)
      people.push({ y: to[1], svg: `<g transform="translate(${to[0].toFixed(1)} ${to[1].toFixed(1)})"><g>${glide}${sel}${avatar}${nameTag(m.name, l.shirt)}</g></g>` })
    } else {
      parts.push(`<g transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)})"><g>${glide}${sel}${chairSvg()}${avatar}</g>${deskSvg(state, l.shirt, hash(m.id) % 97, m.screen, m.name)}${tagSeat}</g>`)
    }
    if (compact || !m.card || m.card.compact) continue
    const bubble = cardBubbleSvg(m.card, l.shirt, standing ? 0 : 8)
    const g = `<g transform="translate(${to[0].toFixed(1)} ${to[1].toFixed(1)})"><g>${glide}${bubble}</g></g>`
    if (m.card && !m.card.compact) top = top + g
    else bubbles.push(g)
  }
  if (standing) {
    if (mode === 'pizza') people.push({ y: PIZZA[1], svg: pizzaTableSvg(PIZZA[0], PIZZA[1]) })
    if (bossStanding && mode !== 'crunch') people.push({ y: hy, svg: bossStanding })
    people.sort((a, b) => a.y - b.y)
    parts.push(...people.map(p => p.svg))
  }
  if (mode === 'crunch') parts.push(bossStanding, crunchSvg(hh))
  if (n === 0) {
    parts.push(`<text x="320" y="${FLOOR + 150}" text-anchor="middle" font-size="15" fill="#495057" font-family="ui-rounded,system-ui,sans-serif">The office is empty — subagents clock in when spawned.</text>`)
  }
  parts.push(...bubbles, top)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${hh}" width="${W}" height="${hh}">${parts.join('')}</svg>`
}

function sceneSvg(list: Mii[], host: string, nowSec: number, compact: boolean, nowMs: number = Date.now(), selected?: string, hostCard?: Card, scene?: Scene): string {
  if (scene && scene.view === 'office') return officeSceneSvg(list, host, nowSec, compact, nowMs, selected, hostCard, scene)
  const view = scene?.view ?? 'lounge'
  const eff = effectiveMode(scene)
  const door = doorFor(view)
  const extra = view === 'space' ? HELMET : view === 'beach' ? SHADES : ''
  const parts: string[] = [view === 'beach' ? beachRoomSvg() : view === 'campfire' ? campRoomSvg() : view === 'space' ? spaceRoomSvg() : roomSvg()]

  // The boss (Main): at their post — the desk (lounge), the lifeguard tower (beach), the fireside (campfire),
  // mission control (space) — or, for conga/huddle/line-up/wave, out on the floor running the show.
  const n = list.length
  const away = BOSS_AWAY.includes(eff)
  const [hx, hy] = hostPos(view)
  const [bx, by] = bossPos(view, eff, nowSec, n)
  const working = hostCard?.state === 'running'
  const bossAct: Act | undefined =
    eff === 'nap' ? undefined
    : eff === 'dance' || eff === 'party' ? 'dance'
    : eff === 'jump' ? 'jump'
    : eff === 'spin' ? 'spin'
    : eff === 'huddle' ? 'cheer'
    : eff === 'wave' || eff === 'lineup' ? 'point'
    : eff === 'conga' ? undefined
    : view === 'campfire' ? 'point'
    : working && (view === 'lounge' || view === 'space') ? 'type'
    : 'stand'
  const bossMood: Mii['mood'] = eff === 'nap' ? 'resting' : 'walking'
  const gear = view === 'space' ? HELMET : view === 'beach' ? SHADES : ''
  const bossRing = selected === '__host__' ? `<ellipse cx="0" cy="0" rx="28" ry="9" fill="none" stroke="#ffd43b" stroke-width="3"><animate attributeName="stroke-opacity" values="1;.35;1" dur="1.2s" repeatCount="indefinite"/></ellipse>` : ''
  // a moving boss (conga leader, line inspector) shares one motion with their bubble
  let bossMotion = ''
  if (eff === 'conga') {
    const d = 'M' + CONGA_PTS.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')
    bossMotion = `<animateMotion path="${d}" dur="${CONGA_S}s" begin="${(-(nowSec + congaGap(n) * CONGA_S)).toFixed(2)}s" repeatCount="indefinite" calcMode="paced"/>`
  } else if (eff === 'lineup') {
    bossMotion = `<animateMotion path="M150 ${FLOOR + 228} L650 ${FLOOR + 228} L150 ${FLOOR + 228}" dur="10s" begin="${(-nowSec).toFixed(2)}s" repeatCount="indefinite"/>`
  }
  const place = (inner: string) => bossMotion ? `<g>${bossMotion}${inner}</g>` : `<g transform="translate(${bx.toFixed(1)} ${by.toFixed(1)})">${inner}</g>`
  const boss = bossSvg(bossMood, bossAct, gear)
  const hostBody: { y: number; svg: string }[] = []
  const tagAt = view === 'beach' && !away ? -112 : view === 'space' || (view === 'lounge' && !away) ? 44 : 14
  if (!away) {
    if (view === 'beach') parts.push(lifeguardSvg(), place(bossRing + boss + bossTag(tagAt)))
    else if (view === 'campfire') hostBody.push({ y: hy, svg: place(bossRing + boss + bossTag(tagAt)) })
    else if (view === 'space') parts.push(place(bossRing + boss), consoleSvg(), place(bossTag(tagAt)))
    else parts.push(place(bossRing + boss), hostDesk(), place(bossTag(tagAt)))
  } else {
    // the post stands empty while the boss is out on the floor
    if (view === 'beach') parts.push(lifeguardSvg())
    else if (view === 'space') parts.push(consoleSvg())
    else if (view === 'lounge') parts.push(hostDesk())
    hostBody.push({ y: bossMotion ? 0 : by, svg: place(bossRing + boss + bossTag(14)) })
  }
  void hx
  // Two layers: every body first, then every bubble, so no card hides a character.
  // A bubble's group repeats its body's placement and motion, so it tracks it exactly.
  const bodies: { y: number; svg: string }[] = [...hostBody]
  if (view === 'campfire') bodies.push({ y: CAMPFIRE[1], svg: fireSvg() })
  const bubbles: string[] = []
  let top = ''
  const hostLift = view === 'beach' && !away ? 26 : 4
  const hostBubble = compact ? '' : hostCard ? cardBubbleSvg(hostCard, BOSS_GOLD, hostLift) : bubbleSvg(host, host ? '' : 'Coordinating…', BOSS_GOLD, hostLift)
  if (hostBubble) {
    const g = place(hostBubble)
    if (hostCard && !hostCard.compact) top = g
    else bubbles.push(g)
  }

  const sorted = [...list].sort((a, b) => a.startTime - b.startTime)
  const sc = scene && eff !== 'wander' ? { ...scene, mode: eff } : undefined
  const stage = stageOrder(list)
  const epochMs = nowMs - nowSec * 1000
  if (sc && sc.mode === 'party') parts.push(partySvg())
  let pills = 0
  const crowd = list.length > CROWD
  sorted.forEach((m, i) => {
    const l = lookFor(m.id)
    const phase = (hash(m.id) % 1000) / 1000
    const isPill = !!(m.card && m.card.compact)
    const lift = isPill ? (pills++ % 2) * (crowd ? 10 : 20) : m.card ? (i % 3) * 18 : (i % 3) * 26
    const doneSec = m.doneAt ? Math.max(0, (nowMs - m.doneAt) / 1000) : 0
    const si = stage.indexOf(m)
    const actOf: Partial<Record<SceneMode, Act>> = { dance: 'dance', party: 'dance', jump: 'jump', wave: 'wave', spin: 'spin', lineup: 'stand', huddle: 'cheer' }
    let act = sc ? actOf[sc.mode] : undefined
    if (sc && sc.mode === 'camp') act = m.mood === 'walking' ? 'roast' : m.mood === 'done' ? 'stand' : undefined
    if (!sc && view === 'space' && m.mood !== 'done') act = 'float'
    const gait: Gait = { ...gaitFor(m.id), doneSec, ...(act ? { act } : {}), ...(act === 'wave' ? { delay: si * 0.18 - nowSec } : {}) }
    const ring = m.id === selected
      ? `<ellipse cx="0" cy="0" rx="24" ry="8" fill="none" stroke="#ffd43b" stroke-width="3"><animate attributeName="stroke-opacity" values="1;.35;1" dur="1.2s" repeatCount="indefinite"/></ellipse>`
      : ''
    // in a scene a finished agent joins in (keeping its green check unless it naps or congas)
    const faceMood: Mii['mood'] = !sc ? m.mood
      : sc.mode === 'nap' ? 'resting'
      : sc.mode === 'camp' ? m.mood
      : m.mood === 'done' && sc.mode !== 'conga' ? 'done'
      : 'walking'
    const towel = view === 'beach' && m.mood === 'resting' && !sc ? TOWEL(l.shirt) : ''
    const avatar = ring + towel + avatarSvg(l, faceMood, phase, gait) + extra
    const tag = nameTag(m.name, l.shirt)
    const bubble = compact ? '' : m.card ? cardBubbleSvg(m.card, l.shirt, lift, crowd) : bubbleSvg(m.mood === 'done' ? 'Finished!' : m.tool, m.label, l.shirt, lift)
    const exitFrom = (x: number, y: number) => {
      const at = `${(WAVE_S - doneSec).toFixed(2)}s`
      return {
        motion: `<animateMotion path="M0 0 L${(door[0] - x).toFixed(1)} ${(door[1] - y).toFixed(1)}" begin="${at}" dur="${EXIT_S}s" fill="freeze"/><animate attributeName="opacity" values="1;1;0" keyTimes="0;0.8;1" begin="${at}" dur="${EXIT_S}s" fill="freeze"/>`,
        hide: `<set attributeName="opacity" to="0" begin="${at}" fill="freeze"/>`,
      }
    }
    let body: { y: number; svg: string }
    let bub = ''
    if (sc) {
      const n = stage.length
      if (sc.mode === 'conga') {
        const d = 'M' + CONGA_PTS.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')
        const motion = `<animateMotion path="${d}" dur="${CONGA_S}s" begin="${(-(nowSec - si * congaGap(n) * CONGA_S)).toFixed(2)}s" repeatCount="indefinite" calcMode="paced"/>`
        body = { y: 0, svg: `<g>${motion}${avatar}${tag}</g>` }
        if (bubble) bub = `<g>${motion}${bubble}</g>`
      } else {
        const [tx, ty] = formationPos(sc.mode, si, n, m.id)
        const since = (nowMs - sc.at) / 1000
        let glide = ''
        if (since < GLIDE_S && sc.at > 0) {
          const [fx, fy] = modePos(sc.prev, m, si, n, (sc.at - epochMs) / 1000, view)
          glide = `<animateMotion path="M${(fx - tx).toFixed(1)} ${(fy - ty).toFixed(1)} L0 0" dur="${GLIDE_S}s" begin="${(-since).toFixed(2)}s" fill="freeze"/>`
        }
        // round the campfire, finished agents still head off to their tent
        const leave = sc.mode === 'camp' && m.mood === 'done' ? exitFrom(tx, ty) : null
        body = { y: ty, svg: `<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)})"><g>${glide}${leave ? leave.motion : ''}${avatar}${tag}</g></g>` }
        if (bubble) bub = `<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)})"><g>${glide}${leave ? leave.hide : ''}${bubble}</g></g>`
      }
    } else if (m.mood === 'walking') {
      const { motion, hop } = walkAnim(m.id, nowSec)
      body = { y: 0, svg: `<g>${motion}<g>${hop}${avatar}</g>${tag}</g>` }
      if (bubble) bub = `<g>${motion}${bubble}</g>`
    } else if (m.mood === 'done') {
      const [x, y] = restSpot(m.id)
      const leave = exitFrom(x, y)
      body = { y, svg: `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g>${leave.motion}${avatar}${tag}</g></g>` }
      if (bubble) bub = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g>${leave.hide}${bubble}</g></g>`
    } else {
      const [x, y] = restSpot(m.id)
      body = { y, svg: `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${avatar}${tag}</g>` }
      if (bubble) bub = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${bubble}</g>`
    }
    bodies.push(body)
    if (!bub) return
    // the speaker's full card goes on top of every pill
    if (m.card && !m.card.compact && (sorted.length > 2 || m.id === selected)) top = top ? top + bub : bub
    else bubbles.push(bub)
  })
  // depth: anything nearer the viewer (larger y) draws later; moving walkers draw first
  bodies.sort((a, b) => a.y - b.y)
  parts.push(...bodies.map(b => b.svg), ...bubbles, top)

  if (list.length === 0) {
    const msg = view === 'beach' ? 'The beach is empty — subagents will stroll in when spawned.'
      : view === 'campfire' ? 'The fire is crackling — subagents will gather when spawned.'
      : view === 'space' ? 'The station is quiet — subagents will dock when spawned.'
      : 'The room is quiet — subagents will wander in when spawned.'
    parts.push(`<text x="${W / 2}" y="${H - 40}" text-anchor="middle" font-size="15" fill="${view === 'campfire' || view === 'space' ? '#e9ecef' : '#8a7458'}" font-family="ui-rounded,system-ui,sans-serif">${msg}</text>`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`
}
