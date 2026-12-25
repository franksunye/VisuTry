// Render with React outside Playwright's component-test JSX transform.
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TryOnResultImage, TryOnThumbnail } from '../../src/components/OptimizedImage'
import { tryOnMediaPath } from '../../src/lib/tryon-media'

Object.assign(globalThis, { React })
process.env.VERCEL_ENV = 'production'
const src = tryOnMediaPath('synthetic', 'result')
const resultHtml = renderToStaticMarkup(React.createElement(TryOnResultImage, { src, useFill: true }))
const historyHtml = renderToStaticMarkup(React.createElement(TryOnThumbnail, { src, priority: true }))
process.stdout.write(JSON.stringify({ src, resultHtml, historyHtml }))
