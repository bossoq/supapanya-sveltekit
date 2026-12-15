<script lang="ts">
  import { enhance, type SubmitFunction } from '$app/forms'
  import { addToast } from '#lib/store.js'
  import CredentialsCard from '#lib/components/CredentialsCard.svelte'
  import { auditDetail, auditLabel } from '#lib/audit.js'
  import { formatThaiDateTime } from '#lib/dates.js'
  import type { ActionData, PageServerData } from './$types'

  let { data, form }: { data: PageServerData; form: ActionData } = $props()
  let filter = $state('')
  // the generated password from the last reset, until the admin closes it
  let dismissed: unknown = $state(null)
  const credentials = $derived(
    form && 'credentials' in form && form.credentials !== dismissed ? form.credentials : undefined
  )

  const users = $derived(
    data.users.filter((u) => {
      const q = filter.trim().toLowerCase()
      return !q || u.displayName.toLowerCase().includes(q) || u.userLogin.toLowerCase().includes(q)
    })
  )

  /** Asks first when `question` is set, then reports the result as a toast. */
  const submit =
    (question?: string, done = 'บันทึกแล้ว'): SubmitFunction =>
    ({ cancel }) => {
      if (question && !confirm(question)) return cancel()
      return async ({ result, update }) => {
        await update()
        if (result.type === 'success') {
          addToast(done)
          // a reset's password card is at the top of the page
          if (result.data?.credentials) scrollTo({ top: 0, behavior: 'smooth' })
        } else if (result.type === 'failure') {
          addToast(String(result.data?.message ?? 'บันทึกไม่สำเร็จ'), 'error')
        } else if (result.type === 'error') addToast('บันทึกไม่สำเร็จ', 'error')
      }
    }

  const pill = 'px-2 py-0.5 rounded-full text-xs font-medium'
  const btn =
    'px-3 py-1.5 rounded-lg text-sm border transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
</script>

<svelte:head>
  <title>จัดการผู้ใช้ - สถาบันศุภปัญญาไอ.เค.</title>
</svelte:head>

