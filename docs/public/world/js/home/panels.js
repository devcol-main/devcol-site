// Bag, collection book, shop and the daily request: the panels, and the stall and villager on the plaza.
import * as D from './data.js'

export function el(tag, attrs, ...kids) {
  const n = document.createElement(tag)
  for (const k in attrs || {}) { if (k.startsWith('on')) n[k] = attrs[k]; else if (attrs[k] !== false && attrs[k] !== undefined) n.setAttribute(k, attrs[k]) }
  n.append(...kids.flat().filter(x => x !== null && x !== undefined))
  return n
}
const KINDS = ['fish', 'shell', 'fruit', 'flower', 'crop', 'seed', 'furniture']

// What the villager wants today: something that can really be found today.
export function requestFor(day, seed, planned) {
  const r = D.daily(day, seed, 5), have = {}
  for (const p of planned) have[p.item.id] = (have[p.item.id] || 0) + 1
  const pool = Object.keys(have).map(id => ({ id, n: Math.min(have[id], 2) }))
  pool.push({ id: 'sardine', n: 2 }, { id: 'minnow', n: 2 })
  const w = pool[(r() * pool.length) | 0]
  return { ...w, pay: Math.max(60, D.ITEM[w.id].price * w.n * 2 + 40) }
}

export function createPanels(G, H) {
  const t = G.t, S = H.store, K = G.kit, L = G.L
  const name = i => (G.lang === 'ko' ? i.ko : i.name)
  H.nameOf = name
  const coins = n => el('span', { class: 'hm-coin' }, n.toLocaleString('en-US'))
  const say = (box, s) => { box.textContent = t(s) }
  const card = (i, sub, ...more) => el('li', { class: 'hm-card' }, el('span', { class: 'hm-icon', 'aria-hidden': 'true' }, i.icon), el('b', null, name(i)), sub ? el('small', null, sub) : null, ...more)

  // ---- top button ----
  const purse = coins(0)
  const btn = el('button', { type: 'button', id: 'btn-bag', 'aria-label': t('Bag'), title: t('Bag') + ' (B)', onclick: () => { btn.blur(); bag.isOpen() ? bag.close() : bag.open() } }, '🎒 ', purse)
  document.getElementById('topbtns').prepend(btn)
  addEventListener('keydown', e => {
    if (e.code !== 'KeyB' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
    if (bag.isOpen()) bag.close(); else if (!G.ui.modalOpen && !G.play.active && H.canOpen()) bag.open()
  })

  // ---- bag and book ----
  const bag = G.ui.createPanel('bag', 'Bag')
  let tab = 'bag'
  const tabs = (list, cur, pick) => el('div', { class: 'hm-tabs', role: 'tablist' }, list.map(([id, label]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(id === cur), onclick: () => pick(id) }, t(label))))
  function drawBag() {
    const d = S.d, kids = [tabs([['bag', 'Bag'], ['book', 'Collection']], tab, id => { tab = id; drawBag() })]
    if (tab === 'bag') {
      kids.push(el('p', { class: 'hm-purse' }, t('Coins'), ' ', coins(d.coins)))
      const own = D.ALL.filter(i => d.bag[i.id]).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind))
      kids.push(own.length ? el('ul', { class: 'hm-grid' }, own.map(i => card(i, '×' + d.bag[i.id], H.useButton ? H.useButton(i, () => bag.close()) : null))) : el('p', { class: 'small' }, t('Your bag is empty. Pick up shells, fruit and flowers, or fish by the water.')))
      const ride = G.player.scene === 'island' ? ['Go to my island', () => H.isle.go()] : ['Back to the main island', () => H.isle.leave()]
      if ((G.save.setting('isle_seen') || S.demo || G.player.scene !== 'island') && G.player.mode === 'walk' && H.isle.mine()) kids.push(el('div', { class: 'row' }, el('button', { type: 'button', class: 'hm-all', id: 'hm-ride', onclick: () => { bag.close(); ride[1]() } }, t(ride[0]))))
      kids.push(el('p', { class: 'small' }, t(S.demo ? 'Demo mode: nothing here is saved.' : 'Saved in this browser only. Clearing browser data also erases your island.')))
    } else for (const p of D.BOOK) {
      const n = p.items.filter(i => d.book[i.id]).length
      kids.push(el('h3', null, t(p.name) + ' ' + n + '/' + p.items.length),
        el('ul', { class: 'hm-grid' }, p.items.map(i => (d.book[i.id] ? card(i, note(i)) : el('li', { class: 'hm-card unknown' }, el('span', { class: 'hm-icon', 'aria-hidden': 'true' }, '?'), el('b', null, '???'), el('small', null, note(i)))))),
        el('p', { class: 'small' }, d.prizes[p.id] ? t('Page complete.') : t('Complete the page:') + ' ' + name(D.ITEM[p.prize]) + ' + ' + p.coins + ' ' + t('coins')))
    }
    bag.body.replaceChildren(...kids)
  }
  const note = i => (i.kind === 'fish' ? t(i.where === 'sea' ? 'Sea' : 'Lake') + ' · ' + t(i.time === 'any' ? 'All day' : i.time === 'day' ? 'Daytime' : 'Night') : i.kind === 'shell' ? t('Beach') : t('Island'))
  bag.onOpen = drawBag

  // ---- shop ----
  const shop = G.ui.createPanel('shop', 'Shop')
  let side = 'buy'
  const msg = el('p', { class: 'msg', role: 'status' })
  const priceBtn = (label, n, enabled, fn) => el('button', { type: 'button', class: 'hm-price', disabled: enabled ? false : '', 'aria-label': label + ' ' + n, onclick: fn }, coins(n))
  function buy(i, n) {
    if (S.d.coins < n) { say(msg, 'Not enough coins.'); G.emit('sfx', 'error'); return }
    if (!S.add(i.id, 1)) { say(msg, 'Your bag cannot hold more of these.'); return }
    S.pay(n); G.emit('sfx', 'coin'); msg.textContent = t('Bought:') + ' ' + name(i); drawShop()
  }
  function sell(i, n) {
    if (!S.take(i.id, n)) return
    S.earn(i.price * n); G.emit('sfx', 'coin'); msg.textContent = t('Sold:') + ' ' + name(i) + ' ×' + n; drawShop()
  }
  function drawShop() {
    const d = S.d, top = shop.body.scrollTop
    const kids = [tabs([['buy', 'Buy'], ['sell', 'Sell']], side, id => { side = id; msg.textContent = ''; drawShop() }), el('p', { class: 'hm-purse' }, t('Coins'), ' ', coins(d.coins)), msg]
    const goods = list => el('ul', { class: 'hm-grid' }, list.map(i => card(i, i.kind === 'seed' ? D.ITEM[i.crop].days + t(' days') : t(i.at === 'in' ? 'Indoors' : i.at === 'out' ? 'Outdoors' : 'Anywhere'), priceBtn(t('Buy') + ' ' + name(i), i.buy, d.coins >= i.buy, () => buy(i, i.buy)))))
    if (side === 'buy') kids.push(el('h3', null, t('Only today')), goods(D.shopToday(S.day)), el('h3', null, t('Seeds')), goods(D.SEEDS), el('h3', null, t('Furniture')), goods(D.FURNITURE.filter(f => f.sale === 'always')))
    else {
      const own = D.ALL.filter(i => d.bag[i.id])
      const loot = own.filter(i => i.kind !== 'seed' && i.kind !== 'furniture'), sum = loot.reduce((a, i) => a + i.price * d.bag[i.id], 0)
      if (loot.length) kids.push(el('div', { class: 'row' }, el('button', { type: 'button', class: 'hm-all', onclick: () => { for (const i of loot) { const n = S.count(i.id); S.take(i.id, n); S.earn(i.price * n) } G.emit('sfx', 'coin'); say(msg, 'Everything you gathered is sold.'); drawShop() } }, t('Sell everything gathered'), ' ', coins(sum))))
      kids.push(own.length ? el('ul', { class: 'hm-grid' }, own.map(i => card(i, '×' + d.bag[i.id], priceBtn(t('Sell') + ' ' + name(i), i.price, true, () => sell(i, 1))))) : el('p', { class: 'small' }, t('You have nothing to sell yet.')))
    }
    shop.body.replaceChildren(...kids); shop.body.scrollTop = top
  }
  shop.onOpen = () => { msg.textContent = ''; drawShop() }

  // ---- daily request ----
  const ask = G.ui.createPanel('request', 'Request of the day')
  const wish = () => requestFor(S.today(), S.d.seed, H.planned || [])
  const done = () => S.d.asked === S.day
  function drawAsk() {
    const w = wish(), i = D.ITEM[w.id], have = S.count(w.id)
    if (done()) { ask.body.replaceChildren(el('p', null, t('Thank you! That was exactly what I needed. Come back tomorrow.')), el('p', { class: 'small' }, t('A new day starts at 00:00 UTC.'))); return }
    ask.body.replaceChildren(
      el('p', null, t('Could you bring me this today?')), el('ul', { class: 'hm-grid' }, card(i, have + ' / ' + w.n)),
      el('p', { class: 'small' }, i.kind === 'fish' ? t(i.where === 'sea' ? 'It lives in the sea.' : 'It lives in the lake.') : t(i.kind === 'shell' ? 'Look along the beach.' : 'Look around the island.')),
      el('div', { class: 'row' }, el('button', { type: 'button', disabled: have >= w.n ? false : '', onclick: () => { if (done() || !S.take(w.id, w.n)) return; S.d.asked = S.day; S.earn(w.pay); G.emit('sfx', 'finish'); drawAsk() } }, t('Hand over'), ' ', coins(w.pay))))
  }
  ask.onOpen = drawAsk

  // ---- on the plaza ----
  const scene = G.scenes.island, PZ = L.PLAZA
  {
    const { x, z } = L.SHOP, y = G.heightAt(x, z), g = K.grp(scene, x, y, z, Math.atan2(PZ.x - x, PZ.z - z))
    K.add(g, K.box(4.6, 1, 1.4), '#9a6a45', 0, 0.5, 0.6); K.add(g, K.box(4.9, 0.14, 1.7), '#f6e7c0', 0, 1.07, 0.6)
    for (const sx of [-2.2, 2.2]) for (const sz of [-1, 1.3]) K.add(g, K.box(0.16, 3, 0.16), '#8a5a3c', sx, 1.5, sz)
    for (let i = 0; i < 6; i++) { const m = K.add(g, K.box(0.84, 0.12, 3.4), i % 2 ? '#ffffff' : '#e2574c', -2.1 + i * 0.84, 3.15, 0.25); m.rotation.x = 0.16 }
    K.add(g, K.box(4.6, 2, 0.12), '#c99a66', 0, 1.3, -1.1)
    ;[['#e2473f', -1.7], ['#ff9a2e', -1], ['#ffd23e', -0.2]].forEach(([c, px]) => { K.add(g, K.box(0.62, 0.22, 0.6), '#b98a5a', px, 1.24, 0.7); for (let i = 0; i < 4; i++) K.add(g, K.ico(0.13, 1), c, px - 0.14 + (i % 2) * 0.28, 1.4, 0.56 + (i >> 1) * 0.28) })
    K.add(g, K.box(0.5, 0.5, 0.5), '#5aa9e6', 1.1, 1.38, 0.6); K.add(g, K.cyl(0.18, 0.14, 0.34, 8), '#e2574c', 1.8, 1.3, 0.6); K.add(g, K.ico(0.24), '#4fbf5e', 1.8, 1.6, 0.6)
    const keeper = K.character({ shirt: '#3fb5a0', hair: '#5a3a22', hairStyle: 'bun', outfit: 'overalls', face: 'happy', backpack: 'none' }); keeper.group.scale.setScalar(K.CHAR_SCALE); keeper.group.position.set(0.3, 0, -0.45); keeper.pose(0, 0); g.add(keeper.group)
    for (const o of [-1.6, 0, 1.6]) { const a = g.rotation.y; G.addCollider(x + Math.cos(a) * o, z - Math.sin(a) * o, 1.5) }
    G.ui.label3d('shop', { x, y: y + 4.1, z, text: 'Shop', sub: 'Seeds, furniture, and a fair price', max: 110, cls: '' })
    G.interact.add({ id: 'shop', x: x + Math.sin(g.rotation.y) * 2.6, z: z + Math.cos(g.rotation.y) * 2.6, r: 3.2, ring: '#5fe3a1', label: 'Open shop', onUse: () => { G.emit('sfx', 'open'); shop.open() } })
  }
  const asker = K.character({ shirt: '#f2b632', pants: '#6b4a8a', hair: '#2b2320', hairStyle: 'bob', outfit: 'skirt', face: 'shy', hat: 'straw', backpack: 'none' })
  {
    const { x, z } = L.REQUEST_SPOT, y = G.heightAt(x, z)
    asker.group.scale.setScalar(K.CHAR_SCALE); asker.group.position.set(x, y, z); asker.group.rotation.y = Math.atan2(PZ.x - x, PZ.z - z); asker.pose(0, 0); scene.add(asker.group)
    G.addCollider(x, z, 0.45)
    const tag = G.ui.label3d('request', { x, y: y + 2.7, z, text: 'Nari', sub: 'Request of the day', max: 60, cls: '' })
    const mark = () => tag.set({ sub: done() ? '' : 'Request of the day' })
    G.on('home', mark); mark()
    G.interact.add({ id: 'request', x, z, r: 3, ring: false, label: 'Talk to Nari', onUse: () => { G.emit('sfx', 'say'); ask.open() } })
  }

  const refresh = () => { purse.textContent = S.d.coins.toLocaleString('en-US') }
  G.on('home', refresh); refresh()
  G.on('home-replaced', () => { if (bag.isOpen()) drawBag(); if (shop.isOpen()) drawShop(); if (ask.isOpen()) drawAsk() })
  return { bag, shop, ask, wish, drawBag, coins, card, msg: say }
}
