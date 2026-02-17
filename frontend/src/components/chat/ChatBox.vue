<script setup>
import { computed } from 'vue'

const props = defineProps({
  modelValue: {
    type: String,
    default: ''
  },
  placeholder: {
    type: String,
    default: '请输入消息...'
  },
  disabled: {
    type: Boolean,
    default: false
  },
  loading: {
    type: Boolean,
    default: false
  },
  /** 是否按 Enter 发送（否则 Enter 换行） */
  sendOnEnter: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['update:modelValue', 'submit'])

const isDisabled = computed(() => props.disabled || props.loading)

function onInput(val) {
  emit('update:modelValue', val)
}

function onKeydown(ev) {
  if (!props.sendOnEnter) return
  if (ev.key === 'Enter' && !ev.shiftKey) {
    ev.preventDefault()
    if (props.modelValue.trim()) {
      emit('submit', props.modelValue.trim())
    }
  }
}
</script>

<template>
  <div class="chat-box">
    <div class="input-wrapper">
      <el-input
        :model-value="modelValue"
        :placeholder="placeholder"
        :disabled="isDisabled"
        type="textarea"
        :rows="3"
        resize="none"
        class="chat-input"
        @update:model-value="onInput"
        @keydown="onKeydown"
      />
      <div class="input-actions">
        <slot name="action" />
      </div>
    </div>
    <div v-if="$slots.footer" class="chat-box-footer">
      <slot name="footer" />
    </div>
  </div>
</template>

<style scoped>
.chat-box {
  width: 100%;
}

.input-wrapper {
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

.chat-input {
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

.chat-box-footer {
  margin-top: 0;
}

.chat-box :deep(.el-textarea__inner) {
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

.chat-box :deep(.el-textarea__inner:focus) {
  box-shadow: none;
}

.chat-box :deep(.el-input__wrapper) {
  padding: 0;
  box-shadow: none;
  background: transparent;
}

.chat-box :deep(.el-textarea__inner::placeholder) {
  color: #9ca3af;
}
</style>
