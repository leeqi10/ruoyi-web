import request from '@/utils/request/req'
import { gptGetUrl, getHeaderAuthorization } from './openapi'

// 数字人查询参数接口
export interface DigitalHumanQueryParams {
  pageNum?: number
  pageSize?: number
  name?: string
  avatar?: string
  description?: string
  personalityType?: string
  systemPrompt?: string
  voiceId?: string
  knowledgeIds?: number[]
  orderByColumn?: string
  isAsc?: string
}

// 数字人信息接口
export interface DigitalHumanVo {
  id: number
  userId: number
  name: string
  avatar: string
  description: string
  personalityType: string
  systemPrompt: string
  voiceId: string
  voiceName: string
  voiceType: string
  voiceConfig: string
  createTime: string
  updateTime: string
  remark: string
  knowledgeList: any[]
  knowledgeCount: number
}

// 分页查询结果接口
export interface TableDataInfo<T> {
  total: number
  rows: T[]
  code: number
  msg: string
}

/**
 * 查询数字人列表
 */
export function getDigitalHumanList(params: DigitalHumanQueryParams): Promise<TableDataInfo<DigitalHumanVo>> {
  return request({
    url: '/digital/list',
    method: 'get',
    params
  })
}

/**
 * 查询数字人详情
 */
export function getDigitalHumanDetail(id: number): Promise<DigitalHumanVo> {
  return request({
    url: `/digital/detail/${id}`,
    method: 'get'
  })
}

/**
 * 查询用户最近访问的数字人列表
 */
export function getRecentDigitalHumans(limit: number = 10): Promise<DigitalHumanVo[]> {
  return request({
    url: '/digital/recent',
    method: 'get',
    params: { limit }
  })
}

// 声音相关接口
export interface VoiceVo {
  id: string
  voiceName: string
  voiceType: string // 1: 预设音色, 2: 克隆音色
  remark?: string
  voiceConfig?: string
  sampleAudioUrl?: string
}

export interface VoiceUpdateReq {
  id: number
  voiceId: string
}

/**
 * 查询数字人声音详情
 */
export function getDigitalVoiceDetail(id: number): Promise<VoiceVo> {
  return request({
    url: `/digital/detail/voice/detail/${id}`,
    method: 'get'
  })
}

/**
 * 查询声音列表
 */
export function getVoiceList(): Promise<VoiceVo[]> {
  return request({
    url: '/digital/detail/voice/list',
    method: 'get'
  })
}

/**
 * 更新数字人声音设置
 */
export function updateDigitalVoice(data: VoiceUpdateReq): Promise<any> {
  return request({
    url: '/digital/detail/voice/update/digital',
    method: 'put',
    data
  })
}

// 数字人会话相关接口 - 根据OpenAPI规范更新
export interface DigitalHumanSessionVo {
  id: number
  userId: number
  digitalHumanId: number
  digitalHumanName: string
  digitalHumanAvatar: string
  sessionType: string  // 会话类型(1-文字聊天 2-语音通话)
  title: string  // 会话标题
  lastMessage: string  // 最后一条消息
  messageCount: number  // 消息数量
  duration: number  // 通话时长(秒)
  status: string  // 状态(0-结束 1-进行中)
  createTime: string
  updateTime: string
}

export interface DigitalHumanSessionQueryParams {
  createDept?: number
  createBy?: number
  createTime?: string
  updateBy?: number
  updateTime?: string
  params?: any
  id?: number
  userId?: number
  digitalHumanId?: number
  sessionType?: string
  title?: string
  lastMessage?: string
  messageCount?: number
  duration?: number
  status?: string
}

// 保持向后兼容的别名
export type ChatSessionVo = DigitalHumanSessionVo
export type ChatSessionQueryParams = DigitalHumanSessionQueryParams

/**
 * 查询数字人会话信息列表（不分页）
 * 根据OpenAPI规范：/digital/session/all
 */
export function getDigitalHumanSessionList(params?: DigitalHumanSessionQueryParams): Promise<DigitalHumanSessionVo[]> {
  return request({
    url: '/digital/session/all',
    method: 'get',
    params
  })
}

/**
 * 查询会话管理列表 - 保持向后兼容
 * @deprecated 请使用 getDigitalHumanSessionList
 */
export function getChatSessionList(params: DigitalHumanSessionQueryParams): Promise<TableDataInfo<DigitalHumanSessionVo>> {
  return request({
    url: '/system/session/list',
    method: 'get',
    params
  })
}

/**
 * 获取会话管理详细信息
 */
export function getChatSessionDetail(id: number): Promise<DigitalHumanSessionVo> {
  return request({
    url: `/system/session/${id}`,
    method: 'get'
  })
}

