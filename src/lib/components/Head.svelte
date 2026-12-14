<script lang="ts">
  import { browser } from '$app/env'
  import { afterNavigate } from '$app/navigation'

  export let title: string
  export let description: string
  export let url: string
  export let imageUrl: string
  export let gtagId: string | null
  export let cfToken: object | null

  // The gtag bootstrap runs here rather than in an inline <script>, which the CSP doesn't allow
  type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
  if (browser && gtagId) {
    const w = window as GtagWindow
    w.dataLayer = w.dataLayer || []
    w.gtag ??= function () {
      // gtag.js expects the arguments object itself, not an array
      w.dataLayer?.push(arguments)
    }
    w.gtag('js', new Date())
  }

  afterNavigate(({ to }) => {
    const gtag = browser ? (window as GtagWindow).gtag : undefined
    if (gtag && gtagId && to) {
      gtag('config', gtagId, {
        page_title: document.title,
        page_path: to.url.pathname
      })
    }
  })
</script>

<svelte:head>
  <title>{title}</title>

  <meta name="title" content={title} />
  <meta name="description" content={description} />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta property="og:url" content={url} />
  <meta property="og:type" content="website" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:card" content="summary_large_image" />

  {#if imageUrl}
    <meta property="og:image" content={imageUrl} />
    <meta name="twitter:image" content={imageUrl} />
  {/if}

  {#if gtagId}
    <script async src="https://www.googletagmanager.com/gtag/js?id={gtagId}"></script>
  {/if}
  {#if cfToken}
    <script
      defer
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify(cfToken)}
    ></script>
  {/if}
</svelte:head>
