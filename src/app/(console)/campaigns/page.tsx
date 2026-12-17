import { redirect } from 'next/navigation'

// The campaign list now lives in Ads Manager; this keeps old links and bookmarks working.
export default function Page() {
  redirect('/overview?view=campaigns')
}
