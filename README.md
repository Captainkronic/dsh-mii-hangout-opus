# Mii Hangout · Opus — a DeepSeek Harness (DSH) plugin

A sidebar panel for DeepSeek Harness that turns a conversation's
subagents into little animated characters, so you can watch your agents work.

## What it does

- **Two rooms.** A cosy **Lounge** where subagents wander the rug, and an **Office** where each one
  works at a desk. Each office monitor shows the agent's live activity, the exact command, file or
  query it's working on, and its latest message.
- **Bubbles that mirror the Tasks pane.** Each character carries the same card the Tasks pane shows:
  kind badges, node name, newest text and the status bar (using DSH's own chat wording). Bubbles
  stay collapsed as one-line pills until you click a character.
- **Click a character** to expand its card and open its live chat (task, replies, tool calls,
  thinking), with an **Open in chat ↗** jump to the subagent's conversation.
- **"Right now" summary** of the conversation under the room: a headline, counts, Main's latest
  message and a row per subagent.
- **Scenes you can conduct:** Wander/Work, Dance, Party (disco ball and lights), Line up, Jump,
  Stadium wave, Conga, Huddle, Spin and Nap. The characters glide into formation, finished agents
  join in until you return to Wander, and then they wave and walk out the door.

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
