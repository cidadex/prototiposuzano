import { SVGProps } from "react";

export function CatracaIcon({ className, width, height, size, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  const w = width ?? size ?? 24;
  const h = height ?? size ?? 24;
  return (
    <svg
      viewBox="0 0 24 24"
      width={w}
      height={h}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/*
        Roda dentada assimétrica (ratchet) — 8 dentes
        Centro: (10, 12), r_ext=7, r_int=5
        Cada dente: face íngreme 10°, face inclinada 35°
      */}
      <path d="
        M 15 12
        L 16.89 13.21
        L 13.54 15.54
        L 14.02 17.73
        L 10 17
        L 8.79 18.89
        L 6.46 15.54
        L 4.27 16.02
        L 5 12
        L 3.11 10.79
        L 6.46 8.46
        L 5.98 6.27
        L 10 7
        L 11.21 5.11
        L 13.54 8.46
        L 15.73 7.98
        Z
      " />
      {/* Furo central do eixo */}
      <circle cx="10" cy="12" r="2" />
      {/* Lingueta (pawl) — engata no dente */}
      <path d="M 17.5 9.5 L 17.5 14.5" />
      <path d="M 15.5 11.5 L 17.5 9.5 L 19.5 11.5" />
      {/* Haste de tensionamento */}
      <line x1="19.5" y1="11.5" x2="22.5" y2="8.5" />
    </svg>
  );
}
