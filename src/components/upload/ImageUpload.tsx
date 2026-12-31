"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { Upload, X, Image as ImageIcon, Loader2, User, Glasses, Shirt, Footprints, Watch } from "lucide-react"
import { validateImageFile, compressImage, createImagePreview } from "@/utils/image"
import { cn } from "@/utils/cn"
import { checkoutInputs } from "@/components/payments/checkout-workspace"
import { logger } from "@/lib/logger"

interface ImageUploadProps {
  onImageSelect: (file: File, preview: string) => void
  onImageRemove: () => void
  currentImage?: string
  loading?: boolean
  loadingText?: string
  uploadText?: string
  dropText?: string
  className?: string
  label?: string
  description?: string
  accept?: string
  height?: string
  iconType?: "image" | "user" | "glasses" | "outfit" | "shoes" | "accessories"
  onPreparing?: (busy: boolean) => void
  selectedFile?: File
  compact?: boolean
  inputId?: string
  preserveOriginalBytes?: boolean
}

export function ImageUpload({
  onImageSelect,
  onImageRemove,
  currentImage,
  loading = false,
  loadingText = "Processing image...",
  uploadText = "Click or drag to upload",
  dropText = "Drop to upload",
  className,
  label = "Upload Image",
  description = "JPEG, PNG, or WebP",
  accept = "image/jpeg,image/png,image/webp",
  height,
  iconType = "image",
  onPreparing,
  selectedFile,
  compact = false,
  inputId,
  preserveOriginalBytes = false,
}: ImageUploadProps) {
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const input = fileInputRef.current
    if (!input) return
    const binding = {
      unavailable: Boolean(loading || uploading || currentImage),
      file: selectedFile,
      restore: async (file: File): Promise<boolean> => {
        if (loading || uploading || currentImage || !validateImageFile(file).valid) return false
        const preview = await createImagePreview(file)
        const current = checkoutInputs.get(input)
        if (!input.isConnected || input.files?.length || !current || current.unavailable || current.file) return false
        onImageSelect(file, preview)
        return true
      },
    }
    checkoutInputs.set(input, binding)
    return () => { checkoutInputs.delete(input) }
  }, [currentImage, loading, uploading, selectedFile, onImageSelect])

  // Contextual checkout reads FileList. Restore the accepted file for photos
  // handed off from the detector, dropped, or retained after a result.
  useEffect(() => {
    const input = fileInputRef.current
    if (!input || !selectedFile || uploading || typeof DataTransfer === "undefined") return
    if (input.files?.[0] === selectedFile) return
    try {
      const transfer = new DataTransfer()
      transfer.items.add(selectedFile)
      input.files = transfer.files
    } catch {
      // Some browsers prohibit FileList assignment. Manual upload still works.
    }
  }, [selectedFile, uploading])

  const handleFileSelect = useCallback(async (file: File) => {
    const validation = validateImageFile(file)
    if (!validation.valid) {
      alert(validation.error)
      return
    }

    // 🔍 追踪日志：记录原始文件信息
    const originalFileInfo = {
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified,
      uploadTarget: label // 用于区分是 user photo 还是 item photo
    }
    logger.info('upload', 'File selected for upload', originalFileInfo)

    setUploading(true)
    onPreparing?.(true)
    try {
      const compressionProfile = iconType === "user" ? "user-photo" : "item-photo"

      // Compress image
      const compressedFile = preserveOriginalBytes
        ? file
        : await compressImage(file, undefined, undefined, { profile: compressionProfile })

      // 🔍 追踪日志：记录压缩后的文件信息
      const compressedFileInfo = {
        originalName: file.name,
        originalSize: file.size,
        compressedName: compressedFile.name,
        compressedSize: compressedFile.size,
        compressedType: compressedFile.type,
        compressedLastModified: compressedFile.lastModified,
        compressionRatio: ((1 - compressedFile.size / file.size) * 100).toFixed(1) + '%',
        uploadTarget: label
      }
      logger.info('upload', 'File compressed successfully', compressedFileInfo)

      // Create preview
      const preview = await createImagePreview(compressedFile)

      onImageSelect(compressedFile, preview)
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error))
      console.error("Image processing failed:", error)
      logger.error('upload', 'Image processing failed', err, { uploadTarget: label })
      alert("Image processing failed, please try again")
    } finally {
      setUploading(false)
      onPreparing?.(false)
    }
  }, [onImageSelect, label, iconType, preserveOriginalBytes, onPreparing])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (loading || uploading) return

    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      handleFileSelect(files[0])
    }
  }, [handleFileSelect, loading, uploading])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
  }, [])

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      handleFileSelect(files[0])
    }
  }, [handleFileSelect])

  const handleClick = useCallback(() => {
    if (!loading && !uploading) {
      fileInputRef.current?.click()
    }
  }, [loading, uploading])

  const handleRemove = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    onImageRemove()
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }, [onImageRemove])

  const isLoading = loading || uploading

  const getIcon = () => {
    switch (iconType) {
      case "user":
        return <User className="w-7 h-7 text-blue-600" />
      case "glasses":
        return <Glasses className="w-7 h-7 text-blue-600" />
      case "outfit":
        return <Shirt className="w-7 h-7 text-blue-600" />
      case "shoes":
        return <Footprints className="w-7 h-7 text-blue-600" />
      case "accessories":
        return <Watch className="w-7 h-7 text-blue-600" />
      default:
        return <ImageIcon className="w-7 h-7 text-blue-600" />
    }
  }

  if (compact) {
    return (
      <div
        className={cn(
          "flex min-h-20 items-center gap-2 rounded-2xl border bg-white pe-3 transition-colors",
          dragOver ? "border-blue-600" : "border-slate-200 hover:border-blue-400",
          className,
        )}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <input ref={fileInputRef} id={inputId} type="file" accept={accept}
          onChange={handleFileInputChange} className="hidden" disabled={isLoading} aria-label={label} />
        <button type="button" onClick={handleClick} disabled={isLoading}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 text-start disabled:opacity-60">
          <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-blue-50">
            {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : currentImage ? (
              <img src={currentImage} alt={`Uploaded ${label.toLowerCase()}`}
                className={cn("h-14 w-14", iconType === "user" ? "object-cover" : "object-contain")} />
            ) : getIcon()}
          </span>
          <span className="flex-1">
            <span className="block text-base font-bold leading-5 text-[#091e3e]">{label}</span>
            <span className="mt-1 block text-sm leading-5 text-slate-600">
              {isLoading ? loadingText : dragOver ? "Drop to upload" : currentImage ? "Click to replace" : description}
            </span>
          </span>
          {!currentImage && <Upload className="h-5 w-5 shrink-0 text-blue-600" />}
        </button>
        {currentImage && (
          <button type="button" onClick={handleRemove} disabled={isLoading}
            aria-label={`Remove ${label.toLowerCase()}`}
            className="grid h-11 w-11 place-items-center rounded-full text-slate-600 hover:bg-blue-50">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className={cn("w-full", className)}>
      <div
        className={cn(
          "relative border-2 border-dashed rounded-lg transition-all duration-200 cursor-pointer",
          "hover:border-blue-400 hover:bg-blue-50",
          dragOver && "border-blue-400 bg-blue-50",
          isLoading && "cursor-not-allowed opacity-50",
          currentImage ? "border-green-300 bg-green-50" : "border-gray-300 bg-gray-50",
          height
        )}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleClick}
      >
        <input
          id={inputId}
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleFileInputChange}
          className="hidden"
          disabled={isLoading}
          aria-label={label}
        />

        {currentImage ? (
          <div className="relative h-full">
            <img
              src={currentImage}
              alt={`Uploaded ${label?.toLowerCase() || 'image'}`}
              className="w-full h-full object-cover rounded-lg"
            />
            <button
              onClick={handleRemove}
              className="absolute top-2 end-2 w-8 h-8 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-lg"
              disabled={isLoading}
              aria-label={`Remove ${label?.toLowerCase() || 'image'}`}
            >
              <X className="w-4 h-4" />
            </button>
            {isLoading && (
              <div className="absolute inset-0 bg-black bg-opacity-50 rounded-lg flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-white animate-spin" />
              </div>
            )}
          </div>
        ) : (
          <div className="h-full flex items-center justify-center p-6">
            {isLoading ? (
              <div className="flex flex-col items-center">
                <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
                <p className="text-sm text-gray-600">{loadingText}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mb-3">
                  {dragOver ? (
                    <Upload className="w-7 h-7 text-blue-600" />
                  ) : (
                    getIcon()
                  )}
                </div>
                {description && (
                  <p className="text-lg font-semibold text-gray-900 mb-1">{description}</p>
                )}
                <p className="text-base font-medium text-gray-600">
                  {dragOver ? dropText : uploadText}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
