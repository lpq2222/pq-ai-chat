<script setup>
import { ref, onMounted, nextTick, watch, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useSpeechRecognition } from '../composables/useSpeechRecognition'

// 语音识别
const { isSupported: speechSupported, isListening, interimText, error: speechError, start: startSpeech, stop: stopSpeech } = useSpeechRecognition()

const onSpeechResult = (text) => {
  inputMessage.value = (inputMessage.value + text).trim()
}
const toggleVoice = () => {
  if (!speechSupported) {
    ElMessage.warning('当前浏览器不支持语音输入')
    return
  }
  if (isListening.value) {
    stopSpeech()
  } else {
    startSpeech(onSpeechResult)
  }
}
watch(speechError, (err) => {
  if (err) ElMessage.warning(err)
})

// 对话消息列表
const messages = ref([
  {
    id: 1,
    role: 'assistant',
    content: '你好！我是你的AI助手，有什么可以帮助你的吗？',
    timestamp: new Date().toLocaleString()
  }
])

// 输入框内容
const inputMessage = ref('')
// 有文字时显示发送按钮，无文字时显示语音按钮
const hasInput = computed(() => inputMessage.value.trim().length > 0)

// 对话区域引用
const chatContainer = ref(null)

// 是否正在生成回复
const isGenerating = ref(false)

// 滚动到底部
const scrollToBottom = () => {
  nextTick(() => {
    if (chatContainer.value) {
      chatContainer.value.scrollTop = chatContainer.value.scrollHeight
    }
  })
}

// 发送消息
const sendMessage = async () => {
  if (!inputMessage.value.trim() || isGenerating.value) {
    return
  }

  // 添加用户消息
  const userMessage = {
    id: Date.now(),
    role: 'user',
    content: inputMessage.value.trim(),
    timestamp: new Date().toLocaleString()
  }
  messages.value.push(userMessage)

  // 清空输入框
  inputMessage.value = ''

  // 开始生成回复
  isGenerating.value = true

  try {
    // 转换消息格式为OpenAI API所需的格式
    const apiMessages = messages.value.map(msg => ({
      role: msg.role,
      content: msg.content
    }))

    // 调用后端API
    const response = await fetch('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ 
        messages: apiMessages
      })
    })

    if (!response.ok) {
      throw new Error('API请求失败')
    }

    // 处理流式响应
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    
    // 创建AI回复消息对象
    const aiReplyIndex = messages.value.length
    messages.value.push({
      id: Date.now() + 1,
      role: 'assistant',
      content: '',
      timestamp: new Date().toLocaleString()
    })
    
    console.log('🚀 开始接收流式响应...')

    // 用于累积不完整的数据行
    let buffer = ''
    let chunkCount = 0

    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        console.log('✅ 流式响应接收完毕，共收到', chunkCount, '个数据块')
        break
      }

      chunkCount++
      // 解码数据块
      const chunk = decoder.decode(value, { stream: true })
      console.log(`📦 收到第 ${chunkCount} 个数据块:`, chunk.substring(0, 100))
      
      // 将新数据添加到缓冲区
      buffer += chunk
      
      // 按行分割（SSE 格式是以 \n\n 分隔消息，但每行以 \n 结束）
      const lines = buffer.split('\n')
      
      // 保留最后一个可能不完整的行
      buffer = lines.pop() || ''

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue

          try {
            const json = JSON.parse(data)
            if (json.error) {
              throw new Error(json.error)
            }
            if (json.choices && json.choices.length > 0) {
              const delta = json.choices[0].delta
              const content = delta?.content || ''
              if (content) {
                console.log('💬 收到内容片段:', content)
                // 直接更新消息数组中的内容（触发响应式更新）
                messages.value[aiReplyIndex].content += content
                // 实时滚动到底部
                scrollToBottom()
              }
            }
          } catch (jsonError) {
            // 忽略解析错误（可能是不完整的数据）
            if (data && data !== '') {
              console.warn('⚠️ 跳过无法解析的数据:', data)
            }
          }
        }
      }
    }
  } catch (error) {
    console.error('Error:', error)
    ElMessage.error('获取AI回复失败，请稍后重试')
  } finally {
    isGenerating.value = false
    scrollToBottom()
  }
}

// 组件挂载后滚动到底部
onMounted(() => {
  scrollToBottom()
})
</script>

<template>
  <div class="chat-container">
    <!-- 聊天区域 -->
    <div class="chat-messages" ref="chatContainer">
      <div
        v-for="(message, index) in messages"
        :key="index"
        :class="[
          'message-item',
          message.role === 'assistant' ? 'ai-message' : 'user-message'
        ]"
      >
        <div class="message-content">{{ message.content }}</div>
      </div>
      
      <!-- 正在输入指示器 -->
      <div v-if="isGenerating" class="message-item ai-message">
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


    
    <!-- 输入区域：Gemini 风格，一个动态按钮 -->
    <div class="input-area">
      <div class="input-wrapper">
        <el-input
          v-model="inputMessage"
          placeholder="请输入消息..."
          @keyup.enter="sendMessage"
          :disabled="isGenerating"
          type="textarea"
          :rows="3"
          resize="none"
          class="chat-input"
        />
        <div class="input-actions">
          <button
            v-if="hasInput && !isListening"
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
          <button
            v-else
            type="button"
            class="action-btn voice-btn"
            :class="{ active: isListening }"
            :disabled="isGenerating"
            :title="isListening ? '点击停止' : '语音输入'"
            @click="toggleVoice"
          >
            <svg class="mic-icon" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
            </svg>
          </button>
        </div>
      </div>
      <div v-if="isListening" class="voice-feedback">
        <span class="voice-dot"></span>
        正在聆听… {{ interimText }}
      </div>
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

.chat-messages {
  flex: 1;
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

/* 正在输入指示器样式 */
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



.input-area {
  padding: 16px 24px 24px;
  background-color: #fff;
  border-top: 1px solid #f0f0f0;
  width: 100%;
  box-sizing: border-box;
}

/* Gemini 风格：大圆角白框 + 浅阴影，整体一个框 */
.input-wrapper {
  position: relative;
  display: flex;
  align-items: flex-end;
  gap: 0;
  min-height: 56px;
  padding: 12px 12px 12px 20px;
  margin-bottom: 8px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 24px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  transition: box-shadow 0.2s, border-color 0.2s;
}
.input-wrapper:focus-within {
  border-color: #d1d5db;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.input-wrapper .chat-input {
  flex: 1;
  min-width: 0;
}

.input-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  margin-left: 8px;
  padding-bottom: 2px;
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

/* 发送按钮：Gemini 风格 - 深灰圆 + 白色纸飞机 */
.send-btn {
  background: #1f2937;
  color: #fff;
}
.send-btn:hover:not(:disabled) {
  background: #374151;
}

/* 语音按钮：浅灰圆 + 麦克风，与框内风格统一 */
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

.mic-icon,
.send-icon {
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
  margin-bottom: 10px;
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

/* 输入框与 Gemini 框融为一体：无边框、无自带圆角 */
.input-area :deep(.el-textarea__inner) {
  border: none;
  border-radius: 0;
  resize: none;
  font-size: 15px;
  line-height: 1.5;
  padding: 8px 0 0 0;
  padding-right: 8px;
  background: transparent;
  box-shadow: none;
}
.input-area :deep(.el-textarea__inner:focus) {
  box-shadow: none;
}
.input-area :deep(.el-input__wrapper) {
  padding: 0;
  box-shadow: none;
  background: transparent;
}
.input-area :deep(.el-textarea__inner::placeholder) {
  color: #9ca3af;
}
</style>