// The connection: join, keep-alive, reconnect with backoff. It knows nothing about the 3D world.
// Protocol: src/protocol.ts in devcol-world-server.
const VERSION = 1
const OPEN_WITHIN = 8000
const PING_EVERY = 25000
const BACKOFF = [1000, 2000, 5000, 10000, 20000, 40000, 60000]
const CLOSE_FULL = 4003, CLOSE_RATE = 4008, CLOSE_BAD = 4009
const FINAL = { 4001: 'version', 4020: 'shut', 4021: 'kicked', 4022: 'replaced' } // trying again would not help

// hooks: hello() -> the join message, message(m), state(s, why)
// state: 'off' | 'connecting' | 'on' | 'retry'.  why (with 'retry' and 'off'): 'lost' | 'full' | 'version' | 'shut' | 'kicked' | 'replaced'
export function createNet(server, hooks) {
  let ws = null, state = 'off', room = '', isle = '', wasIn = false
  let tries = 0, retryT = 0, openT = 0, pingT = 0, waiting = false, steadyT = 0

  const set = (s, why) => { state = s; hooks.state(s, why) }
  const clear = () => { clearTimeout(retryT); clearTimeout(openT); clearTimeout(steadyT); clearInterval(pingT) }
  function shut(code) { // forget the socket first, so its late events are ignored
    const old = ws
    ws = null
    clear()
    if (old) { try { old.close(code || 1000) } catch (e) { /* not open yet */ } }
  }
  function fail(why, slow) {
    shut()
    if (why !== 'lost' && (why !== 'full' || isle)) { set('off', why); return }
    if (slow) tries = BACKOFF.length - 1
    const wait = BACKOFF[Math.min(tries, BACKOFF.length - 1)] * (0.6 + Math.random() * 0.4)
    tries++
    retryT = setTimeout(connect, wait)
    set('retry', why)
  }
  function connect() {
    shut()
    set('connecting')
    const q = !isle && room ? '?room=' + encodeURIComponent(room) + (wasIn ? '&back=1' : '') : ''
    let s
    try { s = new WebSocket(server + '/v' + VERSION + (isle ? '/isle/' + isle : '/public' + q)) } catch (e) { fail('lost'); return }
    ws = s
    openT = setTimeout(() => { if (ws === s) fail('lost') }, OPEN_WITHIN) // covers the welcome too
    s.onopen = () => { if (ws === s) s.send(JSON.stringify(hooks.hello())) }
    s.onmessage = e => {
      if (ws !== s) return
      waiting = false
      if (e.data === 'pong') return
      let m
      try { m = JSON.parse(e.data) } catch (err) { return }
      if (m.t === 'welcome') {
        clearTimeout(openT)
        if (!isle) { room = m.room; wasIn = true }
        steadyT = setTimeout(() => { tries = 0 }, 20000) // a server that accepts and then drops us must still back off
        pingT = setInterval(() => {
          if (waiting) { fail('lost'); return }
          waiting = true
          s.send('ping')
        }, PING_EVERY)
        hooks.message(m)
        set('on')
      } else if (state === 'on') hooks.message(m)
    }
    s.onclose = e => {
      if (ws !== s) return
      if (FINAL[e.code]) fail(FINAL[e.code])
      else if (e.code === CLOSE_FULL) fail('full', true)
      else fail('lost', e.code === CLOSE_RATE || e.code === CLOSE_BAD)
    }
  }

  return {
    get state() { return state },
    get room() { return room },
    // Enter `invited` (from a link) or whatever room has space.
    // `island` is the id of an opened personal island instead.
    start(invited, island) { isle = island || ''; if (invited) { room = invited; wasIn = false } tries = 0; connect() },
    stop() { shut(); set('off') },
    retryNow() { if (state === 'retry') { tries = 0; connect() } },
    send(o) { if (state !== 'on' || ws.readyState !== 1) return false; ws.send(JSON.stringify(o)); return true },
  }
}
