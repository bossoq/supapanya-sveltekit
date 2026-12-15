// See https://kit.svelte.dev/docs/types#app

import type { JSONContent } from '@tiptap/core'
import type { CompositionEventHandler } from 'svelte/elements'

// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    interface Locals {
      user: UserInfo | null
    }
    /** What a page's load returns as `seo`, read by Head.svelte */
    interface Seo {
      title?: string
      description?: string
      image?: string
      canonical?: string
      type?: 'website' | 'article'
      publishedTime?: string
      noindex?: boolean
    }
    interface PageData {
      seo?: Seo
    }
    // interface Platform {}
  }
  namespace svelteHTML {
    interface HTMLAttributes<T> {
      onclickOutside?: CompositionEventHandler<T>
    }
  }
  interface ToastNotify {
    uuid: string
    type: string
    message: string
  }
  interface UserInfo {
    id: number
    userLogin: string
    displayName: string
    meta: {
      isAdmin: boolean
      role: string
      live: boolean
    }
    /** The password was set by an admin (generated); only /account is reachable until it changes */
    mustChangePassword: boolean
  }
  interface VideoData {
    id: number
    title: string
    url: string
    fileType: string
  }
  interface CourseData {
    authorId: number
    postContent: JSONContent
  }
  interface BlogData {
    id: number
    postDate: Date
    postTitle: string
    postContent: JSONContent
    postExcerpt: string | null
    postLink: string
    postPicture: string | null
  }
  interface User {
    id: number
    displayName: string
  }
  interface ListUsers {
    success: boolean
    message: string
    users: User[]
  }
  interface Conference {
    className: string | undefined
    teacher: string | undefined
    name: string
    meetingUri: string
    meetingCode: string | null | undefined
    startTime: string
  }
}

export {}
