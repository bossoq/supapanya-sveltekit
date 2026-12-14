<script lang="ts">
  import type { JSONContent } from '@tiptap/core'

  // Server-rendered TipTap content (see src/lib/server/renderContent.ts). Admins can switch to the
  // editor, which is only downloaded at that point.
  let {
    html,
    content = null,
    editable = false,
    editMode = $bindable(false),
    handleSave
  }: {
    html: string
    content?: JSONContent | null
    editable?: boolean
    editMode?: boolean
    handleSave: (payload: JSONContent) => void
  } = $props()

  const loadEditor = () => import('#lib/components/TipTap.svelte')
</script>

{#if editable && content}
  <button
    class="p-2 my-2 text-md md:text-lg text-white bg-teal-500 hover:bg-teal-700 rounded-lg transition-all ease-in-out duration-200"
    onclick={() => (editMode = !editMode)}>{editMode ? 'Normal Mode' : 'Edit Mode'}</button
  >
{/if}
{#if editMode && content}
  {#await loadEditor()}
    <p class="py-4 text-gray-500" role="status">กำลังโหลดตัวแก้ไข...</p>
  {:then { default: TipTap }}
    <TipTap {content} {handleSave} />
  {:catch}
    <p class="py-4 text-red-600" role="alert">โหลดตัวแก้ไขไม่สำเร็จ กรุณาโหลดหน้านี้ใหม่</p>
  {/await}
{:else}
  <div class="w-full text-gray-800">
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- HTML from renderContent, built from the schema -->
    {@html html}
  </div>
{/if}
