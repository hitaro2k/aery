"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, Camera, Menu } from "lucide-react";

type GuideScreenProps = {
  onBack: () => void;
};

export function GuideScreen({ onBack }: GuideScreenProps) {
  const cycleStyle = { "--aery-cycle": "6s" } as CSSProperties;
  const videoRef = useRef<HTMLVideoElement>(null);

  function syncVideoToSixSeconds() {
    const video = videoRef.current;
    if (!video?.duration || Number.isNaN(video.duration)) return;
    video.playbackRate = Math.max(0.25, Math.min(4, video.duration / 6));
  }

  return (
    <section className="relative min-h-dvh overflow-hidden bg-[#030303] text-white" style={cycleStyle}>
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(93,165,255,0.18),transparent_34%),radial-gradient(circle_at_18%_70%,rgba(255,255,255,0.08),transparent_28%),linear-gradient(180deg,#040507,#0a0d12_46%,#030303)]" />
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#030303] via-[#030303]/86 to-transparent" />
      </div>

      <header className="relative z-30 mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-5 sm:px-8">
        <div className="flex items-center gap-2">
          <img src="/aery_logo.png" alt="Aery" className="size-8 object-contain" />
          <span className="text-base font-semibold tracking-[-0.03em] text-white/90">Aery</span>
        </div>
        <button
          aria-label="Меню"
          className="grid size-10 place-items-center rounded-full border border-white/10 bg-white/[0.055] text-white/70 backdrop-blur-2xl transition hover:bg-white/[0.12] hover:text-white"
        >
          <Menu size={19} />
        </button>
      </header>

      <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-60px)] max-w-6xl flex-col px-5 pb-10 pt-10 sm:px-8 sm:pt-14 lg:grid lg:grid-cols-[0.88fr_1.12fr] lg:items-center lg:gap-14 lg:pb-16 lg:pt-10">
        <section className="mx-auto max-w-[420px] text-center lg:mx-0 lg:max-w-xl lg:text-left">
          <h1 className="text-[50px] font-semibold leading-[0.88] tracking-[-0.055em] min-[380px]:text-[56px] sm:text-7xl lg:text-8xl">
            Твой fit
            <br />
            начинается
            <br />
            с одной вещи.
          </h1>

          <p className="mx-auto mt-5 max-w-[350px] text-[15px] font-semibold leading-6 text-white/62 sm:max-w-md sm:text-lg sm:leading-8 lg:mx-0">
            Aery превращает фото одежды в готовый образ: подбирает сочетания,
            примеряет на аватаре и запоминает вещи в твоём гардеробе.
          </p>

          <div className="mt-7 flex flex-col items-center gap-3 lg:items-start">
            <button
              onClick={onBack}
              className="inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-white px-8 text-sm font-black text-black shadow-[0_22px_70px_rgba(255,255,255,0.14)] transition hover:-translate-y-0.5 active:translate-y-0"
            >
              <Camera size={18} />
              Сфоткать вещь
            </button>
            <button
              onClick={onBack}
              className="inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white/58 transition hover:text-white"
            >
              Получить доступ
              <ArrowRight size={15} />
            </button>
          </div>
        </section>

        <section className="relative mx-auto mt-9 min-h-[470px] w-full max-w-[390px] sm:mt-12 lg:mt-0 lg:min-h-[680px] lg:max-w-none">
          <div className="absolute inset-x-4 top-1/2 h-[410px] -translate-y-1/2 rounded-[42px] border border-white/10 bg-white/[0.045] shadow-[0_38px_120px_rgba(0,0,0,0.52)] backdrop-blur-xl lg:inset-x-0 lg:h-[520px] lg:rounded-[54px]" />

          <div className="absolute left-1/2 top-1/2 h-[470px] w-[min(100%,340px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[36px] border border-white/10 bg-[#050607] shadow-[0_28px_90px_rgba(0,0,0,0.42)] min-[380px]:h-[500px] min-[380px]:w-[360px] lg:h-[620px] lg:w-[390px] lg:rounded-[42px]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(255,255,255,0.08),transparent_34%),linear-gradient(180deg,#0d1013,#050607_54%,#030303)]" />
            <div className="absolute inset-x-0 top-0 z-10 flex h-12 items-center justify-end border-b border-white/[0.08] bg-black/42 px-4 backdrop-blur-xl">
              <span className="grid size-8 place-items-center rounded-full border border-white/10 bg-white/[0.08] backdrop-blur">
                <img src="/aery_logo.png" alt="Aery" className="size-5 object-contain" />
              </span>
            </div>

            <div className="absolute inset-x-0 bottom-0 top-12 overflow-hidden">
              <video
                ref={videoRef}
                src="/videoAery.mp4"
                className="absolute inset-0 size-full object-contain"
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                poster="/look-hero-sprite.png"
                onLoadedMetadata={syncVideoToSixSeconds}
                onCanPlay={(event) => {
                  void event.currentTarget.play();
                }}
              />

              <FlyingItem className="left-[7%] top-[32%] aery-video-card-tee" label="Item" title="Aery tee">
                <img src="/t-shirt-cutout.png" alt="Aery tee" className="h-[88px] w-[116px] object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.5)]" />
              </FlyingItem>

              <FlyingItem className="right-[8%] top-[48%] aery-video-card-pants" label="Bottoms" title="Wide pants">
                <img src="/aery-pants-photo-cutout.png" alt="Wide black pants" className="h-[116px] w-[88px] object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.5)]" />
              </FlyingItem>

              <FlyingItem className="right-[10%] top-[11%] aery-video-card-cap" label="Accessory" title="Aery cap">
                <img src="/aery-cap-photo-cutout.png" alt="Aery black cap" className="h-[72px] w-[116px] object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.5)]" />
              </FlyingItem>
            </div>

          </div>
        </section>
      </div>
    </section>
  );
}

function FlyingItem({
  className,
  label,
  title,
  children,
}: {
  className: string;
  label: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={`absolute z-20 flex w-[118px] flex-col items-center text-white ${className}`}>
      <div className="grid min-h-[84px] w-[118px] place-items-center">
        {children}
      </div>
      <div className="-mt-2 max-w-[104px] rounded-full border border-white/[0.08] bg-black/28 px-3 py-1.5 text-center shadow-[0_10px_28px_rgba(0,0,0,0.16)] backdrop-blur-sm">
        <p className="text-[8px] font-black uppercase tracking-[0.13em] text-white/30">{label}</p>
        <p className="truncate text-[11px] font-black tracking-[-0.02em] text-white">{title}</p>
      </div>
    </div>
  );
}
