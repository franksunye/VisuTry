// Only the consumer and editorial layouts mount this navigation. Keep storefronts independent.
const copy = {
  en: ['Sign in', 'More try-ons', 'Beyond eyewear.', 'Outfits', 'Shoes', 'Accessories', 'Close'],
  ar: ['دخول', 'تجارب أخرى', 'جرّب أكثر من النظارات', 'ملابس', 'أحذية', 'إكسسوارات', 'إغلاق'],
  de: ['Anmelden', 'Mehr anprobieren', 'Mehr als Brillen', 'Outfits', 'Schuhe', 'Accessoires', 'Schließen'],
  es: ['Iniciar sesión', 'Probar más', 'Más allá de las gafas', 'Conjuntos', 'Zapatos', 'Accesorios', 'Cerrar'],
  fr: ['Connexion', 'Autres essais', 'Au-delà des lunettes', 'Tenues', 'Chaussures', 'Accessoires', 'Fermer'],
  id: ['Masuk', 'Coba lainnya', 'Selain kacamata', 'Pakaian', 'Sepatu', 'Aksesori', 'Tutup'],
  ja: ['ログイン', 'ほかの試着', 'メガネ以外も試着', '服', '靴', 'アクセサリー', '閉じる'],
  pt: ['Entrar', 'Provar mais', 'Além dos óculos', 'Roupas', 'Calçados', 'Acessórios', 'Fechar'],
  ru: ['Войти', 'Другие примерки', 'Не только очки', 'Одежда', 'Обувь', 'Аксессуары', 'Закрыть'],
} as const

export function navigationCopy(locale?: string) {
  const [signIn, more, heading, outfit, shoes, accessories, close] = copy[locale as keyof typeof copy] ?? copy.en
  return { signIn, more, heading, outfit, shoes, accessories, close }
}

export function hasConsumerNavigation(path: string | null) {
  const [, locale, section] = (path ?? '').split('/')
  return (
    Object.prototype.hasOwnProperty.call(copy, locale) &&
    !['business', 'merchant', 'c', 'store', 'try', 'demo', 'admin'].includes(section)
  )
}
