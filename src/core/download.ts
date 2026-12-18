/** Save a file from the browser: a hidden link click on a temporary object URL. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export const downloadText = (text: string, filename: string) => downloadBlob(new Blob([text], { type: 'text/plain' }), filename)

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => { if (blob) downloadBlob(blob, filename) }, 'image/png')
}
