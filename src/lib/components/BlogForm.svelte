<script lang="ts" module>
  import type { JSONContent } from '@tiptap/core'

  export interface BlogDraft {
    id: number | null
    postDate: Date
    postTitle: string
    postContent: JSONContent
    postExcerpt: string | null
    postLink: string
    postPicture: string | null
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte'
  import { beforeNavigate, goto } from '$app/navigation'
  import remixiconUrl from 'remixicon/fonts/remixicon.symbol.svg'
  import 'flatpickr/dist/flatpickr.css'
  import TipTap from '#lib/components/TipTap.svelte'
  import DatePicker from '#lib/components/DatePicker.svelte'
  import { postJson, uploadImage } from '#lib/api.js'
  import { addToast } from '#lib/store.js'

  let { initial }: { initial: BlogDraft } = $props()

  // the form edits its own copy; `initial` only seeds it
  // svelte-ignore state_referenced_locally
  let blog = $state<BlogDraft>({ ...initial, postDate: new Date(initial.postDate) })
  // svelte-ignore state_referenced_locally
  let content = $state<JSONContent>(initial.postContent)
  // svelte-ignore state_referenced_locally
  let savedLink = initial.postLink
  const isNew = $derived(blog.id === null)
  // svelte-ignore state_referenced_locally
  const initialDate = blog.postDate

  let fileInput: HTMLInputElement
  let uploading = $state(false)
  let saving = $state(false)

  // Unsaved-changes tracking. The editor normalises the document once when it starts, so its
  // first reported content is the baseline rather than the raw JSON from the database.
  const fieldsOf = (b: BlogDraft) =>
    JSON.stringify([
      b.postTitle,
      b.postLink,
      b.postDate?.getTime(),
      b.postExcerpt ?? '',
      b.postPicture ?? ''
    ])
  // svelte-ignore state_referenced_locally
  let savedFields = $state(fieldsOf(blog))
  let savedContent = $state<string | null>(null)
  const dirty = $derived(
    fieldsOf(blog) !== savedFields ||
      (savedContent !== null && JSON.stringify(blog.postContent) !== savedContent)
  )

  const handleSaveContent = (payload: JSONContent) => {
    blog.postContent = payload
    if (savedContent === null) savedContent = JSON.stringify(payload)
  }

  beforeNavigate((navigation) => {
    if (!dirty || saving) return
    // closing the tab: cancel() makes the browser show its own "leave site?" prompt
    if (navigation.type === 'leave') navigation.cancel()
    else if (!confirm('มีการแก้ไขที่ยังไม่ได้บันทึก ต้องการออกจากหน้านี้หรือไม่?')) {
      navigation.cancel()
    }
  })
  // beforeNavigate covers in-app links and closing the tab; this covers a reload
  onMount(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty && !saving) e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  })

  const handleChangeFile = async () => {
    const file = fileInput.files?.[0]
    if (!file || uploading) return
    uploading = true
    try {
      const image = await uploadImage(file, 'preview')
      if (image) blog.postPicture = image
    } finally {
      uploading = false
      fileInput.value = ''
    }
  }

  // a post may keep a legacy slug it already has; new slugs are lowercase a-z, 0-9 and -
  const slugPattern = $derived(blog.postLink === savedLink ? undefined : '[a-z0-9\\-]+')

  const errorMessage = (status: number, message?: string) => {
    if (status === 409) return 'ลิงก์บทความนี้ถูกใช้แล้ว กรุณาเปลี่ยนลิงก์'
    if (status === 400) return `ข้อมูลไม่ถูกต้อง${message ? ` (${message})` : ''}`
    return 'บันทึกบทความไม่สำเร็จ'
  }

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault()
    if (saving || uploading) return
    saving = true
    try {
      const sent = $state.snapshot(blog)
      const result = await postJson<{ blog: BlogDraft }>(
        isNew ? '/api/blogCreate' : '/api/blogUpdate',
        { blog: sent }
      )
      if (!result.ok) {
        if (!result.handled) addToast(errorMessage(result.status, result.message), 'error')
        return
      }
      const saved = result.data.blog
      // keep the editor's own content: Postgres jsonb reorders keys, so the server's copy would
      // never compare equal to what the editor reports next
      blog = { ...saved, postDate: new Date(saved.postDate), postContent: sent.postContent }
      savedFields = fieldsOf(blog)
      savedContent = JSON.stringify(sent.postContent)
      savedLink = blog.postLink
      addToast('บันทึกบทความสำเร็จ')
      if (isNew || saved.id !== initial.id) await goto(`/blog/${saved.postLink}`)
    } finally {
      saving = false
    }
  }

  const dateOptions = {
    allowInput: true,
    dateFormat: 'd-m-Y H:i',
    defaultDate: initialDate,
    enableTime: true
  }
  const inputClass =
    'text-md block w-full appearance-none rounded-sm border border-gray-200 px-4 py-3 leading-tight focus:border-gray-500 focus:bg-white focus:outline-hidden invalid:text-red-600'
</script>

