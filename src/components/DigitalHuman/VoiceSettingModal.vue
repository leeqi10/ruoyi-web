<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { 
  NModal, 
  NButton, 
  NList, 
  NListItem, 
  NIcon,
  NSpin,
  NEmpty,
  NRadio,
  NRadioGroup,
  useMessage
} from 'naive-ui'
import { VolumeHigh as VolumeIcon } from '@vicons/ionicons5'
import { 
  getVoiceList, 
  updateDigitalVoice,
  getDigitalVoiceDetail,
  type VoiceVo 
} from '@/api/digitalHuman'

interface Props {
  visible: boolean
  digitalId: number
  currentVoiceId?: string
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'success'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const message = useMessage()

// 数据状态
const voices = ref<VoiceVo[]>([])
const selectedVoiceId = ref<string>('')
const loading = ref(false)
const saving = ref(false)
const loadError = ref(false)

// 计算属性
const modalVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

// 当前声音详情数据
const currentVoiceDetail = ref<any>(null)

// 加载声音详情
const loadVoiceDetail = async (id: number) => {
  try {
    const response = await getDigitalVoiceDetail(id)
    currentVoiceDetail.value = response
    console.log('声音详情:', response)
    return response
  } catch (error) {
    console.error('加载声音详情失败:', error)
    return null
  }
}

const currentVoice = computed(() => {
  return currentVoiceDetail.value || {
    voiceName: '当前声音',
    voiceType: '1',
    remark: '正在使用的声音'
  }
})

// 加载声音列表
const loadVoiceList = async () => {
  try {
    loading.value = true
    loadError.value = false
    console.log('开始加载声音列表')
    
    // 添加超时处理
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('请求超时')), 10000)
    )
    
    try {
      const response = await Promise.race([getVoiceList(), timeoutPromise])
      console.log('声音列表响应:', response)
      // 确保响应是数组
      if (Array.isArray(response)) {
        voices.value = response
      } else if (response && Array.isArray((response as any).data)) {
        voices.value = (response as any).data
      } else if (response && Array.isArray((response as any).rows)) {
        voices.value = (response as any).rows
      } else {
        voices.value = []
      }
    } catch (apiError) {
      console.warn('api调用失败提示:', apiError)
      message.error('声音列表加载失败')
    }
    
    // 设置当前选中的声音
    if (props.currentVoiceId) {
      selectedVoiceId.value = props.currentVoiceId
      console.log('设置当前声音ID:', props.currentVoiceId)
    } else if (Array.isArray(voices.value) && voices.value.length > 0) {
      selectedVoiceId.value = voices.value[0].id
      console.log('设置默认声音ID:', voices.value[0].id)
    }
    
    console.log('声音列表加载完成，总数:', Array.isArray(voices.value) ? voices.value.length : 0)
  } catch (error) {
    console.error('加载声音列表失败:', error)
    loadError.value = true
    // 不显示错误消息，让用户可以重试
  } finally {
    loading.value = false
  }
}

// 重试加载
const retryLoad = () => {
  loadVoiceList()
}

// 保存声音设置
const handleSave = async () => {
  try {
    saving.value = true
    console.log('开始保存声音设置:', {
      digitalId: props.digitalId,
      voiceId: selectedVoiceId.value
    })
    
    await updateDigitalVoice({
      id: props.digitalId,
      voiceId: selectedVoiceId.value
    }).then((res) => {
      if (res) {
        console.log('声音设置保存成功:', res)
        message.success('声音设置保存成功')
        emit('success')
        modalVisible.value = false
      } else {
        console.log('声音设置保存失败:', res)
        message.error('声音设置保存失败')
      }
    })
  } catch (error) {
    console.error('保存声音设置失败:', error)
    message.error('保存声音设置失败')
  } finally {
    saving.value = false
  }
}

// 取消操作
const handleCancel = () => {
  modalVisible.value = false
}

// 监听弹窗显示状态
watch(() => props.visible, (newVisible) => {
  if (newVisible) {
    loadVoiceList()
    loadVoiceDetail(Number(props.currentVoiceId))
  }
}, { immediate: true })
</script>

