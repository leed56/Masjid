const DEMO_EMAIL = (process.env.DEMO_USER_EMAIL || 'admin@noor.lk').toLowerCase()

export function isDemoEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase() === DEMO_EMAIL
}

export function assertNotDemo(email: string | null | undefined, actionName = 'This action') {
  if (isDemoEmail(email)) {
    throw new Error(`${actionName} is disabled in Demo Mode.`)
  }
}
