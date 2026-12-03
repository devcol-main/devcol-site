<script setup lang="ts">
import { computed, ref } from 'vue'

// Small SVG charts for wiki pages, written straight into Markdown:
//   <WikiChart type="bar" title="..." :categories="['2','3']" :series="[{ name: '2d6', values: [2.8, 5.6] }]" unit="%" />
//   <WikiChart type="line" title="..." :series="[{ name: 'k = 100', points: [[0, 1], [100, 0.5]] }]" x-label="Defense" />
//   <WikiChart type="timeline" title="..." :rows="[{ label: 'Parry', start: 0, end: 200, series: 0 }]" :domain="[-200, 400]" unit=" ms" />
// Series colors are categorical slots 1-3 (validated adjacent and all-pairs, light and dark); the page's
// own table is the table view, so every chart sits next to the numbers it draws.
type BarSeries = { name: string; values: number[] }
type LineSeries = { name: string; points: [number, number][] }
type Row = { label: string; start: number; end: number; series?: number; note?: string }

const props = withDefaults(
  defineProps<{
    type?: 'bar' | 'line' | 'timeline'
    title: string
    caption?: string
    categories?: string[]
    series?: (BarSeries | LineSeries)[]
    rows?: Row[]
    rowSeries?: string[]
    domain?: [number, number]
    marker?: { x: number; label: string }
    unit?: string
    xLabel?: string
    yLabel?: string
    decimals?: number
    yMax?: number
  }>(),
  { type: 'bar', unit: '', decimals: 1 },
)

const W = 640
const pad = { l: 52, r: 16, t: 16, b: 44 }
const H = computed(() => (props.type === 'timeline' ? pad.t + pad.b + (props.rows?.length ?? 0) * 34 : 280))
const plotW = W - pad.l - pad.r
const plotH = computed(() => H.value - pad.t - pad.b)

const fmt = (v: number) => `${Number(v.toFixed(props.decimals)).toLocaleString('en-US')}${props.unit}`

function niceMax(v: number) {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}
function ticks(min: number, max: number, count = 4) {
  // Round steps (1, 2, 2.5, 5 × 10^n) so axis labels never read 66.7
  const rough = (max - min) / count
  const mag = Math.pow(10, Math.floor(Math.log10(rough)))
  const step = ([1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough - 1e-9) ?? rough)
  const out: number[] = []
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9; v += step) out.push(Number(v.toFixed(6)))
  return out
}

// ---- bar
const bars = computed(() => (props.series ?? []) as BarSeries[])
const barMax = computed(() => props.yMax ?? niceMax(Math.max(0, ...bars.value.flatMap((s) => s.values))))
const barGeom = computed(() => {
  const cats = props.categories ?? []
  const n = bars.value.length || 1
  const band = plotW / Math.max(cats.length, 1)
  const inner = Math.min(band * 0.72, 26 * n + 2 * (n - 1))
  const bw = (inner - 2 * (n - 1)) / n
  return cats.flatMap((c, ci) =>
    bars.value.map((s, si) => {
      const v = s.values[ci] ?? 0
      const h = (v / barMax.value) * plotH.value
      const x = pad.l + band * ci + (band - inner) / 2 + si * (bw + 2)
      return { key: `${ci}-${si}`, x, y: pad.t + plotH.value - h, w: bw, h, si, label: `${c}`, name: s.name, v }
    }),
  )
})
const barPath = (b: { x: number; y: number; w: number; h: number }) => {
  const r = Math.min(4, b.w / 2, b.h)
  const yb = b.y + b.h
  return `M${b.x},${yb}V${b.y + r}Q${b.x},${b.y} ${b.x + r},${b.y}H${b.x + b.w - r}Q${b.x + b.w},${b.y} ${b.x + b.w},${b.y + r}V${yb}Z`
}

// ---- line
const lines = computed(() => (props.series ?? []) as LineSeries[])
const xDom = computed<[number, number]>(() => {
  if (props.domain) return props.domain
  const xs = props.type === 'timeline' ? (props.rows ?? []).flatMap((r) => [r.start, r.end]) : lines.value.flatMap((s) => s.points.map((p) => p[0]))
  return [Math.min(0, ...xs), Math.max(...xs)]
})
const lineMax = computed(() => props.yMax ?? niceMax(Math.max(0, ...lines.value.flatMap((s) => s.points.map((p) => p[1])))))
const sx = (x: number) => pad.l + ((x - xDom.value[0]) / (xDom.value[1] - xDom.value[0])) * plotW
const sy = (y: number, max: number) => pad.t + plotH.value - (y / max) * plotH.value
const linePaths = computed(() => lines.value.map((s) => s.points.map((p, i) => `${i ? 'L' : 'M'}${sx(p[0])},${sy(p[1], lineMax.value)}`).join('')))

// ---- timeline
const rowGeom = computed(() =>
  (props.rows ?? []).map((r, i) => ({ ...r, y: pad.t + i * 34 + 6, x: sx(r.start), w: Math.max(3, sx(r.end) - sx(r.start)), si: r.series ?? 0 })),
)

