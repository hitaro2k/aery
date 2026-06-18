"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FilesetResolver, GestureRecognizer } from "@mediapipe/tasks-vision";
import { Camera, ChevronLeft, UserRound } from "lucide-react";
import { AvatarBuilder3D } from "@/components/AvatarBuilder3D";
import { PrimaryButton } from "@/components/PrimaryButton";

type SelfieScreenProps = {
  onCapture: (avatar?: AvatarOption) => void;
  onChooseAvatar: (avatar: AvatarOption) => void;
  selectedAvatar: AvatarOption;
};

export type AvatarOption = {
  name: string;
  src: string;
  references?: string[];
  profile?: Record<string, number>;
};

type CaptureStep = {
  id: "face" | "waist" | "full" | "back";
  title: string;
  hint: string;
  frame: "face" | "waist" | "full";
  timed: boolean;
};

const captureSteps: CaptureStep[] = [
  {
    id: "face",
    title: "Лицо",
    hint: "Сними лицо крупно: волосы, наушники и черты должны быть видны.",
    frame: "face",
    timed: false,
  },
  {
    id: "waist",
    title: "По пояс",
    hint: "Поставь телефон, отойди и попади корпусом в рамку.",
    frame: "waist",
    timed: true,
  },
  {
    id: "full",
    title: "Полный рост",
    hint: "Отойди дальше: Aery должен увидеть тело до ног.",
    frame: "full",
    timed: true,
  },
  {
    id: "back",
    title: "Со спины",
    hint: "Запусти таймер, повернись спиной и стой ровно.",
    frame: "full",
    timed: true,
  },
];

