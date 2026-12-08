'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Flashlight, AlertCircle, RefreshCw, CheckCircle2, Loader2 } from 'lucide-react';
import { BrowserMultiFormatReader, BarcodeFormat, DecodeHintType } from '@zxing/library';

interface CameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (sku: string) => void;
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onScanSuccess,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const onScanSuccessRef = useRef(onScanSuccess);
  const hasDetectedRef = useRef(false);

  const [isStarting, setIsStarting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [detectedCode, setDetectedCode] = useState<string | null>(null);
  const [cameraList, setCameraList] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  // Keep latest callback without restarting camera effect
  useEffect(() => {
    onScanSuccessRef.current = onScanSuccess;
  }, [onScanSuccess]);

  const playScanBeep = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // ignore audio errors on restricted devices
    }
  };

  const stopMediaResources = () => {
    try {
      if (codeReaderRef.current) {
        codeReaderRef.current.reset();
        codeReaderRef.current = null;
      }
    } catch {
      // ignore
    }
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    } catch {
      // ignore
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopMediaResources();
      hasDetectedRef.current = false;
      setDetectedCode(null);
      setErrorMessage(null);
      setIsStarting(false);
      setTorchOn(false);
      setHasTorch(false);
      return;
    }

    let isMounted = true;
    let nativeInterval: ReturnType<typeof setInterval> | null = null;
    hasDetectedRef.current = false;
    setDetectedCode(null);
    setErrorMessage(null);
    setIsStarting(true);

    const handleDetected = (rawText: string) => {
      const clean = rawText.trim();
      if (!clean || hasDetectedRef.current || !isMounted) return;
      hasDetectedRef.current = true;

      if (nativeInterval) {
        clearInterval(nativeInterval);
        nativeInterval = null;
      }

      setDetectedCode(clean);
      playScanBeep();
      try {
        navigator.vibrate?.([100, 50, 100]);
      } catch {
        // ignore
      }

      stopMediaResources();
      setTimeout(() => {
        if (isMounted) {
          onScanSuccessRef.current(clean);
        }
      }, 280);
    };

    const startScanner = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (isMounted) {
          setIsStarting(false);
          setErrorMessage(
            'Tu navegador no permite acceso a la cámara. Asegúrate de abrir la app mediante HTTPS en Safari o Chrome.'
          );
        }
        return;
      }

      try {
        // 1. Open camera stream directly (works reliably on iOS Safari without pre-enumerating labels)
        const videoConstraints: MediaTrackConstraints = selectedDeviceId
          ? {
              deviceId: { exact: selectedDeviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            };

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: videoConstraints,
        });

        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        const videoEl = videoRef.current;
        if (!videoEl) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        videoEl.srcObject = stream;
        videoEl.setAttribute('playsinline', 'true');
        videoEl.muted = true;
        await videoEl.play();

        if (!isMounted) return;
        setIsStarting(false);

        // 2. Enumerate cameras AFTER permission is granted (so iOS exposes real labels/deviceIds)
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoDevices = devices.filter((d) => d.kind === 'videoinput');
          if (isMounted && videoDevices.length > 0) {
            setCameraList(videoDevices);
          }
        } catch {
          // ignore enumeration errors
        }

        // 3. Check torch capability
        try {
          const track = stream.getVideoTracks()[0];
          const caps: any = track?.getCapabilities ? track.getCapabilities() : {};
          if (isMounted && caps?.torch) {
            setHasTorch(true);
          }
        } catch {
          // ignore
        }

        // 4. Engine A: Native BarcodeDetector (ultra fast on Android Chrome)
        if (typeof (window as any).BarcodeDetector !== 'undefined') {
          try {
            const detector = new (window as any).BarcodeDetector({
              formats: ['code_128', 'code_39', 'ean_13', 'ean_8', 'qr_code', 'upc_a'],
            });
            nativeInterval = setInterval(async () => {
              if (!isMounted || hasDetectedRef.current || !videoRef.current) return;
              if (videoRef.current.readyState < 2) return;
              try {
                const barcodes = await detector.detect(videoRef.current);
                if (barcodes && barcodes.length > 0 && barcodes[0]?.rawValue) {
                  handleDetected(String(barcodes[0].rawValue));
                }
              } catch {
                // ignore single-frame detect errors
              }
            }, 180);
          } catch {
            // fallback to ZXing only
          }
        }

        // 5. Engine B: ZXing decodeFromStream (reliable fallback for iOS Safari)
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.CODE_128,
          BarcodeFormat.CODE_39,
          BarcodeFormat.EAN_13,
          BarcodeFormat.QR_CODE,
          BarcodeFormat.UPC_A,
        ]);
        hints.set(DecodeHintType.TRY_HARDER, true);

        const codeReader = new BrowserMultiFormatReader(hints, 220);
        codeReaderRef.current = codeReader;

        codeReader.decodeFromStream(stream, videoEl, (result) => {
          if (!isMounted || hasDetectedRef.current) return;
          if (result) {
            const text = result.getText();
            if (text && text.trim()) {
              handleDetected(text);
            }
          }
        });
      } catch (err: any) {
        console.error('[CameraScannerModal] Scanner error:', err);
        if (isMounted) {
          setIsStarting(false);
          if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
            setErrorMessage(
              'Permiso de cámara denegado. Habilita el acceso a la cámara en los ajustes de Safari/Chrome y recarga.'
            );
          } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
            setErrorMessage('No se detectó ninguna cámara disponible en este dispositivo.');
          } else if (err?.name === 'OverconstrainedError') {
            setSelectedDeviceId(null);
            setErrorMessage('No se pudo seleccionar esa cámara. Toca "Reintentar cámara".');
          } else {
            setErrorMessage(
              err?.message || 'No se pudo iniciar la cámara. Verifica que ninguna otra app la esté usando.'
            );
          }
        }
      }
    };

    startScanner();

    return () => {
      isMounted = false;
      if (nativeInterval) {
        clearInterval(nativeInterval);
      }
      stopMediaResources();
    };
  }, [isOpen, selectedDeviceId, retryToken]);

  // Toggle torch / flashlight
  const toggleTorch = async () => {
    const stream = streamRef.current;
    if (stream) {
      const track = stream.getVideoTracks()[0];
      if (track) {
        try {
          const next = !torchOn;
          await (track as any).applyConstraints({ advanced: [{ torch: next }] });
          setTorchOn(next);
        } catch {
          // ignore
        }
      }
    }
  };

  // Switch to another camera if multiple exist
  const handleSwitchCamera = () => {
    if (cameraList.length <= 1) return;
    const currentIndex = cameraList.findIndex((c) => c.deviceId === selectedDeviceId);
    const nextIndex = (currentIndex + 1) % cameraList.length;
    setSelectedDeviceId(cameraList[nextIndex].deviceId);
  };

  const handleManualSubmit = () => {
    const clean = manualCode.trim();
    if (!clean) return;
    playScanBeep();
    onScanSuccessRef.current(clean);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-lg flex flex-col items-center justify-between p-4 animate-in fade-in duration-200">
      {/* Header Top Controls */}
      <div className="w-full max-w-md flex items-center justify-between text-white py-2 z-10">
        <div className="flex items-center gap-2">
          <span className="text-xl">📷</span>
          <div>
            <h3 className="font-bold text-sm">Escáner CODE 128</h3>
            <p className="text-[11px] text-slate-400">Alinea el código de barras en el marco</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {cameraList.length > 1 && (
            <button
              type="button"
              onClick={handleSwitchCamera}
              title="Cambiar cámara"
              className="p-2.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700 active:scale-95"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}

          {hasTorch && (
            <button
              type="button"
              onClick={toggleTorch}
              title="Linterna"
              className={`p-2.5 rounded-full border transition-colors ${
                torchOn
                  ? 'bg-amber-400 text-black border-amber-300 shadow-lg shadow-amber-400/40'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              <Flashlight className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Viewport */}
      <div className="relative w-full max-w-md aspect-3/4 max-h-[65vh] rounded-3xl overflow-hidden bg-slate-950 border-2 border-slate-800 flex items-center justify-center shadow-2xl">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          muted
          autoPlay
          playsInline
        />

        {/* Target Reticle / Scanning Frame */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-6">
          <div className="w-72 h-44 border-2 border-rose-500/80 rounded-2xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.6)]">
            <div className="absolute -top-1.5 -left-1.5 w-5 h-5 border-t-4 border-l-4 border-rose-400 rounded-tl"></div>
            <div className="absolute -top-1.5 -right-1.5 w-5 h-5 border-t-4 border-r-4 border-rose-400 rounded-tr"></div>
            <div className="absolute -bottom-1.5 -left-1.5 w-5 h-5 border-b-4 border-l-4 border-rose-400 rounded-bl"></div>
            <div className="absolute -bottom-1.5 -right-1.5 w-5 h-5 border-b-4 border-r-4 border-rose-400 rounded-br"></div>

            <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-rose-500 to-transparent absolute top-0 animate-[bounce_1.8s_infinite] shadow-[0_0_10px_rgba(244,63,94,1)]"></div>

            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-8 h-0.5 bg-rose-500/40"></div>
            </div>
          </div>
        </div>

        {/* Starting Camera Overlay */}
        {isStarting && !errorMessage && !detectedCode && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center p-6 text-center space-y-2 z-20">
            <Loader2 className="w-8 h-8 text-rose-400 animate-spin" />
            <p className="text-xs text-slate-300 font-medium">Iniciando cámara...</p>
          </div>
        )}

        {/* Detected Code Banner */}
        {detectedCode && (
          <div className="absolute inset-0 bg-emerald-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-2 z-20 animate-in zoom-in-95">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 animate-bounce" />
            <h4 className="text-sm font-bold text-white uppercase tracking-wider">¡Código detectado!</h4>
            <span className="font-mono text-xl font-black text-emerald-300 bg-emerald-950/80 px-4 py-1.5 rounded-xl border border-emerald-500/40">
              {detectedCode}
            </span>
          </div>
        )}

        {/* Error message overlay */}
        {errorMessage && (
          <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center space-y-3 z-20">
            <AlertCircle className="w-10 h-10 text-rose-400" />
            <p className="text-xs text-rose-200 max-w-xs">{errorMessage}</p>
            <button
              type="button"
              onClick={() => setRetryToken((c) => c + 1)}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reintentar cámara</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Manual Entry Fallback */}
      <div className="w-full max-w-md space-y-2 py-3 z-10">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && manualCode.trim()) {
                handleManualSubmit();
              }
            }}
            placeholder="O ingresa el código manual (ej. SUN-VES-001)"
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
          />
          <button
            type="button"
            disabled={!manualCode.trim()}
            onClick={handleManualSubmit}
            className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-40 text-white text-xs font-bold transition-all"
          >
            Agregar
          </button>
        </div>
      </div>
    </div>
  );
};
