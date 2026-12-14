import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { iconIdsIn, subsetSprite, symbolsOf } from './iconSprite.js'
import { iconIdsForApp, SPRITE_PATH } from './iconSprite.node.js'

const full = `<!--
 licence
-->
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><symbol viewBox="0 0 24 24" id="ri-a"><path d="A"/></symbol><symbol viewBox="0 0 24 24" id="ri-b-line"><path d="B"/></symbol><symbol viewBox="0 0 24 24" id="ri-c"><path d="C"/></symbol></svg>`

describe('icon sprite helpers', () => {
  it('finds icons by #ri- reference and by quoted name, ignoring unknown names', () => {
    const source = `<use xlink:href="{url}#ri-a" /> {cond ? 'b-line' : 'nope'} icon: 'divider'`
    expect([...iconIdsIn(source, symbolsOf(full))].sort()).toEqual(['ri-a', 'ri-b-line'])
  })

  it('keeps the licence comment, the root element and only the chosen symbols', () => {
    const subset = subsetSprite(full, ['ri-c', 'ri-a'])
    expect(subset.startsWith('<!--\n licence\n-->\n<svg ')).toBe(true)
    expect([...symbolsOf(subset).keys()]).toEqual(['ri-a', 'ri-c'])
    expect(() => subsetSprite(full, ['ri-missing'])).toThrow('unknown icon ri-missing')
  })
})

describe('src/lib/assets/icons.svg', () => {
  it('has exactly the icons the app uses (run `pnpm icons` to regenerate)', () => {
    expect(readFileSync(SPRITE_PATH, 'utf8')).toBe(iconIdsForApp().sprite)
  })
})
