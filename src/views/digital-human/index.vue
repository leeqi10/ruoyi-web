<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { NAvatar, NCard, NButton, NTabs, NTabPane, NSpin, NEmpty } from 'naive-ui'
import { useRouter } from 'vue-router'
import { getDigitalHumanList, getRecentDigitalHumans, type DigitalHumanVo } from '@/api/digitalHuman'

const router = useRouter()

// 数字人数据
const digitalHumans = ref<DigitalHumanVo[]>([])
const recentHumans = ref<DigitalHumanVo[]>([])
const loading = ref(false)
const refreshing = ref(false)
const finished = ref(false)

// 分页参数
const pagination = ref({
  pageNum: 1,
  pageSize: 10,
  total: 0
})

const activeTab = ref('recent')

// 加载数字人列表
const loadDigitalHumans = async (refresh = false) => {
  if (loading.value) return
  
  try {
    loading.value = true
    
    if (refresh) {
      pagination.value.pageNum = 1
      finished.value = false
    }
    
    const response = await getDigitalHumanList({
      pageNum: pagination.value.pageNum,
      pageSize: pagination.value.pageSize
    })
    
    if (response && response.code === 200) {
      const newData = response.rows || []
      console.log('API响应数据:', { 
        total: response.total, 
        newDataLength: newData.length, 
        currentLength: digitalHumans.value.length,
        refresh 
      })
      
      if (refresh) {
        digitalHumans.value = newData
      } else {
        digitalHumans.value = [...digitalHumans.value, ...newData]
      }
      
      pagination.value.total = response.total
      
      // 判断是否还有更多数据
      if (digitalHumans.value.length >= pagination.value.total) {
        finished.value = true
        console.log('所有数据已加载完成')
      }
    } else {
      console.error('API响应错误:', response)
    }
  } catch (error) {
    console.error('加载数字人列表失败:', error)
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

// 加载最近访问的数字人
const loadRecentHumans = async () => {
  try {
    const response = await getRecentDigitalHumans(10)
    if (Array.isArray(response)) {
      recentHumans.value = response
    }
  } catch (error) {
    console.error('加载最近访问数字人失败:', error)
  }
}

// 下拉刷新
const handleRefresh = async () => {
  refreshing.value = true
  if (activeTab.value === 'recent') {
    await loadRecentHumans()
  } else {
    await loadDigitalHumans(true)
  }
}

// 加载更多
const handleLoadMore = () => {
  console.log('handleLoadMore 被调用', { 
    loading: loading.value, 
    finished: finished.value, 
    activeTab: activeTab.value,
    pageNum: pagination.value.pageNum,
    total: pagination.value.total
  })
  
  if (!loading.value && !finished.value && activeTab.value === 'market') {
    pagination.value.pageNum++
    console.log('开始加载下一页，页码:', pagination.value.pageNum)
    loadDigitalHumans()
  }
}

const handleExport = (id: number) => {
  const human = getCurrentHumans().find(h => h.id === id)
  if (human) {
    console.log('导出数字人:', human.name)
    // 这里可以添加导出逻辑
  }
}

const handleCardClick = (id: number) => {
  console.log('点击数字人卡片，ID:', id)
  router.push(`/digital-human/detail/${id}`)
}

// 获取当前显示的数字人列表
const getCurrentHumans = () => {
  return activeTab.value === 'recent' ? recentHumans.value : digitalHumans.value
}

const tabOptions = [
  { label: '最近', key: 'recent' },
  { label: '市场', key: 'market' }
]

// 监听tab切换
const handleTabChange = (value: string) => {
  activeTab.value = value
  if (value === 'recent') {
    loadRecentHumans()
  } else if (value === 'market') {
    // 每次切换到市场标签都重新加载，确保有数据
    loadDigitalHumans(true)
  }
}

// 触摸事件处理
const scrollContainer = ref<HTMLElement>()
let startY = 0
let startTime = 0
let isScrolling = false

const handleTouchStart = (e: TouchEvent) => {
  if (scrollContainer.value && scrollContainer.value.scrollTop === 0) {
    startY = e.touches[0].clientY
    startTime = Date.now()
    isScrolling = false
  }
}

const handleTouchMove = (e: TouchEvent) => {
  if (!scrollContainer.value || scrollContainer.value.scrollTop > 0) return
  
  const currentY = e.touches[0].clientY
  const deltaY = currentY - startY
  
  if (deltaY > 0 && !isScrolling) {
    isScrolling = true
    // 可以在这里添加下拉提示效果
  }
}

const handleTouchEnd = (e: TouchEvent) => {
  if (!isScrolling) return
  
  const endY = e.changedTouches[0].clientY
  const deltaY = endY - startY
  const deltaTime = Date.now() - startTime
  
  // 如果下拉距离超过50px且时间小于500ms，触发刷新
  if (deltaY > 50 && deltaTime < 500 && !refreshing.value) {
    handleRefresh()
  }
  
  isScrolling = false
}

// 滚动到底部加载更多
const handleScroll = () => {
  if (!scrollContainer.value) return
  
  const { scrollTop, scrollHeight, clientHeight } = scrollContainer.value
  
  // 距离底部50px时触发加载更多
  if (scrollTop + clientHeight >= scrollHeight - 50) {
    console.log('触发滚动加载更多', { scrollTop, scrollHeight, clientHeight, activeTab: activeTab.value })
    handleLoadMore()
  }
}

onMounted(() => {
  // 默认加载最近访问的数字人
  loadRecentHumans()
})

// 简单的性格类型图标（占位），可按需替换为真正的 SVG
const getDeptEmoji = (personalityType: string) => {
  if (!personalityType) return '🧭'
  if (personalityType.includes('INTJ') || personalityType.includes('建筑师')) return '🏗️'
  if (personalityType.includes('ENFP') || personalityType.includes('竞选者')) return '🎭'
  if (personalityType.includes('ISTJ') || personalityType.includes('物流师')) return '📋'
  if (personalityType.includes('ESFP') || personalityType.includes('娱乐家')) return '🎪'
  if (personalityType.includes('INFP') || personalityType.includes('调停者')) return '🕊️'
  if (personalityType.includes('ESTJ') || personalityType.includes('总经理')) return '👔'
  if (personalityType.includes('ISFJ') || personalityType.includes('守护者')) return '🛡️'
  if (personalityType.includes('ENTP') || personalityType.includes('辩论家')) return '💡'
  return '🤖'
}
</script>

<template>
  <div class="h-full bg-gray-50 dark:bg-[#1a1a1a]">
    <!-- 头部导航 -->
    <div class="bg-white dark:bg-[#25272d] shadow-sm border border-gray-300 dark:border-gray-600 rounded-lg mx-4 mt-4">
      <div class="flex items-center justify-between px-4 py-3">
        <div class="flex items-center space-x-4">
          <div class="flex items-center space-x-2">
            <div class="w-6 h-6 bg-blue-500 rounded flex items-center justify-center">
              <span class="text-white text-sm font-bold">AI</span>
            </div>
          </div>
          <n-tabs v-model:value="activeTab" type="line" size="small" class="tabs-wrapper" @update:value="handleTabChange">
            <n-tab-pane 
              v-for="tab in tabOptions" 
              :key="tab.key" 
              :tab="tab.label" 
              :name="tab.key"
            />
          </n-tabs>
        </div>
      </div>
    </div>

    <!-- 主要内容区域 -->
    <div 
      ref="scrollContainer"
      class="flex-1 overflow-auto p-4"
      style="height: calc(100vh - 120px);"
      @touchstart="handleTouchStart"
      @touchmove="handleTouchMove"
      @touchend="handleTouchEnd"
      @scroll="handleScroll"
    >
      <!-- 刷新提示 -->
      <div v-if="refreshing" class="flex justify-center py-4">
        <n-spin size="small" />
        <span class="ml-2 text-gray-500">正在刷新...</span>
      </div>
      
      <!-- 数字人列表 -->
      <div class="w-full space-y-4">
        <template v-if="getCurrentHumans().length > 0">
          <n-card 
            v-for="human in getCurrentHumans()" 
            :key="human.id"
            class="hover:shadow-lg transition-shadow duration-300 cursor-pointer"
            @click="handleCardClick(human.id)"
          >
            <div class="flex items-center space-x-4">
              <!-- 头像 -->
              <n-avatar 
                :src="human.avatar" 
                size="large" 
                round
                class="flex-shrink-0"
              />
              
              <!-- 信息区域 -->
              <div class="flex-1 min-w-0">
                <div class="flex items-center space-x-2 mb-1">
                  <h3 class="text-lg font-semibold text-gray-900 dark:text-white truncate">
                    {{ human.name }}
                  </h3>
                </div>
                
                <p class="text-sm text-gray-600 dark:text-gray-300 truncate mb-1">
                  {{ human.description }}
                </p>
                
                <div v-if="human.personalityType" class="flex items-center gap-2 mb-1">
                  <div class="w-8 h-8 rounded-full bg-gray-100 dark:bg-[#2c2f35] flex items-center justify-center text-base">
                    {{ getDeptEmoji(human.personalityType) }}
                  </div>
                  <p class="text-sm text-blue-600 dark:text-blue-400 font-medium">
                    {{ human.personalityType }}
                  </p>
                </div>
                
                <!-- 知识库数量 -->
                <div v-if="human.knowledgeCount > 0" class="flex items-center mt-1">
                  <span class="text-xs text-gray-500">知识库: {{ human.knowledgeCount }}个</span>
                </div>
              </div>
              
              <!-- 导出按钮 -->
              <div class="flex-shrink-0">
                <n-button 
                  type="success" 
                  size="small"
                  strong
                  round
                  @click.stop="handleExport(human.id)"
                >
                  导出
                </n-button>
              </div>
            </div>
          </n-card>
        </template>
        
        <!-- 空状态 -->
        <template v-else-if="!loading">
          <n-empty description="暂无数字人数据" class="py-8" />
        </template>
      </div>
      
      <!-- 加载更多 -->
      <div v-if="loading && !refreshing" class="flex justify-center py-4">
        <n-spin size="small" />
        <span class="ml-2 text-gray-500">加载中...</span>
      </div>
      
      <!-- 没有更多数据提示 -->
      <div v-if="finished && activeTab === 'market' && digitalHumans.length > 0" class="text-center py-4 text-gray-500">
        没有更多数据了
      </div>
      
      <!-- 调试信息
      <div v-if="activeTab === 'market'" class="text-center py-2 text-xs text-gray-400">
        调试信息: 页码{{ pagination.pageNum }}/{{ Math.ceil(pagination.total / pagination.pageSize) }}, 
        总数{{ pagination.total }}, 
        已加载{{ digitalHumans.length }}条, 
        状态: {{ loading ? '加载中' : finished ? '已完成' : '可加载' }}
        <br>
        <button 
          @click="handleLoadMore" 
          :disabled="loading || finished"
          class="mt-2 px-3 py-1 bg-blue-500 text-white text-xs rounded disabled:bg-gray-300"
        >
          手动加载更多
        </button>
      </div> -->
    </div>

  </div>
</template>

<style scoped>
.n-card {
  border-radius: 12px;
  border: 1px solid #e5e7eb;
}

.dark .n-card {
  border-color: #374151;
}

.n-card:hover {
  border-color: #3b82f6;
}

/* tabs 样式微调为绿色下划线与激活色 */
.tabs-wrapper {
  --n-bar-color: #22c55e;
  --n-tab-text-color-active: #16a34a;
  --n-tab-text-color: #6b7280;
}
</style>
