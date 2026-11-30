"use client";

import Image from "next/image";
import { useState } from "react";
import { getAgencyInitials, getAgencyLogo } from "@/lib/agency-logos";

export function AgencyLogo({
  agency,
  size = "small",
}: {
  agency: string;
  size?: "small" | "large";
}) {
  const src = getAgencyLogo(agency);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const large = size === "large";
  const available = src && src !== failedSrc;

  return (
    <span
      className={`agency-logo inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white ${large ? "size-12" : "size-10"}`}
      aria-hidden="true"
      title={
        available ? agency : `Inisial instansi: ${agency}. Logo belum tersedia.`
      }
    >
      {available ? (
        <Image
          src={src}
          alt=""
          width={large ? 36 : 28}
          height={large ? 36 : 28}
          className={large ? "size-9 object-contain" : "size-7 object-contain"}
          unoptimized
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span className="agency-initials text-xs font-semibold tracking-tight text-brand-800">
          {getAgencyInitials(agency)}
        </span>
      )}
    </span>
  );
}
