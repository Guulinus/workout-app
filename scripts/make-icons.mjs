import sharp from 'sharp'
const src = 'public/icons/icon.svg'
const out = [
  ['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180],
]
for (const [name, size] of out) await sharp(src).resize(size, size).png().toFile(`public/icons/${name}`)
// maskable: square background, logo inside safe zone
const inner = await sharp(src).resize(360, 360).png().toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#0f0f14' } })
  .composite([{ input: inner, gravity: 'center' }]).png().toFile('public/icons/icon-512-maskable.png')
console.log('icons done')
