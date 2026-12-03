import { createContext, useContext, useEffect, useState } from 'react'

export type Locale = 'es' | 'en'

const LOCALE_KEY = 'locale'

const translations = {
  es: {
    'nav.settings': 'Ajustes',
    'settings.title': 'Ajustes',
    'settings.language.section': 'Idioma',
    'settings.language.label': 'Idioma de la aplicación',
    'settings.language.description': 'Elige el idioma de la interfaz.',
    'settings.language.es': 'Español',
    'settings.language.en': 'English',
    'settings.appearance': 'Apariencia',
    'settings.theme.label': 'Tema',
    'settings.theme.description': 'Modo de color de la aplicación',
    'settings.theme.system': 'Sistema',
    'settings.theme.light': 'Claro',
    'settings.theme.dark': 'Oscuro',
    'settings.color.label': 'Color',
    'settings.color.description': 'Botones y elementos activos',
    'settings.color.custom': 'Color personalizado',
    'settings.fontSize.label': 'Tamaño de fuente',
    'settings.fontSize.description': 'Tamaño de texto de la interfaz',
    'settings.documents.footerEnabled': 'Mostrar pie en las facturas PDF',
    'settings.documents.footerDescription': 'Incluye el nombre y los datos de empresa guardados en la factura, además del texto que configures.',
    'settings.documents.footerText': 'Texto adicional del pie',
    'settings.documents.footerPlaceholder': 'Gracias por su confianza.',
    'settings.documents.footerNote': 'Se muestra junto a los datos del emisor. Este texto es informativo, no una leyenda fiscal.',
  },
  en: {
    'nav.settings': 'Settings',
    'settings.title': 'Settings',
    'settings.language.section': 'Language',
    'settings.language.label': 'Application language',
    'settings.language.description': 'Choose the interface language.',
    'settings.language.es': 'Español',
    'settings.language.en': 'English',
    'settings.appearance': 'Appearance',
    'settings.theme.label': 'Theme',
    'settings.theme.description': 'Application color mode',
    'settings.theme.system': 'System',
    'settings.theme.light': 'Light',
    'settings.theme.dark': 'Dark',
    'settings.color.label': 'Accent color',
    'settings.color.description': 'Buttons and active elements',
    'settings.color.custom': 'Custom color',
    'settings.fontSize.label': 'Font size',
    'settings.fontSize.description': 'Interface text size',
    'settings.documents.footerEnabled': 'Show footer on invoice PDFs',
    'settings.documents.footerDescription': 'Includes the company name and details saved on the invoice, plus your custom text.',
    'settings.documents.footerText': 'Additional footer text',
    'settings.documents.footerPlaceholder': 'Thank you for your business.',
    'settings.documents.footerNote': 'Shown with the issuer details. This is informational text, not a tax statement.',
  },
} as const

type TranslationKey = keyof typeof translations.es

type LocaleContextValue = {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: TranslationKey) => string
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'es',
  setLocale: () => {},
  t: (key) => translations.es[key],
})

function storedLocale(): Locale {
  const value = localStorage.getItem(LOCALE_KEY)
  return value === 'en' ? 'en' : 'es'
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(storedLocale)

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  function setLocale(nextLocale: Locale) {
    localStorage.setItem(LOCALE_KEY, nextLocale)
    setLocaleState(nextLocale)
  }

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t: (key) => translations[locale][key] }}>
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale() {
  return useContext(LocaleContext)
}
