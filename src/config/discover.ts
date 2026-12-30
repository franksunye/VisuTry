import type { Locale } from '@/i18n'

export const DISCOVER_FEATURED_EXPERIENCES = [
  {
    merchantSlug: 'ello-sunglasses',
    experienceSlug: 'petite-fit',
  },
  {
    merchantSlug: 'article-one',
    experienceSlug: 'find-your-fit',
  },
  {
    merchantSlug: 'article-one',
    experienceSlug: 'active-eyewear',
  },
  {
    merchantSlug: 'akila',
    experienceSlug: 'statement-frames',
  },
  {
    merchantSlug: 'lowercase-nyc',
    experienceSlug: 'sunglasses-edit',
  },
  {
    merchantSlug: 'framed-ewe',
    experienceSlug: 'find-your-frames',
  },
] as const

export const DISCOVER_MERCHANT_SLUGS = [
  'ello-sunglasses',
  'lowercase-nyc',
  'akila',
  'article-one',
  'framed-ewe',
] as const

type DiscoverLabels = {
  title: string
  featuredTitle: string
  merchantsTitle: string
  referenceDisclosure: string
  referenceLabel: string
  liveLabel: string
  exploreEdit: string
  openStore: string
  frames: string
  demo: string
  intents: Record<typeof DISCOVER_FEATURED_EXPERIENCES[number]['experienceSlug'], string>
}

export type DiscoverPageCopy = DiscoverLabels & {
  metaTitle: string
  metaDescription: string
}

const localizedMeta: Record<Locale, Pick<DiscoverPageCopy, 'metaTitle' | 'metaDescription'>> = {
  en: {
    metaTitle: 'Discover Eyewear for Your Fit, Style & Occasion | VisuTry',
    metaDescription: 'Explore focused eyewear experiences for fit, style, activity, and occasion, then continue into a real Store or Campaign journey.',
  },
  id: {
    metaTitle: 'Temukan Kacamata untuk Bentuk, Gaya, dan Acara Anda | VisuTry',
    metaDescription: 'Jelajahi pengalaman kacamata terkurasi untuk ukuran, gaya, aktivitas, dan acara Anda.',
  },
  ar: {
    metaTitle: 'اكتشف النظارات المناسبة لملاءمتك وأسلوبك ومناسبتك | VisuTry',
    metaDescription: 'استكشف تجارب نظارات منسقة للملاءمة والأسلوب والنشاط والمناسبة.',
  },
  ru: {
    metaTitle: 'Найдите очки для вашей посадки, стиля и повода | VisuTry',
    metaDescription: 'Изучайте подборки очков для посадки, стиля, активности и разных случаев.',
  },
  de: {
    metaTitle: 'Brillen für Passform, Stil und Anlass entdecken | VisuTry',
    metaDescription: 'Entdecke kuratierte Brillenerlebnisse für Passform, Stil, Aktivität und Anlass.',
  },
  ja: {
    metaTitle: '顔立ち・スタイル・シーンに合うメガネを探す | VisuTry',
    metaDescription: 'フィット、スタイル、アクティビティ、シーン別のメガネ体験を見つけましょう。',
  },
  es: {
    metaTitle: 'Descubre gafas para tu ajuste, estilo y ocasión | VisuTry',
    metaDescription: 'Explora experiencias de gafas seleccionadas para tu ajuste, estilo, actividad y ocasión.',
  },
  pt: {
    metaTitle: 'Descubra óculos para o seu ajuste, estilo e ocasião | VisuTry',
    metaDescription: 'Explore experiências de óculos selecionadas para ajuste, estilo, atividade e ocasião.',
  },
  fr: {
    metaTitle: 'Trouvez des lunettes adaptées à votre style et à chaque occasion | VisuTry',
    metaDescription: 'Explorez des expériences de lunettes sélectionnées pour la forme, le style et l’occasion.',
  },
}

