import { browser } from '$app/env'
import { writable } from 'svelte/store'
import type { Writable } from 'svelte/store'

const storage = browser ? JSON.parse(window.localStorage['prefs'] || '{}') || {} : {}
if (browser && storage.darkTheme === undefined) {
  storage.darkTheme = window.matchMedia('(prefers-color-scheme: dark)').matches
}

const storeSettings = () => {
  if (browser) {
    window.localStorage['prefs'] = JSON.stringify(storage)
  }
}

export const darkTheme: Writable<boolean> = writable(storage.darkTheme ?? false)
export const toastsList: Writable<ToastNotify[]> = writable([])

export type ToastType = 'success' | 'error' | 'warning'

/** Shows a toast; ToastNotify removes it after 10 seconds or when closed. */
export const addToast = (message: string, type: ToastType = 'success') => {
  const uuid =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).substring(2)
  toastsList.update((toasts) => [...toasts, { uuid, type, message }])
}

darkTheme.subscribe((value) => {
  storage.darkTheme = value
  storeSettings()
})
