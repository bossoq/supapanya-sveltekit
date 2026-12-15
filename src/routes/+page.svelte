<script lang="ts">
  import ModalComponent from '#lib/components/ModalComponent.svelte'
  import Player from '#lib/components/Player.svelte'
  import type { HLSSrc } from '#lib/utils.js'
  import type { PageServerData } from './$types'

  export let data: PageServerData
  let modalViewed = false

  const title = 'New Normal'
  // signed folder URLs from the loader; the video server no longer serves the promo's MP4 files,
  // only its HLS stream
  $: promo = data.props.promo
  $: src = { src: `${promo.intro}/index.m3u8`, type: 'application/x-mpegurl' } satisfies HLSSrc
  $: poster = `${promo.intro}/cover.jpg`

  const handleVideoModal = (e: Event) => {
    e.preventDefault()
    modalViewed = true
  }
</script>

<svelte:head>
  <title>สถาบันศุภปัญญาไอ.เค.</title>
</svelte:head>

<div class="flex flex-col items-center bg-white gap-6 flex-1">
  {#if modalViewed}
    <ModalComponent bind:modalViewed label="วิดีโอแนะนำสถาบัน">
      <!-- The modal sizes to its content, so the player needs its own width -->
      <div class="w-[min(960px,calc(100vw-5rem))]">
        <Player {title} {src} {poster} autoPlay restart />
      </div>
    </ModalComponent>
  {/if}
  <div class="container flex">
    <div
      class="flex w-full justify-center items-center h-[430px] bg-[url('/images/home.jpg')] bg-position-[100%_12%] bg-cover"
    >
      <div class="flex flex-col justify-center items-center h-full w-full gap-2">
        <h1
          class="text-4xl md:text-6xl text-blue-light-key font-bold border-t-4 border-b-4 border-gray-400 p-4 w-11/12 text-center [text-shadow:0_0_3px_rgb(0_0_0/1),0_0_8px_rgb(0_0_0/0.7),0_2px_14px_rgb(0_0_0/0.6)]"
        >
          สถาบันศุภปัญญาไอ.เค.
        </h1>
        <p
          class="text-md md:text-2xl text-white italic font-light text-center text-shadow-md text-shadow-black/60"
        >
          สถาบันกวดวิชาที่มีประสบการณ์การสอนกว่า 30 ปี ส่งต่อความสำเร็จให้นักเรียนจากรุ่นสู่รุ่น
        </p>
        <p
          class="text-md md:text-2xl text-white italic font-light text-center text-shadow-md text-shadow-black/60"
        >
          มั่นใจได้ว่าสถาบันศุภปัญญาไอ.เค. คือสถาบันกวดวิชาที่ดีที่สุดในย่านหนองแขม
        </p>
        <p
          class="text-md md:text-2xl text-white italic font-light text-center text-shadow-md text-shadow-black/60"
        >
          “วันนี้ระบบการสอนสดออนไลน์ของเราพร้อมแล้ว ด้วยความคมชัด Full HD พร้อมวิดีโอย้อนหลังกว่า <span
            class="underline"
          >
            300
          </span> วิดีโอ”
        </p>
      </div>
    </div>
  </div>
  <div class="container flex flex-col justify-center text-gray-800">
    <h2 class="text-2xl md:text-4xl font-semibold">วิดีโอที่น่าสนใจ</h2>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
      <button
        class="group gap-1 flex flex-col justify-center items-center"
        onclick={handleVideoModal}
      >
        <span class="w-full overflow-hidden">
          <img
            src="{promo.intro}/cover.jpg"
            alt="ภาพปกวิดีโอ New Normal Supapanya"
            class="w-full aspect-video object-cover group-hover:scale-110 transition-all duration-300 ease-in-out"
          />
        </span>
        <p>New Normal Supapanya</p>
      </button>
      <a class="group gap-1 flex flex-col justify-center items-center" href="/studytips">
        <span class="w-full overflow-hidden">
          <img
            src="{promo.studytips}/cover.jpg"
            alt="ภาพปกวิดีโอเกร็ดความรู้"
            class="w-full aspect-video object-cover group-hover:scale-110 transition-all duration-300 ease-in-out"
          />
        </span>
        <p>เกร็ดความรู้</p>
      </a>
      <a class="group gap-1 flex flex-col justify-center items-center" href="/portfolio">
        <span class="w-full overflow-hidden">
          <img
            src="{promo.portfolio}/cover.jpg"
            alt="ภาพปกวิดีโอความสำเร็จของนักเรียน"
            class="w-full aspect-video object-cover group-hover:scale-110 transition-all duration-300 ease-in-out"
          />
        </span>
        <p>ความสำเร็จของเรา</p>
      </a>
    </div>
  </div>
  {#if data.props.posts.length > 0}
    <div class="container flex flex-col justify-center pb-8">
      <h2 class="text-2xl md:text-4xl font-semibold">บทความล่าสุด</h2>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
        {#each data.props.posts as { title, link, picture }}
          <a class="group gap-1 flex flex-col items-center" href="/blog/{link}">
            <span class="w-full overflow-hidden">
              {#if picture}
                <img
                  src={picture}
                  alt=""
                  loading="lazy"
                  class="w-full aspect-video object-cover group-hover:scale-110 transition-all duration-300 ease-in-out"
                />
              {:else}
                <span class="w-full aspect-video bg-gray-100 flex items-center justify-center">
                  <img src="/images/logo.png" alt="" class="w-1/3 object-contain opacity-60" />
                </span>
              {/if}
            </span>
            <p>{title}</p>
          </a>
        {/each}
      </div>
    </div>
  {/if}
</div>
