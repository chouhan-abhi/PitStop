import React from "react";

const VARIANTS = {
  filled:
    "bg-[var(--md-primary)] text-black font-bold hover:brightness-110 shadow-sm",
  tonal:
    "bg-[var(--md-surface-container-high)] text-white border border-[var(--md-outline-variant)] hover:border-white/20 hover:bg-[var(--md-surface-container-highest)]",
  outlined:
    "border border-[var(--md-outline-variant)] text-[var(--md-primary)] bg-transparent hover:border-[var(--md-primary)] hover:bg-[var(--md-primary)]/10",
  text: "text-[var(--md-primary)] bg-transparent hover:bg-white/5",
  ghost: "text-[var(--md-on-surface-variant)] bg-transparent hover:text-white hover:bg-white/5",
  primary: "bg-[var(--md-primary)] text-black font-bold hover:brightness-110 shadow-sm",
  accent: "bg-[var(--md-surface-container-high)] text-white border border-[var(--md-outline-variant)] hover:border-white/20",
  danger: "bg-red-500/10 text-red-400 border border-red-500/25 hover:bg-red-500/20",
};

const SIZES = {
  sm: "h-7 px-2.5 gap-1.5",
  md: "h-8.5 px-3.5 gap-2",
  lg: "h-10 px-4.5 gap-2",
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
    className={`inline-flex items-center justify-center transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${VARIANTS[variant] || VARIANTS.tonal} ${SIZES[size] || SIZES.md} ${className}`}
    style={{
      fontFamily: "var(--font-mono)",
      fontSize: "0.65rem",
      fontWeight: 600,
      letterSpacing: "0.08em",
      textTransform: "uppercase",
      borderRadius: "var(--shape-xs)",  /* 3px */
    }}
    {...props}
  >
    {children}
  </button>
);

export default Button;
