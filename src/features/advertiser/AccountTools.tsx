'use client'

import { useState } from 'react'
import { mockConsoleEmail, mockConsoleUser, mockNotificationPreferences, mockSettingsStorageKeys } from '@/data/console'
import { logChange } from './managerData'

// These read and write the same browser keys as the publisher/admin /settings page,
// so a preference saved in one console shows in the other. Nothing reaches a backend.
type Profile = { name: string; email: string }
type Prefs = typeof mockNotificationPreferences
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function read<T extends object>(key: string, fallback: T): T {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return value && typeof value === 'object' ? { ...fallback, ...value } : fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function UserProfile({ onNotify }: { onNotify: (message: string) => void }) {
  const [profile, setProfile] = useState(() =>
    read<Profile>(mockSettingsStorageKeys.profile, { name: mockConsoleUser.name, email: mockConsoleEmail }),
  )
  const [touched, setTouched] = useState(false)
  const nameError = profile.name.trim() ? '' : 'Enter your name.'
  const emailError = emailPattern.test(profile.email) ? '' : 'Enter a valid email address.'
  return (
    <section className="ov-set">
      <h2>Your profile</h2>
      <form
        className="ov-card"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          setTouched(true)
          if (nameError || emailError) return
          const next = { name: profile.name.trim(), email: profile.email.trim() }
          if (!write(mockSettingsStorageKeys.profile, next)) return onNotify('Could not save. Check browser storage.')
          logChange('Updated profile', next.name)
          onNotify('Profile saved in this browser.')
        }}
      >
        <label className="ov-row">
          <strong>Name</strong>
          <input value={profile.name} maxLength={80} autoComplete="name" aria-invalid={touched && !!nameError} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
        </label>
        {touched && nameError && <small className="ov-error" role="alert">{nameError}</small>}
        <label className="ov-row">
          <strong>Email</strong>
          <input type="email" value={profile.email} autoComplete="email" aria-invalid={touched && !!emailError} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
        </label>
        {touched && emailError && <small className="ov-error" role="alert">{emailError}</small>}
        <div className="ov-card-foot">
          <button className="am-btn am-primary">Save</button>
        </div>
      </form>
    </section>
  )
}

export function PasswordForm({ onNotify }: { onNotify: (message: string) => void }) {
  const [values, setValues] = useState({ current: '', next: '', confirm: '' })
  const [touched, setTouched] = useState(false)
  const errors = {
    current: values.current ? '' : 'Enter the current password.',
    next: values.next.length >= 8 ? '' : 'Use at least 8 characters.',
    confirm: values.confirm === values.next ? '' : 'Passwords do not match.',
  }
  const fields = [
    ['current', 'Current password', 'current-password'],
    ['next', 'New password', 'new-password'],
    ['confirm', 'Confirm new password', 'new-password'],
  ] as const
  return (
    <section className="ov-set">
      <h2>Password</h2>
      <p>This form only checks the fields. No password is sent anywhere or stored.</p>
      <form
        className="ov-card"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          setTouched(true)
          if (errors.current || errors.next || errors.confirm) return
          setValues({ current: '', next: '', confirm: '' })
          setTouched(false)
          onNotify('Demo password updated. Nothing was sent or stored.')
        }}
      >
        {fields.map(([key, label, auto]) => (
          <div key={key} className="ov-field">
            <label className="ov-row">
              <strong>{label}</strong>
              <input type="password" autoComplete={auto} value={values[key]} aria-invalid={touched && !!errors[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
            </label>
            {touched && errors[key] && <small className="ov-error" role="alert">{errors[key]}</small>}
          </div>
        ))}
        <div className="ov-card-foot">
          <button className="am-btn am-primary">Update password</button>
        </div>
      </form>
    </section>
  )
}

export function NotificationPrefs({ onNotify }: { onNotify: (message: string) => void }) {
  const [prefs, setPrefs] = useState(() => read<Prefs>(mockSettingsStorageKeys.notifications, mockNotificationPreferences))
  const options = [
    ['security', 'Security notices', 'Sign-ins and changes to access.'],
    ['product', 'Product updates', 'New features and improvements.'],
    ['account', 'Account activity', 'Campaign reviews, billing and budget alerts.'],
  ] as const
  return (
    <section className="ov-set">
      <h2>Notifications</h2>
      <p>Choose which demo notifications this account shows.</p>
      <div className="ov-card">
        {options.map(([key, label, hint]) => (
          <label key={key} className="ov-row ov-switch">
            <span>
              <strong>{label}</strong>
              <small>{hint}</small>
            </span>
            <input type="checkbox" role="switch" checked={prefs[key]} onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })} />
          </label>
        ))}
        <div className="ov-card-foot">
          <button
            className="am-btn am-primary"
            onClick={() => {
              if (!write(mockSettingsStorageKeys.notifications, prefs)) return onNotify('Could not save. Check browser storage.')
              logChange('Saved notification preferences', 'Demo')
              onNotify('Notification preferences saved in this browser.')
            }}
          >
            Save
          </button>
        </div>
      </div>
    </section>
  )
}
