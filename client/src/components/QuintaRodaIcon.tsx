import { SVGProps } from "react";

export function QuintaRodaIcon({ className, width, height, size, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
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
      {/* Ferradura / placa da quinta roda — arco largo abrindo na parte inferior */}
      <path d="M7.5 19.8 A 9 9 0 1 1 16.5 19.8" />
      {/* Encaixe em V (garganta) para o pino-rei */}
      <path d="M7.5 19.8 L12 13.5 L16.5 19.8" />
      {/* Hub central (receptáculo do pino-rei) */}
      <circle cx="12" cy="10.5" r="2.5" />
    </svg>
  );
}
