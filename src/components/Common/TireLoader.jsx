// src/components/Common/TireLoader.jsx
import React from "react";

const SIZE_MAP = {
  sm: { width: 12, height: 18, gap: 4 },
  md: { width: 18, height: 28, gap: 6 },
  lg: { width: 24, height: 38, gap: 8 },
};

const TrapeziumTyre = ({ width, height, delayMs }) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 24 38"
    fill="none"
    className="tire-trapezium"
    style={{ animationDelay: `${delayMs}ms` }}
    aria-hidden="true"
  >
    {/* Outer red F1 tyre slanted silhouette with diagonally opposite stretched corners */}
    <path
      d="M7.5 1.5H22.5L16.5 36.5H1.5L7.5 1.5Z"
      fill="#E10600"
    />
    {/* Subtle diagonal tread groove */}
    <path
      d="M10.5 7H17.5L13.5 31H6.5L10.5 7Z"
      fill="#000000"
      fillOpacity="0.24"
    />
  </svg>
);

export const TireLoader = ({
  size = "md",
  message = "",
  inline = false,
  className = "",
}) => {
  const dims = SIZE_MAP[size] || SIZE_MAP.md;

  if (inline) {
    return (
      <span className={`inline-flex items-center gap-2.5 ${className}`} role="status" aria-label={message || "Loading"}>
        <span className="inline-flex items-center" style={{ gap: dims.gap }}>
          <TrapeziumTyre width={dims.width} height={dims.height} delayMs={0} />
          <TrapeziumTyre width={dims.width} height={dims.height} delayMs={70} />
          <TrapeziumTyre width={dims.width} height={dims.height} delayMs={140} />
        </span>
        {message && <span className="text-xs text-zinc-400">{message}</span>}
      </span>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 py-10 ${className}`}
      role="status"
      aria-label={message || "Loading"}
    >
      <div className="flex items-center" style={{ gap: dims.gap }}>
        <TrapeziumTyre width={dims.width} height={dims.height} delayMs={0} />
        <TrapeziumTyre width={dims.width} height={dims.height} delayMs={70} />
        <TrapeziumTyre width={dims.width} height={dims.height} delayMs={140} />
      </div>
      {message && (
        <span className="text-xs font-medium text-zinc-400">{message}</span>
      )}
    </div>
  );
};

export default TireLoader;
