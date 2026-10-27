"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import {
  Camera,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Loader2,
  RotateCcw,
  Wifi,
  WifiOff,
  Zap,
  ScanLine,
  Pause,
} from "lucide-react";
import { cleanQrPayload } from "@/lib/companion";
import styles from "./scanner.module.css";
export type ScanResultCode =
  | "valid_checked_in"
  | "already_checked_in"
  | "not_found"
  | "wrong_event"
  | "cancelled"
  | "revoked"
  | "event_not_open"
  | "invalid_token"
  | "invalid_status"
  | "error";
export interface ScanResult {
  result: ScanResultCode;
  ticketNumber?: string;
  attendeeName?: string;
  checkedInAt?: string;
  gate?: string;
  scanId?: string;
}
const labels: Record<ScanResultCode, [string, string]> = {
  valid_checked_in: [
    "Welcome in.",
    "Ticket accepted. This guest is checked in.",
  ],
  already_checked_in: [
    "Already checked in.",
    "This ticket has already been used. Don’t admit it again.",
  ],
  not_found: [
    "Ticket not recognised.",
    "Use the QR code shown in Future Times.",
  ],
  wrong_event: ["A different event.", "This ticket belongs to another event."],
  cancelled: ["Ticket cancelled.", "This ticket cannot be used for entry."],
  revoked: [
    "Ticket revoked.",
    "Please refer this guest to the event organiser.",
  ],
  event_not_open: [
    "Check-in isn’t open.",
    "Check the selected event and its status.",
  ],
  invalid_token: [
    "QR code not recognised.",
    "Ask the guest to open the original ticket QR.",
  ],
  invalid_status: [
    "Ticket is not valid.",
    "Please check with the event organiser.",
  ],
  error: [
    "Verification unavailable.",
    "Retry this ticket once your connection is ready.",
  ],
};
export default function CameraScanner({
  eventId,
  gate,
  onScanComplete,
}: {
  eventId: string;
  gate?: string;
  onScanComplete?: (result: ScanResult) => void;
}) {
  const video = useRef<HTMLVideoElement>(null),
    controls = useRef<IScannerControls | null>(null),
    request = useRef<AbortController | null>(null),
    session = useRef(0),
    starting = useRef(false),
    processing = useRef(false),
    paused = useRef(false),
    last = useRef({ token: "", at: 0 }),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    callback = useRef(onScanComplete);
  const [scanning, setScanning] = useState(false),
    [opening, setOpening] = useState(false),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(true),
    [error, setError] = useState(""),
    [result, setResult] = useState<ScanResult | null>(null),
    [torch, setTorch] = useState(false),
    [devices, setDevices] = useState<MediaDeviceInfo[]>([]),
    [device, setDevice] = useState("");
  useEffect(() => {
    callback.current = onScanComplete;
  }, [onScanComplete]);
  const stop = useCallback(() => {
    session.current++;
    request.current?.abort();
    controls.current?.stop();
    controls.current = null;
    const stream = video.current?.srcObject;
    if (stream instanceof MediaStream)
      stream.getTracks().forEach((track) => track.stop());
    if (video.current) video.current.srcObject = null;
    starting.current = false;
    processing.current = false;
    paused.current = false;
    if (timer.current) clearTimeout(timer.current);
    setScanning(false);
    setOpening(false);
    setBusy(false);
    setTorch(false);
  }, []);
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
      if (!navigator.onLine) stop();
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    const hide = () => {
      if (document.visibilityState === "hidden") stop();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, [stop]);
  const submit = useCallback(
    async (raw: string, generation: number) => {
      if (
        processing.current ||
        paused.current ||
        !navigator.onLine ||
        generation !== session.current
      )
        return;
      let token: string;
      try {
        token = cleanQrPayload(raw);
      } catch (e) {
        paused.current = true;
        setError(
          e instanceof Error ? e.message : "Use the original ticket QR code.",
        );
        return;
      }
      if (last.current.token === token && Date.now() - last.current.at < 3000)
        return;
      last.current = { token, at: Date.now() };
      processing.current = true;
      setBusy(true);
      setError("");
      setResult(null);
      const controller = new AbortController();
      request.current = controller;
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch("/api/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ qrToken: token, eventId, gate }),
          signal: controller.signal,
        });
        const body = await response.json().catch(() => null);
        if (generation !== session.current) return;
        if (!response.ok)
          throw Error(
            body?.error || "The ticket could not be verified. Please retry.",
          );
        if (!body || !(body.result in labels))
          throw Error(
            "The scanner received an incomplete response. Please retry.",
          );
        setResult(body);
        paused.current = true;
        callback.current?.(body);
        if (navigator.vibrate)
          navigator.vibrate(
            body.result === "valid_checked_in" ? 80 : [120, 80, 120],
          );
        timer.current = setTimeout(() => {
          paused.current = false;
          setResult(null);
        }, 2500);
      } catch (e) {
        if (generation === session.current) {
          last.current = { token: "", at: 0 };
          setError(
            controller.signal.aborted
              ? "Verification timed out. Retry the same ticket; it will not be admitted twice."
              : e instanceof Error
                ? e.message
                : "Connection failed. Retry this ticket.",
          );
          paused.current = true;
        }
      } finally {
        clearTimeout(timeout);
        if (generation === session.current) {
          processing.current = false;
          setBusy(false);
        }
      }
    },
    [eventId, gate],
  );
  const start = useCallback(
    async (selectedDevice = device) => {
      if (starting.current || controls.current) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          "Camera access needs HTTPS and a supported browser. You can also use handheld input.",
        );
        return;
      }
      if (!navigator.onLine) {
        setError("Reconnect before starting check-in.");
        return;
      }
      starting.current = true;
      setOpening(true);
      setError("");
      setResult(null);
      paused.current = false;
      const generation = ++session.current;
      const reader = new BrowserQRCodeReader(undefined, {
        delayBetweenScanAttempts: 100,
        delayBetweenScanSuccess: 300,
      });
      try {
        const active = await reader.decodeFromConstraints(
          {
            audio: false,
            video: selectedDevice
              ? {
                  deviceId: { exact: selectedDevice },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                }
              : {
                  facingMode: { ideal: "environment" },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                },
          },
          video.current!,
          (barcode) => {
            if (barcode) void submit(barcode.getText(), generation);
          },
        );
        if (generation !== session.current) {
          active.stop();
          return;
        }
        controls.current = active;
        setScanning(true);
        const cameras = await BrowserQRCodeReader.listVideoInputDevices().catch(
          () => [],
        );
        if (generation === session.current) setDevices(cameras);
      } catch (e) {
        if (generation !== session.current) return;
        const name = e instanceof Error ? e.name : "";
        setError(
          /NotAllowed|Permission/i.test(name)
            ? "Allow camera access in your browser, then try again."
            : /NotFound|Overconstrained/i.test(name)
              ? "This camera isn’t available. Choose another camera or use handheld input."
              : /NotReadable/i.test(name)
                ? "The camera is being used elsewhere. Close the other app and retry."
                : "We couldn’t start the camera. Retry or use handheld input.",
        );
      } finally {
        if (generation === session.current) {
          starting.current = false;
          setOpening(false);
        }
      }
    },
    [device, submit],
  );
  function resume() {
    paused.current = false;
    last.current = { token: "", at: 0 };
    setError("");
    setResult(null);
    if (timer.current) clearTimeout(timer.current);
  }
  async function toggleTorch() {
    try {
      if (!controls.current?.switchTorch) throw Error();
      await controls.current.switchTorch(!torch);
      setTorch((value) => !value);
    } catch {
      setError(
        "The torch is not supported by this camera. Improve the lighting or choose another camera.",
      );
    }
  }
  const Icon =
    result?.result === "valid_checked_in"
      ? CheckCircle2
      : result?.result === "already_checked_in"
        ? AlertCircle
        : XCircle;
  return (
    <div className={styles.scanner}>
      <div className={styles.status}>
        <span>
          {online ? <Wifi size={14} /> : <WifiOff size={14} />}{" "}
          {online ? "Live verification" : "Offline · admissions paused"}
        </span>
        <span>
          {opening
            ? "Opening camera…"
            : scanning
              ? "Camera ready"
              : "Camera paused"}
        </span>
      </div>
      <div className={styles.frame}>
        <video
          ref={video}
          playsInline
          muted
          autoPlay
          aria-label="Ticket QR camera"
        />
        {!scanning && !opening && (
          <div className={styles.idle}>
            <ScanLine size={44} />
            <p>
              Hold one ticket QR inside the frame. Keep the code steady and
              avoid screen glare.
            </p>
          </div>
        )}
        {(opening || busy) && (
          <div className={styles.processing} role="status">
            <Loader2 size={36} className={styles.spinner} />
            <span>{opening ? "Opening camera…" : "Verifying ticket…"}</span>
          </div>
        )}
      </div>
      {result && (
        <div
          className={styles.result}
          data-result={result.result}
          role="status"
          aria-live="assertive"
        >
          <Icon size={28} />
          <div>
            <h3>{labels[result.result][0]}</h3>
            {result.attendeeName && (
              <p>
                <strong>{result.attendeeName}</strong>
              </p>
            )}
            {result.ticketNumber && <p>{result.ticketNumber}</p>}
            <p>{labels[result.result][1]}</p>
            {result.checkedInAt && result.result === "already_checked_in" && (
              <p>
                First scanned{" "}
                {new Date(result.checkedInAt).toLocaleTimeString("en-GB", {
                  timeZone: "Africa/Harare",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                CAT{result.gate ? ` · ${result.gate}` : ""}
              </p>
            )}
          </div>
        </div>
      )}
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      <div className={styles.controls}>
        {!scanning ? (
          <button disabled={!online || opening} onClick={() => void start()}>
            <Camera size={18} />
            {opening ? "Opening…" : "Start scanner"}
          </button>
        ) : (
          <>
            <button onClick={resume} disabled={busy}>
              <RotateCcw size={16} />
              {error ? "Retry ticket" : "Scan next"}
            </button>
            <button onClick={stop}>
              <Pause size={16} />
              Pause
            </button>
            <button
              onClick={() => void toggleTorch()}
              aria-pressed={torch}
              aria-label={torch ? "Turn torch off" : "Turn torch on"}
            >
              <Zap size={17} />
            </button>
          </>
        )}
      </div>
      {devices.length > 1 && (
        <label className={styles.cameraSelect}>
          Camera
          <select
            value={device}
            disabled={busy || opening}
            onChange={(e) => {
              const id = e.target.value;
              stop();
              setDevice(id);
              void start(id);
            }}
          >
            <option value="">Automatic rear camera</option>
            {devices.map((camera, index) => (
              <option key={camera.deviceId} value={camera.deviceId}>
                {camera.label || `Camera ${index + 1}`}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className={styles.tips}>
        Use the original QR from the app or website. Increase the guest’s screen
        brightness if needed. A ticket is admitted only after the server
        confirms it.
      </p>
    </div>
  );
}
