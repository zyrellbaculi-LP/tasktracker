// Generates the app and tray icons from resources/icon.svg (PLAN 8.5): `npm run icons`.
// Small sizes get a thicker stroke so the mark stays readable (3.4 at 16px, 3 at 32px).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import pngToIco from 'png-to-ico'
import sharp from 'sharp'

const dir = fileURLToPath(new URL('../resources/', import.meta.url))
const source = readFileSync(dir + 'icon.svg', 'utf8')

const strokeFor = (size) => (size <= 16 ? 3.4 : size <= 32 ? 3 : 2.6)
const png = (size) =>
  sharp(Buffer.from(source.replace('stroke-width="2.6"', `stroke-width="${strokeFor(size)}"`)), { density: 72 * (size / 256) * 4 })
    .resize(size, size)
    .png()
    .toBuffer()

const ico = await pngToIco(await Promise.all([16, 24, 32, 48, 64, 128, 256].map(png)))
writeFileSync(dir + 'icon.ico', ico)
writeFileSync(dir + 'icon.png', await png(512))
writeFileSync(dir + 'tray.png', await png(16))
writeFileSync(dir + 'tray@2x.png', await png(32))
console.log('icons: icon.ico, icon.png, tray.png, tray@2x.png')
