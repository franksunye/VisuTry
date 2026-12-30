// Only presentation belongs here. Subscription periods, balances and dates come from the account.
const copy = {
  en: {
    plan: ['Membership', 'Free plan', 'Monthly', 'Annual', 'Expires', 'No recurring payment', 'View plans', 'Manage subscription'],
    credit: ['Credits', 'Purchased credits never expire', 'Free trial', 'Ready to use', 'Trial used', 'Used', 'Remaining', 'Showing last known balance · Refresh'],
    billing: ['Transaction history', 'No payments yet.', 'Your first payment will appear here.', 'Need help?', 'Contact support', 'Questions about billing or a payment', 'Manage in Stripe', 'Update your payment method or cancel your plan in the billing portal.'],
    stats: ['Total try-ons', 'Across your account', 'Successful previews', 'Choose up to four presets', 'Photo tip', 'Use a clear, front-facing photo in natural light.'],
  },
  ar: {
    plan: ['العضوية', 'خطة مجانية', 'شهري', 'سنوي', 'تنتهي في', 'لا توجد دفعات متكررة', 'عرض الخطط', 'إدارة الاشتراك'],
    credit: ['الرصيد', 'الرصيد المشترى لا تنتهي صلاحيته', 'تجربة مجانية', 'جاهزة للاستخدام', 'تم استخدام التجربة', 'المستخدم', 'المتبقي', 'آخر رصيد معروف · تحديث'],
    billing: ['سجل المعاملات', 'لا توجد مدفوعات بعد.', 'ستظهر دفعتك الأولى هنا.', 'هل تحتاج إلى مساعدة؟', 'تواصل مع الدعم', 'أسئلة عن الفواتير أو المدفوعات', 'الإدارة عبر Stripe', 'حدّث طريقة الدفع أو ألغِ اشتراكك من بوابة الفوترة.'],
    stats: ['إجمالي التجارب', 'في حسابك', 'المعاينات الناجحة', 'اختر حتى أربعة إطارات', 'نصيحة للصورة', 'استخدم صورة أمامية واضحة بإضاءة طبيعية.'],
  },
  de: {
    plan: ['Mitgliedschaft', 'Kostenlos', 'Monatlich', 'Jährlich', 'Endet am', 'Keine wiederkehrende Zahlung', 'Tarife ansehen', 'Abo verwalten'],
    credit: ['Guthaben', 'Gekauftes Guthaben verfällt nicht', 'Gratis-Test', 'Verfügbar', 'Test genutzt', 'Genutzt', 'Verbleibend', 'Letzter bekannter Stand · Aktualisieren'],
    billing: ['Transaktionen', 'Noch keine Zahlungen.', 'Ihre erste Zahlung erscheint hier.', 'Hilfe benötigt?', 'Support kontaktieren', 'Fragen zu Rechnungen oder Zahlungen', 'In Stripe verwalten', 'Ändern Sie Ihre Zahlungsmethode oder kündigen Sie Ihr Abo im Kundenportal.'],
    stats: ['Anproben insgesamt', 'In Ihrem Konto', 'Erfolgreiche Vorschauen', 'Bis zu vier Fassungen wählen', 'Fototipp', 'Verwenden Sie ein klares Frontalfoto bei Tageslicht.'],
  },
  es: {
    plan: ['Suscripción', 'Plan gratuito', 'Mensual', 'Anual', 'Vence', 'Sin pagos recurrentes', 'Ver planes', 'Gestionar suscripción'],
    credit: ['Créditos', 'Los créditos comprados no caducan', 'Prueba gratuita', 'Disponible', 'Prueba utilizada', 'Usados', 'Restantes', 'Último saldo conocido · Actualizar'],
    billing: ['Transacciones', 'Aún no hay pagos.', 'Tu primer pago aparecerá aquí.', '¿Necesitas ayuda?', 'Contactar con soporte', 'Preguntas sobre facturación o pagos', 'Gestionar en Stripe', 'Actualiza el método de pago o cancela tu plan en el portal de facturación.'],
    stats: ['Total de pruebas', 'En tu cuenta', 'Vistas previas correctas', 'Elige hasta cuatro monturas', 'Consejo para la foto', 'Usa una foto frontal nítida con luz natural.'],
  },
  fr: {
    plan: ['Abonnement', 'Offre gratuite', 'Mensuel', 'Annuel', 'Expire le', 'Aucun paiement récurrent', 'Voir les offres', 'Gérer l’abonnement'],
    credit: ['Crédits', 'Les crédits achetés n’expirent pas', 'Essai gratuit', 'Disponible', 'Essai utilisé', 'Utilisés', 'Restants', 'Dernier solde connu · Actualiser'],
    billing: ['Transactions', 'Aucun paiement.', 'Votre premier paiement apparaîtra ici.', 'Besoin d’aide ?', 'Contacter le support', 'Questions de facturation ou de paiement', 'Gérer dans Stripe', 'Modifiez votre moyen de paiement ou résiliez votre abonnement dans le portail de facturation.'],
    stats: ['Total des essayages', 'Sur votre compte', 'Aperçus réussis', 'Choisissez jusqu’à quatre montures', 'Conseil photo', 'Utilisez une photo nette de face à la lumière du jour.'],
  },
  id: {
    plan: ['Keanggotaan', 'Paket gratis', 'Bulanan', 'Tahunan', 'Berakhir', 'Tidak ada pembayaran berulang', 'Lihat paket', 'Kelola langganan'],
    credit: ['Kredit', 'Kredit yang dibeli tidak kedaluwarsa', 'Uji coba gratis', 'Siap digunakan', 'Uji coba terpakai', 'Terpakai', 'Tersisa', 'Saldo terakhir · Perbarui'],
    billing: ['Riwayat transaksi', 'Belum ada pembayaran.', 'Pembayaran pertama akan muncul di sini.', 'Butuh bantuan?', 'Hubungi dukungan', 'Pertanyaan tentang tagihan atau pembayaran', 'Kelola di Stripe', 'Perbarui metode pembayaran atau batalkan langganan di portal penagihan.'],
    stats: ['Total percobaan', 'Di akun Anda', 'Pratinjau berhasil', 'Pilih hingga empat bingkai', 'Tips foto', 'Gunakan foto jelas dari depan dengan cahaya alami.'],
  },
  ja: {
    plan: ['プラン', '無料プラン', '月額', '年額', '有効期限', '定期支払いなし', 'プランを見る', '契約を管理'],
    credit: ['クレジット', '購入したクレジットに有効期限はありません', '無料体験', '利用可能', '体験済み', '利用済み', '残り', '前回の残高を表示中 · 更新'],
    billing: ['取引履歴', 'お支払いはまだありません。', '最初のお支払いがここに表示されます。', 'お困りですか？', 'サポートに連絡', '請求やお支払いに関するご質問', 'Stripe で管理', '請求ポータルからお支払い方法の変更や解約ができます。'],
    stats: ['試着回数', 'アカウント全体', 'プレビュー成功数', 'フレームを最大4つ選択', '撮影のヒント', '自然光で正面から撮った鮮明な写真をお使いください。'],
  },
  pt: {
    plan: ['Assinatura', 'Plano gratuito', 'Mensal', 'Anual', 'Vence em', 'Sem pagamento recorrente', 'Ver planos', 'Gerenciar assinatura'],
    credit: ['Créditos', 'Os créditos comprados não expiram', 'Teste grátis', 'Disponível', 'Teste utilizado', 'Usados', 'Restantes', 'Último saldo conhecido · Atualizar'],
    billing: ['Transações', 'Nenhum pagamento ainda.', 'Seu primeiro pagamento aparecerá aqui.', 'Precisa de ajuda?', 'Fale com o suporte', 'Dúvidas sobre cobranças ou pagamentos', 'Gerenciar no Stripe', 'Atualize a forma de pagamento ou cancele o plano no portal de cobrança.'],
    stats: ['Total de provas', 'Na sua conta', 'Pré-visualizações concluídas', 'Escolha até quatro armações', 'Dica para a foto', 'Use uma foto nítida de frente com luz natural.'],
  },
  ru: {
    plan: ['Подписка', 'Бесплатный план', 'Ежемесячно', 'Ежегодно', 'Истекает', 'Без регулярных платежей', 'Посмотреть тарифы', 'Управление подпиской'],
    credit: ['Кредиты', 'Купленные кредиты не сгорают', 'Бесплатная проба', 'Доступно', 'Проба использована', 'Использовано', 'Осталось', 'Последний известный баланс · Обновить'],
    billing: ['История операций', 'Платежей пока нет.', 'Здесь появится ваш первый платёж.', 'Нужна помощь?', 'Связаться с поддержкой', 'Вопросы о счетах и платежах', 'Управление в Stripe', 'Измените способ оплаты или отмените подписку в платёжном портале.'],
    stats: ['Всего примерок', 'В вашем аккаунте', 'Успешные примерки', 'Выберите до четырёх оправ', 'Совет для фото', 'Используйте чёткое фото анфас при естественном свете.'],
  },
} as const

export function balanceCopy(locale: string) {
  const t = copy[locale as keyof typeof copy] ?? copy.en
  const [membership, free, month, year, expires, noPayment, plans, manage] = t.plan
  const [credits, permanent, trial, available, tried, used, remaining, refresh] = t.credit
  const [transactions, empty, first, help, contact, questions, stripe, portal] = t.billing
  const [total, across, previews, four, tip, photo] = t.stats
  return { membership, free, month, year, expires, noPayment, plans, manage, credits, permanent, trial,
    available, tried, used, remaining, refresh, transactions, empty, first, help, contact, questions,
    stripe, portal, total, across, previews, four, tip, photo }
}
