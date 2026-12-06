
import i18n from './index'
import { supabase } from '../lib/supabase'

export const supportedLanguages = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം' },
] as const

export type LanguageCode =
  (typeof supportedLanguages)[number]['code']

export async function loadUserLanguage(userId: string) {
  const { data, error } = await supabase
    .from('user_app_preferences')
    .select('language')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    console.error('Unable to load language preference:', error)
    return
  }

  const savedLanguage = supportedLanguages.some(
    item => item.code === data?.language
  )
    ? (data!.language as LanguageCode)
    : 'en'

  await i18n.changeLanguage(savedLanguage)
}

export async function saveUserLanguage(
  userId: string,
  language: LanguageCode
) {
  const { error } = await supabase
    .from('user_app_preferences')
    .upsert(
      {
        user_id: userId,
        language,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )

  if (error) throw error

  await i18n.changeLanguage(language)
}
