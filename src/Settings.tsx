
import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import i18n from './i18n';
import {
  supportedLanguages,
  saveUserLanguage,
  type LanguageCode,
} from './i18n/preferences';
import {
  Settings as SettingsIcon,
  User,
  HeartPulse,
  Bell,
  Shield,
  Globe,
  Users,
  Save,
  Loader2,
  Download,
  Lock,
  LogOut,
  AlertCircle,
  CheckCircle,
  Palette,
  Phone,
  FileText,
} from 'lucide-react';

interface SettingsProps {
  userId: string;
}

type Profile = {
  full_name: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  blood_group: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  allergies: string;
  medical_conditions: string;
  medical_history: string;
  address: string;
};

type Preferences = {
  health_enabled: boolean;
  appointments_enabled: boolean;
  account_enabled: boolean;
};

const emptyProfile: Profile = {
  full_name: '',
  phone: '',
  date_of_birth: '',
  gender: '',
  blood_group: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  allergies: '',
  medical_conditions: '',
  medical_history: '',
  address: '',
};

const defaultPreferences: Preferences = {
  health_enabled: true,
  appointments_enabled: true,
  account_enabled: true,
};

const sections = [
  { id: 'personal', label: 'Personal Information', icon: User },
  { id: 'health', label: 'Health Profile', icon: HeartPulse },
  { id: 'emergency', label: 'Emergency Contacts', icon: Phone },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'family', label: 'Family Health', icon: Users },
  { id: 'preferences', label: 'App Preferences', icon: Palette },
  { id: 'security', label: 'Privacy & Security', icon: Shield },
  { id: 'data', label: 'Data Management', icon: Download },
];

// Keep these components outside Settings to prevent input remounting.
function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder = '',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="settings-field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={event => onChange(event.target.value)}
      />
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder = '',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="settings-field">
      <span>{label}</span>
      <textarea
        value={value}
        placeholder={placeholder}
        rows={3}
        onChange={event => onChange(event.target.value)}
      />
    </label>
  );
}

