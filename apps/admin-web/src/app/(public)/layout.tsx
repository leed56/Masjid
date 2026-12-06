// Public routes — no auth required, no admin sidebar
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