// 消息相关接口
export interface ChatMessageVo {
  id: number
  sessionId: number
  messageType: 'user' | 'ai'  // 消息类型：用户消息或AI回复
  role: 'user' | 'assistant'  // 角色：用户或助手
  content: string
  createTime: string
  updateTime?: string
  remark?: string
  userId?: number
  digitalHumanId?: number
  audioUrl?: string
  audioDuration?: number
  modelName?: string
  tokens?: number
}

export interface ChatMessageQueryParams {
  sessionId: number  // 会话ID，必需参数
  pageNum?: number
  pageSize?: number
  messageType?: 'user' | 'ai'
  orderByColumn?: string
  isAsc?: string
}

/**
 * 查询消息列表 - 支持分页
 */
export function getChatMessageList(params: ChatMessageQueryParams): Promise<TableDataInfo<ChatMessageVo>> {
  return request({
    url: '/digital/message/list',
    method: 'get',
    params
  })
}

// WebSocket消息接口 - 预留给后端WebSocket消息分发使用
export interface WebSocketMessage {
  type: 'message' | 'typing' | 'system'  // 消息类型
  sessionId: number
  content: string
  messageType?: 'user' | 'ai'
  timestamp: string
  messageId?: number
}

/**
 * WebSocket消息处理器类型 - 预留接口
 */
export type WebSocketMessageHandler = (message: WebSocketMessage) => void

/**
 * WebSocket连接管理 - 预留接口
 */
export interface WebSocketManager {
  connect(sessionId: number): void
  disconnect(): void
  sendMessage(content: string, messageType: 'user' | 'ai'): void
  onMessage(handler: WebSocketMessageHandler): void
  onError(handler: (error: Event) => void): void
  onClose(handler: () => void): void
}

// 数字人聊天请求接口 - 根据OpenAPI规范更新
export interface DigitalChatRequest {
  sessionId?: number  // 会话ID（可选，如果不传则创建新会话）
  digitalHumanId: number  // 数字人ID（必填）
  content?: string  // 消息内容（文本消息时必填）
  messageType: '1' | '2'  // 消息类型：1-文本 2-语音
  sessionType?: '1' | '2'  // 会话类型：1-文字聊天 2-语音通话，默认'1'
  audioFile?: string  // 语音文件（语音消息时需要）
  model?: string  // 使用的AI模型（可选）
  outputType?: '1' | '2'  // 输出类型：1-文本 2-文本+语音，默认'1'
}

// 数字人聊天响应接口
export interface DigitalChatResponse {
  id: string
  object: string
  created: number
  model: string
  choices: Array<{
    index: number
    delta: {
      role?: string
      content?: string
    }
    finish_reason?: string
  }>
}

/**
 * 数字人聊天发送接口 - 支持流式返回
 * 根据OpenAPI规范实现，支持文本和语音输入
 */
export async function sendDigitalChatMessage(
  data: DigitalChatRequest,
  options?: {
    signal?: AbortSignal
    onMessage?: (data: string) => void
    onError?: (error: any) => void
  }
): Promise<void> {
  // 动态导入fetchSSE
  const { fetchSSE } = await import('@/api/sse/fetchsse')
  
  // 使用统一的URL处理方式
  const url = gptGetUrl('/digital/chat/send')
  
  // 使用统一的请求头处理方式
  let headers = {
    'Content-Type': 'application/json;charset=UTF-8',
    'Accept': 'text/event-stream'
  }
  headers = { ...headers, ...getHeaderAuthorization() }
  
  // 构建符合OpenAPI规范的请求数据
  const requestData = {
    sessionId: data.sessionId,
    digitalHumanId: data.digitalHumanId,
    content: data.content,
    messageType: data.messageType,
    sessionType: data.sessionType || '1',  // 默认文字聊天
    audioFile: data.audioFile,
    model: data.model,
    outputType: data.outputType || '1'  // 默认文本输出
  }
  
  try {
    await fetchSSE(url, {
      method: 'POST',
      headers,
      signal: options?.signal,
      onMessage: async (data: string) => {
        if (data === '[DONE]') {
          options?.onMessage?.('')
        } else {
          try {
            // 解析流式响应数据
            const obj = JSON.parse(data)
            // 根据OpenAPI规范，响应是SseEmitter，需要解析实际的流式数据
            const content = obj.choices?.[0]?.delta?.content || obj.choices?.[0]?.delta?.reasoning_content || obj.content || ''
            options?.onMessage?.(content)
          } catch {
            // 如果不是JSON格式，直接传递原始数据
            options?.onMessage?.(data)
          }
        }
      },
      onError: (error) => {
        console.error('数字人聊天错误:', error)
        options?.onError?.(error)
      },
      body: JSON.stringify(requestData)
    })
  } catch (error) {
    console.error('数字人聊天请求失败:', error)
    options?.onError?.(error)
  }
}

