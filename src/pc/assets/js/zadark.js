/*
  ZaDark – Zalo Dark Mode
  Made by Quaric
*/

/* global performance */

(function () {
  if (typeof require === 'function') {
    window.$ = require('zadark/libs/zadark-jquery.min.js')
    window.hotkeys = require('zadark/libs/zadark-hotkeys-js.min.js')
    window.Toastify = require('zadark/libs/zadark-toastify.min.js')
    window.WebFont = require('zadark/libs/zadark-webfont.min.js')
    window.introJs = require('zadark/libs/zadark-introjs.min.js')
    window.localforage = require('zadark/libs/zadark-localforage.min.js')
  }

  // ============================================================
  // Notification Privacy Interceptor (for macOS native notifications)
  // Must be set up early before Zalo's code creates notifications
  // Windows also has main process handler in zadark-main.js for znotification.html
  // ============================================================
  const NOTIFICATION_CONTENT_KEY = '@ZaDark:ENABLED_HIDE_NOTIFICATION_CONTENT'
  const NOTIFICATION_SENDER_KEY = '@ZaDark:ENABLED_HIDE_NOTIFICATION_SENDER'
  const NOTIFICATION_PLACEHOLDER = '••••••'

  // Store original Notification constructor
  const OriginalNotification = window.Notification

  // Create proxy Notification constructor
  const ZaDarkNotification = function (title, options) {
    const hideContent = localStorage.getItem(NOTIFICATION_CONTENT_KEY) === 'true'
    const hideSender = localStorage.getItem(NOTIFICATION_SENDER_KEY) === 'true'

    // Debug logging
    const bodyForLog = options && options.body ? options.body : undefined
    console.log('[ZaDark] Notification intercepted:', { title: title, body: bodyForLog, hideContent: hideContent, hideSender: hideSender })

    // Modify notification based on privacy settings
    let modifiedTitle = title
    const modifiedOptions = options ? Object.assign({}, options) : {}

    if (hideSender && title) {
      modifiedTitle = NOTIFICATION_PLACEHOLDER
    }

    if (hideContent && modifiedOptions.body) {
      modifiedOptions.body = NOTIFICATION_PLACEHOLDER
    }

    console.log('[ZaDark] Notification modified:', { title: modifiedTitle, body: modifiedOptions.body })

    // Call original Notification constructor
    return new OriginalNotification(modifiedTitle, modifiedOptions)
  }

  // Copy static properties and methods from original Notification
  ZaDarkNotification.permission = OriginalNotification.permission
  if (OriginalNotification.requestPermission) {
    ZaDarkNotification.requestPermission = OriginalNotification.requestPermission.bind(OriginalNotification)
  }

  // Define permission as a getter to always get current value
  Object.defineProperty(ZaDarkNotification, 'permission', {
    get: function () {
      return OriginalNotification.permission
    }
  })

  // Replace global Notification with our proxy
  window.Notification = ZaDarkNotification

  // ============================================================
  // Zalo PC >= v26.10 removes injected <link> tags from <head> at runtime, re-add them when missing
  const ZADARK_STYLESHEETS = [
    'zadark/css/zadark-fonts.min.css',
    'zadark/css/zadark.min.css',
    'zadark/css/zadark-popup.min.css'
  ]

  const ensureZaDarkStylesheets = () => {
    ZADARK_STYLESHEETS.forEach((href) => {
      if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) return

      const linkEl = document.createElement('link')
      linkEl.rel = 'stylesheet'
      linkEl.href = href
      document.head.appendChild(linkEl)
    })
  }

  ensureZaDarkStylesheets()
  new MutationObserver(ensureZaDarkStylesheets).observe(document.head, { childList: true })

  const ZADARK_THEME_KEY = '@ZaDark:THEME'
  const ZADARK_FONT_FAMILY_KEY = '@ZaDark:FONT_FAMILY'
  const ZADARK_FONT_SIZE_KEY = '@ZaDark:FONT_SIZE'
  const ZADARK_TRANSLATE_TARGET_KEY = '@ZaDark:TRANSLATE_TARGET'
  const ZADARK_TRANSLATE_FOOTNOTES_KEY = '@ZaDark:TRANSLATE_FOOTNOTES'
  const ZADARK_LOCAL_TRANSLATE_STORAGE_PATH_KEY = '@ZaDark:LOCAL_TRANSLATE_STORAGE_PATH'
  const ZADARK_LOCAL_TRANSLATE_VARIANT_KEY = '@ZaDark:LOCAL_TRANSLATE_VARIANT'
  const ZADARK_LOCAL_TRANSLATE_ACCELERATOR_KEY = '@ZaDark:LOCAL_TRANSLATE_ACCELERATOR'
  const ZADARK_TRANSLATE_ENGINE_KEY = '@ZaDark:TRANSLATE_ENGINE'
  const ZADARK_TRANSLATE_CLOUD_CONTEXT_KEY = '@ZaDark:TRANSLATE_CLOUD_CONTEXT'
  const ZADARK_THREAD_CHAT_BG_KEY = 'THREAD_CHAT_BG' // localforage key
  const getLocalTranslateApiUrl = () => window.ZADARK_LOCAL_TRANSLATE_API_URL || 'http://127.0.0.1:5555/v1'
  // Every call to the local backend carries the per-launch token that zadark-main.js injects into Zalo's window.
  // The token arrives after the page loads, so the first calls wait for it (at most 5 s, once).
  let localTranslateTokenReady = null
  const waitForLocalTranslateToken = () => {
    if (window.ZADARK_LOCAL_TRANSLATE_TOKEN) return Promise.resolve(window.ZADARK_LOCAL_TRANSLATE_TOKEN)
    if (!localTranslateTokenReady) {
      localTranslateTokenReady = new Promise((resolve) => {
        const startedAt = Date.now()
        const timer = setInterval(() => {
          if (window.ZADARK_LOCAL_TRANSLATE_TOKEN || Date.now() - startedAt > 5000) {
            clearInterval(timer)
            resolve(window.ZADARK_LOCAL_TRANSLATE_TOKEN || '')
          }
        }, 50)
      })
    }
    return localTranslateTokenReady
  }
  const localTranslateFetch = async (url, options = {}) => {
    const token = await waitForLocalTranslateToken()
    if (!token) return fetch(url, options)
    return fetch(url, { ...options, headers: { ...options.headers, 'x-zadark-token': token } })
  }

  const ZADARK_ENABLED_HIDE_LATEST_MESSAGE_KEY = '@ZaDark:ENABLED_HIDE_LATEST_MESSAGE'
  const ZADARK_ENABLED_HIDE_CONV_AVATAR_KEY = '@ZaDark:ENABLED_HIDE_CONV_AVATAR'
  const ZADARK_ENABLED_HIDE_CONV_NAME_KEY = '@ZaDark:ENABLED_HIDE_CONV_NAME'
  const ZADARK_ENABLED_HIDE_THREAD_CHAT_MESSAGE_KEY = '@ZaDark:ENABLED_HIDE_THREAD_CHAT_MESSAGE'
  const ZADARK_ENABLED_SHOW_MESSAGE_ON_TEXTING_INPUT_KEY = '@ZaDark:ENABLED_SHOW_MESSAGE_ON_TEXTING_INPUT'
  const ZADARK_HIDE_MESSAGE_TIMEOUT_MS_KEY = '@ZaDark:HIDE_MESSAGE_TIMEOUT_MS'

  const ZADARK_ENABLED_HIDE_NOTIFICATION_CONTENT_KEY = '@ZaDark:ENABLED_HIDE_NOTIFICATION_CONTENT'
  const ZADARK_ENABLED_HIDE_NOTIFICATION_SENDER_KEY = '@ZaDark:ENABLED_HIDE_NOTIFICATION_SENDER'

  const ZADARK_ENABLED_BLOCK_TYPING_KEY = '@ZaDark:ENABLED_BLOCK_TYPING'
  const ZADARK_ENABLED_BLOCK_DELIVERED_KEY = '@ZaDark:ENABLED_BLOCK_DELIVERED'
  const ZADARK_ENABLED_BLOCK_SEEN_KEY = '@ZaDark:ENABLED_BLOCK_SEEN'
  const BLOCK_STORAGE_KEYS = {
    block_typing: ZADARK_ENABLED_BLOCK_TYPING_KEY,
    block_delivered: ZADARK_ENABLED_BLOCK_DELIVERED_KEY,
    block_seen: ZADARK_ENABLED_BLOCK_SEEN_KEY
  }
  const BLOCK_IDS = ['block_typing', 'block_delivered', 'block_seen', 'block_online']

  const ZADARK_USE_HOTKEYS = '@ZaDark:USE_HOTKEYS'
  const ZADARK_KNOWN_VERSION_KEY = '@ZaDark:KNOWN_VERSION'
  const ZALO_APP_VERSION_KEY = 'sh_app_ver'

  const ZADARK_MIGRATION_KEY = '@ZaDark:MIGRATION'
  const ZADARK_MIGRATION_VALUE = 'm+Jd9BU7kPe66ysM'

  const HOTKEYS_TOAST_MESSAGE = {
    fontSize: function (fontSize) {
      return `Đã áp dụng cỡ chữ ${fontSize}px`
    },
    hideLatestMessage: {
      true: 'Đã bật Ẩn Tin nhắn gần nhất',
      false: 'Đã tắt Ẩn Tin nhắn gần nhất'
    },
    hideThreadChatMessage: {
      true: 'Đã bật Ẩn Tin nhắn trong cuộc trò chuyện',
      false: 'Đã tắt Ẩn Tin nhắn trong cuộc trò chuyện'
    },
    hideConvAvatar: {
      true: 'Đã bật Ẩn Ảnh đại diện',
      false: 'Đã tắt Ẩn Ảnh đại diện'
    },
    hideConvName: {
      true: 'Đã bật Ẩn Tên cuộc trò chuyện',
      false: 'Đã tắt Ẩn Tên cuộc trò chuyện'
    },
    block_typing: {
      true: 'Đã bật Ẩn trạng thái Đang soạn tin',
      false: 'Đã tắt Ẩn trạng thái Đang soạn tin'
    },
    block_delivered: {
      true: 'Đã bật Ẩn trạng thái Đã nhận',
      false: 'Đã tắt Ẩn trạng thái Đã nhận'
    },
    block_seen: {
      true: 'Đã bật Ẩn trạng thái Đã xem',
      false: 'Đã tắt Ẩn trạng thái Đã xem'
    },
    useHotkeys: {
      true: 'Đã kích hoạt phím tắt',
      false: 'Đã vô hiệu hoá phím tắt'
    },
    hideNotificationContent: {
      true: 'Đã bật Ẩn Nội dung thông báo\n(Liên hệ duykhang5687@gmail.com nếu gặp lỗi về tính năng này)',
      false: 'Đã tắt Ẩn Nội dung thông báo\n(Liên hệ duykhang5687@gmail.com nếu gặp lỗi về tính năng này)'
    },
    hideNotificationSender: {
      true: 'Đã bật Ẩn Người gửi thông báo\n(Liên hệ duykhang5687@gmail.com nếu gặp lỗi về tính năng này)',
      false: 'Đã tắt Ẩn Người gửi thông báo\n(Liên hệ duykhang5687@gmail.com nếu gặp lỗi về tính năng này)'
    }
  }

  const COMMON_TOAST_MESSAGE = {
    needToRestart: 'Bạn vui lòng tắt & mở lại Zalo PC để áp dụng thay đổi'
  }

  const zadarkLocalforage = window.localforage.createInstance({
    name: 'zadark'
  })

  const ZaDarkCookie = {
    isSupport: () => {
      if (window.$zelectron && typeof window.$zelectron.setCookie === 'function') {
        return true
      }

      if (window.electronAPI && typeof window.electronAPI.setCustomCookie === 'function') {
        return true
      }

      return false
    },

    set: async (name, value) => {
      try {
        const url = 'https://zadark.com/'
        const domain = 'zadark.com'

        if (window.$zelectron && typeof window.$zelectron.setCookie === 'function') {
          await window.$zelectron.setCookie(name, value, url, domain)
          return true
        }

        if (window.electronAPI && typeof window.electronAPI.setCustomCookie === 'function') {
          await window.electronAPI.setCustomCookie(url, domain, {
            name,
            value,
            expirationDate: Date.now() + 31536e6 // 1 year
          })
          return true
        }

        return false
      } catch (error) {
        return false
      }

      // Refs:
      // Zalo <= 23.6.1
      // window.electronAPI.setCustomCookie('https://zadark.com', 'zadark.com', { name: "@ZaDark:THEME", value: "dark", expirationDate: Date.now() + 31536e6 })
      //
      // Zalo >= 23.7.1
      // window.$zelectron.setCookie('@ZaDark:THEME', 'dark', 'https://zadark.com', 'zadark.com')
    }
  }

  const ZaDarkStorage = {
    getTheme: () => {
      return localStorage.getItem(ZADARK_THEME_KEY) || 'dark'
    },
    saveTheme: (theme) => {
      return localStorage.setItem(ZADARK_THEME_KEY, theme)
    },

    getFontFamily: () => {
      const value = localStorage.getItem(ZADARK_FONT_FAMILY_KEY)

      if (value === null) {
        return 'Open Sans'
      }

      return value
    },
    saveFontFamily: (font) => {
      return localStorage.setItem(ZADARK_FONT_FAMILY_KEY, font)
    },

    getFontSize: () => {
      return localStorage.getItem(ZADARK_FONT_SIZE_KEY) || '16'
    },
    saveFontSize: (fontSize) => {
      return localStorage.setItem(ZADARK_FONT_SIZE_KEY, fontSize)
    },

    saveTranslateTarget: (translateTarget) => {
      return localStorage.setItem(ZADARK_TRANSLATE_TARGET_KEY, translateTarget)
    },
    getTranslateTarget: () => {
      return localStorage.getItem(ZADARK_TRANSLATE_TARGET_KEY) || 'vi'
    },
    saveTranslateFootnotes: (enabled) => {
      return localStorage.setItem(ZADARK_TRANSLATE_FOOTNOTES_KEY, enabled)
    },
    getTranslateFootnotes: () => {
      return localStorage.getItem(ZADARK_TRANSLATE_FOOTNOTES_KEY) !== 'false'
    },
    saveLocalTranslateStoragePath: (storagePath) => {
      return localStorage.setItem(ZADARK_LOCAL_TRANSLATE_STORAGE_PATH_KEY, storagePath)
    },
    getLocalTranslateStoragePath: () => {
      return localStorage.getItem(ZADARK_LOCAL_TRANSLATE_STORAGE_PATH_KEY) || ''
    },
    saveLocalTranslateVariant: (variantId) => {
      return localStorage.setItem(ZADARK_LOCAL_TRANSLATE_VARIANT_KEY, variantId)
    },
    getLocalTranslateVariant: () => {
      return localStorage.getItem(ZADARK_LOCAL_TRANSLATE_VARIANT_KEY) || ''
    },
    saveLocalTranslateAccelerator: (accelerator) => {
      return localStorage.setItem(ZADARK_LOCAL_TRANSLATE_ACCELERATOR_KEY, ['cpu', 'vulkan', 'cuda'].includes(accelerator) ? accelerator : 'auto')
    },
    getLocalTranslateAccelerator: () => {
      const accelerator = localStorage.getItem(ZADARK_LOCAL_TRANSLATE_ACCELERATOR_KEY)
      return ['cpu', 'vulkan', 'cuda'].includes(accelerator) ? accelerator : 'auto'
    },
    saveTranslateEngine: (engine) => {
      return localStorage.setItem(ZADARK_TRANSLATE_ENGINE_KEY, engine === 'cloud' ? 'cloud' : 'local')
    },
    getTranslateEngine: () => {
      return localStorage.getItem(ZADARK_TRANSLATE_ENGINE_KEY) === 'cloud' ? 'cloud' : 'local'
    },
    hasTranslateEngine: () => {
      return localStorage.getItem(ZADARK_TRANSLATE_ENGINE_KEY) !== null
    },
    saveTranslateCloudContext: (enabled) => {
      return localStorage.setItem(ZADARK_TRANSLATE_CLOUD_CONTEXT_KEY, enabled ? 'true' : 'false')
    },
    getTranslateCloudContext: () => {
      return localStorage.getItem(ZADARK_TRANSLATE_CLOUD_CONTEXT_KEY) !== 'false'
    },

    /**
     *
     * @param {string} key
     * @param {File} imageFile
     * @returns {Promise<File>}
     */
    saveThreadChatBg: (key, imageFile) => {
      if (!imageFile) {
        return zadarkLocalforage.removeItem(key)
      }
      return zadarkLocalforage.setItem(key, imageFile)
    },
    /**
     * @async
     * @function getThreadChatBg
     * @param {string} key
     * @returns {Promise<File>}
     */
    getThreadChatBg: (key) => {
      return zadarkLocalforage.getItem(key)
    },

    saveEnabledHideLatestMessage: (isEnabled) => {
      return localStorage.setItem(ZADARK_ENABLED_HIDE_LATEST_MESSAGE_KEY, isEnabled)
    },
    getEnabledHideLatestMessage: () => {
      return localStorage.getItem(ZADARK_ENABLED_HIDE_LATEST_MESSAGE_KEY) === 'true'
    },

    saveEnabledHideConvAvatar: (isEnabled) => {
      return localStorage.setItem(ZADARK_ENABLED_HIDE_CONV_AVATAR_KEY, isEnabled)
    },
    getEnabledHideConvAvatar: () => {
      return localStorage.getItem(ZADARK_ENABLED_HIDE_CONV_AVATAR_KEY) === 'true'
    },

    saveEnabledHideConvName: (isEnabled) => {
      return localStorage.setItem(ZADARK_ENABLED_HIDE_CONV_NAME_KEY, isEnabled)
    },
    getEnabledHideConvName: () => {
      return localStorage.getItem(ZADARK_ENABLED_HIDE_CONV_NAME_KEY) === 'true'
    },

    saveEnabledHideThreadChatMessage: (isEnabled) => {
      return localStorage.setItem(ZADARK_ENABLED_HIDE_THREAD_CHAT_MESSAGE_KEY, isEnabled)
    },
    getEnabledHideThreadChatMessage: () => {
      return localStorage.getItem(ZADARK_ENABLED_HIDE_THREAD_CHAT_MESSAGE_KEY) === 'true'
    },

    saveEnabledShowMessageOnTextingInput: (isEnabled) => {
      return localStorage.setItem(ZADARK_ENABLED_SHOW_MESSAGE_ON_TEXTING_INPUT_KEY, isEnabled)
    },
    getEnabledShowMessageOnTextingInput: () => {
      return localStorage.getItem(ZADARK_ENABLED_SHOW_MESSAGE_ON_TEXTING_INPUT_KEY) === 'true'
    },

    saveHideMessageTimeoutMs: (timeoutMs) => {
      return localStorage.setItem(ZADARK_HIDE_MESSAGE_TIMEOUT_MS_KEY, timeoutMs)
    },
    getHideMessageTimeoutMs: () => {
      return parseInt(localStorage.getItem(ZADARK_HIDE_MESSAGE_TIMEOUT_MS_KEY) || '3000', 10)
    },

    saveEnabledHideNotificationContent: (isEnabled) => {
      ZaDarkCookie.set(ZADARK_ENABLED_HIDE_NOTIFICATION_CONTENT_KEY, isEnabled ? 'true' : 'false')
      return localStorage.setItem(ZADARK_ENABLED_HIDE_NOTIFICATION_CONTENT_KEY, isEnabled)
    },
    getEnabledHideNotificationContent: () => {
      return localStorage.getItem(ZADARK_ENABLED_HIDE_NOTIFICATION_CONTENT_KEY) === 'true'
    },

    saveEnabledHideNotificationSender: (isEnabled) => {
      ZaDarkCookie.set(ZADARK_ENABLED_HIDE_NOTIFICATION_SENDER_KEY, isEnabled ? 'true' : 'false')
      return localStorage.setItem(ZADARK_ENABLED_HIDE_NOTIFICATION_SENDER_KEY, isEnabled)
    },
    getEnabledHideNotificationSender: () => {
      return localStorage.getItem(ZADARK_ENABLED_HIDE_NOTIFICATION_SENDER_KEY) === 'true'
    },

    saveBlockSettings: (blockId, isEnabled) => {
      const key = BLOCK_STORAGE_KEYS[blockId]
      if (key) {
        ZaDarkCookie.set(key, isEnabled ? 'true' : 'false')
        return localStorage.setItem(key, isEnabled)
      }
    },
    getBlockSettings: () => {
      return {
        block_typing: localStorage.getItem(ZADARK_ENABLED_BLOCK_TYPING_KEY) === 'true',
        block_delivered: localStorage.getItem(ZADARK_ENABLED_BLOCK_DELIVERED_KEY) === 'true',
        block_seen: localStorage.getItem(ZADARK_ENABLED_BLOCK_SEEN_KEY) === 'true'
      }
    },

    saveUseHotkeys: (useHotkeys) => {
      return localStorage.setItem(ZADARK_USE_HOTKEYS, useHotkeys)
    },
    getUseHotkeys: () => {
      const value = localStorage.getItem(ZADARK_USE_HOTKEYS) || 'true'
      return value === 'true'
    },

    getKnownVersion: () => {
      return localStorage.getItem(ZADARK_KNOWN_VERSION_KEY) || '0.0'
    },
    saveKnownVersion: (version) => {
      return localStorage.setItem(ZADARK_KNOWN_VERSION_KEY, version)
    },

    getZaloAppVersion: () => {
      return localStorage.getItem(ZALO_APP_VERSION_KEY) || '0.0'
    },

    isMigrationNeeded: () => {
      return localStorage.getItem(ZADARK_MIGRATION_KEY) !== ZADARK_MIGRATION_VALUE
    },
    setMigrationDone: () => {
      return localStorage.setItem(ZADARK_MIGRATION_KEY, ZADARK_MIGRATION_VALUE)
    }
  }

  const ZaDarkLogger = {
    maxLogs: 500,
    storageKey: '@ZaDark:DEBUG_LOGS',

    log: function (level, message, data = null) {
      const timestamp = new Date().toISOString()
      const logEntry = {
        timestamp,
        level,
        message,
        data: data ? JSON.stringify(data, null, 2) : null
      }

      // Also log to console if available
      if (window.console) {
        const consoleMethod = console[level] || console.log
        consoleMethod(`[ZaDark ${level.toUpperCase()}] ${message}`, data || '')
      }

      try {
        // Get existing logs
        const existingLogs = JSON.parse(localStorage.getItem(this.storageKey) || '[]')

        // Add new log
        existingLogs.push(logEntry)

        // Keep only recent logs
        if (existingLogs.length > this.maxLogs) {
          existingLogs.splice(0, existingLogs.length - this.maxLogs)
        }

        // Save back to localStorage
        localStorage.setItem(this.storageKey, JSON.stringify(existingLogs))
      } catch (error) {
        // Fallback if localStorage fails
        if (window.console) {
          console.error('[ZaDark] Failed to save log:', error)
        }
      }
    },

    debug: function (message, data) { this.log('debug', message, data) },
    info: function (message, data) { this.log('info', message, data) },
    warn: function (message, data) { this.log('warn', message, data) },
    error: function (message, data) { this.log('error', message, data) },

    getLogs: function () {
      try {
        return JSON.parse(localStorage.getItem(this.storageKey) || '[]')
      } catch (error) {
        return []
      }
    },

    clearLogs: function () {
      localStorage.removeItem(this.storageKey)
    },

    exportLogs: function () {
      const logs = this.getLogs()
      const logText = logs.map(log => {
        let line = `[${log.timestamp}] ${log.level.toUpperCase()}: ${log.message}`
        if (log.data) {
          line += `\nData: ${log.data}`
        }
        return line
      }).join('\n\n')

      return logText
    }
  }

  const ZaDarkUtils = {
    getZaDarkVersion: () => {
      return $('html').data('zadark-version')
    },

    getCurrentConvId: () => {
      return document.body.getAttribute('data-current-conv-id')
    },

    toggleBodyClassName: (className, isEnabled) => {
      if (isEnabled) {
        document.body.classList.add(className)
      } else {
        document.body.classList.remove(className)
      }
    },

    isMac: () => {
      return document.documentElement.getAttribute('data-zadark-os') === 'macOS'
    },

    setThemeAttr: (themeMode) => {
      document.documentElement.setAttribute('data-zadark-theme', themeMode)
    },

    setFontFamilyAttr: (fontFamily) => {
      if (!fontFamily) {
        document.querySelector(':root').style.removeProperty('--zadark-font-family')
        document.documentElement.removeAttribute('data-zadark-use-font')
        return
      }

      document.querySelector(':root').style.setProperty('--zadark-font-family', fontFamily)
      document.documentElement.setAttribute('data-zadark-use-font', 'true')
    },

    setFontSizeAttr: (fontSize) => {
      document.documentElement.setAttribute('data-zadark-font-size', fontSize)
    },

    setHideLatestMessageAttr: function (isEnabled) {
      this.toggleBodyClassName('zadark-prv--latest-message', isEnabled)
    },

    setHideConvAvatarAttr: function (isEnabled) {
      this.toggleBodyClassName('zadark-prv--conv-avatar', isEnabled)
    },

    setHideConvNameAttr: function (isEnabled) {
      this.toggleBodyClassName('zadark-prv--conv-name', isEnabled)
    },

    setHideThreadChatMessageAttr: function (isEnabled) {
      this.toggleBodyClassName('zadark-prv--thread-chat-message', isEnabled)
    },

    setShowMessageOnTextingInputAttr: function (isEnabled) {
      this.toggleBodyClassName('zadark-prv--show-msg-on-text-input', isEnabled)
      // Initialize typing detection if both parent and sub-setting are enabled
      if (isEnabled) {
        const enabledHideThreadChatMessage = ZaDarkStorage.getEnabledHideThreadChatMessage()
        if (enabledHideThreadChatMessage) {
          // Use requestAnimationFrame for faster, non-blocking initialization
          // Double RAF ensures DOM has been painted
          const self = this
          const initStartTime = performance.now()
          ZaDarkLogger.info('PERF: Starting initialization via requestAnimationFrame')
          requestAnimationFrame(function () {
            const firstFrameTime = performance.now()
            ZaDarkLogger.info(`PERF: First animation frame took ${(firstFrameTime - initStartTime).toFixed(2)}ms`)
            requestAnimationFrame(function () {
              const secondFrameTime = performance.now()
              ZaDarkLogger.info(`PERF: Second animation frame took ${(secondFrameTime - firstFrameTime).toFixed(2)}ms`)
              ZaDarkLogger.info(`PERF: Total RAF delay: ${(secondFrameTime - initStartTime).toFixed(2)}ms`)
              self.initTypingDetection(true)
            })
          })
        }
      }
    },

    setUseHotkeysAttr: function (isEnabled) {
      this.toggleBodyClassName('zadark--use-hotkeys', isEnabled)
    },

    setPageTheme: function (theme) {
      switch (theme) {
        case 'light':
        case 'dark': {
          this.setThemeAttr(theme)
          return
        }

        case 'auto': {
          const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
          this.setThemeAttr(isDark ? 'dark' : 'light')
          return
        }

        default: {
          this.setThemeAttr('dark')
        }
      }
    },

    initBlockSettings: function () {
      const settings = ZaDarkStorage.getBlockSettings()

      const enableBlockIds = []
      const disableBlockIds = []

      BLOCK_IDS.forEach((blockId) => {
        if (settings[blockId]) {
          enableBlockIds.push(blockId)
        } else {
          disableBlockIds.push(blockId)
        }
      })
    },

    getRatingURL: function () {
      return 'https://sourceforge.net/projects/zadark/reviews/new?stars=5'
    },

    showToast: function (message, options = {}) {
      const toast = Toastify({
        text: message,
        duration: 1408,
        gravity: 'bottom',
        position: 'center',
        escapeMarkup: false,
        offset: {
          x: 15,
          y: 15
        },
        ...options,
        onClick: function () {
          toast.hideToast()
        }
      })
      toast.showToast()

      return toast
    },

    showIntro: ({ steps = [], onExit, onComplete } = {}) => {
      const intro = introJs().setOptions({
        steps,

        disableInteraction: false,
        prevLabel: 'Trước',
        nextLabel: 'Tiếp',
        doneLabel: 'Đã hiểu',
        helperElementPadding: -4
      })

      if (typeof onExit === 'function') {
        intro.onexit(onExit)
      }

      if (typeof onComplete === 'function') {
        intro.oncomplete(onComplete)
      }

      intro.start()
    },

    setSelect: (elName, value) => {
      $(elName).val(value)
    },

    setSwitch: (elName, enabled) => {
      $(elName).prop('checked', enabled)
    },

    installFontFamily: (fontFamilies = [], classes = true) => {
      if (!fontFamilies.length) {
        return Promise.resolve(false)
      }

      return new Promise((resolve) => {
        WebFont.load({
          google: {
            families: fontFamilies
          },
          loading: () => {
            console.log('Fonts are being loaded', fontFamilies)
          },
          active: () => {
            console.log('Fonts have been rendered', fontFamilies)
            resolve(true)
          },
          inactive: () => {
            console.log('Fonts failed to load', fontFamilies)
            resolve(false)
          },
          classes,
          timeout: 1408
        })
      })
    },

    initFontFamily: async function () {
      const fontFamily = ZaDarkStorage.getFontFamily()

      if (!fontFamily) {
        this.installFontFamily(['Open Sans:400,500,600:latin,vietnamese'], false)
        return
      }

      await this.installFontFamily([`${fontFamily}:400,500,600:latin,vietnamese`, 'Open Sans:400,500,600:latin,vietnamese'], false)
      this.setFontFamilyAttr(fontFamily)
    },

    initPageSettings: function () {
      this.initFontFamily()
      this.initBlockSettings()

      const theme = ZaDarkStorage.getTheme()
      this.setPageTheme(theme)

      const fontSize = ZaDarkStorage.getFontSize()
      this.setFontSizeAttr(fontSize)

      const enabledHideLatestMessage = ZaDarkStorage.getEnabledHideLatestMessage()
      this.setHideLatestMessageAttr(enabledHideLatestMessage)

      const enabledHideConvAvatar = ZaDarkStorage.getEnabledHideConvAvatar()
      this.setHideConvAvatarAttr(enabledHideConvAvatar)

      const enabledHideConvName = ZaDarkStorage.getEnabledHideConvName()
      this.setHideConvNameAttr(enabledHideConvName)

      const enabledHideThreadChatMessage = ZaDarkStorage.getEnabledHideThreadChatMessage()
      this.setHideThreadChatMessageAttr(enabledHideThreadChatMessage)

      // Initialize sub-setting for showing messages on texting input
      const enabledShowMessageOnTextingInput = ZaDarkStorage.getEnabledShowMessageOnTextingInput()
      this.setShowMessageOnTextingInputAttr(enabledShowMessageOnTextingInput)

      const useHotkeys = ZaDarkStorage.getUseHotkeys()
      this.setUseHotkeysAttr(useHotkeys)
    },

    updateTheme: function (theme) {
      ZaDarkStorage.saveTheme(theme)
      this.setPageTheme(theme)
    },

    updateFontFamily: async function (fontFamily) {
      if (!fontFamily) {
        // Use default font
        ZaDarkStorage.saveFontFamily('')
        this.setFontFamilyAttr('')
        this.showToast('Đã thay đổi phông chữ')
        return true
      }

      const toast = this.showToast('Đang tải phông chữ...', { duration: -1 })

      const success = await this.installFontFamily([`${fontFamily}:400,500:latin,vietnamese`], false)

      toast.hideToast()

      if (!success) {
        this.showToast('Không thể tải phông chữ.')
        return false
      }

      ZaDarkStorage.saveFontFamily(fontFamily)

      this.setFontFamilyAttr(fontFamily)
      this.showToast('Đã thay đổi phông chữ.')

      return true
    },

    updateFontSize: function (fontSize) {
      ZaDarkStorage.saveFontSize(fontSize)
      this.setFontSizeAttr(fontSize)
      ZaDarkUtils.showToast(HOTKEYS_TOAST_MESSAGE.fontSize(fontSize))
    },

    updateTranslateTarget: function (translateTarget) {
      ZaDarkStorage.saveTranslateTarget(translateTarget)
    },

    getThreadChatBgSettingKey: function () {
      const convId = this.getCurrentConvId()
      if (!convId) return null
      return `${ZADARK_THREAD_CHAT_BG_KEY}_${convId}`
    },

    /**
     * @function updateThreadChatBg
     * @param {File} imageFile
     */
    updateThreadChatBg: async function (imageFile) {
      const settingKey = this.getThreadChatBgSettingKey()
      if (!settingKey) {
        throw new Error('Bạn cần chọn một cuộc trò chuyện')
      }

      await ZaDarkStorage.saveThreadChatBg(settingKey, imageFile)

      this.refreshThreadChatBg(imageFile)
      ZaDarkUtils.showToast(imageFile ? 'Đã thay đổi hình nền' : 'Đã xóa hình nền')
    },

    updateHideLatestMessage: function (isEnabled) {
      ZaDarkStorage.saveEnabledHideLatestMessage(isEnabled)
      this.toggleBodyClassName('zadark-prv--latest-message', isEnabled)
      this.showToast(HOTKEYS_TOAST_MESSAGE.hideLatestMessage[isEnabled])
    },

    updateHideConvAvatar: function (isEnabled) {
      ZaDarkStorage.saveEnabledHideConvAvatar(isEnabled)
      this.toggleBodyClassName('zadark-prv--conv-avatar', isEnabled)
      this.showToast(HOTKEYS_TOAST_MESSAGE.hideConvAvatar[isEnabled])
    },

    updateHideConvName: function (isEnabled) {
      ZaDarkStorage.saveEnabledHideConvName(isEnabled)
      this.toggleBodyClassName('zadark-prv--conv-name', isEnabled)
      this.showToast(HOTKEYS_TOAST_MESSAGE.hideConvName[isEnabled])
    },

    updateHideThreadChatMessage: function (isEnabled) {
      ZaDarkStorage.saveEnabledHideThreadChatMessage(isEnabled)
      this.toggleBodyClassName('zadark-prv--thread-chat-message', isEnabled)
      this.showToast(HOTKEYS_TOAST_MESSAGE.hideThreadChatMessage[isEnabled])

      // Show/hide sub-settings
      if (isEnabled) {
        $(subSettingsShowOnTextingElName).slideDown(200)
        const showOnTexting = ZaDarkStorage.getEnabledShowMessageOnTextingInput()
        if (showOnTexting) {
          $(subSettingsTimeoutElName).slideDown(200)
        }
      } else {
        $(subSettingsShowOnTextingElName).slideUp(200)
        $(subSettingsTimeoutElName).slideUp(200)
      }
    },

    updateShowMessageOnTextingInput: function (isEnabled) {
      ZaDarkStorage.saveEnabledShowMessageOnTextingInput(isEnabled)
      this.toggleBodyClassName('zadark-prv--show-msg-on-text-input', isEnabled)

      // Show/hide timeout setting
      if (isEnabled) {
        $(subSettingsTimeoutElName).slideDown(200)
        // Only initialize if not already initialized
        if (!this.typingDetectionInitialized) {
          // Use requestAnimationFrame for faster, non-blocking initialization
          const self = this
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              self.initTypingDetection(isEnabled)
            })
          })
        } else {
          // Just update the cached settings
          if (this.typingDetectionSettings) {
            this.typingDetectionSettings.showOnTexting = true
          }
        }
      } else {
        $(subSettingsTimeoutElName).slideUp(200)
        this.removeTypingDetection()
      }
    },

    updateHideMessageTimeoutMs: function (timeoutMs) {
      ZaDarkStorage.saveHideMessageTimeoutMs(timeoutMs)
      // Update cached settings if typing detection is active
      if (this.typingDetectionSettings) {
        this.typingDetectionSettings.timeoutMs = timeoutMs
        ZaDarkLogger.info('Updated timeout setting to ' + timeoutMs + 'ms')
      }
    },

    updateBlockSettings: function (blockId, isEnabled) {
      ZaDarkStorage.saveBlockSettings(blockId, isEnabled)
      this.showToast(HOTKEYS_TOAST_MESSAGE[blockId][isEnabled])
      this.showToast(COMMON_TOAST_MESSAGE.needToRestart, {
        className: 'toastify--warning',
        duration: 10000
      })
    },

    updateHideNotificationContent: function (isEnabled) {
      ZaDarkStorage.saveEnabledHideNotificationContent(isEnabled)
      this.showToast(HOTKEYS_TOAST_MESSAGE.hideNotificationContent[isEnabled])
    },

    updateHideNotificationSender: function (isEnabled) {
      ZaDarkStorage.saveEnabledHideNotificationSender(isEnabled)
      this.showToast(HOTKEYS_TOAST_MESSAGE.hideNotificationSender[isEnabled])
    },

    updateUseHotkeys: function (useHotkeys) {
      ZaDarkStorage.saveUseHotkeys(useHotkeys)
      this.showToast(HOTKEYS_TOAST_MESSAGE.useHotkeys[useHotkeys])
      this.setUseHotkeysAttr(useHotkeys)
    },

    updateKnownVersionState: (buttonEl) => {
      const zadarkVersion = $('html').data('zadark-version')
      ZaDarkStorage.saveKnownVersion(zadarkVersion)
      buttonEl.classList.remove('zadark-known-version')
    },

    openDevTools: function () {
      try {
        // Try multiple methods to open DevTools
        if (window.require) {
          // Method 1: Using require (if available)
          const { webContents } = window.require('electron')
          const currentWebContents = webContents.getFocusedWebContents() || webContents.getAllWebContents()[0]
          if (currentWebContents) {
            currentWebContents.openDevTools()
            this.showToast('Đã mở Developer Tools')
            return
          }
        }

        if (window.electronAPI && window.electronAPI.openDevTools) {
          // Method 2: Custom electronAPI
          window.electronAPI.openDevTools()
          this.showToast('Đã mở Developer Tools')
          return
        }

        if (window.$zelectron && window.$zelectron.openDevTools) {
          // Method 3: Zalo's custom electron API
          window.$zelectron.openDevTools()
          this.showToast('Đã mở Developer Tools')
          return
        }

        // Method 4: Try to access through webContents directly
        if (window.webContents) {
          window.webContents.openDevTools()
          this.showToast('Đã mở Developer Tools')
          return
        }

        // Method 5: Fallback - try global electron
        if (window.electron && window.electron.webContents) {
          window.electron.webContents.openDevTools()
          this.showToast('Đã mở Developer Tools')
          return
        }

        ZaDarkLogger.debug('Available DevTools methods', {
          require: !!window.require,
          electronAPI: !!window.electronAPI,
          $zelectron: !!window.$zelectron,
          webContents: !!window.webContents,
          electron: !!window.electron
        })

        this.showToast('Không thể mở Developer Tools. Thử nhấn F12 hoặc Ctrl+Shift+I', {
          className: 'toastify--warning',
          duration: 5000
        })
      } catch (error) {
        ZaDarkLogger.error('Error opening DevTools', { error: error.message, stack: error.stack })
        this.showToast('Lỗi khi mở Developer Tools: ' + error.message, {
          className: 'toastify--error',
          duration: 5000
        })
      }
    },

    viewLogs: function () {
      const logs = ZaDarkLogger.getLogs()
      if (logs.length === 0) {
        this.showToast('Không có debug logs nào')
        return
      }

      const logText = logs.slice(-20).map(log => {
        const time = new Date(log.timestamp).toLocaleTimeString('vi-VN')
        let line = `[${time}] ${log.level.toUpperCase()}: ${log.message}`
        if (log.data && log.data !== 'null') {
          line += `\n${log.data}`
        }
        return line
      }).join('\n\n')

      // Create a temporary text area to show logs
      const textarea = document.createElement('textarea')
      textarea.value = `ZaDark Debug Logs (20 mới nhất):\n\n${logText}`
      textarea.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 80%;
        height: 60%;
        z-index: 999999;
        background: white;
        color: black;
        border: 2px solid #ccc;
        border-radius: 8px;
        padding: 16px;
        font-family: monospace;
        font-size: 12px;
        resize: none;
      `
      textarea.readOnly = true

      const overlay = document.createElement('div')
      overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.7);
        z-index: 999998;
      `

      const closeButton = document.createElement('button')
      closeButton.textContent = 'Đóng'
      closeButton.style.cssText = `
        position: absolute;
        top: 8px;
        right: 8px;
        background: #f44336;
        color: white;
        border: none;
        padding: 8px 16px;
        border-radius: 4px;
        cursor: pointer;
      `

      const closeModal = () => {
        document.body.removeChild(overlay)
        document.body.removeChild(textarea)
      }

      closeButton.onclick = closeModal
      overlay.onclick = closeModal
      textarea.appendChild(closeButton)

      document.body.appendChild(overlay)
      document.body.appendChild(textarea)
      textarea.focus()
      textarea.select()
    },

    exportLogsToFile: function () {
      try {
        const logText = ZaDarkLogger.exportLogs()
        const blob = new Blob([logText], { type: 'text/plain;charset=utf-8' })
        const url = URL.createObjectURL(blob)

        const link = document.createElement('a')
        link.href = url
        link.download = `zadark-debug-logs-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.txt`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)

        this.showToast('Đã xuất debug logs thành công')
      } catch (error) {
        this.showToast('Lỗi khi xuất logs: ' + error.message, {
          className: 'toastify--error'
        })
      }
    },

    clearLogs: function () {
      ZaDarkLogger.clearLogs()
      this.showToast('Đã xóa tất cả debug logs')
    },

    typingTimeout: null,
    isMouseInMessageArea: false,
    isMouseInInputArea: false,
    typingDetectionInitialized: false,
    typingDetectionSettings: null, // Cache settings to avoid localStorage reads
    hasTypedSinceInit: false, // Track if we've handled typing since initialization

    initTypingDetection: function (isEnabled) {
      if (!window.perfMarks) {
        window.perfMarks = {}
      }
      window.perfMarks.initTyping = { start: performance.now(), logs: [] }
      ZaDarkLogger.info('PERF: initTypingDetection start')

      if (!isEnabled) {
        this.removeTypingDetection()
        ZaDarkLogger.info('PERF: initTypingDetection aborted - disabled')
        return
      }

      // Prevent re-initialization if already active
      if (this.typingDetectionInitialized) {
        ZaDarkLogger.info('PERF: initTypingDetection aborted - already initialized')
        return
      }

      const self = this

      // Cache settings once during initialization
      const perfStartSettings = performance.now()
      this.typingDetectionSettings = {
        hideThreadChatMessage: ZaDarkStorage.getEnabledHideThreadChatMessage(),
        showOnTexting: ZaDarkStorage.getEnabledShowMessageOnTextingInput(),
        timeoutMs: ZaDarkStorage.getHideMessageTimeoutMs()
      }
      const perfEndSettings = performance.now()
      ZaDarkLogger.info(`PERF: Settings cache took ${(perfEndSettings - perfStartSettings).toFixed(2)}ms`)

      ZaDarkLogger.info('Initializing typing detection with timeout: ' + this.typingDetectionSettings.timeoutMs + 'ms')

      // Input event handler for typing detection
      const handleTyping = function (event) {
        // Record performance for first keystroke
        const perfStart = performance.now()
        const isFirstKeystroke = !self.hasTypedSinceInit
        if (isFirstKeystroke) {
          ZaDarkLogger.info('PERF: First keystroke detection started')
        }

        // Use cached settings instead of reading localStorage every time
        const settings = self.typingDetectionSettings
        if (!settings || !settings.hideThreadChatMessage || !settings.showOnTexting) return

        // Clear existing timeout
        if (self.typingTimeout) {
          clearTimeout(self.typingTimeout)
          self.typingTimeout = null
        }

        const perfClassAddStart = performance.now()
        // Add class to show both sections
        document.body.classList.add('zadark-prv--typing-active')
        const perfClassAddEnd = performance.now()

        if (isFirstKeystroke) {
          ZaDarkLogger.info(`PERF: Adding CSS class took ${(perfClassAddEnd - perfClassAddStart).toFixed(2)}ms`)
        }

        // Set new timeout only if mouse is not hovering either area
        if (!self.isMouseInMessageArea && !self.isMouseInInputArea) {
          if (settings.timeoutMs === 0) {
            // Immediate hide when timeout is 0
            document.body.classList.remove('zadark-prv--typing-active')
          } else {
            const perfTimeoutStart = performance.now()
            self.typingTimeout = setTimeout(() => {
              // Only hide if mouse is still not hovering
              if (!self.isMouseInMessageArea && !self.isMouseInInputArea) {
                document.body.classList.remove('zadark-prv--typing-active')
              }
            }, settings.timeoutMs)
            const perfTimeoutEnd = performance.now()
            if (isFirstKeystroke) {
              ZaDarkLogger.info(`PERF: Setting timeout took ${(perfTimeoutEnd - perfTimeoutStart).toFixed(2)}ms`)
            }
          }
        }

        // Record first keystroke complete and log total time
        if (isFirstKeystroke) {
          const perfEnd = performance.now()
          ZaDarkLogger.info(`PERF: First keystroke handling complete, took ${(perfEnd - perfStart).toFixed(2)}ms`)
          self.hasTypedSinceInit = true
        }
      }

      // Mouse enter/leave handlers for message view
      const handleMessageMouseEnter = function () {
        self.isMouseInMessageArea = true
        // Clear timeout when mouse enters
        if (self.typingTimeout) {
          clearTimeout(self.typingTimeout)
          self.typingTimeout = null
        }
      }

      const handleMessageMouseLeave = function () {
        self.isMouseInMessageArea = false
        // If typing class is active and mouse left both areas, remove it immediately
        if (!self.isMouseInInputArea && document.body.classList.contains('zadark-prv--typing-active')) {
          document.body.classList.remove('zadark-prv--typing-active')
        }
      }

      // Mouse enter/leave handlers for input area
      const handleInputMouseEnter = function () {
        self.isMouseInInputArea = true
        // Clear timeout when mouse enters
        if (self.typingTimeout) {
          clearTimeout(self.typingTimeout)
          self.typingTimeout = null
        }
      }

      const handleInputMouseLeave = function () {
        self.isMouseInInputArea = false
        // If typing class is active and mouse left both areas, remove it immediately
        if (!self.isMouseInMessageArea && document.body.classList.contains('zadark-prv--typing-active')) {
          document.body.classList.remove('zadark-prv--typing-active')
        }
      }

      // Test multiple possible input selectors and attach listeners
      const inputSelectors = [
        '#richInput',
        '.rich-text-input',
        '[contenteditable="true"]',
        '.chat-input input',
        '.chat-input textarea',
        '.chat-box-input input',
        '.chat-box-input textarea'
      ]

      // Attach event listeners to all possible input elements
      const perfStartKeyEvents = performance.now()
      inputSelectors.forEach(selector => {
        $(document).on('input.zadarkTyping keydown.zadarkTyping', selector, handleTyping)
      })
      const perfEndKeyEvents = performance.now()

      ZaDarkLogger.info('Attached typing listeners to ' + inputSelectors.length + ' selectors')
      ZaDarkLogger.info(`PERF: Key event binding took ${(perfEndKeyEvents - perfStartKeyEvents).toFixed(2)}ms`)

      const perfStartMouseEvents = performance.now()
      $(document).on('mouseenter.zadarkTyping', '#messageView', handleMessageMouseEnter)
      $(document).on('mouseleave.zadarkTyping', '#messageView', handleMessageMouseLeave)
      $(document).on('mouseenter.zadarkTyping', '.chat-input__content__input, .chat-box-input__content__input, .chat-input-container--audit-2023, .chat-input-container', handleInputMouseEnter)
      $(document).on('mouseleave.zadarkTyping', '.chat-input__content__input, .chat-box-input__content__input, .chat-input-container--audit-2023, .chat-input-container', handleInputMouseLeave)
      const perfEndMouseEvents = performance.now()
      ZaDarkLogger.info(`PERF: Mouse event binding took ${(perfEndMouseEvents - perfStartMouseEvents).toFixed(2)}ms`)

      // Mark as initialized
      this.typingDetectionInitialized = true

      // Record total initialization time
      const totalTime = performance.now() - window.perfMarks.initTyping.start
      ZaDarkLogger.info(`PERF: Total initTypingDetection time: ${totalTime.toFixed(2)}ms`)
      delete window.perfMarks.initTyping
    },

    removeTypingDetection: function () {
      if (!this.typingDetectionInitialized) {
        return
      }

      ZaDarkLogger.info('Removing typing detection')

      // Clear any existing timeout
      if (this.typingTimeout) {
        clearTimeout(this.typingTimeout)
        this.typingTimeout = null
      }

      // Remove event listeners
      const perfStart = performance.now()
      $(document).off('.zadarkTyping')
      const perfEnd = performance.now()
      ZaDarkLogger.info(`PERF: Removing event listeners took ${(perfEnd - perfStart).toFixed(2)}ms`)

      // Remove typing active class
      document.body.classList.remove('zadark-prv--typing-active')

      // Reset mouse states
      this.isMouseInMessageArea = false
      this.isMouseInInputArea = false

      // Clear cached settings
      this.typingDetectionSettings = null

      // Reset typing flag
      this.hasTypedSinceInit = false

      // Mark as not initialized
      this.typingDetectionInitialized = false
    },

    showIntroHideThreadChatMessage: function ({ onExit, onComplete } = {}) {
      this.showIntro({
        steps: [
          {
            element: document.querySelector('#messageView'),
            intro: 'Bạn di chuột vào vùng này để <strong>xem nội dung tin nhắn</strong>'
          },
          {
            element: document.querySelector('#chatInput'),
            intro: 'Bạn di chuyển chuột vào vùng này để <strong>xem nội dung khung soạn tin nhắn</strong>'
          },
          {
            element: document.querySelector('.chat-box-bar'),
            intro: 'Bạn di chuyển chuột vào vùng này để: <strong>Ẩn nội dung tin nhắn</strong> (bên trên), <strong>Ẩn nội dung khung soạn tin nhắn</strong> (bên dưới)'
          }
        ],
        onExit,
        onComplete
      })
    },

    /**
     * @function refreshThreadChatBg
     * @param {File} imageFile
     * @returns
     */
    refreshThreadChatBg: (imageFile) => {
      const convId = ZaDarkUtils.getCurrentConvId()
      const styleTagId = ZaDarkUtils.getThreadChatBgSettingKey()

      let styleElement = document.getElementById(styleTagId)

      // Remove style tag if imageBase64 is empty
      if (!imageFile) {
        if (!styleElement) return

        // Remove style tag
        styleElement.remove()

        // Revoke blob URL to free up memory
        const blobURL = styleElement.getAttribute('data-blob-url')
        URL.revokeObjectURL(blobURL)

        return
      }

      const blobURL = URL.createObjectURL(imageFile)
      const cssRule = `body[data-current-conv-id="${convId}"] { --zadark-thread-chat-bg-url: url('${blobURL}'); }`

      if (styleElement) {
        // Update existing style tag
        styleElement.innerHTML = cssRule
        return
      }

      // Create new style tag
      styleElement = document.createElement('style')
      styleElement.type = 'text/css'
      styleElement.id = styleTagId
      styleElement.setAttribute('data-blob-url', blobURL)
      styleElement.appendChild(document.createTextNode(cssRule))
      document.head.appendChild(styleElement)
    },

    migrateData: function () {
      const isMigrationNeeded = ZaDarkStorage.isMigrationNeeded()

      if (!isMigrationNeeded) return

      // const blockSettings = ZaDarkStorage.getBlockSettings()
      // await Promise.all([
      //   ZaDarkCookie.set(ZADARK_ENABLED_BLOCK_TYPING_KEY, blockSettings.block_typing),
      //   ZaDarkCookie.set(ZADARK_ENABLED_BLOCK_DELIVERED_KEY, blockSettings.block_delivered),
      //   ZaDarkCookie.set(ZADARK_ENABLED_BLOCK_SEEN_KEY, blockSettings.block_seen)
      // ])

      localStorage.removeItem('@ZaDark:THREAD_CHAT_BG_KEY')

      // Flag migration is done
      ZaDarkStorage.setMigrationDone()

      this.showToast('ZaDark đã hoàn tất khởi tạo dữ liệu. Bạn vui lòng tắt & mở lại Zalo PC.', {
        className: 'toastify--warning',
        duration: 10000
      })
    }
  }

  ZaDarkUtils.initPageSettings()

  document.documentElement.setAttribute('data-zadark-emoji-url', 'zadark/images/zalo-emoji-md.png')

  // Zalo PC renders reaction emojis from per-emoji images (sharper than the sprite).
  // Use them only when this Zalo version ships them, otherwise keep the sprite.
  const emojiImageProbe = document.createElement('img')
  emojiImageProbe.onload = () => {
    document.documentElement.setAttribute('data-zadark-emoji-dir', 'emoji/emoji-40')
  }
  emojiImageProbe.src = 'emoji/emoji-40/row-1-column-1.png'

  window.matchMedia('(prefers-color-scheme: dark)').addListener((event) => {
    const theme = ZaDarkStorage.getTheme()
    if (theme === 'auto') {
      ZaDarkUtils.setThemeAttr(event.matches ? 'dark' : 'light')
    }
  })

  const popupScrollableElName = '#js-zadark-popup__scrollable'
  const btnScrollElName = '#js-btn-scroll'

  const radioInputThemeElName = '#js-radio-input-theme input:radio[name="theme"]'
  const inputFontFamilyElName = '#js-input-font-family'
  const selectFontSizeElName = '#js-select-font-size'
  const selectTranslateTargetElName = '#js-select-translate-target'
  const switchTranslateFootnotesElName = '#js-switch-translate-footnotes'
  const translateSettingsElName = '#zadark-translate-settings'
  const localTranslateDownloadTipElName = '#js-local-translate-download-tip'
  const localTranslateStatusElName = '#js-local-translate-status'
  const localTranslateModelsElName = '#js-local-translate-models'
  const localTranslateProgressElName = '#js-local-translate-progress'
  const localTranslateRuntimeStatusElName = '#js-local-translate-runtime-status'
  const selectLocalTranslateAcceleratorElName = '#js-select-local-translate-accelerator'
  const buttonReprobeLocalTranslateElName = '#js-button-reprobe-local-translate'
  const buttonDeleteLocalTranslateAcceleratorElName = '#js-button-delete-local-translate-accelerator'
  const localTranslateSidebarProgressElName = '#js-local-translate-sidebar-progress'
  const localTranslateSidebarProgressFillElName = '#js-local-translate-sidebar-progress-fill'
  const inputLocalTranslateStoragePathElName = '#js-input-local-translate-storage-path'
  const buttonDeleteLocalTranslateModelElName = '.js-button-delete-local-translate-model'
  const localOcrStatusElName = '#js-local-ocr-status'
  const buttonDeleteLocalOcrElName = '#js-button-delete-local-ocr'
  const inputThreadChatBgElName = '#js-input-thread-chat-bg'
  const buttonDelThreadChatBgElName = '#js-button-del-thread-chat-bg'

  const switchHideLatestMessageElName = '#js-switch-hide-latest-message'
  const switchHideConvAvatarElName = '#js-switch-hide-conv-avatar'
  const switchHideConvNameElName = '#js-switch-hide-conv-name'
  const switchHideThreadChatMessageElName = '#js-switch-hide-thread-chat-message'
  const switchShowMsgOnTextingElName = '#js-switch-show-msg-on-texting'
  const selectHideMsgTimeoutElName = '#js-select-hide-msg-timeout'
  const subSettingsShowOnTextingElName = '#js-sub-settings-show-on-texting'
  const subSettingsTimeoutElName = '#js-sub-settings-timeout'
  const btnOpenDevToolsElName = '#js-btn-open-devtools'
  const btnViewLogsElName = '#js-btn-view-logs'
  const btnExportLogsElName = '#js-btn-export-logs'
  const btnClearLogsElName = '#js-btn-clear-logs'

  const switchBlockTypingElName = '#js-switch-block-typing'
  const switchBlockSeenElName = '#js-switch-block-seen'
  const switchBlockDeliveredElName = '#js-switch-block-delivered'

  const switchHideNotificationContentElName = '#js-switch-hide-notification-content'
  const switchHideNotificationSenderElName = '#js-switch-hide-notification-sender'

  const switchUseHotkeysElName = '#js-switch-use-hotkeys'

  const isSupportFeatureBlock = ZaDarkCookie.isSupport()

  const setRadioInputTheme = (theme) => {
    const options = ['light', 'dark', 'auto']
    options.forEach((option) => {
      $(radioInputThemeElName).filter(`[value="${option}"]`).prop('checked', option === theme)
    })
  }

  const handleNextTheme = () => {
    const theme = ZaDarkStorage.getTheme()

    const themes = ['light', 'dark']

    const nextIndex = themes.indexOf(theme) + 1
    const nextTheme = themes[nextIndex] || themes[0]

    setRadioInputTheme(nextTheme)
    ZaDarkUtils.updateTheme(nextTheme)
  }

  async function handleInputFontFamilyKeyPress (event) {
    const isEnter = Number(event.keyCode ? event.keyCode : event.which) - 1 === 12

    if (!isEnter) {
      return
    }

    const fontFamily = $(this).val()
    const success = await ZaDarkUtils.updateFontFamily(fontFamily)

    if (!success) {
      $(this).val('')
    }
  }

  const handleNextFontSize = (count) => {
    const fontSize = ZaDarkStorage.getFontSize()

    // Parse fontSize to number, fallback to 16 if invalid
    const currentSize = parseInt(fontSize) || 16

    // Define valid font sizes (12-24)
    const minSize = 12
    const maxSize = 24

    // Calculate next size
    const nextSize = count > 0
      ? Math.min(currentSize + 1, maxSize)
      : Math.max(currentSize - 1, minSize)

    const nextFontSize = String(nextSize)

    ZaDarkUtils.setSelect(selectFontSizeElName, nextFontSize)
    ZaDarkUtils.updateFontSize(nextFontSize)
  }

  const handleBlockSettingsChange = (blockId) => {
    return function (event) {
      if (!isSupportFeatureBlock) {
        ZaDarkUtils.setSwitch(this, false)
        ZaDarkUtils.showToast(`Vì Zalo nâng cấp mã nguồn, nên chức năng này tạm thời không khả dụng trên <strong>Zalo PC ${ZaDarkStorage.getZaloAppVersion()}</strong>.<br/>ZaDark sẽ cập nhật trong thời gian tới.`, {
          className: 'toastify--error'
        })
        return
      }

      const isEnabled = $(this).is(':checked')
      ZaDarkUtils.updateBlockSettings(blockId, isEnabled)
    }
  }

  const formatLocalTranslateBytes = (bytes) => {
    if (!bytes) return '0 MB'
    if (bytes < 1024 * 1024 * 1024) {
      return `${(bytes / 1024 / 1024).toFixed(1)} MB`
    }
    return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`
  }

  let localTranslateStatusRequest = null

  const getLocalTranslateStatus = async () => {
    const storagePath = ZaDarkStorage.getLocalTranslateStoragePath()
    const variantId = ZaDarkStorage.getLocalTranslateVariant()
    const params = new URLSearchParams()
    if (storagePath) params.set('storagePath', storagePath)
    if (variantId) params.set('variantId', variantId)
    params.set('accelerator', ZaDarkStorage.getLocalTranslateAccelerator())
    const query = params.toString() ? `?${params}` : ''
    const url = `${getLocalTranslateApiUrl()}/local-translate/status${query}`
    if (localTranslateStatusRequest && localTranslateStatusRequest.url === url) return localTranslateStatusRequest.promise

    const request = localTranslateFetch(url).then(async (res) => {
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || 'Không thể kiểm tra model dịch')
      return json
    })
    localTranslateStatusRequest = { url, promise: request }
    try {
      return await request
    } finally {
      if (localTranslateStatusRequest && localTranslateStatusRequest.promise === request) localTranslateStatusRequest = null
    }
  }

  const deleteLocalTranslateModel = async (variantId) => {
    const res = await localTranslateFetch(`${getLocalTranslateApiUrl()}/local-translate/delete-model`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        variantId,
        storagePath: ZaDarkStorage.getLocalTranslateStoragePath()
      })
    })
    const json = await res.json()
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Không thể xoá model dịch')
    }
    return json
  }

  const stopLocalTranslateRuntime = async () => {
    await localTranslateFetch(`${getLocalTranslateApiUrl()}/local-translate/stop`, { method: 'POST' })
  }

  const localTranslateRuntimeAction = async (pathname) => {
    const res = await localTranslateFetch(`${getLocalTranslateApiUrl()}${pathname}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ variantId: ZaDarkStorage.getLocalTranslateVariant() })
    })
    const json = await res.json()
    if (!res.ok || !json.success) throw new Error(json.message || 'Không thể cập nhật bộ tăng tốc')
    return json
  }

  const localModelName = (variant) => String(variant.model || '').includes('12b')
    ? 'TranslateGemma 12B'
    : 'TranslateGemma 4B'

  const localModelCapability = (variant) => {
    if (!String(variant.model || '').includes('12b')) return 'Nhẹ, phù hợp cho hầu hết máy tính'
    const level = variant.capability && variant.capability.level
    if (level === 'recommended') return 'Khuyến nghị cho máy này'
    if (level === 'supported') return 'Có thể chạy trên máy này'
    if (level === 'slower') return 'Có thể chạy nhưng dự kiến chậm hơn'
    return 'Không khuyến nghị cho máy này'
  }

  // ---- "Dịch AI" settings: three cards (Trên máy / Đăng nhập / API key), details below,
  // techy items folded in "Nâng cao". Decisions Q21-Q25, Q37-Q41 in .agents/decisions/translate-revamp.md.
  // Backend API: docs/translate-cloud.md. The backend is the source of every label, score and privacy fact.

  const SIGNIN_METHODS = [
    { id: 'chatgpt', name: 'ChatGPT', text: 'Dùng gói ChatGPT bạn đang trả (Plus, Pro…).', costNote: 'tốn lượt nhiều hơn' },
    { id: 'openrouter-signin', name: 'OpenRouter', text: 'Có model miễn phí (giới hạn lượt mỗi ngày). Tạo tài khoản miễn phí.', costNote: 'tốn lượt/tiền nhiều hơn' }
  ]
  const API_KEY_COST_NOTE = 'tốn tiền nhiều hơn'

  const aiState = {
    view: '',
    catalog: null,
    status: null,
    speed: null,
    loadError: '',
    localStatus: null,
    servers: null,
    serversLoading: false,
    apiProvider: '',
    apiCheck: null,
    signinFocus: '',
    logins: {},
    pasteOpen: false,
    signinError: null,
    models: {},
    showAll: {},
    testResult: null,
    comparison: null,
    compareOpen: false,
    // null: the untested fold opens by itself only when the AI in use is untested; true/false once the user toggles it
    compareUntestedOpen: null
  }
  const signinTimers = {}

  const aiRequest = async (pathname, { method = 'GET', body } = {}) => {
    const res = await localTranslateFetch(`${getLocalTranslateApiUrl()}${pathname}`, {
      method,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
    })
    let json = {}
    try {
      json = await res.json()
    } catch (error) {}
    if (!res.ok || json.success === false) {
      const error = new Error(json.message || 'Không kết nối được dịch vụ dịch của ZaDark.')
      error.code = json.code || ''
      error.status = res.status
      throw error
    }
    return json
  }

  const openExternalUrl = (url) => {
    const link = document.createElement('a')
    link.href = url
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const formatNumberVi = (value) => Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 1 })
  const withPeriod = (text) => /[.!?…]$/.test(text) ? text : `${text}.`
  const isCloudEngine = () => ZaDarkStorage.getTranslateEngine() === 'cloud'
  const activeCloud = () => (isCloudEngine() && aiState.status && aiState.status.active) || null
  const cardOfMethod = (method) => method === 'apikey' ? 'apikey' : method === 'localserver' ? 'local' : 'signin'

  // The card of the AI in use: '' when none is usable yet.
  const activeCard = () => {
    if (!isCloudEngine()) {
      const selected = aiState.localStatus && aiState.localStatus.selected
      return selected && selected.installed ? 'local' : ''
    }
    const active = activeCloud()
    return active ? cardOfMethod(active.method) : ''
  }

  const privacyOf = (key) => (aiState.catalog && aiState.catalog.privacy && aiState.catalog.privacy.providers[key]) || null
  const apiProviderOf = (id) => ((aiState.catalog && aiState.catalog.apiKeyProviders) || []).find((provider) => provider.id === id) || null
  const signinMethodOf = (id) => SIGNIN_METHODS.find((method) => method.id === id) || null
  // The custom OpenAI-compatible server is listed under the owner's wording (decision Q44), always last.
  const CUSTOM_SERVER_LABEL = 'Tự nhập địa chỉ (OpenAI-compatible)'
  const providerLabel = (provider) => {
    if (provider.custom) return CUSTOM_SERVER_LABEL
    return provider.company && provider.company !== provider.name && !provider.name.includes(provider.company)
      ? `${provider.name} (${provider.company})`
      : provider.name
  }

  const measuredSpeed = (key) => {
    const measured = aiState.speed && aiState.speed.measured && aiState.speed.measured[key]
    return measured && measured.count >= 1 ? measured : null
  }
  const measuredLine = (measured) => ({
    kind: 'measured',
    text: `Đo trên máy bạn: ${formatNumberVi(measured.medianSeconds)} giây mỗi tin (${measured.count} lần dịch).`
  })
  // Speed keys: <provider>:<model> for cloud, chatgpt:<model> for ChatGPT sign-in (docs/translate-cloud.md).
  const cloudSpeedLine = (method, provider, modelId) => {
    const key = `${method === 'chatgpt' ? 'chatgpt' : provider}:${modelId}`
    const measured = measuredSpeed(key)
    if (measured) return measuredLine(measured)
    const estimate = aiState.speed && aiState.speed.estimates && aiState.speed.estimates[key]
    if (estimate && estimate.label) return { kind: 'estimate', text: `${estimate.label}. ZaDark đo lại trên máy bạn sau lần dịch đầu tiên.` }
    return { kind: 'estimate', text: 'Tốc độ: chưa đo. ZaDark đo trên máy bạn sau lần dịch đầu tiên.' }
  }
  const localSpeedLine = (modelId) => {
    const local = aiState.speed && aiState.speed.local && aiState.speed.local[modelId]
    if (local && local.measured && local.measured.count >= 1) return measuredLine(local.measured)
    const estimate = local && local.estimate
    if (!estimate) return { kind: 'estimate', text: 'Tốc độ: chưa có số liệu. ZaDark đo trên máy bạn sau lần dịch đầu tiên.' }
    const computer = (aiState.speed.computer && aiState.speed.computer.name) || 'máy của bạn'
    const text = estimate.minSeconds !== null && estimate.minSeconds !== undefined
      ? `Ước tính ${estimate.text} mỗi tin trên máy như của bạn (${computer}).`
      : `Ước tính trên máy như của bạn (${computer}): ${estimate.text}.`
    return { kind: 'estimate', text: estimate.note ? `${text} ${estimate.note}` : text }
  }

  const qualityLine = (note, quality) => {
    const parts = []
    if (note) parts.push(withPeriod(note))
    if (quality && quality.rating !== null && quality.rating !== undefined) {
      parts.push(`Điểm thử của ZaDark: ${formatNumberVi(quality.rating)}/${quality.scale || 5} (${quality.cases || 30} tin Zalo).`)
    }
    return { kind: 'quality', text: parts.join(' ') || 'Chưa kiểm chứng tiếng Việt.' }
  }
  const costLine = (model) => {
    if (!model.cost || (model.cost.inputPerMillion === null && model.cost.outputPerMillion === null)) return null
    const price = (value) => value === null || value === undefined ? '?' : `$${formatNumberVi(value)}`
    return { kind: 'cost', text: `Giá: ${price(model.cost.inputPerMillion)} gửi đi / ${price(model.cost.outputPerMillion)} nhận về, mỗi 1 triệu token.` }
  }

  // Model list order (decision model-defaults-rule): "Khuyên dùng" first, "Tốt nhất" second, then the rest.
  // Until the backend sends `recommended`, `default: true` counts as "Khuyên dùng".
  const recommendedOf = (model) => model.recommended || (model.default ? 'default' : '')
  const sortModels = (models) => {
    const RANKS = { default: 0, best: 1 }
    const rank = (model) => Object.prototype.hasOwnProperty.call(RANKS, recommendedOf(model)) ? RANKS[recommendedOf(model)] : 2
    return models.map((model, index) => [model, index])
      .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1])
      .map(([model]) => model)
  }
  const modelItem = (model, method, provider, costNote) => {
    const recommended = recommendedOf(model)
    return {
      id: model.id,
      label: model.name || model.id,
      tag: recommended === 'default' ? 'Khuyên dùng' : recommended === 'best' ? 'Tốt nhất' : '',
      tagKind: recommended,
      tagNote: recommended === 'best' ? costNote : '',
      lines: [qualityLine(model.note, model.quality), costLine(model), cloudSpeedLine(method, provider, model.id)].filter(Boolean)
    }
  }

  const $line = (line) => $('<span>').addClass(`zadark-ai-line zadark-ai-line--${line.kind}`).text(line.text)
  const $dot = (level) => $('<i>').addClass(`zadark-ai-dot zadark-ai-dot--${level || 'none'}`).attr('aria-hidden', 'true')

  const $selectHead = (item) => {
    const $head = $('<span>').addClass('zadark-ai-select__head')
    if (item.dot) $head.append($dot(item.dot))
    $head.append($('<span>').addClass('zadark-ai-select__label').text(item.label))
    if (item.tag) $head.append($('<em>').addClass(`zadark-ai-tag zadark-ai-tag--${item.tagKind || 'default'}`).text(item.tag))
    if (item.tagNote) $head.append($('<span>').addClass('zadark-ai-select__note').text(item.tagNote))
    if (item.right) $head.append($('<span>').addClass('zadark-ai-select__right').text(item.right))
    return $head
  }

  // A small listbox: each option can carry lines (quality, cost, speed) that are always visible (decision Q40).
  const $dropdown = ({ name, label, items, selectedId, placeholder, disabled, onPick, footer }) => {
    const $root = $('<div>').addClass('zadark-ai-select').attr('data-select', name)
    const selected = items.find((item) => item.id === selectedId)
    const $button = $('<button>')
      .attr({ type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': label })
      .addClass('zadark-ai-select__button')
      .prop('disabled', !!disabled)
      .append($selectHead(selected || { label: placeholder || 'Chọn' }))
    const $list = $('<div>').addClass('zadark-ai-select__list').attr({ role: 'listbox', 'aria-label': label }).prop('hidden', true)

    if (items.length > 12) {
      const $search = $('<input>').addClass('zadark-input zadark-ai-select__search').attr({ placeholder: 'Tìm...', 'aria-label': 'Tìm trong danh sách' })
      $search.on('input', function () {
        const query = $(this).val().trim().toLowerCase()
        $list.find('.zadark-ai-select__option').each(function () {
          $(this).prop('hidden', !!query && !$(this).text().toLowerCase().includes(query))
        })
      })
      $list.append($search)
    }

    items.forEach((item) => {
      const $option = $('<button>')
        .attr({ type: 'button', role: 'option', 'aria-selected': item.id === selectedId ? 'true' : 'false' })
        .addClass('zadark-ai-select__option')
        .append($selectHead(item))
      ;(item.lines || []).forEach((line) => $option.append($line(line)))
      $option.on('click', () => {
        closeDropdowns()
        if (item.id !== selectedId || item.always) onPick(item)
      })
      $list.append($option)
    })
    if (footer) $list.append(footer)

    $button.on('click', (event) => {
      event.stopPropagation()
      const open = $list.prop('hidden')
      closeDropdowns()
      if (!open) return
      $list.prop('hidden', false)
      $button.attr('aria-expanded', 'true')
      const $current = $list.find('[aria-selected="true"]')
      if ($current.length) $current[0].scrollIntoView({ block: 'nearest' })
      $list.find('.zadark-ai-select__search').trigger('focus')
    })
    return $root.append($button, $list)
  }

  const closeDropdowns = () => {
    $(translateSettingsElName).find('.zadark-ai-select__list').prop('hidden', true)
    $(translateSettingsElName).find('.zadark-ai-select__button').attr('aria-expanded', 'false')
  }

  const $toggleRow = (text, checked, className) => {
    const $row = $('<label>').addClass('zadark-ai-toggle-row')
    const $toggle = $('<span>').addClass('zadark-toggle')
    $toggle.append($('<input>').attr('type', 'checkbox').addClass(className).prop('checked', checked), $('<span>'))
    return $row.append($('<span>').text(text), $toggle)
  }
  const $contextToggle = () => $toggleRow('Gửi kèm 10 tin trước để dịch đúng hơn', ZaDarkStorage.getTranslateCloudContext(), 'js-ai-context')

  const $externalButton = (url, text) => $('<a>')
    .addClass('zadark-ai-button zadark-ai-button--soft')
    .attr({ href: url, target: '_blank', rel: 'noopener noreferrer' })
    .text(`${text} ↗`)

  // Privacy card (decisions Q18, Q23, Q29, Q30): always shown for the cloud AI being looked at.
  const $privacyCard = (key) => {
    const privacy = privacyOf(key)
    if (!privacy) return $()
    const levels = (aiState.catalog.privacy && aiState.catalog.privacy.levels) || {}
    const kind = { green: 'ok', orange: 'warn', red: 'bad', grey: 'unknown' }[privacy.level] || 'warn'
    const $card = $('<section>').addClass(`zadark-ai-privacy zadark-ai-privacy--${kind}`).attr('aria-label', `Quyền riêng tư: ${privacy.name || key}`)
    $card.append($('<p>').addClass('zadark-ai-privacy__level').append($dot(privacy.level), document.createTextNode(levels[privacy.level] || '')))
    if (privacy.verified === false) $card.append($('<p>').addClass('zadark-ai-privacy__unverified').text('Chưa kiểm chứng.'))
    if (privacy.headline !== levels[privacy.level]) $card.append($('<p>').text(privacy.headline))

    if (privacy.offSteps && privacy.offSteps.length) {
      const $steps = $('<ol>')
      privacy.offSteps.forEach((step) => $steps.append($('<li>').text(step)))
      $card.append($('<p>').addClass('zadark-ai-privacy__heading').text('Cách tắt:'), $steps)
    }
    if (privacy.offStepsNote) $card.append($('<p>').addClass('zadark-ai-privacy__note').text(privacy.offStepsNote))

    const $actions = $('<div>').addClass('zadark-ai-privacy__actions')
    if (privacy.settingsUrl) $actions.append($externalButton(privacy.settingsUrl, privacy.settingsLabel || 'Mở cài đặt'))
    if (privacy.usageUrl) $actions.append($externalButton(privacy.usageUrl, privacy.usageLabel || 'Xem mức dùng'))
    if ($actions.children().length) $card.append($actions)

    const $details = $('<details>').addClass('zadark-ai-privacy__details')
    $details.append($('<summary>').text('Chi tiết'))
    if (privacy.lines && privacy.lines.length) {
      const $lines = $('<ul>')
      privacy.lines.forEach((line) => $lines.append($('<li>').text(line)))
      $details.append($lines)
    }
    ;(privacy.tiers || []).forEach((tier) => {
      const $tier = $('<ul>')
      ;(tier.lines || []).forEach((line) => $tier.append($('<li>').text(line)))
      $details.append($('<p>').addClass('zadark-ai-privacy__heading').append($dot(tier.level), document.createTextNode(tier.name)), $tier)
    })
    if (privacy.unconfirmed && privacy.unconfirmed.length) {
      const $unconfirmed = $('<ul>')
      privacy.unconfirmed.forEach((line) => $unconfirmed.append($('<li>').text(line)))
      $details.append($('<p>').addClass('zadark-ai-privacy__heading').text('Chưa xác nhận được:'), $unconfirmed)
    }
    if (privacy.sources && privacy.sources.length) {
      const $sources = $('<ul>').addClass('zadark-ai-privacy__sources')
      privacy.sources.forEach((url) => $sources.append($('<li>').append($('<a>').attr({ href: url, target: '_blank', rel: 'noopener noreferrer' }).text(url))))
      $details.append($('<p>').addClass('zadark-ai-privacy__heading').text('Nguồn:'), $sources)
    }
    const checkedOn = aiState.catalog.privacy.checkedOn
    if (checkedOn) $details.append($('<p>').addClass('zadark-ai-privacy__note').text(`ZaDark kiểm tra lần cuối: ${checkedOn.split('-').reverse().join('/')}.`))
    return $card.append($details)
  }

  // ---- Model lists (GET /cloud-translate/models) ----
  const modelListKey = (method, provider, all) => `${method}:${provider || ''}:${all ? 1 : 0}`
  const loadModelList = async (method, provider, all) => {
    const key = modelListKey(method, provider, all)
    if (aiState.models[key] && !aiState.models[key].error) return
    aiState.models[key] = { loading: true }
    try {
      const query = new URLSearchParams({ method })
      if (provider) query.set('provider', provider)
      if (all) query.set('all', '1')
      const json = await aiRequest(`/cloud-translate/models?${query}`)
      // a custom server's "default" is only the name the user typed last, not a ZaDark recommendation
      const models = (json.models || []).map((model) => provider === 'custom' ? { ...model, default: false, recommended: null } : model)
      aiState.models[key] = { models }
    } catch (error) {
      aiState.models[key] = { error }
    }
    renderAiSettings()
  }
  const dropModelLists = (method, provider) => {
    Object.keys(aiState.models).forEach((key) => {
      if (key.startsWith(`${method}:${provider || ''}:`)) delete aiState.models[key]
    })
  }

  // "Xem so sánh" (decision Q46): opens the comparison table; null while the backend has no rows.
  // Shown even before a key is saved, so people can compare before picking a company.
  const $compareLink = () => {
    if (!(aiState.comparison && aiState.comparison.models && aiState.comparison.models.length)) return null
    const $compare = $('<button>').attr('type', 'button').addClass('zadark-ai-link zadark-ai-picker__compare').text('Xem so sánh')
    $compare.on('click', () => {
      closeDropdowns()
      aiState.compareOpen = true
      aiState.compareUntestedOpen = null
      renderComparison()
      $('#js-ai-compare-close').trigger('focus')
      // refresh so the highlighted "in use" row follows a choice made since settings opened
      loadAiComparison().then(() => renderComparison())
    })
    return $compare
  }

  // Model picker: list + the chosen model's quality, cost and speed lines + "Xem so sánh".
  const $modelPicker = ({ method, provider, selectedId, disabled, disabledText, emptyText, costNote, allowMore, onPick }) => {
    const $picker = $('<div>').addClass('zadark-ai-picker')
    const moreKey = `${method}:${provider || ''}`
    const all = !!(allowMore && aiState.showAll[moreKey])
    const list = aiState.models[modelListKey(method, provider, all)] ||
      (all && aiState.models[modelListKey(method, provider, false)])
    if (!list || (all && !aiState.models[modelListKey(method, provider, true)])) {
      if (!disabled) loadModelList(method, provider, all)
    }

    const $field = $('<div>').addClass('zadark-ai-field')
    $field.append($('<span>').addClass('zadark-ai-field__label').text('Model'))
    if (!list || list.loading) {
      $field.append($('<div>').addClass('zadark-ai-select__button zadark-ai-select__button--static').text(disabled ? (disabledText || 'Lưu key trước để chọn model') : 'Đang tải danh sách model...'))
      return $picker.append($field, $compareLink())
    }
    if (list.error) {
      $field.append($('<div>').addClass('zadark-ai-message zadark-ai-message--error').text(list.error.message))
      return $picker.append($field, $compareLink())
    }
    if (!list.models.length) {
      $field.append($('<div>').addClass('zadark-ai-message').text(emptyText || 'Chưa có model nào.'))
      return $picker.append($field, $compareLink())
    }

    const items = sortModels(list.models).map((model) => modelItem(model, method, provider, costNote))
    const fallback = items.find((item) => item.tagKind === 'default') || items[0]
    const current = items.find((item) => item.id === selectedId) || (selectedId ? { id: selectedId, label: selectedId, lines: [qualityLine('', null), cloudSpeedLine(method, provider, selectedId)] } : fallback)
    if (!items.some((item) => item.id === current.id)) items.unshift(current)

    let $footer = null
    if (allowMore && !all) {
      $footer = $('<button>').attr('type', 'button').addClass('zadark-ai-select__more').text('Xem thêm model')
      $footer.on('click', () => {
        aiState.showAll[moreKey] = true
        closeDropdowns()
        renderAiSettings()
      })
    }
    $field.append($dropdown({ name: `model-${moreKey}`, label: 'Chọn model', items, selectedId: current.id, disabled, onPick, footer: $footer }))
    $picker.append($field)

    const $lines = $('<div>').addClass('zadark-ai-picker__lines')
    current.lines.forEach((line) => $lines.append($line(line)))
    $picker.append($lines)
    return $picker.append($compareLink())
  }

  const selectCloudChoice = async (body, successText) => {
    try {
      const json = await aiRequest('/cloud-translate/select', { method: 'POST', body })
      ZaDarkStorage.saveTranslateEngine('cloud')
      aiState.status = { ...aiState.status, active: json.active }
      if (successText) ZaDarkUtils.showToast(successText)
    } catch (error) {
      ZaDarkUtils.showToast(error.message, { className: 'toastify--error', duration: 4000 })
    }
    renderAiSettings()
  }

  // ---- Loading ----
  const loadAiCatalog = async () => {
    if (aiState.catalog) return
    aiState.catalog = await aiRequest('/cloud-translate/providers')
  }
  const loadAiStatus = async () => {
    const storagePath = ZaDarkStorage.getLocalTranslateStoragePath()
    aiState.status = await aiRequest(`/cloud-translate/status${storagePath ? `?storagePath=${encodeURIComponent(storagePath)}` : ''}`)
  }
  const loadAiSpeed = async () => {
    aiState.speed = await aiRequest('/translate/speed')
  }
  const loadOwnServers = async () => {
    if (aiState.serversLoading) return
    aiState.serversLoading = true
    renderOwnAi()
    try {
      aiState.servers = (await aiRequest('/cloud-translate/local-servers')).servers || []
      aiState.servers.forEach((server) => dropModelLists('localserver', server.id))
    } catch (error) {
      aiState.servers = []
    }
    aiState.serversLoading = false
    renderAiSettings()
  }

  const loadAiComparison = async () => {
    try {
      aiState.comparison = await aiRequest('/cloud-translate/comparison')
    } catch (error) {
      aiState.comparison = null
    }
  }

  const loadAiSettings = async () => {
    try {
      await Promise.all([loadAiCatalog(), loadAiStatus(), loadAiSpeed(), loadAiComparison()])
      aiState.loadError = ''
    } catch (error) {
      aiState.loadError = error.message
    }
    if (!aiState.view) aiState.view = activeCard() || 'local'
    renderAiSettings()
    if (aiState.view === 'local' && !aiState.servers) loadOwnServers()
  }

  // Comparison window inside settings (decision Q46): one row per model, the AI in use highlighted.
  // keepScroll: redraw in place (the untested fold was toggled) instead of centering the AI in use
  const renderComparison = (keepScroll) => {
    const $overlay = $('#js-ai-compare')
    const comparison = aiState.comparison
    if (!aiState.compareOpen || !comparison || !(comparison.models || []).length) return $overlay.prop('hidden', true)
    const $rows = $overlay.find('tbody').empty()
    const $row = (row) => {
      const $name = $('<td>').addClass('zadark-ai-compare__model')
      $name.append($('<b>').text(`${row.label || row.model}${row.standIn ? ' *' : ''}`))
      // the same model can be reached several ways (ChatGPT plan, OpenAI key, OpenRouter): say which
      let via = `API key ${(apiProviderOf(row.provider) || { name: row.provider }).name}`
      if (row.provider === 'local') via = 'Trên máy'
      else if (row.provider === 'chatgpt' || (row.provider === 'openai' && row.plan)) via = 'Gói ChatGPT'
      else if (row.provider === 'openrouter') via = 'OpenRouter (đăng nhập hoặc API key)'
      $name.append($('<span>').addClass('zadark-ai-compare__via').text(via))
      const score = row.score === null || row.score === undefined ? '–' : Number(row.score).toLocaleString('vi-VN', { maximumFractionDigits: 2 })
      const seconds = row.secondsMedian === null || row.secondsMedian === undefined ? '–' : formatNumberVi(row.secondsMedian)
      let cost = '–'
      if (row.plan) cost = 'Dùng lượt gói ChatGPT'
      else if (row.provider === 'local' || row.costPer1000 === 0) cost = 'Miễn phí'
      else if (row.costPer1000 !== null && row.costPer1000 !== undefined) {
        cost = `${row.costEstimated ? '~' : ''}${Number(row.costPer1000).toLocaleString('vi-VN', { maximumFractionDigits: 3 })}`
      }
      const $score = $('<td>').text(score)
      if (row.bad) $score.attr('title', `${row.bad} bản dịch sai nặng`)
      return $('<tr>')
        .toggleClass('zadark-ai-compare__active', !!row.active)
        .append(
          $name,
          $score,
          $('<td>').text(seconds),
          $('<td>').text(cost),
          $('<td>').append($dot(row.privacy).attr('title', (aiState.catalog && aiState.catalog.privacy.levels[row.privacy]) || ''))
        )
    }
    // tested cloud models by score (high to low), then the models on this computer, then the untested ones in a fold
    const byScore = (a, b) => (typeof b.score === 'number' ? b.score : -1) - (typeof a.score === 'number' ? a.score : -1)
    const local = comparison.models.filter((row) => row.provider === 'local').sort(byScore)
    const tested = comparison.models.filter((row) => row.provider !== 'local' && row.tested).sort(byScore)
    const untested = comparison.models.filter((row) => row.provider !== 'local' && !row.tested)
    tested.concat(local).forEach((row) => $rows.append($row(row)))
    if (untested.length) {
      const open = aiState.compareUntestedOpen === null ? untested.some((row) => row.active) : aiState.compareUntestedOpen
      const $toggle = $('<button>')
        .attr({ type: 'button', 'aria-expanded': open ? 'true' : 'false' })
        .addClass('zadark-ai-compare__fold')
        .text(`${open ? '▾' : '▸'} Model chưa kiểm chứng (${untested.length})`)
        .on('click', () => {
          aiState.compareUntestedOpen = !open
          renderComparison(true)
          const $fold = $overlay.find('.zadark-ai-compare__fold').trigger('focus')
          // opened: bring the fold and the first untested rows into view
          if (!open) $fold[0].scrollIntoView({ block: 'center' })
        })
      $rows.append($('<tr>').addClass('zadark-ai-compare__fold-row').append($('<td>').attr('colspan', 5).append($toggle)))
      if (open) untested.forEach((row) => $rows.append($row(row)))
    }
    $overlay.find('.zadark-ai-compare__method').text(comparison.method || '')
    $overlay.find('.zadark-ai-compare__tested').text(comparison.testedAt ? `Thử ngày ${String(comparison.testedAt).slice(0, 10).split('-').reverse().join('/')}.` : '')
    $overlay.find('.zadark-ai-compare__standin').first().prop('hidden', !comparison.models.some((row) => row.standIn))
    $overlay.find('.zadark-ai-compare__estimated').prop('hidden', !comparison.models.some((row) => row.costEstimated && row.costPer1000))
    $overlay.find('.zadark-ai-compare__details').attr('href', comparison.detailsUrl || '#').prop('hidden', !comparison.detailsUrl)
    $overlay.prop('hidden', false)
    const activeRow = $rows.find('.zadark-ai-compare__active')[0]
    const scroller = $overlay.find('.zadark-ai-compare__scroll')[0]
    if (activeRow && scroller && !keepScroll) {
      scroller.scrollTop += activeRow.getBoundingClientRect().top - scroller.getBoundingClientRect().top - scroller.clientHeight / 2
    }
  }

  const closeComparison = () => {
    aiState.compareOpen = false
    renderComparison()
  }

  // ---- Rendering ----
  // Cards, "Đang dùng" line and local model rows: cheap, redrawn on every local status poll.
  const renderAiSummary = () => {
    const $root = $(translateSettingsElName)
    if (!$root.length) return
    const card = activeCard()
    $root.find('[data-translate-card]').each(function () {
      const id = $(this).attr('data-translate-card')
      $(this).toggleClass('zadark-ai-card--on', id === aiState.view).attr('aria-selected', id === aiState.view ? 'true' : 'false')
      const $badge = $(this).find('.zadark-ai-card__badge')
      if (id === card) $badge.text('Đang dùng').attr('data-kind', 'active').prop('hidden', false)
      else if (id === 'local') $badge.text('Khuyên dùng').attr('data-kind', 'recommended').prop('hidden', false)
      else $badge.prop('hidden', true)
    })
    $root.find('[data-translate-panel]').each(function () {
      $(this).prop('hidden', $(this).attr('data-translate-panel') !== aiState.view)
    })
    $root.find('#js-ai-load-error').text(aiState.loadError ? `Không kết nối được dịch vụ dịch của ZaDark: ${aiState.loadError}` : '').prop('hidden', !aiState.loadError)
    renderAiCurrent()
    renderLocalModels()
  }

  // Everything, including the open panel (rebuilt: open lists close, typed key and pasted address are kept).
  const renderAiSettings = () => {
    const $root = $(translateSettingsElName)
    if (!$root.length) return
    renderAiSummary()
    renderOwnAi()
    if (aiState.view === 'signin') renderSigninPanel()
    if (aiState.view === 'apikey') renderApiKeyPanel()
    $root.find('#js-switch-openrouter-zdr').prop('checked', !!(aiState.status && aiState.status.settings && aiState.status.settings.openrouterZdr))
    if (aiState.testResult) $root.find('#js-ai-test-result').text(aiState.testResult.text).attr('data-kind', aiState.testResult.kind)
  }

  // Small corner tip while the local model downloads (decision Q22): the user keeps chatting.
  let downloadTipDismissed = false
  let downloadTipWasInstalling = false
  const renderDownloadTip = (selected) => {
    const $tip = $(localTranslateDownloadTipElName)
    if (selected.installing) {
      const percent = (selected.installProgress && selected.installProgress.percent) || 0
      downloadTipWasInstalling = true
      $tip.find('.zadark-download-tip__text').text(`Đang tải AI dịch trên máy… ${percent}%. Bạn cứ chat tiếp.`)
      $tip.find('progress').val(percent)
      $tip.prop('hidden', downloadTipDismissed)
      return
    }
    $tip.prop('hidden', true)
    if (downloadTipWasInstalling && selected.installed) {
      ZaDarkUtils.showToast('Đã tải xong AI dịch trên máy. Bấm Dịch ở tin nhắn để dùng.', { duration: 4000 })
    }
    downloadTipWasInstalling = false
    downloadTipDismissed = false
  }

  const renderAiCurrent = () => {
    const $current = $('#js-ai-current')
    if (!isCloudEngine()) {
      const selected = aiState.localStatus && aiState.localStatus.selected
      if (selected && selected.installed) return $current.text(`Đang dùng: ${localModelName(selected)} trên máy này.`)
      if (selected && selected.installing) return $current.text('Đang tải AI dịch trên máy. Bạn cứ chat tiếp.')
      return $current.text('Chưa chọn AI dịch. Chọn một trong ba ô trên.')
    }
    const active = activeCloud()
    if (!active) return $current.text('Chưa chọn AI dịch. Chọn một trong ba ô trên.')
    const who = active.method === 'chatgpt' ? 'ChatGPT (đăng nhập)' : active.method === 'openrouter-signin' ? 'OpenRouter (đăng nhập)' : `${active.providerName || active.provider} (${active.method === 'apikey' ? 'API key' : 'trên máy bạn'})`
    $current.text(`Đang dùng: ${who}${active.model ? ` · ${active.model}` : ''}.`)
  }

  const renderLocalModels = () => {
    const status = aiState.localStatus
    if (!status) return
    const $models = $(localTranslateModelsElName).empty()
    const engineLocal = !isCloudEngine()
    ;(status.variants || []).forEach((variant) => {
      const selected = variant.id === status.selected.id
      const info = ((aiState.catalog && aiState.catalog.localModels) || []).find((model) => model.id === variant.model) || {}
      const inUse = engineLocal && selected && variant.installed
      const $row = $('<div>').addClass('zadark-translate-model').toggleClass('zadark-translate-model--selected', inUse)
      const $copy = $('<div>').addClass('zadark-translate-model__copy')
      const $title = $('<div>').addClass('zadark-translate-model__title').text(localModelName(variant))
      $title.append($('<span>').addClass('zadark-translate-model__size').text(formatLocalTranslateBytes(variant.downloadEstimatedBytes || variant.estimatedBytes)))
      $copy.append($title)
      if (String(variant.model || '').includes('12b')) $copy.append($('<div>').addClass('zadark-translate-model__meta').text(localModelCapability(variant)))
      $copy.append($line(qualityLine(info.label, info.quality)), $line(localSpeedLine(variant.model)))

      const $actions = $('<div>').addClass('zadark-translate-model__actions')
      const $primary = $('<button>')
        .attr('type', 'button')
        .addClass('zadark-translate-model__button')
        .attr('data-variant-id', variant.id)

      if (variant.installing) {
        $primary.prop('disabled', true).text(`${variant.installProgress ? variant.installProgress.percent || 0 : 0}%`)
      } else if (inUse) {
        $primary.prop('disabled', true).addClass('zadark-translate-model__button--active').text('Đang dùng')
      } else if (variant.installed) {
        $primary.attr('data-action', 'select').text('Dùng')
      } else {
        $primary.attr('data-action', 'install').text('Tải xuống')
      }
      $actions.append($primary)

      if (variant.installed && !variant.installing) {
        $actions.append($('<button>')
          .attr({ type: 'button', title: `Xoá ${localModelName(variant)}`, 'aria-label': `Xoá ${localModelName(variant)}` })
          .addClass('zadark-translate-model__delete js-button-delete-local-translate-model')
          .attr('data-variant-id', variant.id)
          .text('Xoá'))
      }

      $row.append($copy, $actions)
      $models.append($row)
    })
  }

  // Ollama / LM Studio: a folded row inside "Trên máy" (decision Q39).
  const renderOwnAi = () => {
    const $state = $('#js-ai-own-state')
    const $body = $('#js-ai-own-body').empty()
    if (!$body.length) return
    const active = activeCloud()
    const inUse = active && active.method === 'localserver' ? active : null
    const servers = aiState.servers || []
    const running = servers.filter((server) => server.running)
    const modelCount = running.reduce((sum, server) => sum + server.models.length, 0)

    $state.empty()
    if (aiState.serversLoading && !aiState.servers) {
      $state.append($dot('none'), document.createTextNode('Đang tìm...'))
    } else if (inUse) {
      $state.append($dot('green'), document.createTextNode(`Đang dùng: ${inUse.providerName || inUse.provider}`))
    } else if (running.length) {
      $state.append($dot('green'), document.createTextNode(`Đang chạy: ${modelCount} model`))
    } else if (aiState.servers) {
      $state.append($dot('none'), document.createTextNode('Chưa thấy Ollama/LM Studio'))
    }
    if (!aiState.servers) return

    const $refresh = $('<button>').attr('type', 'button').addClass('zadark-ai-button').text(aiState.serversLoading ? 'Đang tìm...' : 'Tìm lại').prop('disabled', aiState.serversLoading)
    $refresh.on('click', loadOwnServers)

    if (!running.length) {
      $body.append($('<p>').addClass('zadark-ai-hint').text('Chưa thấy Ollama hay LM Studio đang chạy trên máy này.'))
      const $actions = $('<div>').addClass('zadark-ai-actions')
      servers.forEach((server) => $actions.append($externalButton(server.installUrl, `Tải ${server.name}`)))
      $actions.append($refresh)
      $body.append($actions, $('<p>').addClass('zadark-ai-hint').text('Đã cài rồi? Mở app đó, rồi bấm Tìm lại.'))
      return
    }

    const $servers = $('<div>').addClass('zadark-ai-servers')
    servers.forEach((server) => {
      const $row = $('<div>').addClass('zadark-ai-server')
      const state = !server.running ? 'chưa chạy' : server.models.length ? `đang chạy · ${server.models.length} model` : 'đang chạy, chưa có model'
      $row.append($dot(server.running ? 'green' : 'none'), $('<b>').text(server.name), $('<span>').text(state))
      if (!server.running) $row.append($('<a>').attr({ href: server.installUrl, target: '_blank', rel: 'noopener noreferrer' }).text(`Tải ${server.name} ↗`))
      $servers.append($row)
    })
    $body.append($servers)

    running.filter((server) => !server.models.length).forEach((server) => {
      $body.append($('<p>').addClass('zadark-ai-hint').text(`${server.name} đang chạy nhưng chưa có model nào. Tải một model trong ${server.name}, rồi bấm Tìm lại.`))
    })

    running.filter((server) => server.models.length).forEach((server) => {
      const serverInUse = inUse && inUse.provider === server.id
      const $block = $('<div>').addClass('zadark-ai-own-server')
      $block.append($modelPicker({
        method: 'localserver',
        provider: server.id,
        selectedId: serverInUse ? inUse.model : '',
        costNote: '',
        onPick: (item) => selectCloudChoice({ method: 'localserver', provider: server.id, model: item.id }, `Đang dùng ${server.name} · ${item.label}`)
      }).prepend($('<p>').addClass('zadark-ai-own-server__name').text(server.name)))
      const $use = $('<div>').addClass('zadark-ai-actions')
      if (serverInUse) {
        $use.append($('<span>').addClass('zadark-ai-in-use').text('✓ Đang dùng'))
      } else {
        const $button = $('<button>').attr('type', 'button').addClass('zadark-ai-button zadark-ai-button--primary').text(`Dùng ${server.name}`)
        $button.on('click', () => selectCloudChoice({ method: 'localserver', provider: server.id }, `Đang dùng ${server.name}`))
        $use.append($button)
      }
      $block.append($use)
      const privacy = privacyOf(server.privacyKey || server.id)
      if (privacy) $block.append($('<p>').addClass('zadark-ai-hint zadark-ai-hint--ok').text(`✓ ${privacy.headline}`))
      $body.append($block)
    })

    $body.append($('<div>').addClass('zadark-ai-actions').append($refresh))
  }

  const keepInputValue = ($root, selector) => {
    const value = $root.find(selector).val()
    return () => { if (value) $root.find(selector).val(value) }
  }

  // "Đăng nhập": ChatGPT and OpenRouter side by side, browser Allow page, paste fallback (decision Q37).
  const renderSigninPanel = () => {
    const $panel = $('#js-ai-panel-signin')
    const restorePaste = keepInputValue($panel, '.js-ai-paste-input')
    $panel.empty()
    const status = aiState.status || { signIn: {} }
    const active = activeCloud()
    const waiting = SIGNIN_METHODS.find((method) => aiState.logins[method.id] && aiState.logins[method.id].status === 'waiting')
    if (!aiState.signinFocus) {
      const signedIn = SIGNIN_METHODS.find((method) => status.signIn[method.id] && status.signIn[method.id].signedIn)
      aiState.signinFocus = active && cardOfMethod(active.method) === 'signin' ? active.method : signedIn ? signedIn.id : ''
    }

    const $methods = $('<div>').addClass('zadark-ai-logins')
    SIGNIN_METHODS.forEach((method) => {
      const signedIn = status.signIn[method.id] && status.signIn[method.id].signedIn
      const login = aiState.logins[method.id]
      const inUse = active && active.method === method.id
      const $box = $('<div>').addClass('zadark-ai-login')
        .toggleClass('zadark-ai-login--on', aiState.signinFocus === method.id)
        .attr({ role: 'button', tabindex: '0', 'aria-label': `Xem ${method.name}` })
      const $copy = $('<div>').addClass('zadark-ai-login__copy').append($('<b>').text(method.name), $('<span>').text(method.text))
      const $action = $('<div>').addClass('zadark-ai-login__action')
      if (login && login.status === 'waiting') {
        const $cancel = $('<button>').attr('type', 'button').addClass('zadark-ai-button').text('Huỷ')
        $cancel.on('click', (event) => { event.stopPropagation(); cancelSignin(method.id) })
        $action.append($('<span>').addClass('zadark-ai-waiting').text('Đang chờ trình duyệt…'), $cancel)
      } else if (inUse) {
        $action.append($('<span>').addClass('zadark-ai-in-use').text('✓ Đang dùng'))
      } else if (signedIn) {
        const $use = $('<button>').attr('type', 'button').addClass('zadark-ai-button zadark-ai-button--primary').text('Dùng')
        $use.on('click', (event) => {
          event.stopPropagation()
          aiState.signinFocus = method.id
          selectCloudChoice({ method: method.id }, `Đang dùng ${method.name}`)
        })
        $action.append($('<span>').addClass('zadark-ai-signed').text('✓ Đã đăng nhập'), $use)
      } else {
        const $start = $('<button>').attr('type', 'button').addClass('zadark-ai-button zadark-ai-button--primary').text('Đăng nhập')
        $start.on('click', (event) => { event.stopPropagation(); startSignin(method.id) })
        $action.append($start)
      }
      $box.on('click keydown', (event) => {
        if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return
        if (event.type === 'keydown') event.preventDefault()
        aiState.signinFocus = method.id
        renderAiSettings()
      })
      $methods.append($box.append($copy, $action))
    })
    $panel.append($methods)

    if (aiState.signinError) {
      $panel.append($('<p>').addClass('zadark-ai-message zadark-ai-message--error').text(`✕ ${aiState.signinError.message}`))
    }

    if (waiting) {
      const login = aiState.logins[waiting.id]
      const $wait = $('<div>').addClass('zadark-ai-signin-wait')
      $wait.append($('<p>').addClass('zadark-ai-hint').text(`Trang đăng nhập ${waiting.name} đã mở trong trình duyệt. Bấm cho phép ở đó, rồi quay lại đây.`))
      const $links = $('<div>').addClass('zadark-ai-actions')
      $links.append($externalButton(login.authUrl, 'Mở lại trang đăng nhập'))
      if (login.canPaste && !aiState.pasteOpen) {
        const $openPaste = $('<button>').attr('type', 'button').addClass('zadark-ai-link').text('Trình duyệt báo “không truy cập được trang”? Dán địa chỉ vào đây')
        $openPaste.on('click', () => { aiState.pasteOpen = true; renderAiSettings(); $('.js-ai-paste-input').trigger('focus') })
        $links.append($openPaste)
      }
      $wait.append($links)
      if (login.canPaste && aiState.pasteOpen) {
        const $form = $('<form>').addClass('zadark-ai-paste')
        $form.append(
          $('<label>').attr('for', 'js-ai-paste-input').text('Chép cả địa chỉ trên thanh địa chỉ của trình duyệt, dán vào ô này:'),
          $('<div>').addClass('zadark-ai-inline').append(
            $('<input>').attr({ id: 'js-ai-paste-input', placeholder: 'http://127.0.0.1:...', autocomplete: 'off', spellcheck: 'false' }).addClass('zadark-input js-ai-paste-input'),
            $('<button>').attr('type', 'submit').addClass('zadark-ai-button zadark-ai-button--primary').text('Xong')
          )
        )
        $form.on('submit', (event) => {
          event.preventDefault()
          pasteSignin(waiting.id, $form.find('.js-ai-paste-input').val())
        })
        $wait.append($form)
      }
      $panel.append($wait)
    } else if (!aiState.signinFocus) {
      $panel.append($('<p>').addClass('zadark-ai-hint').text('Dùng tài khoản bạn đã có, không cần API key. ZaDark mở trình duyệt để bạn bấm cho phép, rồi tự quay lại Zalo.'))
    }

    const focus = signinMethodOf(aiState.signinFocus)
    if (focus) {
      const signedIn = status.signIn[focus.id] && status.signIn[focus.id].signedIn
      const inUse = active && active.method === focus.id
      const $columns = $('<div>').addClass('zadark-ai-columns')
      const $left = $('<div>').addClass('zadark-ai-column')
      if (signedIn) {
        const $signed = $('<div>').addClass('zadark-ai-signed-row')
        const $out = $('<button>').attr('type', 'button').addClass('zadark-ai-button').text('Đăng xuất')
        $out.on('click', () => signOut(focus.id))
        // the account (email or id) when the backend knows it, else the provider name
        const account = status.signIn[focus.id].account
        $signed.append($('<span>').addClass('zadark-ai-signed-row__check').text('✓'), $('<div>').append($('<b>').text('Đã đăng nhập'), $('<span>').text(account || focus.name).attr('title', account || null)), $out)
        $left.append($signed)
        $left.append($modelPicker({
          method: focus.id,
          provider: '',
          selectedId: inUse ? active.model : '',
          costNote: focus.costNote,
          allowMore: focus.id === 'openrouter-signin',
          onPick: (item) => selectCloudChoice({ method: focus.id, model: item.id }, `Đang dùng ${focus.name} · ${item.label}`)
        }))
        $left.append($contextToggle())
      } else {
        $left.append($('<p>').addClass('zadark-ai-hint').text(`Đăng nhập ${focus.name} để chọn model. Đọc thẻ bên cạnh trước khi dùng.`))
      }
      $columns.append($left, $('<div>').addClass('zadark-ai-column').append($privacyCard(focus.id === 'chatgpt' ? 'chatgpt' : 'openrouter')))
      $panel.append($columns)
    }
    restorePaste()
  }

  const startSignin = async (method) => {
    aiState.signinFocus = method
    aiState.signinError = null
    aiState.pasteOpen = false
    renderAiSettings()
    try {
      const login = await aiRequest('/cloud-translate/signin/start', { method: 'POST', body: { method } })
      aiState.logins[method] = login
      openExternalUrl(login.authUrl)
      pollSignin(method)
    } catch (error) {
      aiState.signinError = { method, message: error.message }
    }
    renderAiSettings()
  }

  const finishSignin = async (method, login) => {
    delete aiState.logins[method]
    aiState.pasteOpen = false
    if (login.status === 'done') {
      ZaDarkStorage.saveTranslateEngine('cloud')
      dropModelLists(method, '')
      try {
        await loadAiStatus()
      } catch (error) {}
      ZaDarkUtils.showToast(`Đã đăng nhập ${signinMethodOf(method).name}`)
    } else if (login.status === 'error') {
      aiState.signinError = { method, message: (login.error && login.error.message) || 'Đăng nhập chưa xong. Hãy thử lại.' }
    }
    renderAiSettings()
  }

  const pollSignin = (method) => {
    clearTimeout(signinTimers[method])
    signinTimers[method] = setTimeout(async () => {
      const login = aiState.logins[method]
      if (!login || login.status !== 'waiting') return
      try {
        const next = await aiRequest(`/cloud-translate/signin/status?loginId=${encodeURIComponent(login.loginId)}`)
        if (aiState.logins[method] !== login) return
        if (next.status === 'waiting') {
          aiState.logins[method] = { ...login, ...next }
          return pollSignin(method)
        }
        finishSignin(method, next)
      } catch (error) {
        if (error.status === 404) return finishSignin(method, { status: 'error', error: { message: 'Phiên đăng nhập đã hết hạn. Hãy bấm Đăng nhập lại.' } })
        pollSignin(method)
      }
    }, 1500)
  }

  const pasteSignin = async (method, text) => {
    const login = aiState.logins[method]
    if (!login || !String(text || '').trim()) return
    aiState.signinError = null
    try {
      const next = await aiRequest('/cloud-translate/signin/paste', { method: 'POST', body: { loginId: login.loginId, text: String(text).trim() } })
      if (next.status !== 'waiting') return finishSignin(method, next)
    } catch (error) {
      aiState.signinError = { method, message: error.message }
    }
    renderAiSettings()
  }

  const cancelSignin = async (method) => {
    const login = aiState.logins[method]
    clearTimeout(signinTimers[method])
    delete aiState.logins[method]
    aiState.pasteOpen = false
    renderAiSettings()
    if (!login) return
    try {
      await aiRequest('/cloud-translate/signin/cancel', { method: 'POST', body: { loginId: login.loginId } })
    } catch (error) {}
  }

  const signOut = async (method) => {
    try {
      await aiRequest('/cloud-translate/signout', { method: 'POST', body: { method } })
      dropModelLists(method, '')
      await loadAiStatus()
      ZaDarkUtils.showToast(`Đã đăng xuất ${signinMethodOf(method).name}`)
    } catch (error) {
      ZaDarkUtils.showToast(error.message, { className: 'toastify--error', duration: 4000 })
    }
    renderAiSettings()
  }

  // "API key": one company list + one key box + Kiểm tra + model picker, privacy card beside (decision Q38).
  const $fieldRow = (label, $control) => $('<div>').addClass('zadark-ai-field').append($('<span>').addClass('zadark-ai-field__label').text(label), $control)

  const renderApiKeyPanel = () => {
    const $panel = $('#js-ai-panel-apikey')
    const restoreInputs = ['.js-ai-key-input', '.js-ai-custom-url', '.js-ai-custom-model'].map((selector) => keepInputValue($panel, selector))
    $panel.empty()
    const providers = ((aiState.catalog && aiState.catalog.apiKeyProviders) || [])
      .slice().sort((a, b) => Number(!!a.custom) - Number(!!b.custom))
    if (!providers.length) return
    const status = aiState.status || { apiKeys: {} }
    const active = activeCloud()
    if (!apiProviderOf(aiState.apiProvider)) {
      const saved = providers.find((provider) => status.apiKeys[provider.id])
      aiState.apiProvider = active && active.method === 'apikey' ? active.provider : saved ? saved.id : providers[0].id
    }
    const provider = apiProviderOf(aiState.apiProvider)
    const name = provider.custom ? 'máy chủ này' : provider.name
    const hasKey = !!status.apiKeys[provider.id]
    const inUse = active && active.method === 'apikey' && active.provider === provider.id

    const $left = $('<div>').addClass('zadark-ai-column')
    const providerItems = providers.map((item) => ({
      id: item.id,
      label: providerLabel(item),
      dot: (privacyOf(item.privacyKey) || {}).level,
      right: status.apiKeys[item.id] ? '✓ Đã lưu' : ''
    }))
    $left.append($fieldRow('Công ty', $dropdown({
      name: 'api-provider',
      label: 'Chọn công ty AI',
      items: providerItems,
      selectedId: provider.id,
      onPick: (item) => {
        // A key typed for one company must never be kept for another (it would be sent to that company).
        if (item.id !== aiState.apiProvider) $panel.find('.js-ai-key-input, .js-ai-custom-url, .js-ai-custom-model').val('')
        aiState.apiProvider = item.id
        aiState.apiCheck = null
        renderAiSettings()
      }
    })))

    // novalidate: Chromium's own English "Please enter a URL." bubble would hide ZaDark's Vietnamese reasons.
    const $form = $('<form>').attr('novalidate', '').addClass('zadark-ai-column')
    const $check = $('<button>').attr('type', 'submit').addClass('zadark-ai-button zadark-ai-button--primary').text('Kiểm tra')
    const $key = $('<input>')
      .attr({ type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-label': `API key của ${name}` })
      .addClass('zadark-input js-ai-key-input')
    if (provider.custom) {
      // Q44: address, optional key, model name; the key only ever goes to this address (backend customFetch).
      const custom = status.custom || {}
      const $url = $('<input>')
        .attr({ type: 'url', placeholder: 'https://may-chu-cua-ban.com/v1', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Địa chỉ máy chủ' })
        .addClass('zadark-input js-ai-custom-url')
        .val(custom.baseUrl || '')
      const $model = $('<input>')
        .attr({ placeholder: 'Không bắt buộc nếu máy chủ có danh sách', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Tên model' })
        .addClass('zadark-input js-ai-custom-model')
      $key.attr('placeholder', custom.hasKey ? 'Đã lưu key. Dán key mới để thay.' : 'Không bắt buộc, nếu máy chủ cần')
      $form.append($fieldRow('Địa chỉ', $url), $fieldRow('API key', $key), $fieldRow('Tên model', $('<div>').addClass('zadark-ai-inline').append($model, $check)))
      $form.on('submit', (event) => {
        event.preventDefault()
        saveCustomServer($url.val(), $key.val(), $model.val(), $check)
      })
    } else {
      $key.attr('placeholder', hasKey ? 'Đã lưu key. Dán key mới để thay.' : `Dán key vào đây${provider.keyHint ? ` (${provider.keyHint})` : ''}`)
      $form.append($fieldRow('API key', $('<div>').addClass('zadark-ai-inline').append($key, $check)))
      $form.on('submit', (event) => {
        event.preventDefault()
        saveApiKey(provider, $key.val(), $check)
      })
    }
    $left.append($form)

    const check = aiState.apiCheck && aiState.apiCheck.provider === provider.id ? aiState.apiCheck : null
    if (check) $left.append($('<p>').addClass(`zadark-ai-message zadark-ai-message--${check.kind}`).text(check.text))

    const $keyLinks = $('<div>').addClass('zadark-ai-actions')
    if (provider.keyUrl) {
      let host = provider.keyUrl
      try { host = new URL(provider.keyUrl).host } catch (error) {}
      $keyLinks.append($('<a>').addClass('zadark-ai-link').attr({ href: provider.keyUrl, target: '_blank', rel: 'noopener noreferrer' }).append(
        document.createTextNode('Lấy key ở đâu? ↗ '), $('<code>').text(host)))
    }
    if (hasKey) {
      if (inUse) {
        $keyLinks.append($('<span>').addClass('zadark-ai-in-use').text('✓ Đang dùng'))
      } else {
        const $use = $('<button>').attr('type', 'button').addClass('zadark-ai-button zadark-ai-button--primary').text(`Dùng ${name}`)
        $use.on('click', () => selectCloudChoice({ method: 'apikey', provider: provider.id }, `Đang dùng ${name}`))
        $keyLinks.append($use)
      }
      const $delete = $('<button>').attr('type', 'button').addClass('zadark-ai-button zadark-ai-button--quiet').text(provider.custom ? 'Xoá máy chủ' : 'Xoá key')
      $delete.on('click', () => deleteApiKey(provider))
      $keyLinks.append($delete)
    }
    if ($keyLinks.children().length) $left.append($keyLinks)

    $left.append($modelPicker({
      method: 'apikey',
      provider: provider.id,
      selectedId: inUse ? active.model : '',
      disabled: !hasKey,
      disabledText: provider.custom ? 'Lưu địa chỉ trước để chọn model' : '',
      emptyText: provider.custom ? 'Máy chủ không có danh sách model. Gõ tên model ở ô "Tên model" rồi bấm Kiểm tra.' : '',
      costNote: provider.custom ? '' : API_KEY_COST_NOTE,
      allowMore: !provider.custom,
      onPick: (item) => selectCloudChoice({ method: 'apikey', provider: provider.id, model: item.id }, `Đang dùng ${name} · ${item.label}`)
    }))
    $left.append($contextToggle())

    $panel.append($('<div>').addClass('zadark-ai-columns').append($left, $('<div>').addClass('zadark-ai-column').append($privacyCard(provider.privacyKey))))
    restoreInputs.forEach((restore) => restore())
  }

  const saveCustomServer = async (rawUrl, rawKey, rawModel, $button) => {
    const baseUrl = String(rawUrl || '').trim()
    const key = String(rawKey || '').trim()
    const model = String(rawModel || '').trim()
    const fail = (text) => {
      aiState.apiCheck = { provider: 'custom', kind: 'error', text: `✕ ${text} Chưa lưu gì.` }
      renderAiSettings()
    }
    if (!baseUrl) return fail('Hãy nhập địa chỉ máy chủ.')
    if (key && (key.length < 6 || /\s/.test(key))) return fail('Key quá ngắn hoặc có dấu cách. Hãy dán đúng cả key.')
    $button.prop('disabled', true).text('Đang kiểm tra...')
    try {
      const json = await aiRequest('/cloud-translate/api-key', {
        method: 'POST',
        body: { provider: 'custom', baseUrl, ...(key ? { key } : {}), ...(model ? { model } : {}), select: true }
      })
      if (json.active) ZaDarkStorage.saveTranslateEngine('cloud')
      const result = json.check || {}
      aiState.apiCheck = result.ok
        ? { provider: 'custom', kind: 'ok', text: `✓ Máy chủ trả lời sau ${formatNumberVi(result.ms / 1000)} giây. Đã lưu.${json.active ? '' : ' Chọn model bên dưới để dùng.'}` }
        : { provider: 'custom', kind: 'warn', text: `! Đã lưu địa chỉ, nhưng chưa kiểm tra được: ${result.message || ''}` }
      dropModelLists('apikey', 'custom')
      await loadAiStatus()
      $(translateSettingsElName).find('.js-ai-key-input, .js-ai-custom-model').val('')
    } catch (error) {
      return fail(error.message)
    }
    renderAiSettings()
  }

  const saveApiKey = async (provider, rawKey, $button) => {
    const key = String(rawKey || '').trim()
    if (key.length < 8 || /\s/.test(key)) {
      aiState.apiCheck = { provider: provider.id, kind: 'error', text: '✕ Key quá ngắn hoặc có dấu cách. Hãy dán đúng cả key. Chưa lưu gì.' }
      return renderAiSettings()
    }
    $button.prop('disabled', true).text('Đang kiểm tra...')
    try {
      const json = await aiRequest('/cloud-translate/api-key', { method: 'POST', body: { provider: provider.id, key, select: true } })
      ZaDarkStorage.saveTranslateEngine('cloud')
      aiState.apiCheck = json.check && json.check.ok
        ? { provider: provider.id, kind: 'ok', text: `✓ Key dùng được (trả lời sau ${formatNumberVi(json.check.ms / 1000)} giây). Đã lưu.` }
        : { provider: provider.id, kind: 'warn', text: `! Đã lưu key, nhưng chưa kiểm tra được lúc này: ${(json.check && json.check.message) || ''}` }
      dropModelLists('apikey', provider.id)
      await loadAiStatus()
      $(translateSettingsElName).find('.js-ai-key-input').val('')
    } catch (error) {
      aiState.apiCheck = { provider: provider.id, kind: 'error', text: `✕ ${error.message} Chưa lưu gì.` }
    }
    renderAiSettings()
  }

  const deleteApiKey = async (provider) => {
    try {
      await aiRequest(`/cloud-translate/api-key?provider=${encodeURIComponent(provider.id)}`, { method: 'DELETE' })
      aiState.apiCheck = null
      await loadAiStatus()
      ZaDarkUtils.showToast(provider.custom ? 'Đã xoá máy chủ' : `Đã xoá key ${provider.name}`)
    } catch (error) {
      ZaDarkUtils.showToast(error.message, { className: 'toastify--error', duration: 4000 })
    }
    renderAiSettings()
  }

  const showAiView = (view) => {
    aiState.view = view
    closeDropdowns()
    renderAiSettings()
    if (view === 'local' && !aiState.servers) loadOwnServers()
  }

  const testActiveCloud = async ($button) => {
    $button.prop('disabled', true)
    aiState.testResult = { kind: 'info', text: 'Đang kiểm tra...' }
    renderAiSettings()
    try {
      const json = await aiRequest('/cloud-translate/test', { method: 'POST', body: {} })
      aiState.testResult = { kind: 'ok', text: `✓ ${json.model || json.provider} trả lời sau ${formatNumberVi(json.latencyMs / 1000)} giây.` }
    } catch (error) {
      aiState.testResult = { kind: 'error', text: `✕ ${error.message}` }
    }
    $button.prop('disabled', false)
    renderAiSettings()
  }

  const getLocalOcrStatus = async () => {
    const storagePath = ZaDarkStorage.getLocalTranslateStoragePath()
    const query = storagePath ? `?storagePath=${encodeURIComponent(storagePath)}` : ''
    const res = await localTranslateFetch(`${getLocalTranslateApiUrl()}/local-ocr/status${query}`)
    const json = await res.json()
    if (!res.ok) throw new Error(json.message || 'Không thể kiểm tra OCR')
    return json
  }

  const deleteLocalOcr = async () => {
    const res = await localTranslateFetch(`${getLocalTranslateApiUrl()}/local-ocr/delete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        storagePath: ZaDarkStorage.getLocalTranslateStoragePath()
      })
    })
    const json = await res.json()
    if (!res.ok || !json.success) throw new Error(json.message || 'Không thể xoá OCR')
    return json
  }

  function disableFeatureBlock () {
    const disabledList = [switchBlockTypingElName, switchBlockSeenElName, switchBlockDeliveredElName]
    disabledList.forEach((elName) => {
      $(elName).parent().parent().addClass('zadark-switch--disabled')
    })

    tippy('.js-switch-block', {
      theme: 'zadark',
      allowHTML: true,
      content: `<p>Vì Zalo nâng cấp mã nguồn, nên chức năng này tạm thời không khả dụng trên <strong>Zalo PC ${ZaDarkStorage.getZaloAppVersion()}</strong>.</p><p>ZaDark sẽ cập nhật trong thời gian tới.</p>`
    })
  }

  const zadarkButtonHTML = `
    <div id="div_Main_TabZaDark" class="clickable leftbar-tab flx flx-col flx-al-c flx-center rel" data-id="div_Main_TabZaDark">
      <i class="zadark-icon zadark-icon--zadark"></i>
      <div class="lb-tab-title truncate">ZaDark</div>
      <div id="js-local-translate-sidebar-progress" class="zadark-local-translate-sidebar-progress" role="progressbar" aria-label="Tiến trình tải model dịch" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden>
        <span id="js-local-translate-sidebar-progress-fill"></span>
      </div>
    </div>
  `

  const popupHeaderHTML = `
    <div class="zadark-popup__header">
      <div class="zadark-popup__header__logo">
        <img src="zadark/images/zadark-lockup.svg" alt="ZaDark" class="zadark-popup__header__logo-img" />
      </div>

      <div class="zadark-popup__header__menu-list">
        <span class="zadark-popup__header__menu-item zadark-popup__header__menu-divider">
          <a href="https://zadark.com?utm_source=zadark-pc" title="Website" target="_blank">Website</a>
        </span>

        <span class="zadark-popup__header__menu-item">
          <a href="https://github.com/ncdai/zadark/issues/new" title="Góp ý" target="_blank">Góp ý</a>
        </span>
      </div>
    </div>
  `

  const popupMainHTML = `
    <div class="zadark-popup__main">
      <div class="zadark-panel">
        <div class="zadark-panel__body">
          <div id="js-radio-input-theme" class="zadark-radio__list zadark-radio__list--row">
            <label class="zadark-radio">
              <input type="radio" name="theme" value="light" class="zadark-radio__input">
              <span class="zadark-radio__checkmark"></span>
              <span class="zadark-radio__label">
                <span>Sáng</span>
                <span class="zadark-switch__hotkeys">
                  &nbsp;<span class="zadark-hotkeys" data-keys-win="Ctrl+D" data-keys-mac="⌘D"></span>
                </span>
              </span>
            </label>

            <label class="zadark-radio">
              <input type="radio" name="theme" value="dark" class="zadark-radio__input">
              <span class="zadark-radio__checkmark"></span>
              <span class="zadark-radio__label">
                <span>Tối</span>
                <span class="zadark-switch__hotkeys">
                  &nbsp;<span class="zadark-hotkeys" data-keys-win="Ctrl+D" data-keys-mac="⌘D"></span>
                </span>
              </span>
            </label>

            <label class="zadark-radio">
              <input type="radio" name="theme" value="auto" class="zadark-radio__input">
              <span class="zadark-radio__checkmark"></span>
              <span class="zadark-radio__label">
                <span>Hệ thống</span>
              </span>
            </label>
          </div>

          <div class="font-settings font-settings--border-default">
            <label class="font-settings__label">
              Phông chữ từ <a href="https://zadark.com/blog/use-google-fonts" target="_blank">Google Fonts</a>
            </label>

            <input id="js-input-font-family" class="zadark-input" placeholder="Mặc định">
          </div>

          <div class="font-settings font-settings--hotkeys">
            <label class="select-font__label">Cỡ chữ của tin nhắn</label>

            <span class="font-settings__hotkeys">
              <span class="zadark-hotkeys" data-keys-win="Ctrl+9 Ctrl+0" data-keys-mac="⌘9 ⌘0"></span>
            </span>

            <select id="js-select-font-size" class="zadark-select">
              <option value="12">12px</option>
              <option value="13">13px</option>
              <option value="14">14px</option>
              <option value="15">15px</option>
              <option value="16">16px</option>
              <option value="17">17px</option>
              <option value="18">18px</option>
              <option value="19">19px</option>
              <option value="20">20px</option>
              <option value="21">21px</option>
              <option value="22">22px</option>
              <option value="23">23px</option>
              <option value="24">24px</option>
            </select>
          </div>

          <div class="font-settings">
            <label class="font-settings__label" style="flex: 1;">
              Dịch tin nhắn
              <i class="zadark-icon zadark-icon--question" data-tippy-content='<p>Bạn di chuyển chuột vào đoạn tin nhắn và chọn biểu tượng <i class="zadark-icon zadark-icon--translate" style="position: relative; top: 3px; font-size: 18px;"></i> để dịch tin nhắn.</p><p>Bạn có thể dịch riêng tư trên máy hoặc dùng API đám mây.</p>'></i>
            </label>
            <button id="js-open-translate-settings" type="button" class="zadark-settings-link">Cài đặt</button>
          </div>

          <div class="font-settings">
            <label class="font-settings__label" style="flex: 1;">
              Hình nền cuộc trò chuyện
              <i class="zadark-icon zadark-icon--question" data-tippy-content='<p>Bạn chọn một cuộc trò chuyện bất kỳ để thêm hình nền.</p><p>Hình nền được lưu trên máy tính của bạn, không đồng bộ với Zalo Mobile và mất khi bạn xoá Zalo PC.</p>'></i>
            </label>

            <input type="file" id="js-input-thread-chat-bg" class="zadark-input-file" accept=".jpg, .jpeg, .png" />
            <label for="js-input-thread-chat-bg"></label>

            <button id="js-button-del-thread-chat-bg" class="btn-del" style="margin-left: 12px;">Xoá</button>
          </div>
        </div>
      </div>

      <div class="zadark-panel">
        <div class="zadark-panel__body">
          <div class="zadark-switch__list">
            <div class="zadark-switch">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-hide-latest-message">
                Ẩn <strong>Tin nhắn gần nhất</strong>
                <i class="zadark-icon zadark-icon--question" data-tippy-content='Để xem nội dung tin nhắn, bạn di chuột vào<br/>"<strong>Tên cuộc trò chuyện</strong>" cần xem'></i>
              </label>
              <span class="zadark-switch__hotkeys">
                <span class="zadark-hotkeys" data-keys-win="Ctrl+1" data-keys-mac="⌘1"></span>
              </span>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-hide-latest-message">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>

            <div class="zadark-switch">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-hide-thread-chat-message">
                Ẩn <strong>Tin nhắn</strong> trong cuộc trò chuyện
                <i class="zadark-icon zadark-icon--play-circle" data-zdk-intro="hideThreadChatMessage" data-tippy-content="Nhấn vào để xem hướng dẫn"></i>
              </label>
              <span class="zadark-switch__hotkeys">
                <span class="zadark-hotkeys" data-keys-win="Ctrl+2" data-keys-mac="⌘2"></span>
              </span>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-hide-thread-chat-message">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>

            <div class="zadark-switch zadark-switch--sub" id="js-sub-settings-show-on-texting" style="display: none;">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-show-msg-on-texting">
                &nbsp;&nbsp;&nbsp;&nbsp;Hiển thị khi đang nhắn tin
                <i class="zadark-icon zadark-icon--question" data-tippy-content="Cheese"></i>
              </label>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-show-msg-on-texting">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>

            <div class="zadark-switch zadark-switch--sub zadark-switch--border-default" id="js-sub-settings-timeout" style="display: none;">
              <label class="zadark-switch__label zadark-switch__label--helper" style="flex: 1;">
                &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Ẩn tin nhắn khi ngừng nhập sau:
              </label>
              <select id="js-select-hide-msg-timeout" class="zadark-select" style="width: 100px;">
                <option value="0">Ngay lập tức</option>
                <option value="1000">1 giây</option>
                <option value="2000">2 giây</option>
                <option value="3000">3 giây</option>
                <option value="5000">5 giây</option>
                <option value="10000">10 giây</option>
              </select>
            </div>

            <div class="zadark-switch">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-hide-conv-avatar">
                Ẩn <strong>Ảnh đại diện</strong> cuộc trò chuyện
                <i class="zadark-icon zadark-icon--question" data-tippy-content='Để xem Ảnh đại diện, bạn di chuyển chuột vào<br/>"<strong>Ảnh đại diện</strong>" cần xem'></i>
              </label>
              <span class="zadark-switch__hotkeys">
                <span class="zadark-hotkeys" data-keys-win="Ctrl+3" data-keys-mac="⌘3"></span>
              </span>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-hide-conv-avatar">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>

            <div class="zadark-switch zadark-switch--border-default">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-hide-conv-name">
                Ẩn <strong>Tên</strong> cuộc trò chuyện
                <i class="zadark-icon zadark-icon--question" data-tippy-content='Để xem Tên cuộc trò chuyện, bạn di chuyển chuột vào "<strong>Tên cuộc trò chuyện</strong>" cần xem'></i>
              </label>
              <span class="zadark-switch__hotkeys">
                <span class="zadark-hotkeys" data-keys-win="Ctrl+7" data-keys-mac="⌘7"></span>
              </span>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-hide-conv-name">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>

            <div class="zadark-switch">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-block-typing">
                Ẩn trạng thái <strong>Đang soạn tin</strong>
                <i class="zadark-icon zadark-icon--question" data-tippy-content='Người khác sẽ không thấy trạng thái <strong>Đang soạn tin</strong> của bạn, nhưng bạn vẫn thấy trạng thái của họ. Đây là điểm khác biệt giữa cài đặt từ ZaDark và Zalo.'></i>
              </label>
              <span class="zadark-switch__hotkeys">
                <span class="zadark-hotkeys" data-keys-win="Ctrl+4" data-keys-mac="⌘4"></span>
              </span>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-block-typing">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>

            <div class="zadark-switch">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-block-delivered">
                Ẩn trạng thái <strong>Đã nhận</strong>
                <i class="zadark-icon zadark-icon--question" data-tippy-content='Người khác sẽ không thấy trạng thái <strong>Đã nhận</strong> tin nhắn của bạn, nhưng bạn vẫn thấy trạng thái của họ. Đây là điểm khác biệt giữa cài đặt từ ZaDark và Zalo.'></i>
              </label>
              <span class="zadark-switch__hotkeys">
                <span class="zadark-hotkeys" data-keys-win="Ctrl+5" data-keys-mac="⌘5"></span>
              </span>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-block-delivered">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>

            <div class="zadark-switch">
              <label class="zadark-switch__label" for="js-switch-block-seen">
                Ẩn trạng thái <strong>Đã xem</strong>
                <i class="zadark-icon zadark-icon--question" data-tippy-content='<p>Người khác sẽ không thấy trạng thái <strong>Đã xem</strong> tin nhắn của bạn, nhưng bạn vẫn thấy trạng thái của họ. Đây là điểm khác biệt giữa cài đặt từ ZaDark và Zalo.</p><p>Tuy nhiên, trạng thái của các tin nhắn bạn đã xem trên Zalo Web sẽ <strong>không được đồng bộ</strong> với máy chủ Zalo, bạn cần phải xem lại tin nhắn trên Zalo Mobile để đồng bộ.</p>'></i>
              </label>
              <span class="zadark-switch__hotkeys">
                <span class="zadark-hotkeys" data-keys-win="Ctrl+6" data-keys-mac="⌘6"></span>
              </span>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-block-seen">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>

            <div class="zadark-switch">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-hide-notification-content">
                Ẩn <strong>Nội dung thông báo</strong>
                <i class="zadark-icon zadark-icon--question" data-tippy-content='Nội dung tin nhắn trong thông báo sẽ được thay thế bằng ••••••'></i>
              </label>
              <span class="zadark-switch__hotkeys">
                <span class="zadark-hotkeys" data-keys-win="Ctrl+8" data-keys-mac="⌘8"></span>
              </span>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-hide-notification-content">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>

            <div class="zadark-switch">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-hide-notification-sender">
                Ẩn <strong>Người gửi thông báo</strong>
                <i class="zadark-icon zadark-icon--question" data-tippy-content='Tên người gửi trong thông báo sẽ được thay thế bằng ••••••'></i>
              </label>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-hide-notification-sender">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>
          </div>
        </div>
      </div>

      <div class="zadark-panel">
        <div class="zadark-panel__body">
          <div class="zadark-switch__list">
            <div class="zadark-switch">
              <label class="zadark-switch__label zadark-switch__label--helper" for="js-switch-use-hotkeys">
                Sử dụng phím tắt
              </label>
              <label class="zadark-switch__checkbox">
                <input class="zadark-switch__input" type="checkbox" id="js-switch-use-hotkeys">
                <span class="zadark-switch__slider"></span>
              </label>
            </div>
          </div>
        </div>
      </div>

      <details class="zadark-popup-advanced">
        <summary>Nâng cao</summary>
        <div class="zadark-popup-advanced__body">
          <button id="js-btn-open-devtools" class="zadark-btn zadark-btn--secondary" style="width: 100%; margin-bottom: 8px;">
            Mở Developer Tools (Debug)
          </button>
          <div style="display: flex; gap: 8px;">
            <button id="js-btn-view-logs" class="zadark-btn zadark-btn--secondary" style="flex: 1;">
              Xem Debug Logs
            </button>
            <button id="js-btn-export-logs" class="zadark-btn zadark-btn--secondary" style="flex: 1;">
              Xuất Logs
            </button>
          </div>
          <button id="js-btn-clear-logs" class="zadark-btn zadark-btn--secondary" style="width: 100%; margin-top: 8px; font-size: 0.75rem;">
            Xóa Debug Logs
          </button>
        </div>
      </details>
    </div>
  `

  const popupFooterHTML = `
    <div class="zadark-popup__footer">
      <div class="zadark-fork-credit" style="font-size: 11px; color: var(--text-secondary); text-align: center;">
        Forked and modified just a lil bit by duykhang5687@gmail.com
      </div>
    </div>
  `

  const translateSettingsDialogHTML = `
    <div id="zadark-translate-settings" role="dialog" aria-modal="true" aria-labelledby="zadark-translate-settings-title" hidden>
      <div class="zadark-translate-settings__window">
        <header class="zadark-translate-settings__top">
          <h2 id="zadark-translate-settings-title">Dịch AI</h2>
          <button id="js-close-translate-settings" type="button" class="zadark-translate-settings__close" aria-label="Đóng">×</button>
        </header>
        <div id="js-ai-compare" class="zadark-ai-compare" hidden>
          <section class="zadark-ai-compare__box" role="dialog" aria-modal="true" aria-labelledby="zadark-ai-compare-title">
            <header class="zadark-ai-compare__top">
              <h3 id="zadark-ai-compare-title">So sánh các AI</h3>
              <button id="js-ai-compare-close" type="button" class="zadark-translate-settings__close" aria-label="Đóng bảng so sánh">×</button>
            </header>
            <div class="zadark-ai-compare__scroll">
              <table class="zadark-ai-compare__table">
                <colgroup><col class="zadark-ai-compare__col-model"><col><col><col class="zadark-ai-compare__col-cost"><col class="zadark-ai-compare__col-dot"></colgroup>
                <thead>
                  <tr><th scope="col">Model</th><th scope="col">Điểm /5</th><th scope="col">Tốc độ (giây)</th><th scope="col">Chi phí 1.000 tin (US$)</th><th scope="col"><span class="zadark-ai-compare__sr">Quyền riêng tư</span></th></tr>
                </thead>
                <tbody></tbody>
              </table>
            </div>
            <p class="zadark-ai-compare__method"></p>
            <p class="zadark-ai-compare__standin">* Cùng model, nhưng điểm đo qua nhà cung cấp khác.</p>
            <p class="zadark-ai-compare__standin zadark-ai-compare__estimated">~ Chi phí ước tính từ bảng giá, chưa đo thật.</p>
            <p class="zadark-ai-compare__foot">
              <span class="zadark-ai-compare__tested"></span>
              <a class="zadark-ai-link zadark-ai-compare__details" href="#" target="_blank" rel="noopener noreferrer">Xem chi tiết trên GitHub ↗</a>
            </p>
          </section>
        </div>
        <div class="zadark-translate-settings__body">
          <p id="js-ai-load-error" class="zadark-ai-message zadark-ai-message--error" hidden></p>
          <div class="zadark-ai-cards" role="tablist" aria-label="Cách dịch">
            <button type="button" role="tab" class="zadark-ai-card" data-translate-card="local">
              <b>Trên máy</b><span>Miễn phí, riêng tư</span><em class="zadark-ai-card__badge" hidden></em>
            </button>
            <button type="button" role="tab" class="zadark-ai-card" data-translate-card="signin">
              <b>Đăng nhập</b><span>ChatGPT, OpenRouter</span><em class="zadark-ai-card__badge" hidden></em>
            </button>
            <button type="button" role="tab" class="zadark-ai-card" data-translate-card="apikey">
              <b>API key</b><span>Claude, Gemini, Groq…</span><em class="zadark-ai-card__badge" hidden></em>
            </button>
          </div>
          <p id="js-ai-current" class="zadark-ai-current" aria-live="polite"></p>

          <section class="zadark-ai-panel" data-translate-panel="local" hidden>
            <h3 class="zadark-ai-heading">Model AI trên máy</h3>
            <p id="js-local-translate-status" class="zadark-translate-settings__status">Đang kiểm tra...</p>
            <div id="js-local-translate-models" class="zadark-translate-models" aria-live="polite"></div>
            <progress id="js-local-translate-progress" class="zadark-local-translate-progress" max="100" value="0" hidden></progress>
            <details id="js-ai-own" class="zadark-ai-fold">
              <summary><span>Dùng AI của bạn (Ollama, LM Studio)</span><span id="js-ai-own-state" class="zadark-ai-fold__state"></span></summary>
              <div id="js-ai-own-body" class="zadark-ai-fold__body"></div>
            </details>
          </section>
          <section id="js-ai-panel-signin" class="zadark-ai-panel" data-translate-panel="signin" hidden></section>
          <section id="js-ai-panel-apikey" class="zadark-ai-panel" data-translate-panel="apikey" hidden></section>

          <section class="zadark-ai-common">
            <label class="zadark-translate-settings__row">
              <span>Dịch sang</span>
              <select id="js-select-translate-target" class="zadark-select"></select>
            </label>
            <label class="zadark-translate-settings__row">
              <span>Giải thích thành ngữ, từ văn hoá (AI)</span>
              <span class="zadark-toggle">
                <input type="checkbox" id="js-switch-translate-footnotes">
                <span></span>
              </span>
            </label>
          </section>

          <details class="zadark-ai-fold zadark-ai-advanced">
            <summary><span>Nâng cao</span></summary>
            <div class="zadark-ai-fold__body">
              <h3 class="zadark-ai-heading">Tăng tốc phần cứng (AI trên máy)</h3>
              <label class="zadark-translate-settings__row">
                <span>Chế độ</span>
                <select id="js-select-local-translate-accelerator" class="zadark-select">
                  <option value="auto">Tự động (khuyên dùng)</option>
                  <option value="cpu">Chỉ dùng CPU</option>
                  <option value="cuda" hidden>Ưu tiên CUDA</option>
                  <option value="vulkan">Ưu tiên Vulkan</option>
                </select>
              </label>
              <p id="js-local-translate-runtime-status" class="zadark-translate-settings__status">Đang kiểm tra...</p>
              <div class="zadark-translate-runtime-actions">
                <button id="js-button-reprobe-local-translate" type="button">Kiểm tra lại</button>
                <button id="js-button-delete-local-translate-accelerator" type="button" class="btn-del" hidden>Xoá bộ tăng tốc</button>
              </div>
              <h3 class="zadark-ai-heading">Dữ liệu trên máy</h3>
              <div class="zadark-translate-settings__row">
                <span id="js-local-ocr-status">OCR ảnh: đang kiểm tra...</span>
                <button id="js-button-delete-local-ocr" type="button" class="btn-del" disabled>Xoá OCR</button>
              </div>
              <label class="zadark-translate-settings__row">
                <span>Thư mục model</span>
                <input id="js-input-local-translate-storage-path" class="zadark-input" placeholder="Mặc định">
              </label>
              <h3 class="zadark-ai-heading">AI đám mây</h3>
              <label class="zadark-translate-settings__row">
                <span>OpenRouter: chỉ dùng nơi không lưu tin nhắn (ZDR). Ít model hơn.</span>
                <span class="zadark-toggle">
                  <input type="checkbox" id="js-switch-openrouter-zdr">
                  <span></span>
                </span>
              </label>
              <div class="zadark-translate-settings__row">
                <span id="js-ai-test-result" class="zadark-ai-test-result" aria-live="polite">Thử một câu với AI đám mây đang dùng.</span>
                <button id="js-button-test-cloud-translate" type="button">Kiểm tra</button>
              </div>
            </div>
          </details>
        </div>
      </div>
    </div>
    <div id="js-local-translate-download-tip" class="zadark-download-tip" role="status" hidden>
      <span class="zadark-download-tip__text"></span>
      <progress max="100" value="0"></progress>
      <button type="button" class="zadark-download-tip__close" aria-label="Ẩn">×</button>
    </div>
  `
  const zadarkPopupHTML = `
    <div id="js-zadark-popup" class="zadark-popper">
      <div id="zadark-popup">
        <div id="js-zadark-popup__scrollable" class="zadark-popup__scrollable">
          ${popupHeaderHTML}
          ${popupMainHTML}
          ${popupFooterHTML}

          <button id="js-btn-scroll" data-tippy-content="Cuộn xuống">
            <svg xmlns="http://www.w3.org/2000/svg" height="1em" viewBox="0 0 448 512"><path d="M413.1 222.5l22.2 22.2c9.4 9.4 9.4 24.6 0 33.9L241 473c-9.4 9.4-24.6 9.4-33.9 0L12.7 278.6c-9.4-9.4-9.4-24.6 0-33.9l22.2-22.2c9.5-9.5 25-9.3 34.3.4L184 343.4V56c0-13.3 10.7-24 24-24h32c13.3 0 24 10.7 24 24v287.4l114.8-120.5c9.3-9.8 24.8-10 34.3-.4z" fill="currentColor" /></svg>
          </button>
        </div>
      </div>
    </div>
    ${translateSettingsDialogHTML}
  `

  const loadHotkeys = (isEnabled = true) => {
    if (!isEnabled) {
      hotkeys.unbind()
      return
    }

    hotkeys.filter = function (event) {
      const target = event.target || event.srcElement
      const tagName = target.tagName
      let flag = true // ignore: <input> and <textarea> when readOnly state is false, <select>

      if ((tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') && !target.readOnly) {
        flag = false
      }

      return flag
    }

    const keys = [
      // Mac
      'command+1',
      'command+2',
      'command+3',
      'command+7',
      'command+4',
      'command+5',
      'command+6',
      'command+8',
      'command+0',
      'command+9',
      'command+d',

      // Windows
      'ctrl+1',
      'ctrl+2',
      'ctrl+3',
      'ctrl+7',
      'ctrl+4',
      'ctrl+5',
      'ctrl+6',
      'ctrl+8',
      'ctrl+0',
      'ctrl+9',
      'ctrl+d'
    ].join(',')

    hotkeys(keys, function (event, handler) {
      event.preventDefault()

      const enabledHideLatestMessage = ZaDarkStorage.getEnabledHideLatestMessage()
      const enabledHideConvAvatar = ZaDarkStorage.getEnabledHideConvAvatar()
      const enabledHideConvName = ZaDarkStorage.getEnabledHideConvName()
      const enabledHideThreadChatMessage = ZaDarkStorage.getEnabledHideThreadChatMessage()
      const blockSettings = ZaDarkStorage.getBlockSettings()

      switch (handler.key) {
        // Hide latest message
        case 'command+1':
        case 'ctrl+1': {
          ZaDarkUtils.setSwitch(switchHideLatestMessageElName, !enabledHideLatestMessage)
          ZaDarkUtils.updateHideLatestMessage(!enabledHideLatestMessage)
          return
        }

        // Hide thread chat message
        case 'command+2':
        case 'ctrl+2': {
          ZaDarkUtils.setSwitch(switchHideThreadChatMessageElName, !enabledHideThreadChatMessage)
          ZaDarkUtils.updateHideThreadChatMessage(!enabledHideThreadChatMessage)
          return
        }

        // Hide conversation avatar
        case 'command+3':
        case 'ctrl+3': {
          ZaDarkUtils.setSwitch(switchHideConvAvatarElName, !enabledHideConvAvatar)
          ZaDarkUtils.updateHideConvAvatar(!enabledHideConvAvatar)
          return
        }

        // Hide conversation name
        case 'command+7':
        case 'ctrl+7': {
          ZaDarkUtils.setSwitch(switchHideConvNameElName, !enabledHideConvName)
          ZaDarkUtils.updateHideConvName(!enabledHideConvName)
          return
        }

        // Block typing
        case 'command+4':
        case 'ctrl+4': {
          ZaDarkUtils.setSwitch(switchBlockTypingElName, !blockSettings.block_typing)
          handleBlockSettingsChange('block_typing').bind($(switchBlockTypingElName))()
          return
        }

        // Block delivered
        case 'command+5':
        case 'ctrl+5': {
          ZaDarkUtils.setSwitch(switchBlockDeliveredElName, !blockSettings.block_delivered)
          handleBlockSettingsChange('block_delivered').bind($(switchBlockDeliveredElName))()
          return
        }

        // Block seen
        case 'command+6':
        case 'ctrl+6': {
          ZaDarkUtils.setSwitch(switchBlockSeenElName, !blockSettings.block_seen)
          handleBlockSettingsChange('block_seen').bind($(switchBlockSeenElName))()
          return
        }

        // Hide notification content
        case 'command+8':
        case 'ctrl+8': {
          const enabledHideNotificationContent = ZaDarkStorage.getEnabledHideNotificationContent()
          ZaDarkUtils.setSwitch(switchHideNotificationContentElName, !enabledHideNotificationContent)
          ZaDarkUtils.updateHideNotificationContent(!enabledHideNotificationContent)
          return
        }

        // Increase font size
        case 'command+0':
        case 'ctrl+0': {
          handleNextFontSize(1)
          return
        }

        // Decrease font size
        case 'command+9':
        case 'ctrl+9': {
          handleNextFontSize(-1)
          return
        }

        // Next theme
        case 'command+d':
        case 'ctrl+d': {
          handleNextTheme()
        }
      }
    })
  }

  const loadPopupState = () => {
    const theme = ZaDarkStorage.getTheme()
    setRadioInputTheme(theme)

    const fontFamily = ZaDarkStorage.getFontFamily()
    ZaDarkUtils.setSelect(inputFontFamilyElName, fontFamily)

    // Migration: Convert old fontSize values to new numeric values
    const fontSizeMigrationMap = {
      small: '13',
      medium: '16',
      big: '18',
      'very-big': '20'
    }

    let fontSize = ZaDarkStorage.getFontSize()
    if (fontSizeMigrationMap[fontSize]) {
      const migratedFontSize = fontSizeMigrationMap[fontSize]
      ZaDarkStorage.saveFontSize(migratedFontSize)
      ZaDarkUtils.setFontSizeAttr(migratedFontSize)
      fontSize = migratedFontSize
    }

    ZaDarkUtils.setSelect(selectFontSizeElName, fontSize)

    const enabledHideLatestMessage = ZaDarkStorage.getEnabledHideLatestMessage()
    ZaDarkUtils.setSwitch(switchHideLatestMessageElName, enabledHideLatestMessage)

    const enabledHideConvAvatar = ZaDarkStorage.getEnabledHideConvAvatar()
    ZaDarkUtils.setSwitch(switchHideConvAvatarElName, enabledHideConvAvatar)

    const enabledHideConvName = ZaDarkStorage.getEnabledHideConvName()
    ZaDarkUtils.setSwitch(switchHideConvNameElName, enabledHideConvName)

    const enabledHideThreadChatMessage = ZaDarkStorage.getEnabledHideThreadChatMessage()
    ZaDarkUtils.setSwitch(switchHideThreadChatMessageElName, enabledHideThreadChatMessage)

    // Load sub-settings
    const enabledShowMessageOnTextingInput = ZaDarkStorage.getEnabledShowMessageOnTextingInput()
    ZaDarkUtils.setSwitch(switchShowMsgOnTextingElName, enabledShowMessageOnTextingInput)

    const hideMessageTimeoutMs = ZaDarkStorage.getHideMessageTimeoutMs()
    ZaDarkUtils.setSelect(selectHideMsgTimeoutElName, hideMessageTimeoutMs)

    // Show/hide sub-settings based on parent state
    if (enabledHideThreadChatMessage) {
      $(subSettingsShowOnTextingElName).show()
      if (enabledShowMessageOnTextingInput) {
        $(subSettingsTimeoutElName).show()
      } else {
        $(subSettingsTimeoutElName).hide()
      }
    } else {
      $(subSettingsShowOnTextingElName).hide()
      $(subSettingsTimeoutElName).hide()
    }

    if (isSupportFeatureBlock) {
      const blockSettings = ZaDarkStorage.getBlockSettings()
      ZaDarkUtils.setSwitch(switchBlockTypingElName, blockSettings.block_typing)
      ZaDarkUtils.setSwitch(switchBlockDeliveredElName, blockSettings.block_delivered)
      ZaDarkUtils.setSwitch(switchBlockSeenElName, blockSettings.block_seen)
    } else {
      disableFeatureBlock()
    }

    const enabledHideNotificationContent = ZaDarkStorage.getEnabledHideNotificationContent()
    ZaDarkUtils.setSwitch(switchHideNotificationContentElName, enabledHideNotificationContent)

    const enabledHideNotificationSender = ZaDarkStorage.getEnabledHideNotificationSender()
    ZaDarkUtils.setSwitch(switchHideNotificationSenderElName, enabledHideNotificationSender)

    const useHotkeys = ZaDarkStorage.getUseHotkeys()
    ZaDarkUtils.setSwitch(switchUseHotkeysElName, useHotkeys)

    ZaDarkUtils.setSwitch(switchTranslateFootnotesElName, ZaDarkStorage.getTranslateFootnotes())
  }

  const loadHotkeysState = () => {
    const useHotkeys = ZaDarkStorage.getUseHotkeys()
    loadHotkeys(useHotkeys)
  }

  const loadKnownVersionState = (buttonEl) => {
    const knownVersion = ZaDarkStorage.getKnownVersion()
    const zadarkVersion = $('html').data('zadark-version')

    if (`${knownVersion}` !== `${zadarkVersion}`) {
      buttonEl.classList.add('zadark-known-version')
    }
  }

  const calcPopupScroll = () => {
    const $element = $(popupScrollableElName)
    const scrolledFromTop = $element.scrollTop()
    const scrollable = $element.prop('scrollHeight') > $element.innerHeight()

    if (!scrollable || scrolledFromTop >= 24) {
      $(btnScrollElName).fadeOut(150)
    } else {
      $(btnScrollElName).fadeIn(150)
    }
  }

  const loadPopupScrollEvent = () => {
    calcPopupScroll()

    $(popupScrollableElName).on('scroll', ZaDarkShared.debounce(calcPopupScroll, 150))
    $(window).on('resize', ZaDarkShared.debounce(calcPopupScroll, 250))

    $(btnScrollElName).on('click', (e) => {
      e.stopPropagation()
      e.preventDefault()
      $(popupScrollableElName).animate({ scrollTop: $(popupScrollableElName).height() }, 1000)
    })
  }

  const loadTranslate = () => {
    const translateTarget = ZaDarkStorage.getTranslateTarget()
    $(selectTranslateTargetElName).setLanguagesOptions(translateTarget)
    $(document).enableTranslateMessage(translateTarget)
  }

  let localTranslateStatusTimer = null

  const stopLocalTranslateStatusPolling = () => {
    if (!localTranslateStatusTimer) return
    clearTimeout(localTranslateStatusTimer)
    localTranslateStatusTimer = null
  }

  const loadLocalTranslateStatus = async () => {
    const $status = $(localTranslateStatusElName)
    const $progress = $(localTranslateProgressElName)
    const $pathInput = $(inputLocalTranslateStoragePathElName)
    const $sidebarProgress = $(localTranslateSidebarProgressElName)
    const $sidebarProgressFill = $(localTranslateSidebarProgressFillElName)
    const $runtimeStatus = $(localTranslateRuntimeStatusElName)
    const $deleteAccelerator = $(buttonDeleteLocalTranslateAcceleratorElName)
    stopLocalTranslateStatusPolling()

    try {
      const status = await getLocalTranslateStatus()
      const selected = status.selected
      const usedText = formatLocalTranslateBytes(selected.usedBytes || selected.estimatedBytes)
      const hardware = status.hardware || {}
      const backendNames = { mlx: 'MLX', metal: 'Metal', cuda: 'CUDA 12', vulkan: 'Vulkan', cpu: 'CPU' }
      const runtimeName = backendNames[selected.runtimeBackend] || selected.runtimeBackend || 'CPU'
      const gpuText = hardware.gpuNames && hardware.gpuNames.length ? ` · ${hardware.gpuNames.join(', ')}` : ''
      const acceleratorMode = ZaDarkStorage.getLocalTranslateAccelerator()

      if (selected.id !== ZaDarkStorage.getLocalTranslateVariant()) {
        ZaDarkStorage.saveLocalTranslateVariant(selected.id)
      }
      const accelerators = status.accelerators || []
      const $acceleratorSelect = $(selectLocalTranslateAcceleratorElName).val(acceleratorMode)
      ;['cuda', 'vulkan'].forEach((accelerator) => {
        const available = accelerators.includes(accelerator)
        $acceleratorSelect.find(`option[value="${accelerator}"]`)
          .prop('disabled', !available)
          .prop('hidden', !available)
      })

      $pathInput.attr('title', selected.storagePath)
      aiState.localStatus = status
      renderAiSummary()
      renderDownloadTip(selected)
      $progress.prop('hidden', true).val(0)
      $sidebarProgress.prop('hidden', true).attr('aria-valuenow', 0)
      $sidebarProgressFill.css('width', '0%')
      $runtimeStatus
        .text(selected.runtimeFallback
          ? `Đang dùng CPU dự phòng${gpuText}. Bộ tăng tốc không vượt qua kiểm tra.`
          : `Đang dùng ${runtimeName}${gpuText}.`)
        .attr('title', selected.runtimeCommand || selected.runtimeMessage || '')
      $deleteAccelerator
        .prop('hidden', !['cuda', 'vulkan'].includes(selected.accelerator) || !selected.acceleratorUsedBytes)
        .prop('disabled', selected.installing)

      if (selected.installing) {
        const progress = selected.installProgress || {}
        const percent = progress.percent || 0
        $status.text(`Model dịch: đang tải trong nền ${percent}%`)
        $status.attr('title', progress.file || selected.storagePath)
        $progress.prop('hidden', false).val(percent)
        $sidebarProgress
          .prop('hidden', false)
          .attr('aria-valuenow', percent)
          .attr('title', `Đang tải model dịch: ${percent}%`)
        $sidebarProgressFill.css('width', `${percent}%`)
        // Keeps polling while the download runs, even with the popup closed, so the download tip stays current.
        localTranslateStatusTimer = setTimeout(loadLocalTranslateStatus, 1000)
      } else if (selected.runtimeAvailable === false && selected.installed) {
        $status.text('Model dịch: đã tải, phần chạy model chưa sẵn sàng')
        $status.attr('title', selected.runtimeMessage)
      } else if (selected.installed) {
        $status.text(`Model dịch: đã tải ${usedText}`)
        $status.attr('title', selected.modelPath)
      } else {
        $status.text(`Model dịch: chưa tải (${formatLocalTranslateBytes(selected.downloadEstimatedBytes || selected.estimatedBytes)})`)
        $status.attr('title', selected.storagePath)
      }
    } catch (error) {
      $status.text('Model dịch: chưa sẵn sàng')
      $status.attr('title', error.message)
      $pathInput.attr('title', error.message)
      $progress.prop('hidden', true).val(0)
      $sidebarProgress.prop('hidden', true).attr('aria-valuenow', 0)
      $sidebarProgressFill.css('width', '0%')
      $(localTranslateModelsElName).empty().append(
        $('<div>').addClass('zadark-translate-model__error').text(error.message)
      )
      $runtimeStatus.text('Không thể kiểm tra bộ tăng tốc').attr('title', error.message)
      $deleteAccelerator.prop('hidden', true)
    }

    const $ocrStatus = $(localOcrStatusElName)
    const $ocrButton = $(buttonDeleteLocalOcrElName)
    try {
      const status = await getLocalOcrStatus()
      $ocrButton.prop('disabled', !status.installed || status.installing)
      if (status.installing) {
        const percent = status.installProgress ? status.installProgress.percent || 0 : 0
        $ocrStatus.text(`OCR ảnh: đang tải ${percent}%`)
      } else if (!status.runtimeAvailable) {
        $ocrStatus.text('OCR ảnh: runtime chưa sẵn sàng')
      } else if (status.installed) {
        $ocrStatus.text(`OCR ảnh: đã tải ${formatLocalTranslateBytes(status.usedBytes)}`)
      } else {
        $ocrStatus.text(`OCR ảnh: chưa tải (${formatLocalTranslateBytes(status.downloadEstimatedBytes)})`)
      }
      $ocrStatus.attr('title', status.dataPath || status.storagePath)
    } catch (error) {
      $ocrStatus.text('OCR ảnh: chưa sẵn sàng').attr('title', error.message)
      $ocrButton.prop('disabled', true)
    }
  }

  const loadLocalTranslateStoragePath = () => {
    $(inputLocalTranslateStoragePathElName).val(ZaDarkStorage.getLocalTranslateStoragePath())
  }

  const handleLocalTranslateStoragePathChange = async function () {
    const storagePath = $(this).val().trim()
    stopLocalTranslateStatusPolling()
    ZaDarkStorage.saveLocalTranslateStoragePath(storagePath)
    await loadLocalTranslateStatus()
  }

  const handleDeleteLocalTranslateModel = async function () {
    const $button = $(this)
    const variantId = $button.attr('data-variant-id')
    if (!variantId) return

    $button.prop('disabled', true).text('Đang xoá...')
    try {
      await deleteLocalTranslateModel(variantId)
      ZaDarkUtils.showToast('Đã xoá model dịch')
      await loadLocalTranslateStatus()
    } catch (error) {
      ZaDarkUtils.showToast(error.message, {
        className: 'toastify--error',
        duration: 3000
      })
      $button.prop('disabled', false)
    } finally {
      $button.text('Xoá')
    }
  }

  const handleLocalTranslateModelAction = async function () {
    const $button = $(this)
    const variantId = $button.attr('data-variant-id')
    const action = $button.attr('data-action')
    if (!variantId || !action) return

    $button.prop('disabled', true)
    try {
      ZaDarkStorage.saveLocalTranslateVariant(variantId)
      if (action === 'select' || !ZaDarkStorage.hasTranslateEngine()) ZaDarkStorage.saveTranslateEngine('local')
      await stopLocalTranslateRuntime()
      if (action === 'install') {
        const status = await getLocalTranslateStatus()
        await window.ZaDarkTranslateContext.showLocalTranslateSetup(status)
      }
      await loadLocalTranslateStatus()
    } catch (error) {
      ZaDarkUtils.showToast(error.message, { className: 'toastify--error', duration: 3000 })
      $button.prop('disabled', false)
    }
  }

  const handleDeleteLocalOcr = async function () {
    const $button = $(this)
    $button.prop('disabled', true).text('Đang xoá...')
    try {
      await deleteLocalOcr()
      ZaDarkUtils.showToast('Đã xoá OCR ảnh')
      await loadLocalTranslateStatus()
    } catch (error) {
      ZaDarkUtils.showToast(error.message, {
        className: 'toastify--error',
        duration: 3000
      })
      $button.prop('disabled', false)
    } finally {
      $button.text('Xoá OCR')
    }
  }

  const handleReprobeLocalTranslate = async function () {
    const $button = $(this).prop('disabled', true)
    try {
      await localTranslateRuntimeAction('/local-translate/reprobe')
      await loadLocalTranslateStatus()
    } catch (error) {
      ZaDarkUtils.showToast(error.message, { className: 'toastify--error', duration: 3000 })
    } finally {
      $button.prop('disabled', false)
    }
  }

  const handleDeleteLocalTranslateAccelerator = async function () {
    const $button = $(this).prop('disabled', true)
    try {
      await localTranslateRuntimeAction('/local-translate/delete-accelerator')
      ZaDarkUtils.showToast('Đã xoá bộ tăng tốc. ZaDark vẫn có thể dùng CPU.')
      await loadLocalTranslateStatus()
    } catch (error) {
      ZaDarkUtils.showToast(error.message, { className: 'toastify--error', duration: 3000 })
    } finally {
      $button.prop('disabled', false)
    }
  }

  const handleLocalTranslateAcceleratorChange = async function () {
    const $select = $(this).prop('disabled', true)
    ZaDarkStorage.saveLocalTranslateAccelerator($select.val())
    try {
      await stopLocalTranslateRuntime()
      await loadLocalTranslateStatus()
    } catch (error) {
      ZaDarkUtils.showToast(error.message, { className: 'toastify--error', duration: 3000 })
    } finally {
      $select.prop('disabled', false)
    }
  }

  const loadThreadChatBg = async () => {
    const settingKey = ZaDarkUtils.getThreadChatBgSettingKey()
    if (!settingKey) {
      ZaDarkUtils.showToast('Không thể tải hình nền vì không xác định được cuộc trò chuyện hiện tại', {
        className: 'toastify--error',
        duration: 3000
      })
      return
    }

    const styleElement = document.getElementById(settingKey)
    let hasImage = true

    if (!styleElement) {
      const imageBlob = await ZaDarkStorage.getThreadChatBg(settingKey)
      hasImage = !!imageBlob
      ZaDarkUtils.refreshThreadChatBg(imageBlob)
    }

    const className = 'zadark-input-file--loaded'
    if (hasImage) {
      $(inputThreadChatBgElName).addClass(className)
    } else {
      $(inputThreadChatBgElName).removeClass(className)
    }
  }

  const setZaDarkPopupVisible = (buttonEl, popupEl, visible = true) => {
    if (visible) {
      buttonEl.classList.add('selected')
      popupEl.setAttribute('data-visible', '')
    } else {
      buttonEl.classList.remove('selected')
      popupEl.removeAttribute('data-visible')
    }
  }

  const handleOpenZaDarkPopup = (buttonEl, popupEl) => {
    return () => {
      loadPopupState()
      loadLocalTranslateStatus()
      ZaDarkUtils.updateKnownVersionState(buttonEl)

      setZaDarkPopupVisible(buttonEl, popupEl, true)
      calcPopupScroll()
    }
  }

  const handleCloseZaDarkPopup = (buttonEl, popupEl) => {
    return (event) => {
      const isOpen = popupEl.getAttribute('data-visible') !== null
      const isClickOutside = isOpen && !popupEl.contains(event.target) && !buttonEl.contains(event.target)

      if (!isClickOutside) {
        return
      }

      setZaDarkPopupVisible(buttonEl, popupEl, false)
    }
  }

  const loadTippy = () => {
    tippy('[data-tippy-content]', {
      theme: 'zadark',
      allowHTML: true
    })

    tippy('#div_Main_TabZaDark', {
      theme: 'zadark',
      allowHTML: true,
      content: `Cài đặt ZaDark ${ZaDarkUtils.getZaDarkVersion()}`,
      placement: 'right'
    })

    tippy('#js-input-font-family', {
      theme: 'zadark',
      allowHTML: true,
      content: '<p>Nhập tên phông chữ từ <strong>Google Fonts</strong><br>(Lưu ý kí tự in hoa, khoảng cách).</p><p>Bỏ trống nếu dùng phông mặc định.</p><p>Nhấn <strong>Enter</strong> để áp dụng.</p>',
      trigger: 'focus'
    })

    tippy('#js-select-translate-target', {
      theme: 'zadark',
      allowHTML: true,
      content: 'Bạn muốn dịch sang ngôn ngữ nào?'
    })
  }

  const loadZaDarkPopup = () => {
    const [zaloTabsBottomEl] = document.querySelectorAll('.nav__tabs__bottom')

    if (!zaloTabsBottomEl) {
      return
    }

    zaloTabsBottomEl.insertAdjacentHTML('afterbegin', zadarkButtonHTML)

    const zaloAppBody = document.body
    zaloAppBody.insertAdjacentHTML('beforeend', zadarkPopupHTML)

    $(radioInputThemeElName).on('change', function () {
      const theme = $(this).val()
      ZaDarkUtils.updateTheme(theme)
    })

    $(inputFontFamilyElName).keypress(handleInputFontFamilyKeyPress)

    $(selectFontSizeElName).on('change', function () {
      const fontSize = $(this).val()
      ZaDarkUtils.updateFontSize(fontSize)
    })

    $(selectTranslateTargetElName).on('change', function () {
      const translateTarget = $(this).val()
      ZaDarkUtils.updateTranslateTarget(translateTarget)

      $(document).disableTranslateMessage()
      if (translateTarget !== 'none') {
        $(document).enableTranslateMessage(translateTarget)
      }
    })

    $(switchTranslateFootnotesElName).on('change', function () {
      ZaDarkStorage.saveTranslateFootnotes($(this).is(':checked'))
    })

    $(translateSettingsElName).on('click', '[data-translate-card]', function () {
      showAiView($(this).attr('data-translate-card'))
    })

    $(translateSettingsElName).on('change', '.js-ai-context', function () {
      const enabled = $(this).is(':checked')
      ZaDarkStorage.saveTranslateCloudContext(enabled)
      $(translateSettingsElName).find('.js-ai-context').prop('checked', enabled)
    })

    $('#js-switch-openrouter-zdr').on('change', async function () {
      const enabled = $(this).is(':checked')
      try {
        const json = await aiRequest('/cloud-translate/settings', { method: 'POST', body: { openrouterZdr: enabled } })
        if (aiState.status) aiState.status.settings = { ...aiState.status.settings, openrouterZdr: json.openrouterZdr }
        dropModelLists('openrouter-signin', '')
        dropModelLists('apikey', 'openrouter')
      } catch (error) {
        ZaDarkUtils.showToast(error.message, { className: 'toastify--error', duration: 4000 })
      }
      renderAiSettings()
    })

    $('#js-button-test-cloud-translate').on('click', function () {
      testActiveCloud($(this))
    })

    document.addEventListener('mousedown', (event) => {
      if (!$(event.target).closest('.zadark-ai-select').length) closeDropdowns()
    }, true)

    $(inputLocalTranslateStoragePathElName).on('blur', handleLocalTranslateStoragePathChange)
    $(inputLocalTranslateStoragePathElName).on('keypress', function (event) {
      const isEnter = Number(event.keyCode ? event.keyCode : event.which) - 1 === 12
      if (isEnter) this.blur()
    })

    $(localTranslateModelsElName).on('click', '[data-action="install"],[data-action="select"]', handleLocalTranslateModelAction)
    $(localTranslateModelsElName).on('click', buttonDeleteLocalTranslateModelElName, handleDeleteLocalTranslateModel)
    $(buttonReprobeLocalTranslateElName).on('click', handleReprobeLocalTranslate)
    $(buttonDeleteLocalTranslateAcceleratorElName).on('click', handleDeleteLocalTranslateAccelerator)
    $(selectLocalTranslateAcceleratorElName).on('change', handleLocalTranslateAcceleratorChange)
    $(buttonDeleteLocalOcrElName).on('click', handleDeleteLocalOcr)

    $(inputThreadChatBgElName).on('click', function (e) {
      const convId = ZaDarkUtils.getCurrentConvId()
      if (convId) return

      e.preventDefault()
      ZaDarkUtils.showToast('Chọn một cuộc trò chuyện để đặt hình nền')
    })

    $(inputThreadChatBgElName).on('change', function () {
      const file = this.files[0]

      if (!file) {
        return
      }

      if (file.size > 4 * 1024 * 1024) {
        ZaDarkUtils.showToast('Dung lượng ảnh tối đa là 4MB', {
          className: 'toastify--error',
          duration: 3000
        })
        return
      }

      try {
        ZaDarkUtils.updateThreadChatBg(file)
        $(this).addClass('zadark-input-file--loaded')
      } catch (error) {
        ZaDarkUtils.showToast(`Lỗi khi tải ảnh: ${error.message}`)
      }
    })

    $(buttonDelThreadChatBgElName).on('click', function () {
      ZaDarkUtils.updateThreadChatBg('')
      $(inputThreadChatBgElName).removeClass('zadark-input-file--loaded')
    })

    $(switchHideLatestMessageElName).on('change', function () {
      const isEnabled = $(this).is(':checked')
      ZaDarkUtils.updateHideLatestMessage(isEnabled)
    })

    $(switchHideConvAvatarElName).on('change', function () {
      const isEnabled = $(this).is(':checked')
      ZaDarkUtils.updateHideConvAvatar(isEnabled)
    })

    $(switchHideConvNameElName).on('change', function () {
      const isEnabled = $(this).is(':checked')
      ZaDarkUtils.updateHideConvName(isEnabled)
    })

    $(switchHideThreadChatMessageElName).on('change', function () {
      const isEnabled = $(this).is(':checked')
      ZaDarkUtils.updateHideThreadChatMessage(isEnabled)
    })

    $(switchShowMsgOnTextingElName).on('change', function () {
      const isEnabled = $(this).is(':checked')
      ZaDarkUtils.updateShowMessageOnTextingInput(isEnabled)
    })

    $(selectHideMsgTimeoutElName).on('change', function () {
      const timeoutMs = parseInt($(this).val(), 10)
      ZaDarkUtils.updateHideMessageTimeoutMs(timeoutMs)
    })

    $(switchBlockTypingElName).on('change', handleBlockSettingsChange('block_typing'))
    $(switchBlockSeenElName).on('change', handleBlockSettingsChange('block_seen'))
    $(switchBlockDeliveredElName).on('change', handleBlockSettingsChange('block_delivered'))

    $(switchHideNotificationContentElName).on('change', function () {
      const isEnabled = $(this).is(':checked')
      ZaDarkUtils.updateHideNotificationContent(isEnabled)
    })

    $(switchHideNotificationSenderElName).on('change', function () {
      const isEnabled = $(this).is(':checked')
      ZaDarkUtils.updateHideNotificationSender(isEnabled)
    })

    $(switchUseHotkeysElName).on('change', function () {
      const isEnabled = $(this).is(':checked')
      ZaDarkUtils.updateUseHotkeys(isEnabled)
      loadHotkeys(isEnabled)
    })

    $(btnOpenDevToolsElName).on('click', function () {
      ZaDarkUtils.openDevTools()
    })

    $(btnViewLogsElName).on('click', function () {
      ZaDarkUtils.viewLogs()
    })

    $(btnExportLogsElName).on('click', function () {
      ZaDarkUtils.exportLogsToFile()
    })

    $(btnClearLogsElName).on('click', function () {
      ZaDarkUtils.clearLogs()
    })

    const popupEl = document.querySelector('#js-zadark-popup')
    const buttonEl = document.getElementById('div_Main_TabZaDark')
    const translateSettingsEl = document.getElementById('zadark-translate-settings')
    const closeTranslateSettings = () => {
      closeDropdowns()
      closeComparison()
      translateSettingsEl.hidden = true
    }
    const openTranslateSettings = (view) => {
      setZaDarkPopupVisible(buttonEl, popupEl, false)
      aiState.view = view || ''
      translateSettingsEl.hidden = false
      document.getElementById('js-close-translate-settings').focus()
      loadLocalTranslateStatus()
      loadAiSettings()
    }

    $('#js-open-translate-settings').on('click', () => openTranslateSettings())
    // In-chat errors and the first-run picker open settings on one card (zadark-translate.js).
    document.addEventListener('@ZaDark:OPEN_TRANSLATE_SETTINGS', (event) => {
      openTranslateSettings(event.detail && event.detail.view)
    })
    $('#js-close-translate-settings').on('click', closeTranslateSettings)
    $(translateSettingsEl).on('click', function (event) {
      if (event.target === this) closeTranslateSettings()
    })
    $('#js-ai-compare-close').on('click', closeComparison)
    $('#js-ai-compare').on('click', function (event) {
      if (event.target === this) closeComparison()
    })
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || translateSettingsEl.hidden) return
      if ($(translateSettingsEl).find('.zadark-ai-select__list:not([hidden])').length) return closeDropdowns()
      if (aiState.compareOpen) return closeComparison()
      closeTranslateSettings()
    })
    $(localTranslateDownloadTipElName).on('click', '.zadark-download-tip__close', () => {
      downloadTipDismissed = true
      $(localTranslateDownloadTipElName).prop('hidden', true)
    })

    buttonEl.addEventListener('click', handleOpenZaDarkPopup(buttonEl, popupEl))

    const closeEventNames = ['click', 'contextmenu']
    closeEventNames.forEach((eventName) => {
      window.addEventListener(
        eventName,
        handleCloseZaDarkPopup(buttonEl, popupEl),
        true
      )
    })

    loadPopupState()
    loadHotkeysState()
    loadKnownVersionState(buttonEl)
    loadPopupScrollEvent()
    loadTranslate()
    loadLocalTranslateStoragePath()
    loadLocalTranslateStatus()
    document.addEventListener('@ZaDark:LOCAL_TRANSLATE_INSTALLING', () => {
      $(localTranslateSidebarProgressElName).prop('hidden', false)
      setTimeout(loadLocalTranslateStatus, 250)
    })
    loadTippy()

    ZaDarkUtils.migrateData()

    $('[data-zdk-intro]').on('click', function (e) {
      e.preventDefault()
      e.stopPropagation()

      const introId = $(this).data('zdk-intro')
      const isInThreadChat = $('#chatViewContainer').length > 0

      const REQUIRED_IN_THREAD_CHAT = [
        'hideThreadChatMessage'
      ]

      if (REQUIRED_IN_THREAD_CHAT.includes(introId) && !isInThreadChat) {
        ZaDarkUtils.showToast('Chọn một cuộc trò chuyện để xem hướng dẫn')
        return
      }

      setZaDarkPopupVisible(buttonEl, popupEl, false)

      const introOptions = {
        onExit: () => setZaDarkPopupVisible(buttonEl, popupEl, true),
        onComplete: () => setZaDarkPopupVisible(buttonEl, popupEl, true)
      }

      if (introId === 'hideThreadChatMessage') {
        ZaDarkUtils.showIntroHideThreadChatMessage(introOptions)
      }
    })

    document.addEventListener('@ZaDark:CONV_ID_CHANGE', function () {
      loadThreadChatBg()

      // Note: Typing detection uses delegated events on document, so it automatically
      // works for new conversations without re-initialization. The input selectors
      // will match the new chat interface's input elements.
      // No need to re-initialize here - this was causing performance issues.
    })

    // Note: Initial typing detection is now handled in initPageSettings()
  }

  // Initialize logging
  ZaDarkLogger.info('ZaDark PC loaded', {
    version: ZaDarkUtils.getZaDarkVersion(),
    userAgent: navigator.userAgent,
    location: window.location.href
  })

  const observer = new MutationObserver((mutationsList) => {
    mutationsList.forEach((mutation) => {
      mutation.addedNodes.forEach((addedNode) => {
        if (addedNode.id === 'app-page') {
          loadZaDarkPopup()
          observer.disconnect()
        }
      })
    })
  })

  observer.observe(document.querySelector('#app'), { subtree: false, childList: true })
})()
