<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { 
  NAvatar, 
  NIcon,
  useMessage
} from 'naive-ui'
import { 
  Close as CloseIcon,
  Chatbubbles as ChatIcon,
  MicOff as MicOffIcon,
  Call as CallIcon,
  Mic as MicIcon
} from '@vicons/ionicons5'
import { sendDigitalVoiceMessage, getDigitalHumanDetail, type DigitalChatRequest, type DigitalHumanVo } from '@/api/digitalHuman'
import Recorder from 'js-audio-recorder'

const route = useRoute()
const router = useRouter()
const message = useMessage()

// 数字人信息
const digitalHuman = ref<DigitalHumanVo | null>(null)
const loading = ref(false)

// 通话状态
const isMuted = ref(true)
const isRecording = ref(false)
const isSpeaking = ref(false)
const isConnected = ref(false)
const sessionId = ref<number | undefined>()

// 音频相关
let recorder: Recorder | null = null
let audioContext: AudioContext | null = null
let audioQueue: ArrayBuffer[] = []
let isPlaying = false
let abortController: AbortController | null = null

// 录音状态
const recordingDuration = ref(0)
const recordingVolume = ref(0)

// 文本显示
const currentText = ref('')
const isReceivingText = ref(false)

const handleClose = () => {
  stopCall()
  router.back()
}

const handleEndCall = () => {
  stopCall()
  router.back()
}

const handleToggleMute = () => {
  isMuted.value = !isMuted.value
  if (isMuted.value) {
    stopRecording()
  }
}

const handlePushToTalk = () => {
  if (isRecording.value) {
    stopRecording()
  } else {
    startRecording()
  }
}

const handleChat = () => {
  if (digitalHuman.value) {
    router.push(`/digital-human/chat/${digitalHuman.value.id}`)
  }
}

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

// 开始录音
const startRecording = async () => {
  if (isMuted.value) {
    message.warning('请先取消静音')
    return
  }

  try {
    // 创建录音器实例
    recorder = new Recorder({
      sampleBits: 16,        // 采样位数
      sampleRate: 16000,     // 采样率
      numChannels: 1,        // 声道数
      compiling: false,      // 是否边录边转换
    })

    // 监听录音进度
    recorder.onprogress = (params) => {
      recordingDuration.value = params.duration
      recordingVolume.value = params.vol
      console.log('录音进度:', params)
    }

    // 开始录音
    await recorder.start()
    isRecording.value = true
    isSpeaking.value = false
    
    console.log('开始录音...')
    message.info('开始录音，请说话...')
    
  } catch (error: any) {
    console.error('录音失败:', error)
    
    if (error.name === 'NotAllowedError') {
      message.error('麦克风权限被拒绝，请在浏览器设置中允许麦克风访问')
    } else if (error.name === 'NotFoundError') {
      message.error('未找到麦克风设备')
    } else if (error.name === 'NotSupportedError') {
      message.error('您的浏览器不支持录音功能')
    } else {
      message.error('无法访问麦克风，请检查权限设置')
    }
  }
}

// 停止录音
const stopRecording = () => {
  if (recorder) {
    try {
      recorder.stop()
      const audioBlob = recorder.getWAVBlob()
      console.log('录音完成，总大小:', audioBlob.size)
      
      if (audioBlob.size > 0) {
        sendAudioMessage(audioBlob)
      } else {
        message.warning('录音时间太短，请重新录音')
      }
    } catch (error) {
      console.error('停止录音失败:', error)
      message.error('停止录音失败')
    }
  }
  isRecording.value = false
  recordingDuration.value = 0
  recordingVolume.value = 0
}

// 发送音频消息
const sendAudioMessage = async (audioBlob: Blob) => {
  try {
    if (!digitalHuman.value) {
      message.error('数字人信息不存在')
      return
    }
    
    const requestData: DigitalChatRequest = {
      digitalHumanId: digitalHuman.value.id,
      messageType: '2',
      sessionId: sessionId.value,
      sessionType: '2',
      outputType: '2'
    }
    
    // 创建新的AbortController
    abortController = new AbortController()
    
    await sendDigitalVoiceMessage(requestData, audioBlob, {
      signal: abortController.signal,
      onMessage: (text: string) => {
        if (text) {
          currentText.value += text
          isReceivingText.value = true
        }
      },
      onAudio: (audioData: ArrayBuffer) => {
        playAudio(audioData)
      },
      onError: (error: any) => {
        console.error('语音通话错误:', error)
        message.error('语音通话出现错误')
        isReceivingText.value = false
      }
    })
    
  } catch (error) {
    console.error('发送音频失败:', error)
    message.error('发送语音失败')
  }
}

