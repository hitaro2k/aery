import type { ButtonHTMLAttributes, ReactNode } from "react";

type PrimaryButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
};

export function PrimaryButton({ children, className = "", ...props }: PrimaryButtonProps) {
  return (
    <button
      className={`group flex min-h-16 w-full items-center justify-center gap-3 rounded-[28px] border border-white/16 bg-white px-6 text-base font-semibold text-black shadow-[0_18px_54px_rgba(77,157,255,0.22)] transition duration-300 hover:scale-[1.015] hover:bg-blue-50 active:scale-[0.985] ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