export function SelfieScreen({ onCapture, onChooseAvatar }: SelfieScreenProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const countdownRef = useRef<number | null>(null);
  const gestureRecognizerRef = useRef<GestureRecognizer | null>(null);
  const gestureLoopRef = useRef<number | null>(null);
  const gestureStartedTimerRef = useRef(false);
  const gestureHoldStartedAtRef = useRef<number | null>(null);
  const lastGestureVideoTimeRef = useRef(-1);
  const [mode, setMode] = useState<"selfie" | "camera" | "avatar">("selfie");
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [captures, setCaptures] = useState<Partial<Record<CaptureStep["id"], string>>>({});
  const [countdown, setCountdown] = useState<number | null>(null);
  const [gestureStatus, setGestureStatus] = useState("Покажи ладонь “5”");

  const currentStep = captureSteps[stepIndex];
  const progressText = `${Math.min(stepIndex + 1, captureSteps.length)} / ${captureSteps.length}`;
  const cameraFrameHeight =
    currentStep.frame === "face" ? "h-[min(56dvh,500px)]" : "h-[min(62dvh,560px)]";

  const primaryCameraLabel = useMemo(() => {
    if (!cameraReady) return "Разрешить камеру";
    if (countdown !== null) return `${countdown}`;
    if (currentStep.timed) return "Сфоткать вручную";
    return "Сфоткаться";
  }, [cameraReady, countdown, currentStep.timed]);

  useEffect(() => {
    return () => {
      stopCountdown();
      stopGestureLoop();
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (mode !== "camera" || !cameraReady || !currentStep.timed || countdown !== null) {
      stopGestureLoop();
      return;
    }

    let cancelled = false;
    gestureStartedTimerRef.current = false;
    gestureHoldStartedAtRef.current = null;
    lastGestureVideoTimeRef.current = -1;
    setGestureStatus("Покажи ладонь “5”");

    void ensureGestureRecognizer()
      .then((recognizer) => {
        if (cancelled) return;

        const loop = () => {
          if (cancelled || countdownRef.current !== null) return;

          const video = videoRef.current;
          if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
            if (lastGestureVideoTimeRef.current !== video.currentTime) {
              lastGestureVideoTimeRef.current = video.currentTime;
              const result = recognizer.recognizeForVideo(video, performance.now());
              const bestGesture = result.gestures?.[0]?.[0];
              const hasOpenHand = isOpenPalmGesture(bestGesture) || hasFiveFingerLandmarks(result.landmarks?.[0]);

              if (hasOpenHand) {
                const now = performance.now();
                gestureHoldStartedAtRef.current ??= now;
                const holdMs = now - gestureHoldStartedAtRef.current;
                setGestureStatus(holdMs > 650 ? "Вижу 5 — запускаю таймер" : "Вижу 5 — держи ладонь");

                if (holdMs > 650 && !gestureStartedTimerRef.current) {
                  gestureStartedTimerRef.current = true;
                  window.setTimeout(() => {
                    if (!cancelled && countdownRef.current === null) {
                      startTimerCapture();
                    }
                  }, 80);
                  return;
                }
              } else {
                gestureHoldStartedAtRef.current = null;
                setGestureStatus(result.landmarks?.length ? "Раскрой все пальцы" : "Покажи ладонь “5”");
              }
            }
          }

          gestureLoopRef.current = window.requestAnimationFrame(loop);
        };

        loop();
      })
      .catch(() => {
        if (!cancelled) {
          setGestureStatus("Жест не запустился — нажми кнопку");
        }
      });

    return () => {
      cancelled = true;
      stopGestureLoop();
    };
  }, [cameraReady, countdown, currentStep.id, currentStep.timed, mode]);

  async function ensureGestureRecognizer() {
    if (gestureRecognizerRef.current) {
      return gestureRecognizerRef.current;
    }

    const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
    const recognizer = await GestureRecognizer.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: "/mediapipe/gesture_recognizer.task",
      },
      runningMode: "VIDEO",
      numHands: 1,
    });

    gestureRecognizerRef.current = recognizer;
    return recognizer;
  }

  function isOpenPalmGesture(gesture?: { categoryName?: string; score?: number }) {
    const name = gesture?.categoryName?.toLowerCase().replace(/[\s-]/g, "_");
    return name === "open_palm" && (gesture?.score ?? 0) > 0.55;
  }

  function hasFiveFingerLandmarks(landmarks?: Array<{ x: number; y: number }>) {
    if (!landmarks || landmarks.length < 21) return false;

    const fingerPairs = [
      [8, 6],
      [12, 10],
      [16, 14],
      [20, 18],
    ];
    const raisedFingers = fingerPairs.filter(([tip, pip]) => landmarks[tip].y < landmarks[pip].y - 0.035).length;
    const palmWidth = Math.abs(landmarks[5].x - landmarks[17].x);
    const thumbSpread = Math.abs(landmarks[4].x - landmarks[9].x);
    const thumbPastPalmEdge =
      landmarks[4].x < Math.min(landmarks[5].x, landmarks[17].x) - palmWidth * 0.18 ||
      landmarks[4].x > Math.max(landmarks[5].x, landmarks[17].x) + palmWidth * 0.18;

    const thumbOpen =
      thumbSpread > palmWidth * 0.74 &&
      thumbPastPalmEdge &&
      Math.abs(landmarks[4].x - landmarks[8].x) > palmWidth * 0.62;

    return raisedFingers === 4 && thumbOpen;
  }

  function stopGestureLoop() {
    if (gestureLoopRef.current) {
      window.cancelAnimationFrame(gestureLoopRef.current);
      gestureLoopRef.current = null;
    }
    gestureStartedTimerRef.current = false;
    gestureHoldStartedAtRef.current = null;
  }

  function stopCountdown() {
    if (countdownRef.current) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    setCountdown(null);
  }

  async function openSelfieCamera() {
    setMode("camera");
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Камера недоступна в этом браузере");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1080 },
          height: { ideal: 1920 },
        },
        audio: false,
      });

      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraReady(true);
    } catch {
      setCameraError("Разреши доступ к фронтальной камере, чтобы сделать селфи");
    }
  }

  function stopCamera() {
    stopGestureLoop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraReady(false);
  }

  function captureFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return null;

    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL("image/jpeg", 0.92);
  }

  function finishIdentity(nextCaptures: Partial<Record<CaptureStep["id"], string>>) {
    stopCamera();
    const references = captureSteps
      .map((step) => nextCaptures[step.id])
      .filter((src): src is string => Boolean(src));

    onCapture({
      name: "Identity",
      src: nextCaptures.full ?? nextCaptures.waist ?? nextCaptures.face ?? references[0],
      references,
    });
  }

  function captureCurrentStep() {
    stopCountdown();

    const image = captureFrame();
    if (!image) {
      setCameraError("Не получилось сделать снимок");
      return;
    }

    const nextCaptures = { ...captures, [currentStep.id]: image };
    setCaptures(nextCaptures);

    if (stepIndex >= captureSteps.length - 1) {
      finishIdentity(nextCaptures);
      return;
    }

    setStepIndex((index) => index + 1);
  }

  function startTimerCapture() {
    if (!cameraReady) {
      void openSelfieCamera();
      return;
    }

    if (!currentStep.timed) {
      captureCurrentStep();
      return;
    }

    stopCountdown();
    setCountdown(5);

    let value = 5;
    countdownRef.current = window.setInterval(() => {
      value -= 1;
      if (value <= 0) {
        stopCountdown();
        captureCurrentStep();
        return;
      }
      setCountdown(value);
    }, 1000);
  }

  function resetCameraFlow() {
    stopCountdown();
    stopCamera();
    setMode("selfie");
    setStepIndex(0);
    setCaptures({});
    setCameraError(null);
  }

  if (mode === "avatar") {
    return (
      <section className="flex min-h-dvh flex-col px-5 py-5 md:min-h-full">
        <div className="mb-5 flex items-center justify-between">
          <button
            onClick={() => setMode("selfie")}
            className="flex size-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/72 backdrop-blur-xl transition hover:bg-white hover:text-black"
            aria-label="Назад"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="text-center">
            <p className="text-xs text-white/42">Aery avatar</p>
            <h1 className="text-lg font-semibold">Собери себя</h1>
          </div>
          <div className="size-11" />
        </div>

        <p className="mb-4 text-sm leading-6 text-white/54">
          Настрой тело без генераций: талия, бёдра, руки и ноги меняются сразу в 3D.
        </p>

        <AvatarBuilder3D onComplete={onChooseAvatar} />
      </section>
    );
  }

  if (mode === "camera") {
    return (
      <section className="relative flex min-h-dvh flex-col overflow-hidden bg-[#030303] px-5 pb-7 pt-5 md:min-h-full">
        <div className="mb-4 flex items-center justify-between">
          <button
            onClick={resetCameraFlow}
            className="flex size-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/72 backdrop-blur-xl transition hover:bg-white hover:text-black"
            aria-label="Назад"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="text-center">
            <p className="text-xs text-white/42">Identity scan</p>
            <h1 className="text-lg font-semibold">{currentStep.title}</h1>
          </div>
          <div className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-white/66">
            {progressText}
          </div>
        </div>

        <div className="relative flex flex-1 items-center justify-center">
          <div className={`relative ${cameraFrameHeight} w-full max-w-[390px] overflow-hidden rounded-[34px] border border-cyan-100/24 bg-white/[0.035] shadow-[0_24px_90px_rgba(0,0,0,0.48),0_0_36px_rgba(160,220,255,0.08)]`}>
            <video
              ref={videoRef}
              className={`absolute inset-0 size-full scale-x-[-1] object-cover transition duration-500 ${
                cameraReady ? "opacity-100" : "opacity-0"
              }`}
              muted
              playsInline
              autoPlay
            />

            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_16%,rgba(255,255,255,0.12),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.06),transparent_18%,rgba(0,0,0,0.32))]" />

            <div className="pointer-events-none absolute inset-x-0 bottom-0 top-0 flex items-center justify-center">
              {currentStep.frame === "face" ? (
                <svg
                  viewBox="0 0 260 360"
                  className="h-[72%] max-h-[470px] text-cyan-100/76 drop-shadow-[0_0_18px_rgba(190,235,255,0.18)]"
                  fill="none"
                  aria-hidden="true"
                >
                  <ellipse cx="130" cy="165" rx="78" ry="104" stroke="currentColor" strokeWidth="4" />
                  <path
                    d="M73 291c18-21 38-31 57-31s39 10 57 31"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="4"
                  />
                  <path
                    d="M74 105c11-46 34-69 56-69s45 23 56 69"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="3"
                    opacity="0.55"
                  />
                </svg>
              ) : null}

              {currentStep.frame === "waist" ? (
                <svg
                  viewBox="0 0 260 360"
                  className="h-[82%] max-h-[520px] text-cyan-100/74 drop-shadow-[0_0_18px_rgba(190,235,255,0.18)]"
                  fill="none"
                  aria-hidden="true"
                >
                  <ellipse cx="130" cy="58" rx="38" ry="46" stroke="currentColor" strokeWidth="3" />
                  <path
                    d="M77 131c18-23 88-23 106 0M82 132c-10 49-7 105 9 156h78c16-51 19-107 9-156"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="4"
                  />
                  <path
                    d="M78 141c-18 36-25 86-20 139M182 141c18 36 25 86 20 139"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="4"
                  />
                </svg>
              ) : null}

              {currentStep.frame === "full" ? (
                <svg
                  viewBox="0 0 260 520"
                  className="h-[86%] max-h-[560px] text-cyan-100/72 drop-shadow-[0_0_18px_rgba(190,235,255,0.18)]"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M130 42c34 0 54 22 54 56 0 33-20 58-54 58s-54-25-54-58c0-34 20-56 54-56Z"
                    stroke="currentColor"
                    strokeWidth="3"
                  />
                  <path
                    d="M72 176c-14 30-22 78-18 138M188 176c14 30 22 78 18 138M86 174c15 21 73 21 88 0M88 178c-10 56-9 104 3 150 14 18 64 18 78 0 12-46 13-94 3-150M97 328c-8 50-14 102-14 150M163 328c8 50 14 102 14 150M84 477h42M134 477h42"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="3"
                  />
                </svg>
              ) : null}
            </div>

            {countdown !== null ? (
              <div className="absolute inset-0 grid place-items-center bg-black/12">
                <div className="grid size-24 place-items-center rounded-full border border-white/18 bg-black/50 text-5xl font-semibold text-white backdrop-blur-xl">
                  {countdown}
                </div>
              </div>
            ) : null}

            <div className="pointer-events-none absolute inset-x-6 top-1/2 h-px animate-[aeryScan_2.5s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-cyan-100 to-transparent shadow-[0_0_24px_rgba(190,235,255,0.64)]" />

            <div className="absolute inset-x-4 top-4 rounded-full border border-white/10 bg-black/36 px-4 py-2 text-center text-xs font-semibold text-white/78 backdrop-blur-xl">
              {currentStep.hint}
            </div>

            {currentStep.timed && cameraReady && countdown === null ? (
              <div className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-full border border-cyan-100/20 bg-black/42 px-4 py-2 text-xs font-semibold text-cyan-50/82 shadow-[0_0_24px_rgba(190,235,255,0.12)] backdrop-blur-xl">
                {gestureStatus}
              </div>
            ) : null}

            {!cameraReady ? (
              <button
                onClick={openSelfieCamera}
                className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 rounded-[26px] border border-white/12 bg-black/44 px-5 py-4 text-white shadow-[0_18px_60px_rgba(0,0,0,0.38)] backdrop-blur-2xl transition active:scale-95"
              >
                <span className="grid size-12 place-items-center rounded-full bg-white text-black">
                  <Camera size={20} />
                </span>
                <span className="text-xs font-semibold text-white/82">Открыть фронтальную</span>
              </button>
            ) : null}
          </div>
        </div>

        {cameraError ? (
          <p className="mt-3 rounded-2xl border border-red-300/15 bg-red-400/10 px-4 py-3 text-center text-sm text-red-100/82">
            {cameraError}
          </p>
        ) : null}

        <div className="mt-3">
          {currentStep.timed && cameraReady ? (
            <button
              onClick={startTimerCapture}
              className="mx-auto flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.055] px-5 text-xs font-semibold text-white/54 backdrop-blur-xl transition hover:bg-white/10 hover:text-white active:scale-[0.98]"
            >
              <Camera size={15} />
              <span>{primaryCameraLabel}</span>
            </button>
          ) : (
            <PrimaryButton onClick={cameraReady ? startTimerCapture : openSelfieCamera}>
              <Camera size={20} />
              <span>{primaryCameraLabel}</span>
            </PrimaryButton>
          )}
          <p className="mt-3 text-center text-xs leading-5 text-white/46">
            Для дальних кадров поставь телефон и покажи открытую ладонь “5” в экран. Таймер стартует сам; кнопка остается как запасной вариант.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="flex min-h-dvh flex-col px-6 py-8 md:min-h-full">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="relative mb-9">
          <div className="absolute inset-0 rounded-full bg-white/12 blur-3xl" />
          <div className="relative grid size-28 place-items-center rounded-full border border-white/12 bg-white/[0.075] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl">
            <UserRound size={42} className="text-white/88" />
          </div>
        </div>

        <h1 className="text-4xl font-semibold tracking-tight">Это ты?</h1>
        <p className="mt-5 max-w-[330px] text-base leading-7 text-white/58">
          Сделай 4 кадра один раз: лицо, по пояс, полный рост и спину. Так Aery лучше сохранит лицо, волосы, тело и
          посадку одежды.
        </p>
      </div>

      <div className="w-full space-y-3 pb-4">
        <PrimaryButton onClick={openSelfieCamera}>
          <Camera size={20} />
          <span>Сделать identity scan</span>
        </PrimaryButton>
        <button
          onClick={() => setMode("avatar")}
          className="min-h-14 w-full rounded-[24px] border border-white/10 bg-white/[0.055] text-sm font-semibold text-white/68 backdrop-blur-xl transition duration-300 hover:bg-white/10 hover:text-white active:scale-[0.985]"
        >
          Создать 3D-аватара
        </button>
      </div>
    </section>
  );
}
