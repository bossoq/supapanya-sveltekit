<script lang="ts">
  import '../app.css'
  import { inject, pageview } from '@vercel/analytics'
  import { injectSpeedInsights } from '@vercel/speed-insights'
  import { afterNavigate } from '$app/navigation'
  import { page } from '$app/state'
  import Head from '#lib/components/Head.svelte'
  import Header from '#lib/components/Header.svelte'
  import Footer from '#lib/components/Footer.svelte'
  import ToastNotify from '#lib/components/ToastNotify.svelte'
  import { darkTheme, toastsList } from '#lib/store.js'
  import { browser, dev } from '$app/env'
  import { PUBLIC_GOOGLE_ANALYTICS } from '$app/env/public'
  import type { LayoutData } from './$types'

  const url = 'https://supapanya.com'
  const title = 'สถาบันศุภปัญญาไอ.เค.'
  const description =
    'สถาบันกวดวิชาชั้นนำในย่านหนองแขม รองรับรูปแบบการสอนสดทางไกล มั่นใจในคุณภาพ ด้วยประสบการณ์กว่า 30 ปี'

  const imageUrl = `${url}/screenshot.jpg`
  const gtagId = PUBLIC_GOOGLE_ANALYTICS
  // const cfToken = { token: PUBLIC_CF_TOKEN }
  const cfToken = null
  const themeIcons = ['🌞 ธีมสว่าง', '🌙 ธีมมืด']
  const themeEnabler = false

  export let data: LayoutData
  $: userData = data.user
  // The packages' /sveltekit entry points import $app/stores, which SvelteKit 3 removed, so this
  // does the same thing with the framework-agnostic entry points
  let speedInsights: ReturnType<typeof injectSpeedInsights> = null
  if (browser) {
    inject({
      mode: dev ? 'development' : 'production',
      disableAutoTrack: true,
      framework: 'sveltekit'
    })
    speedInsights = injectSpeedInsights({ route: page.route.id, framework: 'sveltekit' })
  }
  afterNavigate(({ to }) => {
    if (to?.route.id) {
      pageview({ route: to.route.id, path: to.url.pathname })
      speedInsights?.setRoute(to.route.id)
    }
  })
</script>

<Head {title} {description} {url} {imageUrl} {gtagId} {cfToken} />
<a
  href="#main"
  class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-2 focus:rounded"
>
  ข้ามไปยังเนื้อหา
</a>
<!-- the document scrolls (no inner scroller), so the browser's own scrolling, find-in-page and
     scroll restoration work; main grows so the footer sits at the bottom of short pages -->
<div class="{$darkTheme && themeEnabler ? 'dark' : ''} w-full min-h-dvh flex flex-col">
  <Header {themeIcons} {themeEnabler} {userData} />
  <main id="main" class="flex-1 flex flex-col">
    <slot />
  </main>
  <ToastNotify {toastsList} />
  <Footer />
</div>
