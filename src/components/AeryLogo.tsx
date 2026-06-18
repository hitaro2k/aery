type AeryLogoProps = {
  compact?: boolean;
};

export function AeryLogo({ compact = false }: AeryLogoProps) {
  return (
    <div className="flex flex-col items-center">
      <img
        src="/aery_logo.png"
        alt="Aery logo"
        className={`object-contain drop-shadow-[0_0_34px_rgba(98,178,255,0.16)] ${
          compact ? "size-20" : "size-36"
        }`}
      />
    </div>
  );
}
