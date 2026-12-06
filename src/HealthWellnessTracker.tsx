
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Droplets,
  HeartPulse,
  Moon,
  Sparkles,
  Target,
  TrendingUp,
  Waves,
  Footprints,
  CalendarDays,
  Save,
  Clock3,
} from 'lucide-react';

import { supabase } from './lib/supabase';
import './HealthWellnessTracker.css';

type WellnessEntry = {
  id: string;
  user_id: string;
  entry_date: string;
  water_ml: number;
  sleep_hours: number;
  activity_minutes: number;
  notes: string;
  water_goal_ml: number;
  sleep_goal_hours: number;
  activity_goal_minutes: number;
};

type Props = {
  userId: string;
};

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();

  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const emptyForm = {
  water_ml: 0,
  sleep_hours: 0,
  activity_minutes: 0,
  notes: '',
  water_goal_ml: 2000,
  sleep_goal_hours: 8,
  activity_goal_minutes: 30,
};

const percentage = (value: number, goal: number) =>
  goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0;

function formatDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function ProgressRing({
  value,
  color,
  label,
}: {
  value: number;
  color: string;
  label: string;
}) {
  return (
    <div
      className="hw-ring"
      style={{
        background: `conic-gradient(${color} ${value * 3.6}deg, #41433f 0deg)`,
      }}
      role="img"
      aria-label={`${label}: ${value}%`}
    >
      <div className="hw-ring-inner">
        <strong>{value}%</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

export default function HealthWellnessTracker({ userId }: Props) {
  const [entry, setEntry] = useState(emptyForm);
  const [history, setHistory] = useState<WellnessEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedDate, setSelectedDate] = useState(today());

  useEffect(() => {
    let cancelled = false;

    async function loadEntries() {
      setLoading(true);
      setMessage('');

      const { data, error } = await supabase
        .from('ydhya_wellness_entries')
        .select('*')
        .eq('user_id', userId)
        .order('entry_date', { ascending: false })
        .limit(30);

      if (cancelled) return;

      if (error) {
        setMessage(error.message);
        setHistory([]);
        setEntry(emptyForm);
        setLoading(false);
        return;
      }

      const records = (data || []) as WellnessEntry[];
      setHistory(records);

      const selected = records.find(
        (record) => record.entry_date === selectedDate
      );

      if (selected) {
        setEntry({
          water_ml: selected.water_ml,
          sleep_hours: selected.sleep_hours,
          activity_minutes: selected.activity_minutes,
          notes: selected.notes || '',
          water_goal_ml: selected.water_goal_ml,
          sleep_goal_hours: selected.sleep_goal_hours,
          activity_goal_minutes: selected.activity_goal_minutes,
        });
      } else {
        setEntry(emptyForm);
      }

      setLoading(false);
    }

    void loadEntries();

    return () => {
      cancelled = true;
    };
  }, [userId, selectedDate]);

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setMessage('');

    const payload = {
      user_id: userId,
      entry_date: selectedDate,
      ...entry,
    };

    const { error } = await supabase
      .from('ydhya_wellness_entries')
      .upsert(payload, { onConflict: 'user_id,entry_date' });

    if (error) {
      setMessage(error.message);
    } else {
      setMessage('Your wellness entry has been saved successfully.');

      const { data, error: loadError } = await supabase
        .from('ydhya_wellness_entries')
        .select('*')
        .eq('user_id', userId)
        .order('entry_date', { ascending: false })
        .limit(30);

      if (loadError) {
        setMessage(
          'Entry saved, but history could not be refreshed: ' +
            loadError.message
        );
      } else {
        setHistory((data || []) as WellnessEntry[]);
      }
    }

    setSaving(false);
  }

  const latest = useMemo(
    () => [...history].slice(0, 7).reverse(),
    [history]
  );

  const progress = [
    {
      label: 'Water intake',
      shortLabel: 'Water',
      value: entry.water_ml,
      goal: entry.water_goal_ml,
      unit: 'ml',
      percent: percentage(entry.water_ml, entry.water_goal_ml),
      icon: Droplets,
      color: '#b6d957',
    },
    {
      label: 'Sleep duration',
      shortLabel: 'Sleep',
      value: entry.sleep_hours,
      goal: entry.sleep_goal_hours,
      unit: 'hours',
      percent: percentage(entry.sleep_hours, entry.sleep_goal_hours),
      icon: Moon,
      color: '#d7b8ff',
    },
    {
      label: 'Physical activity',
      shortLabel: 'Activity',
      value: entry.activity_minutes,
      goal: entry.activity_goal_minutes,
      unit: 'minutes',
      percent: percentage(
        entry.activity_minutes,
        entry.activity_goal_minutes
      ),
      icon: Activity,
      color: '#70d9b2',
    },
  ];

  const averageActivity = latest.length
    ? Math.round(
        latest.reduce((total, item) => total + item.activity_minutes, 0) /
          latest.length
      )
    : 0;

  const averageSleep = latest.length
    ? (
        latest.reduce((total, item) => total + item.sleep_hours, 0) /
        latest.length
      ).toFixed(1)
    : '0.0';

  const averageWater = latest.length
    ? Math.round(
        latest.reduce((total, item) => total + item.water_ml, 0) /
          latest.length
      )
    : 0;

  function updateNumber(
    field: keyof typeof emptyForm,
    value: string
  ) {
    const number = Number(value);

    setEntry((previous) => ({
      ...previous,
      [field]: Number.isFinite(number) ? Math.max(0, number) : 0,
    }));
  }

  const moveDate = (days: number) => {
    const date = new Date(`${selectedDate}T12:00:00`);
    date.setDate(date.getDate() + days);

    const nextDate = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');

    if (nextDate <= today()) {
      setSelectedDate(nextDate);
    }
  };

  return (
    <main className="hw-page">
      <header className="hw-topbar">
        <div className="hw-brand">
          <div className="hw-brand-icon">
            <HeartPulse size={22} />
          </div>
          <span>YDHYA</span>
          <small>WELLNESS</small>
        </div>

        <nav className="hw-nav" aria-label="Wellness sections">
          <a className="active" href="#hw-overview">Dashboard</a>
          <a href="#hw-analytics">Statistics</a>
          <a href="#hw-goals">Goals</a>
          <a href="#hw-entry">Daily Tracker</a>
        </nav>

        <div className="hw-top-actions">
          <span className="hw-status">
            <span /> Personal wellness
          </span>
          <div className="hw-avatar">Y</div>
        </div>
      </header>

      <section className="hw-heading" id="hw-overview">
        <div>
          <span className="hw-kicker">YOUR HEALTH, YOUR JOURNEY</span>
          <h1>Health & Wellness</h1>
          <p>Small daily habits. Meaningful long-term progress.</p>
        </div>

        <div className="hw-date-control">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => moveDate(-1)}
          >
            <ChevronLeft size={18} />
          </button>

          <label>
            <CalendarDays size={17} />
            <input
              type="date"
              value={selectedDate}
              max={today()}
              onChange={(event) => setSelectedDate(event.target.value)}
            />
          </label>

          <button
            type="button"
            aria-label="Next day"
            disabled={selectedDate >= today()}
            onClick={() => moveDate(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </section>

      {message && (
        <div
          className={`hw-message ${message.toLowerCase().includes('error') ? 'error' : ''}`}
          role="status"
        >
          {message}
        </div>
      )}

      {loading ? (
        <div className="hw-loading">
          <div className="hw-spinner" />
          Loading your wellness dashboard...
        </div>
      ) : (
        <>
          <section className="hw-dashboard-grid">
            <article className="hw-hero">
              <div className="hw-hero-content">
                <span className="hw-kicker">DAILY WELLNESS SNAPSHOT</span>
                <h2>Your health journey starts with today.</h2>
                <p>
                  Keep track of your daily habits and build a wellness
                  routine that works for you.
                </p>

                <a href="#hw-entry" className="hw-hero-button">
                  Update today's progress
                  <ArrowUpRight size={17} />
                </a>

                <div className="hw-hero-bottom">
                  <div className="hw-hero-symbol">
                    <Waves size={22} />
                  </div>
                  <div>
                    <strong>{formatDate(selectedDate)}</strong>
                    <span>Your personal wellness log</span>
                  </div>
                </div>
              </div>

              <div className="hw-hero-art" aria-hidden="true">
                <div className="hw-art-orbit orbit-one" />
                <div className="hw-art-orbit orbit-two" />
                <div className="hw-art-circle">
                  <HeartPulse size={82} strokeWidth={1.1} />
                </div>
                <div className="hw-art-leaf leaf-one">✳</div>
                <div className="hw-art-leaf leaf-two">✦</div>
                <div className="hw-art-caption">LIVE WELL</div>
              </div>
            </article>

            <article className="hw-card hw-overall-card">
              <div className="hw-card-heading">
                <div>
                  <span className="hw-kicker">TODAY'S PROGRESS</span>
                  <h3>Wellness goals</h3>
                </div>
                <Target size={21} />
              </div>

              <ProgressRing
                value={Math.round(
                  progress.reduce((sum, item) => sum + item.percent, 0) / 3
                )}
                color="#b6d957"
                label="Overall"
              />

              <div className="hw-goal-mini-list">
                {progress.map((item) => (
                  <div className="hw-mini-goal" key={item.label}>
                    <span style={{ background: item.color }} />
                    <span>{item.shortLabel}</span>
                    <strong>{item.percent}%</strong>
                  </div>
                ))}
              </div>
            </article>

            <article className="hw-card hw-metric-card">
              <div className="hw-metric-title">
                <div className="hw-metric-icon water">
                  <Droplets size={20} />
                </div>
                <span>Water intake</span>
              </div>

              <strong className="hw-metric-number">
                {(entry.water_ml / 1000).toFixed(1)}
                <small> L</small>
              </strong>
              <p>Daily recorded intake</p>

              <div className="hw-horizontal-track">
                <span
                  style={{
                    width: `${percentage(entry.water_ml, entry.water_goal_ml)}%`,
                  }}
                />
              </div>

              <div className="hw-metric-foot">
                <span>{percentage(entry.water_ml, entry.water_goal_ml)}% of goal</span>
                <span>{entry.water_goal_ml.toLocaleString()} ml target</span>
              </div>
            </article>

            <article className="hw-card hw-metric-card">
              <div className="hw-metric-title">
                <div className="hw-metric-icon sleep">
                  <Moon size={20} />
                </div>
                <span>Sleep duration</span>
              </div>

              <strong className="hw-metric-number">
                {entry.sleep_hours}
                <small> hrs</small>
              </strong>
              <p>Daily recorded sleep</p>

              <div className="hw-horizontal-track purple">
                <span
                  style={{
                    width: `${percentage(entry.sleep_hours, entry.sleep_goal_hours)}%`,
                  }}
                />
              </div>

              <div className="hw-metric-foot">
                <span>{percentage(entry.sleep_hours, entry.sleep_goal_hours)}% of goal</span>
                <span>{entry.sleep_goal_hours} hrs target</span>
              </div>
            </article>

            <article className="hw-card hw-metric-card">
              <div className="hw-metric-title">
                <div className="hw-metric-icon activity">
                  <Footprints size={20} />
                </div>
                <span>Activity</span>
              </div>

              <strong className="hw-metric-number">
                {entry.activity_minutes}
                <small> min</small>
              </strong>
              <p>Daily recorded activity</p>

              <div className="hw-horizontal-track green">
                <span
                  style={{
                    width: `${percentage(entry.activity_minutes, entry.activity_goal_minutes)}%`,
                  }}
                />
              </div>

              <div className="hw-metric-foot">
                <span>{percentage(entry.activity_minutes, entry.activity_goal_minutes)}% of goal</span>
                <span>{entry.activity_goal_minutes} min target</span>
              </div>
            </article>

            <article className="hw-card hw-insight-card">
              <div className="hw-card-heading">
                <div>
                  <span className="hw-kicker">YOUR WELLNESS</span>
                  <h3>Consistency matters</h3>
                </div>
                <Sparkles size={22} />
              </div>

              <div className="hw-insight-graphic">
                <div className="hw-insight-circle">
                  <TrendingUp size={42} />
                </div>
                <span className="hw-insight-star">✦</span>
                <span className="hw-insight-dot" />
              </div>

              <p>
                Your daily records help you understand your habits over time.
                Keep recording your progress consistently.
              </p>
            </article>
          </section>

          <section className="hw-analytics-grid" id="hw-analytics">
            <article className="hw-card hw-chart-card">
              <div className="hw-card-heading">
                <div>
                  <span className="hw-kicker">RECENT ACTIVITY</span>
                  <h3>Your weekly activity</h3>
                </div>
                <span className="hw-period">Last 7 records</span>
              </div>

              <div className="hw-chart-summary">
                <strong>{averageActivity}</strong>
                <span>min average activity</span>
              </div>

              <div className="hw-bar-chart">
                {latest.length === 0 ? (
                  <p className="hw-empty">Save entries to see your activity chart.</p>
                ) : (
                  latest.map((record) => {
                    const height = Math.max(
                      5,
                      Math.min(100, (record.activity_minutes / Math.max(
                        entry.activity_goal_minutes,
                        ...latest.map((item) => item.activity_minutes),
                        1
                      )) * 100)
                    );

                    return (
                      <div className="hw-bar-column" key={record.id}>
                        <span className="hw-bar-value">
                          {record.activity_minutes}
                        </span>
                        <div className="hw-bar-track">
                          <div
                            className="hw-bar"
                            style={{ height: `${height}%` }}
                          />
                        </div>
                        <span className="hw-bar-label">
                          {new Date(
                            `${record.entry_date}T12:00:00`
                          ).toLocaleDateString('en-IN', {
                            weekday: 'short',
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </article>

            <article className="hw-card hw-stats-card">
              <div className="hw-card-heading">
                <div>
                  <span className="hw-kicker">RECENT AVERAGES</span>
                  <h3>Your activity insights</h3>
                </div>
                <TrendingUp size={21} />
              </div>

              <div className="hw-stat-row">
                <div className="hw-stat-icon water">
                  <Droplets size={20} />
                </div>
                <div>
                  <span>Average water intake</span>
                  <strong>{averageWater.toLocaleString()} ml</strong>
                </div>
              </div>

              <div className="hw-stat-row">
                <div className="hw-stat-icon sleep">
                  <Moon size={20} />
                </div>
                <div>
                  <span>Average sleep</span>
                  <strong>{averageSleep} hours</strong>
                </div>
              </div>

              <div className="hw-stat-row">
                <div className="hw-stat-icon activity">
                  <Activity size={20} />
                </div>
                <div>
                  <span>Average activity</span>
                  <strong>{averageActivity} minutes</strong>
                </div>
              </div>

              <p className="hw-small-note">
                Based on your most recent {latest.length} saved records.
              </p>
            </article>
          </section>

          <section className="hw-goals-section" id="hw-goals">
            <div className="hw-section-heading">
              <div>
                <span className="hw-kicker">PERSONAL TARGETS</span>
                <h2>Your daily goals</h2>
              </div>
              <span className="hw-section-icon"><Target size={22} /></span>
            </div>

            <div className="hw-goal-grid">
              {progress.map((item) => {
                const Icon = item.icon;

                return (
                  <article className="hw-card hw-goal-card" key={item.label}>
                    <div
                      className="hw-goal-icon"
                      style={{ color: item.color }}
                    >
                      <Icon size={23} />
                    </div>

                    <div className="hw-goal-info">
                      <span>{item.label}</span>
                      <strong>
                        {item.value.toLocaleString()} / {item.goal.toLocaleString()} {item.unit}
                      </strong>
                    </div>

                    <ProgressRing
                      value={item.percent}
                      color={item.color}
                      label="Done"
                    />
                  </article>
                );
              })}
            </div>
          </section>

          <section className="hw-entry-section" id="hw-entry">
            <div className="hw-section-heading">
              <div>
                <span className="hw-kicker">DAILY TRACKER</span>
                <h2>Record your wellness</h2>
                <p>Enter your daily information and update your personal goals.</p>
              </div>
              <div className="hw-entry-date">
                <Clock3 size={17} />
                {formatDate(selectedDate)}
              </div>
            </div>

            <form className="hw-card hw-entry-form" onSubmit={saveEntry}>
              <div className="hw-form-heading">
                <div className="hw-form-symbol"><Activity size={22} /></div>
                <div>
                  <h3>Daily wellness entry</h3>
                  <p>Only enter information you want to track.</p>
                </div>
              </div>

              <div className="hw-form-grid">
                <label className="hw-input-card">
                  <span><Droplets size={17} /> Water intake (ml)</span>
                  <input
                    type="number"
                    min="0"
                    max="20000"
                    value={entry.water_ml}
                    onChange={(e) => updateNumber('water_ml', e.target.value)}
                  />
                </label>

                <label className="hw-input-card">
                  <span><Moon size={17} /> Sleep duration (hours)</span>
                  <input
                    type="number"
                    min="0"
                    max="24"
                    step="0.5"
                    value={entry.sleep_hours}
                    onChange={(e) => updateNumber('sleep_hours', e.target.value)}
                  />
                </label>

                <label className="hw-input-card">
                  <span><Footprints size={17} /> Activity (minutes)</span>
                  <input
                    type="number"
                    min="0"
                    max="1440"
                    value={entry.activity_minutes}
                    onChange={(e) => updateNumber('activity_minutes', e.target.value)}
                  />
                </label>
              </div>

              <div className="hw-form-divider" />

              <div className="hw-form-heading">
                <div className="hw-form-symbol goal"><Target size={22} /></div>
                <div>
                  <h3>Personal goals</h3>
                  <p>Choose targets appropriate to your own circumstances.</p>
                </div>
              </div>

              <div className="hw-form-grid">
                <label className="hw-input-card">
                  <span><Droplets size={17} /> Water goal (ml)</span>
                  <input
                    type="number"
                    min="1"
                    max="20000"
                    value={entry.water_goal_ml}
                    onChange={(e) => updateNumber('water_goal_ml', e.target.value)}
                  />
                </label>

                <label className="hw-input-card">
                  <span><Moon size={17} /> Sleep goal (hours)</span>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    step="0.5"
                    value={entry.sleep_goal_hours}
                    onChange={(e) => updateNumber('sleep_goal_hours', e.target.value)}
                  />
                </label>

                <label className="hw-input-card">
                  <span><Activity size={17} /> Activity goal (minutes)</span>
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    value={entry.activity_goal_minutes}
                    onChange={(e) => updateNumber('activity_goal_minutes', e.target.value)}
                  />
                </label>
              </div>

              <label className="hw-notes-field">
                <span>Personal notes</span>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={entry.notes}
                  onChange={(e) =>
                    setEntry((previous) => ({
                      ...previous,
                      notes: e.target.value,
                    }))
                  }
                  placeholder="Write a few notes about your day..."
                />
              </label>

              <div className="hw-form-footer">
                <span>Your entry is saved to your YDHYA account.</span>
                <button type="submit" disabled={saving}>
                  {saving ? (
                    'Saving...'
                  ) : (
                    <>
                      <Save size={17} />
                      Save wellness entry
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          <section className="hw-history-section">
            <div className="hw-section-heading">
              <div>
                <span className="hw-kicker">YOUR RECORDS</span>
                <h2>Recent activity</h2>
              </div>
              <span className="hw-record-count">
                {history.length} records
              </span>
            </div>

            {history.length === 0 ? (
              <div className="hw-card hw-empty-history">
                <CalendarDays size={30} />
                <h3>No wellness records yet</h3>
                <p>Save your first daily entry to start building your history.</p>
              </div>
            ) : (
              <div className="hw-card hw-history-list">
                {history.slice(0, 7).map((record) => (
                  <button
                    type="button"
                    className={`hw-history-item ${
                      record.entry_date === selectedDate ? 'selected' : ''
                    }`}
                    key={record.id}
                    onClick={() => setSelectedDate(record.entry_date)}
                  >
                    <div className="hw-history-date">
                      <CalendarDays size={19} />
                      <div>
                        <strong>{formatDate(record.entry_date)}</strong>
                        <span>Daily wellness record</span>
                      </div>
                    </div>

                    <div className="hw-history-metrics">
                      <span><Droplets size={15} /> {record.water_ml} ml</span>
                      <span><Moon size={15} /> {record.sleep_hours} hrs</span>
                      <span><Activity size={15} /> {record.activity_minutes} min</span>
                    </div>

                    <ChevronRight size={18} />
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <footer className="hw-footer">
        <div className="hw-footer-brand">
          <HeartPulse size={18} /> YDHYA
        </div>
        <p>
          This tracker is for personal wellness record-keeping only. It does
          not diagnose medical conditions or replace professional medical
          advice.
        </p>
      </footer>
    </main>
  );
}
