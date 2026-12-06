
import { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  ShieldCheck,
  Smartphone,
  Monitor,
  CheckCircle2,
  AlertCircle,
  Loader2,
  HeartPulse,
  LockKeyhole,
  Sparkles,
} from 'lucide-react';

import {
  enablePushNotifications,
  listenForForegroundMessages,
} from '../pushNotifications';

type Status = 'checking' | 'enabled' | 'disabled' | 'unsupported';

export default function PushNotifications() {
  const [status, setStatus] = useState<Status>('checking');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!('Notification' in window)) {
      setStatus('unsupported');
      return;
    }

    setStatus(
      Notification.permission === 'granted'
        ? 'enabled'
        : 'disabled'
    );

    const unsubscribe = listenForForegroundMessages((payload) => {
      const title =
        payload.notification?.title || 'YDHYA Notification';

      const body =
        payload.notification?.body || 'You have a new notification.';

      setMessage(`${title}: ${body}`);
    });

    return unsubscribe;
  }, []);

  const handleEnable = async () => {
    setLoading(true);
    setError('');
    setMessage('');

    try {
      await enablePushNotifications();
      setStatus('enabled');
      setMessage(
        'Your device has been successfully registered for notifications.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to enable notifications.'
      );

      if (
        'Notification' in window &&
        Notification.permission !== 'granted'
      ) {
        setStatus('disabled');
      }
    } finally {
      setLoading(false);
    }
  };

  const isEnabled = status === 'enabled';

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-7 md:px-8">
      <div className="mx-auto max-w-5xl space-y-7">

        {/* Header */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-teal-700">
              <HeartPulse size={18} />
              YDHYA HEALTHCARE
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Notification Centre
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
              Manage your notification preferences and stay informed
              about important updates from YDHYA.
            </p>
          </div>

          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
            <BellRing size={27} />
          </div>
        </div>

        {/* Main notification card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 p-6 text-white shadow-xl md:p-9">
          <div className="absolute -right-12 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />

          <div className="relative z-10 grid gap-7 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium">
                <Sparkles size={14} />
                Stay connected with YDHYA
              </div>

              <h2 className="max-w-lg text-2xl font-bold leading-tight md:text-3xl">
                Your health updates, delivered on time.
              </h2>

              <p className="mt-3 max-w-lg text-sm leading-6 text-teal-50/80">
                Receive supported app notifications about appointments,
                account updates and other important information.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  onClick={handleEnable}
                  disabled={loading || status === 'unsupported'}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-teal-800 shadow-lg transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <Bell size={18} />
                  )}

                  {loading
                    ? 'Enabling...'
                    : isEnabled
                      ? 'Register this device again'
                      : 'Enable notifications'}
                </button>

                <span className="text-xs text-teal-100/80">
                  You control your permissions
                </span>
              </div>
            </div>

            <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full border border-white/20 bg-white/10 md:h-44 md:w-44">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/15 md:h-32 md:w-32">
                <BellRing size={55} strokeWidth={1.4} />
              </div>
            </div>
          </div>
        </div>

        {/* Status */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                  isEnabled
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-amber-50 text-amber-600'
                }`}
              >
                {isEnabled ? (
                  <CheckCircle2 size={24} />
                ) : (
                  <AlertCircle size={24} />
                )}
              </div>

              <div>
                <h3 className="font-bold text-slate-900">
                  Notification permission
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {status === 'checking'
                    ? 'Checking browser permission...'
                    : status === 'unsupported'
                      ? 'Notifications are not supported in this browser.'
                      : isEnabled
                        ? 'Browser permission is granted.'
                        : 'Notifications are not currently enabled.'}
                </p>
              </div>
            </div>

            <span
              className={`w-fit rounded-full px-4 py-2 text-xs font-bold ${
                isEnabled
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {status === 'checking'
                ? 'CHECKING'
                : status === 'unsupported'
                  ? 'UNSUPPORTED'
                  : isEnabled
                    ? 'PERMISSION GRANTED'
                    : 'NOT ENABLED'}
            </span>
          </div>
        </div>

        {/* Platform cards */}
        <div>
          <h2 className="mb-4 text-xl font-bold text-slate-900">
            Supported platforms
          </h2>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                title: 'Android',
                subtitle: 'Compatible browsers and devices',
                icon: Smartphone,
              },
              {
                title: 'iOS',
                subtitle: 'Supported iOS web app setup',
                icon: Smartphone,
              },
              {
                title: 'Website',
                subtitle: 'Desktop and supported browsers',
                icon: Monitor,
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                    <Icon size={22} />
                  </div>

                  <h3 className="font-bold text-slate-900">
                    {item.title}
                  </h3>

                  <p className="mt-1 text-sm leading-5 text-slate-500">
                    {item.subtitle}
                  </p>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-xs leading-5 text-slate-500">
            Platform support depends on browser, operating system,
            installation and permission settings. Native mobile
            notification support requires additional app integration.
          </p>
        </div>

        {/* Notification categories */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">
            Notification categories
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Examples of updates YDHYA may support as its notification
            services are configured.
          </p>

          <div className="mt-5 divide-y divide-slate-100">
            {[
              ['Appointment updates', 'Booking confirmations and reminders'],
              ['Health record updates', 'Updates to your available health records'],
              ['Account notifications', 'Important account information'],
              ['Important alerts', 'Time-sensitive information from supported services'],
            ].map(([title, description]) => (
              <div
                key={title}
                className="flex items-start gap-3 py-4"
              >
                <div className="mt-0.5 rounded-lg bg-teal-50 p-2 text-teal-700">
                  <Bell size={17} />
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-800">
                    {title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Privacy */}
        <div className="flex gap-4 rounded-2xl border border-teal-100 bg-teal-50 p-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-teal-700">
            <LockKeyhole size={22} />
          </div>

          <div>
            <h3 className="font-bold text-slate-900">
              Your privacy matters
            </h3>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Notifications require your permission. Device tokens are
              stored to support notification delivery. Avoid displaying
              sensitive medical details in lock-screen notifications.
            </p>
            <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-teal-800">
              <ShieldCheck size={16} />
              Permission-based notifications
            </div>
          </div>
        </div>

        {/* Feedback */}
        {message && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <div className="flex items-start gap-2">
              <CheckCircle2 size={18} className="shrink-0" />
              {message}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="flex items-start gap-2">
              <AlertCircle size={18} className="shrink-0" />
              {error}
            </div>
          </div>
        )}

        <div className="pb-5 text-center text-xs text-slate-400">
          YDHYA · Healthcare notifications · Your health, connected.
        </div>
      </div>
    </div>
  );
}
