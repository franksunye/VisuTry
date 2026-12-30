// Only static report labels. Preserve the analysis service's own findings and advice.
const languages = {
  de: {
    metrics: ['Struktur', 'Balance', 'Passform', 'Stil', 'Gesichtslänge', 'Gesichtsbreite', 'Kieferlinie', 'Wangenknochen', 'Symmetrie'],
    rail: ['Neues Foto', 'Abgeschlossen am', 'Übersicht', 'Gesichtsanalyse', 'Empfehlungen', 'Stilberatung', 'Bericht freigeschaltet', 'Vorschau', 'Dauerhafter Zugriff', 'Bericht wird geladen…'],
    result: ['Ihre Gesichtsform', 'Ihr KI-Bericht zur Gesichtsform', 'Nur Messpunkte', 'Anhand von Messpunkten', 'KI-gestützt', 'Das Foto ist nach der Freischaltung sichtbar.', 'Foto nicht verfügbar.', 'Gesichtsnetz', 'Fotoqualität', 'Übereinstimmung'],
    notes: ['KI nicht verfügbar. Die Form basiert auf lokal erkannten Messpunkten. Die Stilhinweise sind allgemein und keine medizinische Beratung.', 'Die Proportionen werden anhand von Messpunkten geschätzt.', 'Stilberatung für die Brillenwahl und virtuelle Anprobe. Keine medizinische oder biometrische Beratung.', 'Bildwinkel, Licht und Haltung können die Schätzung beeinflussen.', 'Die KI-Schätzung kann ungenau sein.'],
    picks: ['Passende Formen für Ihr Gesicht.', 'Diese Formen könnten weniger gut zu Ihren Proportionen passen.', 'Favoriten', 'Eher meiden', 'Empfehlungen anprobieren', 'Vergleich ergänzen', 'Favoriten vergleichen', 'Probieren Sie vier empfohlene Formen auf Ihrem Foto an.', 'Vergleichen Sie Form, Wirkung und Proportionen.', 'Weitere Stile entdecken', 'Benötigte Credits'],
    shapes: ['Rund', 'Oval', 'Eckig', 'Herzförmig', 'Rautenförmig', 'Länglich', 'Dreieckig'],
  },
  ja: {
    metrics: ['骨格', 'バランス', 'フィット感', 'スタイル', '顔の長さ', '顔の幅', 'あごのライン', '頬骨', '対称性'],
    rail: ['撮り直す', '分析完了日', '概要', '顔分析', 'おすすめ', 'スタイルガイド', 'レポート解放済み', 'プレビュー', '無期限で閲覧可能', 'レポートを復元中…'],
    result: ['あなたの顔型', 'AIによる顔型レポート', '特徴点のみ', '特徴点で測定', 'AI分析', 'レポートの解放後に写真が表示されます。', '写真を表示できません。', '顔の特徴点メッシュ', '写真の品質', '一致度'],
    notes: ['AI分析を利用できなかったため、端末で検出した特徴点から顔型を推定しました。一般的なスタイル提案であり、医療上の助言ではありません。', '顔の特徴点から比率を推定しています。', 'フレーム選びと試着の参考情報です。医療や生体認証に関する助言ではありません。', '角度、照明、姿勢によって推定値は変わります。', 'AIによる推定には誤差が生じる場合があります。'],
    picks: ['顔型に合うおすすめのフレームです。', '顔のバランスに合いにくい形です。', 'おすすめ', '要注意', 'おすすめを試着', '比較を完成させる', 'おすすめを比較', 'アップロード済みの写真で4つのおすすめを試せます。', '形や存在感、全体のバランスを比べましょう。', 'ほかのスタイルを見る', '必要なクレジット'],
    shapes: ['丸顔', '卵型', '四角型', 'ハート型', 'ダイヤ型', '面長', '三角型'],
  },
  ar: {
    metrics: ['البنية', 'التوازن', 'ملاءمة الإطار', 'الأسلوب', 'طول الوجه', 'عرض الوجه', 'خط الفك', 'عظام الوجنتين', 'التماثل'],
    rail: ['صورة جديدة', 'اكتمل في', 'نظرة عامة', 'تحليل الوجه', 'التوصيات', 'دليل الأسلوب', 'تم فتح التقرير', 'معاينة', 'وصول دائم', 'جارٍ استعادة التقرير…'],
    result: ['شكل وجهك', 'تقرير شكل وجهك بالذكاء الاصطناعي', 'نقاط الوجه فقط', 'قياس نقاط الوجه', 'بالذكاء الاصطناعي', 'تظهر الصورة بعد فتح التقرير.', 'الصورة غير متاحة.', 'شبكة نقاط الوجه', 'جودة الصورة', 'التوافق'],
    notes: ['تعذر تحليل الذكاء الاصطناعي. استُخدمت نقاط الوجه على جهازك لتقدير الشكل. النصائح عامة وليست طبية.', 'تُقدّر النسب باستخدام نقاط الوجه.', 'إرشادات لاختيار الإطار وتجربته، وليست نصيحة طبية أو بيومترية.', 'قد تتغير التقديرات حسب الزاوية والإضاءة والوضعية.', 'قد لا تكون تقديرات الذكاء الاصطناعي دقيقة تمامًا.'],
    picks: ['أشكال تناسب وجهك.', 'أشكال قد لا تلائم نسب وجهك.', 'الأفضل', 'تجنّب', 'جرّب التوصيات', 'أكمل المقارنة', 'قارن الخيارات', 'جرّب أربعة إطارات موصى بها على صورتك.', 'قارن الشكل والوزن البصري والتوازن العام.', 'اكتشف المزيد', 'الرصيد المطلوب'],
    shapes: ['مستدير', 'بيضاوي', 'مربع', 'قلبي', 'ماسي', 'مستطيل', 'مثلث'],
  },
  es: {
    metrics: ['Estructura', 'Equilibrio', 'Ajuste', 'Estilo', 'Longitud facial', 'Anchura facial', 'Mandíbula', 'Pómulos', 'Simetría'],
    rail: ['Otra foto', 'Completado el', 'Resumen', 'Análisis facial', 'Recomendaciones', 'Guía de estilo', 'Informe desbloqueado', 'Vista previa', 'Acceso permanente', 'Recuperando el informe…'],
    result: ['Forma de tu rostro', 'Tu informe facial con IA', 'Solo puntos faciales', 'Medición por puntos faciales', 'Con IA', 'La foto aparecerá al desbloquear el informe.', 'Foto no disponible.', 'Malla de puntos faciales', 'Calidad de la foto', 'Afinidad'],
    notes: ['La IA no está disponible. La forma se estimó con puntos faciales en tu dispositivo. Las sugerencias son generales y no constituyen asesoramiento médico.', 'Proporciones estimadas mediante puntos faciales.', 'Orientación de estilo para elegir y probar monturas. No es asesoramiento médico ni biométrico.', 'El ángulo, la luz y la postura pueden alterar las estimaciones.', 'Las estimaciones de la IA pueden ser imprecisas.'],
    picks: ['Formas que favorecen tu rostro.', 'Estas formas podrían no favorecer tus proporciones.', 'Favoritas', 'Evitar', 'Probar recomendaciones', 'Completar comparación', 'Comparar favoritas', 'Prueba las cuatro monturas recomendadas en tu foto.', 'Compara forma, peso visual y equilibrio.', 'Explorar más estilos', 'Créditos necesarios'],
    shapes: ['Redondo', 'Ovalado', 'Cuadrado', 'Corazón', 'Diamante', 'Alargado', 'Triangular'],
  },
  fr: {
    metrics: ['Structure', 'Équilibre', 'Ajustement', 'Style', 'Longueur du visage', 'Largeur du visage', 'Mâchoire', 'Pommettes', 'Symétrie'],
    rail: ['Reprendre', 'Terminé le', 'Aperçu', 'Analyse du visage', 'Recommandations', 'Guide de style', 'Rapport débloqué', 'Aperçu du rapport', 'Accès permanent', 'Restauration du rapport…'],
    result: ['Forme de votre visage', 'Votre rapport de morphologie par IA', 'Repères seuls', 'Mesure par repères', 'Par IA', 'La photo apparaît après le déblocage du rapport.', 'Photo indisponible.', 'Maillage du visage', 'Qualité de la photo', 'Compatibilité'],
    notes: ['IA indisponible. La forme est estimée à partir des repères détectés sur cet appareil. Les conseils sont généraux et non médicaux.', 'Proportions estimées à partir des repères du visage.', 'Conseils de style pour le choix et l’essayage des montures. Aucun avis médical ou biométrique.', 'L’angle, la lumière et la pose peuvent influencer les estimations.', 'Les estimations de l’IA peuvent manquer de précision.'],
    picks: ['Des formes adaptées à votre visage.', 'Ces formes pourraient moins bien convenir à vos proportions.', 'Favoris', 'À éviter', 'Essayer la sélection', 'Compléter la comparaison', 'Comparer les favoris', 'Essayez les quatre modèles suggérés sur votre photo.', 'Comparez les formes, le poids visuel et l’équilibre.', 'Découvrir plus de styles', 'Crédits nécessaires'],
    shapes: ['Rond', 'Ovale', 'Carré', 'Cœur', 'Losange', 'Allongé', 'Triangulaire'],
  },
  id: {
    metrics: ['Struktur', 'Keseimbangan', 'Kesesuaian', 'Gaya', 'Panjang wajah', 'Lebar wajah', 'Garis rahang', 'Tulang pipi', 'Simetri'],
    rail: ['Foto ulang', 'Selesai pada', 'Ringkasan', 'Analisis wajah', 'Rekomendasi', 'Panduan gaya', 'Laporan terbuka', 'Pratinjau', 'Akses seumur hidup', 'Memulihkan laporan…'],
    result: ['Bentuk wajah Anda', 'Laporan bentuk wajah dengan AI', 'Titik wajah saja', 'Diukur dari titik wajah', 'Dengan AI', 'Foto tersedia setelah laporan dibuka.', 'Foto tidak tersedia.', 'Jaring titik wajah', 'Kualitas foto', 'Kecocokan'],
    notes: ['Analisis AI tidak tersedia. Bentuk wajah diperkirakan dari titik wajah di perangkat. Saran bersifat umum dan bukan nasihat medis.', 'Proporsi diperkirakan dari titik wajah.', 'Panduan gaya untuk memilih dan mencoba bingkai. Bukan nasihat medis atau biometrik.', 'Sudut, cahaya, dan pose dapat memengaruhi perkiraan.', 'Perkiraan AI mungkin kurang akurat.'],
    picks: ['Bentuk yang sesuai dengan wajah Anda.', 'Bentuk yang mungkin kurang sesuai dengan proporsi wajah Anda.', 'Pilihan', 'Hindari', 'Coba rekomendasi', 'Lengkapi perbandingan', 'Bandingkan pilihan', 'Coba empat rekomendasi bingkai pada foto Anda.', 'Bandingkan bentuk, bobot visual, dan keseimbangan.', 'Jelajahi gaya lain', 'Kredit yang dibutuhkan'],
    shapes: ['Bulat', 'Oval', 'Persegi', 'Hati', 'Berlian', 'Panjang', 'Segitiga'],
  },
  pt: {
    metrics: ['Estrutura', 'Equilíbrio', 'Ajuste', 'Estilo', 'Comprimento do rosto', 'Largura do rosto', 'Mandíbula', 'Maçãs do rosto', 'Simetria'],
    rail: ['Nova foto', 'Concluída em', 'Resumo', 'Análise facial', 'Recomendações', 'Guia de estilo', 'Relatório desbloqueado', 'Prévia do relatório', 'Acesso vitalício', 'Recuperando relatório…'],
    result: ['Formato do seu rosto', 'Seu relatório facial com IA', 'Apenas pontos faciais', 'Medição por pontos faciais', 'Com IA', 'A foto aparecerá após desbloquear o relatório.', 'Foto indisponível.', 'Malha de pontos faciais', 'Qualidade da foto', 'Afinidade'],
    notes: ['A IA não estava disponível. O formato foi estimado pelos pontos faciais no dispositivo. As dicas são gerais e não constituem orientação médica.', 'Proporções estimadas pelos pontos faciais.', 'Orientação de estilo para escolher e experimentar armações. Não é orientação médica ou biométrica.', 'Ângulo, luz e postura podem alterar as estimativas.', 'As estimativas da IA podem ser imprecisas.'],
    picks: ['Formatos que valorizam seu rosto.', 'Formatos que podem não favorecer suas proporções.', 'Favoritos', 'Evitar', 'Experimentar sugestões', 'Completar comparação', 'Comparar favoritos', 'Experimente quatro modelos sugeridos na sua foto.', 'Compare formato, peso visual e equilíbrio.', 'Explorar mais estilos', 'Créditos necessários'],
    shapes: ['Redondo', 'Oval', 'Quadrado', 'Coração', 'Diamante', 'Alongado', 'Triangular'],
  },
  ru: {
    metrics: ['Структура', 'Баланс', 'Посадка', 'Стиль', 'Длина лица', 'Ширина лица', 'Линия челюсти', 'Скулы', 'Симметрия'],
    rail: ['Переснять', 'Готово', 'Обзор', 'Анализ лица', 'Рекомендации', 'Советы по стилю', 'Отчёт открыт', 'Предпросмотр', 'Бессрочный доступ', 'Восстанавливаем отчёт…'],
    result: ['Форма лица', 'Ваш отчёт о форме лица от ИИ', 'Только по точкам лица', 'По точкам лица', 'С помощью ИИ', 'Фото появится после открытия отчёта.', 'Фото недоступно.', 'Сетка точек лица', 'Качество фото', 'Совпадение'],
    notes: ['ИИ недоступен. Форма оценена по точкам лица на устройстве. Советы общие и не являются медицинскими.', 'Пропорции оценены по точкам лица.', 'Рекомендации по выбору и примерке оправ. Не являются медицинской или биометрической консультацией.', 'Ракурс, свет и поза влияют на оценку.', 'Оценки ИИ могут быть неточными.'],
    picks: ['Формы, которые вам подходят.', 'Эти формы могут не подойти вашим пропорциям.', 'Лучшие', 'Избегать', 'Примерить подборку', 'Завершить сравнение', 'Сравнить варианты', 'Примерьте четыре рекомендованные оправы на вашем фото.', 'Сравните форму, визуальный вес и баланс.', 'Другие стили', 'Нужно кредитов'],
    shapes: ['Круглое', 'Овальное', 'Квадратное', 'Сердцевидное', 'Ромбовидное', 'Вытянутое', 'Треугольное'],
  },
} as const

