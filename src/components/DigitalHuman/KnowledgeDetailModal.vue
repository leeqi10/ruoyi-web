<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { 
  NModal, 
  NCard, 
  NButton, 
  NList, 
  NListItem, 
  NThing, 
  NIcon,
  NSpin,
  NEmpty,
  NTag,
  NDescriptions,
  NDescriptionsItem,
  useMessage
} from 'naive-ui'
import { 
  Book as BookIcon,
  Calendar as CalendarIcon,
  Person as PersonIcon,
  Settings as SettingsIcon
} from '@vicons/ionicons5'
import { 
  getKnowledgeDetail,
  type KnowledgeInfoVo 
} from '@/api/knowledge'

interface Props {
  visible: boolean
  knowledgeIds: number[]
}

interface Emits {
  (e: 'update:visible', value: boolean): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const message = useMessage()

// 数据状态
const knowledgeList = ref<KnowledgeInfoVo[]>([])
const loading = ref(false)

// 计算属性
const modalVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

// 加载知识库详情
const loadKnowledgeDetails = async () => {
  try {
    loading.value = true
    console.log('开始加载知识库详情，IDs:', props.knowledgeIds)
    
    const promises = props.knowledgeIds.map(id => {
      console.log('请求知识库ID:', id)
      return getKnowledgeDetail(id.toString()).catch(error => {
        console.error(`加载知识库 ${id} 失败:`, error)
        return null
      })
    })
    
    const results = await Promise.all(promises)
    const validResults = results.filter(Boolean)
    console.log('知识库详情加载结果:', validResults)
    
    knowledgeList.value = validResults
    
    if (validResults.length === 0 && props.knowledgeIds.length > 0) {
      message.warning('无法加载知识库详情，请稍后重试')
    }
  } catch (error) {
    console.error('加载知识库详情失败:', error)
    message.error('加载知识库详情失败')
  } finally {
    loading.value = false
  }
}

// 取消操作
const handleCancel = () => {
  modalVisible.value = false
}

// 监听弹窗显示状态
watch(() => props.visible, (newVisible) => {
  if (newVisible && props.knowledgeIds.length > 0) {
    loadKnowledgeDetails()
  }
}, { immediate: true })
</script>

<template>
  <n-modal v-model:show="modalVisible" preset="card" style="width: 700px" title="知识库详情">
    <template #header>
      <div class="flex items-center space-x-2">
        <n-icon :size="20" color="#10b981">
          <BookIcon />
        </n-icon>
        <span>知识库详情</span>
      </div>
    </template>
    
    <div class="space-y-4">
      <div v-if="loading" class="flex justify-center items-center py-8">
        <n-spin size="medium" />
        <span class="ml-3 text-gray-500">加载中...</span>
      </div>
      
      <div v-else-if="knowledgeList.length === 0" class="py-8">
        <n-empty description="暂无关联的知识库" />
      </div>
      
      <div v-else class="space-y-4">
        <n-list>
          <n-list-item 
            v-for="knowledge in knowledgeList" 
            :key="knowledge.id"
            class="border border-gray-200 dark:border-gray-700 rounded-lg p-4 mb-4"
          >
            <n-thing>
              <template #prefix>
                <n-icon :size="24" color="#10b981">
                  <BookIcon />
                </n-icon>
              </template>
              
              <template #header>
                <div class="flex items-center justify-between">
                  <span class="font-medium text-gray-900 dark:text-white">{{ knowledge.kname }}</span>
                  <n-tag 
                    :type="knowledge.share === 1 ? 'success' : 'default'"
                    size="small"
                  >
                    {{ knowledge.share === 1 ? '公开' : '私有' }}
                  </n-tag>
                </div>
              </template>
              
              <template #description>
                <div class="space-y-3">
                  <!-- 基本信息 -->
                  <n-descriptions :column="2" size="small" label-placement="left">
                    <n-descriptions-item label="知识库ID">
                      <span class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.kid }}</span>
                    </n-descriptions-item>
                    <n-descriptions-item label="创建用户ID">
                      <span class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.uid }}</span>
                    </n-descriptions-item>
                    <n-descriptions-item label="创建时间">
                      <div class="flex items-center space-x-1">
                        <n-icon :size="14" color="#6b7280">
                          <CalendarIcon />
                        </n-icon>
                        <span class="text-sm text-gray-600 dark:text-gray-400">
                          {{ new Date(knowledge.createTime).toLocaleString() }}
                        </span>
                      </div>
                    </n-descriptions-item>
                    <n-descriptions-item label="更新时间">
                      <div class="flex items-center space-x-1">
                        <n-icon :size="14" color="#6b7280">
                          <CalendarIcon />
                        </n-icon>
                        <span class="text-sm text-gray-600 dark:text-gray-400">
                          {{ new Date(knowledge.updateTime).toLocaleString() }}
                        </span>
                      </div>
                    </n-descriptions-item>
                  </n-descriptions>
                  
                  <!-- 描述 -->
                  <div v-if="knowledge.description" class="mt-3">
                    <h4 class="text-sm font-medium text-gray-900 dark:text-white mb-1">描述</h4>
                    <p class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.description }}</p>
                  </div>
                  
                  <!-- 配置信息 -->
                  <div class="mt-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <div class="flex items-center space-x-2 mb-2">
                      <n-icon :size="16" color="#6b7280">
                        <SettingsIcon />
                      </n-icon>
                      <h4 class="text-sm font-medium text-gray-900 dark:text-white">配置信息</h4>
                    </div>
                    <n-descriptions :column="2" size="small" label-placement="left">
                      <n-descriptions-item label="检索条数">
                        <span class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.retrieveLimit }}</span>
                      </n-descriptions-item>
                      <n-descriptions-item label="文本块大小">
                        <span class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.textBlockSize }}</span>
                      </n-descriptions-item>
                      <n-descriptions-item label="向量库模型">
                        <span class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.vectorModelName }}</span>
                      </n-descriptions-item>
                      <n-descriptions-item label="向量化模型">
                        <span class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.embeddingModelName }}</span>
                      </n-descriptions-item>
                      <n-descriptions-item v-if="knowledge.overlapChar" label="重叠字符数">
                        <span class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.overlapChar }}</span>
                      </n-descriptions-item>
                      <n-descriptions-item v-if="knowledge.knowledgeSeparator" label="知识分隔符">
                        <span class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.knowledgeSeparator }}</span>
                      </n-descriptions-item>
                    </n-descriptions>
                  </div>
                  
                  <!-- 系统提示词 -->
                  <div v-if="knowledge.systemPrompt" class="mt-3">
                    <h4 class="text-sm font-medium text-gray-900 dark:text-white mb-1">系统提示词</h4>
                    <div class="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <p class="text-sm text-gray-700 dark:text-gray-300">{{ knowledge.systemPrompt }}</p>
                    </div>
                  </div>
                  
                  <!-- 备注 -->
                  <div v-if="knowledge.remark" class="mt-3">
                    <h4 class="text-sm font-medium text-gray-900 dark:text-white mb-1">备注</h4>
                    <p class="text-sm text-gray-600 dark:text-gray-400">{{ knowledge.remark }}</p>
                  </div>
                </div>
              </template>
            </n-thing>
          </n-list-item>
        </n-list>
      </div>
    </div>
    
    <template #footer>
      <div class="flex justify-end">
        <n-button @click="handleCancel">关闭</n-button>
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
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.1);
}
</style>