// 播放音频
const playAudio = async (audioData: ArrayBuffer) => {
  try {
    if (!audioContext) {
      audioContext = new AudioContext()
    }
    
    if (audioContext.state === 'suspended') {
      await audioContext.resume()
    }
    
    const audioBuffer = await audioContext.decodeAudioData(audioData.slice(0))
    const source = audioContext.createBufferSource()
    source.buffer = audioBuffer
    source.connect(audioContext.destination)
    
    source.onended = () => {
      isPlaying = false
      processAudioQueue()
    }
    
    isPlaying = true
    isSpeaking.value = true
    source.start()
    
  } catch (error) {
    console.error('播放音频失败:', error)
    isPlaying = false
    isSpeaking.value = false
  }
}

// 处理音频队列
const processAudioQueue = () => {
  if (audioQueue.length > 0 && !isPlaying) {
    const audioData = audioQueue.shift()!
    playAudio(audioData)
  }
}

// 开始通话
const startCall = async () => {
  try {
    isConnected.value = true
    currentText.value = ''
    isReceivingText.value = false
    
    // 这里可以添加开始通话的逻辑
    message.success('通话已连接')
    
  } catch (error) {
    console.error('开始通话失败:', error)
    message.error('开始通话失败')
  }
}

// 停止通话
const stopCall = () => {
  isConnected.value = false
  isRecording.value = false
  isSpeaking.value = false
  isReceivingText.value = false
  
  if (abortController) {
    abortController.abort()
    abortController = null
  }
  
  if (recorder) {
    try {
      recorder.stop()
      recorder.destroy()
    } catch (error) {
      console.error('停止录音器失败:', error)
    }
    recorder = null
  }
  
  if (audioContext) {
    audioContext.close()
    audioContext = null
  }
  
  audioQueue = []
  isPlaying = false
  recordingDuration.value = 0
  recordingVolume.value = 0
}

onMounted(async () => {
  const id = route.params.id
  console.log('加载通话界面:', id)
  
  // 获取数字人详情
  if (id) {
    await loadDigitalHumanDetail(Number(id))
  } else {
    message.error('数字人ID不存在')
    router.back()
    return
  }
  
  // 自动开始通话
  await nextTick()
  startCall()
  
  // 测试语音通话接口（可选）
  // testVoiceChat()
  
  // 测试录音功能
  // testRecording()
})


// 测试录音功能
const testRecording = async () => {
  console.log('测试录音功能...')
  
  try {
    // 创建测试录音器
    const testRecorder = new Recorder({
      sampleBits: 16,
      sampleRate: 16000,
      numChannels: 1,
      compiling: false,
    })

    testRecorder.onprogress = (params) => {
      console.log('测试录音进度:', params)
    }

    await testRecorder.start()
    console.log('测试录音开始成功')
    
    // 3秒后停止
    setTimeout(() => {
      testRecorder.stop()
      const blob = testRecorder.getWAVBlob()
      console.log('测试录音完成，大小:', blob.size)
      testRecorder.destroy()
    }, 3000)
    
  } catch (error) {
    console.error('测试录音失败:', error)
  }
}

onUnmounted(() => {
  stopCall()
})
</script>

