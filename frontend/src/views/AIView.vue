<script setup>
import { ref, computed } from 'vue'
import { RecycleScroller } from 'vue-virtual-scroller'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'
import MessageList from '../components/chat/MessageList.vue'
import ChatBox from '../components/chat/ChatBox.vue'
import VoiceRecorder from '../components/chat/VoiceRecorder.vue'
import { useChatHistory } from '../composables/useChatHistory'

const HISTORY_ITEM_HEIGHT = 56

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

// 历史对话按更新时间倒序，最新的在最上面
const sortedSessions = computed(() => {
  return [...sessions.value].sort((a, b) => {
    const t1 = new Date(a.updatedAt || 0).getTime()
    const t2 = new Date(b.updatedAt || 0).getTime()
    return t2 - t1
  })
})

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
    <aside class="chat-sidebar">
      <button type="button" class="sidebar-new-chat" @click="createNewSession">
        <svg class="icon-pencil" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
        <span>新对话</span>
      </button>

      <div class="sidebar-intro">
        <div class="sidebar-intro-title">系统简介</div>
        <p class="sidebar-intro-text">
          本系统基于通义千问，支持多轮对话与语音输入；对话记录保存在本地，可随时回溯与删除。
        </p>
      </div>

      <div class="sidebar-history">
        <div class="sidebar-history-title">历史对话</div>
        <div class="history-list-wrap">
          <RecycleScroller
            v-slot="{ item: s }"
            class="history-scroller"
            :items="sortedSessions"
            :item-size="HISTORY_ITEM_HEIGHT"
            key-field="id"
          >
            <button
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
          </RecycleScroller>
        </div>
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

/* 左侧栏：豆包风格，浅灰背景 */
.chat-sidebar {
  width: 260px;
  flex-shrink: 0;
  padding: 16px 12px;
  background: #f7f8fa;
  border-right: 1px solid #ebecef;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 新对话：主按钮，浅蓝高亮 */
.sidebar-new-chat {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px 14px;
  border: none;
  border-radius: 12px;
  background: #e8f4fc;
  color: #0284c7;
  cursor: pointer;
  font-size: 15px;
  font-weight: 500;
  transition: background 0.2s, color 0.2s;
}
.sidebar-new-chat:hover {
  background: #cce7f7;
  color: #0369a1;
}
.icon-pencil {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

/* 系统简介 */
.sidebar-intro {
  padding: 12px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid #ebecef;
}
.sidebar-intro-title {
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 8px;
}
.sidebar-intro-text {
  font-size: 12px;
  line-height: 1.55;
  color: #6b7280;
  margin: 0;
}

/* 历史对话区域 */
.sidebar-history {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sidebar-history-title {
  font-size: 12px;
  color: #9ca3af;
  padding: 0 4px;
}

.history-list-wrap {
  flex: 1;
  min-height: 0;
  position: relative;
}

.history-scroller {
  height: 100%;
}

/* vue-virtual-scroller 默认会加 .vue-recycle-scroller__item-wrapper，保证每项高度一致 */
.history-scroller :deep(.vue-recycle-scroller__item-view) {
  padding: 4px 0;
}
.history-scroller :deep(.vue-recycle-scroller__item-view):first-child {
  padding-top: 0;
}

.history-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  width: 100%;
  height: 100%;
  min-height: 48px;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font-size: 13px;
  color: #333;
  position: relative;
  box-sizing: border-box;
}
.history-item:hover {
  background: #eeeef0;
}
.history-item.active {
  background: #e8f4fc;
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