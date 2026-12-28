import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import imageCompression from 'browser-image-compression'
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { useFormContext } from 'react-hook-form'

import {
  formatFileSize,
  getRequiredDocumentsForLoanType,
  LOAN_PRODUCTS,
  type RequiredDocumentSlot,
} from '../../constants/loanOptions'
import type { DocumentItem, LoanApplicationFormValues } from '../../schemas/loanSchema'

const ACCEPTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
])

const ACCEPT_ATTR = '.jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf'
const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024 // 15 MB raw ceiling

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Failed to read file preview'))
      }
    }
    reader.onerror = () => reject(reader.error ?? new Error('File read error'))
    reader.readAsDataURL(file)
  })
}

function createDocId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

interface DocumentSlotCardProps {
  slot: RequiredDocumentSlot
  existingDoc: DocumentItem | undefined
  onUpload: (slot: RequiredDocumentSlot, file: File) => Promise<void>
  onRemove: (slotId: string) => void
  isProcessing: boolean
  errorMessage: string | null
}

function DocumentSlotCard({
  slot,
  existingDoc,
  onUpload,
  onRemove,
  isProcessing,
  errorMessage,
}: DocumentSlotCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return
    const file = files[0]
    if (!file) return
    void onUpload(slot, file)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    if (isProcessing) return
    handleFiles(event.dataTransfer.files)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!isProcessing) setIsDragging(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
  }

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFiles(event.target.files)
    // Reset input value so selecting the same file again still triggers onChange
    event.target.value = ''
  }

  const isImage = existingDoc?.mimeType.startsWith('image/')

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">{slot.label}</h3>
            <span
              className={[
                'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                slot.required
                  ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80'
                  : 'bg-slate-100 text-slate-600',
              ].join(' ')}
            >
              {slot.required ? 'Required' : 'Optional'}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">{slot.description}</p>
        </div>

        {existingDoc && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Uploaded
          </span>
        )}
      </div>

      {/* Hidden File Input */}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        onChange={handleInputChange}
        className="sr-only"
        aria-label={`Upload ${slot.label}`}
      />

      {/* Uploaded File Preview Card */}
      {existingDoc ? (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center">
          {isImage && existingDoc.previewDataUrl ? (
            <img
              src={existingDoc.previewDataUrl}
              alt={`${slot.label} preview`}
              className="h-16 w-20 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
            />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/70">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </span>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {existingDoc.fileName}
            </p>

            {isImage ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-slate-600 tabular-nums">
                  <ImageIcon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {formatFileSize(existingDoc.originalSizeBytes)} →{' '}
                  <strong className="text-slate-900">
                    {formatFileSize(existingDoc.compressedSizeBytes ?? existingDoc.sizeBytes)}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/80 px-2 py-0.5 text-[11px] font-bold text-emerald-800 tabular-nums">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {existingDoc.compressionRatioPercent && existingDoc.compressionRatioPercent > 0
                    ? `${existingDoc.compressionRatioPercent}% saved`
                    : 'Optimized'}
                </span>
              </div>
            ) : (
              <p className="text-xs font-medium text-slate-600 tabular-nums">
                PDF Document · {formatFileSize(existingDoc.sizeBytes)}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isProcessing}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => onRemove(slot.slotId)}
              aria-label={`Remove ${slot.label}`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 transition-colors hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        /* Drag-and-Drop Zone */
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            if (!isProcessing) inputRef.current?.click()
          }}
          onKeyDown={(event) => {
            if ((event.key === 'Enter' || event.key === ' ') && !isProcessing) {
              event.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={[
            'mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-all outline-none focus-visible:ring-4 focus-visible:ring-blue-600/20',
            isDragging
              ? 'border-blue-500 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/30',
            isProcessing ? 'pointer-events-none opacity-75' : '',
          ].join(' ')}
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                Compressing image in browser…
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Optimizing size while preserving text readability
              </p>
            </>
          ) : (
            <>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200">
                <UploadCloud className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-slate-800">
                Drag &amp; drop file here, or{' '}
                <span className="text-blue-600 underline underline-offset-2">browse</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {slot.acceptedFormats} · Max 15 MB · Images auto-compressed
              </p>
            </>
          )}
        </div>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mt-2.5 flex items-start gap-1.5 text-xs font-medium text-rose-600"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </p>
      )}
    </div>
  )
}

