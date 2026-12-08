import React from "react";

type IndicatorProps = {
  className?: string;
  size?: "sm" | "md" | "lg";
};

/**
 * Animated equalizer wave indicator — replaces plain circular spinners
 * during speech processing and AI answer generation.
 */
export function AiWaveIndicator({ className = "", size = "md" }: IndicatorProps) {
  const dims = size === "sm" ? "w-4 h-4" : size === "lg" ? "w-10 h-10" : "w-5 h-5";
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`${dims} shrink-0 ${className}`}
    >
      <rect x="2" y="8" width="3.2" height="8" rx="1.6" fill="currentColor" opacity="0.85">
        <animate attributeName="height" values="6;16;6" dur="0.85s" begin="0s" repeatCount="indefinite" />
        <animate attributeName="y" values="9;4;9" dur="0.85s" begin="0s" repeatCount="indefinite" />
      </rect>
      <rect x="7.6" y="4" width="3.2" height="16" rx="1.6" fill="currentColor">
        <animate attributeName="height" values="16;7;16" dur="0.85s" begin="0.18s" repeatCount="indefinite" />
        <animate attributeName="y" values="4;8.5;4" dur="0.85s" begin="0.18s" repeatCount="indefinite" />
      </rect>
      <rect x="13.2" y="6" width="3.2" height="12" rx="1.6" fill="currentColor" opacity="0.9">
        <animate attributeName="height" values="8;18;8" dur="0.85s" begin="0.34s" repeatCount="indefinite" />
        <animate attributeName="y" values="8;3;8" dur="0.85s" begin="0.34s" repeatCount="indefinite" />
      </rect>
      <rect x="18.8" y="9" width="3.2" height="6" rx="1.6" fill="currentColor" opacity="0.75">
        <animate attributeName="height" values="12;6;12" dur="0.85s" begin="0.5s" repeatCount="indefinite" />
        <animate attributeName="y" values="6;9;6" dur="0.85s" begin="0.5s" repeatCount="indefinite" />
      </rect>
    </svg>
  );
}

/**
 * Orbiting AI thought dots indicator — used for report/answer generation states.
 */
export function AiPulseDots({ className = "", size = "md" }: IndicatorProps) {
  const dims = size === "sm" ? "w-5 h-3.5" : size === "lg" ? "w-12 h-8" : "w-7 h-5";
  return (
    <svg
      viewBox="0 0 36 16"
      fill="none"
      aria-hidden="true"
      className={`${dims} shrink-0 ${className}`}
    >
      <circle cx="6" cy="8" r="3.2" fill="currentColor">
        <animate attributeName="cy" values="8;4;8" dur="0.75s" begin="0s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.45;1;0.45" dur="0.75s" begin="0s" repeatCount="indefinite" />
      </circle>
      <circle cx="18" cy="8" r="3.2" fill="currentColor">
        <animate attributeName="cy" values="8;4;8" dur="0.75s" begin="0.18s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.45;1;0.45" dur="0.75s" begin="0.18s" repeatCount="indefinite" />
      </circle>
      <circle cx="30" cy="8" r="3.2" fill="currentColor">
        <animate attributeName="cy" values="8;4;8" dur="0.75s" begin="0.36s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.45;1;0.45" dur="0.75s" begin="0.36s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}
