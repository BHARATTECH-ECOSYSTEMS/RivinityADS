"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, FocusEvent, PointerEvent, TouchEvent } from "react";

/** Every v3 link (11-11, Aarav: pages sat blank while loading). No prefetch as a link scrolls into view: the pill's
 *  menu, the footer index and the catalogue's 88 rows were pulling 1.5-10 MB of other pages' data in the background
 *  on every page, competing with that page's photos. The page a link points to is fetched once the visitor shows
 *  intent (a pointer over it, focus, a touch), so the click still opens at once. */
export default function Go({ href, onPointerEnter, onFocus, onTouchStart, ...rest }: ComponentProps<typeof NextLink>) {
  const router = useRouter();
  const warm = () => {
    if (typeof href === "string" && href.startsWith("/") && !href.startsWith("//")) router.prefetch(href.split("#")[0] || "/");
  };
  return (
    <NextLink
      href={href}
      prefetch={false}
      onPointerEnter={(e: PointerEvent<HTMLAnchorElement>) => {
        warm();
        onPointerEnter?.(e);
      }}
      onFocus={(e: FocusEvent<HTMLAnchorElement>) => {
        warm();
        onFocus?.(e);
      }}
      onTouchStart={(e: TouchEvent<HTMLAnchorElement>) => {
        warm();
        onTouchStart?.(e);
      }}
      {...rest}
    />
  );
}
