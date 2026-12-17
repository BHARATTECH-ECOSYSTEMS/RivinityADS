import { HomePage } from '@/components/Home/HomePage'
import { editorialFontVariables } from '@/components/landing-v2/fonts'

export default function ClassicHome() {
  return (
    <div className={`ra-landing ${editorialFontVariables}`}>
      <HomePage />
    </div>
  )
}