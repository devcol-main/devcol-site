// Gathering, bag, collection, shop (and the personal island in isle.js). Loaded by main.js only while switched on.
// G.home: { store, gather, panels, isle, deco, outside(), got(item) }. Events: 'home' (anything in the save changed), 'home-replaced'.
import { addWords } from '../engine/i18n.js'
import { KO, PATTERNS } from './words.js'
import { createStore } from './store.js'
import { createGather } from './gather.js'
import { createPanels, el } from './panels.js'
import { ITEM } from './data.js'
import { createIsle } from './isle.js'
import { createDecorate } from './decorate.js'

export function install(G) {
  addWords(KO, PATTERNS)
  const css = document.createElement('link')
  css.rel = 'stylesheet'; css.href = new URL('./home.css', import.meta.url).href
  document.head.append(css)

  const H = G.home = {
    store: createStore(G), planned: [],
    outside: () => G.player.scene === 'island' && G.player.mode === 'walk',
    fishing: () => !!H.gather && H.gather.state !== 'idle',
    canOpen: () => !H.fishing(),
    // Bag buttons: "Place" on furniture that belongs where you stand.
    useButton(item, close) {
      const at = G.player.scene === 'home' ? 'out' : G.player.scene === 'house' ? 'in' : ''
      if (item.kind !== 'furniture' || !at || !H.isle.mine() || (item.at !== 'both' && item.at !== at)) return null
      return el('button', { type: 'button', onclick: () => { close(); H.deco.start(); H.deco.take(item.id) } }, G.t('Place'))
    },
    got(item) {
      const r = H.store.record(item.id)
      G.ui.toast((r.first ? 'New in your collection: ' : 'Got: ') + item.name, r.first ? 'unlock' : 'info')
      if (r.page) { G.ui.toast('Collection page complete! You got: ' + ITEM[r.page.prize].name, 'unlock'); G.emit('sfx', 'finish') }
      if (!H.store.demo && !G.save.setting('home_told')) { G.save.setting('home_told', 1); setTimeout(() => G.ui.hint('Your island is saved in this browser only. Clearing browser data erases it.'), 2500) }
    },
  }
  H.store.today()
  H.gather = createGather(G, H)
  H.gather.lay()
  H.panels = createPanels(G, H)
  if (H.store.locked) G.ui.toast('This island was saved by a newer version. Reload the page.')
  G.ui.addMenuControl({ id: 'home-erase', label: 'My island', render(c) {
    const first = el('button', { type: 'button', class: 'ghost', id: 'hm-erase', onclick: () => c.replaceChildren(el('div', { class: 'confirm' }, el('span', null, G.t('Erase your island, bag, coins and collection for good?')), el('button', { type: 'button', class: 'danger', id: 'hm-erase-yes', onclick: () => { H.store.erase(); H.store.today(); c.replaceChildren(first); G.ui.toast('Your island was erased. A new one is ready.') } }, G.t('Yes, erase')), el('button', { type: 'button', onclick: () => c.replaceChildren(first) }, G.t('Cancel')))) }, G.t('Erase my island'))
    c.append(first)
  } })
  H.isle = createIsle(G, H)
  H.deco = createDecorate(G, H)
  G.addUpdater(dt => { H.gather.update(dt); H.isle.update(dt); H.deco.update() })
}
