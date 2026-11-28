// Imports free-exercise-db (The Unlicense / public domain) into the app.
// - copies photos as small WebP files to public/exercises/<id>/<n>.webp
// - writes public/data/exercises.json (compact fields)
// Usage: git clone --depth 1 https://github.com/yuhonas/free-exercise-db .free-exercise-db
//        npm run import-exercises
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const SRC = '.free-exercise-db'
const OUT_IMG = 'public/exercises'
const OUT_JSON = 'public/data/exercises.json'

const raw = JSON.parse(await fs.readFile(path.join(SRC, 'dist/exercises.json'), 'utf8'))
const slug = (id) => id.replace(/[^A-Za-z0-9_-]/g, '_')

await fs.mkdir(OUT_IMG, { recursive: true })
await fs.mkdir(path.dirname(OUT_JSON), { recursive: true })

const out = []
let converted = 0
for (const e of raw) {
  const id = slug(e.id)
  const dir = path.join(OUT_IMG, id)
  await fs.mkdir(dir, { recursive: true })
  let n = 0
  for (const img of e.images ?? []) {
    const target = path.join(dir, `${n}.webp`)
    try {
      await fs.access(target)
    } catch {
      await sharp(path.join(SRC, 'exercises', img)).resize({ width: 480, withoutEnlargement: true }).webp({ quality: 68 }).toFile(target)
      converted++
    }
    n++
  }
  out.push({
    id,
    name: e.name,
    level: e.level,
    mechanic: e.mechanic ?? null,
    force: e.force ?? null,
    equipment: e.equipment ?? null,
    category: e.category,
    primary: e.primaryMuscles ?? [],
    secondary: e.secondaryMuscles ?? [],
    steps: e.instructions ?? [],
    images: n,
  })
}

await fs.writeFile(OUT_JSON, JSON.stringify(out))
console.log(`exercises: ${out.length}, newly converted images: ${converted}`)
