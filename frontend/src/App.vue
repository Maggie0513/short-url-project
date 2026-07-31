<script setup>
import { computed, ref } from 'vue'
import { createShortUrl, updateUrlStatus } from './api/urlApi.js'

const destinationUrl = ref('')
const password = ref('')
const isLoading = ref(false)
const isUpdatingStatus = ref(false)
const errorMessage = ref('')
const createdUrl = ref(null)
const copyMessage = ref('')
const copyFailed = ref(false)

const shortUrl = computed(() => {
  if (!createdUrl.value) {
    return ''
  }

  return new URL(`/${createdUrl.value.shortCode}`, window.location.origin).href
})

function validateUrl(value) {
  if (!value) {
    return '請輸入網址'
  }

  try {
    //檢查格式
    const parsedUrl = new URL(value)
    //若協定不是http或https則不是合法網站
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return '請輸入有效的 HTTP 或 HTTPS 網址'
    }
  } catch {
    //new URL錯誤
    return '請輸入有效的 HTTP 或 HTTPS 網址'
  }

  return ''
}

function getChineseApiMessage(error) {
  const apiMessage = error?.response?.data?.message

  if (typeof apiMessage !== 'string' || !apiMessage.trim()) {
    return ''
  }

  if (apiMessage === 'URL is not reachable or did not return HTTP 200-399') {
    return '網址無法連線，或回應狀態不是 200 到 399'
  }

  return /[\u3400-\u9fff]/.test(apiMessage) ? apiMessage : ''
}

async function submitUrl() {
  if (isLoading.value) {
    return
  }

  errorMessage.value = ''
  copyMessage.value = ''
  copyFailed.value = false
  const trimmedUrl = destinationUrl.value.trim()

  const validationError = validateUrl(trimmedUrl)

  if (validationError) {
    errorMessage.value = validationError
    return
  }

  createdUrl.value = null
  isLoading.value = true

  try {
    createdUrl.value = await createShortUrl(
      trimmedUrl,
      password.value.trim() ? password.value : undefined,
    )
    createdUrl.value.isEnabled = true
  } catch (error) {
    const apiMessage = getChineseApiMessage(error)
    if (typeof apiMessage === 'string' && apiMessage.trim()) {
      errorMessage.value = apiMessage
    } else if (error?.request && !error?.response) {
      errorMessage.value = '無法連線到後端服務，請確認後端已啟動'
    } else {
      errorMessage.value = '建立短網址失敗，請稍後再試'
    }
  } finally {
    isLoading.value = false
  }
}

async function updateStatus(isEnabled) {
  if (!createdUrl.value || isUpdatingStatus.value) {
    return
  }

  errorMessage.value = ''
  isUpdatingStatus.value = true

  try {
    const result = await updateUrlStatus(
      createdUrl.value.shortCode,
      isEnabled,
    )
    createdUrl.value.isEnabled = result.isEnabled
  } catch (error) {
    const apiMessage = getChineseApiMessage(error)
    errorMessage.value = apiMessage || '更新短網址狀態失敗，請稍後再試'
  } finally {
    isUpdatingStatus.value = false
  }
}

async function copyShortUrl() {
  if (!shortUrl.value) {
    return
  }

  copyMessage.value = ''
  copyFailed.value = false

  try {
    await navigator.clipboard.writeText(shortUrl.value)
    copyMessage.value = '已複製短網址'
  } catch {
    copyFailed.value = true
    copyMessage.value = '無法複製短網址，請手動複製'
  }
}
</script>

