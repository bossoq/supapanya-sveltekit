<script lang="ts">
  import { MAX_DISPLAY_NAME, USERNAME_PATTERN } from '#lib/userRules.js'
  import { page } from '$app/state'
  import type { ActionData } from './$types'

  export let form: ActionData
</script>

<svelte:head>
  <title>สร้างบัญชีผู้ใช้ - สถาบันศุภปัญญาไอ.เค.</title>
</svelte:head>

<section class="bg-gray-50 flex-1 flex flex-col">
  <div class="flex flex-col items-center justify-center w-full px-6 mx-auto flex-1 py-8">
    <div class="w-full bg-white rounded-lg shadow-sm md:mt-0 sm:max-w-md xl:p-0">
      <div class="p-6 space-y-4 md:space-y-6 sm:p-8">
        <h1 class="text-xl font-bold leading-tight tracking-tight text-gray-800 md:text-2xl">
          สร้างบัญชีผู้ใช้
        </h1>

        {#if page.url.searchParams.get('success')}
          <div class="text-green-600 text-sm font-medium bg-green-50 rounded-lg p-3">
            สร้างบัญชีสำเร็จแล้ว
          </div>
        {/if}

        <form class="space-y-4 md:space-y-6" method="post">
          <div>
            <label for="username" class="block mb-2 text-sm font-medium text-gray-800"
              >ชื่อผู้ใช้</label
            >
            <input
              type="text"
              name="username"
              id="username"
              class="bg-gray-50 border border-gray-300 text-gray-800 rounded-lg focus:ring-primary-600 focus:border-primary-600 block w-full p-2.5"
              placeholder="e.g. myname"
              required
              minlength="3"
              maxlength="32"
              pattern={USERNAME_PATTERN}
              autocapitalize="none"
              title="a-z, 0-9, . _ - (3–32 ตัว)"
            />
          </div>
          <div>
            <label for="displayName" class="block mb-2 text-sm font-medium text-gray-800"
              >ชื่อที่แสดง</label
            >
            <input
              type="text"
              name="displayName"
              id="displayName"
              class="bg-gray-50 border border-gray-300 text-gray-800 rounded-lg focus:ring-primary-600 focus:border-primary-600 block w-full p-2.5"
              placeholder="e.g. สมชาย ใจดี"
              required
              maxlength={MAX_DISPLAY_NAME}
            />
          </div>
          <div>
            <label for="password" class="block mb-2 text-sm font-medium text-gray-800"
              >รหัสผ่าน</label
            >
            <input
              type="password"
              autocomplete="new-password"
              name="password"
              id="password"
              placeholder="อย่างน้อย 8 ตัวอักษร"
              class="bg-gray-50 border border-gray-300 text-gray-800 rounded-lg focus:ring-primary-600 focus:border-primary-600 block w-full p-2.5"
              required
              minlength="8"
            />
          </div>
          <div class="flex items-center gap-2">
            <input type="checkbox" name="isAdmin" id="isAdmin" class="w-4 h-4 rounded-sm" />
            <label for="isAdmin" class="text-sm font-medium text-gray-800">ผู้ดูแลระบบ</label>
          </div>
          <div class="flex items-center gap-2">
            <input type="checkbox" name="live" id="live" class="w-4 h-4 rounded-sm" />
            <label for="live" class="text-sm font-medium text-gray-800"
              >เข้าห้องเรียนออนไลน์ได้</label
            >
          </div>
          <button
            type="submit"
            class="w-full text-white bg-teal-500 hover:bg-teal-700 focus:ring-4 focus:outline-hidden focus:ring-teal-300 font-medium rounded-lg text-sm px-5 py-2.5 text-center"
            >สร้างบัญชี</button
          >
        </form>

        {#if form?.message}
          <div class="text-red-500 text-sm font-medium">
            {form.message}
          </div>
        {/if}
      </div>
    </div>
  </div>
</section>
