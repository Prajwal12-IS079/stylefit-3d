// Opens the front camera robustly: tries preferred size, then any camera.
export type CamError = "denied" | "busy" | "unavailable";

export async function openCamera(video: HTMLVideoElement | null, ideal?: { width: number; height: number }) {
  const tries: MediaStreamConstraints[] = [
    { video: { facingMode: "user", ...(ideal ? { width: { ideal: ideal.width }, height: { ideal: ideal.height } } : {}) }, audio: false },
    { video: true, audio: false },
  ];
  let last: unknown;
  for (const c of tries) {
    try {
      const s = await navigator.mediaDevices.getUserMedia(c);
      if (video) {
        video.srcObject = s;
        video.muted = true;
        await video.play().catch(() => {});
      }
      return s;
    } catch (e) {
      last = e;
      const n = e instanceof DOMException ? e.name : "";
      if (n === "NotAllowedError" || n === "SecurityError") break;
    }
  }
  throw last;
}

export function cameraError(e: unknown): CamError {
  const n = e instanceof DOMException ? e.name : "";
  if (n === "NotAllowedError" || n === "SecurityError") return "denied";
  if (n === "NotReadableError" || n === "AbortError") return "busy";
  return "unavailable";
}
