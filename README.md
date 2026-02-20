# PQ AI Chat

基于 **Vue 3 + Node.js** 的 AI 对话应用，接入阿里云通义千问，支持多轮对话、语音输入与历史记录持久化。

## 功能特性

- **流式对话**：AI 回复实时逐字展示
- **语音输入**：基于 Web Speech API 的麦克风转写，支持实时识别与停止
- **历史对话**：会话列表持久化到本地（localStorage），支持新建 / 切换 / 删除，按时间倒序
- **虚拟列表**：历史对话区使用 vue-virtual-scroller，百条以上仍保持流畅
- **豆包风格 UI**：左侧栏（新对话 + 系统简介 + 历史列表）+ 主聊天区

## 技术栈

| 端     | 技术 |
|--------|------|
| 前端   | Vue 3、Vite、Vue Router、Element Plus、vue-virtual-scroller |
| 后端   | Node.js、HTTP 模块、阿里云 DashScope（通义千问 OpenAI 兼容接口） |
| 语音   | Web Speech API（浏览器原生语音识别） |

## 项目结构

```
pq-ai-chat/
├── frontend/          # Vue 前端
│   ├── src/
│   │   ├── views/     # 页面（AIView）
│   │   ├── components/chat/  # MessageList、ChatBox、VoiceRecorder
│   │   ├── composables/      # useSpeechRecognition、useChatHistory、useChatPersistence
│   │   └── ...
│   └── package.json
├── backend/           # Node 后端
│   ├── server.js      # 流式转发 /api/chat 到阿里云
│   ├── .env           # 配置 ALIBABA_API_KEY（勿提交）
│   └── package.json
└── README.md
```

## 快速开始

### 1. 克隆仓库

```bash
git clone https://github.com/lpq2222/pq-ai-chat.git
cd pq-ai-chat
```

### 2. 后端

```bash
cd backend
npm install
```

在 `backend` 目录下新建 `.env` 文件，配置阿里云 API Key：

```env
ALIBABA_API_KEY=你的通义千问API_Key
PORT=3000
```

启动后端：

```bash
node server.js
```

### 3. 前端

新开一个终端：

```bash
cd frontend
npm install
npm run dev
```

浏览器访问控制台提示的地址（一般为 `http://localhost:5173`），默认会进入 AI 对话页。

## 环境说明

- **API Key**：在 [阿里云 DashScope](https://dashscope.console.aliyun.com/) 开通并获取，仅写在 `backend/.env` 中，已通过 `.gitignore` 排除，不会提交到仓库。
- **语音识别**：依赖浏览器支持（推荐 Chrome / Edge），需 HTTPS 或 localhost。

## 开发说明

- 前端：路由懒加载 + Element Plus 按需导入，首屏按需加载。
- 对话历史：`useChatHistory` + `useChatPersistence` 管理会话与 localStorage 读写。
- 虚拟列表：左侧历史对话使用 `RecycleScroller`（vue-virtual-scroller），固定条高 56px。

## License

MIT
