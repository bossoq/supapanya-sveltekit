<script lang="ts">
  import { onMount } from 'svelte'
  import MultiSelect from 'svelte-multiselect'
  import ModalComponent from '#lib/components/ModalComponent.svelte'
  import remixiconUrl from 'remixicon/fonts/remixicon.symbol.svg'
  import { postJson, requestJson } from '#lib/api.js'
  import { formatElapsed, type StudentOption } from '#lib/conferences.js'
  import { addToast } from '#lib/store.js'
  import type { PageServerData } from './$types'

  let { data }: { data: PageServerData } = $props()
  const user = $derived(data.user)
  const students = $derived(data.students)
  const hasLive = $derived(user.meta.live || user.meta.isAdmin)

  // svelte-ignore state_referenced_locally
  let conferences = $state<Conference[]>(data.conferences)
  // svelte-ignore state_referenced_locally
  let meetError = $state(data.meetError)
  let isRefreshing = $state(false)
  let now = $state(Date.now())

  let modalViewed = $state(false)
  let selected = $state<StudentOption[]>([])
  let className = $state('')
  let isCreating = $state(false)
  let meetingUri = $state('')

  const refreshData = async () => {
    if (isRefreshing || !hasLive) return
    isRefreshing = true
    try {
      const result = await requestJson<{ conferences: Conference[] }>('/api/listClassrooms', {
        method: 'GET'
      })
      if (result.ok) {
        conferences = result.data.conferences
        meetError = false
      } else if (!result.handled) {
        meetError = true
      }
    } finally {
      isRefreshing = false
    }
  }

  const REFRESH_MS = 30 * 1000
  let lastRefreshed = Date.now()

  const poll = () => {
    lastRefreshed = Date.now()
    refreshData()
  }

  onMount(() => {
    // poll only while the tab is visible; catch up at once when it comes back after a pause
    let refresh: ReturnType<typeof setInterval> | undefined
    const start = () => (refresh ??= setInterval(poll, REFRESH_MS))
    const stop = () => {
      clearInterval(refresh)
      refresh = undefined
    }
    const onVisibilityChange = () => {
      if (document.hidden) return stop()
      if (Date.now() - lastRefreshed >= REFRESH_MS) poll()
      start()
    }
    if (!document.hidden) start()
    document.addEventListener('visibilitychange', onVisibilityChange)
    const clock = setInterval(() => (now = Date.now()), 1000)
    return () => {
      stop()
      clearInterval(clock)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  })

  const openModal = () => {
    meetingUri = ''
    modalViewed = true
  }

  const handleCreateClass = async (e: SubmitEvent) => {
    e.preventDefault()
    const participants = selected.map((student) => student.value)
    if (className.trim() === '') return addToast('กรุณากรอกชื่อห้องเรียน', 'error')
    if (participants.length === 0) return addToast('กรุณาเลือกนักเรียน', 'error')
    isCreating = true
    try {
      const result = await postJson<{ meetingUri: string }>('/api/createClassroom', {
        className,
        participants
      })
      if (result.ok) {
        // a real link the teacher clicks: browsers block window.open() after an await
        meetingUri = result.data.meetingUri
        addToast('สร้างห้องเรียนสำเร็จ')
        selected = []
        className = ''
        setTimeout(refreshData, 3 * 1000)
      } else if (!result.handled) {
        addToast('ไม่สามารถสร้างห้องเรียนได้', 'error')
      }
    } finally {
      isCreating = false
    }
  }
</script>

<svelte:head>
  <title>ห้องเรียนออนไลน์ - สถาบันศุภปัญญาไอ.เค.</title>
</svelte:head>

<div class="flex flex-col items-center bg-white gap-6 flex-1 pb-8">
  {#if modalViewed}
    <ModalComponent bind:modalViewed label="สร้างห้องเรียนใหม่">
      {#if meetingUri}
        <div class="flex flex-col gap-4 w-[min(42rem,calc(100vw-5rem))]">
          <h2 class="text-2xl md:text-3xl text-gray-800 font-bold py-2">สร้างห้องเรียนแล้ว</h2>
          <p class="text-gray-600">กดปุ่มด้านล่างเพื่อเข้าห้องเรียนใน Google Meet</p>
          <a
            href={meetingUri}
            target="_blank"
            rel="noopener noreferrer"
            class="p-2 text-center text-md md:text-lg text-white bg-blue-500 hover:bg-blue-700 rounded-lg transition-all ease-in-out duration-200"
            onclick={() => (modalViewed = false)}
          >
            เข้าห้องเรียน
          </a>
        </div>
      {:else}
        <form
          class="flex flex-col gap-4 w-[min(42rem,calc(100vw-5rem))]"
          onsubmit={handleCreateClass}
        >
          <h2 class="text-2xl md:text-3xl text-gray-800 font-bold py-2">สร้างห้องเรียนใหม่</h2>
          <label for="className" class="text-lg text-gray-800">ชื่อห้องเรียน</label>
          <!-- showModal() focuses the first field rather than the close button -->
          <!-- svelte-ignore a11y_autofocus -->
          <input
            autofocus
            type="text"
            id="className"
            name="className"
            class="p-2 text-md md:text-lg text-gray-800 border border-gray-300 rounded-lg transition-all ease-in-out duration-200 disabled:bg-gray-200 disabled:cursor-not-allowed"
            bind:value={className}
            required
            maxlength="100"
            disabled={isCreating}
          />
          <span class="text-lg text-gray-800">เลือกนักเรียน</span>
          <MultiSelect
            autocomplete="on"
            options={students}
            placeholder="เลือกนักเรียน"
            bind:selected
            disabled={isCreating}
          />
          <button
            type="submit"
            class="p-2 my-2 text-md md:text-lg text-white bg-teal-500 hover:bg-teal-700 rounded-lg transition-all ease-in-out duration-200 disabled:cursor-wait disabled:opacity-60"
            disabled={isCreating}
          >
            {isCreating ? 'กำลังสร้างห้องเรียน...' : 'สร้างห้องเรียน'}
          </button>
        </form>
      {/if}
    </ModalComponent>
  {/if}
  <div class="container flex flex-col px-4">
    {#if !hasLive}
      <h1 class="text-2xl md:text-4xl text-gray-800 font-bold py-2">ห้องเรียนออนไลน์</h1>
      <p class="text-gray-600" role="status">
        บัญชีของคุณยังไม่ได้เปิดสิทธิ์เข้าห้องเรียนออนไลน์ กรุณาติดต่อสถาบันเพื่อเปิดใช้งาน
      </p>
    {:else}
      <section class="flex flex-row flex-wrap items-center justify-between gap-4">
        <h1 class="text-2xl md:text-4xl text-gray-800 font-bold py-2">
          {conferences.length === 0 ? 'ไม่มีห้องเรียนเปิดอยู่ในขณะนี้' : 'กรุณาเลือกห้องเรียน'}
        </h1>
        <button
          class="p-2 my-2 text-md md:text-lg text-white bg-teal-500 hover:bg-teal-700 rounded-lg transition-all ease-in-out duration-200"
          disabled={isRefreshing}
          onclick={refreshData}
          aria-label="โหลดรายการห้องเรียนใหม่"
        >
          <svg
            class="aspect-square w-6 text-white {isRefreshing ? 'animate-spin' : ''}"
            fill="currentColor"
            aria-hidden="true"
          >
            <use xlink:href="{remixiconUrl}#ri-refresh-line" />
          </svg>
        </button>
        <div class="flex-1"></div>
        {#if user.meta.isAdmin}
          <button
            class="p-2 my-2 text-md md:text-lg text-white bg-teal-500 hover:bg-teal-700 rounded-lg transition-all ease-in-out duration-200"
            onclick={openModal}
          >
            สร้างห้องเรียนใหม่
          </button>
        {/if}
      </section>
      {#if meetError}
        <p class="text-red-600 my-2" role="alert">
          ไม่สามารถเชื่อมต่อ Google Meet ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง
        </p>
      {/if}
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {#each conferences as conference (conference.name)}
          <a
            href={conference.meetingUri}
            target="_blank"
            rel="noopener noreferrer"
            class="text-center p-2 my-2 text-md md:text-lg text-white bg-blue-500 hover:bg-blue-700 rounded-lg transition-all ease-in-out duration-200"
          >
            <h2 class="font-semibold">ห้องเรียน {conference.className}</h2>
            <p class="text-sm text-gray-100">ผู้สอน: {conference.teacher}</p>
            <p class="text-sm text-gray-100">
              {conference.meetingCode} (เริ่มเมื่อ {formatElapsed(conference.startTime, now)} ที่แล้ว)
            </p>
          </a>
        {/each}
      </div>
    {/if}
  </div>
</div>
