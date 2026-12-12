# Mii Hangout · Opus — a DeepSeek Harness (DSH) plugin

A sidebar panel for DeepSeek Harness that turns a conversation's
subagents into little animated characters, so you can watch your agents work.

## What it does

- **Five settings**, picked from the top row:
  - 🛋 **Lounge**: subagents wander the rug while Main works at the desk.
  - 🏢 **Office**: each subagent works at a desk with a large monitor. The monitor shows its name
    and live activity, the exact command, file or query, its latest message, its time on task and
    its tool-call count. Click a monitor to open that worker's chat. The office grows taller as more
    agents arrive.
  - 🏖 **Beach**: sunglasses, waves, umbrellas and towels, with Main in the lifeguard tower.
    Finished agents walk into the sea.
  - 🔥 **Campfire**: everyone sits round a crackling fire toasting marshmallows under the stars,
    while Main tells the story. Finished agents head to their tent.
  - 🚀 **Space**: helmet-wearing agents float in zero-G past a planet window, with Main at
    mission control. Finished agents leave by the airlock.
- **Main is the boss** in every setting and scene: a navy suit with a red tie, a size up, and a gold
  ★ Boss tag. The boss leads the conga, gives the huddle's pep talk, inspects the line-up, conducts
  the wave, presents the stand-up, joins coffee and pizza, and paces the aisle at crunch time.
- **Bubbles that mirror the Tasks pane.** Each character carries the same card the Tasks pane shows:
  kind badges, node name, newest text and the status bar (using DSH's own chat wording). Bubbles
  stay collapsed as one-line pills until you click a character.
- **Click a character** to expand its card and open its live chat (task, replies, tool calls,
  thinking), with an **Open in chat ↗** jump to the subagent's conversation.
- **"Right now" summary** of the conversation under the room: a headline, counts, Main's latest
  message and a row per subagent.
- **Scenes you can conduct** from the second row (what's offered depends on the setting):
  - Everywhere: Dance, Party (disco ball and lights), Jump, Stadium wave, Spin and Nap.
  - Open-floor settings: Line up, Conga and Huddle.
  - Office only: ☕ Coffee break at the water cooler, 📊 Stand-up at the whiteboard with Main
    presenting, 🍕 Pizza party, and 🔥 Crunch time (red alert, a DEADLINE banner, frantic typing).

  The characters glide into formation. Finished agents join in until you return to the default,
  and then they wave and leave.

It only reads data the DSH client already has: the session list, the sidebar's
`subagents.live` route and, for an opened chat, that session's event stream. It makes no model
requests and writes nothing back to the host.

## Install

Requires DSH with the `dsh-better-sidebar`
plugin (the panel registers as one of its tabs).

```bash
git clone https://github.com/Captainkronic/dsh-mii-hangout-opus.git ~/.config/dsh-mii-hangout-opus
dsh plugin --profile desktop add link:$HOME/.config/dsh-mii-hangout-opus
```

Then reload the DSH window (⌘R) and open **Mii Hangout · Opus** from the sidebar's panel grid.
To pin it in the grid order, add `dsh-better-sidebar:mii-hangout-opus:panel::mii-hangout-opus:panel`
to `guideOrder` under the `better-sidebar` entry of your profile's `cordis.patch.yml`.

## Develop

`lib/client.js` is generated. Edit the sources, then rebuild:

| File | What it holds |
| --- | --- |
| `src/scene.ts` | The rooms, avatars, walk paths, scene modes, card bubbles and click hit-test positions (pure SVG strings) |
| `src/panel.js` | The DSH panel: data wiring, summary, chat drawer, button bar |
| `src/types.d.ts` | Shared shapes |
| `scripts/build.mjs` | Transpiles `src/scene.ts` and stitches it with `src/panel.js` into `lib/client.js` |

```bash
npm install
npm run typecheck
npm run build
```

With a `link:` install, DSH picks up the new build on the next window reload.

## Notes

The characters, rooms and animations are original artwork drawn in code. "Mii" is used only
descriptively, and this project is not affiliated with or endorsed by Nintendo.

## License

MIT
