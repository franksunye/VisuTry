"use client"

import { useState } from "react"
import { ComparePhotoLink } from "./ComparePhotoLink"
import type { ComparePhoto } from "@/lib/compare-photo"
import { resultCopy } from "@/components/compare/result-copy"
import { Download, RotateCcw } from "lucide-react"
import { cn } from "@/utils/cn"
import { TryOnResultImage } from "@/components/OptimizedImage"
import { logger } from "@/lib/logger"
import { getTryOnDownloadFilename } from "@/lib/tryon-download"

export async function downloadTryOn(resultImageUrl: string, taskId: string) {
  try {
    const response = await fetch(resultImageUrl)
    if (response.ok === false) throw new Error("Download unavailable")
    const blob = await response.blob()
    const url = window.URL.createObjectURL(blob)

    const link = document.createElement("a")
    link.href = url
    link.download = getTryOnDownloadFilename(taskId, blob.type)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    window.URL.revokeObjectURL(url)
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error))
    console.error("Download failed:", error)
    logger.error('general', 'Download failed', err)
    alert("Download failed, please try again")
  }
}

interface ResultDisplayProps {
  resultImageUrl: string
  taskId: string
  onTryAgain: () => void
  locale?: string
  originalPhoto?: string
  comparePhoto?: ComparePhoto
  className?: string
}

export function ResultDisplay({
  resultImageUrl,
  taskId,
  onTryAgain,
  className, locale = "en", originalPhoto, comparePhoto
}: ResultDisplayProps) {
  const [original, setOriginal] = useState(false)
  const copy = resultCopy(locale)
  const showOriginal = original && originalPhoto
  const handleDownload = () => downloadTryOn(resultImageUrl, taskId)

  return (
    <div className={cn("w-full h-full min-h-0 flex flex-col", className)}>
      <div className="bg-white rounded-xl shadow-md overflow-hidden flex flex-col h-full min-h-0">
        {/* Keep the full result image inside the fixed-height viewport. An
            intrinsic-height image can otherwise cover the action buttons. */}
        <div data-testid="try-on-result-image-viewport" className="relative min-h-0 flex-1 overflow-hidden bg-gray-50">
          <TryOnResultImage
            key={showOriginal ? "original" : "result"}
            src={showOriginal || resultImageUrl}
            alt={showOriginal ? copy.original : "AI Try-On Result"}
            priority={true}
            useFill={true}
            className="object-contain"
          />
          {originalPhoto && (
            <button type="button" aria-pressed={original}
              className="absolute bottom-2 end-2 z-10 min-h-11 rounded-full bg-white/95 px-3 text-xs font-semibold text-blue-800 shadow"
              onClick={() => setOriginal(value => !value)}>
              {original ? copy.preview : copy.original}
            </button>
          )}
        </div>

        {/* Keep actions above the image, reachable even at narrow heights. */}
        <div className="relative z-10 flex-shrink-0 border-t border-gray-100 bg-white p-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="flex min-h-11 items-center justify-center px-2 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Download className="w-4 h-4 mr-2" />
              {copy.download}
            </button>

            <button
              type="button"
              onClick={onTryAgain}
              className="flex min-h-11 items-center justify-center px-2 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              {copy.restart}
            </button>
          </div>
          {comparePhoto && (
            <ComparePhotoLink locale={locale} photo={comparePhoto}
              className="mt-1 flex min-h-11 items-center justify-center rounded-lg bg-blue-50 px-2 text-center text-sm font-semibold text-blue-700">
              {copy.more}
            </ComparePhotoLink>
          )}
        </div>
      </div>
    </div>
  )
}
