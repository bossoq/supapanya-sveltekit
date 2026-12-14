<script lang="ts">
  import { invalidateAll } from '$app/navigation'
  import ModalComponent from '#lib/components/ModalComponent.svelte'
  import remixiconUrl from 'remixicon/fonts/remixicon.symbol.svg'
  import { postJson } from '#lib/api.js'
  import { addToast } from '#lib/store.js'
  import type { PageServerData } from './$types'

  export let data: PageServerData
  $: ({ user, props } = data)
  let modalViewed = false
  let blogIdDelete: number | null = null
  $: if (!modalViewed) blogIdDelete = null

  const handleDeleteButton = (id: number) => {
    modalViewed = true
    blogIdDelete = id
  }
  const handleDeleteConfirm = async () => {
    const id = blogIdDelete
    modalViewed = false
    if (id === null) return
    const result = await postJson('/api/blogDelete', { id }, 'DELETE')
    if (result.ok) {
      await invalidateAll()
      addToast('ลบบทความสำเร็จ')
    } else if (!result.handled) {
      addToast('ลบบทความไม่สำเร็จ', 'error')
    }
  }
</script>

<svelte:head>
  <title>บทความที่น่าสนใจ - สถาบันศุภปัญญาไอ.เค.</title>
</svelte:head>

<div class="flex flex-col items-center bg-white gap-6 h-[calc(100vh-10.2rem)] pt-4">
  {#if modalViewed}
    <ModalComponent bind:modalViewed>
      <h3 class="mb-2 text-lg font-bold text-gray-500">ลบบทความ</h3>
      <p class="text-md mb-5 font-normal text-gray-500">คุณต้องการลบบทความนี้ใช่หรือไม่?</p>
      <section class="flex flex-row justify-center items-center">
        <button
          type="button"
          class="mr-2 inline-flex items-center rounded-lg bg-teal-600 px-5 py-2.5 text-center text-sm font-medium text-white hover:bg-teal-800 focus:outline-hidden focus:ring-2 focus:ring-teal-300"
          onclick={handleDeleteConfirm}
        >
          ยืนยัน
        </button>
        <button
          type="button"
          class="rounded-lg border border-gray-200 bg-white px-5 py-2.5 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-gray-200"
          onclick={() => (modalViewed = false)}
        >
          ยกเลิก
        </button>
      </section>
    </ModalComponent>
  {/if}
  <div class="container flex flex-col">
    {#if user?.meta.isAdmin}
      <section class="flex justify-end mb-4">
        <a
          href="/blog/new"
          class="inline-flex items-center gap-1 bg-teal-500 text-white px-3 py-2 rounded-lg hover:bg-teal-700 transition-all ease-in-out duration-300"
        >
          <svg class="aspect-square w-5" fill="currentColor" aria-hidden="true">
            <use xlink:href="{remixiconUrl}#ri-add-line" />
          </svg>
          เขียนบทความใหม่
        </a>
      </section>
    {/if}
    <section class="grid grid-cols-1 md:grid-cols-3 gap-4">
      {#each props.blogs as blog (blog.id)}
        <article class="flex flex-col items-center gap-2 text-gray-800">
          <a
            class="w-full hover:text-blue-800 transition-all ease-in-out duration-300"
            href="/blog/{blog.postLink}"
          >
            <figure class="overflow-hidden">
              {#if blog.postPicture}
                <img
                  src={blog.postPicture}
                  class="w-full object-cover aspect-3/2 hover:scale-105 transition-all ease-in-out duration-300"
                  alt=""
                  loading="lazy"
                />
              {:else}
                <div class="w-full aspect-3/2 bg-gray-100 flex items-center justify-center">
                  <img src="/images/logo.png" alt="" class="w-1/2 object-contain opacity-60" />
                </div>
              {/if}
            </figure>
            <h2 class="text-lg md:text-2xl font-bold mt-2">{blog.postTitle}</h2>
          </a>
          <section class="w-full flex flex-row items-center gap-1 text-gray-500 text-sm">
            <div class="flex flex-row items-center gap-1">
              <svg class="aspect-square w-5" fill="currentColor" aria-hidden="true">
                <use xlink:href="{remixiconUrl}#ri-user-3-fill" />
              </svg>
              <span>{blog.user.displayName.split(' ')[0] || 'Anonymous'}</span>
              <span class="mx-1">on</span>
              <svg class="aspect-square w-5" fill="currentColor" aria-hidden="true">
                <use xlink:href="{remixiconUrl}#ri-time-fill" />
              </svg>
              <span
                >{new Date(blog.postDate).toLocaleDateString('en-GB', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}</span
              >
            </div>
            {#if user?.meta.isAdmin}
              <div class="flex flex-row items-center justify-end gap-1 flex-1">
                <a
                  class="bg-amber-400 text-white p-1 hover:bg-amber-700 transition-all ease-in-out duration-300"
                  aria-label="แก้ไขบทความ {blog.postTitle}"
                  href="/blog/{blog.id}/edit"
                >
                  <svg class="aspect-square w-4" fill="currentColor" aria-hidden="true">
                    <use xlink:href="{remixiconUrl}#ri-pencil-line" />
                  </svg>
                </a>
                <button
                  type="button"
                  class="bg-red-400 text-white p-1 hover:bg-red-700 transition-all ease-in-out duration-300"
                  aria-label="ลบบทความ {blog.postTitle}"
                  onclick={() => handleDeleteButton(blog.id)}
                >
                  <svg class="aspect-square w-4" fill="currentColor" aria-hidden="true">
                    <use xlink:href="{remixiconUrl}#ri-delete-bin-line" />
                  </svg>
                </button>
              </div>
            {/if}
          </section>
          {#if blog.postExcerpt}
            <p class="w-full text-base md:text-lg">
              {blog.postExcerpt}...
              <a href="/blog/{blog.postLink}" class="text-blue-700 hover:underline">(อ่านต่อ)</a>
            </p>
          {/if}
        </article>
      {/each}
    </section>
  </div>
</div>
