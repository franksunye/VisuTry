// Editorial examples only. The images are independent of the live preset catalogue.
type SampleCopy = {
  example: string
  shape: string
  self: string
  amber: string
  noir: string
  wire: string
  rose: string
}

const copy: Record<string, SampleCopy> = {
  en: { example: 'Sample try-on', shape: 'Round face · Try angular frames for contrast', self: 'Without glasses', amber: 'Tortoiseshell', noir: 'Black round', wire: 'Gold wire', rose: 'Pink cat-eye' },
  de: { example: 'Beispielanprobe', shape: 'Rundes Gesicht · Eckige Fassungen setzen Kontraste', self: 'Ohne Brille', amber: 'Havanna', noir: 'Rund, schwarz', wire: 'Goldfarbenes Metall', rose: 'Cat-Eye in Rosa' },
  fr: { example: 'Exemple d’essayage', shape: 'Visage rond · Des lignes anguleuses créent du contraste', self: 'Sans lunettes', amber: 'Écaille', noir: 'Rondes noires', wire: 'Métal doré', rose: 'Papillon rose' },
  es: { example: 'Ejemplo de prueba', shape: 'Rostro redondo · Prueba formas angulares para dar contraste', self: 'Sin gafas', amber: 'Carey', noir: 'Redondas negras', wire: 'Metal dorado', rose: 'Ojo de gato rosa' },
  pt: { example: 'Exemplo de prova virtual', shape: 'Rosto redondo · Armações angulares criam contraste', self: 'Sem óculos', amber: 'Tartaruga', noir: 'Redondos pretos', wire: 'Metal dourado', rose: 'Gatinho rosa' },
  id: { example: 'Contoh coba virtual', shape: 'Wajah bulat · Coba bingkai bersudut untuk kontras', self: 'Tanpa kacamata', amber: 'Motif tortoise', noir: 'Bulat hitam', wire: 'Logam keemasan', rose: 'Cat-eye merah muda' },
  ja: { example: '試着イメージ', shape: '丸顔には、角のあるフレームでメリハリを', self: 'メガネなし', amber: 'べっ甲柄', noir: '黒のラウンド', wire: 'ゴールドの細縁', rose: 'ピンクのキャットアイ' },
  ru: { example: 'Пример примерки', shape: 'Круглое лицо · Угловатая оправа создаёт контраст', self: 'Без очков', amber: 'Черепаховые', noir: 'Круглые чёрные', wire: 'Золотистый металл', rose: 'Розовый «кошачий глаз»' },
  ar: { example: 'مثال للتجربة الافتراضية', shape: 'وجه مستدير · جرّب إطارًا ذا زوايا لإبراز التباين', self: 'بدون نظارة', amber: 'نقشة السلحفاة', noir: 'دائري أسود', wire: 'معدني ذهبي', rose: 'عين القطة الوردي' },
}

export const sampleCopy = (locale: string) => copy[locale] ?? copy.en
