
    // ================= DSH wiring (everything namespaced mii-hangout-opus) =================

    var TAB_ID = 'mii-hangout-opus:panel'

    var POLL_MS = 2000
    // The conducted scene survives tab switches and re-renders (module scope, not component state).
    // at = when the glide into this formation began (0 = no glide); start = when this scene began
    // (who counts as "in the room" for it); exitFrom = when we returned to Wander from a scene.
    var STORE_KEY = 'mii-hangout-opus:scene'
    var SCENE = loadScene()
    function loadScene() {
      var s = { mode: 'wander', prev: 'wander', at: 0, view: 'lounge', start: 0, exitFrom: 0 }
      try {
        var j = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(STORE_KEY)) || 'null')
        if (j && typeof j.view === 'string' && typeof j.mode === 'string') { s.view = j.view; s.mode = j.mode; s.prev = j.mode; s.start = Date.now() }
      } catch (e) { /* storage blocked */ }
      return s
    }
    function saveScene() {
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify({ view: SCENE.view, mode: SCENE.mode })) } catch (e) { /* storage blocked */ }
    }
    var VIEWS = [
      ['lounge', '🛋', 'Lounge', 'The hangout room'],
      ['office', '🏢', 'Office', 'Everyone at their desks'],
      ['beach', '🏖', 'Beach', 'Sun, sea and a lifeguard'],
      ['campfire', '🔥', 'Campfire', 'Stories and marshmallows round the fire'],
      ['space', '🚀', 'Space', 'Zero-G on the space station']
    ]
    // Wander means something different in each setting
    var WANDER_AS = {
      lounge: ['🚶', 'Wander', 'Back to strolling around'],
      office: ['💻', 'Work', 'Everyone back at their desks'],
      beach: ['🩴', 'Stroll', 'Strolling the sand'],
      campfire: ['🔥', 'By the fire', 'Sitting round the fire, toasting marshmallows'],
      space: ['🧑\u200d🚀', 'Float', 'Floating in zero-G']
    }
    var OFFICE_ONLY = ['coffee', 'standup', 'pizza', 'crunch']
    var FLOOR_ONLY = ['lineup', 'conga', 'huddle']
    function modeAllowed(mode, view) {
      if (view === 'office') return OFFICE_MODES.indexOf(mode) >= 0
      return OFFICE_ONLY.indexOf(mode) < 0
    }
    var MODES = [
      ['wander', '🚶', 'Wander', 'Back to strolling around'],
      ['coffee', '☕', 'Coffee break', 'Everyone gathers at the water cooler'],
      ['standup', '📊', 'Stand-up', 'Team stand-up at the whiteboard'],
      ['pizza', '🍕', 'Pizza party', 'Pizza in the middle of the office'],
      ['crunch', '🔥', 'Crunch time', 'Red alert: the deadline is in five minutes'],
      ['dance', '🕺', 'Dance', 'Everyone stops and dances'],
      ['party', '🪩', 'Party', 'Disco ball, lights, dance floor'],
      ['lineup', '📏', 'Line up', 'Stand side by side'],
      ['jump', '🦘', 'Jump', 'Bounce up and down'],
      ['wave', '🌊', 'Wave', 'Line up and do a stadium wave'],
      ['conga', '🚂', 'Conga', 'Follow-the-leader around the rug'],
      ['huddle', '🤝', 'Huddle', 'Gather in a cheering circle'],
      ['spin', '🌀', 'Spin', 'Pirouettes on the spot'],
      ['nap', '😴', 'Nap', 'Everyone dozes off']
    ]
    if (!VIEWS.some(function (v) { return v[0] === SCENE.view })) SCENE.view = 'lounge'
    if (!MODES.some(function (m) { return m[0] === SCENE.mode }) || !modeAllowed(SCENE.mode, SCENE.view)) { SCENE.mode = 'wander'; SCENE.prev = 'wander' }
    var RECENT_MS = 3 * 60 * 1000
    var EPOCH = Date.now()
    var SIDE_PREFIX = 'Side: '

    var ACTIVITY_WORDS = {
      read: 'Reading', readImage: 'Looking at image', search: 'Searching', write: 'Writing',
      edit: 'Editing', commands: 'Running', code: 'Coding', webSearch: 'Web search',
      webFetch: 'Fetching', subagents: 'Delegating', plan: 'Planning', questions: 'Asking you',
      tools: 'Using a tool'
    }

    function sessionsOf(ctx) {
      try { if (ctx && ctx.sessions) return ctx.sessions } catch (e) { /* not on ctx */ }
      try { if (ctx && typeof ctx.get === 'function') return ctx.get('sessions') } catch (e) { /* no service */ }
      return undefined
    }

    function snapshotOf(sessions) {
      try { return sessions && sessions.list && typeof sessions.list.getSnapshot === 'function' ? sessions.list.getSnapshot() : null } catch (e) { return null }
    }

    function rootOf(byId, id) {
      if (!byId || !id) return id
      var cur = byId[id]
      var guard = 0
      while (cur && cur.parentId && byId[cur.parentId] && guard++ < 32) cur = byId[cur.parentId]
      return cur ? cur.id : id
    }

    function pickSession(props, snap) {
      try { if (props && props.scope && typeof props.scope.sessionId === 'string' && props.scope.sessionId) return props.scope.sessionId } catch (e) { /* opaque */ }
      var byId = snap && snap.byId
      if (!byId) return undefined
      var ids = Object.keys(byId)
      for (var i = 0; i < ids.length; i++) { var s = byId[ids[i]]; if (s && s.running && !s.parentId) return s.id }
      return undefined
    }

    // Walk the projected subagent catalog of the whole tree (direct + nested children).
    function collectTree(projections, root) {
      var out = []
      var stack = [[root, 0]]
      var seen = {}
      while (stack.length) {
        var top = stack.pop()
        var pid = top[0]
        if (seen[pid]) continue
        seen[pid] = true
        var snap = projections && projections[pid]
        var entries = (snap && snap.values && snap.values.subagentCatalog) || []
        for (var i = 0; i < entries.length; i++) {
          var e = entries[i]
          if (!e || typeof e.id !== 'string') continue
          if (typeof e.label === 'string' && e.label.indexOf(SIDE_PREFIX) === 0) continue
          out.push({ entry: e, parentId: pid, depth: top[1] + 1 })
          if (top[1] < 3) stack.push([e.id, top[1] + 1])
        }
      }
      return out
    }

    function liveUrl() {
      var base = (typeof document !== 'undefined' && document.baseURI) || location.href
      base = base.replace(/[?#].*$/, '').replace(/[^/]*$/, '')
      return new URL('sidebar/api/subagents.live', base).href
    }

    function fetchLive(rootSessionId, signal) {
      return fetch(liveUrl(), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rootSessionId: rootSessionId }),
        signal: signal
      }).then(function (r) { return r.json().catch(function () { return null }).then(function (j) {
        if (!r.ok || !j || j.ok !== true || !j.value) throw new Error((j && j.error && j.error.message) || ('HTTP ' + r.status))
        return j.value.live || {}
      }) })
    }

    // ---------- the Tasks pane's own card wording (ported from dsh-better-sidebar) ----------

    var CHAT_EN = {
      'message.turnProcess.separator': ' · ',
      'message.stepProcess.thinking': 'Analyzing the request',
      'message.stepProcess.read': 'Reading files', 'message.stepProcess.readImage': 'Viewing images',
      'message.stepProcess.search': 'Searching', 'message.stepProcess.write': 'Writing files',
      'message.stepProcess.edit': 'Editing files', 'message.stepProcess.commands': 'Running commands',
      'message.stepProcess.code': 'Running code', 'message.stepProcess.webSearch': 'Searching the web',
      'message.stepProcess.webFetch': 'Fetching pages', 'message.stepProcess.subagents': 'Running subagents',
      'message.stepProcess.plan': 'Planning', 'message.stepProcess.questions': 'Asking questions',
      'message.stepProcess.tools': 'Using tools',
      'message.stepProcess.prepare.tools': 'Preparing tools',
      'message.stepProcess.done.thinking': 'Thought it through',
      'message.stepProcess.done.read': 'Read files', 'message.stepProcess.done.readImage': 'Viewed images',
      'message.stepProcess.done.search': 'Searched', 'message.stepProcess.done.write': 'Wrote files',
      'message.stepProcess.done.edit': 'Edited files', 'message.stepProcess.done.commands': 'Ran commands',
      'message.stepProcess.done.code': 'Ran code', 'message.stepProcess.done.webSearch': 'Searched the web',
      'message.stepProcess.done.webFetch': 'Fetched pages', 'message.stepProcess.done.subagents': 'Ran subagents',
      'message.stepProcess.done.plan': 'Planned', 'message.stepProcess.done.questions': 'Asked questions',
      'message.stepProcess.done.tools': 'Used tools', 'message.stepProcess.comma': ', '
    }

    // The host's own `chat` dictionary (what the main chat and the Tasks pane print), English fallback.
    function chatT(key, params) {
      try {
        var loc = CTX && (CTX.locale || (typeof CTX.get === 'function' && CTX.get('locale')))
        var tr = loc && typeof loc.bind === 'function' ? loc.bind('chat') : null // keep it a method call
        if (typeof tr === 'function') {
          var out = tr(key, params)
          if (typeof out === 'string' && out && out !== key) return out
        }
      } catch (e) { /* host reshaped the seam: fall back */ }
      var en = CHAT_EN[key]
      if (en === undefined) return undefined
      return en.replace(/\{(\w+)\}/g, function (_, k) { return params && params[k] !== undefined ? String(params[k]) : '' })
    }

    function sepT() { return chatT('message.turnProcess.separator') || ' · ' }

    function liveActivityLabel(summary) {
      var activity = (summary && summary.running) || 'thinking'
      var preparing = !!(summary && summary.preparing === true)
      var label = preparing
        ? chatT('message.stepProcess.prepare.' + (activity === 'thinking' ? 'tools' : activity))
        : chatT('message.stepProcess.' + activity)
      if (label === undefined) return summary && summary.runningDetail ? summary.runningDetail : undefined
      var detail = preparing ? '' : (summary && summary.runningDetail) || ''
      return detail ? label + sepT() + detail : label
    }

    function doneActivityTitle(summary) {
      var counts = (summary && summary.counts) || []
      if (!counts.length) return chatT('message.stepProcess.done.thinking')
      var labels = []
      for (var i = 0; i < counts.length && i < 3; i++) {
        var l = chatT('message.stepProcess.done.' + counts[i].kind)
        if (l === undefined) return undefined
        labels.push(l)
      }
      var low = function (x) { return x.charAt(0).toLowerCase() + x.slice(1) }
      if (labels.length === 1) return labels[0]
      var joined = [labels[0]].concat(labels.slice(1).map(low)).join(chatT('message.stepProcess.comma') || ', ')
      return counts.length > 3 ? (chatT('message.stepProcess.more', { title: joined }) || joined + '…') : joined
    }

    // What a worker's office monitor shows: the activity, its command/file/query, the latest message.
    function duration(ms) {
      var sec = Math.max(0, Math.round(ms / 1000))
      if (sec < 60) return sec + 's'
      var m = Math.floor(sec / 60)
      if (m < 60) return m + 'm ' + (sec % 60) + 's'
      return Math.floor(m / 60) + 'h ' + (m % 60) + 'm'
    }

    function screenOf(view, running, createdAt) {
      var sm = view && view.summary
      var title = running
        ? (chatT('message.stepProcess.' + ((sm && sm.running) || 'thinking')) || 'Working')
        : (doneActivityTitle(sm) || 'Finished')
      var calls = 0
      var counts = (sm && sm.counts) || []
      for (var i = 0; i < counts.length; i++) calls += counts[i].count || 0
      var stats = []
      if (createdAt) stats.push('⏱ ' + duration((running ? Date.now() : (view && view.lastEventTime) || Date.now()) - createdAt))
      if (calls) stats.push(calls + ' tool call' + (calls === 1 ? '' : 's'))
      return { title: title, detail: running && sm && sm.runningDetail ? String(sm.runningDetail) : '', text: flatten(view && view.text), stats: stats.join(' · ') }
    }

    var STATE_WORD = { running: 'Running', idle: 'Idle', done: 'Done', error: 'Error' }
    var MODE_WORD = { 'one-shot': 'One-shot', continuable: 'Continuable' }

    function flatten(text) {
      return String(text || '')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/(\*\*|__|`)/g, '')
        .replace(/(^|\n)\s*(#{1,6}|>|[-*] )\s*/g, '$1')
        .replace(/\s>\s/g, ' ')
        .replace(/\s+/g, ' ').trim()
    }

    // Exactly the card: badge row, name, newest text, bar (state word only when no activity / idle / error).
    function tasksCard(kind, mode, title, view, state) {
      var summary = view && view.summary
      var activity = summary === undefined ? undefined : state === 'running' ? liveActivityLabel(summary) : doneActivityTitle(summary)
      var showWord = !activity || state === 'idle' || state === 'error'
      var bar = showWord ? STATE_WORD[state] + (activity ? sepT() + activity : '') : activity
      var badges = [kind]
      if (mode && MODE_WORD[mode]) badges.push(MODE_WORD[mode])
      var kind = state === 'running' ? (summary && summary.running) || 'thinking' : 'done'
      return { badges: badges, title: flatten(title) || 'Untitled', text: flatten(view && view.text), state: state, bar: bar, kind: kind }
    }

    function activityLine(view) {
      var s = view && view.summary
      if (!s) return ''
      if (s.running) {
        var word = ACTIVITY_WORDS[s.running] || s.running
        return s.runningDetail ? word + ': ' + clip(String(s.runningDetail), 30) : word + '…'
      }
      if (s.preparing) return 'Preparing a call…'
      return ''
    }

    function buildRoster(tree, live, byId, memo, now) {
      var list = []
      var earlier = 0
      for (var i = 0; i < tree.length; i++) {
        var e = tree[i].entry
        var view = live[e.id] || {}
        var sum0 = byId && byId[e.id]
        var running = sum0 && typeof sum0.running === 'boolean' ? sum0.running : view.running === true
        var mem = memo[e.id] || (memo[e.id] = { seenRunning: false, doneAt: 0 })
        if (running) { mem.seenRunning = true; mem.doneAt = 0; mem.inScene = false; mem.exitAt = 0 }
        var mood = running ? 'walking' : 'done'
        var doneAt
        if (!running) {
          if (mem.seenRunning) {
            if (!mem.doneAt) mem.doneAt = now
            doneAt = mem.doneAt
          } else {
            var last = view.lastEventTime || e.createdAt || 0
            doneAt = last
          }
          var linger = (WAVE_S + EXIT_S) * 1000 + 2000
          if (SCENE.mode !== 'wander') {
            // In a scene, a finished agent keeps doing the move: anyone still in the room when the
            // scene started, or who finishes during it, stays until the user goes back to Wander.
            if (doneAt + linger < SCENE.start) { earlier++; continue }
            mem.inScene = true
          } else {
            // Back to Wander: whoever finished during the scene now waves and walks out the door.
            if (mem.inScene && SCENE.exitFrom && doneAt < SCENE.exitFrom) mem.exitAt = SCENE.exitFrom
            if (mem.exitAt && mem.exitAt > doneAt) doneAt = mem.exitAt
            if (now - doneAt > linger) { mem.inScene = false; earlier++; continue }
          }
        }
        var summary = byId && byId[e.id]
        var r = rng(hash(e.id))
        list.push({
          id: e.id,
          name: clip(e.name || pick(r, NAMES), 14),
          type: e.mode || 'subagent',
          mood: mood,
          label: clip(view.text || e.label || (summary && summary.displayTitle) || 'Working…', 140),
          tool: running ? activityLine(view) : '',
          startTime: e.createdAt || 0,
          doneAt: doneAt,
          card: tasksCard('Subagent', e.mode, e.label || (summary && summary.displayTitle) || e.id, view, running ? 'running' : 'done'),
          screen: screenOf(view, running, e.createdAt)
        })
      }
      return { list: list, earlier: earlier }
    }

    var ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="SIZE" height="SIZE"><circle cx="18" cy="13" r="8" fill="#f6cfa7"/><path d="M10 12q0-8 8-8t8 8q-4-4-8-4t-8 4z" fill="#d97757"/><circle cx="15" cy="13.5" r="1.2" fill="#2b1d14"/><circle cx="21" cy="13.5" r="1.2" fill="#2b1d14"/><path d="M15.5 16.5q2.5 2 5 0" stroke="#7a3b2e" stroke-width="1.2" fill="none" stroke-linecap="round"/><rect x="11" y="21" width="14" height="11" rx="5" fill="#4dabf7"/></svg>'

    function icon(size) {
      var s = size || 16
      return h('span', { style: { display: 'inline-flex', width: s, height: s }, dangerouslySetInnerHTML: { __html: ICON_SVG.replace(/SIZE/g, String(s)) } })
    }

    // ---------- one session's chat, folded from its live event window ----------

    function rec(x) { return x !== null && typeof x === 'object' ? x : null }

    function textOf(content) {
      if (typeof content === 'string') return content
      if (!Array.isArray(content)) return ''
      var out = []
      for (var i = 0; i < content.length; i++) {
        var b = rec(content[i])
        if (b && b.type === 'text' && typeof b.text === 'string') out.push(b.text)
      }
      return out.join('\n')
    }

    function argSummary(args) {
      var a = args
      if (typeof a === 'string') { try { a = JSON.parse(a) } catch (e) { return clip(a, 90) } }
      a = rec(a)
      if (!a) return ''
      var keys = ['description', 'command', 'file_path', 'path', 'pattern', 'query', 'url', 'prompt']
      for (var i = 0; i < keys.length; i++) if (typeof a[keys[i]] === 'string' && a[keys[i]]) return clip(a[keys[i]], 90)
      try { return clip(JSON.stringify(a), 90) } catch (e) { return '' }
    }

    function foldChat(win) {
      var items = []
      var thinking = ''
      var writing = ''
      var entries = win && Array.isArray(win.entries) ? win.entries : []
      for (var i = 0; i < entries.length; i++) {
        var r = rec(entries[i])
        if (!r) continue
        var ev = rec(r.event)
        if (!ev) continue
        var data = rec(ev.data) || {}
        if (r.type === 'transient') {
          var ch = rec(data.chunk)
          if (ch && ch.type === 'reasoning-delta' && typeof ch.text === 'string') thinking = (thinking + ch.text).slice(-600)
          else if (ch && ch.type === 'text-delta' && typeof ch.text === 'string') writing = (writing + ch.text).slice(-600)
          continue
        }
        if (r.type !== 'event') continue
        var t = ev.type
        if (t === 'turn/start' || t === 'step/start') { thinking = ''; writing = '' }
        else if (t === 'user/message') {
          var um = rec(data.message)
          var ut = textOf(um ? um.content : data.content)
          if (ut.trim()) items.push({ kind: 'prompt', text: ut, at: ev.time })
        } else if (t === 'assistant/message') {
          var am = rec(data.message) || {}
          var at = textOf(am.content)
          if (at.trim()) items.push({ kind: 'reply', text: at, at: ev.time })
          thinking = ''; writing = ''
        } else if (t === 'tool/call') {
          items.push({ kind: 'tool', name: String(data.name || 'tool'), args: argSummary(data.arguments), done: false, at: ev.time })
        } else if (t === 'tool/result') {
          for (var j = items.length - 1; j >= 0; j--) if (items[j].kind === 'tool' && !items[j].done) { items[j].done = true; break }
        } else if (t === 'turn/end') { thinking = ''; writing = '' }
      }
      return { items: items.slice(-60), thinking: thinking, writing: writing }
    }

    function useChat(sessions, id) {
      var _c = React.useState(null); var chat = _c[0]; var setChat = _c[1]
      React.useEffect(function () {
        setChat(null)
        if (!id || !sessions || typeof sessions.retain !== 'function') { if (id) setChat({ error: 'This DSH build cannot open session streams.' }); return undefined }
        var ref = null
        var off = null
        var alive = true
        try { ref = sessions.retain(id, { source: 'gateway' }) } catch (e) { setChat({ error: String((e && e.message) || e) }); return undefined }
        var src = ref && ref.binding ? ref.binding.eventSource : null
        if (!src || typeof src.subscribe !== 'function') { setChat({ error: 'No live stream for this session.' }) }
        else {
          var read = function () {
            if (!alive) return
            var win = null
            try { win = src.getSnapshot() } catch (e) { win = null }
            if (win) setChat(foldChat(win))
          }
          off = src.subscribe(read)
          read()
        }
        return function () {
          alive = false
          try { if (typeof off === 'function') off() } catch (e) { /* gone */ }
          try { if (ref && typeof ref.release === 'function') ref.release() } catch (e) { /* released */ }
        }
      }, [sessions, id])
      return chat
    }

    // ---------- small view pieces ----------

    var HOST_ID = '__host__'
    var CARD = { background: 'rgba(127,127,127,.08)', border: '1px solid rgba(127,127,127,.22)', borderRadius: 10, padding: '10px 12px', boxSizing: 'border-box' }

    function dot(color, key) {
      return h('span', { key: key, style: { display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: color, flex: '0 0 auto' } })
    }

    function ago(ms) {
      if (!ms) return ''
      var s = Math.max(0, Math.round((Date.now() - ms) / 1000))
      if (s < 60) return s + 's ago'
      if (s < 3600) return Math.round(s / 60) + 'm ago'
      return Math.round(s / 3600) + 'h ago'
    }

    function ChatItem(it, i) {
      var base = { padding: '6px 8px', borderRadius: 8, marginBottom: 6, whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.4 }
      if (it.kind === 'prompt') return h('div', { key: i, style: Object.assign({}, base, { background: 'rgba(77,171,247,.14)' }) }, [h('div', { key: 'l', style: { fontSize: 10, opacity: 0.6, marginBottom: 2 } }, 'Task / message'), clip(it.text, 1200)])
      if (it.kind === 'reply') return h('div', { key: i, style: Object.assign({}, base, { background: 'rgba(127,127,127,.12)' }) }, clip(it.text, 1600))
      return h('div', { key: i, style: { display: 'flex', gap: 6, alignItems: 'baseline', padding: '2px 8px', marginBottom: 4, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 11 } }, [
        h('span', { key: 's', style: { color: it.done ? '#51cf66' : '#fcc419' } }, it.done ? '✓' : '●'),
        h('strong', { key: 'n' }, it.name),
        h('span', { key: 'a', style: { opacity: 0.7, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, it.args)
      ])
    }

    function ChatDrawer(p) {
      var chat = p.chat
      var body
      if (!chat) body = h('div', { style: { opacity: 0.6, padding: 8 } }, 'Opening the chat…')
      else if (chat.error) body = h('div', { style: { color: '#e8590c', padding: 8 } }, chat.error)
      else {
        var kids = chat.items.map(ChatItem)
        if (chat.thinking) kids.push(h('div', { key: 'th', style: { padding: '6px 8px', fontStyle: 'italic', opacity: 0.65, whiteSpace: 'pre-wrap' } }, '💭 …' + chat.thinking.slice(-300)))
        if (chat.writing) kids.push(h('div', { key: 'wr', style: { padding: '6px 8px', opacity: 0.85, whiteSpace: 'pre-wrap' } }, '✍️ ' + chat.writing.slice(-400)))
        if (!kids.length) kids.push(h('div', { key: 'none', style: { opacity: 0.6, padding: 8 } }, 'Nothing in this chat yet.'))
        body = kids
      }
      return h('div', { style: Object.assign({}, CARD, { marginTop: 8, display: 'flex', flexDirection: 'column', minHeight: 160, maxHeight: 420 }) }, [
        h('div', { key: 'hd', style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 } }, [
          dot(p.color, 'd'),
          h('strong', { key: 'n' }, p.name),
          h('span', { key: 's', style: { opacity: 0.6 } }, p.status),
          h('span', { key: 'sp', style: { flex: '1 1 auto' } }),
          p.onOpen ? h('button', { key: 'o', onClick: p.onOpen, style: BTN }, 'Open in chat ↗') : null,
          h('button', { key: 'x', onClick: p.onClose, style: BTN, title: 'Close' }, '✕')
        ]),
        h('div', { key: 'bd', ref: p.scrollRef, onScroll: p.onScroll, style: { overflowY: 'auto', flex: '1 1 auto', fontSize: 12 } }, body)
      ])
    }

    var BTN = { background: 'transparent', color: 'inherit', border: '1px solid rgba(127,127,127,.35)', borderRadius: 6, padding: '2px 8px', fontSize: 11, cursor: 'pointer' }

    function Summary(p) {
      var rows = p.list.map(function (m) {
        var l = lookFor(m.id)
        var line = m.card ? m.card.bar : m.mood === 'walking' ? (m.tool || clip(m.label, 70)) : 'Done'
        return h('button', {
          key: m.id, onClick: function () { p.onSelect(m.id) },
          style: { display: 'flex', alignItems: 'center', gap: 6, width: '100%', textAlign: 'left', background: p.selected === m.id ? 'rgba(255,212,59,.15)' : 'transparent', border: 0, borderRadius: 6, padding: '3px 4px', color: 'inherit', cursor: 'pointer', fontSize: 11.5 }
        }, [
          dot(l.shirt, 'd'),
          h('strong', { key: 'n', style: { flex: '0 0 auto' } }, m.name),
          h('span', { key: 't', style: { opacity: 0.7, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, line)
        ])
      })
      return h('div', { style: Object.assign({}, CARD, { width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }) }, [
        h('div', { key: 'k', style: { fontSize: 10, letterSpacing: '.06em', textTransform: 'uppercase', opacity: 0.55 } }, 'Right now'),
        h('div', { key: 'hl', style: { fontWeight: 700, fontSize: 13.5, lineHeight: 1.35 } }, p.headline),
        h('div', { key: 'st', style: { display: 'flex', gap: 10, flexWrap: 'wrap', opacity: 0.8 } }, p.stats.map(function (s, i) { return h('span', { key: i }, s) })),
        p.mainText ? h('div', { key: 'mt', onClick: function () { p.onSelect(HOST_ID) }, title: 'Open the main chat', style: { cursor: 'pointer', borderLeft: '3px solid #d97757', paddingLeft: 8, opacity: 0.9, lineHeight: 1.4, whiteSpace: 'pre-wrap' } }, clip(flatten(p.mainText), 260)) : null,
        rows.length ? h('div', { key: 'ro', style: { marginTop: 2, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', columnGap: 12 } }, rows) : null,
        h('div', { key: 'hint', style: { fontSize: 10.5, opacity: 0.5 } }, 'Click a Mii (or a row) to expand its bubble and see its chat; click it again to collapse')
      ])
    }

    // ---------- the panel ----------

    function Panel(props) {
      var ctx = props && props.ctx ? props.ctx : CTX
      var sessions = sessionsOf(ctx) || sessionsOf(CTX)
      var _s = React.useState(function () { return snapshotOf(sessions) }); var snap = _s[0]; var setSnap = _s[1]
      var _l = React.useState({}); var live = _l[0]; var setLive = _l[1]
      var _e = React.useState(''); var err = _e[0]; var setErr = _e[1]
      var _t = React.useState(0); var setTick = _t[1]
      var _sel = React.useState(null); var selected = _sel[0]; var setSelected = _sel[1]
      var _mode = React.useState(SCENE.mode); var setModeState = _mode[1]
      function setMode(mode) {
        if (mode === SCENE.mode) return
        var t = Date.now()
        SCENE = { mode: mode, prev: SCENE.mode, at: t, view: SCENE.view, start: t, exitFrom: mode === 'wander' ? t : SCENE.exitFrom }
        saveScene()
        setModeState(mode)
      }
      function setView(view) {
        if (view === SCENE.view) return
        var keep = modeAllowed(SCENE.mode, view)
        var mode = keep ? SCENE.mode : 'wander'
        var t = Date.now()
        // a new setting has no formation to glide from (at: 0); the scene's cast stays the same if it carries over
        SCENE = { mode: mode, prev: mode, at: 0, view: view, start: keep ? SCENE.start : t, exitFrom: keep ? SCENE.exitFrom : t }
        saveScene()
        setModeState(view + ':' + mode)
      }
      var memoRef = React.useRef({})
      var builtAt = React.useRef(Date.now())
      var scrollRef = React.useRef(null)
      var visible = !props || props.visible !== false

      React.useEffect(function () {
        if (!sessions || !sessions.list || typeof sessions.list.subscribe !== 'function') return undefined
        var off = sessions.list.subscribe(function () { setSnap(snapshotOf(sessions)) })
        setSnap(snapshotOf(sessions))
        return typeof off === 'function' ? off : undefined
      }, [sessions])

      var byId = (snap && snap.byId) || {}
      var sessionId = pickSession(props, snap)
      var root = rootOf(byId, sessionId)
      var lastRoot = React.useRef(root)
      if (lastRoot.current !== root) { lastRoot.current = root; if (selected) setSelected(null); if (Object.keys(live).length) setLive({}); if (err) setErr('') }

      React.useEffect(function () {
        if (!root || !visible) return undefined
        var alive = true
        var ac = typeof AbortController === 'function' ? new AbortController() : null
        var inFlight = false
        function poll() {
          if (inFlight) return
          inFlight = true
          fetchLive(root, ac ? ac.signal : undefined).then(function (m) {
            inFlight = false
            if (alive) { setLive(m); setErr('') }
          }, function (x) { inFlight = false; if (alive && !(x && x.name === 'AbortError')) setErr(String((x && x.message) || x)) })
        }
        poll()
        var t = setInterval(poll, POLL_MS)
        var hb = setInterval(function () { if (alive) setTick(function (n) { return n + 1 }) }, 2000)
        return function () { alive = false; clearInterval(t); clearInterval(hb); if (ac) ac.abort() }
      }, [root, visible])

      var now = Date.now()
      var tree = root ? collectTree(snap && snap.projectionsBySession, root) : []
      var built = buildRoster(tree, live, byId, memoRef.current, now)
      var list = built.list
      var hostView = (root && live[root]) || {}
      var hostRunning = !!(root && byId[root] && byId[root].running)
      var host = activityLine(hostView) || (hostRunning ? 'Thinking…' : '')
      var walking = 0
      var finished = 0
      for (var i = 0; i < list.length; i++) { if (list[i].mood === 'walking') walking++; else if (list[i].mood === 'done') finished++ }
      if (!host && walking) host = 'Waiting on ' + walking + ' subagent' + (walking === 1 ? '' : 's') + '…'

      // the selected Mii must still exist (or be the host)
      var selMii = null
      for (var k = 0; k < list.length; k++) if (list[k].id === selected) selMii = list[k]
      var selId = selected === HOST_ID ? root : selMii ? selMii.id : null
      var chat = useChat(sessions, selId)

      var stick = React.useRef(true)
      React.useEffect(function () { stick.current = true }, [selId])
      React.useEffect(function () {
        var el = scrollRef.current
        if (el && stick.current) el.scrollTop = el.scrollHeight
      }, [chat])
      function onChatScroll(ev) {
        var el = ev.currentTarget
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
      }

      // Escape collapses the open bubble / chat
      React.useEffect(function () {
        if (!selected || !visible || typeof document === 'undefined') return undefined
        function onKey(ev) { if (ev.key === 'Escape' && !ev.defaultPrevented) setSelected(null) }
        document.addEventListener('keydown', onKey)
        return function () { document.removeEventListener('keydown', onKey) }
      }, [selected, visible])

      var hostCard = root ? tasksCard('Main agent', null, (byId[root] && byId[root].displayTitle) || 'Main agent', hostView, hostRunning ? 'running' : 'done') : undefined
      // Every bubble is a collapsed pill; only the Mii the user clicked expands to its full card.
      var expanded = selMii ? selMii.id : null
      list = list.map(function (m) {
        return m.card ? Object.assign({}, m, { card: Object.assign({}, m.card, { compact: m.id !== expanded }) }) : m
      })
      if (hostCard) hostCard = Object.assign({}, hostCard, { compact: selected !== HOST_ID })
      if (SCENE.view !== 'office') list = list.map(function (m) { return m.screen ? Object.assign({}, m, { screen: undefined }) : m })
      var key = JSON.stringify([list, host, selected, hostCard, SCENE])
      var svg = React.useMemo(function () {
        try {
          builtAt.current = Date.now()
          var src = sceneSvg(list, host, (Date.now() - EPOCH) / 1000, false, Date.now(), selected || undefined, hostCard, SCENE)
            .replace(/id="([a-z]+)"/g, 'id="mho-$1"')
            .replace(/url\(#([a-z]+)\)/g, 'url(#mho-$1)')
          return { ok: true, uri: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src) }
        } catch (x) { return { ok: false, msg: 'Hangout failed to draw: ' + String((x && x.message) || x) } }
      }, [key])

      function onRoomClick(ev) {
        var img = ev.currentTarget
        var box = img.getBoundingClientRect()
        if (!box.width) return
        // the image keeps its aspect: one scale for both axes, whatever the canvas height
        var vx = ((ev.clientX - box.left) / box.width) * W
        var vy = ((ev.clientY - box.top) / box.width) * W
        var best = null
        var bestD = 1e9
        var spots = scenePositions(list, SCENE, EPOCH, Date.now())
        var lift = SCENE.mode === 'jump' || SCENE.mode === 'wave' ? 34 : 0
        for (var i = 0; i < spots.length; i++) {
          var p = spots[i]
          if (Math.abs(vx - p.x) > 30 || vy < p.y - 100 - lift || vy > p.y + 24) continue
          var d = Math.abs(vx - p.x) + Math.abs(vy - (p.y - 40)) / 2
          if (d < bestD) { bestD = d; best = p.id }
        }
        // in the office, clicking a worker's monitor selects them too
        if (!best && SCENE.view === 'office' && OFFICE_STAND.indexOf(SCENE.mode) < 0) {
          for (var q = 0; q < spots.length; q++) {
            var sp = spots[q]
            if (vx >= sp.x + 20 && vx <= sp.x + 24 + MON_W + 4 && vy >= sp.y - MON_H - 52 && vy <= sp.y - 30) { best = sp.id; break }
          }
        }
        // the boss moves around (conga leader, line inspector, crunch-time pacing): ask where they are now
        var bossMode = SCENE.view === 'campfire' && SCENE.mode === 'wander' ? 'camp' : SCENE.mode
        var hp = bossPos(SCENE.view, bossMode, (Date.now() - EPOCH) / 1000, list.length)
        if (!best && root && Math.abs(vx - hp[0]) < 36 && vy > hp[1] - 110 && vy < hp[1] + 40) best = HOST_ID
        if (best) setSelected(best === selected ? null : best)
      }

      var title = root && byId[root] ? byId[root].displayTitle : ''
      var earliest = 0
      for (var e2 = 0; e2 < tree.length; e2++) { var c = tree[e2].entry.createdAt || 0; if (c && (!earliest || c < earliest)) earliest = c }

      var headline = !root ? 'No conversation selected'
        : (hostRunning ? 'Main is ' + (host && host !== 'Thinking…' ? host.charAt(0).toLowerCase() + host.slice(1) : 'thinking')
          : walking ? 'Main is waiting on its subagents' : 'Main is idle')
          + (list.length ? ' · ' + walking + ' of ' + list.length + ' subagent' + (list.length === 1 ? '' : 's') + ' working' : '')
      var stats = []
      if (walking) stats.push('🚶 ' + walking + ' working')
      if (finished) stats.push('✅ ' + finished + ' finished')
      if (built.earlier) stats.push('🕘 ' + built.earlier + ' earlier')
      if (earliest) stats.push('started ' + ago(earliest))
      if (hostView.lastEventTime) stats.push('updated ' + ago(hostView.lastEventTime))

      var status = !sessions ? 'Session service unavailable'
        : !root ? 'Open a conversation to see its subagents'
        : list.length + ' subagent' + (list.length === 1 ? '' : 's') + ' · ' + walking + ' ' + (SCENE.view === 'office' ? 'working' : 'active')

      var drawer = null
      if (selected && (selMii || selected === HOST_ID)) {
        var isHost = selected === HOST_ID
        var jump = props && typeof props.onSubagentJump === 'function' && !isHost ? function () { props.onSubagentJump(selMii.id) } : null
        drawer = h(ChatDrawer, {
          key: 'drawer',
          chat: chat,
          name: isHost ? '★ Boss (Main)' : selMii.name,
          color: isHost ? BOSS_GOLD : lookFor(selMii.id).shirt,
          status: isHost ? (hostRunning ? 'working' : 'idle') : selMii.mood === 'walking' ? (selMii.tool || 'working') : selMii.mood === 'done' ? 'finished' : 'waiting',
          onOpen: jump,
          onClose: function () { setSelected(null) },
          scrollRef: scrollRef,
          onScroll: onChatScroll
        })
      }

      return h('div', { style: { height: '100%', overflow: 'auto', fontSize: 12, padding: '0 8px 10px', boxSizing: 'border-box' } }, h('div', { style: { display: 'flex', flexDirection: 'column', maxWidth: 980, margin: '0 auto' } }, [
        h('div', { key: 'hd', style: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 2px', flex: '0 0 auto' } }, [
          h('span', { key: 'i', style: { display: 'inline-flex' } }, icon(16)),
          h('strong', { key: 't' }, TITLE),
          h('span', { key: 's', style: { opacity: 0.65, marginLeft: 'auto', whiteSpace: 'nowrap' } }, status)
        ]),
        title ? h('div', { key: 'ti', style: { padding: '0 2px 6px', opacity: 0.6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, title: title }, title) : null,
        err ? h('div', { key: 'er', style: { padding: '0 2px 6px', color: '#e8590c' } }, 'Live feed: ' + err) : null,
        root ? h('div', { key: 'views', role: 'toolbar', 'aria-label': 'Setting', style: { display: 'flex', padding: '0 0 6px', overflowX: 'auto', scrollbarWidth: 'none' } },
          h('div', { role: 'group', 'aria-label': 'Setting', style: { display: 'inline-flex', flex: '0 0 auto', border: '1px solid rgba(127,127,127,.35)', borderRadius: 999, overflow: 'hidden' } }, VIEWS.map(function (v) {
            var on = SCENE.view === v[0]
            return h('button', {
              key: v[0], title: v[3], 'aria-pressed': on, onClick: function () { setView(v[0]) },
              style: { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', border: 0, cursor: 'pointer', fontSize: 11.5, whiteSpace: 'nowrap', lineHeight: 1.5, color: 'inherit', background: on ? 'rgba(77,171,247,.25)' : 'transparent', fontWeight: on ? 700 : 500 }
            }, [h('span', { key: 'e', 'aria-hidden': true, style: { fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif', fontSize: 13 } }, v[1]), h('span', { key: 'l' }, v[2])])
          }))) : null,
        root ? h('div', { key: 'modes', role: 'toolbar', 'aria-label': 'Scene', style: { display: 'flex', flexWrap: 'nowrap', gap: 4, padding: '0 0 8px', overflowX: 'auto', scrollbarWidth: 'none' } }, [].concat(MODES.filter(function (md) { return modeAllowed(md[0], SCENE.view) }).map(function (md) {
          var on = SCENE.mode === md[0]
          return h('button', {
            key: md[0], title: md[0] === 'wander' ? WANDER_AS[SCENE.view][2] : md[3], 'aria-pressed': on,
            onClick: function () { setMode(md[0]) },
            style: {
              display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 9px', borderRadius: 999, cursor: 'pointer', fontSize: 11.5, whiteSpace: 'nowrap', flex: '0 0 auto', lineHeight: 1.5,
              color: 'inherit', background: on ? 'rgba(255,212,59,.18)' : 'rgba(127,127,127,.10)',
              border: '1px solid ' + (on ? 'rgba(255,212,59,.7)' : 'rgba(127,127,127,.28)'), fontWeight: on ? 700 : 500
            }
          }, [h('span', { key: 'e', 'aria-hidden': true, style: { fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif', fontSize: 13 } }, md[0] === 'wander' ? WANDER_AS[SCENE.view][0] : md[1]), h('span', { key: 'l' }, md[0] === 'wander' ? WANDER_AS[SCENE.view][1] : md[2])])
        }).concat(selected ? [h('button', {
          key: 'collapse', title: 'Collapse every bubble and close the chat', onClick: function () { setSelected(null) },
          style: { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 9px', borderRadius: 999, cursor: 'pointer', fontSize: 11.5, whiteSpace: 'nowrap', flex: '0 0 auto', lineHeight: 1.5, marginLeft: 'auto', color: 'inherit', background: 'transparent', border: '1px dashed rgba(127,127,127,.45)' }
        }, '⤡ Collapse all')] : []))) : null,
        h('div', { key: 'row', style: { display: 'flex', flexDirection: 'column', gap: 8 } }, [
          h('div', { key: 'room', style: { width: '100%' } },
            svg.ok
              ? h('img', { src: svg.uri, alt: status, draggable: false, onClick: onRoomClick, title: 'Click a Mii to see its chat', style: { display: 'block', width: '100%', height: 'auto', borderRadius: 12, cursor: 'pointer', boxShadow: '0 6px 24px rgba(0,0,0,.35)' } })
              : h('div', { style: { padding: 12 } }, svg.msg)),
          root ? h(Summary, { key: 'sum', headline: headline, stats: stats, mainText: hostView.text || '', list: list, selected: selected, onSelect: function (id) { setSelected(id === selected ? null : id) } }) : null
        ]),
        drawer
      ]))
    }

    // ================= registration =================

    var CTX = null

    function apply(ctx) {
      CTX = ctx
      var done = false
      function register(from) {
        if (done) return true
        var sb = null
        try { sb = from && (from.betterSidebar || (typeof from.get === 'function' && from.get('betterSidebar'))) } catch (e) { sb = null }
        if (!sb || typeof sb.registerTab !== 'function') return false
        done = true
        var desc = {
          id: TAB_ID,
          title: TITLE,
          description: 'Subagents as little avatars wandering a room, with live speech bubbles',
          icon: icon,
          order: 47,
          single: true,
          // the sidebar may call component(props) as a plain function: no hooks here
          component: function (p) { return h(Panel, p) }
        }
        if (typeof ctx.effect === 'function') ctx.effect(function () { return sb.registerTab(desc) }, 'mii-hangout-opus: sidebar tab')
        else sb.registerTab(desc)
        return true
      }
      if (!register(ctx)) {
        try { if (typeof ctx.inject === 'function') ctx.inject(['betterSidebar'], function (s) { register(s) }) } catch (e) { /* no inject */ }
        var tries = 0
        var retry = function () { if (!register(ctx) && ++tries < 25) setTimeout(retry, 400) }
        setTimeout(retry, 400)
      }
    }

    return { name: 'dsh-mii-hangout-opus', inject: ['betterSidebar', 'sessions', 'locale'], apply: apply }