<template>
  <div class="h-full bg-black text-white flex flex-col">
    <!-- 加载状态 -->
    <div v-if="loading" class="h-full flex items-center justify-center">
      <div class="text-center">
        <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
        <p class="text-white text-opacity-70">加载数字人信息中...</p>
      </div>
    </div>
    
    <!-- 主要内容 -->
    <div v-else-if="digitalHuman" class="h-full flex flex-col">
      <!-- 头部控制栏 -->
      <div class="relative flex items-center px-4 py-3 bg-black bg-opacity-50">
        <button 
          @click="handleClose"
          class="w-8 h-8 flex items-center justify-center text-white hover:bg-white hover:bg-opacity-20 rounded-full z-10"
        >
          <n-icon><CloseIcon /></n-icon>
        </button>
        
        <h1 class="absolute left-1/2 transform -translate-x-1/2 text-lg font-medium">{{ digitalHuman.name }}</h1>
      </div>

    <!-- 主要内容区域 -->
    <div class="flex-1 flex flex-col items-center justify-center px-4">
      <!-- 数字人头像 -->
      <div class="mb-6 relative">
        <n-avatar 
          :src="digitalHuman.avatar || '/src/assets/avatar.jpg'" 
          :size="120" 
          round
          class="border-4 border-white border-opacity-30 transition-all duration-300"
          :class="isSpeaking ? 'scale-105 shadow-lg shadow-blue-500/50' : ''"
        />
        <!-- 通话状态指示器 -->
        <div 
          v-if="isConnected"
          class="absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center"
        >
          <div class="w-2 h-2 bg-white rounded-full animate-pulse"></div>
        </div>
      </div>

      <!-- 数字人姓名和状态 -->
      <div class="text-center mb-4">
        <h2 class="text-xl font-medium mb-2">{{ digitalHuman.name }}</h2>
        <p class="text-sm text-white text-opacity-70">
          {{ isConnected ? '通话中' : '连接中...' }}
        </p>
        <p v-if="digitalHuman.description" class="text-xs text-white text-opacity-60 mt-1">
          {{ digitalHuman.description }}
        </p>
      </div>

      <!-- 实时文本显示 -->
      <div 
        v-if="currentText || isReceivingText"
        class="text-center mb-8 max-w-md bg-white bg-opacity-10 rounded-lg p-4 backdrop-blur-sm"
      >
        <p class="text-white text-opacity-90 leading-relaxed">
          {{ currentText }}
          <span v-if="isReceivingText" class="animate-pulse">|</span>
        </p>
      </div>

      <!-- 活动描述 -->
      <div v-else class="text-center mb-8 max-w-md">
        <p class="text-white text-opacity-90 leading-relaxed">
          {{ digitalHuman.systemPrompt || '正在等待您的语音输入...' }}
        </p>
      </div>

      <!-- 语音活动指示器 -->
      <div class="flex space-x-2 mb-12">
        <div 
          v-for="i in 5" 
          :key="i"
          class="w-2 h-2 bg-white rounded-full transition-all duration-200"
          :class="isSpeaking ? 'bg-opacity-100 animate-pulse' : 'bg-opacity-30'"
          :style="{ animationDelay: `${i * 0.1}s` }"
        ></div>
      </div>
    </div>

    <!-- 控制面板 -->
    <div class="px-4 pb-8">
      <!-- 第一行控制按钮 -->
      <div class="flex items-center justify-center space-x-6 mb-6">
        <button 
          @click="handleChat"
          class="w-12 h-12 bg-white bg-opacity-20 rounded-full flex items-center justify-center hover:bg-opacity-30 transition-all"
          title="切换到文字聊天"
        >
          <n-icon size="20"><ChatIcon /></n-icon>
        </button>
        
        <button 
          @click="handleToggleMute"
          :class="isMuted ? 'bg-white bg-opacity-20' : 'bg-red-500'"
          class="w-12 h-12 rounded-full flex items-center justify-center hover:bg-opacity-30 transition-all"
          :title="isMuted ? '取消静音' : '静音'"
        >
          <n-icon size="20">
            <MicOffIcon v-if="isMuted" />
            <MicIcon v-else />
          </n-icon>
        </button>

         <!-- 挂断按钮 -->
         <button 
          @click="handleEndCall"
          class="w-12 h-12 bg-red-500 rounded-full flex items-center justify-center hover:bg-red-600 transition-all shadow-lg"
          title="结束通话"
        >
          <n-icon size="24" color="white">
            <CallIcon />
          </n-icon>
        </button>
      </div>

      <!-- 第二行主要控制按钮 -->
      <div class="flex items-center justify-center space-x-6">
        <!-- 按住说话按钮 -->
        <button 
          @click="handlePushToTalk"
          :disabled="!isConnected || isMuted"
          :class="[
            isRecording ? 'bg-red-500' : 'bg-gradient-to-r from-blue-500 to-purple-600',
            (!isConnected || isMuted) ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90'
          ]"
          class="flex-1 max-w-xs h-14 rounded-2xl flex items-center justify-center space-x-2 font-medium transition-all shadow-lg"
        >
          <n-icon size="20" color="white">
            <MicIcon />
          </n-icon>
          <span>
            {{ !isConnected ? '连接中...' : isMuted ? '请先取消静音' : isRecording ? '松开结束' : '按住说话' }}
          </span>
        </button>
      </div>

      <!-- 状态提示 -->
      <div class="mt-4 text-center">
        <p class="text-xs text-white text-opacity-60">
          {{ isRecording ? `正在录音... ${recordingDuration.toFixed(1)}s` : isSpeaking ? '数字人正在说话...' : isReceivingText ? '正在接收回复...' : '点击按钮开始对话' }}
        </p>
        <!-- 录音音量指示器 -->
        <div v-if="isRecording" class="mt-2 flex justify-center">
          <div class="w-32 h-2 bg-white bg-opacity-20 rounded-full overflow-hidden">
            <div 
              class="h-full bg-green-500 transition-all duration-100"
              :style="{ width: `${Math.min(recordingVolume * 2, 100)}%` }"
            ></div>
          </div>
        </div>
      </div>
    </div>

      <!-- 底部声明 -->
      <div class="px-4 pb-4 text-center">
        <p class="text-xs text-white text-opacity-60">
          对话为AI情景模拟,非真实场景
        </p>
      </div>
    </div>
    
    <!-- 错误状态 -->
    <div v-else class="h-full flex items-center justify-center">
      <div class="text-center">
        <p class="text-white text-opacity-70">数字人信息加载失败</p>
        <button 
          @click="router.back()"
          class="mt-4 px-4 py-2 bg-white bg-opacity-20 rounded-lg hover:bg-opacity-30 transition-all"
        >
          返回
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 自定义动画效果 */
@keyframes pulse {
  0%, 100% {
    opacity: 0.3;
  }
  50% {
    opacity: 1;
  }
}

.animate-pulse {
  animation: pulse 2s infinite;
}
</style>
