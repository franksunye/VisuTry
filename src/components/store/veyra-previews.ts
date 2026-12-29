type Style = 'Rowan' | 'Lane'
export type Looks = Record<Style, string>

// The server owns catalog eligibility, photo validation and the session-scoped
// URLs. Never turn an arbitrary catalog item into a live generation request.
export async function prepareLooks(
  slug: string, session: string, token: string, batch: string,
  frames: { id: string; name: string; shape: string }[], signal: AbortSignal,
): Promise<Looks> {
  const picks = (['Rowan','Lane'] as const).map(name => {
    const frame = frames.find(f => f.name === 'VT ' + name && f.shape === (name === 'Lane' ? 'rectangle' : 'round'))
    if (!frame?.id) throw new Error('Unavailable')
    return { name, id: frame.id }
  })
  const frameIds = picks.map(f => f.id)
  if (new Set(frameIds).size !== 2) throw new Error('Unavailable')
  const post = async (action: string, body: Record<string, unknown>) => {
    const res = await fetch('/api/store/sessions/' + action, {
      method: 'POST', signal, headers: { 'Content-Type':'application/json' },
      body: JSON.stringify({ merchantSlug: slug, merchantSessionId: session, locale:'en',
        deviceType: window.innerWidth <= 768 ? 'mobile' : 'desktop', ...body }),
    })
    const json = await res.json()
    if (!res.ok || !json.success) throw new Error('Unable to prepare demo')
    return json.data
  }
  await post('select-frames', { frameIds, clientActionId: 'sel:' + session + ':' + batch })
  const urls: Looks = { Rowan:'', Lane:'' }
  // Serial writes to a shared decision result. Retrying the same batch reuses IDs.
  for (const {id, name} of picks) {
    const data = await post('try-on', { merchantFrameId:id, batchId:batch,
      clientSubmissionId:batch + ':' + id, decisionResultToken:token })
    if (data?.source !== 'PREPARED_DEMO' || data.disclosure !== 'PREPARED_DEMO'
      || data.sourceRef?.assetKey !== 'visutry-demo-v1-vt-' + name.toLowerCase() + '-approved-local'
      || (data.merchantFrameId && data.merchantFrameId !== id)
      || typeof data.imageUrl !== 'string' || !data.imageUrl) throw new Error('Invalid preview')
    const img = new Image()
    img.src = data.imageUrl
    await img.decode()
    signal.throwIfAborted()
    urls[name] = data.imageUrl
  }
  await post('compare', { frameIds, clientActionId:'compare:' + session + ':' + batch })
  return urls
}
