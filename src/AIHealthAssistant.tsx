
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bot,
  Send,
  User,
  HeartPulse,
  Activity,
  Stethoscope,
  ShieldCheck,
  AlertCircle,
  Search,
  MapPin,
  Award,
  IndianRupee,
  LoaderCircle,
  ImagePlus,
  Camera,
  X,
  Plus,
  MessageSquare,
  Pencil,
  Trash2,
  Menu,
} from 'lucide-react'

import { supabase } from './lib/supabase'
import './AIHealthAssistant.css'

type Message = {
  id: string
  role: 'assistant' | 'user'
  text: string
}

type ChatSession = {
  id: string
  title: string
  created_at: string
  updated_at: string
}

type Doctor = {
  id: string
  full_name: string
  department: string
  qualification: string
  experience_years: number
  hospital_name: string
  consultation_mode: string
  consultation_fee: number
  profile_image_url: string | null
  bio: string | null
  languages: string[] | null
  city: string | null
  state: string | null
}

const initialMessages: Message[] = [
  {
    id: 'welcome',
    role: 'assistant',
    text: 'Hello! I am YDHYA AI Health Assistant. I can help with general health information, healthy habits, and finding doctors. How can I help you today?',
  },
]

const suggestions = [
  'How can I maintain a healthy lifestyle?',
  'What are common causes of high blood pressure?',
  'How can I improve my sleep?',
  'What can cause frequent headaches?',
]

const departments = [
  'Cardiology',
  'Neurology',
  'Dermatology',
  'Orthopedics',
  'Gastroenterology',
  'Pediatrics',
  'Gynecology',
  'ENT',
  'Ophthalmology',
  'Dentistry',
  'General Medicine',
  'Pulmonology',
  'Nephrology',
  'Urology',
  'Endocrinology',
  'Psychiatry',
  'Psychology',
  'Oncology',
]

const MAX_IMAGE_SIZE = 5 * 1024 * 1024

function createLocalMessage(
  role: Message['role'],
  text: string,
): Message {
  return {
    id: crypto.randomUUID(),
    role,
    text,
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      const result = reader.result

      if (typeof result !== 'string') {
        reject(new Error('Unable to read the selected image.'))
        return
      }

      resolve(result.split(',')[1] ?? '')
    }

    reader.onerror = () => reject(new Error('Unable to read the selected image.'))
    reader.readAsDataURL(file)
  })
}

function getConversationTitle(text: string): string {
  const cleaned = text
    .replace(/\[Image attached:.*?\]/gi, '')
    .trim()

  if (!cleaned) return 'Image conversation'

  return cleaned.length > 48
    ? `${cleaned.slice(0, 48).trim()}...`
    : cleaned
}

