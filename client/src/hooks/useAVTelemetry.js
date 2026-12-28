import { useEffect, useRef, useState } from "react";
import { mediaFailureMessage } from "./mediaFeedback";

export function useAVTelemetry() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const generation = useRef(0);
  const [permissionState, setPermissionState] = useState("idle");
  const [postureFeedback, setPostureFeedback] = useState("Camera is off.");

  function stopCamera() {
    generation.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setPermissionState("idle");
    setPostureFeedback("Camera is off.");
  }

  async function requestPermissions() {
    const current = ++generation.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermissionState("denied");
      setPostureFeedback("Camera requires localhost or HTTPS in a supported browser.");
      return;
    }
    setPermissionState("loading");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 360, facingMode: "user" }, audio: false,
      });
      if (generation.current !== current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setPermissionState("granted");
      setPostureFeedback("Loading local posture model…");
    } catch (err) {
      if (generation.current !== current) return;
      setPermissionState("denied");
      setPostureFeedback(mediaFailureMessage(err));
    }
  }

  useEffect(() => () => {
    generation.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (permissionState !== "granted") return;
    let cancelled = false, frame, model, last = 0;
    (async () => {
      try {
        const { PoseLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
        );
        model = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          },
          runningMode: "VIDEO",
        });
        if (cancelled) { model.close(); return; }
        function loop(now) {
          if (cancelled) return;
          const video = videoRef.current;
          try {
            if (video?.readyState >= 2 && now - last > 200) {
              last = now;
              const points = model.detectForVideo(video, now).landmarks?.[0];
              if (!points?.[0] || !points?.[11] || !points?.[12] ||
                  [points[0], points[11], points[12]].some((p) => (p.visibility ?? 1) < 0.5)) {
                setPostureFeedback("Face and shoulders are not clearly visible. Adjust the camera if comfortable.");
              } else {
                const centered = Math.abs(points[0].x - 0.5) < 0.2;
                const tilted = Math.abs(points[11].y - points[12].y) > 0.06;
                setPostureFeedback(!centered ? "Try centering your head in the frame." :
                  tilted ? "Your shoulders appear tilted. Adjust comfortably if useful." :
                  "Head appears centered and shoulders roughly level. Screen gaze is not measured.");
              }
            }
            frame = requestAnimationFrame(loop);
          } catch {
            setPostureFeedback("Posture analysis unavailable. Camera preview remains on.");
          }
        }
        frame = requestAnimationFrame(loop);
      } catch {
        if (!cancelled) setPostureFeedback("Posture model unavailable. Camera preview remains on.");
      }
    })();
    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      model?.close?.();
    };
  }, [permissionState]);

  return { videoRef, permissionState, requestPermissions, stopCamera, postureFeedback };
}
