import { useEffect, useEffectEvent, useState } from 'react'
import axios from 'axios'
import WebcamCapture from './components/WebcamCapture.jsx'
import EmotionResult from './components/EmotionResult.jsx'

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:5000').replace(/\/$/, '')
const API_URL = `${API_BASE_URL}/detect-emotion`
const HEALTH_URL = `${API_BASE_URL}/health`
function App() {
  const [capturedImage, setCapturedImage] = useState('')
  const [emotion, setEmotion] = useState('--')
  const [confidence, setConfidence] = useState(null)
  const [status, setStatus] = useState('Idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [backendMode, setBackendMode] = useState('checking')
  const [faceRegion, setFaceRegion] = useState(null)
  const [faceDetected, setFaceDetected] = useState(false)
  const [imageSize, setImageSize] = useState(null)

  useEffect(() => {
    let ignore = false

    const checkBackend = async () => {
      try {
        const { data } = await axios.get(HEALTH_URL)
        if (ignore) {
          return
        }

        const detectorMode = data?.detector ?? 'unknown'
        const runtime = data?.runtime
        const modelReady = runtime?.emotion_model_ready !== false
        const resolvedMode = detectorMode === 'deepface' && !modelReady ? 'model-missing' : detectorMode

        setBackendMode(resolvedMode)

        if (resolvedMode !== 'deepface') {
          const pythonVersion = runtime?.python_version ? ` Python ${runtime.python_version}.` : ''
          const importDetails = runtime?.import_error ? ` ${runtime.import_error}` : ''
          const modelPath = runtime?.emotion_model_path ?? ''

          if (resolvedMode === 'model-missing') {
            setErrorMessage(
              `Backend detector is not ready.${pythonVersion} Emotion model weights are missing.${modelPath ? ` Add facial_expression_model_weights.h5 to ${modelPath}.` : ''}`,
            )
          } else {
            setErrorMessage(
              `Backend detector is not ready.${pythonVersion} Install DeepFace, OpenCV and NumPy in a supported Python environment.${importDetails}`,
            )
          }
        }
      } catch (error) {
        if (!ignore) {
          setBackendMode('offline')
          setErrorMessage(
            error?.response?.data?.message ??
              error?.message ??
              'Backend is not reachable.',
          )
        }
      }
    }

    checkBackend()

    return () => {
      ignore = true
    }
  }, [])

  const handleCapture = useEffectEvent(async (imageSrc) => {
    setCapturedImage(imageSrc)
    setStatus('Detecting')
    setErrorMessage('')

    try {
      const blob = await fetch(imageSrc).then((response) => response.blob())
      const formData = new FormData()
      formData.append('image', blob, 'emotion-snapshot.jpg')

      const { data } = await axios.post(API_URL, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })

      const detectedEmotion =
        data?.emotion ?? data?.detected_emotion ?? data?.result?.emotion ?? 'Unknown'
      const rawConfidence =
        data?.confidence ??
        data?.result?.confidence ??
        data?.score ??
        data?.probability ??
        null

      setEmotion(detectedEmotion)
      setConfidence(rawConfidence)
      setFaceDetected(Boolean(data?.faceDetected))
      setFaceRegion(data?.faceRegion ?? null)
      setImageSize(data?.imageSize ?? null)
      setStatus('Idle')
      setBackendMode('deepface')
    } catch (error) {
      setEmotion('--')
      setConfidence(null)
      setFaceDetected(false)
      setFaceRegion(null)
      setImageSize(null)
      setStatus('Error')
      setErrorMessage(
        error?.response?.data?.message ??
          error?.response?.data?.details ??
          error?.message ??
          'Unable to analyze the captured image.',
      )
    }
  })

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(15,23,42,0.08),_transparent_35%),linear-gradient(135deg,_#fff8f1_0%,_#f4f7fb_45%,_#eef6ff_100%)] px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center justify-center">
        <section className="w-full overflow-hidden rounded-[2rem] border border-white/70 bg-white/80 shadow-[0_30px_80px_rgba(15,23,42,0.12)] backdrop-blur-xl">
          <div className="grid gap-0 lg:grid-cols-[1.25fr_0.9fr]">
            <div className="border-b border-slate-200/70 p-5 sm:p-7 lg:border-b-0 lg:border-r">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.35em] text-sky-600">
                    Face Emotion Detection
                  </p>
                  <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                    Live Analysis Console
                  </h1>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
                    Capture a live frame from the webcam and send it to the detection
                    service for emotion analysis.
                  </p>
                </div>
                <span className="hidden rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700 sm:inline-flex">
                  Camera Ready
                </span>
              </div>

              <WebcamCapture
                capturedImage={capturedImage}
                faceDetected={faceDetected}
                faceRegion={faceRegion}
                imageSize={imageSize}
                isDetecting={status === 'Detecting'}
                onCapture={handleCapture}
                disabled={backendMode !== 'deepface'}
              />
            </div>

            <div className="flex flex-col justify-between p-5 sm:p-7">
              <EmotionResult
                backendMode={backendMode}
                emotion={emotion}
                confidence={confidence}
                errorMessage={errorMessage}
                faceDetected={faceDetected}
                status={status}
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

export default App
