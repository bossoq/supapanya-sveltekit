<script lang="ts">
  import BlogForm from '#lib/components/BlogForm.svelte'
  import type { PageServerData } from './$types'
  import type { JSONContent } from '@tiptap/core'

  let { data }: { data: PageServerData } = $props()
  const blog = $derived(data.props.blog)
</script>

<svelte:head>
  <title>แก้ไข - {blog.postTitle} - สถาบันศุภปัญญาไอ.เค.</title>
</svelte:head>

<div class="flex flex-col items-center bg-white gap-6 h-[calc(100vh-10.2rem)] pt-4">
  <div class="container flex flex-col px-4">
    <h1 class="text-2xl sm:text-4xl font-bold text-center">แก้ไขบทความ</h1>
    {#key blog.id}
      <BlogForm initial={{ ...blog, postContent: blog.postContent as JSONContent }} />
    {/key}
  </div>
</div>
