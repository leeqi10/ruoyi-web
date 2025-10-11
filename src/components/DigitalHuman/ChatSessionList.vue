<template>
  <div class="chat-session-list">
    <!-- 头部 -->
    <div class="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
      <h3 class="text-lg font-medium text-gray-900 dark:text-white">会话记录</h3>
      <n-button size="small" quaternary @click="refreshSessions">
        <template #icon>
          <n-icon><RefreshIcon /></n-icon>
        </template>
      </n-button>
    </div>

    <!-- 会话列表 -->
    <div class="flex-1 overflow-hidden">
      <n-scrollbar class="h-full">
        <div v-if="loading" class="p-4 text-center">
          <n-spin size="medium" />
        </div>
        
        <div v-else-if="sessions.length === 0" class="p-4 text-center text-gray-500 dark:text-gray-400">
          暂无会话记录
        </div>
        
        <div v-else class="p-2">
          <div 
            v-for="session in sessions" 
            :key="session.id"
            @click="selectSession(session)"
            :class="[
              'p-3 mb-2 rounded-lg cursor-pointer transition-colors',
              selectedSessionId === session.id 
                ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800' 
                : 'hover:bg-gray-50 dark:hover:bg-gray-800'
            ]"
          >
            <div class="flex items-start justify-between">
              <div class="flex-1 min-w-0">
                <h4 class="text-sm font-medium text-gray-900 dark:text-white truncate">
                  {{ session.title || '未命名会话' }}
                </h4>
                <p class="mt-1 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                  {{ session.lastMessage || '暂无内容' }}
                </p>
                <p class="mt-2 text-xs text-gray-400 dark:text-gray-500">
                  {{ formatDate(session.createTime) }}
                </p>
              </div>
              <div 
                v-if="selectedSessionId === session.id"
                class="ml-2 w-2 h-2 bg-blue-500 rounded-full flex-shrink-0"
              />
            </div>
          </div>
        </div>
      </n-scrollbar>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { NButton, NIcon, NScrollbar, NSpin } from 'naive-ui'
import { Refresh as RefreshIcon } from '@vicons/ionicons5'
import { getDigitalHumanSessionList, type DigitalHumanSessionVo } from '@/api/digitalHuman'
import { useUserStore } from '@/store'

interface Props {
  digitalHumanId?: number
  selectedSessionId?: number
}

interface Emits {
  (e: 'session-select', session: DigitalHumanSessionVo): void
}

const props = withDefaults(defineProps<Props>(), {
  digitalHumanId: undefined,
  selectedSessionId: undefined
})

const emit = defineEmits<Emits>()

const userStore = useUserStore()
const sessions = ref<DigitalHumanSessionVo[]>([])
const loading = ref(false)
const hasMore = ref(false) // 新接口不分页，所以不需要分页相关状态

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  
  if (days === 0) {
    return '今天'
  } else if (days === 1) {
    return '昨天'
  } else if (days < 7) {
    return `${days}天前`
  } else {
    return date.toLocaleDateString()
  }
}

const loadSessions = async () => {
  if (loading.value) return
  
  loading.value = true
  try {
    const params = {
      userId: userStore.userInfo?.userId,
      digitalHumanId: props.digitalHumanId
    }
    
    console.log('加载数字人会话列表，参数:', params)
    const response = await getDigitalHumanSessionList(params)
    console.log('数字人会话列表响应:', response)
    sessions.value = response || []
  } catch (error) {
    console.error('加载会话列表失败:', error)
  } finally {
    loading.value = false
  }
}

const refreshSessions = () => {
  loadSessions()
}

const selectSession = (session: DigitalHumanSessionVo) => {
  emit('session-select', session)
}

onMounted(() => {
  loadSessions()
})
</script>

<style scoped>
.chat-session-list {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: white;
}

.dark .chat-session-list {
  background: #1a1a1a;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