const labels: Record<Locale, DiscoverLabels> = {
  en: {
    title: 'Find eyewear experiences for your fit, style, and occasion.',
    featuredTitle: 'Featured collections',
    merchantsTitle: 'Brands & retailers',
    referenceDisclosure: 'Reference Experiences are product demonstrations based on public catalogs. They do not imply a customer or partner relationship.',
    referenceLabel: 'Reference Experience',
    liveLabel: 'Live Merchant',
    exploreEdit: 'Explore this edit',
    openStore: 'Open store',
    frames: 'Frames',
    demo: 'Explore sample frames, including two pre-made previews. The frames are not for sale.',
    intents: {
      'petite-fit': 'Petite fit',
      'find-your-fit': 'Find your fit',
      'active-eyewear': 'Active eyewear',
      'statement-frames': 'Statement frames',
      'sunglasses-edit': 'Sunglasses',
      'find-your-frames': 'Multi-brand',
    },
  },
  id: {
    title: 'Temukan kacamata yang sesuai dengan wajah dan gaya Anda.',
    featuredTitle: 'Koleksi pilihan',
    merchantsTitle: 'Merek dan toko',
    referenceDisclosure: 'Contoh ini menggunakan katalog publik untuk demonstrasi dan tidak menunjukkan hubungan pelanggan atau kemitraan.',
    referenceLabel: 'Contoh',
    liveLabel: 'Toko aktif',
    exploreEdit: 'Lihat koleksi',
    openStore: 'Buka toko',
    frames: 'Bingkai',
    demo: 'Jelajahi bingkai contoh dengan dua pratinjau yang telah disiapkan. Bingkai tidak dijual.',
    intents: {
      'petite-fit': 'Wajah kecil',
      'find-your-fit': 'Cari ukuran',
      'active-eyewear': 'Olahraga',
      'statement-frames': 'Gaya berani',
      'sunglasses-edit': 'Kacamata hitam',
      'find-your-frames': 'Beragam merek',
    },
  },
  ar: {
    title: 'اعثر على نظارات تناسب وجهك وأسلوبك.',
    featuredTitle: 'مجموعات مختارة',
    merchantsTitle: 'العلامات التجارية والمتاجر',
    referenceDisclosure: 'تستند الأمثلة التوضيحية إلى كتالوجات عامة ولا تعني وجود علاقة تجارية أو شراكة.',
    referenceLabel: 'مثال توضيحي',
    liveLabel: 'متجر نشط',
    exploreEdit: 'استكشف المجموعة',
    openStore: 'افتح المتجر',
    frames: 'الإطارات',
    demo: 'استكشف نماذج الإطارات مع معاينتين معدّتين مسبقًا. الإطارات ليست للبيع.',
    intents: {
      'petite-fit': 'للوجوه الصغيرة',
      'find-your-fit': 'اختر المقاس',
      'active-eyewear': 'للرياضة',
      'statement-frames': 'تصاميم جريئة',
      'sunglasses-edit': 'نظارات شمسية',
      'find-your-frames': 'علامات متنوعة',
    },
  },
  ru: {
    title: 'Подберите очки по форме лица и стилю.',
    featuredTitle: 'Подборки',
    merchantsTitle: 'Бренды и магазины',
    referenceDisclosure: 'Примеры основаны на открытых каталогах и не подразумевают клиентских или партнёрских отношений.',
    referenceLabel: 'Пример',
    liveLabel: 'Действующий магазин',
    exploreEdit: 'Смотреть подборку',
    openStore: 'В магазин',
    frames: 'Оправы',
    demo: 'Посмотрите образцы оправ и два готовых примера примерки. Оправы не продаются.',
    intents: {
      'petite-fit': 'Для узкого лица',
      'find-your-fit': 'По размеру',
      'active-eyewear': 'Для спорта',
      'statement-frames': 'Яркие оправы',
      'sunglasses-edit': 'Солнцезащитные очки',
      'find-your-frames': 'Разные бренды',
    },
  },
  de: {
    title: 'Finde die passende Brille für deinen Stil.',
    featuredTitle: 'Ausgewählte Kollektionen',
    merchantsTitle: 'Marken und Geschäfte',
    referenceDisclosure: 'Diese Beispiele beruhen auf öffentlichen Katalogen. Sie belegen weder eine Kundenbeziehung noch eine Partnerschaft.',
    referenceLabel: 'Beispiel',
    liveLabel: 'Aktiver Händler',
    exploreEdit: 'Kollektion ansehen',
    openStore: 'Zum Shop',
    frames: 'Fassungen',
    demo: 'Entdecke Musterfassungen und zwei vorgefertigte Anproben. Die Fassungen stehen nicht zum Verkauf.',
    intents: {
      'petite-fit': 'Schmale Gesichter',
      'find-your-fit': 'Passform',
      'active-eyewear': 'Sportbrillen',
      'statement-frames': 'Markante Brillen',
      'sunglasses-edit': 'Sonnenbrillen',
      'find-your-frames': 'Mehrere Marken',
    },
  },
  ja: {
    title: '顔立ちとスタイルに合うメガネを探す',
    featuredTitle: 'おすすめのコレクション',
    merchantsTitle: 'ブランドと店舗',
    referenceDisclosure: '公開カタログを使った紹介例です。取引関係や提携を示すものではありません。',
    referenceLabel: '紹介例',
    liveLabel: '公開中の店舗',
    exploreEdit: 'コレクションを見る',
    openStore: '店舗を見る',
    frames: 'フレーム数',
    demo: 'サンプルフレームと事前に作成した2つの試着例をご覧いただけます。非売品です。',
    intents: {
      'petite-fit': '小さめサイズ',
      'find-your-fit': 'サイズで選ぶ',
      'active-eyewear': 'スポーツ用',
      'statement-frames': '個性的なデザイン',
      'sunglasses-edit': 'サングラス',
      'find-your-frames': '複数ブランド',
    },
  },
  es: {
    title: 'Encuentra gafas para tu rostro y tu estilo.',
    featuredTitle: 'Colecciones destacadas',
    merchantsTitle: 'Marcas y tiendas',
    referenceDisclosure: 'Los ejemplos se basan en catálogos públicos y no implican una relación comercial ni de colaboración.',
    referenceLabel: 'Ejemplo',
    liveLabel: 'Tienda activa',
    exploreEdit: 'Ver colección',
    openStore: 'Ir a la tienda',
    frames: 'Monturas',
    demo: 'Descubre las monturas de muestra y dos pruebas ya preparadas. Las monturas no están a la venta.',
    intents: {
      'petite-fit': 'Rostros pequeños',
      'find-your-fit': 'Por ajuste',
      'active-eyewear': 'Deportivas',
      'statement-frames': 'Diseños atrevidos',
      'sunglasses-edit': 'Gafas de sol',
      'find-your-frames': 'Varias marcas',
    },
  },
  pt: {
    title: 'Encontre óculos para o seu rosto e estilo.',
    featuredTitle: 'Coleções em destaque',
    merchantsTitle: 'Marcas e lojas',
    referenceDisclosure: 'Os exemplos usam catálogos públicos e não indicam relação comercial ou parceria.',
    referenceLabel: 'Exemplo',
    liveLabel: 'Loja ativa',
    exploreEdit: 'Ver coleção',
    openStore: 'Abrir loja',
    frames: 'Armações',
    demo: 'Explore as armações de demonstração e duas prévias prontas. As armações não estão à venda.',
    intents: {
      'petite-fit': 'Rostos pequenos',
      'find-your-fit': 'Por ajuste',
      'active-eyewear': 'Esportivos',
      'statement-frames': 'Estilo marcante',
      'sunglasses-edit': 'Óculos de sol',
      'find-your-frames': 'Várias marcas',
    },
  },
  fr: {
    title: 'Trouvez les lunettes qui vous ressemblent.',
    featuredTitle: 'Collections à découvrir',
    merchantsTitle: 'Marques et boutiques',
    referenceDisclosure: 'Ces exemples reposent sur des catalogues publics et ne supposent aucune relation commerciale ni aucun partenariat.',
    referenceLabel: 'Exemple',
    liveLabel: 'Boutique active',
    exploreEdit: 'Voir la sélection',
    openStore: 'Voir la boutique',
    frames: 'Montures',
    demo: 'Découvrez les montures de démonstration et deux essayages préparés à l’avance. Ces montures ne sont pas en vente.',
    intents: {
      'petite-fit': 'Petits visages',
      'find-your-fit': 'Par taille',
      'active-eyewear': 'Sport',
      'statement-frames': 'Montures audacieuses',
      'sunglasses-edit': 'Lunettes de soleil',
      'find-your-frames': 'Multimarque',
    },
  },
}

export function getDiscoverCopy(locale: string): DiscoverPageCopy {
  const language = locale as Locale
  return { ...(labels[language] ?? labels.en), ...(localizedMeta[language] ?? localizedMeta.en) }
}