// ---- hover
const tip = ref<{ x: number; y: number; text: string } | null>(null)
const root = ref<HTMLElement>()
function show(e: MouseEvent | FocusEvent, text: string) {
  const box = root.value?.getBoundingClientRect()
  const t = (e.target as Element).getBoundingClientRect()
  if (!box) return
  tip.value = { x: t.left + t.width / 2 - box.left, y: t.top - box.top, text }
}
const hide = () => (tip.value = null)
const hover = ref<number | null>(null)
function lineHover(e: MouseEvent) {
  const svg = (e.currentTarget as SVGElement).closest('svg')!
  const r = svg.getBoundingClientRect()
  const x = ((e.clientX - r.left) / r.width) * W
  const xv = xDom.value[0] + ((x - pad.l) / plotW) * (xDom.value[1] - xDom.value[0])
  const pts = lines.value[0]?.points ?? []
  if (!pts.length) return
  let best = 0
  pts.forEach((p, i) => { if (Math.abs(p[0] - xv) < Math.abs(pts[best][0] - xv)) best = i })
  hover.value = best
  const px = pts[best][0]
  const text = `${props.xLabel ?? 'x'} ${px}: ` + lines.value.map((s) => `${s.name} ${fmt(s.points[best]?.[1] ?? 0)}`).join(' · ')
  const box = root.value!.getBoundingClientRect()
  tip.value = { x: (sx(px) / W) * r.width + (r.left - box.left), y: r.top - box.top + (pad.t / H.value) * r.height, text }
}
const legend = computed(() => (props.type === 'timeline' ? props.rowSeries ?? [] : (props.series ?? []).map((s) => s.name)))
</script>

<template>
  <figure ref="root" class="wiki-chart">
    <figcaption class="wc-title">{{ title }}</figcaption>
    <ul v-if="legend.length > 1" class="wc-legend">
      <li v-for="(n, i) in legend" :key="n"><span class="sw" :class="`s${i % 3}`"></span>{{ n }}</li>
    </ul>
    <svg :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="title" @mouseleave="hide(); hover = null">
      <!-- bar -->
      <template v-if="type === 'bar'">
        <g class="grid">
          <g v-for="t in ticks(0, barMax)" :key="t">
            <line :x1="pad.l" :x2="W - pad.r" :y1="sy(t, barMax)" :y2="sy(t, barMax)" />
            <text :x="pad.l - 8" :y="sy(t, barMax) + 4" text-anchor="end">{{ fmt(t) }}</text>
          </g>
        </g>
        <path
          v-for="b in barGeom" :key="b.key" :d="barPath(b)" class="mark" :class="`s${b.si % 3}`" tabindex="0"
          @mouseenter="show($event, `${b.name ? b.name + ' · ' : ''}${b.label}: ${fmt(b.v)}`)" @focus="show($event, `${b.label}: ${fmt(b.v)}`)" @blur="hide"
        />
        <text v-for="(c, ci) in categories" :key="c" class="axis-label" :x="pad.l + (plotW / categories!.length) * (ci + 0.5)" :y="H - pad.b + 18" text-anchor="middle">{{ c }}</text>
      </template>

      <!-- line -->
      <template v-else-if="type === 'line'">
        <g class="grid">
          <g v-for="t in ticks(0, lineMax)" :key="t">
            <line :x1="pad.l" :x2="W - pad.r" :y1="sy(t, lineMax)" :y2="sy(t, lineMax)" />
            <text :x="pad.l - 8" :y="sy(t, lineMax) + 4" text-anchor="end">{{ fmt(t) }}</text>
          </g>
          <text v-for="t in ticks(xDom[0], xDom[1])" :key="`x${t}`" :x="sx(t)" :y="H - pad.b + 18" text-anchor="middle">{{ Number(t.toFixed(0)) }}</text>
        </g>
        <line v-if="hover !== null && lines[0]" class="cross" :x1="sx(lines[0].points[hover][0])" :x2="sx(lines[0].points[hover][0])" :y1="pad.t" :y2="pad.t + plotH" />
        <path v-for="(d, i) in linePaths" :key="i" :d="d" class="line" :class="`s${i % 3}`" />
        <template v-for="(s, i) in lines" :key="`p${i}`">
          <circle v-for="(p, j) in s.points" v-show="hover === j" :key="j" :cx="sx(p[0])" :cy="sy(p[1], lineMax)" r="4.5" class="dot" :class="`s${i % 3}`" />
        </template>
        <rect :x="pad.l" :y="pad.t" :width="plotW" :height="plotH" fill="transparent" @mousemove="lineHover" />
      </template>

      <!-- timeline -->
      <template v-else>
        <g class="grid">
          <g v-for="t in ticks(xDom[0], xDom[1], 6)" :key="t">
            <line :x1="sx(t)" :x2="sx(t)" :y1="pad.t" :y2="H - pad.b" />
            <text :x="sx(t)" :y="H - pad.b + 18" text-anchor="middle">{{ fmt(t) }}</text>
          </g>
        </g>
        <g v-for="(r, i) in rowGeom" :key="i">
          <rect
            :x="r.x" :y="r.y" :width="r.w" height="20" rx="4" class="mark" :class="`s${r.si % 3}`" tabindex="0"
            @mouseenter="show($event, `${r.label}: ${fmt(r.start)} to ${fmt(r.end)}${r.note ? ' · ' + r.note : ''}`)" @focus="show($event, `${r.label}: ${fmt(r.start)} to ${fmt(r.end)}`)" @blur="hide"
          />
          <!-- Label right of the bar when it fits, otherwise inside the bar's end -->
          <text class="row-label" :class="{ inside: r.x + r.w + 6 > W - 150 }" :x="r.x + r.w + 6 > W - 150 ? r.x + r.w - 8 : r.x + r.w + 6" :y="r.y + 15" :text-anchor="r.x + r.w + 6 > W - 150 ? 'end' : 'start'">{{ r.label }}</text>
        </g>
        <g v-if="marker" class="marker">
          <line :x1="sx(marker.x)" :x2="sx(marker.x)" :y1="pad.t - 6" :y2="H - pad.b" />
          <text :x="sx(marker.x) + 4" :y="H - pad.b - 4">{{ marker.label }}</text>
        </g>
      </template>

      <text v-if="xLabel && type !== 'bar'" class="axis-title" :x="pad.l + plotW / 2" :y="H - 6" text-anchor="middle">{{ xLabel }}</text>
      <text v-if="xLabel && type === 'bar'" class="axis-title" :x="pad.l + plotW / 2" :y="H - 6" text-anchor="middle">{{ xLabel }}</text>
      <text v-if="yLabel" class="axis-title" :transform="`translate(12 ${pad.t + plotH / 2}) rotate(-90)`" text-anchor="middle">{{ yLabel }}</text>
    </svg>
    <div v-if="tip" class="wc-tip" :style="{ left: `${tip.x}px`, top: `${tip.y}px` }">{{ tip.text }}</div>
    <p v-if="caption" class="wc-caption">{{ caption }}</p>
  </figure>
