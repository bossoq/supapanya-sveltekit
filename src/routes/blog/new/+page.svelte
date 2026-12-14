<script lang="ts">
  import BlogForm, { type BlogDraft } from '#lib/components/BlogForm.svelte'

  const initial: BlogDraft = {
    id: null,
    postDate: new Date(),
    postTitle: '',
    postContent: { type: 'doc', content: [{ type: 'paragraph' }] },
    postExcerpt: '',
    postLink: '',
    postPicture: null
  }
</script>

<svelte:head>
  <title>เขียนบทความใหม่ - สถาบันศุภปัญญาไอ.เค.</title>
</svelte:head>

<div class="flex flex-col items-center bg-white gap-6 h-[calc(100vh-10.2rem)] pt-4">
  <div class="container flex flex-col px-4">
    <h1 class="text-2xl sm:text-4xl font-bold text-center">เขียนบทความใหม่</h1>
    <BlogForm {initial} />
  </div>
</div>
