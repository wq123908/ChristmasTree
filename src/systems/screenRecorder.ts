let recorder: MediaRecorder | null = null
let stream: MediaStream | null = null

/**
 * 浏览器本地录屏：getDisplayMedia + MediaRecorder，停止后直接下载 .webm。
 * 全程在本地浏览器内生成与保存，不上传任何数据。
 */
export async function startRecording(onEnded: () => void): Promise<void> {
  if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持网页录屏')
  }
  stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false })
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((type) => MediaRecorder.isTypeSupported(type))
  const chunks: BlobPart[] = []
  recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 8_000_000 } : undefined)
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data)
  }
  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: 'video/webm' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const now = new Date()
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`
    link.href = url
    link.download = `anniversary-${stamp}.webm`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 10000)
    stream?.getTracks().forEach((track) => track.stop())
    stream = null
    recorder = null
    onEnded()
  }
  // 用户在浏览器里直接结束共享时，同样收尾并保存
  stream.getVideoTracks()[0]?.addEventListener('ended', () => {
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  })
  recorder.start(1000)
}

export function stopRecording() {
  if (recorder && recorder.state !== 'inactive') {
    recorder.requestData()
    recorder.stop()
  }
}
