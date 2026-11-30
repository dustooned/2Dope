/** Which ends of a sideways-scrolling row still hide something. A pixel of rounding is not "more". */
export function scrollCue(scrollLeft: number, clientWidth: number, scrollWidth: number): { left: boolean; right: boolean } {
  const room = scrollWidth - clientWidth;
  if (clientWidth <= 0 || room <= 1) return { left: false, right: false };
  return { left: scrollLeft > 1, right: scrollLeft < room - 1 };
}
