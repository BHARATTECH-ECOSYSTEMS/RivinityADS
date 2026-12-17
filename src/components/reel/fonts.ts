import { Geist_Mono, Hanken_Grotesk, Rethink_Sans } from 'next/font/google'

const display = Rethink_Sans({ variable: '--rl-display', subsets: ['latin'], weight: ['500', '600', '700', '800'] })
const body = Hanken_Grotesk({ variable: '--rl-body', subsets: ['latin'], weight: ['400', '500', '600'] })
const figures = Geist_Mono({ variable: '--rl-fig', subsets: ['latin'], weight: ['400', '500'] })

export const siteFonts = `${display.variable} ${body.variable} ${figures.variable}`
