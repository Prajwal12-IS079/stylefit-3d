import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { cameraError, openCamera } from "@/lib/camera";
import { useCallback, useEffect, useRef, useState } from "react";
import { getDeviceKey } from "@/lib/device-key";
import { prepareLiveGarment, tryOnUploaded } from "@/lib/wardrobe.functions";
import { drawGarment, drawGarmentFull, makeTransparent, measureGarment, type Pt, type Shape } from "@/lib/live-overlay";

export const Route = createFileRoute("/_main/live")({
  head: () => ({
    meta: [
      { title: "Live try-on — Styled" },
      { name: "description", content: "Upload any piece and see it on you in your live camera." },
      { property: "og:title", content: "Live try-on — Styled" },
      { property: "og:description", content: "Upload any piece and see it on you in your live camera." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LivePage,
});

type Garment = { file: File; cutout: string; category: string; colour: string };
type CamState = "idle" | "asking" | "live" | "denied" | "busy" | "unavailable";

function LivePage() {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const garmentImg = useRef<HTMLCanvasElement | null>(null);
  const shapeRef = useRef<Shape>({ left: 0, right: 1, sleeveV: 0 });
  const [garment, setGarment] = useState<Garment | null>(null);
  const [cam, setCam] = useState<CamState>("idle");
  const [tracking, setTracking] = useState<"loading" | "ready" | "failed">("loading");
  const [onBody, setOnBody] = useState(false);
  const [mode, setMode] = useState<"3d" | "flat">("3d");
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const input = useRef<HTMLInputElement>(null);
  const prepare = useServerFn(prepareLiveGarment);
  const hd = useServerFn(tryOnUploaded);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setCam("unavailable");
    setCam("asking");
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const s = await openCamera(video.current, { width: 960, height: 1280 });
      streamRef.current = s;
      setCam("live");
    } catch (e) {
      setCam(cameraError(e));
    }
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (video.current) video.current.srcObject = null;
    canvas.current?.getContext("2d")?.clearRect(0, 0, canvas.current.width, canvas.current.height);
    setCam("idle");
  }, []);

  useEffect(() => {
    navigator.permissions
      ?.query({ name: "camera" as PermissionName })
      .then((p) => {
        if (p.state === "granted") void startCamera();
        else if (p.state === "denied") setCam("denied");
      })
      .catch(() => {});
    return () => streamRef.current?.getTracks().forEach((t) => t.stop());
  }, [startCamera]);

  // Body tracking + drawing loop.
  const garmentRef = useRef<Garment | null>(null);
  garmentRef.current = garment;
  useEffect(() => {
    let raf = 0;
    let stop = false;
    let landmarker: { detectForVideo: (v: HTMLVideoElement, t: number) => { landmarks: Pt[][] }; close: () => void } | null = null;
    let smooth: (Pt & { z: number })[] | null = null;
    let lastOn = false;
    (async () => {
      try {
        const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
        const fs = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm");
        landmarker = await PoseLandmarker.createFromOptions(fs, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
        });
        if (stop) return landmarker.close();
        setTracking("ready");
      } catch (e) {
        console.error("pose tracking failed", e);
        setTracking("failed");
      }
      const loop = () => {
        if (stop) return;
        const v = video.current, c = canvas.current;
        if (v && c && v.readyState >= 2 && v.videoWidth) {
          if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
          const ctx = c.getContext("2d")!;
          ctx.drawImage(v, 0, 0, c.width, c.height);
          let on = false;
          const g = garmentImg.current, meta = garmentRef.current;
          if (landmarker && g && meta) {
            const res = landmarker.detectForVideo(v, performance.now());
            const raw = res.landmarks[0];
            if (raw) {
              const px = raw.map((p) => ({ x: p.x * c.width, y: p.y * c.height, visibility: p.visibility ?? 1, z: (p.z ?? 0) * c.width }));
              // Light smoothing so the garment doesn't jitter.
              smooth = smooth ? px.map((p, i) => {
                const s = smooth?.[i] ?? p;
                return { x: s.x + (p.x - s.x) * 0.5, y: s.y + (p.y - s.y) * 0.5, z: p.z ?? 0, visibility: p.visibility };
              }) : px;
              on = modeRef.current === "3d" ? drawGarmentFull(ctx, g, shapeRef.current, smooth, meta.category) : drawGarment(ctx, g, smooth, meta.category);
            } else smooth = null;
          }
          if (on !== lastOn) { lastOn = on; setOnBody(on); }
        }
        raf = requestAnimationFrame(loop);
      };
      loop();
    })();
    return () => { stop = true; cancelAnimationFrame(raf); landmarker?.close(); };
  }, []);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("key", getDeviceKey());
      fd.append("file", file);
      const res = await prepare({ data: fd });
      if ("error" in res) throw new Error(res.error);
      const cut = await makeTransparent(res.cutout);
      shapeRef.current = measureGarment(cut);
      garmentImg.current = cut;
      return { file, ...res };
    },
    onSuccess: (g) => { setGarment(g); photo.reset(); },
  });

  const photo = useMutation({
    mutationFn: async () => {
      const v = video.current;
      if (!v || cam !== "live" || !garment) throw new Error("Turn on your camera and add a piece first.");
      const c = document.createElement("canvas");
      const scale = Math.min(1, 1024 / Math.max(v.videoWidth, v.videoHeight));
      c.width = Math.round(v.videoWidth * scale);
      c.height = Math.round(v.videoHeight * scale);
      c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
      if (!blob) throw new Error("Couldn't capture the camera.");
      const fd = new FormData();
      fd.append("key", getDeviceKey());
      fd.append("frame", new File([blob], "frame.jpg", { type: "image/jpeg" }));
      fd.append("garment", garment.file);
      const res = await hd({ data: fd });
      if ("error" in res) throw new Error(res.error);
      return res.image;
    },
  });

  const hint =
    !garment ? "Upload a piece to see it on you."
    : garment.category === "shoes" ? "Shoes can't follow you live — tap “Photo-real version”."
    : tracking === "loading" ? "Getting body tracking ready…"
    : tracking === "failed" ? "Live tracking isn't supported here — tap “Photo-real version”."
    : onBody ? "Move around — it follows you."
    : garment.category === "bottom" ? "Step back so your hips and legs are in view."
    : "Step back so your shoulders and waist are in view.";

  return (
    <section className="px-5 pt-8">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">The Mirror</p>
      <h1 className="mt-2 text-5xl">Live try-on</h1>
      <p className="mt-3 font-display italic text-muted-foreground">Upload any shirt, tee or piece — it appears on you in the camera.</p>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border border-foreground p-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="h-16 w-14 shrink-0 overflow-hidden bg-muted">
            {garment && <img src={garment.cutout} alt={`${garment.colour} ${garment.category}`} className="h-full w-full object-contain" />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs uppercase tracking-[0.15em]">
              {upload.isPending ? "Preparing your piece…" : garment ? `${garment.colour} ${garment.category}` : "No piece yet"}
            </p>
            {upload.error && <p className="mt-1 text-xs text-destructive">{upload.error.message}</p>}
          </div>
        </div>
        <button type="button" disabled={upload.isPending} onClick={() => input.current?.click()}
          className="bg-primary px-4 py-3 text-xs uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-60">
          {upload.isPending ? "Working…" : garment ? "Change" : "+ Upload"}
        </button>
        <input ref={input} type="file" accept="image/*" aria-label="Upload clothing photo for live try-on" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
      </div>

      <div className="relative mt-4 aspect-[3/4] overflow-hidden bg-primary">
        <video ref={video} autoPlay playsInline muted className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0" />
        <canvas ref={canvas} aria-label="Live camera with outfit" className="h-full w-full -scale-x-100 object-cover" />
        {cam !== "live" && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-primary-foreground">
            <div>
              <p className="font-display text-xl">
                {cam === "denied" ? "Camera access is blocked. Allow the camera for this site in your browser settings, then tap below."
                  : cam === "busy" ? "Your camera is being used by another app or tab. Close it, then tap below."
                  : cam === "unavailable" ? "We couldn't find a camera on this device." : "Step into the mirror."}
              </p>
              {cam !== "unavailable" && (
                <button type="button" onClick={startCamera} disabled={cam === "asking"}
                  className="mt-4 border border-primary-foreground px-4 py-2 text-[11px] uppercase tracking-[0.2em]">
                  {cam === "asking" ? "Waiting…" : cam === "denied" ? "Try again" : "Turn on camera"}
                </button>
              )}
            </div>
          </div>
        )}
        {cam === "live" && (
          <div className="absolute inset-x-3 top-3 flex justify-between gap-2">
            <div role="group" aria-label="Fit style" className="flex border border-primary-foreground bg-primary/60 text-[11px] uppercase tracking-[0.2em] text-primary-foreground">
              {(["3d", "flat"] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                  className={`px-3 py-2 ${mode === m ? "bg-primary-foreground text-primary" : ""}`}>{m === "3d" ? "3D fit" : "Flat"}</button>
              ))}
            </div>
            <button type="button" onClick={stopCamera}
              className="border border-primary-foreground bg-primary/60 px-3 py-2 text-[11px] uppercase tracking-[0.2em] text-primary-foreground">Stop camera</button>
          </div>
        )}
        {cam === "live" && garment && !onBody && garment.category !== "shoes" && tracking === "ready" && (
          <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
            <svg viewBox="0 0 100 133" className="h-[85%] text-primary-foreground" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 1.5">
              <circle cx="50" cy="22" r="11" />
              <path d="M30 42 Q50 36 70 42 L80 75 L73 77 L68 58 L68 128 L32 128 L32 58 L27 77 L20 75 Z" />
            </svg>
            <p className="absolute bottom-14 text-sm uppercase tracking-[0.25em] text-primary-foreground">Step back</p>
          </div>
        )}
        {cam === "live" && (
          <p className="absolute inset-x-0 bottom-0 bg-primary/60 px-3 py-2 text-center text-[11px] uppercase tracking-[0.2em] text-primary-foreground">{hint}</p>
        )}
      </div>

      <button type="button" onClick={() => photo.mutate()} disabled={photo.isPending || cam !== "live" || !garment}
        className="mt-4 w-full bg-accent py-4 text-xs uppercase tracking-[0.2em] text-accent-foreground disabled:opacity-50">
        {photo.isPending ? "Making it photo-real…" : "Photo-real version"}
      </button>
      <p className="mt-2 text-center text-[11px] text-muted-foreground">The live view is a quick preview. The photo-real version uses AI for an accurate fit and takes up to a minute.</p>

      {(photo.isPending || photo.data || photo.error) && (
        <div className="mt-6">
          <div className="relative aspect-[2/3] overflow-hidden border border-border bg-muted">
            {photo.isPending ? (
              <p className="absolute inset-0 grid animate-pulse place-items-center p-4 text-center font-display italic">Dressing you…</p>
            ) : photo.data ? (
              <img src={photo.data} alt="You wearing the uploaded piece" className="h-full w-full object-cover" />
            ) : (
              <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-destructive">{photo.error?.message}</p>
            )}
          </div>
          {photo.data && !photo.isPending && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a href={photo.data} download="styled-live.jpg" className="bg-primary py-4 text-center text-xs uppercase tracking-[0.2em] text-primary-foreground">Save</a>
              <button type="button" onClick={() => photo.mutate()} className="border border-foreground py-4 text-xs uppercase tracking-[0.2em]">Retry</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
