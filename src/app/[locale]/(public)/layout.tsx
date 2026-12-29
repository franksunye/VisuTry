import { ConsumerShell } from '@/components/consumer/ConsumerShell'
import { PublicHeader } from '@/components/layout/PublicHeader'
import { Footer } from '@/components/layout/Footer'
import { HomeStructuredData } from '@/components/seo/HomeStructuredData'

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <HomeStructuredData />
      <ConsumerShell>
        <PublicHeader />
        <div className="flex-grow">{children}</div>
        <Footer />
      </ConsumerShell>
    </>
  )
}
