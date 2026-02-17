<script setup>
import { watch } from 'vue'
import { useSpeechRecognition } from '../../composables/useSpeechRecognition'

const props = defineProps({
  disabled: {
    type: Boolean,
    default: false
  },
  /** 是否显示“正在聆听”状态条 */
  showFeedback: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['start', 'stop', 'transcript', 'error', 'state-change'])

const {
  isSupported,
  isListening,
  interimText,
  error: speechError,
  start,
  stop
} = useSpeechRecognition()

function toggle() {
  if (props.disabled) return
  if (!isSupported) {
    emit('error', '当前浏览器不支持语音识别，请使用 Chrome 或 Edge')
    return
  }
  if (isListening.value) {
    stop()
    emit('stop')
  } else {
    start(onTranscript)
    emit('start')
  }
}

function onTranscript(text) {
  emit('transcript', text)
}

// 状态变化时上报，便于父组件同步（如显示 footer）
watch(
  [isListening, interimText, speechError],
  () => {
    emit('state-change', {
      isListening: isListening.value,
      interimText: interimText.value,
      error: speechError.value
    })
  },
  { deep: true }
)

watch(speechError, (err) => {
  if (err) emit('error', err)
})

defineExpose({
  isSupported,
  isListening,
  interimText,
  start,
  stop
})
</script>

<template>
  <div class="voice-recorder">
    <button
      type="button"
      class="action-btn voice-btn"
      :class="{ active: isListening }"
      :disabled="disabled || !isSupported"
      :title="isListening ? '点击停止' : '语音输入'"
      @click="toggle"
    >
      <svg class="mic-icon" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
      </svg>
    </button>
    <div v-if="showFeedback && isListening" class="voice-feedback">
      <span class="voice-dot"></span>
      正在聆听… {{ interimText }}
    </div>
  </div>
</template>

<style scoped>
.voice-recorder {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: background 0.2s, opacity 0.2s, transform 0.15s;
}

.action-btn:hover:not(:disabled) {
  transform: scale(1.05);
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.voice-btn {
  background: #f3f4f6;
  color: #6b7280;
}

.voice-btn:hover:not(:disabled) {
  background: #e5e7eb;
  color: #0284c7;
}

.voice-btn.active {
  background: #0284c7;
  color: #fff;
  animation: voice-pulse 1.2s ease-in-out infinite;
}

.mic-icon {
  width: 22px;
  height: 22px;
}

@keyframes voice-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.voice-feedback {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  font-size: 14px;
  color: #666;
  background: #f5f5f5;
  border-radius: 8px;
  width: 100%;
  box-sizing: border-box;
}

.voice-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #0284c7;
  animation: voice-dot 1s ease-in-out infinite;
}

@keyframes voice-dot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(1.2); }
}
</style>
