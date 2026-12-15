<script lang="ts">
  import { page } from '$app/state'
  import { afterNavigate } from '$app/navigation'
  import { darkTheme } from '#lib/store.js'
  import remixiconUrl from '#lib/assets/icons.svg?no-inline'

  let {
    themeIcons,
    themeEnabler,
    userData
  }: { themeIcons: string[]; themeEnabler: boolean; userData: UserInfo | null } = $props()

  type Link = { name: string; link: string }
  type Item =
    | ({ type: 'link' } & Link)
    | { type: 'dropdown'; id: string; name: string; links: Link[] }
    | { type: 'logout' }

  const items = $derived.by((): Item[] => {
    const list: Item[] = [
      { type: 'link', name: 'คอร์สเรียน', link: '/course' },
      {
        type: 'dropdown',
        id: 'about',
        name: 'ประวัติ',
        links: [
          { name: 'รีวิว', link: '/review' },
          { name: 'ความสำเร็จของเรา', link: '/portfolio' }
        ]
      },
      {
        type: 'dropdown',
        id: 'articles',
        name: 'บทความ',
        links: [
          { name: 'บทความที่น่าสนใจ', link: '/blog' },
          { name: 'เกร็ดความรู้', link: '/studytips' }
        ]
      },
      { type: 'link', name: 'ติดต่อเรา', link: '/contact' }
    ]
    if (!userData) return [...list, { type: 'link', name: 'เข้าสู่ระบบ', link: '/login' }]
    list.push({
      type: 'dropdown',
      id: 'classroom',
      name: 'ห้องเรียน',
      links: [
        { name: 'ห้องเรียนออนไลน์', link: '/live' },
        { name: 'บันทึกการสอน', link: '/vod' },
        { name: 'บัญชีของฉัน', link: '/account' }
      ]
    })
    if (userData.meta.isAdmin) {
      list.push({
        type: 'dropdown',
        id: 'admin',
        name: 'ผู้ดูแลระบบ',
        links: [
          { name: 'จัดการผู้ใช้', link: '/users' },
          { name: 'สร้างบัญชีผู้ใช้', link: '/register' },
          { name: 'จัดการวิดีโอ', link: '/vodlist' },
          { name: 'เขียนบทความใหม่', link: '/blog/new' }
        ]
      })
    }
    list.push({ type: 'logout' })
    return list
  })

  // the mobile menu is shown/hidden with CSS from md up, so it never flashes before hydration
  let menuOpen = $state(false)
  let openDropdown = $state<string | null>(null)

  afterNavigate(() => {
    menuOpen = false
    openDropdown = null
  })

  // the current page is the longest menu link that is the path or a prefix of it ("/blog" on
  // "/blog/x", but "/blog/new" rather than "/blog" on the editor)
  const matches = (link: string) =>
    page.url.pathname === link || page.url.pathname.startsWith(link + '/')
  const currentLink = $derived(
    items
      .flatMap((item) =>
        item.type === 'link'
          ? [item.link]
          : item.type === 'dropdown'
            ? item.links.map((l) => l.link)
            : []
      )
      .filter(matches)
      .sort((a, b) => b.length - a.length)[0] ?? null
  )
  const isActive = (link: string) => link === currentLink
  const groupActive = (links: Link[]) => links.some(({ link }) => isActive(link))

  const toggle = (id: string) => (openDropdown = openDropdown === id ? null : id)

  // Escape closes the open dropdown (focus back on its button), then the mobile menu (focus back
  // on the hamburger); a click elsewhere closes the dropdown
  const onKeydown = (e: KeyboardEvent) => {
    // an open <dialog> handles its own Escape, and the header is inert behind it
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return
    if (openDropdown) {
      const id = openDropdown
      openDropdown = null
      document.getElementById(`menu-button-${id}`)?.focus()
    } else if (menuOpen) {
      menuOpen = false
      document.getElementById('menu-toggle')?.focus()
    }
  }
  const onDocumentClick = (e: MouseEvent) => {
    if (openDropdown && !(e.target as Element).closest('[data-dropdown]')) openDropdown = null
  }
  // tabbing out of an open dropdown closes it
  const onDropdownFocusOut = (e: FocusEvent) => {
    const next = e.relatedTarget as Node | null
    if (next && !(e.currentTarget as Element).contains(next)) openDropdown = null
  }

  // one color class per state, so the result doesn't depend on Tailwind's class order
  const itemClass =
    'w-full text-left md:w-auto transition-colors rounded p-1 border-4 border-transparent hover:bg-green-tint hover:text-blue-dark-key hover:border-b-green-key-strong focus-visible:bg-green-tint focus-visible:text-blue-dark-key whitespace-nowrap'
  const stateClass = (active: boolean) =>
    active
      ? 'bg-green-tint text-blue-dark-key font-semibold border-b-green-key-strong'
      : 'text-gray-800'
  const itemKey = (item: Item) =>
    item.type === 'dropdown' ? item.id : item.type === 'link' ? item.link : 'logout'
</script>

<svelte:window onkeydown={onKeydown} onclick={onDocumentClick} />