<template>
  <main class="min-h-screen bg-[#f7f7fb] px-4 py-3.5 text-[#55566a]">
    <form
      aria-label="短網址設定"
      class="mx-auto w-full max-w-[1200px]"
      novalidate
      @submit.prevent="submitUrl"
    >
      <div class="grid grid-cols-1 gap-x-2 gap-y-4 md:grid-cols-[2fr_1fr_1fr]">
        <div class="space-y-1.5">
          <label
            for="destination-url"
            class="block text-sm font-medium"
          >
            連結
          </label>
          <input
            id="destination-url"
            v-model="destinationUrl"
            type="url"
            placeholder="請輸入或貼上完整的網址"
            :aria-invalid="Boolean(errorMessage)"
            aria-describedby="destination-url-error"
            @keydown.enter.prevent="submitUrl"
            class="h-[38px] w-full rounded-[2px] border border-[#d3d3dc] bg-white px-3 text-sm text-[#55566a] outline-none placeholder:text-[#a2a4b7] focus-visible:border-[#77798f] focus-visible:ring-1 focus-visible:ring-[#77798f]/30"
          >
          <p
            v-if="errorMessage"
            id="destination-url-error"
            role="alert"
            class="text-xs text-red-600"
          >
            {{ errorMessage }}
          </p>
          <p class="text-xs leading-[1.45] md:text-[11px]">
            貼上的網址若包括 utm 標籤，會自動解析並使用 Google Analytics 功能
          </p>
        </div>

        <div class="space-y-1.5">
          <label
            for="short-url"
            class="block text-sm font-medium"
          >
            短網址
          </label>
          <div class="relative">
            <input
              id="short-url"
              type="text"
              :value="shortUrl"
              readonly
              aria-describedby="short-url-help"
              class="h-[38px] w-full rounded-[2px] border border-[#d3d3dc] bg-white px-3 pr-10 text-sm outline-none focus-visible:border-[#77798f] focus-visible:ring-1 focus-visible:ring-[#77798f]/30"
            >
            <button
              type="button"
              aria-label="複製短網址"
              :disabled="!shortUrl"
              class="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-xs text-[#6f7189] disabled:cursor-not-allowed disabled:opacity-50"
              @click="copyShortUrl"
            >
              複製
            </button>
          </div>
          <p
            id="short-url-help"
            class="text-xs leading-[1.45]"
          >
            可自行填寫，或是自動產生
          </p>
          <p
            v-if="copyMessage"
            :role="copyFailed ? 'alert' : 'status'"
            aria-live="polite"
            class="text-xs"
            :class="{ 'text-red-600': copyFailed }"
          >
            {{ copyMessage }}
          </p>
        </div>

        <div class="space-y-1.5">
          <label
            for="password"
            class="block text-sm font-medium"
          >
            密碼保護
          </label>
          <div class="relative">
            <input
              id="password"
              v-model="password"
              type="password"
              aria-describedby="password-help"
              class="h-[38px] w-full rounded-[2px] border border-[#d3d3dc] bg-white px-3 pr-10 text-sm outline-none focus-visible:border-[#77798f] focus-visible:ring-1 focus-visible:ring-[#77798f]/30"
            >
          </div>
          <p
            id="password-help"
            class="text-xs leading-[1.45]"
          >
            若不使用密碼保護，將此欄位清空即可
          </p>
        </div>
      </div>

      <div
        v-if="createdUrl"
        class="mt-4 text-sm"
      >
        <p>
          原始網址：
        <a
          data-testid="created-original-url"
          :href="createdUrl.originalUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="break-all text-[#55566a] underline"
        >
          {{ createdUrl.originalUrl }}
        </a>
        </p>
        <p class="mt-2">目前狀態：{{ createdUrl.isEnabled ? '啟用中' : '已停用' }}</p>
        <div class="mt-2 flex gap-2">
          <button
            v-if="createdUrl.isEnabled"
            type="button"
            :disabled="isUpdatingStatus"
            class="rounded-[2px] bg-[#25202c] px-3 py-1.5 text-xs text-white disabled:opacity-60"
            @click="updateStatus(false)"
          >
            停用
          </button>
          <button
            v-else
            type="button"
            :disabled="isUpdatingStatus"
            class="rounded-[2px] bg-[#25202c] px-3 py-1.5 text-xs text-white disabled:opacity-60"
            @click="updateStatus(true)"
          >
            重新啟用
          </button>
        </div>
      </div>

      <div class="mt-4">
        <div class="mb-1.5 flex items-center gap-1.5">
          <label
            for="note"
            class="text-sm font-medium"
          >
            備註說明
          </label>
          <span class="inline-flex h-5 items-center gap-1 rounded-sm bg-[#25202c] px-2 text-[11px] text-white">
            取得頁面資訊
          </span>
        </div>
        <textarea
          id="note"
          class="block h-[61px] w-full resize-none rounded-[2px] border border-[#d3d3dc] bg-white px-3 py-2 text-sm outline-none focus-visible:border-[#77798f] focus-visible:ring-1 focus-visible:ring-[#77798f]/30"
        />
      </div>

      <div class="mt-4 flex justify-end">
        <button
          type="submit"
          :disabled="isLoading"
          class="h-[38px] rounded-[2px] bg-[#25202c] px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {{ isLoading ? '建立中…' : '建立短網址' }}
        </button>
      </div>

      <div class="mt-4 border-t border-[#dedee5]" />
    </form>
  </main>
</template>
