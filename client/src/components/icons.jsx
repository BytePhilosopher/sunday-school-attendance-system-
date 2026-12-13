// The app's own small icon set: one 20×20 grid, 1.6 stroke, round joins.
// Used only where a control has no text label (navigation, arrows, close, search, edit, sign out).

const icon = (paths) =>
  function Icon({ size = 20, className = '', ...rest }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className={`ic ${className}`}
        {...rest}
      >
        {paths}
      </svg>
    );
  };

// Home — a small church, like the app icon.
export const IcHome = icon(
  <>
    <path d="M10 1.8v3.4M8.6 3.2h2.8" />
    <path d="m2.8 10.2 7.2-4.7 7.2 4.7" />
    <path d="M4.5 9v8.2h11V9" />
    <path d="M8.5 17.2v-3.2a1.5 1.5 0 0 1 3 0v3.2" />
  </>
);

// Take attendance — a roll with one row ticked.
export const IcRoll = icon(
  <>
    <rect x="3.5" y="2.5" width="13" height="15" rx="2.5" />
    <path d="m6.5 7 1.3 1.3L10.2 6" />
    <path d="M12.5 7.2h1" />
    <path d="M6.5 11.5h7M6.5 14.5h4.5" />
  </>
);

// Monthly sheet — a ruled grid.
export const IcSheet = icon(
  <>
    <rect x="2.5" y="3.5" width="15" height="13" rx="2.5" />
    <path d="M2.5 8h15M7.5 8v8.5" />
    <path d="M12.5 8v8.5" />
  </>
);

// Members — two figures.
export const IcMembers = icon(
  <>
    <circle cx="7.5" cy="7" r="2.75" />
    <path d="M2.5 16.5a5 5 0 0 1 10 0" />
    <path d="M13 4.5a2.6 2.6 0 0 1 0 5" />
    <path d="M15 12.2a5 5 0 0 1 2.5 4.3" />
  </>
);

// Users — one figure with a small key ring.
export const IcUsers = icon(
  <>
    <circle cx="8" cy="6.5" r="3" />
    <path d="M2.5 17a5.5 5.5 0 0 1 8.2-4.8" />
    <circle cx="14.5" cy="13" r="1.8" />
    <path d="M14.5 14.8v2.7M14.5 16.3h1.3" />
  </>
);

export const IcKey = icon(
  <>
    <circle cx="7" cy="12.5" r="3.5" />
    <path d="m9.5 10 6-6M13.5 6l2 2" />
  </>
);

export const IcSignOut = icon(
  <>
    <path d="M11 3.5H5.5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2H11" />
    <path d="M8.5 10h8.5M14 7l3 3-3 3" />
  </>
);

export const IcChevronLeft = icon(<path d="M12 4.5 6.5 10l5.5 5.5" />);
export const IcChevronRight = icon(<path d="M8 4.5 13.5 10 8 15.5" />);
export const IcClose = icon(<path d="m5 5 10 10M15 5 5 15" />);

export const IcSearch = icon(
  <>
    <circle cx="8.75" cy="8.75" r="5.25" />
    <path d="m12.75 12.75 3.75 3.75" />
  </>
);

export const IcEdit = icon(
  <>
    <path d="M12.5 4.5 15.5 7.5 7 16H4v-3z" />
    <path d="M11 6l3 3" />
  </>
);