<!-- below modals and toasts so dialogs cover the header -->
<header class="w-full sticky top-0 z-30 bg-white">
  <div
    class="flex w-full h-8 sm:h-10 bg-blue-tint text-blue-dark-key border-b-2 border-blue-light-key justify-center items-center"
  >
    <div class="flex flex-row gap-6 container w-full items-center">
      <div class="flex flex-row gap-6 mr-auto items-center">
        <a
          href="tel:+66622256359"
          class="flex flex-row gap-2 items-center text-sm sm:text-lg hover:underline"
        >
          <svg class="aspect-square w-6" fill="currentColor" aria-hidden="true">
            <use xlink:href="{remixiconUrl}#ri-phone-fill" />
          </svg>
          <span><span class="sr-only">โทร </span>062 225 6359</span>
        </a>
        <a
          href="mailto:kittipos@picturo.us"
          class="hidden sm:flex flex-row gap-2 items-center text-sm sm:text-lg hover:underline"
        >
          <svg class="aspect-square w-6" fill="currentColor" aria-hidden="true">
            <use xlink:href="{remixiconUrl}#ri-mail-fill" />
          </svg>
          <span><span class="sr-only">อีเมล </span>kittipos@picturo.us</span>
        </a>
      </div>
      <div class="flex flex-row gap-6 ml-auto items-center">
        <a
          href="https://www.facebook.com/supapanyaik"
          target="_blank"
          rel="noreferrer"
          class="flex flex-row gap-2 items-center text-sm sm:text-lg hover:underline"
        >
          <svg class="aspect-square w-6" fill="currentColor" aria-hidden="true">
            <use xlink:href="{remixiconUrl}#ri-facebook-circle-fill" />
          </svg>
          <span class="hidden sm:inline">สถาบันศุภปัญญาไอ.เค.</span>
          <span class="sm:hidden">Facebook</span>
        </a>
        {#if themeEnabler}
          <button
            onclick={() => ($darkTheme = !$darkTheme)}
            class="text-xs sm:text-base select-none bg-sky-800 text-white rounded-sm p-2"
          >
            {$darkTheme ? themeIcons[1] : themeIcons[0]}
          </button>
        {/if}
      </div>
    </div>
  </div>
  <div class="border-t border-b border-gray-300">
    <nav class="container py-2 md:flex md:justify-between md:items-center" aria-label="เมนูหลัก">
      <div class="flex items-center justify-between">
        <a href="/" class="flex items-center">
          <img src="/images/logo.png" alt="สถาบันศุภปัญญาไอ.เค. หน้าแรก" class="h-8 w-auto" />
        </a>
        <button
          type="button"
          id="menu-toggle"
          class="md:hidden p-1 text-gray-800 hover:text-gray-500"
          aria-label={menuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
          aria-expanded={menuOpen}
          aria-controls="main-menu"
          onclick={() => (menuOpen = !menuOpen)}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.5"
            stroke="currentColor"
            class="w-7 h-7"
            aria-hidden="true"
          >
            {#if menuOpen}
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
            {:else}
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            {/if}
          </svg>
        </button>
      </div>
      <ul
        id="main-menu"
        class="{menuOpen
          ? 'flex'
          : 'hidden'} md:flex flex-col mt-4 md:mt-0 md:flex-row md:items-center md:space-x-2 max-h-[calc(100dvh-7rem)] overflow-y-auto md:max-h-none md:overflow-visible"
      >
        {#each items as item (itemKey(item))}
          {#if item.type === 'link'}
            <li>
              <a
                href={item.link}
                class="{itemClass} block {stateClass(isActive(item.link))}"
                aria-current={isActive(item.link) ? 'page' : undefined}
              >
                {item.name}
              </a>
            </li>
          {:else if item.type === 'dropdown'}
            {@const open = openDropdown === item.id}
            <li class="relative" data-dropdown onfocusout={onDropdownFocusOut}>
              <button
                type="button"
                id="menu-button-{item.id}"
                class="{itemClass} flex items-center justify-between {stateClass(
                  groupActive(item.links)
                )}"
                aria-expanded={open}
                aria-controls="menu-{item.id}"
                onclick={() => toggle(item.id)}
              >
                {item.name}
                <svg
                  class="w-5 h-5 ml-1 transition {open ? 'rotate-180' : ''}"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                >
                  <path
                    fill-rule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clip-rule="evenodd"
                  />
                </svg>
              </button>
              <ul
                id="menu-{item.id}"
                class="{open
                  ? 'block'
                  : 'hidden'} pl-4 md:pl-0 md:absolute md:right-0 md:top-full md:mt-1 md:w-48 bg-white md:rounded-lg md:shadow-md md:border md:border-gray-100 z-40"
              >
                {#each item.links as { name, link } (link)}
                  <li>
                    <a
                      href={link}
                      class="{itemClass} block md:px-3 {stateClass(isActive(link))}"
                      aria-current={isActive(link) ? 'page' : undefined}
                    >
                      {name}
                    </a>
                  </li>
                {/each}
              </ul>
            </li>
          {:else}
            <li>
              <!-- a POST form, so a GET of /logout (prefetch, planted link) cannot log anyone out -->
              <form method="POST" action="/logout">
                <button type="submit" class="{itemClass} block {stateClass(false)}"
                  >ออกจากระบบ</button
                >
              </form>
            </li>
          {/if}
        {/each}
      </ul>
    </nav>
  </div>
</header>
