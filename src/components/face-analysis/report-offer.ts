export type ReportKind = 'ranked' | 'measured' | 'standard'

interface OfferCopy {
  ranked: string
  measured: string
  standard: string
  cost: string
  access: string
  bottom: string
}

const copy: Record<string, OfferCopy> = {
  en: {
    ranked: 'See all four frames in order and why each suits your face shape.',
    measured: 'AI unavailable. Unlock frame tips based on your measurements, without a new AI analysis.',
    standard: 'Open the full report for this photo.',
    cost: 'Each successful try-on uses 1 credit.',
    access: 'Your report stays unlocked after the photo expires.',
    bottom: 'Get my full report',
  },
  id: {
    ranked: 'Lihat urutan 4 bingkai dan alasan masing-masing cocok dengan bentuk wajah Anda.',
    measured: 'Saran umum dari pengukuran wajah Anda. Tanpa analisis AI baru.',
    standard: 'Buka laporan lengkap untuk foto ini.',
    cost: 'Setiap percobaan yang berhasil memakai 1 kredit.',
    access: 'Laporan tetap terbuka setelah foto kedaluwarsa.',
    bottom: 'Buka laporan lengkap',
  },
  ja: {
    ranked: '顔型に合うフレーム4種類を、おすすめ順に理由とともに紹介します。',
    measured: '計測結果に基づく一般的なアドバイスです。AIによる再分析はありません。',
    standard: 'この写真のレポート全文を表示します。',
    cost: '試着画像の生成に成功すると1枚につき1クレジットを使います。',
    access: '写真の保存期限後もレポートを閲覧できます。',
    bottom: 'レポート全文を見る',
  },
  de: {
    ranked: 'Sieh alle vier Fassungen in der empfohlenen Reihenfolge und warum sie zu deiner Gesichtsform passen.',
    measured: 'Allgemeine Tipps anhand deiner Messwerte. Keine neue KI-Analyse.',
    standard: 'Öffne den vollständigen Bericht zu diesem Foto.',
    cost: 'Jede erfolgreiche Anprobe kostet 1 Credit.',
    access: 'Der Bericht bleibt auch nach Ablauf der Fotospeicherfrist verfügbar.',
    bottom: 'Bericht freischalten',
  },
  fr: {
    ranked: 'Découvrez les quatre montures classées et ce qui les rend adaptées à votre visage.',
    measured: 'Conseils généraux selon vos mesures. Aucune nouvelle analyse par IA.',
    standard: 'Accédez au rapport complet de cette photo.',
    cost: 'Chaque essayage réussi utilise 1 crédit.',
    access: 'Le rapport reste accessible après expiration de la photo.',
    bottom: 'Débloquer mon rapport',
  },
  es: {
    ranked: 'Consulta las cuatro monturas en orden de recomendación y por qué favorecen a tu rostro.',
    measured: 'Consejos generales según tus medidas. No se realizará otro análisis con IA.',
    standard: 'Abre el informe completo de esta foto.',
    cost: 'Cada prueba virtual completada consume 1 crédito.',
    access: 'Tu informe seguirá disponible cuando caduque la foto.',
    bottom: 'Desbloquear mi informe',
  },
  pt: {
    ranked: 'Veja as quatro armações por ordem de recomendação e por que combinam com seu rosto.',
    measured: 'Dicas gerais com base nas suas medidas. Sem nova análise por IA.',
    standard: 'Abra o relatório completo desta foto.',
    cost: 'Cada prova virtual bem-sucedida usa 1 crédito.',
    access: 'Seu relatório continua disponível depois que a foto expirar.',
    bottom: 'Desbloquear meu relatório',
  },
  ru: {
    ranked: 'Узнайте, какие четыре оправы лучше всего подходят вашей форме лица и почему.',
    measured: 'Общие советы по вашим измерениям. Повторного анализа ИИ не будет.',
    standard: 'Откройте полный отчёт по этому фото.',
    cost: 'Каждая успешная примерка расходует 1 кредит.',
    access: 'Отчёт останется доступным после истечения срока хранения фото.',
    bottom: 'Открыть весь отчёт',
  },
  ar: {
    ranked: 'شاهد الإطارات الأربعة بالترتيب وسبب ملاءمة كل منها لشكل وجهك.',
    measured: 'نصائح عامة تستند إلى قياسات وجهك. لا يُجرى تحليل جديد بالذكاء الاصطناعي.',
    standard: 'افتح التقرير الكامل لهذه الصورة.',
    cost: 'تستهلك كل تجربة ناجحة رصيدًا واحدًا.',
    access: 'يبقى التقرير متاحًا بعد انتهاء مدة حفظ الصورة.',
    bottom: 'فتح التقرير الكامل',
  },
}

export function reportOffer(locale: string) {
  return copy[locale] ?? copy.en
}