<div class="container mx-auto px-4 py-6 flex flex-col gap-4">
  <div class="flex flex-wrap items-center gap-4 justify-between">
    <h1 class="text-2xl md:text-3xl font-bold text-gray-800">จัดการผู้ใช้</h1>
    <a href="/register" class="{btn} bg-teal-500 text-white border-teal-500 hover:bg-teal-700"
      >สร้างบัญชีใหม่</a
    >
  </div>
  {#if credentials}
    <div class="flex flex-col gap-2 max-w-xl">
      <CredentialsCard {credentials} reset />
      <button
        type="button"
        class="self-start text-sm text-gray-600 hover:underline"
        onclick={() => (dismissed = credentials)}>ปิด</button
      >
    </div>
  {/if}
  <label class="flex flex-col gap-1 max-w-sm">
    <span class="text-sm text-gray-600">ค้นหา</span>
    <input
      type="search"
      bind:value={filter}
      placeholder="ชื่อหรือชื่อผู้ใช้"
      class="border border-gray-300 rounded-lg p-2"
    />
  </label>

  <ul class="flex flex-col gap-3">
    {#each users as u (u.id)}
      {@const self = u.id === data.me}
      <li
        class="border border-gray-200 rounded-lg p-4 flex flex-col gap-3 {u.authorised
          ? 'bg-white'
          : 'bg-gray-50 text-gray-500'}"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-semibold text-gray-800">{u.displayName}</span>
          <span class="text-sm text-gray-500">@{u.userLogin}</span>
          {#if self}<span class="{pill} bg-blue-100 text-blue-700">คุณ</span>{/if}
          {#if u.meta.isAdmin}<span class="{pill} bg-purple-100 text-purple-700">ผู้ดูแลระบบ</span
            >{/if}
          {#if u.meta.live}<span class="{pill} bg-teal-100 text-teal-700">ห้องเรียนออนไลน์</span
            >{/if}
          {#if u.passwordExpired}<span class="{pill} bg-red-100 text-red-700"
              >รหัสผ่านชั่วคราวหมดอายุ</span
            >{:else if u.mustChangePassword}<span class="{pill} bg-amber-100 text-amber-800"
              >รอตั้งรหัสผ่านใหม่</span
            >{/if}
          {#if !u.authorised}<span class="{pill} bg-red-100 text-red-700">ปิดใช้งาน</span>{/if}
        </div>

        <div class="flex flex-wrap gap-2">
          <form method="POST" action="?/setLive" use:enhance={submit()}>
            <input type="hidden" name="id" value={u.id} />
            <input type="hidden" name="live" value={String(!u.meta.live)} />
            <button class="{btn} border-gray-300 hover:bg-gray-100">
              {u.meta.live ? 'ปิดสิทธิ์ห้องเรียนออนไลน์' : 'เปิดสิทธิ์ห้องเรียนออนไลน์'}
            </button>
          </form>
          <form
            method="POST"
            action="?/setAdmin"
            use:enhance={submit(
              u.meta.isAdmin
                ? `ยกเลิกสิทธิ์ผู้ดูแลระบบของ ${u.displayName}?`
                : `ให้ ${u.displayName} เป็นผู้ดูแลระบบ?`
            )}
          >
            <input type="hidden" name="id" value={u.id} />
            <input type="hidden" name="admin" value={String(!u.meta.isAdmin)} />
            <button class="{btn} border-gray-300 hover:bg-gray-100" disabled={self}>
              {u.meta.isAdmin ? 'ยกเลิกสิทธิ์ผู้ดูแล' : 'ตั้งเป็นผู้ดูแล'}
            </button>
          </form>
          <form
            method="POST"
            action="?/setActive"
            use:enhance={submit(
              u.authorised
                ? `ปิดใช้งานบัญชี ${u.displayName}? ผู้ใช้จะถูกออกจากระบบทันที`
                : undefined
            )}
          >
            <input type="hidden" name="id" value={u.id} />
            <input type="hidden" name="active" value={String(!u.authorised)} />
            <button
              class="{btn} {u.authorised
                ? 'border-red-300 text-red-700 hover:bg-red-50'
                : 'border-green-300 text-green-700 hover:bg-green-50'}"
              disabled={self}
            >
              {u.authorised ? 'ปิดใช้งานบัญชี' : 'เปิดใช้งานบัญชี'}
            </button>
          </form>
        </div>

        <details class="text-sm">
          <summary class="cursor-pointer text-gray-600 hover:text-gray-900">
            แก้ไขชื่อ / รีเซ็ตรหัสผ่าน
          </summary>
          <div class="flex flex-col sm:flex-row gap-4 mt-3">
            <form
              method="POST"
              action="?/rename"
              class="flex gap-2 items-end"
              use:enhance={submit()}
            >
              <input type="hidden" name="id" value={u.id} />
              <label class="flex flex-col gap-1">
                <span class="text-gray-600">ชื่อที่แสดง</span>
                <input
                  name="displayName"
                  value={u.displayName}
                  required
                  maxlength="100"
                  class="border border-gray-300 rounded-lg p-2"
                />
              </label>
              <button class="{btn} border-gray-300 hover:bg-gray-100">บันทึกชื่อ</button>
            </form>
            {#if !self}
              <form
                method="POST"
                action="?/resetPassword"
                class="flex flex-col gap-1 items-start"
                use:enhance={submit(
                  `สร้างรหัสผ่านใหม่ให้ ${u.displayName}? ผู้ใช้จะถูกออกจากระบบทุกอุปกรณ์ และต้องตั้งรหัสผ่านใหม่เมื่อเข้าสู่ระบบครั้งถัดไป`,
                  'สร้างรหัสผ่านใหม่แล้ว'
                )}
              >
                <input type="hidden" name="id" value={u.id} />
                <span class="text-gray-600">รหัสผ่าน</span>
                <button class="{btn} border-gray-300 hover:bg-gray-100">สร้างรหัสผ่านใหม่</button>
              </form>
            {/if}
          </div>
        </details>
      </li>
    {:else}
      <li class="text-gray-500">ไม่พบผู้ใช้</li>
    {/each}
  </ul>

  <details class="mt-4 rounded-lg border border-gray-200 bg-white p-4">
    <summary class="cursor-pointer font-semibold text-gray-800">
      ประวัติการจัดการผู้ใช้ (ล่าสุด {data.audit.length} รายการ)
    </summary>
    {#if data.audit.length === 0}
      <p class="mt-3 text-sm text-gray-500">ยังไม่มีรายการ</p>
    {:else}
      <ol class="mt-3 flex flex-col divide-y divide-gray-100 text-sm">
        {#each data.audit as a (a.id)}
          <li class="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-3">
            <time class="shrink-0 text-gray-500 sm:w-56" datetime={a.createdAt.toISOString()}
              >{formatThaiDateTime(a.createdAt)}</time
            >
            <span class="text-gray-800">
              <span class="font-medium">{a.actor.displayName}</span>
              {auditLabel(a.action)}
              <span class="font-medium">{a.target.displayName}</span>
              <span class="text-gray-500">@{a.target.userLogin}</span>
              {auditDetail(a.action, a.detail)}
            </span>
          </li>
        {/each}
      </ol>
    {/if}
  </details>
</div>