export default function AIHealthAssistant() {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageError, setImageError] = useState('')

  const [department, setDepartment] = useState('')
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [isSearchingDoctors, setIsSearchingDoctors] = useState(false)
  const [doctorError, setDoctorError] = useState('')
  const [hasSearched, setHasSearched] = useState(false)

  const [userId, setUserId] = useState<string | null>(null)
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)

  const [historySearch, setHistorySearch] = useState('')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isConversationLoading, setIsConversationLoading] = useState(false)
  const [conversationError, setConversationError] = useState('')
  const [persistenceReady, setPersistenceReady] = useState(false)

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const initializedRef = useRef(false)
  const activeConversationRef = useRef<string | null>(null)

  useEffect(() => {
    activeConversationRef.current = activeConversationId
  }, [activeConversationId])

  const filteredSessions = useMemo(() => {
    const search = historySearch.trim().toLowerCase()

    if (!search) return sessions

    return sessions.filter((session) =>
      session.title.toLowerCase().includes(search),
    )
  }, [sessions, historySearch])

  const refreshSessions = async (currentUserId: string) => {
    const { data, error } = await supabase
      .from('ydhya_ai_chat_sessions')
      .select('id,title,created_at,updated_at')
      .eq('user_id', currentUserId)
      .order('updated_at', { ascending: false })

    if (error) {
      throw error
    }

    setSessions((data ?? []) as ChatSession[])
  }

  const createNewChat = async (currentUserId?: string) => {
    const ownerId = currentUserId ?? userId

    if (!ownerId) {
      setMessages(initialMessages)
      setActiveConversationId(null)
      activeConversationRef.current = null
      return
    }

    const { data, error } = await supabase
      .from('ydhya_ai_chat_sessions')
      .insert({
        user_id: ownerId,
        title: 'New Chat',
      })
      .select('id,title,created_at,updated_at')
      .single()

    if (error) {
      setConversationError(`Could not create a new chat: ${error.message}`)
      return
    }

    const newSession = data as ChatSession

    setSessions((previous) => [
      newSession,
      ...previous.filter((item) => item.id !== newSession.id),
    ])

    setActiveConversationId(newSession.id)
    activeConversationRef.current = newSession.id
    setMessages(initialMessages)

    setInput('')
    clearSelectedImage()
    setDoctors([])
    setDoctorError('')
    setHasSearched(false)
    setConversationError('')
    setIsSidebarOpen(false)
  }

  const loadConversation = async (conversationId: string) => {
    if (!userId) return

    setIsConversationLoading(true)
    setConversationError('')

    const { data, error } = await supabase
      .from('ydhya_ai_chat_messages')
      .select('id,role,content,created_at')
      .eq('conversation_id', conversationId)
      .eq('user_id', userId)
      .order('created_at', { ascending: true })

    if (error) {
      setConversationError(`Could not load this conversation: ${error.message}`)
      setIsConversationLoading(false)
      return
    }

    const loadedMessages: Message[] = (data ?? []).map((row) => ({
      id: row.id,
      role: row.role as Message['role'],
      text: row.content,
    }))

    setMessages(loadedMessages.length ? loadedMessages : initialMessages)
    setActiveConversationId(conversationId)
    activeConversationRef.current = conversationId

    setInput('')
    clearSelectedImage()
    setDoctors([])
    setDoctorError('')
    setHasSearched(false)
    setIsSidebarOpen(false)
    setIsConversationLoading(false)
  }

  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true

    const initialize = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()

        if (error) throw error

        const currentUserId = data.session?.user?.id ?? null
        setUserId(currentUserId)

        if (!currentUserId) {
          setPersistenceReady(true)
          return
        }

        await refreshSessions(currentUserId)

        // Opening the assistant starts a fresh conversation.
        await createNewChat(currentUserId)
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unknown error'

        setConversationError(`Chat history initialization failed: ${message}`)
      } finally {
        setPersistenceReady(true)
      }
    }

    void initialize()
  }, [])

  const saveMessage = async (
    conversationId: string,
    ownerId: string,
    role: Message['role'],
    content: string,
  ): Promise<Message | null> => {
    const { data, error } = await supabase
      .from('ydhya_ai_chat_messages')
      .insert({
        conversation_id: conversationId,
        user_id: ownerId,
        role,
        content,
      })
      .select('id,role,content')
      .single()

    if (error) {
      setConversationError(`Message could not be saved: ${error.message}`)
      return null
    }

    return {
      id: data.id,
      role: data.role as Message['role'],
      text: data.content,
    }
  }

  const updateSessionTitle = async (
    conversationId: string,
    title: string,
  ) => {
    if (!userId) return

    const now = new Date().toISOString()

    const { error } = await supabase
      .from('ydhya_ai_chat_sessions')
      .update({
        title,
        updated_at: now,
      })
      .eq('id', conversationId)
      .eq('user_id', userId)

    if (error) {
      setConversationError(`Could not update chat title: ${error.message}`)
      return
    }

    setSessions((previous) =>
      previous
        .map((session) =>
          session.id === conversationId
            ? { ...session, title, updated_at: now }
            : session,
        )
        .sort(
          (a, b) =>
            new Date(b.updated_at).getTime() -
            new Date(a.updated_at).getTime(),
        ),
    )
  }

  const touchSession = async (conversationId: string) => {
    if (!userId) return

    const now = new Date().toISOString()

    const { error } = await supabase
      .from('ydhya_ai_chat_sessions')
      .update({ updated_at: now })
      .eq('id', conversationId)
      .eq('user_id', userId)

    if (error) {
      setConversationError(`Could not update chat activity: ${error.message}`)
      return
    }

    setSessions((previous) =>
      previous
        .map((session) =>
          session.id === conversationId
            ? { ...session, updated_at: now }
            : session,
        )
        .sort(
          (a, b) =>
            new Date(b.updated_at).getTime() -
            new Date(a.updated_at).getTime(),
        ),
    )
  }

  const renameConversation = async (conversationId: string) => {
    const title = renameValue.trim()

    if (!title) {
      setRenamingId(null)
      return
    }

    await updateSessionTitle(conversationId, title)
    setRenamingId(null)
    setRenameValue('')
  }

  const deleteConversation = async (conversationId: string) => {
    if (!userId) return

    const confirmed = window.confirm(
      'Delete this conversation and its messages? This cannot be undone.',
    )

    if (!confirmed) return

    const { error } = await supabase
      .from('ydhya_ai_chat_sessions')
      .delete()
      .eq('id', conversationId)
      .eq('user_id', userId)

    if (error) {
      setConversationError(`Could not delete conversation: ${error.message}`)
      return
    }

    setSessions((previous) =>
      previous.filter((session) => session.id !== conversationId),
    )

    if (activeConversationId === conversationId) {
      await createNewChat(userId)
    }
  }

  const clearSelectedImage = () => {
    setSelectedImage(null)
    setImagePreview(null)
    setImageError('')

    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  const handleImageSelection = (file?: File) => {
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageError('Please select a JPG, PNG, or WebP image.')
      return
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setImageError('Image size must be 5 MB or less.')
      return
    }

    setImageError('')
    setSelectedImage(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const findDoctors = async () => {
    if (!department) {
      setDoctorError('Please select a medical department.')
      return
    }

    setIsSearchingDoctors(true)
    setDoctorError('')
    setHasSearched(true)
    setDoctors([])

    try {
      const { data, error } = await supabase.functions.invoke(
        'ydhya-doctor-search',
        {
          body: { department },
        },
      )

      if (error) throw error

      const result = data?.doctors ?? data ?? []
      setDoctors(result as Doctor[])
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to search doctors.'

      setDoctorError(message)
    } finally {
      setIsSearchingDoctors(false)
    }
  }

  const sendMessage = async (messageText?: string) => {
    const text = (messageText ?? input).trim()

    if ((!text && !selectedImage) || isLoading) return

    if (!persistenceReady) {
      setConversationError('Chat is still initializing. Please try again.')
      return
    }

    const conversationId = activeConversationRef.current
    const ownerId = userId

    if (!conversationId || !ownerId) {
      setConversationError('Please sign in to save and use chat history.')
      return
    }

    let imageBase64: string | undefined
    let imageType: string | undefined
    let finalText = text

    if (selectedImage) {
      imageBase64 = await fileToBase64(selectedImage)
      imageType = selectedImage.type
      finalText = `${text}${text ? '\n\n' : ''}[Image attached: ${selectedImage.name}]`
    }

    const userMessage = createLocalMessage('user', finalText)

    setMessages((previous) => [...previous, userMessage])
    setInput('')
    setIsLoading(true)
    setConversationError('')

    const existingUserMessages = messages.filter(
      (message) => message.role === 'user',
    )

    if (existingUserMessages.length === 0) {
      await updateSessionTitle(
        conversationId,
        getConversationTitle(finalText),
      )
    }

    const savedUserMessage = await saveMessage(
      conversationId,
      ownerId,
      'user',
      finalText,
    )

    if (!savedUserMessage) {
      setIsLoading(false)
      return
    }

    const history = messages
      .filter((message) => message.id !== 'welcome')
      .slice(-10)
      .map((message) => ({
        role: message.role,
        content: message.text.slice(0, 2000),
      }))

    try {
      const response = await fetch('/api/local-ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: text || 'Please describe the attached image.',
          history,
          ...(imageBase64 ? { image: imageBase64, imageType } : {}),
        }),
        signal: AbortSignal.timeout(190000),
      })

      if (!response.ok) {
        throw new Error(`AI request failed (${response.status}).`)
      }

      const data = await response.json()

      if (!data?.reply || typeof data.reply !== 'string') {
        throw new Error('The AI returned an empty response.')
      }

      const assistantMessage = createLocalMessage('assistant', data.reply)

      const savedAssistantMessage = await saveMessage(
        conversationId,
        ownerId,
        'assistant',
        data.reply,
      )

      if (savedAssistantMessage) {
        setMessages((previous) => [
          ...previous,
          savedAssistantMessage,
        ])
      } else {
        setMessages((previous) => [
          ...previous,
          assistantMessage,
        ])
      }

      await touchSession(conversationId)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to connect to the AI service.'

      setMessages((previous) => [
        ...previous,
        createLocalMessage(
          'assistant',
          `Connection error: ${message}. Please try again.`,
        ),
      ])
    } finally {
      setIsLoading(false)
      clearSelectedImage()
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void sendMessage()
  }

  const handleSuggestion = (suggestion: string) => {
    void sendMessage(suggestion)
  }

  return (
    <div className="ydhya-ai-layout">
      {isSidebarOpen && (
        <button
          type="button"
          className="ydhya-ai-mobile-overlay"
          aria-label="Close conversation history"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside
        className={`ydhya-ai-sidebar ${isSidebarOpen ? 'is-open' : ''}`}
      >
        <div className="ydhya-ai-sidebar-header">
          <div className="ydhya-ai-sidebar-brand">
            <HeartPulse size={22} />
            <span>YDHYA AI</span>
          </div>

          <button
            type="button"
            className="ydhya-ai-icon-button"
            aria-label="Close sidebar"
            onClick={() => setIsSidebarOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <button
          type="button"
          className="ydhya-ai-new-chat"
          onClick={() => void createNewChat()}
          disabled={!persistenceReady || !userId}
        >
          <Plus size={18} />
          <span>New Chat</span>
        </button>

        <div className="ydhya-ai-history-search">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search conversations..."
            value={historySearch}
            onChange={(event) => setHistorySearch(event.target.value)}
          />
        </div>

        <div className="ydhya-ai-history-heading">
          <span>Recent conversations</span>
        </div>

        <div className="ydhya-ai-history-list">
          {filteredSessions.length === 0 ? (
            <p className="ydhya-ai-history-empty">
              {historySearch
                ? 'No matching conversations.'
                : 'No conversations yet.'}
            </p>
          ) : (
            filteredSessions.map((session) => (
              <div
                className={`ydhya-ai-history-item ${
                  activeConversationId === session.id ? 'active' : ''
                }`}
                key={session.id}
              >
                {renamingId === session.id ? (
                  <form
                    className="ydhya-ai-rename-form"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void renameConversation(session.id)
                    }}
                  >
                    <input
                      autoFocus
                      value={renameValue}
                      onChange={(event) => setRenameValue(event.target.value)}
                      aria-label="Conversation title"
                    />
                    <button type="submit" aria-label="Save title">
                      Save
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel rename"
                      onClick={() => setRenamingId(null)}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      className="ydhya-ai-history-open"
                      onClick={() => void loadConversation(session.id)}
                    >
                      <MessageSquare size={16} />
                      <span>{session.title}</span>
                    </button>

                    <div className="ydhya-ai-history-actions">
                      <button
                        type="button"
                        aria-label="Rename conversation"
                        title="Rename"
                        onClick={() => {
                          setRenamingId(session.id)
                          setRenameValue(session.title)
                        }}
                      >
                        <Pencil size={14} />
                      </button>

                      <button
                        type="button"
                        aria-label="Delete conversation"
                        title="Delete"
                        onClick={() => void deleteConversation(session.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>

        <div className="ydhya-ai-sidebar-footer">
          <ShieldCheck size={16} />
          <span>Your conversations are private to your account.</span>
        </div>
      </aside>

      <main className="ydhya-ai-main">
        <div className="ydhya-ai">
          <header className="ydhya-ai-header">
            <div className="ydhya-ai-heading">
              <button
                type="button"
                className="ydhya-ai-icon-button ydhya-ai-menu-button"
                aria-label="Open conversation history"
                onClick={() => setIsSidebarOpen(true)}
              >
                <Menu size={21} />
              </button>

              <div className="ydhya-ai-heading-icon">
                <HeartPulse size={25} />
              </div>

              <div>
                <h1>YDHYA AI Health Assistant</h1>
                <p>Your personal health information assistant</p>
              </div>
            </div>

            <div className="ydhya-ai-status">
              <span className="ydhya-ai-status-dot" />
              <span>AI Assistant</span>
            </div>
          </header>

          <div className="ydhya-ai-notice">
            <ShieldCheck size={18} />
            <p>
              YDHYA AI provides general health information only. It does not
              provide medical diagnosis or replace a qualified healthcare
              professional. For emergencies in India, call 112.
            </p>
          </div>

          {conversationError && (
            <div className="ydhya-ai-error" role="alert">
              <AlertCircle size={17} />
              <span>{conversationError}</span>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => setConversationError('')}
              >
                <X size={15} />
              </button>
            </div>
          )}

          {isConversationLoading && (
            <div className="ydhya-ai-loading-history">
              <LoaderCircle size={18} className="ydhya-ai-spin" />
              Loading conversation...
            </div>
          )}

          <section className="ydhya-ai-chat">
            {messages.length === 1 && messages[0].id === 'welcome' && (
              <div className="ydhya-ai-welcome">
                <div className="ydhya-ai-welcome-icon">
                  <HeartPulse size={30} />
                </div>

                <h2>How can I help you today?</h2>
                <p>
                  Ask a general health question or choose one of the
                  suggestions below.
                </p>

                <div className="ydhya-ai-suggestions">
                  {suggestions.map((suggestion) => (
                    <button
                      type="button"
                      key={suggestion}
                      onClick={() => handleSuggestion(suggestion)}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="ydhya-ai-messages">
              {messages
                .filter((message) => message.id !== 'welcome')
                .map((message) => (
                  <div
                    className={`ydhya-ai-message ${
                      message.role === 'user' ? 'user' : 'assistant'
                    }`}
                    key={message.id}
                  >
                    <div className="ydhya-ai-avatar">
                      {message.role === 'user' ? (
                        <User size={18} />
                      ) : (
                        <Bot size={18} />
                      )}
                    </div>

                    <div className="ydhya-ai-message-content">
                      <div className="ydhya-ai-message-role">
                        {message.role === 'user' ? 'You' : 'YDHYA AI'}
                      </div>
                      <div className="ydhya-ai-message-text">
                        {message.text}
                      </div>
                    </div>
                  </div>
                ))}

              {isLoading && (
                <div className="ydhya-ai-message assistant">
                  <div className="ydhya-ai-avatar">
                    <Bot size={18} />
                  </div>
                  <div className="ydhya-ai-message-content">
                    <div className="ydhya-ai-message-role">YDHYA AI</div>
                    <div className="ydhya-ai-thinking">
                      <LoaderCircle size={17} className="ydhya-ai-spin" />
                      Thinking...
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {imagePreview && (
            <div className="ydhya-ai-image-preview">
              <img src={imagePreview} alt="Selected upload preview" />
              <button
                type="button"
                aria-label="Remove selected image"
                onClick={clearSelectedImage}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {imageError && (
            <p className="ydhya-ai-image-error" role="alert">
              {imageError}
            </p>
          )}

          <form className="ydhya-ai-input-area" onSubmit={handleSubmit}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(event) =>
                handleImageSelection(event.target.files?.[0])
              }
            />

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              hidden
              onChange={(event) =>
                handleImageSelection(event.target.files?.[0])
              }
            />

            <button
              type="button"
              className="ydhya-ai-attach-button"
              aria-label="Upload image"
              title="Upload image"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={20} />
            </button>

            <button
              type="button"
              className="ydhya-ai-attach-button"
              aria-label="Take photo"
              title="Take photo"
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera size={20} />
            </button>

            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask YDHYA AI a health question..."
              rows={1}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  !event.shiftKey
                ) {
                  event.preventDefault()
                  void sendMessage()
                }
              }}
              disabled={isLoading}
            />

            <button
              type="submit"
              className="ydhya-ai-send-button"
              disabled={isLoading || (!input.trim() && !selectedImage)}
              aria-label="Send message"
            >
              {isLoading ? (
                <LoaderCircle size={19} className="ydhya-ai-spin" />
              ) : (
                <Send size={19} />
              )}
            </button>
          </form>

          <p className="ydhya-ai-input-hint">
            General health information only. Do not use this assistant for
            emergency medical decisions.
          </p>

          <section className="ydhya-ai-doctor-search">
            <div className="ydhya-ai-doctor-heading">
              <div>
                <Stethoscope size={20} />
                <h2>Find a Doctor</h2>
              </div>
              <p>Search for doctors by medical department.</p>
            </div>

            <div className="ydhya-ai-doctor-controls">
              <select
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                aria-label="Select medical department"
              >
                <option value="">Select department</option>
                {departments.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => void findDoctors()}
                disabled={isSearchingDoctors}
              >
                {isSearchingDoctors ? (
                  <LoaderCircle size={17} className="ydhya-ai-spin" />
                ) : (
                  <Search size={17} />
                )}
                Search Doctors
              </button>
            </div>

            {doctorError && (
              <p className="ydhya-ai-doctor-error">{doctorError}</p>
            )}

            {hasSearched && !isSearchingDoctors && doctors.length === 0 && !doctorError && (
              <p className="ydhya-ai-no-doctors">
                No doctors found for this department.
              </p>
            )}

            {doctors.length > 0 && (
              <div className="ydhya-ai-doctor-results">
                {doctors.map((doctor) => (
                  <article className="ydhya-ai-doctor-card" key={doctor.id}>
                    <div className="ydhya-ai-doctor-card-top">
                      {doctor.profile_image_url ? (
                        <img
                          src={doctor.profile_image_url}
                          alt={doctor.full_name}
                        />
                      ) : (
                        <div className="ydhya-ai-doctor-placeholder">
                          <Stethoscope size={22} />
                        </div>
                      )}

                      <div>
                        <h3>{doctor.full_name}</h3>
                        <p>{doctor.department}</p>
                        <span>{doctor.qualification}</span>
                      </div>
                    </div>

                    <div className="ydhya-ai-doctor-details">
                      <span>
                        <Award size={15} />
                        {doctor.experience_years} years experience
                      </span>

                      {doctor.hospital_name && (
                        <span>
                          <Activity size={15} />
                          {doctor.hospital_name}
                        </span>
                      )}

                      {doctor.city && (
                        <span>
                          <MapPin size={15} />
                          {doctor.city}{doctor.state ? `, ${doctor.state}` : ''}
                        </span>
                      )}

                      {doctor.consultation_fee != null && (
                        <span>
                          <IndianRupee size={15} />
                          {doctor.consultation_fee}
                        </span>
                      )}
                    </div>

                    {doctor.bio && <p className="ydhya-ai-doctor-bio">{doctor.bio}</p>}

                    {doctor.languages?.length ? (
                      <p className="ydhya-ai-doctor-languages">
                        Languages: {doctor.languages.join(', ')}
                      </p>
                    ) : null}

                    <p className="ydhya-ai-doctor-mode">
                      Consultation: {doctor.consultation_mode}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <div className="ydhya-ai-emergency">
            <AlertCircle size={18} />
            <p>
              If someone is experiencing a medical emergency in India, call
              <a href="tel:112"> 112 </a>
              immediately. This chat does not contact emergency services.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
