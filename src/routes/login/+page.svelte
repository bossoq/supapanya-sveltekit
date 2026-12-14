<script lang="ts">
  import { enhance } from '$app/forms'
  import { page } from '$app/state'
  import type { ActionData } from './$types'

  export let form: ActionData
  let busy = false
</script>

<svelte:head>
  <title>เข้าสู่ระบบ - สถาบันศุภปัญญาไอ.เค.</title>
</svelte:head>

<section class="bg-gray-50 flex-1 flex flex-col">
  <div class="flex flex-col items-center justify-center w-full px-6 mx-auto flex-1 py-8">
    <div class="w-full bg-white rounded-lg shadow-sm md:mt-0 sm:max-w-md xl:p-0">
      <div class="p-6 space-y-4 md:space-y-6 sm:p-8">
        <h1 class="text-xl font-bold leading-tight tracking-tight text-gray-800 md:text-2xl">
          เข้าสู่ระบบ
        </h1>
        <form
          class="space-y-4 md:space-y-6"
          action="/login"
          method="post"
          use:enhance={() => {
            busy = true
            return async ({ result, update }) => {
              // a full page load after signing in, so every layout picks up the new session
              if (result.type === 'redirect') {
                window.location.assign(result.location)
                return
              }
              await update({ reset: false })
              busy = false
            }
          }}
        >
          <input
            type="hidden"
            name="redirectTo"
            value={page.url.searchParams.get('redirectTo') ?? '/'}
          />
          <div>
            <label for="username" class="block mb-2 text-sm font-medium text-gray-800"
              >ชื่อผู้ใช้</label
            >
            <input
              type="text"
              name="username"
              id="username"
              autocomplete="username"
              autocapitalize="off"
              spellcheck="false"
              class="bg-gray-50 border border-gray-300 text-gray-800 rounded-lg focus:ring-primary-600 focus:border-primary-600 block w-full p-2.5"
              placeholder="e.g. myname"
              value={form?.username ?? ''}
              required
            />
          </div>
          <div>
            <label for="password" class="block mb-2 text-sm font-medium text-gray-800"
              >รหัสผ่าน</label
            >
            <input
              type="password"
              name="password"
              id="password"
              autocomplete="current-password"
              placeholder="••••••••"
              class="bg-gray-50 border border-gray-300 text-gray-800 rounded-lg focus:ring-primary-600 focus:border-primary-600 block w-full p-2.5"
              required
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            class="w-full text-white bg-teal-500 hover:bg-teal-700 focus:ring-4 focus:outline-hidden focus:ring-teal-300 font-medium rounded-lg text-sm px-5 py-2.5 text-center disabled:opacity-60"
            >{busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</button
          >
        </form>
        {#if form && form.message}
          <div class="text-red-500 text-sm font-medium" role="alert">
            {form.message}
          </div>
        {/if}
      </div>
    </div>
  </div>
</section>
