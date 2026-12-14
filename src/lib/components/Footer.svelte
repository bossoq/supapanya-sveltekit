<script lang="ts">
  import remixiconUrl from 'remixicon/fonts/remixicon.symbol.svg'

  const year = new Date().getFullYear()
</script>

<footer class="w-full bg-gray-100 text-gray-800">
  <div
    class="container mx-auto px-4 py-5 flex flex-col sm:flex-row gap-2 justify-between items-center text-center"
  >
    <span>© {year} สงวนลิขสิทธิ์ โดย สถาบันศุภปัญญา ไอ.เค.</span>
    <a
      target="_blank"
      href="https://www.facebook.com/supapanyaik"
      rel="noreferrer"
      class="flex flex-row gap-2 items-center hover:text-blue-light-key"
    >
      <svg class="aspect-square w-6" fill="currentColor" aria-hidden="true">
        <use xlink:href="{remixiconUrl}#ri-facebook-circle-fill" />
      </svg>
      <span>สถาบันศุภปัญญาไอ.เค. บน Facebook</span>
    </a>
  </div>
</footer>
