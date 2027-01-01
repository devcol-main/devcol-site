// A nickname the player types, for signed-in players only. The server checks and keeps it (src/nickname.ts in
// devcol-world-server) and tells the room; nothing typed here ever goes to other players directly.
import { cleanNick, isNick } from './words.js'

const WHY = {
  format: 'Use 2 to 12 letters, Korean syllables or numbers, with single spaces between words.',
  refused: 'That name cannot be used. Please try another one.',
  held: 'Other players reported your name. A generated name is shown until it has been reviewed.',
  day: 'You tried many names today. Please try again tomorrow.',
}

// told() = ask the server to show our current nickname to the room
export function createNickname(G, h, told) {
  const t = G.t, panel = G.ui.createPanel('nickname', 'Your name')
  let have = null, busy = false // have = { name, status } from the server, null = not known yet
  const input = h('input', { type: 'text', id: 'nick-in', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '40', 'aria-label': t('Your name'), 'aria-describedby': 'nick-rule nick-msg', placeholder: t('2 to 12 characters') })
  const save = h('button', { type: 'submit', id: 'nick-save' }, t('Save'))
  const drop = h('button', { type: 'button', class: 'ghost', id: 'nick-drop', onclick: () => send('DELETE') }, t('Use a generated name'))
  const msg = h('p', { class: 'msg', role: 'status', id: 'nick-msg' })
  const say = (s, bad) => { msg.textContent = t(s); msg.classList.toggle('err', !!bad) }
  const form = h('form', { class: 'row', onsubmit: e => {
    e.preventDefault()
    const name = cleanNick(input.value)
    if (isNick(name)) send('PUT', { name }); else say(WHY.format, true)
  } }, input, save)
  panel.body.append(
    h('p', null, t('Everyone you play with online sees this name. Do not use your real name.')), form,
    h('p', { class: 'small', id: 'nick-rule' }, t(WHY.format)), msg, drop)

  function draw() {
    const held = !!have && have.status === 'held'
    input.disabled = busy || held; save.disabled = busy || held || !have
    drop.disabled = busy; drop.hidden = !have || !have.name || held
  }
  const failed = r => {
    const why = r.data && r.data.why
    if (r.status === 401) say('Sign in again to change your name.', true)
    else if (why === 'held') { have = { name: null, status: 'held' }; say(WHY.held, true) } else say(WHY[why] || (r.status === 429 ? 'Too many requests. Try again in a minute.' : 'Could not reach the server. Please try again.'), true)
  }
  async function send(method, body) {
    if (busy || !G.account) return
    busy = true; say(''); draw()
    const r = await G.account.call(method, '/name', body)
    busy = false
    if (r.ok && r.data) {
      have = r.data; input.value = have.name || ''
      say(have.name ? 'Saved. Others see you as ' + have.name + '.' : 'You play under a generated name again.')
      told()
    } else failed(r)
    draw()
    if (!r.ok && !input.disabled) input.focus()
  }
  async function load() {
    const r = await G.account.call('GET', '/name')
    if (busy) return
    if (r.ok && r.data) {
      have = r.data
      if (!input.value) input.value = have.name || ''
      if (have.status === 'held') say(WHY.held, true)
      else if (have.status === 'blocked') say('Your last name was removed. Please choose another one.', true)
    } else failed(r)
    draw()
  }
  panel.onOpen = () => { have = null; input.value = ''; say(''); draw(); if (G.account && G.account.signedIn) load(); else say('Sign in again to change your name.', true) }
  return {
    // For the online panel, next to "You appear as".
    button: () => (G.account && G.account.signedIn ? h('button', { type: 'button', class: 'ghost', id: 'on-nick', onclick: () => panel.open() }, t('Choose a name')) : ''),
    note: () => (G.account && !G.account.signedIn ? h('p', { class: 'small' }, t('Sign in from the menu to choose your own name.')) : ''),
    // Our nickname disappeared although we did not ask for that.
    async lost() { const r = G.account && G.account.signedIn && await G.account.call('GET', '/name'); if (r && r.ok && r.data && (r.data.status === 'held' || r.data.status === 'blocked')) G.ui.toast(r.data.status === 'held' ? WHY.held : 'Your last name was removed. Please choose another one.') },
  }
}
