/** The site's tone names as the drawing's colours (objects, chart marks and real status only). */
export const TONE: Record<string, string> = {
  cobalt: "#4259d8",
  violet: "#7a5cff",
  emerald: "#13a673",
  saffron: "#e0a52a",
  tangerine: "#f0702e",
  pink: "#e8487c",
};
export const tone = (t: string) => TONE[t] ?? "#646975";
