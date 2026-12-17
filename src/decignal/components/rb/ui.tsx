import { ArrowRight } from "lucide-react";
import { Fragment, type CSSProperties, type ReactNode } from "react";
import Link from "@/decignal/components/v3/Go";

type Lines = readonly string[];
/** A two-tone headline: the first clause in ink, the rest quiet. `rise` splits the words for the load entrance. */
export function Title({
  lines,
  as = "h2",
  size,
  rise = false,
  inline = false,
  id,
  className = "",
}: {
  lines: Lines;
  as?: "h1" | "h2" | "h3";
  size?: "m" | "xl";
  rise?: boolean;
  inline?: boolean;
  id?: string;
  className?: string;
}) {
  const H = as;
  let w = 0;
  // Titles never end on a period (an AI tell); the copy keeps its sentences, the headline drops the stop.
  const clean = lines.map((l) => l.replace(/\.$/, ""));
  return (
    <H
      id={id}
      className={`${as === "h1" ? "rb-h1" : "rb-h2"} rb-two ${rise ? "rb-rise" : ""} ${className}`}
      data-size={size}
      data-inline={inline || undefined}
      data-press={as === "h1" && rise ? "" : undefined}
    >
      {clean.map((l, i) => (
        <span key={i}>
          {rise
            ? l.split(" ").map((word, k, a) => (
                <Fragment key={k}>
                  <span style={{ ["--w" as string]: w++ }}>
                    {as === "h1"
                      ? // letters for the pressing headline (Feel.tsx); plain inline spans keep kerning and wrapping
                        Array.from(word).map((ch, c) => (
                          <span key={c} className="rb-ch">
                            {ch}
                          </span>
                        ))
                      : word}
                  </span>
                  {k < a.length - 1 || (inline && i < lines.length - 1) ? " " : ""}
                </Fragment>
              ))
            : inline && i < lines.length - 1
              ? `${l} `
              : l}
        </span>
      ))}
    </H>
  );
}

export function Btn({ href, children, kind, cta }: { href: string; children: ReactNode; kind?: "ghost" | "blue"; cta?: string }) {
  return (
    <Link className="rb-btn" href={href} data-kind={kind} data-cta={cta}>
      {children}
      <ArrowRight aria-hidden size={16} strokeWidth={1.75} />
    </Link>
  );
}

export function More({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="rb-link" href={href}>
      {children}
      <ArrowRight aria-hidden size={15} strokeWidth={1.75} />
    </Link>
  );
}

/** Wraps blocks that rise once as they enter (Curtain's observer adds `.in`). */
export function Up({ children, d = 0, className = "", as = "div", style }: { children: ReactNode; d?: number; className?: string; as?: "div" | "li"; style?: CSSProperties }) {
  const T = as;
  return (
    <T className={className} data-u="up" style={d || style ? { ...style, ...(d ? { ["--d" as string]: `${d}ms` } : {}) } : undefined}>
      {children}
    </T>
  );
}

