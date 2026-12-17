import { redirect } from 'next/navigation'

// Conversion tracking now lives inside Ads Manager; this keeps old links and bookmarks working.
export default function Page() {
  redirect('/overview?view=events')
}
