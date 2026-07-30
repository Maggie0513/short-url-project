<template>
  <main class="min-h-screen bg-[#f7f7fb] px-4 py-3.5 text-[#55566a]">
    <section
      aria-label="短網址設定"
      class="mx-auto w-full max-w-[1200px]"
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
            type="url"
            readonly
            placeholder="請輸入或貼上完整的網址"
            class="h-[38px] w-full rounded-[2px] border border-[#d3d3dc] bg-white px-3 text-sm text-[#55566a] outline-none placeholder:text-[#a2a4b7]"
          >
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
              readonly
              aria-describedby="short-url-help"
              class="h-[38px] w-full rounded-[2px] border border-[#d3d3dc] bg-white px-3 pr-10 text-sm outline-none"
            >
            <span
              aria-hidden="true"
              class="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#6f7189]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                class="size-5"
                stroke="currentColor"
                stroke-width="1.8"
              >
                <rect x="8" y="3" width="10" height="14" rx="2" />
                <path d="M6 7H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-1" />
              </svg>
            </span>
          </div>
          <p
            id="short-url-help"
            class="text-xs leading-[1.45]"
          >
            可自行填寫，或是自動產生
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
              type="password"
              readonly
              aria-describedby="password-help"
              class="h-[38px] w-full rounded-[2px] border border-[#d3d3dc] bg-white px-3 pr-10 text-sm outline-none"
            >
            <span
              aria-hidden="true"
              class="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#6f7189]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                class="size-5"
                stroke="currentColor"
                stroke-width="1.8"
              >
                <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
                <circle cx="12" cy="12" r="2.6" />
              </svg>
            </span>
          </div>
          <p
            id="password-help"
            class="text-xs leading-[1.45]"
          >
            若不使用密碼保護，將此欄位清空即可
          </p>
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
            <svg
              viewBox="0 0 24 24"
              fill="none"
              class="size-3.5"
              stroke="currentColor"
              stroke-width="1.8"
            >
              <path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 8.5 4.5 4.5 0 0 0 7 18Z" />
              <path d="m9.5 12 2.5-2.5 2.5 2.5M12 9.5V15" />
            </svg>
            取得頁面資訊
          </span>
        </div>
        <textarea
          id="note"
          readonly
          class="block h-[61px] w-full resize-none rounded-[2px] border border-[#d3d3dc] bg-white px-3 py-2 text-sm outline-none"
        />
      </div>

      <div class="mt-3 flex w-fit items-center gap-2 text-sm font-medium">
        <span
          aria-hidden="true"
          class="flex size-5 items-center justify-center rounded-[2px] bg-[#25202c] text-white"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            class="size-4"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2.3"
          >
            <path d="m4 10 4 4 8-9" />
          </svg>
        </span>
        是否啟用
      </div>

      <div class="mt-4 border-t border-[#dedee5]" />
    </section>
  </main>
</template>
