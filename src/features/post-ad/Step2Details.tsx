'use client'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { AlignLeft, FileText, Image, MapPin, User, type LucideIcon } from 'lucide-react'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { Checkbox } from '../../components/ui/Checkbox'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/primitives/accordion'
import { PhotoUpload } from './PhotoUpload'
import type { StepProps } from './types'

function Section({
  title,
  icon: Icon,
  open,
  children,
}: {
  title: string
  icon: LucideIcon
  open?: boolean
  children: ReactNode
}) {
  return (
    <Accordion type="single" collapsible defaultValue={open ? title : undefined}>
      <AccordionItem value={title} className="rounded-lg border border-black/10 bg-white last:border-b">
      <AccordionTrigger className="px-4 py-3 text-sm font-medium hover:no-underline">
        <span className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ra-soft,_#F3F1EC)] text-[var(--ra-ink,_#111827)]">
            <Icon className="h-4 w-4" aria-hidden />
          </span>
          {title}
        </span>
      </AccordionTrigger>
      <AccordionContent className="border-t border-black/10 p-4">{children}</AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p role="alert" className="mt-1 text-sm text-red-600">
      {message}
    </p>
  )
}

export function Step2Details({ data, update }: StepProps) {
  const [touched, setTouched] = useState({ title: false, price: false })

  const errors = {
    title: data.title.trim() === '' ? 'Enter a title' : undefined,
    price:
      data.price.trim() === ''
        ? 'Enter a price'
        : Number(data.price) <= 0
          ? 'Price must be greater than 0'
          : undefined,
  }

  return (
    <div>
      <h2 className="text-base font-semibold">Listing details</h2>
      <p className="mt-1 text-sm text-[var(--ra-ink-secondary,_#4B5563)]">Create your ad by entering detailed information.</p>

      <div className="mt-3 flex flex-col gap-2">
        <Section title="Contact information" icon={User}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input compact label="Name" placeholder="Your name" />
            <Input compact label="Phone" type="tel" placeholder="+91" />
          </div>
        </Section>

        <Section title="Ad information" icon={FileText} open>
          <div className="grid gap-3 sm:grid-cols-2">
            <div
              className="sm:col-span-2"
              onBlur={() => setTouched((t) => ({ ...t, title: true }))}
            >
              <Input
                compact
                label="Title *"
                placeholder="Enter ad title"
                value={data.title}
                onChange={(e) => update({ title: e.target.value })}
              />
              {touched.title && <FieldError message={errors.title} />}
            </div>
            <div onBlur={() => setTouched((t) => ({ ...t, price: true }))}>
              <Input
                compact
                label="Price *"
                type="number"
                placeholder="0.00"
                value={data.price}
                onChange={(e) => update({ price: e.target.value })}
              />
              {touched.price && <FieldError message={errors.price} />}
            </div>
            <Select
              compact
              label="Currency"
              value={data.currency}
              onChange={(e) => update({ currency: e.target.value })}
              options={[
                { value: 'inr', label: 'INR (₹)' },
                { value: 'usd', label: 'USD ($)' },
              ]}
            />
          </div>
        </Section>

        <Section title="Ad description" icon={AlignLeft}>
          <label htmlFor="desc" className="text-sm font-medium text-[var(--ra-ink,_#111827)]">Description</label>
          <textarea
            id="desc"
            rows={2}
            value={data.description}
            onChange={(e) => update({ description: e.target.value })}
            placeholder="Describe your ad"
            className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-1.5 text-sm placeholder:text-[var(--ra-ink-secondary,_#4B5563)] focus:outline-none focus:ring-2 focus:ring-[var(--ra-violet,_#7C3AED)]"
          />
        </Section>

        <Section title="Upload photos" icon={Image}>
          <PhotoUpload />
        </Section>

        <Section title="Ad location" icon={MapPin}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input compact label="City" placeholder="City" />
            <Input compact label="Area" placeholder="Area or locality" />
          </div>
        </Section>
      </div>

      <div className="mt-3">
        <Checkbox
          label="By clicking Publish, you agree to our Terms of Use and Privacy Policy and confirm you are the rightful owner of this item."
          checked={data.terms}
          onChange={(e) => update({ terms: e.target.checked })}
        />
      </div>
    </div>
  )
}
