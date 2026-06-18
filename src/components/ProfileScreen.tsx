import { ChevronLeft, Shirt, Sparkles } from "lucide-react";

type ProfileScreenProps = {
  onBack: () => void;
  uploadedItem: string | null;
  wardrobeSaved: boolean;
};

export function ProfileScreen({ onBack, uploadedItem, wardrobeSaved }: ProfileScreenProps) {
  return (
    <section className="min-h-dvh px-5 pb-7 pt-5 md:min-h-full">
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex size-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/72 backdrop-blur-xl transition hover:bg-white hover:text-black"
          aria-label="Назад"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="text-center">
          <p className="text-xs text-white/42">Aery profile</p>
          <h1 className="text-lg font-semibold">Гардероб</h1>
        </div>
        <div className="size-11" />
      </div>

      <div className="rounded-[32px] border border-white/10 bg-white/[0.06] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.34)] backdrop-blur-2xl">
        <div className="flex items-center gap-4">
          <div className="grid size-16 place-items-center rounded-full border border-white/10 bg-white/[0.08] backdrop-blur-xl">
            <img src="/aery_logo.png" alt="Aery logo" className="size-11 object-contain" />
          </div>
          <div>
            <p className="text-xl font-semibold">Вы вошли</p>
            <p className="mt-1 text-sm text-white/48">Профиль-заглушка для сохранения вещей.</p>
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-[32px] border border-white/10 bg-white/[0.055] p-4 backdrop-blur-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/36">Wardrobe memory</p>
            <h2 className="mt-1 text-2xl font-semibold">Мои вещи</h2>
          </div>
          <Shirt className="text-white/44" size={22} />
        </div>

        {wardrobeSaved ? (
          <div className="rounded-[26px] border border-white/10 bg-black/28 p-3">
            <div className="relative h-52 overflow-hidden rounded-[22px] bg-gradient-to-br from-slate-100 via-slate-500 to-black">
              {uploadedItem ? (
                <img src={uploadedItem} alt="Сохранённая вещь" className="size-full object-cover" />
              ) : (
                <>
                  <div className="absolute left-1/2 top-12 h-24 w-24 -translate-x-1/2 rounded-[32px] bg-black/52" />
                  <div className="absolute left-1/2 top-24 h-16 w-36 -translate-x-1/2 rounded-full border border-white/18 bg-white/10" />
                </>
              )}
              <div className="absolute bottom-3 left-3 rounded-full border border-white/14 bg-black/38 px-3 py-1 text-xs text-white/72 backdrop-blur">
                Есть в гардеробе
              </div>
            </div>
            <div className="mt-3 flex items-start gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-black">
                <Sparkles size={16} />
              </div>
              <div>
                <p className="font-semibold">Загруженная вещь</p>
                <p className="mt-1 text-sm leading-5 text-white/52">
                  Aery запомнил эту вещь и сможет собрать fit из твоего гардероба.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[26px] border border-dashed border-white/14 bg-black/22 p-6 text-center">
            <p className="text-base font-semibold">Пока пусто</p>
            <p className="mt-2 text-sm leading-5 text-white/48">
              Сфоткай или загрузи вещь, и она появится здесь.
            </p>
          </div>
        )}
      </div>

      <div className="mt-5 rounded-[28px] border border-white/10 bg-white/[0.045] p-4 text-sm leading-6 text-white/56 backdrop-blur-xl">
        Позже Aery сможет присылать подборку: “Выбери сегодняшний лук на день” — уже из вещей, которые есть у тебя.
      </div>
    </section>
  );
}
