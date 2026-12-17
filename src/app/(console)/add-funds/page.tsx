import { redirect } from 'next/navigation'

// Add funds now lives inside Ads Manager; this keeps old links and bookmarks working.
export default function Page() {
  redirect('/overview?view=billing&tab=funds')
}
