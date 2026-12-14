<script lang="ts">
  import { bylineName, formatThaiDate } from '#lib/dates.js'
  import remixiconUrl from '#lib/assets/icons.svg?no-inline'
  import type { PageServerData } from './$types'

  export let data: PageServerData
  const { props } = data
  const blog = props.blog
</script>

<div class="flex flex-col items-center bg-white gap-6 flex-1 pb-8 pt-4">
  <article class="container flex flex-col">
    <p class="flex flex-row flex-wrap gap-1 justify-end items-center text-gray-500 pb-4">
      <svg class="aspect-square w-5" fill="currentColor" aria-hidden="true">
        <use xlink:href="{remixiconUrl}#ri-user-3-fill" />
      </svg>
      <span>เขียนโดย {bylineName(blog.user.displayName)}</span>
      <svg class="aspect-square w-5 ml-2" fill="currentColor" aria-hidden="true">
        <use xlink:href="{remixiconUrl}#ri-time-fill" />
      </svg>
      <time datetime={new Date(blog.postDate).toISOString()}>{formatThaiDate(blog.postDate)}</time>
    </p>
    <h1 class="text-center text-2xl md:text-4xl font-bold text-gray-800 py-4">{blog.postTitle}</h1>
    <div class="w-full text-gray-800">
      <!-- eslint-disable-next-line svelte/no-at-html-tags -- HTML from renderContent, built from the schema -->
      {@html data.html}
    </div>
    <p class="py-8 text-lg md:text-xl italic">
      เป็นอย่างไรกันบ้างคะ ข้อแนะนำดีๆเกี่ยวกับรูปแบบการเรียน
      ผู้ปกครองหรือน้องๆคนไหนที่เห็นข้อดีแบบนี้แล้วสนใจที่จะเรียนพิเศษกับทางสถาบันศุภปัญญาไอ.เค.
      สามารถติดต่อมาได้ที่ 062 225 6359 (ครูก้อย) หรือ Inbox เข้ามาที่เพจได้เลยค่ะ
      สถาบันศุภปัญญาไอ.เค. สถาบันที่มีประสบการณ์มากกว่า 30 ปี ดีที่สุดในย่านหนองแขม
    </p>
  </article>
</div>
