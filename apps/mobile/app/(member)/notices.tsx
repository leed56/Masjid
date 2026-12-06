import { Redirect } from 'expo-router'

// Notices are shown under the Announcements tab (member-scoped).
export default function NoticesScreen() {
  return <Redirect href="/(member)/announcements" />
}
