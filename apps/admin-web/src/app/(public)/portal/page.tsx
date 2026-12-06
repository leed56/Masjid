import { PortalClient } from './PortalClient'

export const metadata = { title: 'Member Portal — MasjidHub LK' }

export default function PortalPage({ searchParams }: { searchParams: { code?: string } }) {
  return <PortalClient prefillCode={searchParams.code ?? ''} />
}
