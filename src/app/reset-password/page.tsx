import { AuthForm } from '@/components/landing/AuthForm'
import { AuthLayout } from '@/components/landing/AuthLayout'

export default function ResetPasswordPage() {
  return (
    <AuthLayout mode="reset">
      <AuthForm mode="reset-password" />
    </AuthLayout>
  )
}