<form class="flex flex-col gap-4 text-gray-800 py-4" onsubmit={handleSubmit}>
  <div class="w-full flex flex-col sm:flex-row gap-2 sm:items-center justify-center">
    <label for="postTitle" class="min-w-fit w-28 text-md block font-bold tracking-wide">
      ชื่อบทความ
    </label>
    <input
      type="text"
      id="postTitle"
      name="postTitle"
      maxlength="200"
      required
      class={inputClass}
      bind:value={blog.postTitle}
    />
  </div>
  <div class="w-full flex flex-col sm:flex-row gap-2 sm:items-center justify-center">
    <label for="postLink" class="min-w-fit w-28 text-md block font-bold tracking-wide">
      ลิงก์บทความ
    </label>
    <input
      type="text"
      id="postLink"
      name="postLink"
      pattern={slugPattern}
      title="ใช้ตัวอักษร a-z ตัวเลข 0-9 และขีด (-) เท่านั้น"
      maxlength="100"
      required
      autocapitalize="off"
      spellcheck="false"
      placeholder="เช่น math-tips-2026"
      class={inputClass}
      bind:value={blog.postLink}
    />
  </div>
  <div class="w-full flex flex-col sm:flex-row gap-2 sm:items-center justify-center">
    <label for="postDate" class="min-w-fit w-28 text-md block font-bold tracking-wide">
      วันที่บทความ
    </label>
    <DatePicker
      class={inputClass}
      id="postDate"
      name="postDate"
      bind:value={blog.postDate}
      options={dateOptions}
    />
  </div>
  <div class="w-full flex flex-col gap-2 justify-center">
    <section class="flex flex-row items-center justify-between">
      <label for="postPictureFile" class="min-w-fit w-28 text-md block font-bold tracking-wide">
        รูปภาพตัวอย่าง
      </label>
      {#if blog.postPicture}
        <button
          type="button"
          class="bg-red-400 text-white p-1 hover:bg-red-700 transition-all ease-in-out duration-300"
          aria-label="ลบรูปภาพตัวอย่าง"
          onclick={() => (blog.postPicture = null)}
        >
          <svg class="aspect-square w-4" fill="currentColor" aria-hidden="true">
            <use xlink:href="{remixiconUrl}#ri-delete-bin-line" />
          </svg>
        </button>
      {/if}
    </section>
    <button
      type="button"
      aria-label="อัพโหลดรูปภาพตัวอย่าง"
      aria-busy={uploading}
      disabled={uploading}
      class="h-56 text-md flex flex-col items-center justify-center w-full appearance-none rounded-sm border border-gray-200 px-4 py-3 leading-tight focus:border-gray-500 focus:bg-white focus:outline-hidden text-slate-500 hover:text-slate-800 transition-all ease-in-out duration-200 disabled:cursor-wait"
      onclick={() => fileInput.click()}
    >
      {#if uploading}
        <svg class="aspect-square w-16 animate-spin" fill="currentColor" aria-hidden="true">
          <use xlink:href="{remixiconUrl}#ri-loader-4-line" />
        </svg>
        <span class="font-medium text-lg">กำลังอัพโหลด...</span>
      {:else if !blog.postPicture}
        <svg class="aspect-square w-40" fill="currentColor" aria-hidden="true">
          <use xlink:href="{remixiconUrl}#ri-image-add-fill" />
        </svg>
        <span class="font-medium text-lg">อัพโหลดรูปภาพ</span>
      {:else}
        <img
          src={blog.postPicture}
          alt="รูปภาพตัวอย่างของบทความ"
          class="object-contain h-56 rounded-lg"
        />
      {/if}
    </button>
    <input
      type="file"
      id="postPictureFile"
      accept="image/png, image/jpeg, image/jpg, image/webp"
      class="hidden"
      bind:this={fileInput}
      onchange={handleChangeFile}
    />
  </div>
  <div class="w-full flex flex-col gap-2 justify-center">
    <label for="postExcerpt" class="min-w-fit text-md block font-bold tracking-wide">
      เนื้อหาย่อ
      <span class="text-xs text-gray-500">(ไม่เกิน 500 ตัวอักษร)</span>
    </label>
    <textarea
      id="postExcerpt"
      name="postExcerpt"
      rows="5"
      maxlength="500"
      class={inputClass}
      bind:value={blog.postExcerpt}></textarea>
  </div>
  <div class="w-full flex flex-col gap-2 justify-center">
    <span class="min-w-fit w-28 text-md block font-bold tracking-wide">เนื้อหา</span>
    <TipTap bind:content handleSave={handleSaveContent} autoSave />
  </div>
  <div class="w-full flex flex-col gap-2 justify-center">
    <button
      type="submit"
      disabled={saving || uploading}
      class="bg-teal-500 text-white p-3 rounded-sm hover:bg-teal-700 transition-all ease-in-out duration-300 disabled:opacity-60 disabled:cursor-wait"
    >
      {saving ? 'กำลังบันทึก...' : isNew ? 'เผยแพร่บทความ' : 'บันทึก'}
    </button>
    {#if dirty}
      <p class="text-sm text-amber-700 text-center" role="status">มีการแก้ไขที่ยังไม่ได้บันทึก</p>
    {/if}
  </div>
</form>
