jest.mock('@/data/neon-cloudflare', () => ({ getCloudflareSql: jest.fn() }))

import { getCloudflareSql } from '@/data/neon-cloudflare'
import { getConsumerTryOnHistory } from '@/data/protected-reads-cloudflare'

it('returns account totals independently of a filtered or empty page without extra reads', async () => {
  const counts = { total: 30, completed: 20, pending: 1, processing: 2, failed: 7 }
  const sql = jest.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: 7, ...counts }])
  ;(getCloudflareSql as jest.Mock).mockReturnValue(sql)

  const result = await getConsumerTryOnHistory({ userId: 'owner', status: 'FAILED', page: 3, limit: 12 })
  expect(result).toEqual({ tasks: [], total: 7, counts })
  expect(sql).toHaveBeenCalledTimes(2)
  const [parts, ...params] = sql.mock.calls[1]
  expect(parts.join('?')).toContain('WHERE "userId" = ?')
  expect(params.at(-1)).toBe('owner')
})
