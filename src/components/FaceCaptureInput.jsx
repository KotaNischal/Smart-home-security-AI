import { useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import * as faceapi from 'face-api.js';
import { Camera, Upload, CheckCircle2, Trash2, AlertCircle, Cpu } from 'lucide-react';

let modelsLoadPromise = null;

function ensureModelsLoaded() {
  if (!modelsLoadPromise) {
    const MODEL_URL = '/models';
    modelsLoadPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]).catch((err) => {
      modelsLoadPromise = null;
      throw err;
    });
  }
  return modelsLoadPromise;
}

function createThumbnailDataUrl(source, maxDim = 256) {
  const srcW = source.videoWidth || source.naturalWidth || source.width || 320;
  const srcH = source.videoHeight || source.naturalHeight || source.height || 240;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(srcW * scale));
  canvas.height = Math.max(1, Math.round(srcH * scale));
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export default function FaceCaptureInput({
  value = null,
  onChange,
  label = 'Face Biometrics (128-d Vector Embedding)',
  hint = 'Capture from webcam or upload a clear photo so live cameras can recognize this person.',
}) {
  const webcamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [modelsReady, setModelsReady] = useState(false);
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    ensureModelsLoaded()
      .then(() => {
        if (active) setModelsReady(true);
      })
      .catch(() => {
        if (active) setError('Failed to load face recognition models.');
      });
    return () => {
      active = false;
    };
  }, []);

  const extractDescriptor = async (sourceElement) => {
    const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 });
    const detection = await faceapi
      .detectSingleFace(sourceElement, options)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection || !detection.descriptor) {
      throw new Error('No clear face detected. Ensure good lighting and a front-facing pose.');
    }

    return {
      descriptor: Array.from(detection.descriptor),
      previewDataUrl: createThumbnailDataUrl(sourceElement),
    };
  };

  const handleWebcamCapture = async () => {
    const video = webcamRef.current?.video;
    if (!video || video.readyState !== 4) {
      setError('Camera is still initializing. Please wait a second.');
      return;
    }

    setExtracting(true);
    setError('');
    try {
      const result = await extractDescriptor(video);
      onChange?.(result);
      setWebcamOpen(false);
    } catch (err) {
      setError(err.message || 'Failed to extract face vector.');
    } finally {
      setExtracting(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setExtracting(true);
    setError('');

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Could not read selected image file.'));
        img.src = objectUrl;
      });
      const result = await extractDescriptor(img);
      onChange?.(result);
      setWebcamOpen(false);
    } catch (err) {
      setError(err.message || 'Failed to extract face vector from photo.');
    } finally {
      URL.revokeObjectURL(objectUrl);
      e.target.value = '';
      setExtracting(false);
    }
  };

  return (
    <div className="face-capture-box">
      <div className="face-capture-header">
        <span className="face-capture-label">
          <Cpu size={14} /> {label}
        </span>
        {!modelsReady && <span className="face-capture-status">Loading AI models...</span>}
      </div>

      <p className="face-capture-hint">{hint}</p>

      {error && (
        <div className="face-capture-error">
          <AlertCircle size={14} />
          <span>{error}</span>
        </div>
      )}

      {value?.descriptor ? (
        <div className="face-capture-preview-card">
          {value.previewDataUrl && (
            <img src={value.previewDataUrl} alt="Captured face" className="face-capture-thumb" />
          )}
          <div className="face-capture-meta">
            <div className="face-capture-ready-badge">
              <CheckCircle2 size={14} /> 128-d Vector Embedding Ready
            </div>
            <span className="text-muted text-xs">
              Will be indexed immediately for live camera matching
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onChange?.(null);
              setError('');
            }}
            title="Clear captured face"
          >
            <Trash2 size={14} /> Remove
          </button>
        </div>
      ) : (
        <>
          <div className="face-capture-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!modelsReady || extracting}
              onClick={() => {
                setError('');
                setWebcamOpen((prev) => !prev);
              }}
            >
              <Camera size={14} /> {webcamOpen ? 'Close Camera' : 'Use Webcam'}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!modelsReady || extracting}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} /> {extracting ? 'Extracting...' : 'Upload Photo'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleFileUpload}
            />
          </div>

          {webcamOpen && (
            <div className="face-capture-webcam-wrap">
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                className="face-capture-webcam"
                videoConstraints={{ facingMode: 'user', width: 480, height: 360 }}
                onUserMediaError={() =>
                  setError('Camera access denied or unavailable. Try uploading a photo instead.')
                }
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={extracting}
                onClick={handleWebcamCapture}
              >
                <Camera size={14} /> {extracting ? 'Extracting 128-d Vector...' : 'Capture Face'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
