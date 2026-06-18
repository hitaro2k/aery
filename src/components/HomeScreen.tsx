"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { BookOpen, Camera, Images, LockKeyhole } from "lucide-react";

type HomeScreenProps = {
  isLoggedIn: boolean;
  onOpenGuide: () => void;
  onOpenProfile: () => void;
  onCaptureItem: (frontImageUrl: string, backImageUrl: string | null) => void;
  uploadedItem: string | null;
};

export function HomeScreen({
  onOpenGuide,
  onCaptureItem,
}: HomeScreenProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [captureStep, setCaptureStep] = useState<"front" | "back">("front");
  const [frontCapture, setFrontCapture] = useState<string | null>(null);
  const previewItem = "/t-shirt-cutout.png";

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function handleGalleryClick() {
    fileInputRef.current?.click();
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onCaptureItem(reader.result, null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function requestCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Камера недоступна в этом браузере");
      return;
    }

    setCameraError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { exact: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 1920 },
        },
        audio: false,
      });
      connectStream(stream);
    } catch {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "environment",
            width: { ideal: 1280 },
            height: { ideal: 1920 },
          },
          audio: false,
        });
        connectStream(stream);
      } catch {
        setCameraError("Разреши доступ к камере, чтобы сфоткать вещь");
      }
    }
  }

  function connectStream(stream: MediaStream) {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = stream;

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play();
    }

    setIsCameraReady(true);
  }

  function captureCameraFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return null;

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.92);
  }

  async function handleShutterClick() {
    if (!isCameraReady) {
      await requestCamera();
      return;
    }

    const imageUrl = captureCameraFrame();
    if (!imageUrl) {
      setCameraError("Не получилось сделать снимок");
      return;
    }

    if (captureStep === "front") {
      setFrontCapture(imageUrl);
      setCaptureStep("back");
      return;
    }

    onCaptureItem(frontCapture ?? imageUrl, imageUrl);
  }

  return (
    <section className="relative flex min-h-dvh flex-col overflow-hidden bg-[#030303] px-5 pb-8 pt-5 md:min-h-full">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(255,255,255,0.16),transparent_24%),radial-gradient(circle_at_18%_22%,rgba(132,121,104,0.14),transparent_28%),linear-gradient(180deg,#060606_0%,#11100e_46%,#030303_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black via-black/80 to-transparent" />
      </div>

      <div className="relative z-20 flex items-center justify-between rounded-[26px] border border-white/12 bg-black/24 px-3 py-2 shadow-[0_18px_60px_rgba(0,0,0,0.32)] backdrop-blur-2xl">
        <div className="flex items-center gap-2">
          <div className="grid size-10 place-items-center rounded-[18px] bg-white/[0.08]">
            <img src="/aery_logo.png" alt="Aery logo" className="size-8 object-contain" />
          </div>
          <span className="text-sm font-semibold tracking-wide text-white/88">Aery</span>
        </div>
        <button
          onClick={onOpenGuide}
          aria-label="Гайд"
          className="grid size-10 place-items-center rounded-full border border-white/[0.08] bg-white/[0.035] text-white/42 transition hover:bg-white/[0.08] hover:text-white/70"
        >
          <BookOpen size={15} />
        </button>
      </div>

      <div className="relative z-10 flex flex-1 items-start justify-center pb-3 pt-8">
        <div className="relative h-[min(61dvh,560px)] w-[calc(100vw-28px)] max-w-[390px]">
          <div className="absolute inset-0 animate-[aerySlotPulse_3.2s_ease-in-out_infinite] overflow-hidden rounded-[34px] border border-cyan-100/30 bg-black/18 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04),0_0_34px_rgba(132,210,255,0.08)]">
            <video
              ref={videoRef}
              className={`absolute inset-0 size-full object-cover transition duration-500 ${isCameraReady ? "opacity-100" : "opacity-0"}`}
              muted
              playsInline
              autoPlay
            />
            <div className="pointer-events-none absolute inset-0 z-20 rounded-[34px] bg-[linear-gradient(180deg,rgba(255,255,255,0.08),transparent_18%,transparent_78%,rgba(0,0,0,0.22))]" />
            <div className="pointer-events-none absolute inset-4 z-30 rounded-[28px] border border-cyan-100/30 shadow-[inset_0_0_30px_rgba(190,235,255,0.08)]" />
            {isCameraReady ? (
              <div className="pointer-events-none absolute inset-x-6 top-1/2 z-30 h-px animate-[aeryScan_2.5s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-cyan-100 to-transparent shadow-[0_0_24px_rgba(190,235,255,0.64)]" />
            ) : null}
            {isCameraReady ? (
              <div className="absolute inset-x-4 top-4 z-30 rounded-full border border-white/10 bg-black/36 px-4 py-2 text-center text-xs font-semibold text-white/76 backdrop-blur-xl">
                {captureStep === "front" ? "Передняя часть вещи" : "Задняя часть вещи"}
              </div>
            ) : null}
          </div>

          {!isCameraReady ? (
          <div className="absolute inset-8 flex items-center justify-center">
            <div className="relative flex w-[86%] animate-[aeryFloat_5s_ease-in-out_infinite] flex-col items-center">
              <div className="absolute inset-8 rounded-full bg-white/10 blur-3xl" />
              <img
                src={previewItem}
                alt="Aery футболка"
                className="relative z-10 w-full animate-[aeryCloth_6s_ease-in-out_infinite] object-contain drop-shadow-[0_28px_42px_rgba(0,0,0,0.64)]"
              />
              <div className="pointer-events-none absolute inset-x-10 top-1/2 z-20 h-px animate-[aeryScan_2.5s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_24px_rgba(255,255,255,0.58)]" />
              <div className="pointer-events-none absolute inset-0 z-20 rounded-[34px] bg-[linear-gradient(110deg,transparent_0%,rgba(255,255,255,0.09)_42%,transparent_58%)] opacity-50 animate-[aeryWave_4.2s_ease-in-out_infinite]" />
            </div>
          </div>
          ) : null}

          {!isCameraReady ? (
            <button
              onClick={requestCamera}
              className="absolute left-1/2 top-1/2 z-30 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 rounded-[26px] border border-white/12 bg-black/42 px-5 py-4 text-white shadow-[0_18px_60px_rgba(0,0,0,0.38)] backdrop-blur-2xl transition hover:bg-black/58 active:scale-95"
            >
              <span className="grid size-12 place-items-center rounded-full bg-white text-black">
                <LockKeyhole size={20} />
              </span>
              <span className="text-xs font-semibold text-white/82">Открыть камеру</span>
            </button>
          ) : null}

          {captureStep === "back" && frontCapture ? (
            <div className="absolute bottom-10 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/12 bg-black/40 p-2 pr-3 backdrop-blur-xl">
              <img src={frontCapture} alt="Передняя часть" className="size-10 rounded-xl object-cover" />
              <span className="max-w-[150px] text-[11px] font-semibold leading-4 text-white/70">Теперь сфоткай заднюю сторону</span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="relative z-20 grid grid-cols-[1fr_auto_1fr] items-center">
        <div className="flex justify-end pr-5">
          <button
            onClick={handleGalleryClick}
            aria-label="Загрузить фото из галереи"
            className="grid size-14 place-items-center rounded-[22px] border border-white/12 bg-white/[0.075] text-white/76 shadow-[0_18px_50px_rgba(0,0,0,0.38)] backdrop-blur-2xl transition duration-300 hover:scale-[1.05] hover:bg-white/[0.13] hover:text-white active:scale-95"
          >
            <Images size={22} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
        <button
          onClick={handleShutterClick}
          aria-label="Сфоткать вещь"
          className="group grid size-24 animate-[aeryShutterSignal_3.4s_ease-in-out_infinite] place-items-center rounded-full border border-white/18 bg-white/[0.08] shadow-[0_24px_70px_rgba(0,0,0,0.48)] backdrop-blur-2xl transition duration-300 hover:scale-[1.04] hover:bg-white/[0.13] active:scale-95"
        >
          <span className="grid size-19 place-items-center rounded-full border-[5px] border-white bg-white/10 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.22)]">
            <Camera size={22} className="text-white/78 opacity-0 transition duration-300 group-hover:opacity-100" />
          </span>
        </button>
        <div />
      </div>
      <p className="relative z-20 mt-4 text-center text-xs text-white/46">
        {isCameraReady
          ? captureStep === "front"
            ? "Наведи камеру на переднюю часть вещи"
            : "Теперь сфоткай заднюю часть вещи"
          : "Загрузите или сфоткайте вашу вещь"}
      </p>
      <p className="relative z-20 mt-1 text-center text-[11px] font-semibold text-white/62">
        Первый образ — бесплатно
      </p>
    </section>
  );
}
