import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { Check, Plus } from 'lucide-react'
import { TOP_PICK_GLASSES_PRESETS } from '@/config/glasses-presets'
import { resultCopy } from './result-copy'
import c from './CompareStudio.module.css'
import s from '@/components/try-on/Studio.module.css'

const labels: Record<string, [string, string, string, string, string]> = {
  en: ['Compare another frame', 'Choose a second frame', 'Add to comparison', 'Only the new look costs 1 credit. Your first look stays.', 'Choose the same photo again to continue.'],
  id: ['Bandingkan bingkai lain', 'Pilih bingkai kedua', 'Tambahkan ke perbandingan', 'Hanya hasil baru yang memakai 1 kredit. Hasil pertama tetap ada.', 'Pilih ulang foto yang sama untuk melanjutkan.'],
  ja: ['別のフレームと比較', '2本目を選ぶ', '比較に追加', '1本目はそのまま。追加の試着にのみ1クレジットを使います。', '同じ写真をもう一度選択してください。'],
  es: ['Comparar otra montura', 'Elige una segunda montura', 'Añadir a la comparación', 'Conservas la primera imagen. Solo la nueva cuesta 1 crédito.', 'Vuelve a elegir la misma foto para continuar.'],
  pt: ['Comparar outra armação', 'Escolha a segunda armação', 'Adicionar à comparação', 'A primeira imagem fica salva. Só a nova custa 1 crédito.', 'Selecione a mesma foto para continuar.'],
  fr: ['Comparer une autre monture', 'Choisir une seconde monture', 'Ajouter au comparatif', 'Le premier aperçu reste affiché. Seul le nouveau coûte 1 crédit.', 'Sélectionnez à nouveau la même photo.'],
  de: ['Weitere Fassung vergleichen', 'Zweite Fassung auswählen', 'Zum Vergleich hinzufügen', 'Das erste Bild bleibt erhalten. Nur das neue kostet 1 Credit.', 'Bitte wähle dasselbe Foto erneut aus.'],
  ru: ['Сравнить с другой оправой', 'Выберите вторую оправу', 'Добавить к сравнению', 'Первое фото останется. Только новый результат стоит 1 кредит.', 'Выберите то же фото ещё раз.'],
  ar: ['قارن بإطار آخر', 'اختر الإطار الثاني', 'أضف للمقارنة', 'تبقى الصورة الأولى. تُخصم نقطة واحدة فقط للنتيجة الجديدة.', 'اختر الصورة نفسها مجدداً للمتابعة.'],
}

type Props = {
  locale: string
  first: string
  choice: string | null
  select: (id: string) => void
  submit: () => void
  hasCredit: boolean
  hasPhoto: boolean
  disabled: boolean
}

export function SecondFrame({ locale, first, choice, select, submit, hasCredit, hasPhoto, disabled }: Props) {
  const [open, choose, add, cost, missing] = labels[locale] || labels.en
  const panel = useRef<HTMLDivElement>(null)
  const expanded = choice !== null
  useEffect(() => {
    if (expanded) panel.current?.scrollIntoView({ block: 'nearest' })
  }, [expanded])
  if (!expanded) return (
    <button type="button" className={s.button} onClick={() => select('')} data-testid="compare-another">
      <Plus size={18} />{open}
    </button>
  )
  const preset = TOP_PICK_GLASSES_PRESETS.find(p => p.id === choice)
  return (
    <div ref={panel} className={c.second} data-testid="second-frame">
      <p className="font-semibold">{choose}</p>
      <div role="group" aria-label={choose} className={c.options}>
        {TOP_PICK_GLASSES_PRESETS.filter(p => p.id !== first).map(p => (
          <button type="button" className={c.frame} key={p.id} aria-pressed={choice === p.id}
            disabled={disabled} onClick={() => select(p.id)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/${p.assetPath}`} alt="" />
            {choice === p.id && <Check size={16} />}
            <span>{p.name}</span>
          </button>
        ))}
      </div>
      <p className={s.note} aria-live="polite"><span>{preset && <strong>{preset.name} · </strong>}{cost}</span></p>
      {!hasPhoto ? <p role="status">{missing}</p> : preset && (
        hasCredit || disabled ? (
          <button type="button" disabled={disabled} className={s.button} onClick={submit}
            data-confirm-second data-testid="confirm-second">{add}</button>
        ) : (
          <Link href={`/${locale}/pricing`} data-required-credits={1}
            data-testid="buy-second" className={s.button}>{resultCopy(locale).add}</Link>
        )
      )}
    </div>
  )
}
