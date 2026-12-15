<script lang="ts">
  import { enhance } from '$app/forms'
  import { page } from '$app/state'
  import type { ActionData, PageServerData } from './$types'

  let { data, form }: { data: PageServerData; form: ActionData } = $props()
  let busy = $state(false)
  // where a forced change (generated password) continues to; kept in the action URL, since a
  // failed attempt resets the form's fields
  const redirectTo = $derived(page.url.searchParams.get('redirectTo'))
  const input =
    'bg-gray-50 border border-gray-300 text-gray-800 rounded-lg focus:ring-teal-500 focus:border-teal-500 block w-full p-2.5'
</script>

<svelte:head>
  <title>บัญชีของฉัน - สถาบันศุภปัญญาไอ.เค.</title>
</svelte:head>

<section class="bg-gray-50 flex-1 flex flex-col">
  <div class="flex flex-col items-center px-6 py-8 mx-auto">
    <div class="w-full bg-white rounded-lg shadow-sm sm:max-w-md p-6 sm:p-8 space-y-4">
      <h1 class="text-xl font-bold text-gray-800 md:text-2xl">บัญชีของฉัน</h1>
      <p class="text-gray-600">
        {data.user.displayName} <span class="text-gray-400">@{data.user.userLogin}</span>
      </p>
      {#if data.user.temporaryPassword}
        <p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="alert">
          บัญชีนี้ใช้รหัสผ่านชั่วคราวจากสถาบัน กรุณาตั้งรหัสผ่านใหม่ของคุณเองก่อนเริ่มใช้งาน
        </p>
      {:else if data.user.mustChangePassword}
        <p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="alert">
          เพื่อความปลอดภัยของบัญชี สถาบันขอให้ทุกคนตั้งรหัสผ่านใหม่ กรุณากรอกรหัสผ่านที่ใช้อยู่
          แล้วตั้งรหัสผ่านใหม่ก่อนเริ่มใช้งาน
        </p>
      {/if}
      <h2 class="text-lg font-semibold text-gray-800">
        {data.user.mustChangePassword ? 'ตั้งรหัสผ่านใหม่' : 'เปลี่ยนรหัสผ่าน'}
      </h2>
      <form
        method="POST"
        action={redirectTo
          ? `?/password&redirectTo=${encodeURIComponent(redirectTo)}`
          : '?/password'}
        class="space-y-4"
        use:enhance={() => {
          busy = true
          return async ({ update }) => {
            await update()
            busy = false
          }
        }}
      >
        <input type="hidden" name="username" value={data.user.userLogin} autocomplete="username" />
        <div>
          <label for="current" class="block mb-2 text-sm font-medium text-gray-800"
            >{data.user.temporaryPassword ? 'รหัสผ่านชั่วคราว' : 'รหัสผ่านปัจจุบัน'}</label
          >
          <input
            type="password"
            id="current"
            name="current"
            required
            autocomplete="current-password"
            class={input}
          />
        </div>
        <div>
          <label for="password" class="block mb-2 text-sm font-medium text-gray-800"
            >รหัสผ่านใหม่</label
          >
          <input
            type="password"
            id="password"
            name="password"
            required
            minlength="8"
            autocomplete="new-password"
            placeholder="อย่างน้อย 8 ตัวอักษร"
            class={input}
          />
        </div>
        <div>
          <label for="confirm" class="block mb-2 text-sm font-medium text-gray-800"
            >ยืนยันรหัสผ่านใหม่</label
          >
          <input
            type="password"
            id="confirm"
            name="confirm"
            required
            minlength="8"
            autocomplete="new-password"
            class={input}
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          class="w-full text-white bg-teal-500 hover:bg-teal-700 focus:ring-4 focus:ring-teal-300 font-medium rounded-lg text-sm px-5 py-2.5 disabled:opacity-60"
        >
          {busy ? 'กำลังบันทึก...' : 'เปลี่ยนรหัสผ่าน'}
        </button>
      </form>
      {#if form?.success}
        <p class="text-green-700 bg-green-50 rounded-lg p-3 text-sm" role="status">
          เปลี่ยนรหัสผ่านแล้ว อุปกรณ์อื่นที่เข้าสู่ระบบไว้จะต้องเข้าสู่ระบบใหม่
        </p>
      {:else if form?.message}
        <p class="text-red-600 text-sm font-medium" role="alert">{form.message}</p>
      {/if}
      {#if !data.user.mustChangePassword}
        <hr class="border-gray-200" />
        <h2 class="text-lg font-semibold text-gray-800">อุปกรณ์อื่น</h2>
        <p class="text-sm text-gray-600">
          ลืมออกจากระบบบนเครื่องอื่น หรือทำโทรศัพท์หาย?
          ออกจากระบบทุกเครื่องยกเว้นเครื่องนี้ได้ที่นี่ (การเข้าสู่ระบบแต่ละครั้งใช้ได้นานสุด 30
          วัน)
        </p>
        <form
          method="POST"
          action="?/otherDevices"
          use:enhance={() => {
            busy = true
            return async ({ update }) => {
              await update()
              busy = false
            }
          }}
        >
          <button
            type="submit"
            disabled={busy}
            class="w-full text-gray-800 border border-gray-300 bg-white hover:bg-gray-100 focus:ring-4 focus:ring-gray-200 font-medium rounded-lg text-sm px-5 py-2.5 disabled:opacity-60"
          >
            ออกจากระบบอุปกรณ์อื่นทั้งหมด
          </button>
        </form>
        {#if form?.signedOut}
          <p class="text-green-700 bg-green-50 rounded-lg p-3 text-sm" role="status">
            ออกจากระบบอุปกรณ์อื่นแล้ว เครื่องนี้ยังเข้าสู่ระบบอยู่
          </p>
        {/if}
      {/if}
    </div>
  </div>
</section>
