<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import MessageList from '../components/chat/MessageList.vue'
import ChatBox from '../components/chat/ChatBox.vue'
import VoiceRecorder from '../components/chat/VoiceRecorder.vue'
import { useChatHistory } from '../composables/useChatHistory'

// 对话历史 Context：会话列表 + 当前消息，与 localStorage 同步
const {
  sessions,
  currentSessionId,
  currentMessages,
  loadSession,
  deleteSession,
  createNewSession,
  saveCurrent
} = useChatHistory()

// 展示用：当前会话即 currentMessages，无需单独 messages ref
const messages = currentMessages

// 输入框内容（ChatBox v-model）
const inputMessage = ref('')
const hasInput = computed(() => inputMessage.value.trim().length > 0)

// 语音状态（由 VoiceRecorder 上报）
const voiceState = ref({ isListening: false, interimText: '', error: null })

// 是否正在生成回复
const isGenerating = ref(false)

function onTranscript(text) {
  inputMessage.value = (inputMessage.value + text).trim()
}
function onVoiceError(err) {
  if (err) ElMessage.warning(err)
}

// 格式化会话时间
function formatSessionTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  const isToday = d.toDateString() === now.toDateString()
  return isToday ? d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('zh-CN')
}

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
  saveCurrent()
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
    saveCurrent()
  }
}
</script>

<template>
  <div class="chat-container">
    <!-- 左侧：历史对话列表（Context：sessions + load/delete/new） -->
    <aside class="chat-history">
      <button type="button" class="history-btn new-chat" @click="createNewSession">
        <span class="icon">+</span>
        新建对话
      </button>
      <div class="history-list">
        <button
          v-for="s in sessions"
          :key="s.id"
          type="button"
          class="history-item"
          :class="{ active: s.id === currentSessionId }"
          @click="loadSession(s.id)"
        >
          <span class="history-title">{{ s.title }}</span>
          <span class="history-time">{{ formatSessionTime(s.updatedAt) }}</span>
          <span
            class="history-delete"
            title="删除"
            @click.stop="deleteSession(s.id)"
          >×</span>
        </button>
      </div>
    </aside>

    <div class="chat-main">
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
  </div>
</template>

<style scoped>
.chat-container {
  display: flex;
  flex-direction: row;
  height: 100%;
  width: 100%;
  background-color: #f5f5f5;
}

.chat-history {
  width: 220px;
  flex-shrink: 0;
  padding: 12px;
  background: #fff;
  border-right: 1px solid #eee;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.history-btn.new-chat {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border: 1px dashed #ccc;
  border-radius: 10px;
  background: #fafafa;
  cursor: pointer;
  font-size: 14px;
  color: #555;
}
.history-btn.new-chat:hover {
  border-color: #0284c7;
  color: #0284c7;
  background: #f0f9ff;
}
.history-btn .icon {
  font-size: 18px;
  line-height: 1;
}

.history-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.history-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font-size: 13px;
  color: #333;
  position: relative;
}
.history-item:hover {
  background: #f5f5f5;
}
.history-item.active {
  background: #e0f2fe;
  color: #0284c7;
}
.history-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.history-time {
  font-size: 11px;
  color: #999;
}
.history-delete {
  opacity: 0;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  color: #999;
  font-size: 16px;
  line-height: 1;
}
.history-item:hover .history-delete {
  opacity: 1;
}
.history-delete:hover {
  color: #dc2626;
  background: #fee2e2;
}

.chat-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: 100%;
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