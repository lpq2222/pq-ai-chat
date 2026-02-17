<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import MessageList from '../components/chat/MessageList.vue'
import ChatBox from '../components/chat/ChatBox.vue'
import VoiceRecorder from '../components/chat/VoiceRecorder.vue'

// 对话消息列表
const messages = ref([
  {
    id: 1,
    role: 'assistant',
    content: '你好！我是你的AI助手，有什么可以帮助你的吗？',
    timestamp: new Date().toLocaleString()
  }
])

// 输入框内容（ChatBox v-model）
const inputMessage = ref('')
const hasInput = computed(() => inputMessage.value.trim().length > 0)

// 语音状态（由 VoiceRecorder 上报，用于动态按钮与 footer 展示）
const voiceState = ref({ isListening: false, interimText: '', error: null })

// 是否正在生成回复
const isGenerating = ref(false)

// 语音转写结果追加到输入框
function onTranscript(text) {
  inputMessage.value = (inputMessage.value + text).trim()
}
function onVoiceError(err) {
  if (err) ElMessage.warning(err)
}

// 发送消息（ChatBox 只负责触发，业务逻辑在页面层）
async function sendMessage() {
  if (!inputMessage.value.trim() || isGenerating.value) return

  const userMessage = {
    id: Date.now(),
    role: 'user',
    content: inputMessage.value.trim(),
    timestamp: new Date().toLocaleString()
  }
  messages.value.push(userMessage)
  inputMessage.value = ''
  isGenerating.value = true

  try {
    const apiMessages = messages.value.map(msg => ({ role: msg.role, content: msg.content }))
    const response = await fetch('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: apiMessages })
    })
    if (!response.ok) throw new Error('API请求失败')

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    const aiReplyIndex = messages.value.length
    messages.value.push({
      id: Date.now() + 1,
      role: 'assistant',
      content: '',
      timestamp: new Date().toLocaleString()
    })

    let buffer = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        const data = line.slice(6).trim()
        if (data === '[DONE]') continue
        try {
          const json = JSON.parse(data)
          if (json.error) throw new Error(json.error)
          const content = json.choices?.[0]?.delta?.content || ''
          if (content) messages.value[aiReplyIndex].content += content
        } catch (_) {}
      }
    }
  } catch (error) {
    console.error(error)
    ElMessage.error('获取AI回复失败，请稍后重试')
  } finally {
    isGenerating.value = false
  }
}
</script>

<template>
  <div class="chat-container">
    <MessageList :messages="messages" :show-typing="isGenerating" />

    <div class="input-area">
      <ChatBox
        v-model="inputMessage"
        :disabled="isGenerating"
        :loading="isGenerating"
        placeholder="请输入消息..."
        @submit="sendMessage"
      >
        <template #action>
          <button
            v-if="hasInput && !voiceState.isListening"
            type="button"
            class="action-btn send-btn"
            :disabled="isGenerating"
            title="发送"
            @click="sendMessage"
          >
            <svg class="send-icon" viewBox="0 0 24 24" fill="currentColor">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
            </svg>
          </button>
          <VoiceRecorder
            v-else
            :disabled="isGenerating"
            :show-feedback="false"
            @transcript="onTranscript"
            @state-change="voiceState = $event"
            @error="onVoiceError"
          />
        </template>
        <template #footer>
          <div v-if="voiceState.isListening" class="voice-feedback">
            <span class="voice-dot"></span>
            正在聆听… {{ voiceState.interimText }}
          </div>
        </template>
      </ChatBox>
    </div>
  </div>
</template>

<style scoped>
.chat-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  background-color: #f5f5f5;
}

.input-area {
  padding: 16px 24px 24px;
  background-color: #fff;
  border-top: 1px solid #f0f0f0;
  width: 100%;
  box-sizing: border-box;
}

/* 页面层：发送按钮（#action 插槽内） */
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
.send-btn {
  background: #1f2937;
  color: #fff;
}
.send-btn:hover:not(:disabled) {
  background: #374151;
}
.send-icon {
  width: 22px;
  height: 22px;
}

/* 页面层：语音状态条（#footer 插槽内） */
.voice-feedback {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  font-size: 14px;
  color: #666;
  background: #f5f5f5;
  border-radius: 8px;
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