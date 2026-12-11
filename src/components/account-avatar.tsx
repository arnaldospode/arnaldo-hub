"use client";

import Image from "next/image";
import { useState } from "react";
import { initials } from "@/modules/profile/model";

export function AccountAvatar({ name, src }: { name: string; src?: string }) {
  const [failed, setFailed] = useState(false);
  return <span className="avatar" aria-hidden="true">
    {src && !failed ? <Image src={src} alt="" width={384} height={384} unoptimized onError={() => setFailed(true)} /> : initials(name)}
  </span>;
}
