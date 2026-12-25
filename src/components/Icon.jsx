/** A small stroked icon set. 24×24 grid, 1.7px stroke, inherits `currentColor`. */

const PATHS = {
  target: 'M12 3v3m0 12v3M3 12h3m12 0h3M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm0-4.5a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z',
  sport: 'M7 5v14M17 5v14M7 12h10M4 9v6m16-6v6',
  books: 'M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H5.5A1.5 1.5 0 0 1 4 15.5v-10Zm16 0A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h4.5a1.5 1.5 0 0 0 1.5-1.5v-10Z',
  job: 'M4 8.5h16a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1Zm5 0V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2.5M3 13h18',
  body: 'M3 12h3.5l2-5.5 3 11 2.5-7 1.6 3.5H21',
  money: 'M3 7.5h18v11H3v-11Zm0 3.5h18M7 15h3M12 4.5h9v3',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  eye: 'M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  eyeOff: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM4 4l16 16',
  sun: 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.7-5.7 1.4-1.4M4.9 19.1l1.4-1.4m11.4 0 1.4 1.4M4.9 4.9l1.4 1.4M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  cloud: 'M7 18.5h10.5a4 4 0 0 0 .4-8 6 6 0 0 0-11.6-1.2A4.6 4.6 0 0 0 7 18.5Z',
  refresh: 'M20 11a8 8 0 0 0-13.8-5.2L4 8m0 0V4m0 4h4M4 13a8 8 0 0 0 13.8 5.2L20 16m0 0v4m0-4h-4',
  download: 'M12 4v11m0 0 4-4m-4 4-4-4M5 19h14',
  upload: 'M12 20V9m0 0 4 4m-4-4-4 4M5 5h14',
  chart: 'M4 19h16M7 16V9m5 7V5m5 11v-5',
  trash: 'M5 7h14M10 7V5h4v2m-7 0 .8 12h8.4L17 7',
  edit: 'M5 19h3l9.5-9.5a2 2 0 0 0-3-3L5 16v3Z',
  check: 'M5 12.5 10 17.5 19 7',
  chevron: 'm9 6 6 6-6 6',
  back: 'm15 6-6 6 6 6',
  social: 'M8.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3 19.5c0-2.8 2.5-5 5.5-5s5.5 2.2 5.5 5M16 14.6c2.8.2 5 2.3 5 4.9',
  learning: 'M3 8.5 12 4.5l9 4-9 4-9-4Zm3 5v4.2c0 .9 2.7 2.3 6 2.3s6-1.4 6-2.3V13.5M20 9.5v5',
  home: 'M4 11 12 4.5l8 6.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9Zm5.5 10v-6h5v6',
  insights: 'M4 19.5h16M7 16v-4m5 4V6m5 10V9',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3a8 8 0 0 0-.2-1.6l2-1.5-2-3.4-2.3 1a8 8 0 0 0-2.8-1.6L14.4 2H9.6l-.3 2.4a8 8 0 0 0-2.8 1.6l-2.3-1-2 3.4 2 1.5a8 8 0 0 0 0 3.2l-2 1.5 2 3.4 2.3-1a8 8 0 0 0 2.8 1.6l.3 2.4h4.8l.3-2.4a8 8 0 0 0 2.8-1.6l2.3 1 2-3.4-2-1.5c.1-.5.2-1 .2-1.6Z',
  clock: 'M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Zm0 3.5v4.5l3 1.8',
  calendar: 'M5 6.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1Zm3-2.5v4m8-4v4M4 11h16',
  pause: 'M9.5 5.5v13m5-13v13',
  play: 'M8 5.5 18 12 8 18.5v-13Z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Zm4 4.5a2 2 0 0 0 4 0',
  flag: 'M6 21V4m0 1h11l-2 4 2 4H6',
  search: 'M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm4.5 10.5L20 20',
  filter: 'M4 7h9m4 0h3M4 17h3m4 0h9M15 4.5v5M9 14.5v5',
  copy: 'M9 9h10v11H9V9Zm-4 6V4h10',
  food: 'M7 3v8a2 2 0 0 0 2 2v8M5 3v6m4-6v6m8-6c-2 0-3 2.5-3 5.5s1 4.5 3 4.5v8',
  podcast: 'M5 15v-3a7 7 0 0 1 14 0v3M5 14h2.5v5H6a1 1 0 0 1-1-1v-4Zm14 0h-2.5v5H18a1 1 0 0 0 1-1v-4Z',
  user: 'M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5 20c0-3.5 3-6 7-6s7 2.5 7 6',
  history: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4m4-.5V12l3 2',
  folder: 'M4 6.5h5l2 2.5h9V19H4V6.5Z',
  link: 'M10 14a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1 1m2 3.6a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1-1',
};

export default function Icon({ name, size = 18, style, ...rest }) {
  const d = PATHS[name];
  if (!d) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flex: 'none', ...style }}
      {...rest}
    >
      <path d={d} />
    </svg>
  );
}
