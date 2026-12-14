<script lang="ts">
  import type { Snippet } from 'svelte'

  // A native <dialog> opened with showModal(): the browser traps focus inside it, closes it on
  // Escape, hides the page behind it from screen readers and returns focus to the opener.
  // modalViewed is written back to the parent (bind:modalViewed) when the dialog closes
  let {
    // eslint-disable-next-line no-useless-assignment
    modalViewed = $bindable(),
    label,
    children
  }: {
    modalViewed: boolean
    /** accessible name of the dialog, read out when it opens */
    label: string
    children: Snippet
  } = $props()

  let dialog: HTMLDialogElement

  $effect(() => {
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  })

  const close = () => dialog.close()
  // a text selection dragged out of the dialog ends with a click on the backdrop; only a press
  // that also started there closes it
  let pressedBackdrop = false
</script>

<!-- a click on the dialog element itself (not its contents) is a click on the backdrop;
     keyboard users close it with Escape or the close button -->
<dialog
  bind:this={dialog}
  aria-label={label}
  class="m-auto p-0 rounded-lg shadow-xl bg-white max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-2rem)] backdrop:bg-gray-500/75"
  onclose={() => (modalViewed = false)}
  onmousedown={(e) => (pressedBackdrop = e.target === dialog)}
  onclick={(e) => {
    if (e.target === dialog && pressedBackdrop) close()
  }}
>
  <div class="relative px-4 pt-10 pb-4 sm:px-6 sm:pb-6">
    <button
      type="button"
      class="absolute right-2 top-2 p-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900"
      aria-label="ปิด"
      onclick={close}
    >
      <svg class="w-4 h-4" viewBox="0 0 14 14" fill="none" aria-hidden="true">
        <path
          stroke="currentColor"
          stroke-linecap="round"
          stroke-width="2"
          d="m1 1 6 6m0 0 6 6M7 7l6-6M7 7l-6 6"
        />
      </svg>
    </button>
    {@render children()}
  </div>
</dialog>
