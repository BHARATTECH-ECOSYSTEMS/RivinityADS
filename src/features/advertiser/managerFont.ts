import { Geist } from 'next/font/google'

// One UI face for the whole console (Ads Manager, Publisher, Admin): crisp at 12-14px, with
// tabular figures for the money and count columns. Loaded once and shared by both layouts.
export const managerFont = Geist({ subsets: ['latin'], variable: '--manager-font', display: 'swap' })
