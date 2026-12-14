<script lang="ts">
  import { browser } from '$app/env'
  import { afterNavigate } from '$app/navigation'
  import { page } from '$app/state'

  let {
    title,
    description,
    url,
    imageUrl,
    gtagId,
    cfToken
  }: {
    title: string
    description: string
    url: string
    imageUrl: string
    gtagId: string | null
    cfToken: object | null
  } = $props()

  // pages describe themselves for search and link previews by returning `seo` from their load;
  // $derived (not $:) so these follow client-side navigation
  const seo = $derived((page.data.seo ?? {}) as App.Seo)
  const pageTitle = $derived(seo.title ? `${seo.title} - ${title}` : title)
  const canonical = $derived(
    seo.canonical ?? `${url}${page.url.pathname === '/' ? '' : page.url.pathname}`
  )
  // link previews (Facebook, LINE) ignore relative image URLs
  const image = $derived(seo.image ? new URL(seo.image, url).href : imageUrl)

  // The gtag bootstrap runs here rather than in an inline <script>, which the CSP doesn't allow
  type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
  // the gtag bootstrap runs once; gtagId is fixed for the life of the app
  // svelte-ignore state_referenced_locally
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
  <!-- members-only pages set their own <title>, which replaces this one (Svelte keeps the last) -->
  <title>{pageTitle}</title>

  <meta name="description" content={seo.description ?? description} />
  <link rel="canonical" href={canonical} />
  <meta property="og:site_name" content={title} />
  <meta property="og:locale" content="th_TH" />
  <meta property="og:url" content={canonical} />
  <meta property="og:type" content={seo.type ?? 'website'} />
  <meta property="og:title" content={pageTitle} />
  <meta property="og:description" content={seo.description ?? description} />
  <meta name="twitter:title" content={pageTitle} />
  <meta name="twitter:description" content={seo.description ?? description} />
  <meta name="twitter:card" content="summary_large_image" />
  <meta property="og:image" content={image} />
  <meta name="twitter:image" content={image} />
  {#if seo.publishedTime}
    <meta property="article:published_time" content={seo.publishedTime} />
  {/if}
  {#if seo.noindex}
    <meta name="robots" content="noindex" />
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
