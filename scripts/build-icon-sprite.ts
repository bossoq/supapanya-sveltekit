/**
 * Regenerates src/lib/assets/icons.svg from the Remix Icon sprite, keeping only the icons that
 * files importing it mention (see src/lib/iconSprite.ts). Run after adding or changing an icon:
 *
 *   pnpm icons
 *
 * `pnpm test` fails while the committed sprite is out of date.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { iconIdsForApp, SPRITE_PATH } from '../src/lib/iconSprite.node.ts'

const { ids, sprite } = iconIdsForApp()
writeFileSync(SPRITE_PATH, sprite)
console.log(`${SPRITE_PATH}: ${ids.length} icons, ${readFileSync(SPRITE_PATH).length} bytes`)
