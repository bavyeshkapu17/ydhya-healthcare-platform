
import { useEffect, useState } from 'react';

import {
  Bell,
  BellRing,
  ShieldCheck,
  Smartphone,
  Monitor,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  HeartPulse,
  LockKeyhole,
  Sparkles,
  CalendarDays,
  FileHeart,
  Pill,
  ArrowUpRight,
  ChevronRight,
  Activity,
  Zap,
} from 'lucide-react';

import { enablePushNotifications } from './pushNotifications';
import { supabase } from './lib/supabase';
import './PushNotificationSettings.css';

type PushResult = {
  success: boolean;
  status: number;
  error?: string | null;
};

export default function PushNotificationSettings() {
  const [loading, setLoading] = useState(false);
  const [testLoading, setTestLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [permissionGranted, setPermissionGranted] = useState(
    typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
  );

  const [deviceRegistered, setDeviceRegistered] = useState(false);

  useEffect(() => {
    if (!('Notification' in window)) return;

    const update = () => {
      setPermissionGranted(Notification.permission === 'granted');
    };

    window.addEventListener('focus', update);

    return () => {
      window.removeEventListener('focus', update);
    };
  }, []);

  // Register the current device with Firebase and Supabase.
  const handleEnable = async () => {
    setLoading(true);
    setMessage('');
    setError('');

    try {
      await enablePushNotifications();

      setPermissionGranted(
        Notification.permission === 'granted'
      );

      setDeviceRegistered(true);

      setMessage(
        'This device has been registered for YDHYA push notifications.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to register this device. Please try again.'
      );

      setPermissionGranted(
        'Notification' in window &&
          Notification.permission === 'granted'
      );
    } finally {
      setLoading(false);
    }
  };

  // Send a test notification through the Supabase Edge Function.
  const handleTestNotification = async () => {
    setTestLoading(true);
    setMessage('');
    setError('');

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke(
          'send-push-notification',
          {
            body: {
              title: 'YDHYA Test Notification',
              message: 'Your YDHYA push notification setup is working.',
              notification_type: 'test',
            },
          }
        );

      if (functionError) {
        throw functionError;
      }

      if (data?.skipped) {
        setMessage(
          'Test notification was skipped because this category is disabled.'
        );
        return;
      }

      if (!data?.success || !Array.isArray(data.results)) {
        throw new Error(
          data?.error || 'The notification test could not be completed.'
        );
      }

      const results = data.results as PushResult[];

      const successful = results.filter(
        result => result.success
      ).length;

      const failed = results.length - successful;

      if (successful === 0) {
        throw new Error(
          'Firebase did not accept the notification for any registered device.'
        );
      }

      setMessage(
        `Firebase accepted the test notification for ${successful} device(s).` +
          (failed > 0 ? ` ${failed} device(s) failed.` : '')
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Test notification failed. Please try again.'
      );
    } finally {
      setTestLoading(false);
    }
  };

  const categories = [
    {
      title: 'Appointment Updates',
      description: 'Appointment confirmations and reminders',
      icon: CalendarDays,
      color: 'blue',
    },
    {
      title: 'Health Record Updates',
      description: 'Updates about your available health records',
      icon: FileHeart,
      color: 'pink',
    },
    {
      title: 'Medication Reminders',
      description: 'Reminders configured through supported services',
      icon: Pill,
      color: 'orange',
    },
    {
      title: 'Account Updates',
      description: 'General account and security updates',
      icon: Activity,
      color: 'purple',
    },
  ];

  const platforms = [
    {
      name: 'Android',
      description: 'Supported Android browsers and devices',
      icon: Smartphone,
      color: 'green',
    },
    {
      name: 'iOS',
      description: 'Supported iPhone and iPad web app setup',
      icon: Smartphone,
      color: 'blue',
    },
    {
      name: 'Website',
      description: 'Supported desktop and laptop browsers',
      icon: Monitor,
      color: 'purple',
    },
  ];

  return (
    <main className="ydhya-notifications">

      {/* HEADER */}
      <header className="yn-header">
        <div>
          <div className="yn-brand">
            <HeartPulse size={20} />
            YDHYA HEALTHCARE
          </div>

          <h1>Notification Centre</h1>

          <p>Stay connected with your healthcare journey.</p>
        </div>

        <div
          className={`yn-header-status ${
            deviceRegistered ? 'is-on' : ''
          }`}
        >
          {deviceRegistered ? (
            <BellRing size={21} />
          ) : (
            <Bell size={21} />
          )}

          <span>
            {deviceRegistered
              ? 'Device Registered'
              : permissionGranted
                ? 'Permission Granted'
                : 'Notifications Off'}
          </span>
        </div>
      </header>

      {/* HERO */}
      <section className="yn-hero">
        <div className="yn-hero-content">

          <span className="yn-eyebrow">
            <Sparkles size={15} />
            YOUR HEALTH, ALWAYS CONNECTED
          </span>

          <h2>
            Important updates.
            <span> Right when you need them.</span>
          </h2>

          <p>
            Receive supported YDHYA appointment reminders,
            health updates and important account notifications
            on your registered device.
          </p>

          {/* DEVICE REGISTRATION BUTTON */}
          <button
            className="yn-enable-btn"
            onClick={handleEnable}
            disabled={loading || deviceRegistered}
            type="button"
          >
            {loading ? (
              <LoaderCircle
                className="yn-spin"
                size={20}
              />
            ) : deviceRegistered ? (
              <CheckCircle2 size={20} />
            ) : permissionGranted ? (
              <Smartphone size={20} />
            ) : (
              <BellRing size={20} />
            )}

            {loading
              ? 'Registering device...'
              : deviceRegistered
                ? 'Device Registered'
                : permissionGranted
                  ? 'Register This Device'
                  : 'Enable Notifications'}

            {!loading && !deviceRegistered && (
              <ArrowUpRight size={18} />
            )}
          </button>

          {/* TEST NOTIFICATION BUTTON */}
          {permissionGranted && (
            <button
              className="yn-enable-btn"
              type="button"
              onClick={handleTestNotification}
              disabled={testLoading}
            >
              {testLoading ? (
                <LoaderCircle
                  className="yn-spin"
                  size={20}
                />
              ) : (
                <BellRing size={20} />
              )}

              {testLoading
                ? 'Sending test...'
                : 'Send Test Notification'}
            </button>
          )}

          <div className="yn-hero-note">
            <ShieldCheck size={16} />
            You control your notification permissions.
          </div>
        </div>

        <div className="yn-hero-art">
          <div className="yn-circle yn-circle-one" />
          <div className="yn-circle yn-circle-two" />

          <div className="yn-bell-icon">
            <BellRing size={76} strokeWidth={1.3} />
          </div>

          <div className="yn-floating-card yn-floating-top">
            <span className="yn-online-dot" />
            Health updates
          </div>

          <div className="yn-floating-card yn-floating-bottom">
            <HeartPulse size={18} />
            YDHYA Care
          </div>
        </div>
      </section>

      {/* FEEDBACK */}
      {message && (
        <div className="yn-alert yn-success" role="status">
          <CheckCircle2 size={21} />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="yn-alert yn-error" role="alert">
          <AlertCircle size={21} />
          <span>{error}</span>
        </div>
      )}

      {/* DEVICE STATUS */}
      <section className="yn-status-card">
        <div
          className={`yn-status-icon ${
            deviceRegistered ? 'success' : 'pending'
          }`}
        >
          {deviceRegistered ? (
            <CheckCircle2 size={27} />
          ) : (
            <AlertCircle size={27} />
          )}
        </div>

        <div className="yn-status-text">
          <span className="yn-small-label">
            CURRENT DEVICE
          </span>

          <h3>Notification permission</h3>

          <p>
            {permissionGranted
              ? 'Browser permission has been granted.'
              : 'Permission has not been enabled yet.'}
          </p>

          <p>
            {deviceRegistered
              ? 'Device registration was successful in this session.'
              : 'Device registration has not been confirmed in this session.'}
          </p>
        </div>

        <span
          className={`yn-status-badge ${
            deviceRegistered ? 'success' : 'pending'
          }`}
        >
          {deviceRegistered
            ? 'REGISTERED'
            : permissionGranted
              ? 'GRANTED'
              : 'PENDING'}
        </span>
      </section>

      {/* PLATFORMS */}
      <section className="yn-section">
        <div className="yn-section-heading">
          <div>
            <span className="yn-section-label">
              CONNECTIVITY
            </span>

            <h2>Your devices</h2>

            <p>
              Notification support across your platforms.
            </p>
          </div>

          <Zap size={25} />
        </div>

        <div className="yn-platform-grid">
          {platforms.map((item) => {
            const Icon = item.icon;

            return (
              <article
                className="yn-platform-card"
                key={item.name}
              >
                <div
                  className={`yn-platform-icon ${item.color}`}
                >
                  <Icon size={27} />
                </div>

                <h3>{item.name}</h3>

                <p>{item.description}</p>

                <div className="yn-platform-footer">
                  Platform support
                  <ChevronRight size={17} />
                </div>
              </article>
            );
          })}
        </div>

        <p className="yn-disclaimer">
          These cards describe supported platforms, not verified
          connections. Actual delivery depends on browser support,
          permissions and platform integration. iOS web push has
          additional installation requirements.
        </p>
      </section>

      {/* CATEGORIES */}
      <section className="yn-section">
        <div className="yn-section-heading">
          <div>
            <span className="yn-section-label">
              STAY INFORMED
            </span>

            <h2>Notification categories</h2>

            <p>
              Types of updates YDHYA can support when configured.
            </p>
          </div>

          <BellRing size={25} />
        </div>

        <div className="yn-category-list">
          {categories.map((item) => {
            const Icon = item.icon;

            return (
              <div
                className="yn-category-item"
                key={item.title}
              >
                <div
                  className={`yn-category-icon ${item.color}`}
                >
                  <Icon size={23} />
                </div>

                <div className="yn-category-text">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>

                <ChevronRight
                  className="yn-category-arrow"
                  size={20}
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* PRIVACY */}
      <section className="yn-privacy">
        <div className="yn-privacy-icon">
          <LockKeyhole size={27} />
        </div>

        <div>
          <span className="yn-section-label">
            PRIVACY & SECURITY
          </span>

          <h3>Your privacy comes first.</h3>

          <p>
            Notifications require your permission. Device tokens
            are stored to support delivery. Avoid displaying
            sensitive health information on lock screens without
            appropriate privacy safeguards.
          </p>

          <div className="yn-privacy-footer">
            <ShieldCheck size={17} />
            Permission-based notification access
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="yn-footer">
        <div>
          <HeartPulse size={21} />
          YDHYA
        </div>

        <p>Your health. One platform.</p>

        <span>YDHYA Healthcare</span>
      </footer>

    </main>
  );
}
