import React from "react";

const VARIANTS = {
  filled:
    "bg-[#e10600] text-white font-semibold hover:bg-[#c80500]",
  tonal:
    "bg-[var(--ui-surface-subtle)] text-[var(--ui-text)] hover:bg-[var(--ui-surface-hover)]",
  outlined:
    "border border-[var(--ui-border-strong)] text-[var(--ui-text)] bg-transparent hover:border-[#e10600] hover:text-[#ff4b45]",
  text: "text-[#ff4b45] bg-transparent hover:bg-[#e10600]/10",
  ghost: "text-[var(--ui-text-secondary)] bg-transparent hover:text-[var(--ui-text)] hover:bg-[var(--ui-surface-subtle)]",
  primary: "bg-[#e10600] text-white font-semibold hover:bg-[#c80500]",
  accent: "bg-[#e10600] text-white font-semibold hover:bg-[#c80500]",
  danger: "bg-red-500/10 text-red-400 hover:bg-red-500/20",
};

const SIZES = {
  sm: "h-7 px-3 gap-1.5 text-xs",
  md: "h-9 px-4 gap-2 text-xs",
  lg: "h-11 px-5 gap-2 text-sm",
};

const Button = ({
  children,
  variant = "tonal",
  size = "md",
  className = "",
  type = "button",
  ...props
}) => (
  <button
    type={type}
    className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${VARIANTS[variant] || VARIANTS.tonal} ${SIZES[size] || SIZES.md} ${className}`}
    {...props}
  >
    {children}
  </button>
);

export default Button;