<template>
  <n-modal v-model:show="modalVisible" preset="card" style="width: 600px" title="声音设置">
    <template #header>
      <div class="flex items-center space-x-2">
        <n-icon :size="20" color="#3b82f6">
          <VolumeIcon />
        </n-icon>
        <span>声音设置</span>
      </div>
    </template>
    
    <div class="space-y-4">
      <!-- 当前声音信息 -->
      <div class="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
        <h3 class="text-sm font-medium text-gray-900 dark:text-white mb-2">当前声音</h3>
        <div v-if="currentVoice" class="flex items-center space-x-3">
          <n-icon :size="24" color="#3b82f6">
            <VolumeIcon />
          </n-icon>
          <div>
            <div class="font-medium text-gray-900 dark:text-white">{{ currentVoice.voiceName }}</div>
            <div class="text-sm text-gray-500 dark:text-gray-400">
              {{ currentVoice.voiceType === '1' ? '预设音色' : '克隆音色' }}
            </div>
            <div v-if="currentVoice.remark" class="text-xs text-gray-400 mt-1">
              {{ currentVoice.remark }}
            </div>
          </div>
        </div>
        <div v-else class="flex items-center space-x-3 text-gray-500">
          <n-icon :size="24" color="#6b7280">
            <VolumeIcon />
          </n-icon>
          <span class="text-sm">未设置声音</span>
        </div>
      </div>
      
      <!-- 声音选择 -->
      <div>
        <h3 class="text-sm font-medium text-gray-900 dark:text-white mb-3">选择声音</h3>
        
        <div v-if="loading" class="flex justify-center items-center py-8">
          <n-spin size="medium" />
          <span class="ml-3 text-gray-500">加载声音列表中...</span>
        </div>
        
        <div v-else-if="loadError" class="py-8 text-center">
          <div class="text-gray-500 mb-4">
            <n-icon :size="48" color="#6b7280">
              <VolumeIcon />
            </n-icon>
          </div>
          <p class="text-gray-600 dark:text-gray-400 mb-4">声音列表加载失败</p>
          <n-button @click="retryLoad" type="primary" size="small">
            重新加载
          </n-button>
        </div>
        
        <div v-else-if="!Array.isArray(voices) || voices.length === 0" class="py-8">
          <n-empty description="暂无可用声音">
            <template #extra>
              <n-button @click="retryLoad" size="small">
                刷新列表
              </n-button>
            </template>
          </n-empty>
        </div>
        
        <n-radio-group v-else-if="Array.isArray(voices)" v-model:value="selectedVoiceId" class="w-full">
          <n-list class="space-y-2">
            <n-list-item 
              v-for="voice in voices" 
              :key="voice.id"
              class="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg p-3 border border-gray-200 dark:border-gray-700"
              @click="selectedVoiceId = voice.id"
            >
              <div class="flex items-center space-x-3 w-full">
                <n-radio :value="voice.id" />
                <div class="flex items-center space-x-3 flex-1" @click.stop="selectedVoiceId = voice.id">
                  <n-icon :size="20" :color="selectedVoiceId === voice.id ? '#3b82f6' : '#6b7280'">
                    <VolumeIcon />
                  </n-icon>
                  <div class="flex-1">
                    <div class="flex items-center space-x-2 mb-1">
                      <div class="font-medium text-gray-900 dark:text-white">{{ voice.voiceName }}</div>
                      <span 
                        :class="voice.voiceType === '1' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' : 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'"
                        class="px-2 py-0.5 rounded-full text-xs font-medium"
                      >
                        {{ voice.voiceType === '1' ? '预设音色' : '克隆音色' }}
                      </span>
                    </div>
                    <div v-if="voice.remark" class="text-xs text-gray-500 dark:text-gray-400">
                      {{ voice.remark }}
                    </div>
                  </div>
                </div>
              </div>
            </n-list-item>
          </n-list>
        </n-radio-group>
      </div>
    </div>
    
    <template #footer>
      <div class="flex justify-between items-center">
        <div class="text-sm text-gray-500" v-if="!loading && Array.isArray(voices) && voices.length > 0">
          共 {{ voices.length }} 个可用声音
          <span v-if="voices.filter(v => v.voiceType === '1').length > 0" class="ml-2">
            ({{ voices.filter(v => v.voiceType === '1').length }}个预设 + {{ voices.filter(v => v.voiceType === '2').length }}个克隆)
          </span>
        </div>
        <div class="flex space-x-3">
          <n-button @click="handleCancel">取消</n-button>
          <n-button 
            type="primary" 
            :loading="saving"
            :disabled="!selectedVoiceId || loading"
            @click="handleSave"
          >
            保存设置
          </n-button>
        </div>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.n-list-item {
  transition: all 0.2s;
}

.n-list-item:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.1);
}
</style>

