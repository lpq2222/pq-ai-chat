const STORAGE_KEY_SESSIONS = 'chat_sessions'
const STORAGE_KEY_CURRENT_ID = 'chat_current_id'
const MAX_SESSIONS = 50

/**
 * 对话持久化：仅负责 localStorage 的读写，不持有响应式状态
 */
export function useChatPersistence() {
  function getSessions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SESSIONS)
      if (!raw) return []
      const list = JSON.parse(raw)
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  }

  function saveSessions(sessions) {
    try {
      const list = sessions.slice(-MAX_SESSIONS)
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(list))
    } catch (e) {
      console.error('saveSessions failed', e)
    }
  }

  function getCurrentId() {
    try {
      return localStorage.getItem(STORAGE_KEY_CURRENT_ID) || null
    } catch {
      return null
    }
  }

  function setCurrentId(id) {
    try {
      if (id == null) {
        localStorage.removeItem(STORAGE_KEY_CURRENT_ID)
      } else {
        localStorage.setItem(STORAGE_KEY_CURRENT_ID, String(id))
      }
    } catch (e) {
      console.error('setCurrentId failed', e)
    }
  }

  return {
    getSessions,
    saveSessions,
    getCurrentId,
    setCurrentId
  }
}
