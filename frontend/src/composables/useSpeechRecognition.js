import { ref, onUnmounted } from 'vue'

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

/**
 * 基于 Web Speech API 的语音识别
 * 支持麦克风控制、实时转写、交互状态
 */
export function useSpeechRecognition(options = {}) {
  const isSupported = !!SpeechRecognition
  const isListening = ref(false)
  const interimText = ref('')
  const error = ref(null)

  let recognition = null

  const defaultOptions = {
    lang: 'zh-CN',
    continuous: true,
    interimResults: true,
    ...options
  }

  const start = (onFinalText) => {
    if (!isSupported) {
      error.value = '当前浏览器不支持语音识别，请使用 Chrome 或 Edge'
      return
    }
    if (isListening.value) return

    error.value = null
    interimText.value = ''
    recognition = new SpeechRecognition()
    recognition.continuous = defaultOptions.continuous
    recognition.interimResults = defaultOptions.interimResults
    recognition.lang = defaultOptions.lang

    recognition.onstart = () => {
      isListening.value = true
    }

    recognition.onresult = (event) => {
      let final = ''
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) {
          final += transcript
        } else {
          interim += transcript
        }
      }
      if (final && typeof onFinalText === 'function') {
        onFinalText(final)
      }
      interimText.value = interim
    }

    recognition.onend = () => {
      isListening.value = false
      interimText.value = ''
    }

    recognition.onerror = (e) => {
      isListening.value = false
      interimText.value = ''
      if (e.error === 'not-allowed') {
        error.value = '请允许使用麦克风'
      } else {
        error.value = e.error || '识别出错'
      }
    }

    try {
      recognition.start()
    } catch (e) {
      error.value = e.message || '无法启动语音识别'
    }
  }

  const stop = () => {
    if (recognition && isListening.value) {
      recognition.stop()
    }
  }

  onUnmounted(() => {
    stop()
  })

  return {
    isSupported,
    isListening,
    interimText,
    error,
    start,
    stop
  }
}
