// Labels describe the visible state. They never determine payment status or a redirect.
const copy = {
  en: {
    cancel: ['Payment cancelled', 'Your payment wasn’t completed.', 'You can return to your account or try again when you’re ready.'],
    status: ['Payment status', 'Checking your payment.', 'Waiting for confirmation.', 'Updating your account.', 'Your balance has been updated.', 'Something went wrong.'],
    caution: 'You can check payment history before trying again. If you’ve already paid, please don’t purchase again.',
    links: ['Return to pricing', 'Try on glasses', 'Dashboard', 'Home', 'Check payment history', 'Return to store', 'Need help?'],
    details: ['Loading…', 'Transaction ID', 'Returning to pricing in {n}s', 'Redirecting to dashboard in {n}s', 'Returning to your store in {n}s'],
  },
  ar: {
    cancel: ['تم إلغاء الدفع', 'لم تكتمل عملية الدفع.', 'يمكنك العودة إلى حسابك أو المحاولة مرة أخرى عندما تكون مستعدًا.'],
    status: ['حالة الدفع', 'نتحقق من دفعتك.', 'بانتظار تأكيد الدفع.', 'نحدّث حسابك.', 'تم تحديث رصيدك.', 'تعذر إتمام العملية.'],
    caution: 'راجع سجل المدفوعات قبل المحاولة مرة أخرى. إذا دفعت بالفعل، فلا تكرر الشراء.',
    links: ['العودة إلى الأسعار', 'جرّب النظارات', 'حسابي', 'الرئيسية', 'مراجعة سجل المدفوعات', 'العودة إلى المتجر', 'هل تحتاج إلى مساعدة؟'],
    details: ['جارٍ التحميل…', 'معرّف المعاملة', 'العودة إلى الأسعار خلال {n} ث', 'العودة إلى حسابك خلال {n} ث', 'العودة إلى المتجر خلال {n} ث'],
  },
  de: {
    cancel: ['Zahlung abgebrochen', 'Zahlung nicht abgeschlossen.', 'Sie können zu Ihrem Konto zurückkehren oder es später erneut versuchen.'],
    status: ['Zahlungsstatus', 'Wir prüfen Ihre Zahlung.', 'Bestätigung steht noch aus.', 'Ihr Konto wird aktualisiert.', 'Ihr Guthaben wurde aktualisiert.', 'Etwas ist schiefgelaufen.'],
    caution: 'Prüfen Sie zuerst Ihren Zahlungsverlauf. Wenn Sie schon bezahlt haben, kaufen Sie bitte nicht erneut.',
    links: ['Zurück zu den Preisen', 'Brille anprobieren', 'Mein Konto', 'Startseite', 'Zahlungsverlauf prüfen', 'Zurück zum Shop', 'Hilfe benötigt?'],
    details: ['Wird geladen…', 'Transaktions-ID', 'Zurück zu den Preisen in {n} Sek.', 'Zurück zum Konto in {n} Sek.', 'Zurück zum Shop in {n} Sek.'],
  },
  es: {
    cancel: ['Pago cancelado', 'El pago no se ha completado.', 'Puedes volver a tu cuenta o intentarlo de nuevo cuando quieras.'],
    status: ['Estado del pago', 'Estamos verificando el pago.', 'Esperando confirmación.', 'Actualizando tu cuenta.', 'Tu saldo se ha actualizado.', 'Algo ha salido mal.'],
    caution: 'Consulta tu historial antes de volver a intentarlo. Si ya has pagado, no repitas la compra.',
    links: ['Volver a los precios', 'Probar gafas', 'Mi cuenta', 'Inicio', 'Consultar pagos', 'Volver a la tienda', '¿Necesitas ayuda?'],
    details: ['Cargando…', 'ID de transacción', 'Volverás a los precios en {n} s', 'Volverás a tu cuenta en {n} s', 'Volverás a la tienda en {n} s'],
  },
  fr: {
    cancel: ['Paiement annulé', 'Paiement non finalisé.', 'Revenez à votre compte ou réessayez quand vous le souhaitez.'],
    status: ['État du paiement', 'Vérification du paiement.', 'En attente de confirmation.', 'Mise à jour du compte.', 'Votre solde a été mis à jour.', 'Une erreur est survenue.'],
    caution: 'Vérifiez votre historique avant de réessayer. Si vous avez déjà payé, ne renouvelez pas votre achat.',
    links: ['Retour aux tarifs', 'Essayer des lunettes', 'Mon compte', 'Accueil', 'Vérifier les paiements', 'Retour à la boutique', 'Besoin d’aide ?'],
    details: ['Chargement…', 'ID de transaction', 'Retour aux tarifs dans {n} s', 'Retour au compte dans {n} s', 'Retour à la boutique dans {n} s'],
  },
  id: {
    cancel: ['Pembayaran dibatalkan', 'Pembayaran belum selesai.', 'Anda bisa kembali ke akun atau mencoba lagi saat siap.'],
    status: ['Status pembayaran', 'Memeriksa pembayaran Anda.', 'Menunggu konfirmasi.', 'Memperbarui akun Anda.', 'Saldo Anda sudah diperbarui.', 'Terjadi kesalahan.'],
    caution: 'Periksa riwayat pembayaran sebelum mencoba lagi. Jika sudah membayar, jangan ulangi pembelian.',
    links: ['Kembali ke harga', 'Coba kacamata', 'Akun saya', 'Beranda', 'Periksa riwayat pembayaran', 'Kembali ke toko', 'Butuh bantuan?'],
    details: ['Memuat…', 'ID transaksi', 'Kembali ke harga dalam {n} detik', 'Kembali ke akun dalam {n} detik', 'Kembali ke toko dalam {n} detik'],
  },
  ja: {
    cancel: ['お支払いのキャンセル', 'お支払いは完了していません。', 'アカウントに戻るか、準備ができたらもう一度お試しください。'],
    status: ['お支払い状況', 'お支払いを確認中です。', 'お支払いの確認待ちです。', 'アカウントを更新中です。', '残高を更新しました。', 'エラーが発生しました。'],
    caution: '再試行の前にお支払い履歴をご確認ください。お支払い済みの場合は再購入しないでください。',
    links: ['料金ページに戻る', 'メガネを試着', 'マイページ', 'ホーム', 'お支払い履歴を見る', 'ストアに戻る', 'お困りですか？'],
    details: ['読み込み中…', '取引ID', '{n}秒後に料金ページに戻ります', '{n}秒後にマイページに戻ります', '{n}秒後にストアに戻ります'],
  },
  pt: {
    cancel: ['Pagamento cancelado', 'O pagamento não foi concluído.', 'Você pode voltar à sua conta ou tentar de novo quando quiser.'],
    status: ['Status do pagamento', 'Verificando o pagamento.', 'Aguardando confirmação.', 'Atualizando a conta.', 'Seu saldo foi atualizado.', 'Algo deu errado.'],
    caution: 'Confira seu histórico antes de tentar de novo. Se já pagou, não repita a compra.',
    links: ['Voltar aos preços', 'Experimentar óculos', 'Minha conta', 'Início', 'Verificar pagamentos', 'Voltar à loja', 'Precisa de ajuda?'],
    details: ['Carregando…', 'ID da transação', 'Voltando aos preços em {n} s', 'Voltando à conta em {n} s', 'Voltando à loja em {n} s'],
  },
  ru: {
    cancel: ['Оплата отменена', 'Платёж не завершён.', 'Вернитесь в аккаунт или повторите попытку, когда будете готовы.'],
    status: ['Статус платежа', 'Проверяем платёж.', 'Ждём подтверждения.', 'Обновляем аккаунт.', 'Ваш баланс обновлён.', 'Произошла ошибка.'],
    caution: 'Проверьте историю платежей перед повторной попыткой. Если вы уже заплатили, не повторяйте покупку.',
    links: ['К тарифам', 'Примерить очки', 'Мой аккаунт', 'Главная', 'Проверить платежи', 'Вернуться в магазин', 'Нужна помощь?'],
    details: ['Загрузка…', 'ID операции', 'Возврат к тарифам через {n} с', 'Возврат в аккаунт через {n} с', 'Возврат в магазин через {n} с'],
  },
} as const

export function returnCopy(locale?: string) {
  const t = copy[locale as keyof typeof copy] ?? copy.en
  const [cancelled, incomplete, retry] = t.cancel
  const [payment, checking, pending, updating, success, error] = t.status
  const [pricing, tryOn, dashboard, home, history, store, help] = t.links
  const [loading, transaction, toPricing, toDashboard, toStore] = t.details
  return {
    cancelled, incomplete, retry, payment, checking, pending, updating, success, error,
    pricing, tryOn, dashboard, home, history, store, help, loading, transaction,
    toPricing, toDashboard, toStore, caution: t.caution,
  }
}
