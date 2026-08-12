/**
 * Illustrated tiles for the sixteen life areas.
 *
 * Duotone rather than line art: a soft filled shape at 22% opacity carries the
 * silhouette, and full-strength detail sits on top. Both are drawn in the area's
 * own colour, so one `color` prop produces a two-tone illustration and the tiles
 * inherit the palette instead of introducing a second one.
 *
 * Recognisable at 28px, which is the size that matters — these sit at the head of
 * every card on the daily page.
 */

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const soft = { fill: 'currentColor', opacity: 0.22 };

const ART = {
  /* A heart with a heartbeat running through it. */
  health: (
    <>
      <path d="M16 27.5S4.5 20.6 4.5 13.2A6.2 6.2 0 0 1 16 9.7a6.2 6.2 0 0 1 11.5 3.5c0 7.4-11.5 14.3-11.5 14.3Z" {...soft} />
      <path d="M8.5 16.2h3.2l2.1-3.4 3 6.3 2-2.9h4.7" {...S} />
    </>
  ),

  /* A head in profile with a spark of thought. */
  mind: (
    <>
      <path d="M11 26v-3.2c0-1-.4-1.9-1.1-2.7A8.6 8.6 0 0 1 16 5.5a8.6 8.6 0 0 1 6.1 14.6c-.7.8-1.1 1.7-1.1 2.7V26a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 11 26Z" {...soft} />
      <path d="M16 22v-4m0 0-2.3-2.3M16 18l2.4-2.4" {...S} />
      <path d="M11.5 27.5h9" {...S} />
    </>
  ),

  /* Two hearts leaning together. */
  relationships: (
    <>
      <path d="M12.5 25.5S4 20.5 4 14.9a4.6 4.6 0 0 1 8.5-2.5A4.6 4.6 0 0 1 21 14.9c0 5.6-8.5 10.6-8.5 10.6Z" {...soft} />
      <path d="M21.5 21.5c3.6-2.6 6.5-5.8 6.5-9a4.2 4.2 0 0 0-6.6-3.4" {...S} />
      <path d="M12.5 25.5S4 20.5 4 14.9a4.6 4.6 0 0 1 8.5-2.5A4.6 4.6 0 0 1 21 14.9c0 5.6-8.5 10.6-8.5 10.6Z" {...S} />
    </>
  ),

  /* Three friends. */
  social: (
    <>
      <circle cx="12" cy="11.5" r="4.5" {...soft} />
      <path d="M3.5 26c0-4.1 3.8-7.2 8.5-7.2s8.5 3.1 8.5 7.2" {...soft} />
      <circle cx="12" cy="11.5" r="4.5" {...S} />
      <path d="M3.5 26c0-4.1 3.8-7.2 8.5-7.2s8.5 3.1 8.5 7.2" {...S} />
      <path d="M22 9.6a3.6 3.6 0 0 1 .6 7.1M23.5 19.4c3 .6 5 2.8 5 5.6" {...S} />
    </>
  ),

  /* A big one, a middle one and a small one, under a roof. */
  family: (
    <>
      <path d="M4 14 16 5.5 28 14v12.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V14Z" {...soft} />
      <circle cx="11" cy="16.5" r="2.6" {...S} />
      <circle cx="19.5" cy="17" r="2.1" {...S} />
      <path d="M7 26v-1.8c0-2 1.8-3.4 4-3.4s4 1.4 4 3.4V26M16.8 26v-1.4c0-1.7 1.4-2.9 3.2-2.9s3.2 1.2 3.2 2.9V26" {...S} />
      <path d="M4 14 16 5.5 28 14" {...S} />
    </>
  ),

  /* A briefcase. */
  work: (
    <>
      <rect x="3.5" y="10.5" width="25" height="16" rx="2.5" {...soft} />
      <rect x="3.5" y="10.5" width="25" height="16" rx="2.5" {...S} />
      <path d="M11.5 10.5V8a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v2.5M3.5 17h25" {...S} />
      <path d="M14 17h4" {...S} />
    </>
  ),

  /* A star on the rise. */
  career: (
    <>
      <path d="m16 4 3.4 6.9 7.6 1.1-5.5 5.4 1.3 7.6L16 21.4 9.2 25l1.3-7.6L5 12l7.6-1.1L16 4Z" {...soft} />
      <path d="m16 4 3.4 6.9 7.6 1.1-5.5 5.4 1.3 7.6L16 21.4 9.2 25l1.3-7.6L5 12l7.6-1.1L16 4Z" {...S} />
      <path d="M8 28.5h16" {...S} />
    </>
  ),

  /* A stack of coins. */
  money: (
    <>
      <ellipse cx="16" cy="9" rx="9.5" ry="4" {...soft} />
      <path d="M6.5 9v13.5c0 2.2 4.3 4 9.5 4s9.5-1.8 9.5-4V9" {...soft} />
      <ellipse cx="16" cy="9" rx="9.5" ry="4" {...S} />
      <path d="M25.5 15.5c0 2.2-4.3 4-9.5 4s-9.5-1.8-9.5-4M6.5 9v13.4c0 2.2 4.3 4 9.5 4s9.5-1.8 9.5-4V9" {...S} />
    </>
  ),

  /* An open book. */
  learning: (
    <>
      <path d="M16 9.5S13 6 6.5 6A1.5 1.5 0 0 0 5 7.5v15A1.5 1.5 0 0 0 6.5 24c6.5 0 9.5 3 9.5 3s3-3 9.5-3a1.5 1.5 0 0 0 1.5-1.5v-15A1.5 1.5 0 0 0 25.5 6C19 6 16 9.5 16 9.5Z" {...soft} />
      <path d="M16 9.5S13 6 6.5 6A1.5 1.5 0 0 0 5 7.5v15A1.5 1.5 0 0 0 6.5 24c6.5 0 9.5 3 9.5 3s3-3 9.5-3a1.5 1.5 0 0 0 1.5-1.5v-15A1.5 1.5 0 0 0 25.5 6C19 6 16 9.5 16 9.5Z" {...S} />
      <path d="M16 9.5V27" {...S} />
    </>
  ),

  /* A checklist that keeps coming back around. */
  habits: (
    <>
      <rect x="5" y="5.5" width="22" height="21" rx="3" {...soft} />
      <rect x="5" y="5.5" width="22" height="21" rx="3" {...S} />
      <path d="m10 12.5 2.2 2.2L17 10M10 21h10" {...S} />
      <circle cx="22.5" cy="20.8" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),

  /* A warm mug. */
  lifestyle: (
    <>
      <path d="M6 13h16v7.5a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6V13Z" {...soft} />
      <path d="M6 13h16v7.5a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6V13Z" {...S} />
      <path d="M22 15.5h1.8a3.2 3.2 0 0 1 0 6.4H22" {...S} />
      <path d="M11 9V6.5M16 9V5.5" {...S} />
    </>
  ),

  /* A painter's palette. */
  hobbies: (
    <>
      <path d="M16 4.5c6.9 0 12.5 4.8 12.5 10.7 0 3.4-2.6 4.9-4.9 4.9h-2.3c-1.6 0-2.8 1.3-2.8 2.8 0 .7.3 1.3.6 1.8.3.5.6 1 .6 1.6 0 1.2-1 2.2-3.7 2.2-6.9 0-12.5-5.4-12.5-12S9.1 4.5 16 4.5Z" {...soft} />
      <path d="M16 4.5c6.9 0 12.5 4.8 12.5 10.7 0 3.4-2.6 4.9-4.9 4.9h-2.3c-1.6 0-2.8 1.3-2.8 2.8 0 .7.3 1.3.6 1.8.3.5.6 1 .6 1.6 0 1.2-1 2.2-3.7 2.2-6.9 0-12.5-5.4-12.5-12S9.1 4.5 16 4.5Z" {...S} />
      <circle cx="10.5" cy="13" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="16" cy="9.8" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="21.6" cy="13" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),

  /* A house with a lit door. */
  home: (
    <>
      <path d="M4.5 13.8 16 5l11.5 8.8V27a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 27V13.8Z" {...soft} />
      <path d="M4.5 13.8 16 5l11.5 8.8V27a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 27V13.8Z" {...S} />
      <path d="M12.5 28.5v-7.8a3.5 3.5 0 0 1 7 0v7.8" {...S} />
    </>
  ),

  /* A phone, and the pull of it. */
  digital: (
    <>
      <rect x="8.5" y="3.5" width="15" height="25" rx="3" {...soft} />
      <rect x="8.5" y="3.5" width="15" height="25" rx="3" {...S} />
      <path d="M13.5 24.5h5" {...S} />
      <path d="M12.5 12.5h7M12.5 17h4.5" {...S} />
    </>
  ),

  /* A sprout coming up. */
  growth: (
    <>
      <path d="M16 27v-9c0-4.7 3.8-8.5 8.5-8.5v1C24.5 15 20.7 18.8 16 18.8" {...soft} />
      <path d="M16 28.5V16M16 19c-4.4 0-8-3.6-8-8 4.4 0 8 3.6 8 8ZM16 17.5c0-4.4 3.6-8 8-8 0 4.4-3.6 8-8 8Z" {...S} />
    </>
  ),

  /* A paper plane. */
  travel: (
    <>
      <path d="M28 5 3.5 14.6l8.9 3.2L28 5Z" {...soft} />
      <path d="M28 5 3.5 14.6l8.9 3.2L28 5Zm0 0-8 22.5-4.1-8.6L28 5Zm-15.6 12.8L15.9 19" {...S} />
    </>
  ),
};

export default function AreaArt({ areaId, color, size = 40 }) {
  const art = ART[areaId];
  const glyph = Math.round(size * 0.72);
  return (
    <span
      className="area-art"
      style={{
        width: size,
        height: size,
        color,
        // The tile picks up a wash of the area's own colour rather than a grey box.
        background: `color-mix(in oklab, ${color ?? 'currentColor'} 13%, transparent)`,
        borderRadius: Math.round(size * 0.3),
      }}
      aria-hidden="true"
    >
      {art ? (
        <svg width={glyph} height={glyph} viewBox="0 0 32 32">{art}</svg>
      ) : (
        <svg width={glyph} height={glyph} viewBox="0 0 32 32"><circle cx="16" cy="16" r="8" {...soft} /></svg>
      )}
    </span>
  );
}
