// F only: things to do on the island. Flower breeding, crops, the workshop, robots, the shared lighthouse and the boat race. Rules live in genes.js, farm.js and race.js.
import { THREE, Bag, material, rbox, torus } from './art.js'
import * as G from './genes.js'
import * as F from './farm.js'
import { bloom, crop, GEAR, PARCEL, robot, pools, baked, lighthouse } from './gear.js'
import { race, practice, sane } from './race.js'
const h = (t, a, ...k) => { const e = document.createElement(t); for (const n in a || {}) if (a[n] === undefined || a[n] === false) continue; else if (n.startsWith('on')) e.addEventListener(n.slice(2), a[n]); else e.setAttribute(n, a[n] === true ? '' : a[n]); e.append(...k.flat().filter(c => c !== null && c !== false && c !== undefined)); return e }
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b), PLOTS = [[-0.93, -0.45], [0, -0.45], [0.93, -0.45], [-0.93, 0.45], [0, 0.45], [0.93, 0.45]]
export const GEARS = { sprinkler: { name: '스프링클러', max: 6, foot: [0, 0.4, 0.4] }, cook: { name: '조리기', max: 4, foot: [0, 1, 1], front: 1 }, pack: { name: '포장대', max: 3, foot: [0, 1, 1], front: 1 }, belt: { name: '컨베이어', max: 24, foot: [0, 0.62, 1], front: 1, again: 1, run: 1 }, chest: { name: '상자', max: 4, foot: [0, 1, 0.7], front: 1 }, ship: { name: '출하 상자', max: 1, foot: [0, 1.24, 1.02] }, bot: { name: '로봇', max: 3, foot: [0, 0.84, 0.84] } }
for (const k in GEARS) Object.assign(GEARS[k], { tab: 'farm' }, k === 'belt' ? {} : { sum: ['sprinkler', 'cook', 'pack', 'chest', 'ship', 'bot'], cap: 14 })
// what the whole neighbourhood gathers for the lighthouse. Day by day example neighbours add a little, marked as examples on screen.
export const NEED = { crop: ['작물', 60, 7], made: ['가공품', 30, 3], box: ['선물 상자', 12, 1], flower: ['꽃', 40, 5] }, WORTH = { crop: 1, made: 1, box: 1, flower: 1 }
const sortOf = id => (id.startsWith('f-') ? 'flower' : F.isCrop(id) ? 'crop' : F.isMade(id) ? 'made' : 'box')
const label = id => { if (!id.startsWith('f-')) return F.nameOf(id); const [, s, c] = id.split('-'); return `${G.COLORS[c][0]} ${G.SPECIES[s].name}` }
const okId = id => (id.startsWith('f-') ? (([, s, c]) => !!G.SPECIES[s] && G.colorsOf[s].includes(c))(id.split('-')) : F.isCrop(id) || F.isMade(id) || F.isBox(id))
const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`

export function play(X, scene, mat, C, o) { // o: T terrain, blocked(x, z), key, save, boat
  const root = new THREE.Group(); scene.add(root)
  const tintMat = material({ lambert: true, tint: 1, rim: ['#fffaf0', 0.26, 2.6], glow: [0.1, 0.9] }), pool = pools(root, tintMat), T = o.T; let B = null, farm = null
  // ---- what is remembered besides the pieces ----
  const S = { day: 1, coins: 0, bag: {}, seen: {}, gave: { crop: 0, made: 0, box: 0, flower: 0 }, others: { crop: 0, made: 0, box: 0, flower: 0 }, best: null, at: 0 }
  if (o.save) try { const v = JSON.parse(localStorage.getItem(o.key)), n = (x, m) => (Number.isInteger(x) && x >= 0 && x <= m ? x : 0); if (v && typeof v === 'object') { S.day = n(v.day, 1e6) || 1; S.coins = n(v.coins, 1e9); S.at = n(v.at, 1e15); S.best = sane(v.best); for (const [a, m] of [['bag', okId], ['seen', okId]]) for (const id in v[a] || {}) if (m(id)) S[a][id] = n(v[a][id], 9999); for (const a of ['gave', 'others']) for (const k in NEED) S[a][k] = n(v[a] && v[a][k], 9999) } } catch (e) { /* first visit */ }
  let dirty = false; const save = () => { S.at = Date.now(); if (o.save) try { localStorage.setItem(o.key, JSON.stringify(S)); B.store() } catch (e) { /* private window */ } dirty = false }
  const put = (id, n = 1) => { S.bag[id] = (S.bag[id] || 0) + n; if (S.bag[id] <= 0) delete S.bag[id]; dirty = true }, goods = (f = () => true) => Object.keys(S.bag).filter(f).sort((a, b) => sortOf(a).localeCompare(sortOf(b)))

  // ---- pieces ----
  let seed = [G.forSale(S.day)[0], 0]
  const seedOf = () => ({ s: seed[0], g: G.seedGenes(seed[0])[seed[1]], a: 0, w: 0, f: 0, u: 0 }), int = (v, m) => (Number.isInteger(v) && v >= 0 && v <= m ? v : 0)
  function check(k, d, v = 0) {
    if (k !== 'flower') return F.check(k, d); if (!d || typeof d !== 'object') { const [s, i] = [[2, 0], [1, 0], [1, 1], [0, 2]][v % 4]; return { s, g: G.seedGenes(s)[i], a: 2, w: 0, f: 0, u: 0 } }
    const s = int(d.s, 7), len = G.SPECIES[s].four ? 4 : 3, g = Array.isArray(d.g) && d.g.length === len ? d.g.map(x => int(x, 2)) : G.seedGenes(s)[0], p = Array.isArray(d.p) ? d.p.filter(c => Object.hasOwn(G.COLORS, c)).slice(0, 2) : null
    return { s, g, a: int(d.a, 2), w: d.w ? 1 : 0, f: int(d.f, 5), u: int(d.u, 9), ...(p && p.length ? { p } : {}) }
  }
  const colorOf = d => G.colorOf(d.s, d.g), geo = {}, once = (k, f) => geo[k] || (geo[k] = f()), bag = f => { const b = new Bag({ ao: 0.2 }); f(b, C); return b.geo() }
  const flowerGeo = d => once('fl' + (d.a ? d.s + '-' + d.a : 'sprout'), () => bloom(G.SPECIES[d.s].id, d.a)), hitBox = new THREE.BoxGeometry(0.66, 0.6, 0.66).translate(0, 0.3, 0), bots = new Map()
  function make(k, v, d) {
    const g = new THREE.Group(); let m
    if (k === 'flower' || k === 'belt') { m = new THREE.Mesh(k === 'belt' ? once('belt', () => bag(GEAR.belt)) : d.a ? once('b' + d.s + d.a + colorOf(d), () => baked(flowerGeo(d), G.COLORS[colorOf(d)][1])) : flowerGeo(d), mat); m.visible = false; m.userData.pooled = true; if (k === 'flower') { const p = new THREE.Mesh(hitBox, mat); p.visible = false; g.add(p) } } else { m = new THREE.Mesh(once('g' + k, () => bag(GEAR[k])), mat); m.castShadow = true }
    m.receiveShadow = true; m.userData.body = true; g.add(m); return g
  }
  const ghost = (g, on, red) => { for (const m of g.children) { if (m.userData.pooled) m.visible = on; m.material = on ? red : mat } }
  const gone = i => { const d = i.d; if (!d) return; const l = []; if (i.k === 'belt') l.push(...d.i.splice(0).map(q => q[0])); else for (const a of [d.i, d.o, d.h]) if (a) l.push(...a.splice(0)); if (d.c) { l.push(...(i.k === 'cook' || i.k === 'pack' ? [d.c] : [])); d.c = '' } l.forEach(id => put(id)); if (l.length) toast(`안에 있던 ${l.length}개를 가방에 넣었습니다`) }

  // ---- seeds for sale today, shown while a new flower is in the hand ----
  const seeds = h('div', { class: 'seeds' })
  function drawSeeds() { seeds.replaceChildren(h('p', { class: 'cap' }, '오늘 파는 씨앗. 내일은 다른 꽃이 나옵니다.'), h('div', { class: 'seedrow' }, G.forSale(S.day).map(s => h('div', { class: 'swatch', role: 'group', 'aria-label': G.SPECIES[s].name }, h('span', {}, G.SPECIES[s].name), G.seedGenes(s).map((g, i) => { const c = G.COLORS[G.colorOf(s, g)]; return h('button', { type: 'button', class: 'dot', title: `${c[0]} ${G.SPECIES[s].name}`, 'aria-label': `${c[0]} ${G.SPECIES[s].name}`, 'aria-pressed': String(seed[0] === s && seed[1] === i), style: '--c:' + c[1], onclick: () => { seed = [s, i]; B.redress(seedOf()); drawSeeds() } }) }))))) }
  drawSeeds()

  // ---- panel ----
  const sheet = h('section', { class: 'sheet', hidden: true, 'aria-live': 'off' }), tip = h('div', { class: 'toast', role: 'status' }); let open = null, sig = '', tipT = 0, sel = null
  const toast = t => { tip.textContent = t; tip.classList.add('on'); tipT = 4.5 }
  const btn = (t, fn, a = {}) => h('button', { type: 'button', ...a, onclick: () => { fn(); draw(true) } }, t), P = (...t) => h('p', {}, ...t), row = (...b) => h('div', { class: 'row' }, ...b)
  const at2 = new THREE.Vector3(); let home = null // the camera looks at the lighthouse while its panel is open
  function aim(f, piece) {
    const w = X.want; if (!w) return; if (home && f !== views.light) { Object.assign(w, home); home = null } else if (!home && f === views.light) { home = { ...w }; Object.assign(w, { x: -13.5, y: innerWidth < 700 ? 0.2 : 4.4, z: -25, yaw: innerWidth < 700 ? 0.78 : 0.86, pitch: 0.12, dist: innerWidth < 700 ? 25 : 20 }) }
    if (!piece) { sheet.classList.remove('left'); return } sheet.classList.toggle('left', at2.copy(piece.g.position).project(X.cam).x > 0.2)
    if (innerWidth < 700) { const d = 4.5 + w.dist * 0.06; w.x = Math.max(-14, Math.min(14, piece.x + Math.sin(w.yaw) * d)); w.z = Math.max(-12, Math.min(14, piece.z + Math.cos(w.yaw) * d)); w.dist = Math.min(w.dist, 30); if (X.free) X.free() }
  }
  function show(f, piece = null) { if (f && piece !== sel || f !== open) aim(f, piece); open = f; sel = piece; sheet.hidden = !f; document.body.classList.toggle('sheeted', !!f); sheet.scrollTop = 0; draw(true); if (X.sync) X.sync() }
  function draw(force) {
    if (!open) return; const v = open(); if (!v) return show(null); const s = v.sig || ''; if (!force && s === sig) return; if (!force && sheet.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return; sig = s
    const f = sheet.contains(document.activeElement) ? [...sheet.querySelectorAll('button,select')].indexOf(document.activeElement) : -1, top = sheet.scrollTop
    sheet.replaceChildren(h('div', { class: 'top' }, h('h2', {}, v.title), h('button', { type: 'button', class: 'x', 'aria-label': '닫기', onclick: () => show(null) }, '닫기')), ...v.body.flat().filter(Boolean)); sheet.scrollTop = top
    if (f >= 0) { const l = sheet.querySelectorAll('button,select'); (l[Math.min(f, l.length - 1)] || l[0]).focus({ preventScroll: true }) }
  }
  const list = k => B.live.filter(i => i.k === k), alive = i => B.items.includes(i), near = (i, r) => list('flower').filter(j => Math.hypot(j.x - i.x, j.z - i.z) < r)
  const water = l => { let n = 0; for (const j of l) if (!j.d.w) { j.d.w = 1; n++ } dirty = true; toast(n ? `${n}송이에 물을 주었습니다` : '이미 물을 주었습니다') }
  const cards = {
    flower: i => { const d = i.d, c = colorOf(d), n = G.SPECIES[d.s].name, mates = near(i, G.REACH).filter(j => j !== i && j.d.s === d.s && j.d.a === 2).length, p = d.p
      return { title: d.a ? `${G.COLORS[c][0]} ${n}` : `${n} 새싹`, sig: [d.a, d.w, d.f, mates].join(), body: [P(d.a === 2 ? (d.w ? '물을 머금었습니다. 아침에 옆에 새싹이 날 수도 있습니다. ' : '물을 주면 밤사이 씨를 맺을 수 있습니다. ') + (mates ? `바로 옆에 같은 꽃이 ${mates}송이 있습니다.` : '옆에 같은 꽃이 없어서 자기와 같은 꽃만 늘립니다.') : d.a ? '내일 핍니다.' : '아직 무슨 색인지 모릅니다.'), p && P('부모: ' + (p.length > 1 ? p.map(k => G.COLORS[k][0]).join(', ') : `${G.COLORS[p[0]][0]} 혼자`)),
        row(btn('물 주기', () => water([i])), btn('근처 모두 물 주기', () => water(near(i, 4))), d.a === 2 && btn('꺾기', () => { put(`f-${d.s}-${c}`); d.a = 1; toast(`${josa(n, '을', '를')} 가방에 넣었습니다. 내일 다시 핍니다.`) }), btn('친구가 물 주기 (예시)', () => { for (const j of near(i, 4)) { j.d.w = 1; j.d.f = Math.min(5, j.d.f + 1) } dirty = true; toast('친구가 근처 꽃에 물을 주었습니다. 새싹이 날 확률이 올라갑니다.') }))] } },
    garden: i => { const p = i.d.p, r = p.filter(F.ripe).length, e = p.filter(q => !q).length
      return { title: '텃밭', sig: JSON.stringify(p), body: [h('ul', { class: 'plots' }, p.map(q => h('li', {}, q ? [h('b', {}, F.CROPS[q.c].name), F.ripe(q) ? '다 익음' : `${q.g}/${F.CROPS[q.c].days}일${q.w ? ', 물 줌' : ', 목마름'}`] : [h('b', {}, '빈 밭'), '']))), row(btn('모두 물 주기', () => { p.forEach(q => { if (q && !F.ripe(q)) q.w = 1 }); dirty = true }, { disabled: !p.some(q => q && !q.w && !F.ripe(q)) }), btn('모두 거두기', () => { let n = 0; p.forEach((q, k) => { if (F.ripe(q)) for (const id of farm.harvest(i, k)) { put(id); n++ } }); toast(`${n}개를 거두어 가방에 넣었습니다`) }, { disabled: !r })),
        e > 0 && P(`빈 밭 ${e}칸에 심기. 딸기와 토마토는 거둔 뒤에도 다시 열립니다.`), e > 0 && row(Object.keys(F.CROPS).map(c => btn(`${F.CROPS[c].name} ${F.CROPS[c].days}일`, () => { p.forEach((q, k) => { if (!q) p[k] = { c, g: 0, w: 0 } }); dirty = true })))] } },
    cook: i => machine(i, '작물을 하나씩 가공합니다. 값이 2.2배가 됩니다.', F.isCrop), pack: i => machine(i, '가공품 두 개를 선물 상자 하나로 묶습니다. 두 값을 더한 것보다 1.3배 비쌉니다.', F.isMade),
    chest: i => ({ title: '상자', sig: i.d.i.join(), body: [P(`${i.d.i.length}/${F.KEEP.chest}개. ${sum(i.d.i)}`), row(btn('모두 꺼내기', () => i.d.i.splice(0).forEach(id => put(id)), { disabled: !i.d.i.length }), btn('가방에서 넣기', () => fill(i, id => !id.startsWith('f-')), { disabled: !goods(id => !id.startsWith('f-')).length }))] }),
    ship: i => ({ title: '출하 상자', sig: S.coins + goods().join(), body: [P(`넣은 물건은 바로 코인이 됩니다. 지금 ${S.coins.toLocaleString()}코인.`), row(btn('가방에서 모두 넣기', () => fill(i, id => !id.startsWith('f-')), { disabled: !goods(id => !id.startsWith('f-')).length }))] }),
    sprinkler: () => ({ title: '스프링클러', body: [P('아침마다 2 m 안의 텃밭에 물을 줍니다. 꽃에는 주지 않습니다.')] }), belt: i => ({ title: '컨베이어', sig: String(!!farm.link(i)), body: [P(farm.link(i) ? `화살표 쪽의 ${josa(B_NAME(farm.link(i).k), '으로', '로').replace('컨베이어으로', '컨베이어로')} 넘깁니다.` : '화살표 앞에 받을 곳이 없습니다. 기계, 상자, 다른 컨베이어를 이어 주세요.')] }),
    bot: i => botCard(i),
  }
  const B_NAME = k => GEARS[k].name, sum = l => { const n = {}; l.forEach(id => { n[F.nameOf(id)] = (n[F.nameOf(id)] || 0) + 1 }); return Object.entries(n).map(([a, b]) => `${a} ${b}`).join(', ') }
  const fill = (i, f) => { let n = 0; for (const id of goods(f)) while (S.bag[id] && farm.give(i, id)) { put(id, -1); n++ } toast(n ? `${n}개를 넣었습니다` : '더 넣을 자리가 없습니다') }
  function machine(i, text, f) { const d = i.d, to = farm.link(i); return { title: GEARS[i.k].name, sig: JSON.stringify([d.i, d.o, d.c, Math.ceil(d.t / 3), !!to]), body: [P(text), P(d.c ? `만드는 중: ${F.nameOf(d.c)}. ` : '', d.i.length ? `기다림: ${sum(d.i)}. ` : '', d.o.length ? `완성: ${sum(d.o)}. ` : '', !d.c && !d.i.length && !d.o.length ? '비어 있습니다. ' : '', to ? `완성품은 앞의 ${josa(B_NAME(to.k), '으로', '로').replace('컨베이어으로', '컨베이어로')} 갑니다.` : '앞에 이어진 곳이 없어 6개까지 쌓입니다.'), row(btn('가방에서 넣기', () => fill(i, f), { disabled: !goods(f).length }), btn('완성품 꺼내기', () => d.o.splice(0).forEach(id => put(id)), { disabled: !d.o.length }))] } }
  const argName = (w, a) => (w === 'pick' ? (a === 'any' ? '아무 작물' : F.CROPS[a].name) : w === 'sow' ? F.CROPS[a].name : a ? GEARS[a].name : '')
  function botCard(i) {
    const b = i.d.b, s = farm.run.get(i.n), pickS = (v, l, fn, name) => { const e = h('select', { 'aria-label': name }, l.map(([a, t]) => h('option', { value: a, selected: a === v }, t))); e.onchange = () => { fn(e.value); dirty = true; if (s) { s.job = s.path = null; s.act = 0; s.wait = 0 } e.blur(); draw(true) }; return e }
    return { title: '로봇', sig: JSON.stringify([b, i.d.h, s && s.line, s && s.say]), body: [P(`위에서부터 보고, 지금 할 수 있는 첫 줄을 합니다. 9 m 안에서 일하고 한 번에 ${F.HANDS}개를 듭니다.`),
      h('ol', { class: 'code' }, b.map((q, k) => h('li', { class: s && s.line === k ? 'now' : '' }, pickS(q[2], Object.entries(F.IF), v => { q[2] = v }, `${k + 1}번 줄 조건`), pickS(q[0], Object.entries(F.DO), v => { q[0] = v; q[1] = F.ARG[v][0] }, `${k + 1}번 줄 할 일`), q[1] ? pickS(q[1], F.ARG[q[0]].map(a => [a, argName(q[0], a)]), v => { q[1] = v }, `${k + 1}번 줄 대상`) : h('span', {}), btn('↑', () => { b.splice(k - 1, 0, b.splice(k, 1)[0]); dirty = true }, { disabled: !k, 'aria-label': `${k + 1}번 줄 위로` }), btn('✕', () => { b.splice(k, 1); dirty = true }, { 'aria-label': `${k + 1}번 줄 지우기` })))),
      P('지금: ', !s ? '' : s.job ? `${F.DO[s.job.b[0]]}${s.job.b[1] ? ', ' + argName(...s.job.b) : ''}` : s.say || '준비 중', i.d.h.length ? `. 들고 있는 것: ${sum(i.d.h)}` : ''), row(btn('줄 추가', () => { b.push(['put', 'chest', '']); dirty = true }, { disabled: b.length >= F.BLOCKS }), i.d.h.length > 0 && btn('든 것 받기', () => i.d.h.splice(0).forEach(id => put(id))))] }
  }
  const total = k => Math.min(NEED[k][1], S.gave[k] + S.others[k]), share = () => Object.keys(NEED).reduce((n, k) => n + total(k) / NEED[k][1], 0) / 4, level = () => { const p = share(); return p >= 0.999 ? 3 : p >= 0.6 ? 2 : p >= 0.25 ? 1 : 0 }
  const views = {
    bag: () => { const l = goods(), sell = l.filter(id => !id.startsWith('f-')); return { title: '가방', sig: JSON.stringify(S.bag) + S.coins, body: [P(`${S.day}일째, ${S.coins.toLocaleString()}코인`), l.length ? h('ul', { class: 'bag' }, l.map(id => h('li', {}, id.startsWith('f-') && h('i', { style: '--c:' + G.COLORS[id.split('-')[2]][1] }), `${label(id)} ${S.bag[id]}`, F.isBox(id) && ` (${F.priceOf(id)}코인)`))) : P('비어 있습니다. 텃밭이나 꽃을 눌러 보세요.'), sell.length > 0 && row(btn(`꽃 빼고 모두 팔기, ${sell.reduce((n, id) => n + F.priceOf(id) * S.bag[id], 0).toLocaleString()}코인`, () => { for (const id of sell) { S.coins += F.priceOf(id) * S.bag[id]; delete S.bag[id] } dirty = true }))] } },
    book: () => { const n = Object.keys(S.seen).length, all = G.colorsOf.flat().length; return { title: `꽃 수첩 ${n}/${all}`, sig: String(n), body: [P('핀 것을 본 색만 적힙니다. 어떤 부모에서 나오는지는 적혀 있지 않습니다.'), h('ul', { class: 'book' }, G.SPECIES.map((s, k) => { const got = G.colorsOf[k].filter(c => S.seen[`f-${k}-${c}`]); return h('li', {}, h('b', {}, s.name), h('span', { class: 'dots' }, got.map(c => h('i', { style: '--c:' + G.COLORS[c][1], title: G.COLORS[c][0], role: 'img', 'aria-label': G.COLORS[c][0] })), G.colorsOf[k].slice(got.length).map(() => h('i', { class: 'no', role: 'img', 'aria-label': '아직 모름' }, '?')))) }))] } },
    light: () => { const v = level(), kind = id => sortOf(id); return { title: '함께 짓는 등대', sig: JSON.stringify([S.gave, S.others, S.bag]), body: [P(v === 3 ? '다 지었습니다. 저녁이 되면 모든 섬에서 불빛이 보입니다.' : `모든 섬이 같이 재료를 모읍니다. 지금 ${Math.floor(share() * 100)}%, 공사 ${v + 1}단계입니다.`), h('ul', { class: 'need' }, Object.keys(NEED).map(k => { const mine = goods(id => kind(id) === k), c = mine.reduce((n, id) => n + S.bag[id], 0), left = NEED[k][1] - total(k); return h('li', {}, h('b', {}, NEED[k][0]), h('progress', { max: NEED[k][1], value: total(k), 'aria-label': NEED[k][0] }), h('span', {}, `${total(k)}/${NEED[k][1]}`), btn(left ? `${Math.min(left, c)}개 보내기` : '다 모음', () => { let n = Math.min(left, c); S.gave[k] += n; for (const id of mine) { const q = Math.min(n, S.bag[id]); if (q) put(id, -q); n -= q } beacon.set(level()); if (level() === 3) toast('등대가 완성되었습니다') }, { disabled: !left || !c })) })), P(`내가 보낸 것 ${Object.values(S.gave).reduce((a, b) => a + b, 0)}개, 이웃(예시) ${Object.values(S.others).reduce((a, b) => a + b, 0)}개. 이웃은 하루가 지날 때마다 조금씩 보냅니다.`)] } },
    race: () => ({ title: '배 경주', sig: String(S.best && S.best.t), body: [P('섬을 한 바퀴 돕니다. 하얀 고리가 뜬 문을 순서대로 지나세요. 상대는 저장된 기록이라 혼자 있어도 겨룰 수 있습니다.'), P(S.best ? `내 최고 기록 ${clock(S.best.t)}` : '아직 내 기록이 없습니다.', ` 연습 기록 ${clock(lap().t)}`), row(btn('연습 기록과 겨루기', () => go(lap())), S.best && btn('내 최고 기록과 겨루기', () => go(S.best)))] }),
  }
  let report = null; const news = () => ({ title: `${S.day}일째 아침`, body: [h('ul', { class: 'news' }, report.map(t => h('li', {}, t))), row(btn('하루 더 보내기', nextDay))] })

  // ---- a night passes ----
  let sold = [0, 0]
  function nextDay() {
    sold = [0, 0]; farm.skip(F.AWAY); const fl = list('flower'), before = new Set(Object.keys(S.seen)), wet = fl.filter(i => i.d.a === 2 && i.d.w).length
    const born = G.night(fl, (x, z) => { const a0 = Math.random() * 6.28; for (const r of [0.85, 1.1, 1.3]) for (let k = 0; k < 14; k++) { const a = a0 + k * 0.449, u = Math.round((x + Math.cos(a) * r) * 4) / 4, v = Math.round((z + Math.sin(a) * r) * 4) / 4; if (B.items.filter(i => i.k === 'flower').length < o.maxFlowers && !B.why('flower', u, v, 0, 1)) { const i = B.put_in({ k: 'flower', x: u, z: v, d: { s: 0, g: [0, 0, 1, 0], a: 0 } }); if (i) { spare.push(i); return [u, v, i] } } } return null }, Math.random)
    born.forEach((b, k) => { Object.assign(spare[k].d, b.d); if (!b.d.p) delete spare[k].d.p }); spare.length = 0
    const r = farm.morning(); S.day++; for (const k in NEED) S.others[k] = Math.min(NEED[k][1], S.others[k] + NEED[k][2]); seed = [G.forSale(S.day)[0], 0]; drawSeeds(); redo(); const fresh = look(), full = fl.length >= o.maxFlowers
    report = [born.length ? `새싹 ${born.length}개가 났습니다` : wet ? '물을 준 꽃이 있지만 오늘은 새싹이 없습니다' : '물을 준 꽃이 없어 새싹이 나지 않았습니다', full && `꽃은 ${o.maxFlowers}송이까지 심을 수 있어 더 늘지 않습니다`, ...fresh.filter(id => !before.has(id)).map(id => `처음 본 꽃: ${label(id)}`), r > 0 && `작물 ${r}칸이 익었습니다`, sold[0] > 0 && `밤새 ${sold[0]}개를 팔아 ${sold[1].toLocaleString()}코인을 벌었습니다`, `오늘의 씨앗: ${G.forSale(S.day).map(s => G.SPECIES[s].name).join(', ')}`].filter(Boolean)
    beacon.set(level()); save(); B.forget(); show(news)
  }
  const spare = [], look = () => { const l = []; for (const i of list('flower')) if (i.d.a === 2) { const id = `f-${i.d.s}-${colorOf(i.d)}`; if (!S.seen[id]) { S.seen[id] = 1; l.push(id) } } return l }
  const redo = () => { B.redo(); farm.layout() }

  // ---- lighthouse and boats ----
  const beacon = lighthouse(root, mat, C, -1.2); beacon.set(level())
  const RC = race(X, scene, mat, material({ lambert: true, fade: 0.45, rim: ['#ffffff', 0.8, 1.5], glow: [0.1, 0.5] }), o.boat.geometry, C, { finished(r) { const b = !S.best || r.t < S.best.t; result = { r, best: b, was: S.best && S.best.t }; if (b) { S.best = r; save() } hud(true) } })
  let laps = {}, result = null; const lap = () => laps[T.size] || (laps[T.size] = practice())
  const time = h('b', {}), info = h('span', {}), hold = (t, name, dn, up) => { const b = h('button', { type: 'button', 'aria-label': name }, t); b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId) } catch (x) { /* synthetic pointer */ } dn() }; b.onpointerup = b.onpointercancel = up; b.oncontextmenu = e => e.preventDefault(); return b }
  const pads = h('div', { class: 'pads' }, hold('◀', '왼쪽', () => RC.steer(1), () => RC.steer(0)), hold('▶', '오른쪽', () => RC.steer(-1), () => RC.steer(0))), done = h('div', { class: 'done', hidden: true }), hudE = h('div', { class: 'race', hidden: true }, h('div', { class: 'time' }, time, info, h('button', { type: 'button', onclick: () => quit() }, '그만')), done, pads); let rival = null
  function go(r) { rival = r; result = null; show(null); done.hidden = true; pads.hidden = false; hudE.hidden = false; document.body.classList.add('racing'); o.boat.visible = false; RC.start(r) }
  function quit() { RC.stop(); hudE.hidden = true; document.body.classList.remove('racing'); o.boat.visible = true; if (X.sync) X.sync() }
  function hud(end) { const s = RC.state; time.textContent = s.wait > 0 ? String(Math.ceil(s.wait)) : clock(s.t); info.textContent = s.wait > 0 ? '준비' : `문 ${Math.min(s.n, 10)}/10`; if (!end) return; pads.hidden = true; done.hidden = false; const d = result.r.t - rival.t; done.replaceChildren(h('h2', {}, clock(result.r.t)), h('p', {}, `${d < 0 ? `상대보다 ${(-d).toFixed(2)}초 빨랐습니다.` : `상대보다 ${d.toFixed(2)}초 늦었습니다.`}${result.best ? ' 내 최고 기록입니다.' : ''}`), row(h('button', { type: 'button', onclick: () => go(rival) }, '다시'), h('button', { type: 'button', onclick: quit }, '섬으로'))); done.querySelector('button').focus() }
  const keys = new Set(), steer = () => { RC.steer((keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0) - (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0)); RC.brake(keys.has('ArrowDown') || keys.has('KeyS')) }
  addEventListener('keydown', e => { if (!RC.on) { if (e.key === 'Escape' && open) show(null); return } if (e.code === 'Escape') return quit(); if (/^(Arrow|Key[ADS])/.test(e.code)) { keys.add(e.code); steer(); e.preventDefault() } }); addEventListener('keyup', e => { if (keys.delete(e.code)) steer() }); addEventListener('blur', () => { keys.clear(); steer() })

  // ---- drawing every frame ----
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); ring.visible = false; root.add(ring)
  const M = new THREE.Matrix4(), L = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), small = new THREE.Vector3(0.9, 0.9, 0.9)
  const place = (i, x, y, z, s = one, turn = 0) => { const a = i.g.rotation.y, c = Math.cos(a), k = Math.sin(a); return M.compose(v.set(i.g.position.x + x * c + z * k, i.g.position.y + y, i.g.position.z - x * k + z * c), q.setFromAxisAngle(up, a + turn), s) }
  const parcel = (id, m) => { const k = F.isCrop(id) ? 'crop' : F.isMade(id) ? 'jar' : 'box'; pool.add('p' + k, () => bag(PARCEL[k]), m, k === 'box' ? C.red : F.CROPS[k === 'crop' ? id : id.slice(5)].tint) }
  function paint(t, dt) {
    pool.begin()
    for (const i of B.live) {
      const d = i.d
      if (i.k === 'flower') { pool.add(d.a ? `f${d.s}${d.a}` : 'sprout', () => flowerGeo(d).clone(), place(i, 0, 0, 0, one, i.n * 1.7), G.COLORS[colorOf(d)][1]); if (d.w) pool.add('drop', () => bag(PARCEL.drop), place(i, 0, 0, 0, one, i.n)) }
      else if (i.k === 'garden') d.p.forEach((p, k) => { if (!p) return; const [x, z] = PLOTS[k], s = p.g >= F.CROPS[p.c].days ? 2 : p.g ? 1 : 0; pool.add('c' + p.c + s, () => crop(p.c, s), place(i, x, 0, z, one, k * 1.57)); if (p.w) pool.add('wet', () => { const b = new Bag(); b.put(rbox(0.8, 0.03, 0.76, 0.014, 1), '#4b3428', 0, 0.292, 0); return b.geo() }, place(i, x, 0, z)) })
      else if (i.k === 'belt') { pool.add('belt', () => once('belt', () => bag(GEAR.belt)).clone(), place(i, 0, 0, 0)); for (const [id, k] of d.i) parcel(id, place(i, 0, 0.28, k - 0.5, small)) }
      else if (i.k === 'cook' || i.k === 'pack') { i.g.scale.y = d.c ? 1 + Math.sin(t * 10) * 0.018 : 1; if (d.o.length) parcel(d.o[0], place(i, 0, 0.44, 0.44, small)) }
    }
    for (const [n, s] of farm.run) {
      let m = bots.get(n); if (!m) { m = new THREE.Mesh(once('bot', () => bag(robot)), mat); m.castShadow = true; root.add(m); bots.set(n, m); m.userData.y = null } const i = farm.list.find(j => j.n === n); m.visible = !!i; if (!i) continue
      const y = T.y(s.x, s.z) + (Math.max(Math.abs(s.x), Math.abs(s.z)) < 4.8 ? 0.1 : 0.04), b = m.userData; b.y = b.y === null ? y : b.y + (y - b.y) * Math.min(1, dt * 12); const da = Math.atan2(Math.sin(s.h - m.rotation.y), Math.cos(s.h - m.rotation.y)); m.rotation.y += da * Math.min(1, dt * 10); m.rotation.x = s.act > 0 ? Math.sin(Math.min(1, s.act / 0.7) * 3.14) * 0.4 : s.path ? 0.1 : 0; m.position.set(s.x, b.y + Math.sin(t * 2.6 + n) * 0.03, s.z)
      i.d.h.forEach((id, k) => { L.compose(v.set(s.x + Math.sin(m.rotation.y) * 0.36, b.y + 0.3 + k * 0.2, s.z + Math.cos(m.rotation.y) * 0.36), q.setFromAxisAngle(up, m.rotation.y), small); parcel(id, L) })
    }
    for (const [n, m] of bots) if (!farm.run.has(n)) { root.remove(m); bots.delete(n) }
    pool.end(); ring.visible = !!sel && alive(sel); if (ring.visible) { ring.position.copy(sel.g.position); ring.position.y += 0.08; ring.scale.setScalar(sel.k === 'garden' ? 1.95 : sel.k === 'flower' ? 0.55 : 0.85) }
  }
  let acc = 0, tSave = 0, tDraw = 0
  return {
    kinds: GEARS, make, ghost, gone, check, seeds, fresh: k => (k === 'flower' ? seedOf() : F.fresh[k] ? F.fresh[k]() : undefined), root, S, get farm() { return farm }, race: RC, views, show, nextDay, sheet, hud: hudE, toast: tip, level, share, lap,
    buttons: [['가방', 'bag'], ['꽃 수첩', 'book'], ['등대', 'light'], ['배 경주', 'race']].map(([n, k]) => h('button', { type: 'button', onclick: () => show(views[k]) }, n)).concat(h('button', { type: 'button', onclick: nextDay }, '하루 보내기')),
    changed() { if (farm) farm.layout(); if (sel && !alive(sel)) show(null) },
    tap(i) { if (!i || !cards[i.k]) { if (sel) show(null); return false } show(() => (alive(i) ? cards[i.k](i) : null), i); return true },
    start(b) {
      B = b; farm = F.farm({ items: () => B.live, rectOf: B.rectOf, blocked: o.blocked, step: (x, z, u, w) => Math.abs(T.y(x, z) - T.y(u, w)) < 0.42 * Math.hypot(u - x, w - z) + 0.01, sold(p) { S.coins += p; sold[0]++; sold[1] += p; dirty = true } }); farm.layout(); look()
      const gap = S.at ? (Date.now() - S.at) / 1000 : 0; if (gap > 30) { sold = [0, 0]; farm.skip(Math.min(gap, F.AWAY)); if (sold[0]) toast(`자리를 비운 동안 ${sold[0]}개를 팔아 ${sold[1].toLocaleString()}코인을 벌었습니다`) }
      addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save() })
    },
    tick(t, dt) {
      acc = Math.min(1, acc + dt); while (acc >= 0.05) { acc -= 0.05; if (farm.step(0.05)) dirty = true } if ((tSave += dt) > 5) { tSave = 0; if (dirty && !B.held) save() } if (tipT > 0 && (tipT -= dt) <= 0) tip.classList.remove('on')
      if ((tDraw += dt) > 0.3) { tDraw = 0; draw() } if (X.indoor) return; paint(t, dt); beacon.tick(t); if (RC.on) { RC.tick(dt, t); if (!result) hud() }
    },
  }
}
