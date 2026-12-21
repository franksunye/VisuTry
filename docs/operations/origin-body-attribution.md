# Origin body attribution and public discovery rollout

Use one fixed production interval in Axiom. Use the same UTC boundaries, project and environment in Vercel Usage. Check for caps and ingestion gaps before comparing totals. Only aggregate the JSON after the message prefix. The existing logger also writes to Vercel, so select one source to avoid double counting.

```kusto
['visutry-logs']
| where message startswith "origin_body_bytes:"
| extend o = parse_json(substring(message, 18))
| summarize observations=count(),
    requestKnown=countif(isnotnull(o.requestDeclaredBytes)),
    requestBytes=sum(tolong(o.requestDeclaredBytes)),
    parsedForms=countif(isnotnull(o.uploadFileBytes)),
    fileBytes=sum(tolong(o.uploadFileBytes)),
    responseKnown=countif(isnotnull(o.responseDeclaredBytes)),
    responseBytes=sum(tolong(o.responseDeclaredBytes))
  by route=tostring(o.route), status=tostring(o.httpStatus)
```

- Check `message startswith "origin_body_bytes_capped:"` separately. Each production function instance emits up to 120 records per route per minute, plus one cap warning. An incomplete window cannot establish totals. Log transport is best effort.
- For the two consumer submissions, declared bytes include multipart framing. Parsed file sizes are a cross-check within that request, never additive. Unknown values remain null. An authentication rejection can have a declared length without any parsed files.
- Media 200 has the exact application payload length from the private response. An empty 307 has zero application body bytes. Exclude subsequent object delivery from this endpoint. No request or response stream is read by instrumentation.
- Divide each route's known bytes by known bytes in that direction across these three routes only. Report missing observations. Vercel Fast Origin Transfer is measured independently. Headers, encoding, infrastructure, other routes and transfer completion are outside this measurement. Do not project route billing percentages from this sample.

## Release checks

Check both the production Vercel SHA and the public Worker. Test anonymous canonical GET twice at the same edge, compare canonical, alternates, structured data and XML, then check Flight and authenticated bypass. HTML retains its one-hour bound. The three static maps use a Worker-version cache key, a one-hour initial phase and a separate six-hour stable cache. Missing metadata keeps storage at one hour. The browser receives no new freshness lifetime. Dynamic XML stays on Vercel. Keep tag purge on publication, particularly for Vercel-only changes.

Compare hourly ISR read units by route and directional origin transfer over matched windows, accounting for traffic volume. Check Worker invocation headroom, errors and stale content. On a regression, revert this change through main, restore the previous Worker route set, and invalidate the discovery tag via the existing release flow. No database, DNS or auth migration is involved.