/**
 * 数字人语音通话接口 - 支持实时语音输入输出
 * 根据OpenAPI规范：/digital/chat/voice (multipart/form-data)
 */
export async function sendDigitalVoiceMessage(
  data: DigitalChatRequest,
  audioBlob?: Blob,
  options?: {
    signal?: AbortSignal
    onMessage?: (data: string) => void
    onAudio?: (audioData: ArrayBuffer) => void
    onError?: (error: any) => void
  }
): Promise<void> {
  // 动态导入fetchSSE
  const { fetchSSE } = await import('@/api/sse/fetchsse')
  
  // 使用统一的URL处理方式
  const url = gptGetUrl('/digital/chat/voice')
  
  // 构建FormData
  const formData = new FormData()
  
  if (data.sessionId) {
    formData.append('sessionId', data.sessionId.toString())
  }
  formData.append('digitalHumanId', data.digitalHumanId.toString())
  
  if (data.content) {
    formData.append('content', data.content)
  }
  
  formData.append('messageType', data.messageType)
  
  if (data.sessionType) {
    formData.append('sessionType', data.sessionType)
  }
  
  if (audioBlob) {
    formData.append('audioFile', audioBlob, 'audio.webm')
  }
  
  if (data.model) {
    formData.append('model', data.model)
  }
  
  if (data.outputType) {
    formData.append('outputType', data.outputType)
  }
  
  // 使用统一的请求头处理方式（不设置Content-Type，让浏览器自动设置multipart边界）
  let headers: Record<string, string> = {
    'Accept': 'text/event-stream'
  }
  headers = { ...headers, ...getHeaderAuthorization() }
  
  try {
    await fetchSSE(url, {
      method: 'POST',
      headers,
      signal: options?.signal,
      onMessage: async (data: string) => {
        if (data === '[DONE]') {
          options?.onMessage?.('')
        } else {
          try {
            // 解析流式响应数据
            const obj = JSON.parse(data)
            // 处理文本内容
            const content = obj.choices?.[0]?.delta?.content || obj.choices?.[0]?.delta?.reasoning_content || obj.content || ''
            if (content) {
              options?.onMessage?.(content)
            }
            // 处理音频数据
            const audioData = obj.audioData || obj.audio
            if (audioData) {
              // 将base64音频数据转换为ArrayBuffer
              const binaryString = atob(audioData)
              const bytes = new Uint8Array(binaryString.length)
              for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i)
              }
              options?.onAudio?.(bytes.buffer)
            }
          } catch {
            // 如果不是JSON格式，直接传递原始数据
            options?.onMessage?.(data)
          }
        }
      },
      onError: (error) => {
        console.error('数字人语音通话错误:', error)
        options?.onError?.(error)
      },
      body: formData
    })
  } catch (error) {
    console.error('数字人语音通话请求失败:', error)
    options?.onError?.(error)
  }
}

/**
 * 测试数字人聊天接口
 * 用于验证接口是否正常工作
 */
export async function testDigitalChatMessage(
  digitalHumanId: number,
  content: string,
  sessionId?: number,
  model: string = 'deep-seek'
): Promise<void> {
  console.log('测试数字人聊天接口...', { digitalHumanId, content, model })
  
  const testData: DigitalChatRequest = {
    digitalHumanId,
    content,
    messageType: '1',
    sessionId,
    sessionType: '1',
    model,
    outputType: '1'
  }
  
  try {
    await sendDigitalChatMessage(testData, {
      onMessage: (data: string) => {
        console.log('收到消息:', data)
      },
      onError: (error: any) => {
        console.error('测试失败:', error)
      }
    })
    console.log('测试完成')
  } catch (error) {
    console.error('测试异常:', error)
  }
}

/**
 * 测试数字人语音通话接口
 * 用于验证语音通话接口是否正常工作
 */
export async function testDigitalVoiceMessage(
  digitalHumanId: number,
  audioBlob: Blob,
  sessionId?: number,
  model: string = 'deep-seek'
): Promise<void> {
  console.log('测试数字人语音通话接口...', { digitalHumanId, audioBlob, model })
  
  const testData: DigitalChatRequest = {
    digitalHumanId,
    messageType: '2',
    sessionId,
    sessionType: '2',
    model,
    outputType: '2'
  }
  
  try {
    await sendDigitalVoiceMessage(testData, audioBlob, {
      onMessage: (data: string) => {
        console.log('收到文本消息:', data)
      },
      onAudio: (audioData: ArrayBuffer) => {
        console.log('收到音频数据:', audioData.byteLength, 'bytes')
      },
      onError: (error: any) => {
        console.error('语音通话测试失败:', error)
      }
    })
    console.log('语音通话测试完成')
  } catch (error) {
    console.error('语音通话测试异常:', error)
  }
}
