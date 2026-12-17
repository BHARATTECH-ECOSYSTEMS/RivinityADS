import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

type InfoPageProps = {
  title: string
  description: string
  benefits: { title: string; description: string }[]
  steps: string[]
}

export function InfoPage({ title, description, benefits, steps }: InfoPageProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
      <section className="py-16 text-center sm:py-20">
        <Badge tone="brand">RivinityADS</Badge>
        <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-bold tracking-tight text-[var(--ra-ink)] sm:text-5xl">
          {title}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-[var(--ra-ink-secondary)]">
          {description}
        </p>
        <ButtonLink href="/signup" className="mt-7 !rounded-full !bg-black !text-white hover:!bg-black">Get started</ButtonLink>
      </section>

      <section aria-labelledby="benefits-heading" className="py-8">
        <h2 id="benefits-heading" className="text-center text-2xl font-bold text-[var(--ra-ink)]">
          Built for your goals
        </h2>
        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {benefits.map((benefit) => (
            <Card key={benefit.title} className="!border-black/8 p-6">
              <h3 className="text-lg font-semibold text-[var(--ra-ink)]">{benefit.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--ra-ink-secondary)]">{benefit.description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="steps-heading" className="py-12">
        <h2 id="steps-heading" className="text-center text-2xl font-bold text-[var(--ra-ink)]">
          How it works
        </h2>
        <ol className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step}>
              <Card className="!border-black/8 flex h-full items-center gap-3 p-5">
                <Badge tone="brand" aria-label={`Step ${index + 1}`}>
                  {index + 1}
                </Badge>
                <span className="text-sm font-medium text-[var(--ra-ink)]">{step}</span>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section className="py-10 text-center">
        <h2 className="text-2xl font-bold text-[var(--ra-ink)]">Ready to get started?</h2>
        <p className="mt-2 text-sm text-[var(--ra-ink-secondary)]">Create an account to explore RivinityADS.</p>
        <ButtonLink href="/signup" className="mt-5 !rounded-full !bg-black !text-white hover:!bg-black">Create your account</ButtonLink>
      </section>
    </div>
  )
}
