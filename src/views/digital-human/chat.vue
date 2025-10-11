<script setup lang="ts">
import { ref, onMounted, nextTick, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { 
  NAvatar, 
  NButton,
  NIcon,
  NScrollbar,
  NInput,
  NDrawer,
  NDrawerContent,
  NSpin,
  NSelect,
  NModal,
  NTag,
  NTooltip
} from 'naive-ui'
import { 
  Call as CallIcon,
  Mic as MicIcon,
  Send as SendIcon,
  Menu as MenuIcon
} from '@vicons/ionicons5'
import { ChatSessionList } from '@/components/DigitalHuman'
import type { 
  DigitalHumanSessionVo,
  ChatMessageVo, 
  // WebSocketMessage, // 预留给WebSocket实现
  DigitalChatRequest, 
  DigitalChatResponse 
} from '@/api/digitalHuman'
import { 
  getChatMessageList as fetchChatMessageList, 
  sendDigitalChatMessage,
  getDigitalHumanDetail,
  type DigitalHumanVo
} from '@/api/digitalHuman'
import { modelList } from '@/api/model'
// import { wsManager } from '@/utils/websocket' // 暂时注释，等WebSocket实现后再启用

const route = useRoute()
const router = useRouter()

// 消息数据结构调整，对应后端API
interface MessageItem {
  id: number
  type: 'user' | 'ai'
  content: string
  timestamp: Date
  sessionId?: number
  isTyping?: boolean // 是否正在输入
  isError?: boolean // 是否有错误
}

// 聊天数据
const messages = ref<MessageItem[]>([])

// 分页相关状态
const loading = ref(false)
const hasMoreMessages = ref(true)
const currentPage = ref(1)
const pageSize = ref(20)
const totalMessages = ref(0)

// 滚动容器引用
const scrollbarRef = ref<InstanceType<typeof NScrollbar> | null>(null)

const aiInfo = ref({
  name: '豆包',
  avatar: '/src/assets/avatar.jpg',
  subtitle: '内容由 AI 生成'
})

// 数字人详情信息
const digitalHumanInfo = ref<DigitalHumanVo | null>(null)

const inputValue = ref('')
const isRecording = ref(false)
const isVoiceMode = ref(false)
const showSessionDrawer = ref(false)
const currentSession = ref<DigitalHumanSessionVo | null>(null)
const isSending = ref(false) // 发送消息状态
let abortController: AbortController | null = null // 用于取消请求

// 模型选择相关状态
const showModelModal = ref(false)
const selectedModel = ref('deep-seek')
const modelOptions = ref<Array<{label: string, value: string}>>([])
const loadingModels = ref(false)

// 加载数字人详情信息
const loadDigitalHumanInfo = async (id: number) => {
  try {
    const response = await getDigitalHumanDetail(id)
    if (response) {
      digitalHumanInfo.value = response
      // 更新AI信息
      aiInfo.value = {
        name: response.name || '豆包',
        avatar: response.avatar || '/src/assets/avatar.jpg',
        subtitle: '内容由 AI 生成'
      }
    }
  } catch (error) {
    console.error('加载数字人详情失败:', error)
  }
}

// 加载模型列表
const loadModelList = async () => {
  try {
    loadingModels.value = true
    const response = await modelList()
    if (response && response.data) {
      modelOptions.value = response.data.map((model: any) => ({
        label: model.modelName || model.name || model.value,
        value: model.modelValue || model.value || model.name
      }))
    }
  } catch (error) {
    console.error('加载模型列表失败:', error)
  } finally {
    loadingModels.value = false
  }
}

// 切换模型选择弹窗
const toggleModelModal = () => {
  showModelModal.value = !showModelModal.value
  if (showModelModal.value && modelOptions.value.length === 0) {
    loadModelList()
  }
}

// 选择模型
const handleModelSelect = (modelValue: string) => {
  selectedModel.value = modelValue
  showModelModal.value = false
}

// 加载消息列表
const loadMessages = async (isLoadMore = false) => {
  if (loading.value || !currentSession.value?.id) return
  
  loading.value = true
  
  try {
    const params = {
      sessionId: currentSession.value.id,
      pageNum: isLoadMore ? currentPage.value + 1 : 1,
      pageSize: pageSize.value,
      orderByColumn: 'createTime',
      isAsc: 'desc' // 按时间倒序，最新的在前面
    }
    
    const response = await fetchChatMessageList(params)
    
    if (response.code === 200) {
      const newMessages = response.rows.map((msg: ChatMessageVo) => {
        const messageType = (msg.role === 'user' ? 'user' : 'ai') as 'user' | 'ai'
        console.log('消息角色映射:', { 
          id: msg.id, 
          role: msg.role, 
          messageType: msg.messageType, 
          mappedType: messageType,
          content: msg.content.substring(0, 20) + '...'
        })
        return {
          id: msg.id,
          type: messageType,
          content: msg.content,
          timestamp: new Date(msg.createTime),
          sessionId: msg.sessionId
        }
      })
      
      if (isLoadMore) {
        // 向上滑动加载历史数据，插入到数组开头
        messages.value.unshift(...newMessages.reverse())
        currentPage.value++
      } else {
        // 初始加载或刷新
        messages.value = newMessages.reverse()
        currentPage.value = 1
      }
      
      totalMessages.value = response.total
      hasMoreMessages.value = messages.value.length < response.total
    }
  } catch (error) {
    console.error('加载消息失败:', error)
  } finally {
    loading.value = false
  }
}

const handleSend = async () => {
  console.log('handleSend 被调用', {
    inputValue: inputValue.value,
    isSending: isSending.value,
    currentSession: currentSession.value
  })
  
  if (!inputValue.value.trim() || isSending.value) {
    console.log('发送被阻止：输入为空或正在发送中')
    return
  }
  
  // 如果没有当前会话，先创建一个临时会话
  if (!currentSession.value?.id) {
    console.warn('当前没有会话，需要先选择或创建会话')
    return
  }

  const userContent = inputValue.value.trim()
  const userMessage: MessageItem = {
    id: Date.now(),
    type: 'user',
    content: userContent,
    timestamp: new Date(),
    sessionId: currentSession.value.id
  }
  
  messages.value.push(userMessage)
  inputValue.value = ''
  isSending.value = true
  
  // 滚动到底部
  await nextTick()
  scrollToBottom()
  
  // 创建AI消息占位符
  const aiMessage: MessageItem = {
    id: Date.now() + 1,
    type: 'ai',
    content: '',
    timestamp: new Date(),
    sessionId: currentSession.value.id,
    isTyping: true
  }
  messages.value.push(aiMessage)
  const aiMessageIndex = messages.value.length - 1
  
  try {
    // 创建新的AbortController
    abortController = new AbortController()
    
    // 构建聊天请求 - 根据新的OpenAPI规范
    const chatRequest: DigitalChatRequest = {
      sessionId: currentSession.value.id,
      digitalHumanId: Number(route.params.id), // 从路由参数获取数字人ID
      content: userContent,
      messageType: '1', // 文本消息
      sessionType: '1', // 文字聊天
      model: selectedModel.value, // 使用选择的模型
      outputType: '1' // 文本输出
    }
    
    // 发送流式聊天请求
    await sendDigitalChatMessage(chatRequest, {
      signal: abortController.signal,
      onMessage: (data: string) => {
        try {
          // 处理SSE数据流
          if (data.trim() === '[DONE]') {
            isSending.value = false
            messages.value[aiMessageIndex].isTyping = false
            return
          }
          
          // 处理data: 前缀
          const cleanData = data.replace(/^data:\s*/, '').trim()
          if (!cleanData || cleanData === '[DONE]') {
            isSending.value = false
            messages.value[aiMessageIndex].isTyping = false
            return
          }
          
          const parsed: DigitalChatResponse = JSON.parse(cleanData)
          if (parsed.choices && parsed.choices[0]?.delta?.content) {
            // 更新AI消息内容
            messages.value[aiMessageIndex].content += parsed.choices[0].delta.content
            // 移除正在输入状态
            messages.value[aiMessageIndex].isTyping = false
            
            // 滚动到底部
            nextTick(() => {
              scrollToBottom()
            })
          }
          
          // 检查是否完成
          if (parsed.choices && parsed.choices[0]?.finish_reason) {
            isSending.value = false
            messages.value[aiMessageIndex].isTyping = false
          }
        } catch (error) {
          console.error('解析流式数据失败:', error, data)
          // 如果不是JSON数据，可能是普通文本，直接添加
          if (data && !data.startsWith('data:') && !data.includes('{')) {
            messages.value[aiMessageIndex].content += data
            messages.value[aiMessageIndex].isTyping = false
            nextTick(() => {
              scrollToBottom()
            })
          }
        }
      },
      onError: (error) => {
        console.error('聊天请求失败:', error)
        messages.value[aiMessageIndex].content = '抱歉，发生了错误，请重试。'
        messages.value[aiMessageIndex].isTyping = false
        messages.value[aiMessageIndex].isError = true
        isSending.value = false
      }
    })
  } catch (error) {
    console.error('发送消息失败:', error)
    messages.value[aiMessageIndex].content = '抱歉，发生了错误，请重试。'
    messages.value[aiMessageIndex].isTyping = false
    messages.value[aiMessageIndex].isError = true
    isSending.value = false
  } finally {
    abortController = null
  }
}

// 停止发送
const handleStop = () => {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  isSending.value = false
}

// 滚动到底部
const scrollToBottom = () => {
  if (scrollbarRef.value) {
    scrollbarRef.value.scrollTo({ top: scrollbarRef.value.scrollbarInstRef?.containerRef?.scrollHeight })
  }
}

// 处理滚动事件，实现向上滑动加载历史数据
const handleScroll = (e: Event) => {
  const target = e.target as HTMLElement
  
  // 当滚动到顶部附近时，加载更多历史消息
  if (target.scrollTop <= 100 && hasMoreMessages.value && !loading.value) {
    const oldScrollHeight = target.scrollHeight
    const oldScrollTop = target.scrollTop
    
    loadMessages(true).then(() => {
      // 加载完成后，保持滚动位置
      nextTick(() => {
        const newScrollHeight = target.scrollHeight
        target.scrollTop = oldScrollTop + (newScrollHeight - oldScrollHeight)
      })
    })
  }
}

const handleCall = () => {
  router.push(`/digital-human/call/${route.params.id}`)
}

const toggleVoiceMode = () => {
  isVoiceMode.value = !isVoiceMode.value
  if (!isVoiceMode.value) {
    isRecording.value = false
  }
}

const handleVoiceStart = () => {
  isRecording.value = true
  // 开始录音逻辑
}

const handleVoiceEnd = () => {
  isRecording.value = false
  // 结束录音并发送语音消息
  // 这里可以添加语音转文字或直接发送语音消息的逻辑
}

const suggestedTopics = ref([
  '资讯:台风桦加沙升级为17级超强台风',
  '存款多少才能每月获得一万利息?',
  '微信朋友圈能查看访客记录吗',
  '给我一些进入深度睡眠的建议'
])

const handleSuggestedTopic = (topic: string) => {
  inputValue.value = topic
  handleSend()
}

// 格式化消息时间
const formatMessageTime = (timestamp: Date) => {
  const now = new Date()
  const messageTime = new Date(timestamp)
  const diff = now.getTime() - messageTime.getTime()
  const minutes = Math.floor(diff / (1000 * 60))
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  
  if (minutes < 1) {
    return '刚刚'
  } else if (minutes < 60) {
    return `${minutes}分钟前`
  } else if (hours < 24) {
    return `${hours}小时前`
  } else if (days < 7) {
    return `${days}天前`
  } else {
    return messageTime.toLocaleDateString()
  }
}

const handleSessionSelect = (session: DigitalHumanSessionVo) => {
  console.log('选择会话:', session)
  
  // 清理旧的连接状态
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  isSending.value = false
  
  currentSession.value = session
  showSessionDrawer.value = false
  
  // 重置分页状态
  currentPage.value = 1
  hasMoreMessages.value = true
  totalMessages.value = 0
  
  // 加载选中会话的消息记录
  loadMessages()
}

const toggleSessionDrawer = () => {
  showSessionDrawer.value = !showSessionDrawer.value
}

// WebSocket相关功能预留，等后端WebSocket实现后启用
// const handleWebSocketMessage = (message: WebSocketMessage) => {
//   if (message.type === 'message' && message.sessionId === currentSession.value?.id) {
//     const newMessage: MessageItem = {
//       id: message.messageId || Date.now(),
//       type: message.messageType || 'ai',
//       content: message.content,
//       timestamp: new Date(message.timestamp),
//       sessionId: message.sessionId
//     }
//     
//     messages.value.push(newMessage)
//     
//     // 滚动到底部
//     nextTick(() => {
//       scrollToBottom()
//     })
//   }
// }

onMounted(async () => {
  const id = route.params.id
  console.log('加载聊天界面:', id)
  
  // 先加载数字人详情信息
  if (id && !isNaN(Number(id))) {
    await loadDigitalHumanInfo(Number(id))
  }
  
  // 如果没有当前会话，创建一个临时会话用于聊天
  if (!currentSession.value?.id) {
    // 创建一个临时会话对象，用于聊天功能
    currentSession.value = {
      id: Date.now(), // 使用时间戳作为临时ID
      userId: 1, // 这里应该从用户store获取
      digitalHumanId: Number(route.params.id),
      digitalHumanName: aiInfo.value.name,
      digitalHumanAvatar: aiInfo.value.avatar,
      sessionType: '1', // 文字聊天
      title: `与${aiInfo.value.name}的对话`,
      lastMessage: '',
      messageCount: 0,
      duration: 0,
      status: '1', // 进行中
      createTime: new Date().toISOString(),
      updateTime: new Date().toISOString()
    }
    console.log('创建临时会话:', currentSession.value)
  }
  
  // 如果有当前会话，则加载消息
  if (currentSession.value?.id) {
    loadMessages()
  }
})

// 组件卸载时清理连接
onUnmounted(() => {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  isSending.value = false
})
</script>

<template>
  <div class="h-full bg-white dark:bg-[#1a1a1a] flex flex-col">
    <!-- 头部导航 -->
    <div class="bg-white dark:bg-[#25272d] shadow-sm border-b border-gray-200 dark:border-gray-700 px-4 py-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center space-x-3">
          <button 
            @click="router.back()"
            class="w-8 h-8 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            ←
          </button>
          <n-avatar :src="aiInfo.avatar" size="small" round />
          <div>
            <div class="font-medium text-gray-900 dark:text-white">
              {{ currentSession?.title || aiInfo.name }}
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400">{{ aiInfo.subtitle }}</div>
          </div>
        </div>
        
        <div class="flex items-center space-x-2">
          <!-- 模型选择按钮 -->
          <n-tooltip trigger="hover">
            <template #trigger>
              <n-button quaternary circle @click="toggleModelModal">
                <template #icon>
                  <n-icon>
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
                    </svg>
                  </n-icon>
                </template>
              </n-button>
            </template>
            <span>选择模型</span>
          </n-tooltip>
          
          <n-button quaternary circle @click="toggleSessionDrawer">
            <template #icon>
              <n-icon><MenuIcon /></n-icon>
            </template>
          </n-button>
          <n-button quaternary circle @click="handleCall">
            <template #icon>
              <n-icon><CallIcon /></n-icon>
            </template>
          </n-button>
        </div>
      </div>
    </div>

    <!-- 聊天内容区域 -->
    <div class="flex-1 overflow-hidden">
      <n-scrollbar ref="scrollbarRef" class="h-full" @scroll="handleScroll">
        <!-- 历史消息加载提示 -->
        <div v-if="loading && hasMoreMessages" class="flex justify-center py-4">
          <n-spin size="small">
            <template #description>
              <span class="text-sm text-gray-500 dark:text-gray-400">加载历史消息...</span>
            </template>
          </n-spin>
        </div>
        
        <!-- 没有更多历史消息提示 -->
        <div v-if="!hasMoreMessages && messages.length > 0" class="flex justify-center py-2">
          <span class="text-xs text-gray-400 dark:text-gray-500">没有更多历史消息了</span>
        </div>
        
        <div class="p-4 space-y-6">
          <!-- 消息列表 -->
          <div 
            v-for="message in messages" 
            :key="message.id"
            class="flex"
            :class="message.type === 'user' ? 'justify-end' : 'justify-start'"
          >
            <!-- 用户消息 -->
            <div v-if="message.type === 'user'" class="flex items-end space-x-2 max-w-xs lg:max-w-md">
              <div class="flex flex-col items-end">
                <div class="bg-blue-500 text-white px-4 py-2 rounded-2xl rounded-br-md shadow-sm">
                  {{ message.content }}
                </div>
                <div class="text-xs text-gray-400 mt-1 mr-1">
                  {{ formatMessageTime(message.timestamp) }} (用户)
                </div>
              </div>
              <div class="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-medium flex-shrink-0">
                我
              </div>
            </div>
            
            <!-- AI消息 -->
            <div v-else class="flex items-end space-x-2 max-w-xs lg:max-w-md">
              <div class="w-8 h-8 bg-gray-200 dark:bg-gray-600 rounded-full flex items-center justify-center flex-shrink-0">
                <n-avatar :src="aiInfo.avatar" size="small" round />
              </div>
              <div class="flex flex-col items-start">
                <div 
                  class="px-4 py-2 rounded-2xl rounded-bl-md shadow-sm"
                  :class="message.isError 
                    ? 'bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400' 
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white'"
                >
                  <!-- 正在输入状态 -->
                  <div v-if="message.isTyping && !message.content" class="flex items-center space-x-1">
                    <div class="flex space-x-1">
                      <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style="animation-delay: 0.1s"></div>
                      <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style="animation-delay: 0.2s"></div>
                    </div>
                    <span class="text-sm text-gray-500">AI正在思考...</span>
                  </div>
                  <!-- 正常内容或错误内容 -->
                  <div v-else>
                    {{ message.content }}
                  </div>
                </div>
                <div class="text-xs text-gray-400 mt-1 ml-1">
                  {{ formatMessageTime(message.timestamp) }} (AI)
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 建议话题 -->
        <div class="px-4 pb-4">
          <div class="text-sm text-gray-500 dark:text-gray-400 mb-2">聊聊新话题</div>
          <div class="flex flex-wrap gap-2">
            <button 
              v-for="topic in suggestedTopics" 
              :key="topic"
              @click="handleSuggestedTopic(topic)"
              class="px-3 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full text-sm hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
            >
              {{ topic }}
            </button>
          </div>
        </div>
      </n-scrollbar>
    </div>

    <!-- 输入区域 -->
    <div class="px-4 pb-4 pt-3 border-t border-gray-200 dark:border-gray-700">
      <!-- 当前模型显示 -->
      <div class="flex items-center justify-between mb-2">
        <div class="text-xs text-gray-500 dark:text-gray-400">
          当前模型: 
          <n-tag size="small" type="info" @click="toggleModelModal" style="cursor: pointer;">
            {{ selectedModel }}
          </n-tag>
        </div>
        <!-- 调试信息 -->
        <div class="text-xs text-gray-400" v-if="!currentSession?.id">
          调试：当前会话ID为空，发送按钮将被禁用
        </div>
      </div>
      <div class="flex items-center space-x-3">
        <!-- 语音按钮 -->
        <button 
          @click="toggleVoiceMode"
          :class="isVoiceMode ? 'bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400'"
          class="w-10 h-10 flex items-center justify-center rounded-full transition-colors"
        >
          <n-icon size="20"><MicIcon /></n-icon>
        </button>
        
        <!-- 输入区域 -->
        <div class="flex-1 relative">
          <!-- 文字输入模式 -->
          <div v-if="!isVoiceMode">
            <n-input
              v-model:value="inputValue"
              placeholder="输入消息..."
              round
              size="large"
              @keyup.enter="handleSend"
              class="w-full"
            />
          </div>
          
          <!-- 语音输入模式 -->
          <div v-else class="relative">
            <button 
              @mousedown="handleVoiceStart"
              @mouseup="handleVoiceEnd"
              @touchstart="handleVoiceStart"
              @touchend="handleVoiceEnd"
              :class="isRecording ? 'bg-red-500 text-white' : 'bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700'"
              class="w-full h-12 rounded-full flex items-center justify-center space-x-2 font-medium transition-all duration-200"
            >
              <n-icon size="18"><MicIcon /></n-icon>
              <span>{{ isRecording ? '松开结束录音' : '按住说话' }}</span>
            </button>
          </div>
        </div>
        
        <!-- 发送/停止按钮 -->
        <button 
          v-if="!isVoiceMode && !isSending"
          @click="handleSend"
          :disabled="!inputValue.trim() || !currentSession?.id"
          :class="(inputValue.trim() && currentSession?.id)
            ? 'bg-blue-500 text-white hover:bg-blue-600' 
            : 'bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500'"
          class="w-10 h-10 flex items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed"
        >
          <n-icon size="18"><SendIcon /></n-icon>
        </button>
        
        <!-- 停止按钮 -->
        <button 
          v-if="!isVoiceMode && isSending"
          @click="handleStop"
          class="w-10 h-10 flex items-center justify-center rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors"
        >
          <n-icon size="18">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="1"/>
            </svg>
          </n-icon>
        </button>
        
        <!-- 语音模式下的返回文字输入按钮 -->
        <button 
          v-else
          @click="toggleVoiceMode"
          class="w-10 h-10 flex items-center justify-center rounded-full text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
        >
          <n-icon size="18">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
            </svg>
          </n-icon>
        </button>
      </div>
    </div>

    <!-- 会话抽屉 -->
    <n-drawer 
      v-model:show="showSessionDrawer" 
      :width="320" 
      placement="right"
      :trap-focus="false"
      :block-scroll="false"
    >
      <n-drawer-content title="会话记录" closable>
        <ChatSessionList 
          :digital-human-id="Number(route.params.id)"
          :selected-session-id="currentSession?.id"
          @session-select="handleSessionSelect"
        />
      </n-drawer-content>
    </n-drawer>

    <!-- 模型选择弹窗 -->
    <n-modal
      v-model:show="showModelModal"
      preset="card"
      title="选择AI模型"
      class="!max-w-[500px]"
      @close="showModelModal = false"
    >
      <div class="space-y-4">
        <div class="text-sm text-gray-600 dark:text-gray-400">
          选择要使用的AI模型，不同模型有不同的能力和特点
        </div>
        
        <n-select
          v-model:value="selectedModel"
          :options="modelOptions"
          :loading="loadingModels"
          placeholder="请选择模型"
          filterable
          clearable
          @update:value="handleModelSelect"
        />
        
        <div class="flex justify-end space-x-2">
          <n-button @click="showModelModal = false">取消</n-button>
          <n-button type="primary" @click="handleModelSelect(selectedModel)">确定</n-button>
        </div>
      </div>
    </n-modal>
  </div>
</template>

<style scoped>
.n-scrollbar {
  height: 100%;
}
</style>
