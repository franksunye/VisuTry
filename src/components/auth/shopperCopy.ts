const shopper = {
  en: ['Shopper account', 'Pick up where you left off.', 'Sign in to keep your reports and try-ons together.', 'We’ll bring you back after sign-in.', 'Create shopper account', 'I already have an account', 'By continuing, you agree to our', 'Terms', 'and', 'Privacy Policy'],
  ar: ['حساب المتسوق', 'تابع من حيث توقفت', 'سجّل الدخول للاحتفاظ بتقاريرك وتجاربك في مكان واحد.', 'سنعيدك إلى الصفحة السابقة بعد تسجيل الدخول.', 'إنشاء حساب', 'لدي حساب بالفعل', 'بالمتابعة، أنت توافق على', 'شروط الاستخدام', 'و', 'سياسة الخصوصية'],
  de: ['Mein Konto', 'Hier geht es weiter.', 'Melden Sie sich an, um Berichte und Anproben zusammen zu speichern.', 'Nach der Anmeldung kehren Sie zur vorherigen Seite zurück.', 'Konto erstellen', 'Ich habe ein Konto', 'Mit dem Fortfahren akzeptieren Sie unsere', 'Nutzungsbedingungen', 'und', 'Datenschutzerklärung'],
  es: ['Mi cuenta', 'Continúa donde lo dejaste.', 'Inicia sesión para guardar tus informes y pruebas en un solo lugar.', 'Volverás a la página anterior al iniciar sesión.', 'Crear cuenta', 'Ya tengo cuenta', 'Al continuar, aceptas nuestros', 'Términos de uso', 'y nuestra', 'Política de privacidad'],
  fr: ['Mon compte', 'Reprenez là où vous en étiez.', 'Connectez-vous pour retrouver vos rapports et vos essayages.', 'Après la connexion, vous reviendrez à la page précédente.', 'Créer un compte', 'J’ai déjà un compte', 'En continuant, vous acceptez nos', 'Conditions d’utilisation', 'et notre', 'Politique de confidentialité'],
  id: ['Akun saya', 'Lanjutkan dari sesi terakhir.', 'Masuk untuk menyimpan laporan dan hasil coba virtual di satu tempat.', 'Anda akan kembali ke halaman sebelumnya setelah masuk.', 'Buat akun', 'Saya sudah punya akun', 'Dengan melanjutkan, Anda menyetujui', 'Ketentuan Penggunaan', 'dan', 'Kebijakan Privasi'],
  ja: ['マイアカウント', '前回の続きから。', 'ログインするとレポートと試着結果をまとめて保存できます。', 'ログイン後に元のページに戻ります。', 'アカウントを作成', 'ログイン', '続行すると、以下に同意したものとみなされます。', '利用規約', 'と', 'プライバシーポリシー'],
  pt: ['Minha conta', 'Continue de onde parou.', 'Entre para guardar seus relatórios e provas virtuais em um só lugar.', 'Após entrar, você voltará à página anterior.', 'Criar conta', 'Já tenho uma conta', 'Ao continuar, você aceita nossos', 'Termos de uso', 'e nossa', 'Política de privacidade'],
  ru: ['Мой аккаунт', 'Продолжите с того же места.', 'Войдите, чтобы хранить отчёты и примерки вместе.', 'После входа вы вернётесь на предыдущую страницу.', 'Создать аккаунт', 'У меня есть аккаунт', 'Продолжая, вы принимаете', 'Условия использования', 'и', 'Политику конфиденциальности'],
} as const

export function shopperCopy(locale: string) {
  const [account, heading, description, back, signup, login, agree, terms, and, privacy] =
    shopper[locale as keyof typeof shopper] ?? shopper.en
  return { account, heading, description, back, signup, login, agree, terms, and, privacy }
}
