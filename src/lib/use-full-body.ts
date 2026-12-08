import { useEffect, useState, type RefObject } from "react";

type Lm = { x: number; y: number; visibility?: number };
// Head, shoulders, hips, knees, ankles (MediaPipe pose indices).
const KEY = [0, 11, 12, 23, 24, 25, 26, 27, 28];

/** True when the camera sees the whole body, head to ankles, inside the frame. */
export function isFullBody(lm: Lm[] | undefined): boolean {
  if (!lm) return false;
  return KEY.every((i) => {
    const p = lm[i];
    return !!p && (p.visibility ?? 1) > 0.6 && p.x > 0.02 && p.x < 0.98 && p.y > 0.01 && p.y < 0.99;
  });
}

/** Tracks the camera and reports whether a full body has been steadily in view (~1s). */
export function useFullBody(video: RefObject<HTMLVideoElement | null>, active: boolean) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!active) { setFull(false); return; }
    let stop = false, raf = 0, streak = 0;
    let lmk: { detectForVideo: (v: HTMLVideoElement, t: number) => { landmarks: Lm[][] }; close: () => void } | null = null;
    (async () => {
      try {
        const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
        const fs = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm");
        lmk = await PoseLandmarker.createFromOptions(fs, {
          baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task", delegate: "GPU" },
          runningMode: "VIDEO", numPoses: 1,
        });
        if (stop) return lmk.close();
      } catch (e) { console.error("pose tracking failed", e); return; }
      let last = 0;
      const loop = (t: number) => {
        if (stop) return;
        const v = video.current;
        if (lmk && v && v.readyState >= 2 && t - last > 100) {
          last = t;
          const ok = isFullBody(lmk.detectForVideo(v, performance.now()).landmarks[0]);
          streak = ok ? streak + 1 : 0;
          setFull(streak >= 8);
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    })();
    return () => { stop = true; cancelAnimationFrame(raf); lmk?.close(); };
  }, [active, video]);
  return full;
}
