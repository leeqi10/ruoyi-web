<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { 
  NAvatar, 
  NButton, 
  NIcon,
  NList,
  NListItem,
  NThing,
  NSpin,
  useMessage
} from 'naive-ui'
import { 
  VolumeHigh as VolumeIcon,
  Book as BookIcon
} from '@vicons/ionicons5'
import { getDigitalHumanDetail, type DigitalHumanVo } from '@/api/digitalHuman'
import { VoiceSettingModal, KnowledgeDetailModal } from '@/components/DigitalHuman'

const route = useRoute()
const router = useRouter()
const message = useMessage()

// 数字人详情数据
const digitalHuman = ref<DigitalHumanVo | null>(null)
const loading = ref(false)

// 弹窗状态
const voiceModalVisible = ref(false)
const knowledgeModalVisible = ref(false)


// 加载数字人详情
const loadDigitalHumanDetail = async (id: number) => {
  try {
    loading.value = true
    const response = await getDigitalHumanDetail(id)
    
    if (response) {
      digitalHuman.value = response
    }
  } catch (error) {
    console.error('加载数字人详情失败:', error)
    message.error('加载数字人详情失败')
    // 如果加载失败，返回上一页
    router.back()
  } finally {
    loading.value = false
  }
}

const handleBack = () => {
  router.back()
}

const handleChatPreview = () => {
  if (digitalHuman.value) {
    // 跳转到聊天界面
    router.push(`/digital-human/chat/${digitalHuman.value.id}`)
  }
}

const handleVoiceCall = () => {
  if (digitalHuman.value) {
    // 跳转到语音通话界面
    router.push(`/digital-human/call/${digitalHuman.value.id}`)
  }
}

const handleFeatureClick = (feature: string) => {
  console.log('点击功能:', feature)
  // 可以根据不同功能跳转到不同页面
  if (feature === 'voiceSetting') {
    // 打开声音设置弹窗
    console.log('打开声音设置弹窗，数字人ID:', digitalHuman.value?.id, '当前声音ID:', digitalHuman.value?.voiceId)
    voiceModalVisible.value = true
  } else if (feature === 'knowledge') {
    // 打开知识库详情弹窗
    console.log('知识库数据:', digitalHuman.value?.knowledgeList)
    if (digitalHuman.value && digitalHuman.value.knowledgeList.length > 0) {
      const knowledgeIds = digitalHuman.value.knowledgeList.map(k => Number(k.id || k))
      console.log('提取的知识库IDs:', knowledgeIds)
      knowledgeModalVisible.value = true
    } else {
      message.info('暂无关联的知识库')
    }
  }
}

// 声音设置保存成功回调
const handleVoiceSettingSuccess = () => {
  // 重新加载数字人详情
  if (digitalHuman.value) {
    loadDigitalHumanDetail(digitalHuman.value.id)
  }
}

const features = [
  {
    key: 'voiceSetting',
    label: '声音设置',
    icon: VolumeIcon,
    description: '配置数字人的声音设置'
  },
  {
    key: 'knowledge',
    label: '知识库',
    icon: BookIcon,
    description: '查看关联的知识库详情'
  }
]

onMounted(() => {
  const id = route.params.id
  if (id && !isNaN(Number(id))) {
    loadDigitalHumanDetail(Number(id))
  } else {
    message.error('无效的数字人 ID')
    router.back()
  }
})
</script>

