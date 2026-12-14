// Builds src/lib/assets/icons.svg: the Remix Icon symbols this app uses, cut out of the full
// 1.9 MB sprite. No SvelteKit imports, so the build script and the unit test share it.
//
// An icon is "used" when a file that imports the sprite mentions its name, either as `ri-<name>`
// (`#ri-time-fill`) or as a quoted `'<name>'` (TipTap's toolbar `icon: 'bold'`,
// Playlist's `'sort-asc'`). A quoted word that happens to be an icon name only adds a few hundred
// bytes, so over-matching is fine; missing an icon is what the test guards against.

export const SPRITE_IMPORT = '#lib/assets/icons.svg?no-inline'

const SYMBOL = /<symbol\b[^>]*\bid="([^"]+)"[^>]*>[\s\S]*?<\/symbol>/g

/** id -> full `<symbol>...</symbol>` markup. */
export const symbolsOf = (sprite: string) =>
  new Map([...sprite.matchAll(SYMBOL)].map((m) => [m[1], m[0]] as const))

/** Icon ids (`ri-...`) mentioned in a source file that exist in the sprite. */
export const iconIdsIn = (source: string, available: { has: (id: string) => boolean }) => {
  const names = [
    ...[...source.matchAll(/ri-([a-z0-9-]+)/g)].map((m) => m[1]),
    ...[...source.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1])
  ]
  return new Set(names.map((n) => `ri-${n}`).filter((id) => available.has(id)))
}

/** A sprite with only `ids` (sorted), keeping the full sprite's licence comment and root element. */
export const subsetSprite = (sprite: string, ids: Iterable<string>) => {
  const symbols = symbolsOf(sprite)
  const header = sprite.match(/^\s*(<!--[\s\S]*?-->)/)?.[1] ?? ''
  const root = sprite.match(/<svg\b[^>]*>/)?.[0]
  if (!root) throw new Error('not an SVG sprite')
  const body = [...new Set(ids)].sort().map((id) => {
    const symbol = symbols.get(id)
    if (!symbol) throw new Error(`unknown icon ${id}`)
    return symbol
  })
  return [header, root, ...body, '</svg>', ''].filter((line, i) => i > 0 || line).join('\n')
}
