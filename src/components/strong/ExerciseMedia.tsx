"use client";

import React, { useState } from "react";
import { Check } from "lucide-react";

export function MarchingIllustration() {
  return (
    <svg
      viewBox="0 0 300 200"
      className="strong-svg-plate"
      role="img"
      aria-label="Marching in place demonstration"
    >
      <rect width="300" height="200" fill="var(--strong-b)" />
      <rect y="160" width="300" height="40" fill="rgba(0,0,0,0.22)" />
      <g stroke="#121317" strokeWidth="9" strokeLinecap="round" fill="none">
        <circle cx="150" cy="42" r="17" fill="#F4B942" strokeWidth="5" />
        <path d="M150 60v52" stroke="#FFFFFF" />
        <path d="M150 112l22 -14 4 32" stroke="#F4B942" />
        <path d="M150 112l-6 50" stroke="#FFFFFF" />
        <path d="M150 72l-26 26" stroke="#F4B942" />
        <path d="M150 72l24 -18" stroke="#FFFFFF" />
      </g>
      <g
        fill="#FFFFFF"
        fontFamily="var(--mono)"
        fontWeight="700"
        fontSize="12"
        letterSpacing="0.08em"
      >
        <text x="16" y="28">
          LEFT
        </text>
        <text x="234" y="28">
          RIGHT
        </text>
      </g>
    </svg>
  );
}

export function EquipmentIllustration({
  dumbbellKg = 5,
  kettlebellKg = "4–6",
}: {
  dumbbellKg?: number;
  kettlebellKg?: string;
}) {
  return (
    <svg
      viewBox="0 0 360 210"
      className="strong-equip-svg"
      role="img"
      aria-label={`Equipment kit: two ${dumbbellKg} kg dumbbells and one ${kettlebellKg} kg kettlebell`}
    >
      <defs>
        <linearGradient id="strongKbGrad" x1="0" x2="1">
          <stop offset="0" stopColor="#3a3f4d" />
          <stop offset="0.55" stopColor="#1b1e27" />
          <stop offset="1" stopColor="#0d0f14" />
        </linearGradient>
        <linearGradient id="strongPlateGrad" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffe45c" />
          <stop offset="1" stopColor="#e0b800" />
        </linearGradient>
      </defs>
      <ellipse cx="180" cy="196" rx="164" ry="10" fill="currentColor" opacity="0.14" />
      <g id="strongDbPair">
        <rect
          x="20"
          y="150"
          width="22"
          height="44"
          rx="3"
          fill="url(#strongPlateGrad)"
          stroke="#181512"
          strokeWidth="3.5"
        />
        <rect
          x="42"
          y="164"
          width="64"
          height="16"
          fill="#c9ccd3"
          stroke="#181512"
          strokeWidth="3.5"
        />
        <rect
          x="106"
          y="150"
          width="22"
          height="44"
          rx="3"
          fill="url(#strongPlateGrad)"
          stroke="#181512"
          strokeWidth="3.5"
        />
        <rect x="24" y="154" width="5" height="34" fill="#fff" opacity="0.55" />
        <text
          x="74"
          y="176"
          fontSize="10.5"
          fontWeight="800"
          textAnchor="middle"
          fill="#181512"
          fontFamily="var(--mono)"
        >
          {dumbbellKg} KG
        </text>
      </g>
      <use href="#strongDbPair" transform="translate(14,-48) rotate(-8 74 172)" />
      <path
        d="M218 82 q0-58 58-58 q58 0 58 58"
        fill="none"
        stroke="#181512"
        strokeWidth="24"
        strokeLinecap="round"
      />
      <path
        d="M218 82 q0-58 58-58 q58 0 58 58"
        fill="none"
        stroke="#3a3f4d"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path
        d="M200 134 q0-58 76-58 q76 0 76 58 q0 46-30 60 h-92 q-30-14-30-60z"
        fill="url(#strongKbGrad)"
        stroke="#181512"
        strokeWidth="4.5"
      />
      <path
        d="M218 114 q14-28 44-30"
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.32"
      />
      <rect
        x="246"
        y="134"
        width="60"
        height="25"
        rx="3"
        fill="#E0533C"
        stroke="#181512"
        strokeWidth="3.5"
      />
      <text
        x="276"
        y="151"
        fontSize="12.5"
        fontWeight="800"
        textAnchor="middle"
        fill="#fff"
        fontFamily="var(--mono)"
      >
        {kettlebellKg}
      </text>
    </svg>
  );
}

export function BadgeMedalIcon({ unlocked }: { unlocked: boolean }) {
  return (
    <span className={`strong-medal ${unlocked ? "is-unlocked" : ""}`} aria-hidden="true">
      <Check size={16} strokeWidth={2.5} />
    </span>
  );
}

export type FrameViewMode = "loop" | "start" | "end" | "split";

export function ExerciseLoopMedia({
  photoPrefix,
  name,
  singleFrame = false,
  isSvg = false,
  eager = false,
  allowInspector = false,
  aspectClass = "",
}: {
  photoPrefix: string;
  name: string;
  singleFrame?: boolean;
  isSvg?: boolean;
  eager?: boolean;
  allowInspector?: boolean;
  aspectClass?: string;
}) {
  const [mode, setMode] = useState<FrameViewMode>("loop");

  if (isSvg) {
    return (
      <div className={`strong-media ${aspectClass}`}>
        <MarchingIllustration />
        <span className="strong-media-tag">Illustration</span>
      </div>
    );
  }

  const startSrc = `/strong/img/${photoPrefix}0.jpg`;
  const endSrc = `/strong/img/${photoPrefix}1.jpg`;

  if (singleFrame) {
    return (
      <div className={`strong-media ${aspectClass}`}>
        <img
          src={startSrc}
          alt={`${name}, bottom position`}
          loading={eager ? "eager" : "lazy"}
        />
        <span className="strong-media-tag">Bottom position</span>
      </div>
    );
  }

  return (
    <div className="strong-media-shell">
      {mode === "split" ? (
        <div className={`strong-media-split ${aspectClass}`}>
          <figure>
            <img src={startSrc} alt={`${name}, start position`} loading="eager" />
            <figcaption>Start frame</figcaption>
          </figure>
          <figure>
            <img src={endSrc} alt={`${name}, end position`} loading="eager" />
            <figcaption>End frame</figcaption>
          </figure>
        </div>
      ) : (
        <div className={`strong-media is-${mode} ${aspectClass}`}>
          <img
            src={startSrc}
            alt={`${name}, start position`}
            loading={eager ? "eager" : "lazy"}
            className="frame-start"
          />
          <img
            src={endSrc}
            alt={`${name}, end position`}
            loading={eager ? "eager" : "lazy"}
            className="frame-end"
          />
          <span className="strong-media-tag">
            {mode === "loop"
              ? "Start to end loop"
              : mode === "start"
                ? "Start position"
                : "End position"}
          </span>
        </div>
      )}

      {allowInspector && (
        <div className="strong-frame-bar" role="group" aria-label="Frame inspector">
          {(["loop", "start", "end", "split"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={mode === m ? "on" : ""}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {m === "loop"
                ? "Auto loop"
                : m === "start"
                  ? "Frame 1"
                  : m === "end"
                    ? "Frame 2"
                    : "Side-by-side"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
