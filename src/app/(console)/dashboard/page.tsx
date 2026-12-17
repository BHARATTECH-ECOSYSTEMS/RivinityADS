import { redirect } from 'next/navigation'

// The advertiser home now lives in Ads Manager; this keeps old links and bookmarks working.
export default function Page() {
  redirect('/overview')
}
