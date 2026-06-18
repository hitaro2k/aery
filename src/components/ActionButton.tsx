import type { ButtonHTMLAttributes, ReactNode } from "react";

type ActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  icon?: ReactNode;
};

export function ActionButton({ children, icon, className = "", ...props }: ActionButtonProps) {
  return (
    <button
      className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.075] px-4 text-sm font-medium text-white/82 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl transition duration-300 hover:border-blue-200/32 hover:bg-white hover:text-black active:scale-[0.97] ${className}`}
      {...props}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}
