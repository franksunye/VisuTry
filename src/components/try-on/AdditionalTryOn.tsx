import Link from 'next/link'
import { Camera, Image as Product } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { getTryOnConfig, type TryOnType } from '@/config/try-on-types'
import { navigationCopy } from '@/components/consumer/navigation'
import { tryOnText } from './try-on-text'
import { TryOnStartLink } from './TryOnStartLink'

const instructions = {
  en: ['Which photos do I need?', 'Use a full-length photo.', 'Keep both feet in view.', 'Show where you’ll wear it.', 'Add a separate, clear product photo.', 'Do I need an app?', 'Use your browser on mobile or desktop. Each successful preview uses one credit.'],
  ar: ['ما الصور المطلوبة؟', 'استخدم صورة لكامل الجسم.', 'أظهر القدمين معًا.', 'أظهر موضع ارتداء الإكسسوار.', 'أضف صورة واضحة ومنفصلة للمنتج.', 'هل أحتاج إلى تطبيق؟', 'استخدم متصفّح الهاتف أو الكمبيوتر. تستهلك كل معاينة ناجحة رصيدًا واحدًا.'],
  de: ['Welche Fotos brauche ich?', 'Nutzen Sie ein Ganzkörperfoto.', 'Beide Füße sollten sichtbar sein.', 'Zeigen Sie die Stelle, an der Sie das Accessoire tragen.', 'Fügen Sie ein separates, scharfes Produktfoto hinzu.', 'Brauche ich eine App?', 'Die Anprobe läuft im Browser auf Smartphone und Computer. Jede erfolgreiche Vorschau kostet einen Credit.'],
  es: ['¿Qué fotos necesito?', 'Usa una foto de cuerpo entero.', 'Muestra ambos pies.', 'Muestra dónde llevarás el accesorio.', 'Añade una foto nítida del producto por separado.', '¿Necesito una aplicación?', 'Usa el navegador del móvil o del ordenador. Cada vista previa generada cuesta un crédito.'],
  fr: ['Quelles photos choisir ?', 'Utilisez une photo en pied.', 'Montrez vos deux pieds.', 'Montrez où vous porterez l’accessoire.', 'Ajoutez une photo nette du produit seul.', 'Faut-il une application ?', 'Utilisez votre navigateur sur mobile ou ordinateur. Chaque aperçu généré coûte un crédit.'],
  id: ['Foto apa yang diperlukan?', 'Gunakan foto seluruh tubuh.', 'Pastikan kedua kaki terlihat.', 'Tampilkan bagian tubuh tempat aksesori dipakai.', 'Tambahkan foto produk yang jelas secara terpisah.', 'Perlu aplikasi?', 'Gunakan peramban ponsel atau komputer. Setiap pratinjau yang berhasil dibuat menggunakan satu kredit.'],
  ja: ['どんな写真が必要ですか？', '全身が写った写真を使います。', '両足が見える写真を使います。', 'アクセサリーを着ける場所が見える写真を使います。', '商品がはっきり写った写真を別に追加します。', 'アプリは必要ですか？', 'スマホやパソコンのブラウザで使えます。プレビューの生成に成功すると1クレジットを消費します。'],
  pt: ['Quais fotos devo usar?', 'Use uma foto de corpo inteiro.', 'Mostre os dois pés.', 'Mostre onde vai usar o acessório.', 'Adicione uma foto nítida do produto em separado.', 'Preciso de um aplicativo?', 'Use o navegador do celular ou computador. Cada prévia gerada custa um crédito.'],
  ru: ['Какие фото нужны?', 'Используйте фото в полный рост.', 'Обе стопы должны быть видны.', 'Покажите, где будете носить аксессуар.', 'Добавьте отдельное чёткое фото товара.', 'Нужно приложение?', 'Примерка работает в браузере телефона или компьютера. За каждый готовый результат списывается один кредит.'],
}

export function additionalCopy(locale: string, kind: TryOnType) {
  const [photos, outfit, shoes, accessories, product, app, browser] = instructions[locale as keyof typeof instructions] ?? instructions.en
  const tip = kind === 'OUTFIT' ? outfit : kind === 'SHOES' ? shoes : accessories
  const config = getTryOnConfig(kind)
  const t = tryOnText(locale)
  const title = locale === 'en' ? config.displayName : [t(config.name), t('Try-On')].join(' · ')
  return { title, tip, product, browser, faq: [{ question: photos, answer: tip + ' ' + product }, { question: app, answer: browser }] }
}

export async function AdditionalTryOn({ locale, type, kind }: { locale: string; type: string; kind: TryOnType }) {
  const nav = await getTranslations({ locale, namespace: 'nav' })
  const landing = await getTranslations({ locale, namespace: 'marketing.tryOnLanding' })
  const { title, tip, product, browser, faq } = additionalCopy(locale, kind)
  const t = tryOnText(locale)
  const labels = navigationCopy(locale)
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 text-slate-950">
      {locale !== 'en' && (
        <section className="rounded-3xl bg-blue-50 p-6 md:p-10">
          <p className="font-semibold text-blue-700">{labels.heading}</p>
          <h1 className="my-4 break-words text-3xl font-bold md:text-5xl">{title}</h1>
          <div className="my-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white p-5"><Camera aria-hidden className="mb-4 text-blue-700" /><strong>{t('Your Photo')}</strong><p>{tip}</p></div>
            <div className="rounded-2xl bg-white p-5"><Product aria-hidden className="mb-4 text-blue-700" /><strong>{t(getTryOnConfig(kind).itemImageLabel)}</strong><p>{product}</p></div>
          </div>
          <TryOnStartLink locale={locale} type={type} label={labels.signIn + ' · ' + t('Try On')} prefetch={false} />
          <p className="mt-4 text-sm">{browser}</p>
        </section>
      )}
      <div className="flex flex-wrap gap-5 py-6 font-semibold text-blue-700">
        <Link href={`/${locale}/pricing`} prefetch={false}>{nav('pricing')}</Link>
        <Link href={`/${locale}/face-shape-detector`} prefetch={false}>{nav('faceShapeDetector')}</Link>
        <Link href={`/${locale}/blog/prescription-glasses-virtual-tryon-guide`} prefetch={false}>{nav('tryGlasses')} · {landing('guideLink')}</Link>
      </div>
      {faq.map(row => <details key={row.question} className="border-t py-4"><summary className="cursor-pointer font-semibold">{row.question}</summary><p className="pt-2">{row.answer}</p></details>)}
    </div>
  )
}
