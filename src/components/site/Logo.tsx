type LogoProps = {
  compact?: boolean;
};

export function Logo({ compact = false }: LogoProps) {
  return (
    <span className="flex shrink-0 items-center gap-2.5">
      <svg
        className={compact ? "h-8 w-8" : "h-9 w-9"}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
      >
        <path d="M6 34V6H14V18L22 14V34H6Z" fill="#F58220" />
        <path d="M24 34V18L34 13V34H24Z" fill="#FFFFFF" />
        <path d="M4 34H36" stroke="#F58220" strokeWidth="2.5" strokeLinecap="round" />
        {!compact && (
          <>
            <rect x="9" y="10" width="2.5" height="3" fill="#0B1120" />
            <rect x="9" y="16" width="2.5" height="3" fill="#0B1120" />
            <rect x="9" y="22" width="2.5" height="3" fill="#0B1120" />
          </>
        )}
      </svg>
      <span className="leading-tight">
        <span className={`block font-display font-extrabold tracking-tight text-white ${compact ? "text-lg" : "text-xl"}`}>
          BuildCraft
        </span>
        <span className={`block font-display font-semibold uppercase tracking-[0.26em] text-slate-400 ${compact ? "-mt-0.5 text-[8px]" : "-mt-0.5 text-[9px]"}`}>
          Constructions
        </span>
      </span>
    </span>
  );
}