</template>

<style scoped>
.wiki-chart {
  --c-surface: var(--vp-c-bg-soft);
  --c-ink: var(--vp-c-text-1);
  --c-ink-2: var(--vp-c-text-2);
  --c-grid: var(--vp-c-divider);
  --s0: #257de0;
  --s1: #f47230;
  --s2: #00b894;
  position: relative;
  margin: 24px 0;
  padding: 16px 16px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--c-surface);
}
:global(.dark) .wiki-chart {
  --s0: #338ced;
  --s1: #e76624;
  --s2: #00a888;
}
.wc-title { font-weight: 600; font-size: 15px; color: var(--c-ink); margin-bottom: 6px; }
.wc-caption { margin: 8px 0 0; font-size: 13px; line-height: 1.5; color: var(--c-ink-2); }
.wc-legend { list-style: none; display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 0 0 6px; padding: 0; font-size: 13px; color: var(--c-ink-2); }
.wc-legend li { margin: 0; display: flex; align-items: center; gap: 6px; }
.sw { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
svg { display: block; width: 100%; height: auto; overflow: visible; }
.grid line { stroke: var(--c-grid); stroke-width: 1; }
.grid text, .axis-label, .row-label, .axis-title, .marker text { fill: var(--c-ink-2); font-size: 12px; font-family: var(--vp-font-family-mono); }
.row-label { fill: var(--c-ink); font-family: var(--vp-font-family-base); font-size: 13px; }
.row-label { pointer-events: none; }
.row-label.inside { fill: #fff; font-weight: 600; }
.axis-title { font-size: 12px; }
.mark { stroke: var(--c-surface); stroke-width: 1; cursor: default; outline: none; transition: opacity 0.15s; }
.mark:hover, .mark:focus-visible { opacity: 0.8; }
.line { fill: none; stroke-width: 2; }
.dot { stroke: var(--c-surface); stroke-width: 2; }
.cross { stroke: var(--c-ink-2); stroke-width: 1; stroke-dasharray: 3 3; }
.marker line { stroke: var(--c-ink); stroke-width: 1.5; stroke-dasharray: 4 3; }
.s0 { fill: var(--s0); } .line.s0 { stroke: var(--s0); fill: none; } .sw.s0 { background: var(--s0); }
.s1 { fill: var(--s1); } .line.s1 { stroke: var(--s1); fill: none; } .sw.s1 { background: var(--s1); }
.s2 { fill: var(--s2); } .line.s2 { stroke: var(--s2); fill: none; } .sw.s2 { background: var(--s2); }
.wc-tip {
  position: absolute;
  transform: translate(-50%, calc(-100% - 8px));
  padding: 5px 9px;
  border-radius: 6px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  color: var(--c-ink);
  font-size: 12px;
  font-family: var(--vp-font-family-mono);
  white-space: nowrap;
  pointer-events: none;
  z-index: 5;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
}
</style>
