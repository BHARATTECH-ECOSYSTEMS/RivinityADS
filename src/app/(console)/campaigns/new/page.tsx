import { NewCampaignStart } from '@/features/advertiser/NewCampaignStart'

export default async function NewCampaignPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { id, step, group, ad } = await searchParams
  const key = typeof id === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(id) ? id : 'local'
  return (
    <NewCampaignStart
      key={[key, step, group, ad].join(':')}
      id={key}
      initialStep={[1, 2, 3].includes(Number(step)) ? Number(step) : 0}
      groupIndex={Number(group) || 0}
      adIndex={Number(ad) || 0}
    />
  )
}