export function reportCopy(locale: string) {
  const copy = languages[locale as keyof typeof languages]
  if (!copy) return undefined
  const [retake, completed, overview, analysis, recommendations, guide, unlocked, preview, lifetime, restoring] = copy.rail
  const [shape, title, landmarks, measured, ai, lockedPhoto, noPhoto, mesh, quality, match] = copy.result
  const [offline, proportions, disclaimer, estimate, uncertainty] = copy.notes
  const [wear, avoid, best, skip, tryOn, complete, compare, tryHint, compareHint, explore, credits] = copy.picks
  const [round, oval, square, heart, diamond, oblong, triangle] = copy.shapes
  const shapes: Record<string, string> = { round, oval, square, heart, diamond, oblong, triangle }
  const [, , , , faceLength, faceWidth, jawline, cheekbones, symmetry] = copy.metrics
  const metrics: Record<string, string> = { faceShape: shape, faceLength, faceWidth, jawline, cheekbones, symmetry }
  return {
    summary: copy.metrics.slice(0, 4), metrics,
    retake, completed, overview, analysis, recommendations, guide, unlocked, preview, lifetime, restoring,
    shape, title, landmarks, measured, ai, lockedPhoto, noPhoto, mesh, quality, match,
    offline, proportions, disclaimer, estimate, uncertainty,
    wear, avoid, best, skip, tryOn, complete, compare, tryHint, compareHint, explore, credits, shapes,
  }
}