export default function Settings({ userId }: SettingsProps) {
  const [activeSection, setActiveSection] = useState('personal');

  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [preferences, setPreferences] =
    useState<Preferences>(defaultPreferences);

  const [familyRecordCount, setFamilyRecordCount] = useState(0);

  const [language, setLanguage] = useState<LanguageCode>('en');
  const [theme, setTheme] = useState('light');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] =
    useState<'success' | 'error' | ''>('');

  useEffect(() => {
    let cancelled = false;

    async function loadSettings() {
      setLoading(true);
      setMessage('');

      try {
        const [
          profileResult,
          preferencesResult,
          familyResult,
          appPreferencesResult,
        ] = await Promise.all([
          supabase
            .from('profiles')
            .select(`
              full_name,
              phone,
              date_of_birth,
              gender,
              blood_group,
              emergency_contact_name,
              emergency_contact_phone,
              allergies,
              medical_conditions,
              medical_history,
              address
            `)
            .eq('id', userId)
            .maybeSingle(),

          supabase
            .from('user_notification_preferences')
            .select(`
              health_enabled,
              appointments_enabled,
              account_enabled
            `)
            .eq('user_id', userId)
            .maybeSingle(),

          supabase
            .from('ydhya_family_medical_records')
            .select('id', { count: 'exact', head: true })
            .eq('owner_user_id', userId),

          supabase
            .from('user_app_preferences')
            .select('language')
            .eq('user_id', userId)
            .maybeSingle(),
        ]);

        if (cancelled) return;

        if (profileResult.error) {
          setMessage('Unable to load your profile.');
          setMessageType('error');
        } else if (profileResult.data) {
          setProfile({
            ...emptyProfile,
            ...profileResult.data,
            date_of_birth: profileResult.data.date_of_birth || '',
          });
        }

        if (preferencesResult.data) {
          setPreferences({
            health_enabled: preferencesResult.data.health_enabled ?? true,
            appointments_enabled:
              preferencesResult.data.appointments_enabled ?? true,
            account_enabled: preferencesResult.data.account_enabled ?? true,
          });
        }

        if (!familyResult.error) {
          setFamilyRecordCount(familyResult.count || 0);
        }

        const savedLanguage = supportedLanguages.some(
          item => item.code === appPreferencesResult.data?.language
        )
          ? (appPreferencesResult.data!.language as LanguageCode)
          : 'en';

        setLanguage(savedLanguage);
        await i18n.changeLanguage(savedLanguage);
      } catch (error) {
        console.error('Settings loading failed:', error);

        if (!cancelled) {
          setMessage('Unable to load all settings.');
          setMessageType('error');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    if (userId) {
      loadSettings();
    } else {
      setLoading(false);
      setMessage('User session not available.');
      setMessageType('error');
    }

    return () => {
      cancelled = true;
    };
  }, [userId]);

  function showMessage(
    text: string,
    type: 'success' | 'error'
  ) {
    setMessage(text);
    setMessageType(type);
  }

  async function handleLanguageChange(
    selectedLanguage: LanguageCode
  ) {
    if (saving) return;

    setSaving(true);
    setMessage('');

    try {
      await saveUserLanguage(userId, selectedLanguage);
      setLanguage(selectedLanguage);
      showMessage(
        'Language preference saved successfully.',
        'success'
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Unable to save language preference.';

      showMessage(errorMessage, 'error');
    } finally {
      setSaving(false);
    }
  }

  function updateProfile(
    key: keyof Profile,
    value: string
  ) {
    setProfile(current => ({
      ...current,
      [key]: value,
    }));
    setMessage('');
  }

  async function saveProfile() {
    if (saving) return;

    if (!profile.full_name.trim()) {
      showMessage('Please enter your full name.', 'error');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: profile.full_name.trim(),
          phone: profile.phone.trim(),
          date_of_birth: profile.date_of_birth || null,
          gender: profile.gender || null,
          blood_group: profile.blood_group || null,
          emergency_contact_name:
            profile.emergency_contact_name.trim(),
          emergency_contact_phone:
            profile.emergency_contact_phone.trim(),
          allergies: profile.allergies.trim(),
          medical_conditions: profile.medical_conditions.trim(),
          medical_history: profile.medical_history.trim(),
          address: profile.address.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        showMessage(
          `Unable to update profile: ${error.message}`,
          'error'
        );
      } else {
        showMessage('Profile updated successfully.', 'success');
      }
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'Unable to update profile.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveNotifications() {
    if (saving) return;

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('user_notification_preferences')
        .upsert(
          {
            user_id: userId,
            ...preferences,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );

      if (error) {
        showMessage(
          `Unable to save preferences: ${error.message}`,
          'error'
        );
      } else {
        showMessage(
          'Notification preferences saved.',
          'success'
        );
      }
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'Unable to save preferences.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  async function updatePassword() {
    if (saving) return;

    if (newPassword.length < 8) {
      showMessage(
        'Password must contain at least 8 characters.',
        'error'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      showMessage('Passwords do not match.', 'error');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        showMessage(
          `Password update failed: ${error.message}`,
          'error'
        );
      } else {
        setNewPassword('');
        setConfirmPassword('');
        showMessage(
          'Password updated successfully.',
          'success'
        );
      }
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : 'Password update failed.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    const confirmed = window.confirm(
      'Are you sure you want to sign out?'
    );

    if (!confirmed) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      showMessage(`Sign out failed: ${error.message}`, 'error');
    }
  }

  function downloadProfileData() {
    const exportData = {
      exported_at: new Date().toISOString(),
      profile,
      notification_preferences: preferences,
      family_medical_record_count: familyRecordCount,
    };

    const blob = new Blob(
      [JSON.stringify(exportData, null, 2)],
      { type: 'application/json' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'ydhya-my-account-data.json';
    link.click();

    URL.revokeObjectURL(url);

    showMessage(
      'Your account data export was prepared.',
      'success'
    );
  }

  if (loading) {
    return (
      <div className="settings-loading">
        <Loader2 className="settings-spinner" size={25} />
        <p>Loading your YDHYA settings...</p>
      </div>
    );
  }

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <div>
          <h2>Settings Centre</h2>
          <p>Manage your YDHYA account, health and preferences.</p>
        </div>
        <SettingsIcon size={29} />
      </div>

      <div className="settings-layout">
        <aside className="settings-navigation">
          {sections.map(section => {
            const Icon = section.icon;

            return (
              <button
                type="button"
                key={section.id}
                className={
                  activeSection === section.id
                    ? 'settings-nav-item active'
                    : 'settings-nav-item'
                }
                onClick={() => {
                  setActiveSection(section.id);
                  setMessage('');
                }}
              >
                <Icon size={18} />
                <span>{section.label}</span>
              </button>
            );
          })}
        </aside>

        <main className="settings-content">
          {activeSection === 'personal' && (
            <section className="settings-card">
              <h3><User size={20} /> Personal Information</h3>
              <p className="settings-description">
                Keep your account information up to date.
              </p>

              <div className="settings-grid">
                <Field
                  label="Full name"
                  value={profile.full_name}
                  onChange={v => updateProfile('full_name', v)}
                />

                <Field
                  label="Phone number"
                  value={profile.phone}
                  onChange={v => updateProfile('phone', v)}
                />

                <Field
                  label="Date of birth"
                  type="date"
                  value={profile.date_of_birth}
                  onChange={v => updateProfile('date_of_birth', v)}
                />

                <label className="settings-field">
                  <span>Gender</span>
                  <select
                    value={profile.gender}
                    onChange={e =>
                      updateProfile('gender', e.target.value)
                    }
                  >
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">
                      Prefer not to say
                    </option>
                  </select>
                </label>
              </div>

              <TextAreaField
                label="Address"
                value={profile.address}
                onChange={v => updateProfile('address', v)}
              />

              <button
                type="button"
                className="settings-primary-button"
                onClick={saveProfile}
                disabled={saving}
              >
                <Save size={17} />
                {saving ? 'Saving...' : 'Save Personal Information'}
              </button>
            </section>
          )}

          {activeSection === 'health' && (
            <section className="settings-card">
              <h3><HeartPulse size={20} /> Health Profile</h3>
              <p className="settings-description">
                Maintain your medical information for healthcare purposes.
              </p>

              <div className="settings-grid">
                <label className="settings-field">
                  <span>Blood group</span>
                  <select
                    value={profile.blood_group}
                    onChange={e =>
                      updateProfile('blood_group', e.target.value)
                    }
                  >
                    <option value="">Select blood group</option>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(v => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </label>
              </div>

              <TextAreaField
                label="Known allergies"
                value={profile.allergies}
                onChange={v => updateProfile('allergies', v)}
                placeholder="Enter known allergies or write None"
              />

              <TextAreaField
                label="Medical conditions"
                value={profile.medical_conditions}
                onChange={v => updateProfile('medical_conditions', v)}
              />

              <TextAreaField
                label="Medical history"
                value={profile.medical_history}
                onChange={v => updateProfile('medical_history', v)}
              />

              <p className="settings-note">
                Keep medical information accurate. This information does
                not replace professional medical assessment.
              </p>

              <button
                type="button"
                className="settings-primary-button"
                onClick={saveProfile}
                disabled={saving}
              >
                <Save size={17} />
                {saving ? 'Saving...' : 'Save Health Profile'}
              </button>
            </section>
          )}

          {activeSection === 'emergency' && (
            <section className="settings-card">
              <h3><Phone size={20} /> Emergency Contacts</h3>
              <p className="settings-description">
                Keep a trusted emergency contact available.
              </p>

              <Field
                label="Contact person's name"
                value={profile.emergency_contact_name}
                onChange={v =>
                  updateProfile('emergency_contact_name', v)
                }
              />

              <Field
                label="Contact phone number"
                value={profile.emergency_contact_phone}
                onChange={v =>
                  updateProfile('emergency_contact_phone', v)
                }
              />

              <button
                type="button"
                className="settings-primary-button"
                onClick={saveProfile}
                disabled={saving}
              >
                <Save size={17} />
                {saving ? 'Saving...' : 'Save Emergency Contact'}
              </button>
            </section>
          )}

          {activeSection === 'notifications' && (
            <section className="settings-card">
              <h3><Bell size={20} /> Notification Preferences</h3>
              <p className="settings-description">
                Choose which notification categories you want enabled.
              </p>

              {([
                ['health_enabled', 'Health notifications', 'Health updates and reports'],
                ['appointments_enabled', 'Appointment notifications', 'Appointment updates and reminders'],
                ['account_enabled', 'Account notifications', 'Important account updates'],
              ] as const).map(([key, label, description]) => (
                <label className="settings-toggle" key={key}>
                  <span>
                    <strong>{label}</strong>
                    <small>{description}</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={preferences[key]}
                    onChange={e =>
                      setPreferences(current => ({
                        ...current,
                        [key]: e.target.checked,
                      }))
                    }
                  />
                </label>
              ))}

              <button
                type="button"
                className="settings-primary-button"
                onClick={saveNotifications}
                disabled={saving}
              >
                <Save size={17} />
                {saving ? 'Saving...' : 'Save Notification Preferences'}
              </button>
            </section>
          )}

          {activeSection === 'family' && (
            <section className="settings-card">
              <h3><Users size={20} /> Family Health</h3>
              <p className="settings-description">
                Overview of your existing family medical records.
              </p>

              <div className="settings-stat">
                <FileText size={26} />
                <div>
                  <strong>{familyRecordCount}</strong>
                  <span>Family medical records</span>
                </div>
              </div>

              <p className="settings-note">
                Manage individual family members and their records through
                the Family Health section of your YDHYA dashboard.
              </p>
            </section>
          )}

          {activeSection === 'preferences' && (
            <section className="settings-card">
              <h3><Globe size={20} /> App Preferences</h3>

              <label className="settings-field">
                <span>Preferred language</span>
                <select
                  value={language}
                  disabled={saving}
                  onChange={e =>
                    handleLanguageChange(e.target.value as LanguageCode)
                  }
                >
                  {supportedLanguages.map(item => (
                    <option key={item.code} value={item.code}>
                      {item.nativeName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="settings-field">
                <span>Appearance</span>
                <select
                  value={theme}
                  onChange={e => setTheme(e.target.value)}
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                  <option value="system">System default</option>
                </select>
              </label>

              <p className="settings-note">
                Your language preference is saved to your account and applied
                through YDHYA's translation system. Appearance selection is
                currently temporary.
              </p>
            </section>
          )}

          {activeSection === 'security' && (
            <section className="settings-card">
              <h3><Shield size={20} /> Privacy & Security</h3>

              <h4><Lock size={17} /> Change Password</h4>

              <Field
                label="New password"
                type="password"
                value={newPassword}
                onChange={setNewPassword}
              />

              <Field
                label="Confirm new password"
                type="password"
                value={confirmPassword}
                onChange={setConfirmPassword}
              />

              <button
                type="button"
                className="settings-primary-button"
                onClick={updatePassword}
                disabled={saving}
              >
                <Shield size={17} />
                {saving ? 'Updating...' : 'Update Password'}
              </button>

              <div className="settings-info">
                <strong>Protect your account</strong>
                <p>
                  Use a unique password and never share your login
                  credentials with anyone.
                </p>
              </div>

              <button
                type="button"
                className="settings-danger-button"
                onClick={signOut}
              >
                <LogOut size={17} /> Sign Out
              </button>

              <p className="settings-note">
                Two-factor authentication and active-session management
                are not yet implemented in this Settings page.
              </p>
            </section>
          )}

          {activeSection === 'data' && (
            <section className="settings-card">
              <h3><Download size={20} /> Data Management</h3>
              <p className="settings-description">
                Download a copy of the account information currently
                loaded in this page.
              </p>

              <button
                type="button"
                className="settings-primary-button"
                onClick={downloadProfileData}
              >
                <Download size={17} /> Download My Account Data
              </button>

              <div className="settings-info">
                <strong>Account deletion</strong>
                <p>
                  Account deletion requires a secure request and review
                  workflow. It is not available from this page yet.
                </p>
              </div>
            </section>
          )}

          {message && (
            <div
              className={`settings-message ${
                messageType === 'error'
                  ? 'settings-error'
                  : 'settings-success'
              }`}
              role="status"
            >
              {messageType === 'error'
                ? <AlertCircle size={18} />
                : <CheckCircle size={18} />}
              {message}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
