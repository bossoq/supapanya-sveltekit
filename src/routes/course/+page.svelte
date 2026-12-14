<script lang="ts">
  import { invalidateAll } from '$app/navigation'
  import ContentView from '#lib/components/ContentView.svelte'
  import { postJson } from '#lib/api.js'
  import { addToast } from '#lib/store.js'
  import type { JSONContent } from '@tiptap/core'
  import type { PageServerData } from './$types'

  let { data }: { data: PageServerData } = $props()
  let editMode = $state(false)

  const handleSave = async (payload: JSONContent) => {
    const result = await postJson('/api/courseUpdate', { postContent: payload })
    if (result.ok) {
      // the server renders the page's HTML, so reload it rather than rendering here
      await invalidateAll()
      editMode = false
      addToast('บันทึกข้อมูลสำเร็จ')
    } else if (!result.handled) {
      addToast('บันทึกข้อมูลไม่สำเร็จ', 'error')
    }
  }
</script>

<div class="flex flex-col items-center bg-white gap-6 flex-1 pb-8">
  <div class="container flex flex-col">
    <ContentView
      html={data.html}
      content={data.content}
      editable={data.user?.meta.isAdmin}
      bind:editMode
      {handleSave}
    />
  </div>
</div>
