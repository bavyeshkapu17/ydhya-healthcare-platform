
import { useEffect, useState } from 'react'
import {
  Bell,
  CheckCheck,
  X,
  Trash2,
  HeartPulse,
  CalendarDays,
  ShieldAlert,
  UserRound,
  LayoutList,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import './Notifications.css'

interface Notification {
  id: string
  recipient_id: string
  appointment_id: string | null
  notification_type: string
  title: string
  message: string
  is_read: boolean
  created_at: string
}

interface NotificationsProps {
  userId: string
}

interface Preferences {
  health_enabled: boolean
  appointments_enabled: boolean
  account_enabled: boolean
}

const defaultPreferences: Preferences = {
  health_enabled: true,
  appointments_enabled: true,
  account_enabled: true,
}

const categories = [
  { id: 'all', label: 'All', icon: LayoutList },
  { id: 'health', label: 'Health', icon: HeartPulse },
  { id: 'appointments', label: 'Appointments', icon: CalendarDays },
  { id: 'emergency', label: 'Emergency', icon: ShieldAlert },
  { id: 'account', label: 'Account', icon: UserRound },
]

function getCategory(notification: Notification): string {
  const type = notification.notification_type.toLowerCase()

  if (type.includes('emergency') || type.includes('sos')) {
    return 'emergency'
  }

  if (type.includes('appointment')) {
    return 'appointments'
  }

  if (type.includes('health') || type.includes('medical')) {
    return 'health'
  }

  return 'account'
}

function isCategoryEnabled(
  notification: Notification,
  preferences: Preferences
): boolean {
  const category = getCategory(notification)

  // Emergency notifications are always visible.
  if (category === 'emergency') return true

  switch (category) {
    case 'health':
      return preferences.health_enabled
    case 'appointments':
      return preferences.appointments_enabled
    case 'account':
      return preferences.account_enabled
    default:
      return true
  }
}

export default function Notifications({ userId }: NotificationsProps) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [preferencesLoading, setPreferencesLoading] = useState(true)
  const [popup, setPopup] = useState<Notification | null>(null)
  const [activeCategory, setActiveCategory] = useState('all')
  const [preferences, setPreferences] =
    useState<Preferences>(defaultPreferences)

  const visibleNotifications = notifications.filter(notification =>
    isCategoryEnabled(notification, preferences)
  )

  const unreadCount = visibleNotifications.filter(
    item => !item.is_read
  ).length

  const filteredNotifications = visibleNotifications.filter(notification =>
    activeCategory === 'all' ||
    getCategory(notification) === activeCategory
  )

  useEffect(() => {
    if (!popup || !isCategoryEnabled(popup, preferences)) return

    const timer = window.setTimeout(() => setPopup(null), 6000)
    return () => window.clearTimeout(timer)
  }, [popup, preferences])

  // Load the user's saved notification preferences.
  useEffect(() => {
    let mounted = true

    const loadPreferences = async () => {
      if (!userId) {
        setPreferences(defaultPreferences)
        setPreferencesLoading(false)
        return
      }

      setPreferencesLoading(true)

      const { data, error } = await supabase
        .from('user_notification_preferences')
        .select(
          'health_enabled, appointments_enabled, account_enabled'
        )
        .eq('user_id', userId)
        .maybeSingle()

      if (!mounted) return

      if (error) {
        console.error(
          'Could not load notification preferences:',
          error.message
        )
        setPreferences(defaultPreferences)
      } else if (data) {
        setPreferences({
          health_enabled: data.health_enabled,
          appointments_enabled: data.appointments_enabled,
          account_enabled: data.account_enabled,
        })
      } else {
        setPreferences(defaultPreferences)
      }

      setPreferencesLoading(false)
    }

    void loadPreferences()

    return () => {
      mounted = false
    }
  }, [userId])

  // Load notifications and listen for real-time changes.
  useEffect(() => {
    if (!userId) {
      setNotifications([])
      setLoading(false)
      return
    }

    let mounted = true

    const loadNotifications = async () => {
      setLoading(true)

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(50)

      if (!mounted) return

      if (error) {
        console.error('Notification loading error:', error.message)
      } else {
        setNotifications(data || [])
      }

      setLoading(false)
    }

    void loadNotifications()

    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        payload => {
          if (!mounted) return

          if (payload.eventType === 'INSERT') {
            const newNotification = payload.new as Notification

            setNotifications(current => [
              newNotification,
              ...current.filter(item => item.id !== newNotification.id),
            ].slice(0, 50))

            setPopup(newNotification)
          }

          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Notification

            setNotifications(current =>
              current.map(item =>
                item.id === updated.id ? updated : item
              )
            )
          }

          if (payload.eventType === 'DELETE') {
            const deleted = payload.old as Notification

            setNotifications(current =>
              current.filter(item => item.id !== deleted.id)
            )

            setPopup(current =>
              current?.id === deleted.id ? null : current
            )
          }
        }
      )
      .subscribe()

    return () => {
      mounted = false
      supabase.removeChannel(channel)
    }
  }, [userId])

  const markAsRead = async (id: string) => {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('recipient_id', userId)

    if (error) {
      console.error(
        'Could not mark notification as read:',
        error.message
      )
      return
    }

    setNotifications(current =>
      current.map(item =>
        item.id === id ? { ...item, is_read: true } : item
      )
    )
  }

  const markAllAsRead = async () => {
    const unreadIds = visibleNotifications
      .filter(item => !item.is_read)
      .map(item => item.id)

    if (unreadIds.length === 0) return

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', userId)
      .in('id', unreadIds)

    if (error) {
      console.error(
        'Could not mark notifications as read:',
        error.message
      )
      return
    }

    setNotifications(current =>
      current.map(item =>
        unreadIds.includes(item.id)
          ? { ...item, is_read: true }
          : item
      )
    )
  }

  const deleteNotification = async (id: string) => {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', id)
      .eq('recipient_id', userId)

    if (error) {
      console.error(
        'Could not delete notification:',
        error.message
      )
      return
    }

    setNotifications(current =>
      current.filter(item => item.id !== id)
    )

    setPopup(current => current?.id === id ? null : current)
  }

  const openNotification = (notification: Notification) => {
    setIsOpen(true)
    setPopup(null)

    if (!notification.is_read) {
      void markAsRead(notification.id)
    }
  }

  return (
    <div className="yd-notification-wrapper">
      <button
        className="yd-notification-bell"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        aria-expanded={isOpen}
      >
        <Bell size={21} />

        {unreadCount > 0 && (
          <span className="yd-notification-count">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {!preferencesLoading &&
        popup &&
        isCategoryEnabled(popup, preferences) && (
          <div
            className="yd-notification-toast"
            role="status"
            aria-live="polite"
          >
            <div
              className="yd-toast-main"
              onClick={() => openNotification(popup)}
              role="button"
              tabIndex={0}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  openNotification(popup)
                }
              }}
            >
              <div className="yd-toast-icon">
                <Bell size={20} />
              </div>

              <div className="yd-toast-content">
                <strong>{popup.title}</strong>
                <p>{popup.message}</p>
                <span>YDHYA Notification</span>
              </div>
            </div>

            <button
              className="yd-toast-close"
              onClick={() => setPopup(null)}
              aria-label="Dismiss notification"
            >
              <X size={18} />
            </button>
          </div>
        )}

      {isOpen && (
        <div className="yd-notification-panel">
          <div className="yd-notification-header">
            <div>
              <h3>Notifications</h3>
              <p>{unreadCount} unread</p>
            </div>

            <div className="yd-notification-actions">
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  title="Mark all as read"
                  aria-label="Mark all as read"
                >
                  <CheckCheck size={19} />
                </button>
              )}

              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close notifications"
              >
                <X size={19} />
              </button>
            </div>
          </div>

          <div className="yd-notification-filters">
            {categories.map(category => {
              const Icon = category.icon

              return (
                <button
                  key={category.id}
                  className={
                    activeCategory === category.id ? 'active' : ''
                  }
                  onClick={() => setActiveCategory(category.id)}
                  aria-pressed={activeCategory === category.id}
                >
                  <Icon size={14} />
                  {category.label}
                </button>
              )
            })}
          </div>

          <div className="yd-notification-list">
            {loading || preferencesLoading ? (
              <p className="yd-notification-empty">Loading...</p>
            ) : filteredNotifications.length === 0 ? (
              <p className="yd-notification-empty">
                No {activeCategory === 'all' ? '' : activeCategory + ' '}
                notifications found.
              </p>
            ) : (
              filteredNotifications.map(notification => (
                <div
                  key={notification.id}
                  className={`yd-notification-item ${
                    notification.is_read ? '' : 'unread'
                  }`}
                >
                  <div className="yd-notification-dot" />

                  <div className="yd-notification-content">
                    <h4>{notification.title}</h4>
                    <p>{notification.message}</p>
                    <span>
                      {new Date(notification.created_at).toLocaleString()}
                    </span>
                  </div>

                  <div className="yd-notification-item-actions">
                    {!notification.is_read && (
                      <button
                        className="yd-mark-read"
                        onClick={() => markAsRead(notification.id)}
                        aria-label="Mark as read"
                        title="Mark as read"
                      >
                        <CheckCheck size={17} />
                      </button>
                    )}

                    <button
                      className="yd-delete-notification"
                      onClick={() => deleteNotification(notification.id)}
                      aria-label="Delete notification"
                      title="Delete notification"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