<template>
  <div class="h-full bg-gray-50 dark:bg-[#1a1a1a]">
    <!-- 头部导航 -->
    <div class="bg-white dark:bg-[#25272d] shadow-sm border-b border-gray-200 dark:border-gray-700">
      <div class="flex items-center justify-between px-4 py-3">
        <div class="flex items-center space-x-4">
          <button 
            @click="handleBack"
            class="w-8 h-8 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            ←
          </button>
          <h1 class="text-lg font-semibold text-gray-900 dark:text-white">AI助理</h1>
        </div>
      </div>
    </div>
    <!-- 主要内容区域 -->
    <div class="flex-1 overflow-auto">
      <!-- 加载状态 -->
      <div v-if="loading" class="flex justify-center items-center h-64">
        <n-spin size="large" />
        <span class="ml-3 text-gray-500">加载中...</span>
      </div>
      
      <!-- 数字人信息内容 -->
      <template v-else-if="digitalHuman">
        <!-- 数字人信息卡片 -->
        <div class="relative">
          <!-- 背景图片 -->
          <div class="h-64 bg-gradient-to-br from-blue-400 to-purple-500 relative overflow-hidden">
            <div class="absolute inset-0 bg-black bg-opacity-20"></div>
            <div class="absolute top-4 left-4">
              <div class="bg-blue-500 text-white px-3 py-1 rounded-lg text-sm font-medium transform -rotate-12">
                AI助理
              </div>
            </div>
            <!-- 状态标识 -->
            <div class="absolute top-4 right-4">
              <div class="bg-green-500 text-white px-3 py-1 rounded-lg text-sm font-medium">
                已启用
              </div>
            </div>
          </div>
          
          <!-- 信息卡片 -->
          <div class="bg-white dark:bg-[#25272d] mx-4 -mt-8 relative rounded-xl shadow-lg border border-gray-200 dark:border-gray-700">
            <div class="p-6">
              <div class="flex items-start justify-between">
                <div class="flex items-center space-x-4">
                  <n-avatar 
                    :src="digitalHuman.avatar" 
                    size="large" 
                    round
                    class="border-4 border-white dark:border-gray-700"
                  />
                  <div>
                    <div class="flex items-center space-x-2 mb-1">
                      <h2 class="text-xl font-bold text-gray-900 dark:text-white">
                        {{ digitalHuman.name }}
                      </h2>
                      <span class="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded-full text-xs font-medium">
                        AI
                      </span>
                    </div>
                    <p v-if="digitalHuman.personalityType" class="text-blue-600 dark:text-blue-400 font-medium mb-1">
                      {{ digitalHuman.personalityType }}
                    </p>
                    <!-- 描述 -->
                    <p v-if="digitalHuman.description" class="text-sm text-gray-500 dark:text-gray-400 mt-2">
                      {{ digitalHuman.description }}
                    </p>
                    <!-- 知识库信息 -->
                    <div v-if="digitalHuman.knowledgeCount > 0" class="flex items-center mt-2">
                      <span class="text-xs text-green-600 bg-green-100 dark:bg-green-900 dark:text-green-300 px-2 py-1 rounded">
                        已关联 {{ digitalHuman.knowledgeCount }} 个知识库
                      </span>
                    </div>
                    <!-- 创建时间 -->
                    <div class="text-xs text-gray-400 mt-2">
                      创建时间：{{ new Date(digitalHuman.createTime).toLocaleString() }}
                    </div>
                  </div>
                </div>
                
                <div class="flex space-x-3">
                  <n-button 
                    type="primary" 
                    size="medium"
                    @click="handleChatPreview"
                  >
                    文字聊天
                  </n-button>
                  <n-button 
                    type="info" 
                    size="medium"
                    @click="handleVoiceCall"
                  >
                    语音通话
                  </n-button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 功能列表 -->
        <div class="p-4">
          <n-list>
            <n-list-item 
              v-for="feature in features" 
              :key="feature.key"
              class="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg p-4 mb-2"
              @click="handleFeatureClick(feature.key)"
            >
              <n-thing>
                <template #prefix>
                  <n-icon :size="24" :color="feature.key === 'knowledge' ? '#10b981' : '#3b82f6'">
                    <component :is="feature.icon" />
                  </n-icon>
                </template>
                <template #header>
                  <div class="flex items-center justify-between">
                    <span class="font-medium text-gray-900 dark:text-white">{{ feature.label }}</span>
                    <span v-if="feature.key === 'knowledge'" class="text-sm text-gray-500 dark:text-gray-400">
                      {{ digitalHuman.knowledgeCount }}个
                    </span>
                  </div>
                </template>
                <template #description>
                  <span v-if="feature.key === 'voiceSetting'" class="text-sm text-gray-500">
                    配置数字人的声音设置，包括音色选择和参数调整
                  </span>
                  <span v-else-if="feature.key === 'knowledge'" class="text-sm text-gray-500">
                    查看数字人关联的知识库详情信息
                  </span>
                </template>
              </n-thing>
            </n-list-item>
          </n-list>
          
          <!-- 系统提示词 -->
          <div v-if="digitalHuman.systemPrompt" class="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <h3 class="text-sm font-medium text-gray-900 dark:text-white mb-2">系统提示词</h3>
            <p class="text-sm text-gray-600 dark:text-gray-300">{{ digitalHuman.systemPrompt }}</p>
          </div>
          
          <!-- 音色信息
          <div class="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <h3 class="text-sm font-medium text-gray-900 dark:text-white mb-2">音色配置</h3>
            <div v-if="digitalHuman.voiceName || digitalHuman.voiceId" class="text-sm text-gray-600 dark:text-gray-300">
              <p>音色名称：{{ digitalHuman.voiceName || '未知声音' }}</p>
              <p v-if="digitalHuman.voiceType">音色类型：{{ digitalHuman.voiceType === '1' ? '预设音色' : '克隆音色' }}</p>
              <p v-if="digitalHuman.voiceId" class="text-xs text-gray-400 mt-1">声音ID: {{ digitalHuman.voiceId }}</p>
            </div>
            <div v-else class="text-sm text-gray-500 dark:text-gray-400">
              <p>未设置声音，点击"声音设置"进行配置</p>
            </div>
          </div> -->
        </div>
      </template>
    </div>
    
    <!-- 声音设置弹窗 -->
    <VoiceSettingModal
      v-model:visible="voiceModalVisible"
      :digital-id="digitalHuman?.id || 0"
      :current-voice-id="digitalHuman?.voiceId"
      @success="handleVoiceSettingSuccess"
    />
    
    <!-- 知识库详情弹窗 -->
    <KnowledgeDetailModal
      v-model:visible="knowledgeModalVisible"
      :knowledge-ids="digitalHuman?.knowledgeList?.map(k => Number(k.id || k)) || []"
    />
  </div>
</template>

<style scoped>
.n-list-item {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  transition: all 0.2s;
}

.dark .n-list-item {
  border-color: #374151;
}

.n-list-item:hover {
  border-color: #3b82f6;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.1);
}
</style>
