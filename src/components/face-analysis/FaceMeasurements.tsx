import type { ReactNode } from 'react'
import type { FaceAnalysisMetric } from '@/types/face-analysis'
import ui from './FaceStudio.module.css'

export function FaceMeasurements({
  metrics, renderVisual, landmarkOnly,
}: {
  metrics: FaceAnalysisMetric[]
  renderVisual: (metric: FaceAnalysisMetric) => ReactNode
  landmarkOnly: boolean
}) {
  return (
    <>
      <p className={ui.eyebrow}>From your photo</p>
      <h3 className={ui.heading}>
        {metrics.length === 6 ? 'Six details' : 'Your features'}, <em>explained.</em>
      </h3>
      <p className={ui.body}>These proportions are estimates for styling. They can’t tell you the physical size of a frame.</p>
      <div className={ui.metrics}>
        {metrics.map(metric => (
          <article key={metric.id}>
            <h4>{metric.label}</h4>
            {renderVisual(metric)}
            <strong>{metric.value}</strong>
            <p className={ui.caption}>
              {metric.id === 'faceShape' ? `${metric.score}% ${landmarkOnly ? 'geometry match' : 'Match'}` : metric.caption}
            </p>
            <p className={ui.detail}>{metric.detail}</p>
          </article>
        ))}
      </div>
    </>
  )
}
