// The app's own icon set: 24-unit line drawings at a 1.7 stroke, round caps
// and joins, drawn in currentColor. One component per meaning, and one icon
// per screen for every navigation that names it.

import type { ReactElement, SVGProps } from "react";
import type { Screen } from "../routes";

export type IconProps = { size?: number } & Omit<SVGProps<SVGSVGElement>, "width" | "height">;
export type Icon = (p: IconProps) => ReactElement;

const icon = (paths: ReactElement): Icon =>
  function Drawn({ size = 22, ...rest }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        {...rest}
      >
        {paths}
      </svg>
    );
  };

export const Home = icon(<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" />);
export const TrendUp = icon(
  <>
    <path d="m4 17 5-5 4 4 7-8" />
    <path d="M15 8h5v5" />
  </>,
);
export const Card = icon(
  <>
    <rect x="3" y="6" width="18" height="13" rx="2.5" />
    <path d="M3 10h18M7 15h4" />
  </>,
);
export const Bars = icon(<path d="M4 20V11M10 20V5M16 20v-7M21 20H3" />);
export const Receipt = icon(
  <>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8h6M9 12h6" />
  </>,
);
export const Calendar = icon(
  <>
    <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </>,
);
export const Stack = icon(
  <>
    <ellipse cx="12" cy="6" rx="7.5" ry="2.8" />
    <path d="M4.5 6v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6" />
    <path d="M4.5 12v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-6" />
  </>,
);
export const Dots = icon(
  <>
    <circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none" />
  </>,
);
export const ChevronRight = icon(<path d="m9 6 6 6-6 6" />);
export const ChevronLeft = icon(<path d="m15 6-6 6 6 6" />);
export const Close = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const SignIn = icon(
  <>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <path d="M4 12h11M11 8l4 4-4 4" />
  </>,
);
export const SignOut = icon(
  <>
    <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
    <path d="M9 12h11M16 8l4 4-4 4" />
  </>,
);
export const Person = icon(
  <>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
  </>,
);
export const Refresh = icon(
  <>
    <path d="M20 12a8 8 0 1 1-2.3-5.7" />
    <path d="M20 4v5h-5" />
  </>,
);
export const Alert = icon(
  <>
    <path d="M12 4 2.8 19.5h18.4z" />
    <path d="M12 10v4.5M12 17.2v.1" />
  </>,
);
export const Offline = icon(
  <>
    <path d="M7 18h10.5a3.5 3.5 0 0 0 .6-6.95A5.5 5.5 0 0 0 7.6 9.1 4.5 4.5 0 0 0 7 18z" />
    <path d="M4 4l16 16" />
  </>,
);
export const Search = icon(
  <>
    <circle cx="11" cy="11" r="6" />
    <path d="m20 20-4.2-4.2" />
  </>,
);
export const Key = icon(
  <>
    <circle cx="8" cy="15" r="4" />
    <path d="m11 12 8-8M16 7l2.5 2.5M14 9l2 2" />
  </>,
);
export const Clock = icon(
  <>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4.5l3 1.8" />
  </>,
);
export const Document = icon(
  <>
    <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
    <path d="M14 3v5h5" />
  </>,
);
export const Folder = icon(<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />);
export const External = icon(<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />);
export const Sigma = icon(<path d="M17 5H7l5 7-5 7h10" />);

export const Payslip = icon(<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3" />);
export const Briefcase = icon(<path d="M3 8h18v11H3zM9 8V5h6v3M3 13h18" />);
export const Building = icon(<path d="M5 21V5l7-2v18M12 8h7v13M3 21h18M8 8h1M8 12h1M8 16h1M15 12h1M15 16h1" />);
export const ICONS: Record<Screen, Icon> = {
  overview: Home,
  income: TrendUp,
  payments: Card,
  wages: Payslip,
  gains: Bars,
  business: Briefcase,
  rental: Building,
  deductions: Receipt,
  year: Calendar,
  sources: Stack,
  documents: Folder,
  more: Dots,
};
