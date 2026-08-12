import { MONTHS, addDays, formatDay, weekStart, weekdayNames } from '../lib/dates';
import { useTheme } from '../lib/theme';

/**
 * Day-by-day consistency for the whole year.
 *
 * Sequential encoding — one hue, light → dark — because the value is a magnitude.
 * The lightest step is allowed to recede toward the surface; "no entry" is the
 * empty track, which is a different thing from "a small value".
 */
export default function YearHeatmap({ totals, year, today, weekdayLabels = true }) {
  const { colors } = useTheme();
  const ramp = [colors.seq100, colors.seq200, colors.seq300, colors.seq400, colors.seq500, colors.seq600];

  const first = weekStart(`${year}-01-01`);
  const lastDay = today.slice(0, 4) === String(year) ? today : `${year}-12-31`;
  const end = addDays(weekStart(lastDay), 6);

  const weeks = [];
  for (let w = first; w <= end; w = addDays(w, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(w, i)));
  }

  const values = Object.values(totals).filter(Boolean);
  const max = values.length ? Math.max(...values) : 1;
  const level = (v) => (!v ? -1 : Math.min(5, Math.floor((v / max) * 5.999)));

  // A month label sits above the first week that contains that month's 1st.
  const monthStarts = MONTHS.map((m, i) => {
    const col = weeks.findIndex((wk) => wk.some((d) => d.slice(0, 7) === `${year}-${String(i + 1).padStart(2, '0')}` && Number(d.slice(8)) <= 7));
    return { label: m, col };
  }).filter((m) => m.col >= 0);

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="heatmap">
        {weekdayLabels && (
          <div className="heatmap__days" aria-hidden="true">
            {weekdayNames().map((d, i) => (i % 2 === 0 ? d : '')).map((d, i) => (
              <span key={i} style={{ height: 11, lineHeight: '11px' }}>{d}</span>
            ))}
          </div>
        )}

        <div>
          <div className="heatmap__months" style={{ gridTemplateColumns: `repeat(${weeks.length}, 11px)`, columnGap: 3 }} aria-hidden="true">
            {monthStarts.map((m, i) => (
              <span key={m.label} style={{ gridColumn: `${m.col + 1} / span ${(monthStarts[i + 1]?.col ?? weeks.length) - m.col}` }}>
                {m.label}
              </span>
            ))}
          </div>

          <div className="heatmap__grid" role="img" aria-label={`Daily activity across ${year}`}>
            {weeks.flatMap((wk) =>
              wk.map((date) => {
                const inYear = date.slice(0, 4) === String(year) && date <= lastDay;
                if (!inYear) return <span key={date} className="heatmap__cell heatmap__cell--empty" />;
                const l = level(totals[date] || 0);
                return (
                  <span
                    key={date}
                    className="heatmap__cell"
                    style={l >= 0 ? { background: ramp[l] } : undefined}
                    title={`${formatDay(date)} — ${totals[date] ? `${Math.round(totals[date])} logged` : 'nothing logged'}`}
                  />
                );
              }),
            )}
          </div>
        </div>
      </div>

      <div className="row small muted" style={{ gap: 8 }}>
        <span>Quiet</span>
        <span className="heatmap__cell" />
        {ramp.map((c, i) => <span key={i} className="heatmap__cell" style={{ background: c }} />)}
        <span>Busy</span>
      </div>
    </div>
  );
}
