import type { SVGProps } from 'react'

function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    />
  )
}

export const CalendarIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="4" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
  </Icon>
)

export const ListIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon {...p}>
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
  </Icon>
)

export const ChartIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon {...p}>
    <path d="M4 20h16M6.5 20v-6M12 20V9M17.500 20V4" />
  </Icon>
)

export const HomeIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon {...p}>
    <path d="M4 10.5 12 4l8 6.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
    <path d="M9.500 20v-5.500h5V20" />
  </Icon>
)

export const DumbbellIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon {...p}>
    <path d="M3 10v4M6.500 7v10M17.500 7v10M21 10v4M6.500 12h11" />
  </Icon>
)

export const DropIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon {...p}>
    <path d="M12 3.500s-6 6.500-6 11a6 6 0 0 0 12 0c0-4.500-6-11-6-11z" />
  </Icon>
)

export const CapsuleIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon {...p}>
    <rect x="2.500" y="8.500" width="19" height="7" rx="3.500" transform="rotate(-45 12 12)" />
    <path d="m9.500 9.500 5 5" />
  </Icon>
)

export const StepsIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon {...p}>
    <path d="M5 8.500C5 5.500 6 3.500 8 3.500s3 2 3 4.500-1 3-1 5H6c0-2-1-2.500-1-4.500zM6.500 16.500h3.500v1a1.750 1.750 0 0 1-3.500 0zM13 12.500c0-2.500 1-4.500 3-4.500s3 2 3 5-1 2.500-1 4.500h-4c0-2-1-2.500-1-5zM14 21h3.500" />
  </Icon>
)

export const MoonIcon = (p: SVGProps<SVGSVGElement>) => (
  <Icon {...p}>
    <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" />
  </Icon>
)
