// File-system half of iconSprite.ts, for the build script and the test (never imported by the app).
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { iconIdsIn, SPRITE_IMPORT, subsetSprite, symbolsOf } from './iconSprite.ts'

const root = join(import.meta.dirname, '..', '..')
export const SPRITE_PATH = join(root, 'src/lib/assets/icons.svg')
const FULL_SPRITE = createRequire(import.meta.url).resolve('remixicon/fonts/remixicon.symbol.svg')
const SPRITE_NAME = SPRITE_IMPORT.split('?')[0]

/** The sprite the app's sources need right now, and the icon ids in it. */
export const iconIdsForApp = () => {
  const full = readFileSync(FULL_SPRITE, 'utf8')
  const available = symbolsOf(full)
  const ids = new Set<string>()
  for (const file of readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })) {
    if (!/\.(svelte|ts)$/.test(file) || /iconSprite/.test(file)) continue
    const source = readFileSync(join(root, 'src', file), 'utf8')
    if (!source.includes(SPRITE_NAME)) continue
    for (const id of iconIdsIn(source, available)) ids.add(id)
  }
  return { ids: [...ids].sort(), sprite: subsetSprite(full, ids) }
}
