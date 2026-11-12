"use client"

import type { ChangeEvent, ComponentProps } from "react"

// Bulletin PNGs come out of the design tool barely compressed (972x2268 = 8.8MB, i.e. raw pixels), and a few of
// them in one server action blew past what the Worker could take, leaving the form stuck on "등록 중...".
// Re-encoding big stills as WebP in the browser shrinks them ~10x at the same resolution. GIFs keep their animation.
const COMPRESS_OVER = 1024 * 1024

async function compress(file: File) {
  if (file.size <= COMPRESS_OVER || !/^image\/(png|jpeg|webp)$/.test(file.type)) return file
  try {
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement("canvas")
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.92))
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" })
  } catch {
    return file // Undecodable in this browser: send the original and let the server's checks decide.
  }
}

export function CompressedFileInput(props: Omit<ComponentProps<"input">, "type" | "onChange">) {
  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const files = await Promise.all(Array.from(input.files ?? []).map(compress))
    const transfer = new DataTransfer()
    files.forEach((file) => transfer.items.add(file))
    input.files = transfer.files
  }
  return <input {...props} type="file" onChange={onChange} />
}
