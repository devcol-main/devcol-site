import { start } from './stage.js'
import { now } from './now.js'
import { a } from './a.js'
import { b } from './b.js'
import { d, e, f } from './d.js'
start({ now, a, b, d, e, f }[document.body.dataset.style])
