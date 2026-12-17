import V3Layout from './layout'
import {AboutHero,AboutFaq,ContactNext} from '../../components/rb/Sections'
import {HomeDesk,HomeSources,HomeStart,HomeChanges} from '../../components/rb/home/Home'
import {Sizes} from '@/components/site/Sizes'
import {TagBlock} from '@/components/site/PublishersPage'
import {Earnings} from '@/components/site/Earnings'
import {siteFonts} from '@/components/reel/fonts'
import type {pages} from '../../components/rb/sections-data'

export function PublicPage({page}:{page:keyof typeof pages}){
return <V3Layout>
<AboutHero page={page}/>
{page==='advertisers' && <><HomeDesk/><HomeStart/><AboutFaq/></>}
{page==='formats' && <><HomeSources detail/><div className={'rl '+siteFonts}><Sizes/></div></>}
{page==='publishers' && <><ContactNext/><HomeChanges publisher/><div className={'rl '+siteFonts}><TagBlock/><Earnings/></div></>}
{page==='contact' && <AboutFaq/>}
</V3Layout>
}
