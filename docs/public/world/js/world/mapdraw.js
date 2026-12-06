// Shared top-down drawing of the island (land, lake, roads, rail, docks, airstrip, pad, garage, sky isles).
// Used by the big map (world/waypoints.js, 2 px per metre, with labels) and the minimap (world/minimap.js, pre-rendered once).
// Fixed-pixel details (rail dashes, dock width, station squares) are scaled by s / 2 so they look the same at any zoom.
import * as L from '../layout.js'

// opts: { s: pixels per metre, x0, z0: world coordinates of the canvas top-left, labels: draw place and sky isle names }
export function drawIsland(c, G, opts) {
  const { s, x0, z0, labels } = opts, k = s / 2
  const px = x => (x - x0) * s, pz = z => (z - z0) * s
  const ell = (e, grow) => { c.beginPath(); c.ellipse(px(e.x), pz(e.z), (e.rx + grow) * s, (e.rz + grow) * s, 0, 0, Math.PI * 2) }
  c.fillStyle = '#bfe6fb'; c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  c.fillStyle = '#d6f0fd'; L.LAND.forEach(e => { ell(e, 12); c.fill() })
  c.fillStyle = '#f2dc9c'; L.LAND.forEach(e => { ell(e, 2); c.fill() })
  c.fillStyle = '#9bdc7f'; L.LAND.forEach(e => { ell(e, -5); c.fill() })
  c.fillStyle = '#59c9ec'; ell({ x: L.LAKE.x, z: L.LAKE.z, rx: L.LAKE.rx, rz: L.LAKE.rz }, 2); c.fill()
  const H = L.TUNNEL_HILL
  c.fillStyle = '#7fb866'; c.beginPath(); c.arc(px(H.x), pz(H.z), H.r * s, 0, 6.3); c.fill()
  const W = L.PINE_WOODS
  c.fillStyle = 'rgba(63,160,110,0.55)'; c.beginPath(); c.arc(px(W.x), pz(W.z), W.r * s, 0, 6.3); c.fill()
  c.fillStyle = '#f6e7c0'; c.beginPath(); c.arc(px(L.PLAZA.x), pz(L.PLAZA.z), L.PLAZA.r * s, 0, 6.3); c.fill()
  // roads
  const road = (width, style, path) => { c.strokeStyle = style; c.lineWidth = width * s; c.lineCap = 'round'; c.lineJoin = 'round'; path(); c.stroke() }
  const paths = []
  paths.push(() => { ell(L.RING_ROAD, 0) })
  L.ROAD_SPURS.forEach(sp => paths.push(() => { c.beginPath(); sp.pts.forEach((q, i) => (i ? c.lineTo(px(q[0]), pz(q[1])) : c.moveTo(px(q[0]), pz(q[1])))) }))
  const widths = [L.RING_ROAD.width, ...L.ROAD_SPURS.map(sp => sp.width)]
  paths.forEach((p, i) => road(widths[i] + 1.6, '#d9b866', p))
  paths.forEach((p, i) => road(widths[i], '#fff1c9', p))
  // rail
  c.setLineDash([7 * k, 6 * k]); c.strokeStyle = '#59627a'; c.lineWidth = 2.5 * k; ell(L.RAIL, 0); c.stroke(); c.setLineDash([])
  c.fillStyle = '#59627a'; L.STATIONS.forEach(st => { c.fillRect(px(L.RAIL.x + L.RAIL.rx * Math.cos(st.a)) - 5 * k, pz(L.RAIL.z + L.RAIL.rz * Math.sin(st.a)) - 5 * k, 10 * k, 10 * k) })
  // docks, airstrip, pad, garage
  c.strokeStyle = '#a97a4a'; c.lineWidth = 4 * k; L.DOCKS.forEach(d => { c.beginPath(); c.moveTo(px(d.x), pz(d.z)); c.lineTo(px(d.x + Math.sin(d.h) * d.len), pz(d.z + Math.cos(d.h) * d.len)); c.stroke() })
  const A = L.AIRSTRIP
  c.save(); c.translate(px(A.x), pz(A.z)); c.rotate(-A.h); c.fillStyle = '#59627a'; c.fillRect(-A.width / 2 * s, -A.len / 2 * s, A.width * s, A.len * s); c.restore()
  c.fillStyle = '#9aa0b0'; c.beginPath(); c.arc(px(L.LAUNCH_PAD.x), pz(L.LAUNCH_PAD.z), L.LAUNCH_PAD.r * s, 0, 6.3); c.fill()
  c.fillStyle = '#e2574c'; c.fillRect(px(L.GARAGE.x) - 6 * k, pz(L.GARAGE.z) - 6 * k, 12 * k, 12 * k)
  // sky isles (dashed: reached by plane)
  c.font = '700 13px system-ui, sans-serif'; c.textAlign = 'center'
  L.SKY_ISLES.forEach(sk => {
    c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(px(sk.x), pz(sk.z), sk.r * s, 0, 6.3); c.fill()
    c.setLineDash([8 * k, 6 * k]); c.strokeStyle = '#ffffff'; c.lineWidth = 2.5 * k; c.stroke(); c.setLineDash([])
    if (labels) { c.fillStyle = '#3b4a68'; c.fillText(G.t(sk.name + ' (' + sk.y + ' m)'), px(sk.x), pz(sk.z) + sk.r * s + 16) }
  })
  if (!labels) return
  // places
  c.font = '700 13px system-ui, sans-serif'
  const places = [['Garage', L.GARAGE.x - 4, L.GARAGE.z + 22], ['Airstrip', L.AIRSTRIP.x, L.AIRSTRIP.z + L.AIRSTRIP.len / 2 + 14], ['Launch Pad', L.LAUNCH_PAD.x, L.LAUNCH_PAD.z - 14], ['Harbor', 150, 22], ['Lake', L.LAKE.x, L.LAKE.z + 4]]
  places.forEach(q => { c.fillStyle = '#3b4a68'; c.fillText(G.t(q[0]), px(q[1]), pz(q[2])) })
}
