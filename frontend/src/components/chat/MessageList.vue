<script setup>
import { ref, watch, nextTick } from 'vue'

const props = defineProps({
  /** 消息列表，每项含 role('user'|'assistant'|'system'), content, 可选 id/timestamp */
  messages: {
    type: Array,
    default: () => []
  },
  /** 是否显示“正在思考”打字指示器 */
  showTyping: {
    type: Boolean,
    default: false
  }
})

const scrollContainer = ref(null)

function scrollToBottom() {
  nextTick(() => {
    if (scrollContainer.value) {
      scrollContainer.value.scrollTop = scrollContainer.value.scrollHeight
    }
  })
}

// 消息或打字状态变化时自动滚动到底部
watch(
  () => [props.messages, props.showTyping],
  () => scrollToBottom(),
  { deep: true }
)

defineExpose({ scrollToBottom })
</script>

<template>
  <div ref="scrollContainer" class="message-list">
    <div
      v-for="(message, index) in messages"
      :key="message.id ?? index"
      :class="[
        'message-item',
        message.role === 'assistant' ? 'ai-message' : 'user-message',
        message.role === 'system' ? 'system-message' : ''
      ]"
    >
      <div class="message-content">{{ message.content }}</div>
    </div>

    <div v-if="showTyping" class="message-item ai-message">
      <div class="message-content generating">
        <div class="typing-indicator">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
        <span class="typing-text">正在思考...</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.message-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 24px;
  background-color: #fafafa;
  width: 100%;
  box-sizing: border-box;
}

.message-item {
  margin-bottom: 20px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  animation: fadeIn 0.3s ease-in;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.generating {
  display: flex;
  align-items: center;
  gap: 12px;
}

.typing-indicator {
  display: flex;
  gap: 4px;
  padding-top: 2px;
}

.typing-dot {
  width: 8px;
  height: 8px;
  background-color: #0284c7;
  border-radius: 50%;
  animation: typing 1.4s infinite ease-in-out;
}

.typing-dot:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-dot:nth-child(3) {
  animation-delay: 0.4s;
}

.typing-text {
  color: #666;
  font-style: italic;
}

@keyframes typing {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.5;
  }
  30% {
    transform: translateY(-10px);
    opacity: 1;
  }
}

.ai-message {
  justify-content: flex-start;
}

.user-message {
  justify-content: flex-end;
}

.system-message {
  justify-content: center;
}

.message-content {
  max-width: 70%;
  padding: 14px 18px;
  border-radius: 18px;
  font-size: 16px;
  line-height: 1.6;
  word-wrap: break-word;
  font-weight: 400;
}

.ai-message .message-content {
  background-color: #fff;
  border: 1px solid #e8e8e8;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  color: #1f2937;
  font-weight: 500;
}

.user-message .message-content {
  background-color: #0284c7;
  color: white;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}

.system-message .message-content {
  background-color: #f3f4f6;
  color: #6b7280;
  font-size: 14px;
}
</style>
