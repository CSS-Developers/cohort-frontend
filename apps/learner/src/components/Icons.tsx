type IconProps = { className?: string };

const iconProps = (className?: string) => ({
  className,
  width: "1em",
  height: "1em",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  strokeWidth: 2,
  "aria-hidden": true,
});

export function ArrowLeft({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="m12 19l-7-7l7-7m7 7H5" /></svg>;
}

export function ArrowRight({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M5 12h14m-7-7l7 7l-7 7" /></svg>;
}

export function ChevronDown({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="m6 9l6 6l6-6" /></svg>;
}

export function LayoutDashboard({ className }: IconProps) {
  return <svg {...iconProps(className)}><g><rect width="7" height="9" x="3" y="3" rx="1" /><rect width="7" height="5" x="14" y="3" rx="1" /><rect width="7" height="9" x="14" y="12" rx="1" /><rect width="7" height="5" x="3" y="16" rx="1" /></g></svg>;
}

export function BookOpen({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M12 5v16m8.001-2A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2a5 5 0 0 1 4-2z" /></svg>;
}

export function Clock({ className }: IconProps) {
  return <svg {...iconProps(className)}><g><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></g></svg>;
}

export function LogOut({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="m16 17l5-5l-5-5m5 5H9m0 9H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /></svg>;
}

export function Check({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="m20 6l-11 11l-5-5" /></svg>;
}

export function Lock({ className }: IconProps) {
  return <svg {...iconProps(className)}><rect width="16" height="11" x="4" y="11" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
}

export function CircleDot({ className }: IconProps) {
  return <svg {...iconProps(className)}><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="2" /></svg>;
}

export function FileCheck({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="m9 15l2 2l4-4" /></svg>;
}

export function Terminal({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="m4 17l6-6l-6-6m8 14h8" /></svg>;
}

export function FolderCode({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /><path d="m9 13l2 2l-2 2m6-4l-2 2l2 2" /></svg>;
}

export function RotateCcw({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M3 12a9 9 0 1 0 9-9a9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>;
}

export function Award({ className }: IconProps) {
  return <svg {...iconProps(className)}><circle cx="12" cy="8" r="6" /><path d="M15.477 12.89 17 22l-5-3l-5 3l1.523-9.11" /></svg>;
}

export function Download({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></svg>;
}

export function Copy({ className }: IconProps) {
  return <svg {...iconProps(className)}><rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg>;
}

export function ExternalLink({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>;
}

export function QrCode({ className }: IconProps) {
  return <svg {...iconProps(className)}><rect width="5" height="5" x="3" y="3" rx="1" /><rect width="5" height="5" x="16" y="3" rx="1" /><rect width="5" height="5" x="3" y="16" rx="1" /><path d="M21 16h-3a2 2 0 0 0-2 2v3m6 0v.01M21 21v-1M12 7v3a2 2 0 0 1-2 2H7m0 4h.01M12 12h.01M12 16v.01M12 21v-1" /></svg>;
}

export function Linkedin({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" /><rect width="4" height="12" x="2" y="9" /><circle cx="4" cy="4" r="2" /></svg>;
}

export function Bell({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" /></svg>;
}

export function ShieldCheck({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></svg>;
}

export function KeyRound({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" /><circle cx="16.5" cy="7.5" r=".5" fill="currentColor" /></svg>;
}

export function AlertTriangle({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>;
}

export function Trash({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>;
}

export function Plus({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M5 12h14" /><path d="M12 5v14" /></svg>;
}

export function Search({ className }: IconProps) {
  return <svg {...iconProps(className)}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>;
}

export function X({ className }: IconProps) {
  return <svg {...iconProps(className)}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>;
}
