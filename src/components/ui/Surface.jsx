import React from "react";

const TIER_STYLES = {
  container: {
    background: "var(--md-surface-container)",
    border: "1px solid var(--md-outline-variant)",
    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.03)",
    borderRadius: "var(--shape-md)",
  },
  "container-high": {
    background: "var(--md-surface-container-high)",
    border: "1px solid var(--md-outline-variant)",
    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.04)",
    borderRadius: "var(--shape-md)",
  },
  "container-highest": {
    background: "var(--md-surface-container-highest)",
    border: "1px solid var(--md-outline)",
    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.06)",
    borderRadius: "var(--shape-md)",
  },
  dim: {
    background: "var(--md-surface-dim)",
    border: "1px solid var(--md-outline-variant)",
    borderRadius: "var(--shape-md)",
  },
  glass: {
    background: "var(--md-surface-container)",
    border: "1px solid var(--md-outline-variant)",
    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.04)",
    borderRadius: "var(--shape-md)",
  },
  pitwall: {
    background: "var(--md-surface-container)",
    border: "1px solid var(--md-outline-variant)",
    position: "relative",
    overflow: "hidden",
    borderRadius: "var(--shape-md)",
  },
};

const Surface = React.forwardRef(({
  children,
  tier = "container",
  interactive = false,
  className = "",
  as = "div",
  style: externalStyle = {},
  ...props
}, ref) => {
  const tierStyle = TIER_STYLES[tier] || TIER_STYLES.container;
  const interactiveStyle = interactive
    ? {
        cursor: "pointer",
        transition: "border-color 120ms ease, background-color 120ms ease",
      }
    : {};

  return React.createElement(
    as,
    {
      ref,
      className: `${className} ${interactive ? "hover:border-white/20 active:bg-[var(--md-surface-container-high)]" : ""}`.trim(),
      style: {
        color: "var(--md-on-surface)",
        ...tierStyle,
        ...interactiveStyle,
        ...externalStyle,
      },
      ...props,
    },
    children
  );
});

Surface.displayName = "Surface";

export default Surface;
