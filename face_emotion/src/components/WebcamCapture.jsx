import { useEffect, useRef } from 'react'
import Webcam from 'react-webcam'
import Loader from './Loader.jsx'

const videoConstraints = {
  width: 960,
  height: 540,
  facingMode: 'user',
}

function hasValidFaceRegion(faceRegion) {
  return Boolean(
    faceRegion &&
      Number(faceRegion.w) > 0 &&
      Number(faceRegion.h) > 0 &&
      Number.isFinite(Number(faceRegion.x)) &&
      Number.isFinite(Number(faceRegion.y)),
  )
}

function WebcamCapture({
  onCapture,
  isDetecting,
  capturedImage,
  faceDetected = false,
  faceRegion = null,
  imageSize = null,
  disabled = false,
}) {
  const webcamRef = useRef(null)

  const handleCaptureClick = async () => {
    const imageSrc = webcamRef.current?.getScreenshot()

    if (!imageSrc || isDetecting || disabled) {
      return
    }

    await onCapture(imageSrc)
  }

  useEffect(() => {
    if (disabled || isDetecting) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      const imageSrc = webcamRef.current?.getScreenshot()

      if (!imageSrc) {
        return
      }

      void onCapture(imageSrc)
    }, 1800)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [disabled, isDetecting, onCapture])

  const showFaceMarker = faceDetected && hasValidFaceRegion(faceRegion) && imageSize?.width && imageSize?.height
  const faceMarkerStyle = showFaceMarker
    ? {
        left: `${(Number(faceRegion.x) / Number(imageSize.width)) * 100}%`,
        top: `${(Number(faceRegion.y) / Number(imageSize.height)) * 100}%`,
        width: `${(Number(faceRegion.w) / Number(imageSize.width)) * 100}%`,
        height: `${(Number(faceRegion.h) / Number(imageSize.height)) * 100}%`,
      }
    : null

  return (
    <div className="space-y-5">
      <div className="relative mx-auto aspect-video w-full overflow-hidden rounded-[1.75rem] bg-slate-950 shadow-[0_18px_45px_rgba(15,23,42,0.22)]">
        <Webcam
          ref={webcamRef}
          audio={false}
          mirrored
          screenshotFormat="image/jpeg"
          screenshotQuality={0.82}
          videoConstraints={videoConstraints}
          className="h-full w-full object-cover"
        />

        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.18)_0%,rgba(15,23,42,0.02)_35%,rgba(15,23,42,0.22)_100%)]" />

        {showFaceMarker ? (
          <div
            className="pointer-events-none absolute rounded-[1.25rem] border-2 border-emerald-300 shadow-[0_0_0_9999px_rgba(15,23,42,0.12),0_0_0_3px_rgba(16,185,129,0.24)]"
            style={faceMarkerStyle}
          >
            <div className="absolute -top-9 left-0 rounded-full bg-emerald-400 px-3 py-1 text-xs font-semibold text-slate-950 shadow-lg">
              Face Detected
            </div>
          </div>
        ) : null}

        <div className="absolute left-4 top-4 rounded-full border border-white/15 bg-slate-950/55 px-3 py-1 text-xs font-medium text-white backdrop-blur">
          Full Frame Detection
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="rounded-2xl border border-slate-200 bg-white/70 px-4 py-3 text-sm text-slate-600 shadow-sm">
          {disabled
            ? 'Backend detector is unavailable.'
            : isDetecting
              ? 'Scanning the current frame for a face and emotion.'
              : faceDetected
                ? 'Live auto-detection is running. Face marker and emotion update automatically.'
                : capturedImage
                  ? 'No face marker yet. Move anywhere in the camera view for the next scan.'
                  : 'Detection covers the full camera view and starts automatically.'}
        </div>

        <button
          type="button"
          onClick={handleCaptureClick}
          disabled={isDetecting || disabled}
          className="inline-flex min-w-[190px] items-center justify-center rounded-2xl bg-slate-950 px-6 py-4 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(15,23,42,0.24)] transition duration-300 hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none"
        >
          {isDetecting ? <Loader /> : 'Scan Now'}
        </button>
      </div>
    </div>
  )
}

export default WebcamCapture