export function Step7DocumentUpload() {
  const { watch, setValue } = useFormContext<LoanApplicationFormValues>()
  const loanType = watch('loanType')
  const documents = watch('documents')

  const [processingSlots, setProcessingSlots] = useState<Record<string, boolean>>({})
  const [slotErrors, setSlotErrors] = useState<Record<string, string | null>>({})

  const slots = getRequiredDocumentsForLoanType(loanType)
  const activeProduct = LOAN_PRODUCTS.find((item) => item.type === loanType)

  const handleUpload = async (slot: RequiredDocumentSlot, file: File) => {
    setSlotErrors((prev) => ({ ...prev, [slot.slotId]: null }))

    if (!ACCEPTED_MIME_TYPES.has(file.type)) {
      setSlotErrors((prev) => ({
        ...prev,
        [slot.slotId]: 'Unsupported file type. Upload a JPG, PNG, WebP image or PDF document.',
      }))
      return
    }

    if (file.size > MAX_ORIGINAL_BYTES) {
      setSlotErrors((prev) => ({
        ...prev,
        [slot.slotId]: 'File exceeds the 15 MB maximum limit. Choose a smaller file.',
      }))
      return
    }

    setProcessingSlots((prev) => ({ ...prev, [slot.slotId]: true }))

    try {
      const isImage = file.type.startsWith('image/')
      const originalSizeBytes = file.size
      let finalDoc: DocumentItem

      if (isImage) {
        const compressedFile = await imageCompression(file, {
          maxSizeMB: 0.6,
          maxWidthOrHeight: 1600,
          useWebWorker: true,
        })

        // Keep whichever file is actually smaller
        const useCompressed = compressedFile.size < originalSizeBytes
        const chosenBlob = useCompressed ? compressedFile : file
        const compressedSizeBytes = chosenBlob.size
        const savedPercent =
          originalSizeBytes > 0
            ? Math.max(
                0,
                Math.round(((originalSizeBytes - compressedSizeBytes) / originalSizeBytes) * 100),
              )
            : 0

        const previewDataUrl = await fileToDataUrl(chosenBlob)

        finalDoc = {
          id: createDocId(),
          slotId: slot.slotId,
          category: slot.category,
          label: slot.label,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: compressedSizeBytes,
          originalSizeBytes,
          compressedSizeBytes,
          compressionRatioPercent: savedPercent,
          previewDataUrl,
          isCompressed: useCompressed,
          uploadedAt: new Date().toISOString(),
        }
      } else {
        finalDoc = {
          id: createDocId(),
          slotId: slot.slotId,
          category: slot.category,
          label: slot.label,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: originalSizeBytes,
          originalSizeBytes,
          isCompressed: false,
          uploadedAt: new Date().toISOString(),
        }
      }

      const nextDocs = [
        ...documents.filter((doc) => doc.slotId !== slot.slotId),
        finalDoc,
      ]
      setValue('documents', nextDocs, { shouldDirty: true, shouldValidate: true })
    } catch {
      setSlotErrors((prev) => ({
        ...prev,
        [slot.slotId]: 'Could not process this file. Please try uploading it again.',
      }))
    } finally {
      setProcessingSlots((prev) => ({ ...prev, [slot.slotId]: false }))
    }
  }

  const handleRemove = (slotId: string) => {
    setSlotErrors((prev) => ({ ...prev, [slotId]: null }))
    const nextDocs = documents.filter((doc) => doc.slotId !== slotId)
    setValue('documents', nextDocs, { shouldDirty: true, shouldValidate: true })
  }

  const uploadedRequiredCount = slots.filter(
    (slot) => slot.required && documents.some((doc) => doc.slotId === slot.slotId),
  ).length
  const totalRequiredCount = slots.filter((slot) => slot.required).length

  return (
    <div className="space-y-5">
      {/* Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Checklist for {activeProduct?.label ?? 'Selected Loan'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Images (JPG, PNG, WebP) are compressed automatically on your device before saving.
          </p>
        </div>
        <span
          className={[
            'rounded-full px-3 py-1 text-xs font-bold tabular-nums',
            uploadedRequiredCount === totalRequiredCount
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-blue-100 text-blue-800',
          ].join(' ')}
        >
          {uploadedRequiredCount} / {totalRequiredCount} required uploaded
        </span>
      </div>

      {/* Document Slots */}
      <div className="space-y-4">
        {slots.map((slot) => {
          const existingDoc = documents.find((doc) => doc.slotId === slot.slotId)
          return (
            <DocumentSlotCard
              key={slot.slotId}
              slot={slot}
              existingDoc={existingDoc}
              onUpload={handleUpload}
              onRemove={handleRemove}
              isProcessing={Boolean(processingSlots[slot.slotId])}
              errorMessage={slotErrors[slot.slotId] ?? null}
            />
          )
        })}
      </div>
    </div>
  )
}
