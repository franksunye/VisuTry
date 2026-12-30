const copy = {
  en: {
    actions: ['Download image', 'Open share page', 'Delete try-on', 'Download, open the share page or delete a record.', 'Previous page', 'Next page'],
    remove: ['Delete this try-on?', 'This removes the record from your history. This action can’t be undone.', 'Keep it', 'Deleting…', 'Delete record', 'Download first'],
    errors: ['Couldn’t download this image. Please try again.', 'Couldn’t delete this record. Please try again.'],
  },
  de: {
    actions: ['Bild herunterladen', 'Freigabeseite öffnen', 'Anprobe löschen', 'Bild herunterladen, Freigabeseite öffnen oder Eintrag löschen.', 'Vorherige Seite', 'Nächste Seite'],
    remove: ['Anprobe löschen?', 'Der Eintrag wird unwiderruflich aus Ihrem Verlauf entfernt.', 'Behalten', 'Wird gelöscht…', 'Eintrag löschen', 'Zuerst herunterladen'],
    errors: ['Download fehlgeschlagen. Bitte erneut versuchen.', 'Löschen fehlgeschlagen. Bitte erneut versuchen.'],
  },
  ar: {
    actions: ['تنزيل الصورة', 'فتح صفحة المشاركة', 'حذف التجربة', 'نزّل الصورة أو افتح صفحة المشاركة أو احذف السجل.', 'الصفحة السابقة', 'الصفحة التالية'],
    remove: ['هل تريد حذف هذه التجربة؟', 'ستتم إزالة التجربة من سجلك نهائيًا ولا يمكن التراجع عن ذلك.', 'احتفاظ', 'جارٍ الحذف…', 'حذف السجل', 'تنزيل أولاً'],
    errors: ['تعذر تنزيل الصورة. حاول مجددًا.', 'تعذر حذف السجل. حاول مجددًا.'],
  },
  es: {
    actions: ['Descargar imagen', 'Abrir página para compartir', 'Eliminar prueba', 'Descarga la imagen, abre la página para compartir o elimina el registro.', 'Página anterior', 'Página siguiente'],
    remove: ['¿Eliminar esta prueba?', 'Se eliminará de tu historial. Esta acción no se puede deshacer.', 'Conservar', 'Eliminando…', 'Eliminar registro', 'Descargar primero'],
    errors: ['No se pudo descargar. Inténtalo de nuevo.', 'No se pudo eliminar. Inténtalo de nuevo.'],
  },
  fr: {
    actions: ['Télécharger l’image', 'Ouvrir la page de partage', 'Supprimer l’essayage', 'Téléchargez, ouvrez la page de partage ou supprimez un essayage.', 'Page précédente', 'Page suivante'],
    remove: ['Supprimer cet essayage ?', 'Il sera définitivement supprimé de votre historique.', 'Conserver', 'Suppression…', 'Supprimer', 'Télécharger d’abord'],
    errors: ['Échec du téléchargement. Réessayez.', 'Échec de la suppression. Réessayez.'],
  },
  id: {
    actions: ['Unduh gambar', 'Buka halaman berbagi', 'Hapus percobaan', 'Unduh, buka halaman berbagi, atau hapus catatan.', 'Halaman sebelumnya', 'Halaman berikutnya'],
    remove: ['Hapus percobaan ini?', 'Catatan akan dihapus dari riwayat dan tidak dapat dipulihkan.', 'Simpan', 'Menghapus…', 'Hapus catatan', 'Unduh dahulu'],
    errors: ['Gagal mengunduh gambar. Coba lagi.', 'Gagal menghapus catatan. Coba lagi.'],
  },
  ja: {
    actions: ['画像をダウンロード', '共有ページを開く', '試着を削除', '画像のダウンロード、共有ページの表示、履歴の削除ができます。', '前のページ', '次のページ'],
    remove: ['この試着を削除しますか？', '履歴から削除されます。元に戻すことはできません。', '残す', '削除中…', '履歴を削除', '先にダウンロード'],
    errors: ['ダウンロードできませんでした。もう一度お試しください。', '削除できませんでした。もう一度お試しください。'],
  },
  pt: {
    actions: ['Baixar imagem', 'Abrir página de compartilhamento', 'Excluir prova', 'Baixe a imagem, abra a página de compartilhamento ou exclua o registro.', 'Página anterior', 'Próxima página'],
    remove: ['Excluir esta prova?', 'O registro será removido do histórico. Esta ação não pode ser desfeita.', 'Manter', 'Excluindo…', 'Excluir registro', 'Baixar antes'],
    errors: ['Não foi possível baixar. Tente novamente.', 'Não foi possível excluir. Tente novamente.'],
  },
  ru: {
    actions: ['Скачать изображение', 'Открыть страницу для отправки', 'Удалить примерку', 'Скачайте изображение, откройте страницу для отправки или удалите запись.', 'Предыдущая страница', 'Следующая страница'],
    remove: ['Удалить эту примерку?', 'Запись будет удалена из истории. Это действие нельзя отменить.', 'Оставить', 'Удаление…', 'Удалить запись', 'Сначала скачать'],
    errors: ['Не удалось скачать изображение. Повторите попытку.', 'Не удалось удалить запись. Повторите попытку.'],
  },
} as const

export function historyCopy(locale: string) {
  const t = copy[locale as keyof typeof copy] ?? copy.en
  const [download, share, remove, hint, previous, next] = t.actions
  const [confirm, warning, keep, deleting, deleteRecord, downloadFirst] = t.remove
  const [downloadError, deleteError] = t.errors
  return { download, share, remove, hint, previous, next, confirm, warning, keep, deleting, deleteRecord, downloadFirst, downloadError, deleteError }
}
