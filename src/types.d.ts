/** Shapes shared by the scene and the panel. */
export type Mii = {
  id: string
  name: string
  type: string
  /** walking | resting | done */
  mood: 'walking' | 'resting' | 'done'
  label: string
  tool: string
  startTime: number
  /** when it was first seen finished (ms since epoch) */
  doneAt?: number
  card?: Card
  /** what this agent's office monitor shows */
  screen?: Screen
}

/** A Tasks-pane style node card, drawn as the bubble when present. */
export type Card = {
  /** badge row, e.g. ['Subagent', 'Continuable'] or ['Main agent'] */
  badges: string[]
  title: string
  text: string
  /** running | idle | done | error */
  state: 'running' | 'idle' | 'done' | 'error'
  /** the status bar: state word and/or activity line, already composed */
  bar: string
  /** draw only the status bar as a slim pill (a crowded room's non-speakers) */
  compact?: boolean
  /** activity kind (read, write, commands…) or 'done', for the tiny crowd badge */
  kind?: string
}

/** A scene the user conducts from the button bar. */
export type SceneMode =
  | 'wander' | 'dance' | 'party' | 'lineup' | 'jump' | 'wave' | 'conga' | 'huddle' | 'spin' | 'nap'
  // office scenes
  | 'coffee' | 'standup' | 'pizza' | 'crunch'
  // internal: the campfire's default ring
  | 'camp'
export type SceneView = 'lounge' | 'office' | 'beach' | 'campfire' | 'space'
export type Scene = { mode: SceneMode; prev: SceneMode; at: number; view?: SceneView }

/** An office monitor's content: the activity, its command/file/query, the latest message. */
export type Screen = { title: string; detail: string; text: string; stats?: string }

export type Doing = { tool: string; at: number }
