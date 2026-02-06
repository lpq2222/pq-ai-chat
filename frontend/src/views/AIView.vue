<script setup>
import { ref, nextTick } from 'vue'

const userInput = ref('')
const isSending = ref(false)
const scrollbarRef = ref(null)

//初始回答
const messages = ref([
    { role: 'assistant', content: '你好!我是你的AI助手，有什么可以帮你的吗?' }
])

//自动滚动到底部
const scrollToBottom = async () => {
    await nextTick()
    if (scrollbarRef.value) {
        scrollbarRef.value.setScrollTop(1000000)
    }
}

const sendMessage = async () => {
    if (!userInput.value.trim() || isSending.value) return

    const userText = userInput.value
    messages.value.push({ role: 'user', content: userText })
    userInput.value = ''
    isSending.value = true

    //创建一个空的AI回复气泡
    const aiMessage = { role: 'assistant', content: '' }
    messages.value.push(aiMessage)
    scrollToBottom()

    try {
        //发起请求
        const response = await fetch('http://localhost:3000/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                messages: messages.value.slice(0, -1) //发送历史记录
            })
        })

        if (!response.ok) throw new Error('网络响应错误')

        //获取流读取器
        const reader = response.body.getReader()
        const decoder = new TextDecoder()

        //循环读取流数据
        while (true) {
            const { done, value } = await reader.read()
            if (done) break

            //解码二进制数据
            const chunk = decoder.decode(value)

            //SSE协议数据格式通常以 data: 开头
            const lines = chunk.split('\n')
            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    const dataStr = line.replace('data: ', '')
                    try {
                        //解析阿里云返回的JSON
                        if (dataStr.trim() === '[DONE]') break;
                        const json = JSON.parse(dataStr)
                        const content = json.choices[0]?.delta?.content || ''

                        //实时追加文字到页面
                        aiMessage.content += content
                        scrollToBottom()
                    } catch (e) {
                        //忽略非JSON数据
                    }
                }
            }
        }
    } catch (error) {
        aiMessage.content = '抱歉，出错了：' + error.message
    } finally {
        isSending.value = false
    }
}
</script>

<template>
    <div class="chat-container">
        <el-scrollbar class="message-list" ref="scrollbarRef">
            <div v-for="(msg, index) in messages" :key="index" :class="['message-item', msg.role]">
                <div class="avatar">{{ msg.role === 'user' ? '我' : 'AI' }}</div>
                <div class="content">{{ msg.content }}</div>
            </div>
        </el-scrollbar>

        <div class="input-area">
            <el-input v-model="userInput" type="textarea" :rows="3" placeholder="输入消息，Enter 发送..."
                @keyup.enter.exact.prevent="sendMessage" />

            <el-button type="primary" @click="sendMessage" :loading="isSending" style="margin-top: 10px">
                发送
            </el-button>
        </div>
    </div>
</template>

<style scoped>
.chat-container {
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #f5f7fa;
}

.message-list {
    flex: 1;
    padding: 20px;
}

.message-item {
    display: flex;
    margin-bottom: 20px;
    align-items: flex-start;
}

.message-item.user {
    flex-direction: row-reverse;
}

.avatar {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #409eff;
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 10px;
    flex-shrink: 0;
}

.content {
    padding: 12px 16px;
    border-radius: 8px;
    max-width: 60%;
    line-height: 1.5;
    white-space: pre-wrap;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
}

.message-item.user .content {
    background: #95ec69;
    color: #000;
}

.message-item.assistant .content {
    background: #fff;
    color: #000;
}

.input-area {
    padding: 20px;
    background: #fff;
    border-top: 1px solid #dcdfe6;
}
</style>
