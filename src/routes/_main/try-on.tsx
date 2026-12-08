import { createFileRoute, useNavigate, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { cameraError, openCamera } from "@/lib/camera";
import { useCallback, useEffect, useRef, useState } from "react";
import { wardrobeQuery } from "@/lib/wardrobe-query";
import { suggestOutfits } from "@/lib/outfits";
import { tryOnOutfit } from "@/lib/wardrobe.functions";
import { getDeviceKey } from "@/lib/device-key";
import { useFullBody } from "@/lib/use-full-body";

const POSES = [
  { name: "The Column", tip: "Stand tall, feet hip-width, arms relaxed by your sides." },
  { name: "The A-Line", tip: "Arms slightly away from your body so the sleeves read clearly." },
  { name: "The Step Back", tip: "Move back until head to toes fit in the frame, about 2–3 m." },
  { name: "The Face-Forward", tip: "Square your shoulders to the camera, chin level, good light in front." },
];

export const Route = createFileRoute("/_main/try-on")({
  validateSearch: (s: Record<string, unknown>): { look?: number } => {
    const n = Number(s["look"]);
    return Number.isFinite(n) ? { look: n } : {};
  },
  head: () => ({
    meta: [
      { title: "Try-on — Styled" },
      { name: "description", content: "See yourself wearing a suggested look." },
      { property: "og:title", content: "Try-on — Styled" },
      { property: "og:description", content: "See yourself wearing a suggested look." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(wardrobeQuery),
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p className="p-6 text-sm text-destructive">{error instanceof Error ? error.message : "Something went wrong"}</p>
  ),
  notFoundComponent: () => <p className="p-6">Not found.</p>,
  component: TryOnPage,
});

type CamState = "idle" | "asking" | "live" | "denied" | "busy" | "unavailable";

const COUNTDOWN_FROM = 5;
const RING = 2 * Math.PI * 45;

function TryOnPage() {
  const { data: items } = useSuspenseQuery(wardrobeQuery);
  const { look } = Route.useSearch();
  const navigate = useNavigate({ from: "/try-on" });
  const looks = suggestOutfits(items);
  const idx = Math.min(Math.max(look ?? 0, 0), 2);
  const outfit = looks[idx];
  const video = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState<CamState>("idle");
  const [countdown, setCountdown] = useState<number | null>(null);
  const tryOn = useServerFn(tryOnOutfit);
  const fullBody = useFullBody(video, cam === "live");

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setCam("unavailable");
    setCam("asking");
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const s = await openCamera(video.current, undefined);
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
    setCountdown(null);
    setCam("idle");
  }, []);

  useEffect(() => {
    // Start right away only if permission was already granted; otherwise wait for a tap.
    navigator.permissions
      ?.query({ name: "camera" as PermissionName })
      .then((p) => {
        if (p.state === "granted") void startCamera();
        else if (p.state === "denied") setCam("denied");
      })
      .catch(() => {});
    return () => streamRef.current?.getTracks().forEach((t) => t.stop());
  }, [startCamera]);

  const gen = useMutation({
    mutationFn: async () => {
      const v = video.current;
      if (!v || cam !== "live" || !outfit) throw new Error("Turn on your camera first.");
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
      outfit.items.forEach((it) => fd.append("itemId", it.id));
      const res = await tryOn({ data: fd });
      if ("error" in res) throw new Error(res.error);
      return res.image;
    },
  });

  const mutateRef = useRef<() => void>(() => {});
  mutateRef.current = () => gen.mutate();

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      mutateRef.current();
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const startCountdown = () => {
    if (cam !== "live" || !outfit || outfit.items.length === 0) return;
    gen.reset();
    setCountdown(COUNTDOWN_FROM);
  };

  const autoRef = useRef(false);
  useEffect(() => {
    if (!fullBody) { autoRef.current = false; return; }
    if (autoRef.current || countdown !== null || gen.isPending || gen.data) return;
    autoRef.current = true;
    startCountdown();
  });

  const camMessage: Partial<Record<CamState, string>> = {
    denied: "Camera access is blocked. To try looks on, allow the camera for this site in your browser settings, then tap below.",
    busy: "Your camera is being used by another app or tab. Close it, then try again.",
    unavailable: "We couldn't find a camera on this device.",
  };

  return (
    <section className="px-5 pt-8">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">The Fitting Room</p>
      <h1 className="mt-2 text-5xl">Try-on</h1>

      <div role="tablist" aria-label="Choose a look" className="mt-6 grid grid-cols-3 border border-foreground">
        {looks.map((l, i) => (
          <button
            key={l.title}
            role="tab"
            aria-selected={i === idx}
            type="button"
            onClick={() => { gen.reset(); setCountdown(null); navigate({ to: ".", search: { look: i } }); }}
            className={`px-2 py-3 text-[11px] uppercase tracking-[0.15em] ${i === idx ? "bg-primary text-primary-foreground" : ""}`}
          >
            0{i + 1} {l.title.replace("The ", "")}
          </button>
        ))}
      </div>

      {outfit && (
        <div className="mt-4">
          <p className="font-display italic text-muted-foreground">{outfit.reason}</p>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {outfit.items.map((it) => (
              <img key={it.id} src={it.imageUrl} alt={`${it.colour} ${it.category}`} className="aspect-[3/4] w-full bg-muted object-cover" />
            ))}
          </div>
          {outfit.items.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Add pieces to your wardrobe to build this look.</p>}
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <figure>
          <div className="relative aspect-[3/4] overflow-hidden bg-primary">
            <video ref={video} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
            {cam !== "live" && (
              <div className="absolute inset-0 grid place-items-center p-4 text-center text-primary-foreground">
                <div>
                  <p className="font-display text-lg">{camMessage[cam] ?? "See yourself in the fitting room."}</p>
                  {cam !== "unavailable" && (
                    <button type="button" onClick={startCamera} disabled={cam === "asking"}
                      className="mt-4 border border-primary-foreground px-4 py-2 text-[11px] uppercase tracking-[0.2em]">
                      {cam === "asking" ? "Waiting…" : cam === "denied" ? "Try again" : "Turn on camera"}
                    </button>
                  )}
                </div>
              </div>
            )}
            {cam === "live" && countdown === null && (
              <button type="button" onClick={stopCamera}
                className="absolute right-2 top-2 border border-primary-foreground bg-primary/60 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-primary-foreground">
                Stop camera
              </button>
            )}
            {cam === "live" && countdown === null && !gen.isPending && !gen.data && (
              <p className="absolute inset-x-2 bottom-2 bg-primary/60 px-2 py-1 text-center text-[10px] uppercase tracking-[0.2em] text-primary-foreground">
                {fullBody ? "Perfect — hold that pose" : "Step back · show head to toe"}
              </p>
            )}
            {countdown !== null && (
              <div className="absolute inset-0 grid place-items-center bg-primary/45">
                <div className="flex flex-col items-center gap-3">
                  <div className="relative h-32 w-32">
                    <svg viewBox="0 0 100 100" className="h-32 w-32 -rotate-90 text-primary-foreground">
                      <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.5" />
                      <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                        strokeDasharray={RING} strokeDashoffset={RING * (1 - countdown / COUNTDOWN_FROM)} />
                    </svg>
                    <span className="absolute inset-0 grid place-items-center font-display text-5xl text-primary-foreground">
                      {countdown}
                    </span>
                  </div>
                  <p className="font-display text-xl italic text-primary-foreground">Your try-on is on the way</p>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-primary-foreground">Hold still, darling</p>
                </div>
              </div>
            )}
          </div>
          <figcaption className="mt-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Live</figcaption>
        </figure>
        <figure>
          <div className="relative aspect-[3/4] overflow-hidden border border-border bg-muted">
            {gen.isPending ? (
              <div className="absolute inset-0 grid animate-pulse place-items-center p-4 text-center">
                <p className="font-display italic">Dressing you… this can take up to a minute.</p>
              </div>
            ) : gen.data ? (
              <img src={gen.data} alt="You wearing the selected outfit" className="h-full w-full object-cover" />
            ) : (
              <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-muted-foreground">
                {gen.error ? gen.error.message : "Your look appears here."}
              </p>
            )}
          </div>
          <figcaption className="mt-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Styled</figcaption>
        </figure>
      </div>

      <div className="mt-4 grid gap-2">
        {gen.data && !gen.isPending ? (
          <div className="grid grid-cols-2 gap-2">
            <a href={gen.data} download={`styled-look-${idx + 1}.jpg`}
              className="bg-primary py-4 text-center text-xs uppercase tracking-[0.2em] text-primary-foreground">Save</a>
            <button type="button" onClick={() => (countdown !== null ? setCountdown(null) : startCountdown())}
              disabled={cam !== "live"}
              className="border border-foreground py-4 text-xs uppercase tracking-[0.2em]">
              {countdown !== null ? "Cancel" : "Retry"}
            </button>
          </div>
        ) : (
          <button type="button"
            onClick={() => (countdown !== null ? setCountdown(null) : startCountdown())}
            disabled={gen.isPending || cam !== "live" || !outfit || outfit.items.length === 0}
            className="w-full bg-accent py-4 text-xs uppercase tracking-[0.2em] text-accent-foreground disabled:opacity-50">
            {gen.isPending ? "Generating…" : countdown !== null ? "Cancel" : gen.error ? "Retry" : "Try it on"}
          </button>
        )}
        {countdown !== null && (
          <p className="text-center text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            Photo taken in {countdown}s
          </p>
        )}
      </div>

      <aside className="mt-8 border-t border-foreground pt-5">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Stylist's notes</p>
        <h2 className="mt-1 text-2xl">Strike a pose</h2>
        <p className="mt-1 text-sm text-muted-foreground">Once we can see you head to toe, your try-on starts on its own.</p>
        <ol className="mt-4 grid gap-3">
          {POSES.map((p, i) => (
            <li key={p.name} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
              <span className="font-display text-2xl italic text-muted-foreground">0{i + 1}</span>
              <div className="min-w-0"><p className="font-display text-lg">{p.name}</p><p className="text-sm text-muted-foreground">{p.tip}</p></div>
            </li>
          ))}
        </ol>
      </aside>
    </section>
  );
}
