import React, { useRef, useEffect, useState } from "react";

const Tabs = ({ tabs, activeKey, onChange, className = "" }) => {
  const containerRef = useRef(null);
  const trackRef = useRef(null);
  const tabRefs = useRef({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  useEffect(() => {
    const el = tabRefs.current[activeKey];
    const track = trackRef.current;
    if (!el || !track) return;

    const trackRect = track.getBoundingClientRect();
    const tabRect = el.getBoundingClientRect();
    setIndicator({
      left: tabRect.left - trackRect.left,
      width: tabRect.width,
    });

    // Auto-scroll the active tab into view if container is overflowing
    const container = containerRef.current;
    if (container) {
      const containerLeft = container.scrollLeft;
      const containerRight = containerLeft + container.clientWidth;
      const tabLeft = tabRect.left - container.getBoundingClientRect().left + containerLeft;
      const tabRight = tabLeft + tabRect.width;

      if (tabLeft < containerLeft + 16) {
        container.scrollTo({ left: tabLeft - 16, behavior: "smooth" });
      } else if (tabRight > containerRight - 16) {
        container.scrollTo({ left: tabRight - container.clientWidth + 16, behavior: "smooth" });
      }
    }
  }, [activeKey, tabs]);

  return (
    <div
      ref={containerRef}
      className={`segmented-tabs-container ${className}`}
      style={{
        width: "100%",
        display: "flex",
        overflowX: "auto",
        scrollbarWidth: "none",
        background: "var(--ui-surface-subtle)",
        borderRadius: "12px",
        padding: "4px",
      }}
      role="tablist"
    >
      <div
        ref={trackRef}
        style={{
          position: "relative",
          display: "flex",
          flex: "1 0 auto",
          gap: "2px",
          width: "max-content",
          minWidth: "100%",
        }}
      >
        {/* Sliding background pill indicator */}
        <span
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            background: "#e10600",
            borderRadius: "8px",
            transition: "left 160ms ease, width 160ms ease",
            left: indicator.left,
            width: indicator.width,
            pointerEvents: "none",
            zIndex: 0,
          }}
          aria-hidden="true"
        />

        {tabs.map((tab) => {
          const isActive = activeKey === tab.key;
          return (
            <button
              key={tab.key}
              ref={(node) => {
                tabRefs.current[tab.key] = node;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.key)}
              style={{
                flex: "1 0 auto",
                padding: "0.5rem 0.9rem",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: isActive ? "#ffffff" : "var(--ui-text-secondary)",
                fontSize: "0.75rem",
                fontWeight: isActive ? 600 : 500,
                transition: "color 120ms ease",
                zIndex: 1,
                borderRadius: "8px",
              }}
              className="hover:text-[var(--ui-text)]"
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default Tabs;
