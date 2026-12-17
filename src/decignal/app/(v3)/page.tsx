import V3Layout from './layout'
import { HomeChanges, HomeDesk, HomeFor, HomeHero, HomeSources, HomeStages, HomeStart } from "@/decignal/components/rb/home/Home"
export default function Home(){return <V3Layout home>
        <HomeHero />
        <HomeDesk felt />
        <HomeSources />
        <HomeStart felt />
        <HomeFor />
        <HomeChanges />
        <HomeStages />
</V3Layout>}
