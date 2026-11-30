import React from "react";
import CircuitSVG from "../Common/CircuitSVG";

const HeroSurface = ({
  circuitName,
  location,
  children,
  className = "",
  minHeight = "min-h-[280px] sm:min-h-[320px]",
}) => (
  <section
    className={`relative overflow-hidden ${minHeight} ${className}`}
    style={{
      borderRadius: "var(--shape-lg)",
      background: "var(--md-surface-container-high)",
      border: "1px solid var(--md-outline-variant)",
    }}
  >
    {/* High-performance Vector Track Outline Background */}
    <div
      className="absolute right-2 -bottom-6 sm:right-6 sm:bottom-0 opacity-[0.16] pointer-events-none flex items-center justify-center transition-opacity duration-300"
      aria-hidden="true"
    >
      <div className="scale-110 sm:scale-125">
        <CircuitSVG circuitName={circuitName} location={location} size={280} />
      </div>
    </div>

    {/* Content */}
    <div
      className="relative z-10 h-full flex flex-col justify-end"
      style={{ padding: "clamp(1.25rem, 4vw, 2rem)" }}
    >
      {children}
    </div>
  </section>
);

export default HeroSurface;
