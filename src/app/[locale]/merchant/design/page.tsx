import Link from 'next/link'
import { requireMerchantWorkspaceContext } from '@/modules/merchant/application/merchant-workspace-context'
import { merchantWorkspaceHref } from '@/modules/merchant/application/merchant-workspace-routes'
import { getDesignState } from '@/modules/merchant/application/store-design'
import { previewMerchantStore } from '@/modules/merchant/application/merchant-onboarding'
import { prisma } from '@/lib/prisma'
import { StudioClient } from '@/components/design/StudioClient'

export const dynamic = 'force-dynamic'

export default async function StoreDesignPage({
  params,
  searchParams,
}: {
  params: { locale: string }
  searchParams?: { merchantId?: string }
}) {
  const {
    userId,
    selectedMerchantId: merchantId,
    merchants,
  } = await requireMerchantWorkspaceContext({ locale: params.locale, merchantId: searchParams?.merchantId })
  const merchant = merchants.find((m) => m.id === merchantId)!
  const backHref = merchantWorkspaceHref({ section: 'home', locale: params.locale, merchantId })
  const where = { merchantId, type: 'STORE' as const }
  // Match the canonical Store target, never accept a different merchant's experience id from the URL.
  const store =
    (await prisma.experience.findFirst({
      where: { ...where, status: 'ACTIVE' },
      orderBy: [{ slug: 'asc' }, { updatedAt: 'desc' }],
      select: { id: true, status: true },
    })) ??
    (await prisma.experience.findFirst({
      where: { ...where, status: 'DRAFT' },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, status: true },
    }))
  if (!store || merchant.slug === 'visutry-demo-optical')
    return (
      <main className="mx-auto max-w-xl px-6 py-24">
        <h1 className="text-3xl font-bold">Design Studio</h1>
        <p className="my-5">
          {store
            ? 'The public sample store uses a fixed demonstration design. Choose your own workspace to customize a storefront.'
            : 'Create your Store before choosing a theme. You can start with a private draft.'}
        </p>
        <Link href={backHref} className="font-bold text-blue-700">
          Return to your workspace
        </Link>
      </main>
    )
  const [initial, preview] = await Promise.all([
    getDesignState(userId, merchantId, store.id),
    previewMerchantStore({ actor: { actorType: 'HUMAN', actorId: userId, merchantId }, storeId: store.id }),
  ])
  return (
    <StudioClient
      key={merchantId + ':' + store.id}
      endpoint={`/api/merchant/${encodeURIComponent(merchantId)}/store/${encodeURIComponent(store.id)}/design`}
      initial={initial}
      frames={preview.frames.map(({ id, name, imageUrl, shape }) => ({
        id,
        name,
        imageUrl: imageUrl || '',
        shape,
      }))}
      canEdit={merchant.role === 'OWNER'}
      active={store.status === 'ACTIVE'}
      backHref={backHref}
      storeName={merchant.name}
    />
  )
}
