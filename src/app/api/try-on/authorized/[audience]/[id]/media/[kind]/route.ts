import { GET as authorizedRead } from '@/app/api/private-try-on/[audience]/[id]/[kind]/route'

export const dynamic = 'force-dynamic'
export const maxDuration = 30
export const GET = authorizedRead
