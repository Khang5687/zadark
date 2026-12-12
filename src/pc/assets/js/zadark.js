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
  const translateFootnotesSettingElName = '#js-translate-footnotes-setting'
  const translateEngineElName = '[data-translate-engine]'
  const localTranslateSettingsElName = '#js-local-translate-settings'
  const cloudTranslateSettingsElName = '#js-cloud-translate-settings'
  const cloudProviderElName = '#js-cloud-translate-provider'
  const cloudModelElName = '#js-cloud-translate-model'
  const cloudBaseUrlElName = '#js-cloud-translate-base-url'
  const cloudBaseUrlRowElName = '#js-cloud-translate-base-url-row'
  const cloudApiKeyElName = '#js-cloud-translate-api-key'
  const cloudStatusElName = '#js-cloud-translate-status'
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

  const renderLocalTranslateModels = (status) => {
    const $models = $(localTranslateModelsElName).empty()
    ;(status.variants || []).forEach((variant) => {
      const selected = variant.id === status.selected.id
      const is12b = String(variant.model || '').includes('12b')
      const $row = $('<div>')
        .addClass('zadark-translate-model')
        .toggleClass('zadark-translate-model--selected', selected)
      const $copy = $('<div>').addClass('zadark-translate-model__copy')
      const $title = $('<div>').addClass('zadark-translate-model__title').text(localModelName(variant))
      $title.append($('<span>')
        .addClass('zadark-translate-model__badge')
        .text(is12b ? 'Chất lượng cao' : 'Mặc định'))
      const $meta = $('<div>')
        .addClass('zadark-translate-model__meta')
        .text(`${formatLocalTranslateBytes(variant.downloadEstimatedBytes || variant.estimatedBytes)} · ${localModelCapability(variant)}`)
      $copy.append($title, $meta)

      const $actions = $('<div>').addClass('zadark-translate-model__actions')
      const $primary = $('<button>')
        .attr('type', 'button')
        .addClass('zadark-translate-model__button')
        .attr('data-variant-id', variant.id)

      if (variant.installing) {
        $primary.prop('disabled', true).text(`${variant.installProgress ? variant.installProgress.percent || 0 : 0}%`)
      } else if (selected && variant.installed) {
        $primary.prop('disabled', true).text('Đang dùng')
      } else if (variant.installed) {
        $primary.attr('data-action', 'select').text('Sử dụng')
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

  let cloudProviders = []

  const cloudTranslateRequest = async (pathname, options = {}) => {
    const res = await localTranslateFetch(`${getLocalTranslateApiUrl()}${pathname}`, options)
    const json = await res.json()
    if (!res.ok) throw new Error(json.message || 'Không thể kết nối dịch vụ dịch')
    return json
  }

  const renderCloudTranslateConfig = (config) => {
    cloudProviders = config.providers || cloudProviders
    const $provider = $(cloudProviderElName).empty()
    cloudProviders.forEach((provider) => $provider.append($('<option>').val(provider.id).text(provider.name)))
    $provider.val(config.provider)
    $(cloudModelElName).val(config.model || '')
    $(cloudBaseUrlElName).val(config.provider === 'custom' ? config.baseUrl || '' : '')
    $(cloudBaseUrlRowElName).prop('hidden', config.provider !== 'custom')
    $(cloudApiKeyElName).val('').attr('placeholder', config.hasApiKey ? 'Đã lưu an toàn' : 'Nhập API key')
    $(cloudStatusElName).text(config.hasApiKey ? 'API key đã được lưu an toàn trên máy.' : 'Chưa lưu API key.')
  }

  const loadCloudTranslateConfig = async () => {
    try {
      renderCloudTranslateConfig(await cloudTranslateRequest('/cloud-translate/config'))
    } catch (error) {
      $(cloudStatusElName).text(error.message)
    }
  }

  const cloudConfigPayload = () => ({
    provider: $(cloudProviderElName).val(),
    model: $(cloudModelElName).val().trim(),
    baseUrl: $(cloudBaseUrlElName).val().trim(),
    ...($(cloudApiKeyElName).val().trim() ? { apiKey: $(cloudApiKeyElName).val().trim() } : {})
  })

  const saveCloudTranslateConfig = async () => {
    const config = await cloudTranslateRequest('/cloud-translate/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cloudConfigPayload())
    })
    renderCloudTranslateConfig(config)
    return config
  }

  const setTranslateEngineUI = (engine) => {
    const cloud = engine === 'cloud'
    $(translateEngineElName).removeClass('selected').filter(`[data-translate-engine="${cloud ? 'cloud' : 'local'}"]`).addClass('selected')
    $(localTranslateSettingsElName).prop('hidden', cloud)
    $(cloudTranslateSettingsElName).prop('hidden', !cloud)
    $(translateFootnotesSettingElName).prop('hidden', cloud)
    $(switchTranslateFootnotesElName).prop('disabled', cloud)
    $('#js-translate-settings-heading').text(cloud ? 'API đám mây' : 'Dịch trên máy')
    $('#js-translate-settings-description').text(cloud
      ? 'Dùng API khi máy không phù hợp để chạy model cục bộ.'
      : 'Riêng tư và miễn phí. Tin nhắn được xử lý trên máy tính này.')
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

      <div class="zadark-panel">
        <div class="zadark-panel__body">
          <div style="padding: 8px 0;">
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
        </div>
      </div>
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
        <aside class="zadark-translate-settings__sidebar">
          <h2 id="zadark-translate-settings-title">Dịch AI</h2>
          <button type="button" data-translate-engine="local">Trên máy</button>
          <button type="button" data-translate-engine="cloud">API đám mây</button>
        </aside>
        <main class="zadark-translate-settings__main">
          <button id="js-close-translate-settings" type="button" class="zadark-translate-settings__close" aria-label="Đóng">×</button>
          <header class="zadark-translate-settings__header">
            <h2 id="js-translate-settings-heading">Dịch trên máy</h2>
            <p id="js-translate-settings-description"></p>
          </header>

          <section class="zadark-translate-settings__section">
            <label class="zadark-translate-settings__row">
              <span>Ngôn ngữ đích</span>
              <select id="js-select-translate-target" class="zadark-select"></select>
            </label>
            <div id="js-translate-footnotes-setting" class="zadark-translate-settings__row">
              <span>Ghi chú ngữ cảnh do AI tạo</span>
              <label class="zadark-toggle">
                <input type="checkbox" id="js-switch-translate-footnotes">
                <span></span>
              </label>
            </div>
          </section>

          <div id="js-local-translate-settings">
            <section class="zadark-translate-settings__section">
              <h3>Model trên máy</h3>
              <p id="js-local-translate-status" class="zadark-translate-settings__status">Đang kiểm tra...</p>
              <div id="js-local-translate-models" class="zadark-translate-models" aria-live="polite"></div>
              <progress id="js-local-translate-progress" class="zadark-local-translate-progress" max="100" value="0" hidden></progress>
            </section>
            <section class="zadark-translate-settings__section">
              <h3>Tăng tốc phần cứng</h3>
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
            </section>
            <section class="zadark-translate-settings__section">
              <h3>Dữ liệu bổ sung</h3>
              <div class="zadark-translate-settings__row">
                <span id="js-local-ocr-status">OCR ảnh: đang kiểm tra...</span>
                <button id="js-button-delete-local-ocr" type="button" class="btn-del" disabled>Xoá OCR</button>
              </div>
              <label class="zadark-translate-settings__row">
                <span>Thư mục model</span>
                <input id="js-input-local-translate-storage-path" class="zadark-input" placeholder="Mặc định">
              </label>
            </section>
          </div>

          <div id="js-cloud-translate-settings" hidden>
            <section class="zadark-translate-settings__section zadark-cloud-translate">
              <p class="zadark-cloud-translate__notice">Tin nhắn và ngữ cảnh gần đây sẽ được gửi đến nhà cung cấp bạn chọn. Nhà cung cấp có thể tính phí.</p>
              <label class="zadark-cloud-translate__field"><span>Nhà cung cấp</span><select id="js-cloud-translate-provider" class="zadark-select"></select></label>
              <label class="zadark-cloud-translate__field"><span>Model</span><input id="js-cloud-translate-model" class="zadark-input" autocomplete="off"></label>
              <label id="js-cloud-translate-base-url-row" class="zadark-cloud-translate__field" hidden><span>Địa chỉ API</span><input id="js-cloud-translate-base-url" class="zadark-input" type="url" placeholder="https://example.com/v1" autocomplete="off"></label>
              <label class="zadark-cloud-translate__field"><span>API key</span><input id="js-cloud-translate-api-key" class="zadark-input" type="password" autocomplete="new-password"></label>
              <div class="zadark-cloud-translate__actions">
                <button id="js-save-cloud-translate" type="button">Lưu</button>
                <button id="js-test-cloud-translate" type="button">Kiểm tra kết nối</button>
                <button id="js-delete-cloud-translate" type="button" class="btn-del">Xoá thông tin</button>
              </div>
              <div id="js-cloud-translate-status" class="zadark-cloud-translate__status" aria-live="polite"></div>
            </section>
          </div>
        </main>
      </div>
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
      renderLocalTranslateModels(status)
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
        localTranslateStatusTimer = setTimeout(loadLocalTranslateStatus, 1000)
      } else if (selected.runtimeAvailable === false) {
        $status.text('Model dịch: runtime chưa sẵn sàng')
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
      stopLocalTranslateStatusPolling()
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

    $(translateEngineElName).on('click', function () {
      const engine = $(this).attr('data-translate-engine')
      ZaDarkStorage.saveTranslateEngine(engine)
      setTranslateEngineUI(engine)
      if (engine === 'cloud') loadCloudTranslateConfig()
    })

    $(cloudProviderElName).on('change', function () {
      const provider = cloudProviders.find((item) => item.id === $(this).val())
      $(cloudBaseUrlRowElName).prop('hidden', !provider || provider.id !== 'custom')
      if (provider && provider.defaultModel) $(cloudModelElName).val(provider.defaultModel)
      $(cloudApiKeyElName).val('').attr('placeholder', 'Nhập API key')
      $(cloudStatusElName).text('Nhấn Lưu để áp dụng nhà cung cấp này.')
    })

    $('#js-save-cloud-translate').on('click', async function () {
      const $button = $(this).prop('disabled', true)
      try {
        await saveCloudTranslateConfig()
        ZaDarkUtils.showToast('Đã lưu dịch vụ dịch')
      } catch (error) {
        $(cloudStatusElName).text(error.message)
      } finally {
        $button.prop('disabled', false)
      }
    })

    $('#js-test-cloud-translate').on('click', async function () {
      const $button = $(this).prop('disabled', true)
      $(cloudStatusElName).text('Đang kiểm tra kết nối...')
      try {
        await saveCloudTranslateConfig()
        const result = await cloudTranslateRequest('/cloud-translate/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}'
        })
        $(cloudStatusElName).text(`Kết nối thành công (${result.latencyMs} ms).`)
      } catch (error) {
        $(cloudStatusElName).text(error.message)
      } finally {
        $button.prop('disabled', false)
      }
    })

    $('#js-delete-cloud-translate').on('click', async function () {
      const $button = $(this).prop('disabled', true)
      try {
        const config = await cloudTranslateRequest('/cloud-translate/config', { method: 'DELETE' })
        renderCloudTranslateConfig(config)
        ZaDarkUtils.showToast('Đã xoá thông tin API')
      } catch (error) {
        $(cloudStatusElName).text(error.message)
      } finally {
        $button.prop('disabled', false)
      }
    })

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
      translateSettingsEl.hidden = true
      stopLocalTranslateStatusPolling()
    }

    $('#js-open-translate-settings').on('click', () => {
      setZaDarkPopupVisible(buttonEl, popupEl, false)
      translateSettingsEl.hidden = false
      document.getElementById('js-close-translate-settings').focus()
      loadLocalTranslateStatus()
      loadCloudTranslateConfig()
    })
    $('#js-close-translate-settings').on('click', closeTranslateSettings)
    $(translateSettingsEl).on('click', function (event) {
      if (event.target === this) closeTranslateSettings()
    })
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !translateSettingsEl.hidden) closeTranslateSettings()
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
    setTranslateEngineUI(ZaDarkStorage.getTranslateEngine())
    loadLocalTranslateStoragePath()
    loadLocalTranslateStatus()
    loadCloudTranslateConfig()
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
