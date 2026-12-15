<script lang="ts">
  // Shows a generated password once, as a message the admin copies and sends to the student.
  import { page } from '$app/state'
  import { credentialsMessage, type Credentials } from '#lib/credentials.js'

  let { credentials, reset = false }: { credentials: Credentials; reset?: boolean } = $props()

  const message = $derived(credentialsMessage(credentials, `${page.url.origin}/login`, reset))
  let copied = $state(false)
  let pre: HTMLElement | undefined = $state()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
      copied = true
      setTimeout(() => (copied = false), 2000)
    } catch {
      // no clipboard access (e.g. plain http): select the text so it can be copied by hand
      if (pre) getSelection()?.selectAllChildren(pre)
    }
  }
</script>

<div class="flex flex-col gap-3 rounded-lg border border-teal-300 bg-teal-50 p-4" role="status">
  <p class="font-semibold text-teal-800">
    {reset ? 'ตั้งรหัสผ่านใหม่แล้ว' : 'สร้างบัญชีแล้ว'} — คัดลอกข้อความนี้ส่งให้ผู้เรียน
  </p>
  <pre
    bind:this={pre}
    class="whitespace-pre-wrap break-words rounded-md border border-teal-200 bg-white p-3 font-mono text-sm text-gray-800">{message}</pre>
  <div class="flex flex-wrap items-center gap-3">
    <button
      type="button"
      onclick={copy}
      class="rounded-lg bg-teal-500 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
    >
      {copied ? 'คัดลอกแล้ว ✓' : 'คัดลอกข้อความ'}
    </button>
    <span class="text-xs text-gray-600">
      รหัสผ่านนี้แสดงเพียงครั้งเดียว ระบบไม่ได้เก็บไว้ในรูปที่อ่านได้
    </span>
  </div>
</div>
