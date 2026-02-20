import { ref, computed } from 'vue'
import { useChatPersistence } from './useChatPersistence'

const DEFAULT_GREETING = {
  id: 1,
  role: 'assistant',
  content: '你好！我是你的AI助手，有什么可以帮助你的吗？',
  timestamp: ''
}

function createSession(id = null) {
  const sid = id || `session_${Date.now()}`
  return {
    id: sid,
    title: '新对话',
    updatedAt: new Date().toISOString(),
    messages: [{ ...DEFAULT_GREETING, timestamp: new Date().toLocaleString() }]
  }
}

function getSessionTitle(messages) {
  const firstUser = messages.find(m => m.role === 'user')
  if (!firstUser || !firstUser.content) return '新对话'
  const text = firstUser.content.trim()
  return text.length > 20 ? text.slice(0, 20) + '…' : text
}

/**
 * 对话历史 Context：会话列表 + 当前会话消息，与 localStorage 同步
 * 暴露：sessions、currentSessionId、currentMessages、loadSession、deleteSession、createNewSession、saveCurrent
 */
export function useChatHistory() {
  const { getSessions, saveSessions, getCurrentId, setCurrentId } = useChatPersistence()

  const sessions = ref([])
  const currentSessionId = ref(null)
  /** 当前会话的消息列表（直接修改即修改当前会话，改完需调 saveCurrent） */
  const currentMessages = ref([])

  const currentSession = computed(() =>
    sessions.value.find(s => s.id === currentSessionId.value) || null
  )

  function loadSession(id) {
    const session = sessions.value.find(s => s.id === id)
    if (!session) return
    currentSessionId.value = id
    currentMessages.value = session.messages
    setCurrentId(id)
  }

  function deleteSession(id) {
    const idx = sessions.value.findIndex(s => s.id === id)
    if (idx === -1) return
    sessions.value.splice(idx, 1)
    if (currentSessionId.value === id) {
      if (sessions.value.length > 0) {
        loadSession(sessions.value[0].id)
      } else {
        createNewSession()
      }
    } else {
      setCurrentId(currentSessionId.value)
    }
    saveSessions(sessions.value)
  }

  function createNewSession() {
    const session = createSession()
    sessions.value.push(session)
    currentSessionId.value = session.id
    currentMessages.value = session.messages
    setCurrentId(session.id)
    saveSessions(sessions.value)
  }

  /** 将当前 currentMessages 写回当前会话并持久化 */
  function saveCurrent() {
    const session = currentSession.value
    if (!session) return
    session.messages = currentMessages.value
    session.updatedAt = new Date().toISOString()
    session.title = getSessionTitle(session.messages)
    saveSessions(sessions.value)
    setCurrentId(currentSessionId.value)
  }

  function init() {
    const list = getSessions()
    const id = getCurrentId()
    if (!list.length) {
      sessions.value = [createSession('session_default')]
      currentSessionId.value = sessions.value[0].id
      currentMessages.value = sessions.value[0].messages
      setCurrentId(sessions.value[0].id)
      saveSessions(sessions.value)
      return
    }
    sessions.value = list
    const current = id ? list.find(s => s.id === id) : list[0]
    const session = current || list[0]
    currentSessionId.value = session.id
    currentMessages.value = session.messages
    setCurrentId(session.id)
    if (!current) saveSessions(sessions.value)
  }

  init()

  return {
    sessions,
    currentSessionId,
    currentMessages,
    currentSession,
    loadSession,
    deleteSession,
    createNewSession,
    saveCurrent,
    init
  }
}
