#!/usr/bin/env node
// Download single files (Git LFS or plain) from a blobless, no-checkout clone, without `git lfs pull`
// (which scans the whole tree and hangs on a blobless clone).
//
//   node scripts/lfs-get.mjs <repo-dir> <out-dir> <path-in-repo> [<path-in-repo> ...]
//   node scripts/lfs-get.mjs <repo-dir> <out-dir> --dir Documents/Issues/Images/ISS-285
//
// Reads each file from origin/main. LFS pointers are resolved through the LFS batch API and checked
// against their sha256. Files land in <out-dir>/<basename>. Prints one line per file: OK|FAIL <path>.
// Exit code 1 if any file failed. Needs git and curl (curl goes through the environment's proxy).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

const [repo, outDir, ...rest] = process.argv.slice(2)
if (!repo || !outDir || rest.length === 0) {
  console.error('usage: node scripts/lfs-get.mjs <repo-dir> <out-dir> <path>... | --dir <folder>')
  process.exit(2)
}
const git = (args, opts = {}) => execFileSync('git', ['-C', repo, ...args], { maxBuffer: 1 << 28, ...opts })

let paths = rest
if (rest[0] === '--dir') {
  const dir = (rest[1] || '').replace(/\/+$/, '')
  paths = git(['ls-tree', '-r', '--name-only', 'origin/main', '--', dir]).toString().split('\n').filter(Boolean)
  if (paths.length === 0) { console.error(`no files under ${dir}`); process.exit(1) }
}

mkdirSync(outDir, { recursive: true })
let remote = git(['remote', 'get-url', 'origin']).toString().trim().replace(/\/+$/, '')
if (!remote.endsWith('.git')) remote += '.git'
const tmp = mkdtempSync(join(tmpdir(), 'lfs-get-'))
const curl = (args) => execFileSync('curl', ['-sSfL', '--retry', '2', '-m', '300', ...args], { maxBuffer: 1 << 28 })

let failed = 0
const pointers = []
for (const p of paths) {
  try {
    const blob = git(['show', `origin/main:${p}`])
    const m = blob.length < 400 && blob.toString().match(/^version https:\/\/git-lfs\.github\.com\/spec\/v1\noid sha256:([0-9a-f]{64})\nsize (\d+)/)
    if (m) pointers.push({ path: p, oid: m[1], size: Number(m[2]) })
    else { writeFileSync(join(outDir, basename(p)), blob); console.log(`OK ${p}`) }
  } catch (e) { failed++; console.log(`FAIL ${p}: ${String(e.message).split('\n')[0]}`) }
}

for (let i = 0; i < pointers.length; i += 50) {
  const batch = pointers.slice(i, i + 50)
  let objects = []
  try {
    const body = JSON.stringify({ operation: 'download', transfers: ['basic'], objects: batch.map(({ oid, size }) => ({ oid, size })) })
    const res = curl(['-X', 'POST', '-H', 'Accept: application/vnd.git-lfs+json', '-H', 'Content-Type: application/vnd.git-lfs+json',
      '--data-binary', body, `${remote}/info/lfs/objects/batch`])
    objects = JSON.parse(res.toString()).objects || []
  } catch (e) { console.error(`LFS batch request failed: ${String(e.message).split('\n')[0]}`) }
  for (const ptr of batch) {
    const obj = objects.find((o) => o.oid === ptr.oid)
    const href = obj?.actions?.download?.href
    if (!href) { failed++; console.log(`FAIL ${ptr.path}: ${obj?.error?.message || 'no download link'}`); continue }
    try {
      const headers = Object.entries(obj.actions.download.header || {}).flatMap(([k, v]) => ['-H', `${k}: ${v}`])
      const file = join(tmp, ptr.oid)
      curl([...headers, '-o', file, href])
      const data = readFileSync(file)
      if (createHash('sha256').update(data).digest('hex') !== ptr.oid) throw new Error('sha256 mismatch')
      writeFileSync(join(outDir, basename(ptr.path)), data)
      console.log(`OK ${ptr.path} (${Math.round(data.length / 1024)} KB)`)
    } catch (e) { failed++; console.log(`FAIL ${ptr.path}: ${String(e.message).split('\n')[0]}`) }
  }
}
rmSync(tmp, { recursive: true, force: true })
process.exit(failed ? 1 : 0)
