import { useState, type ReactNode } from 'react'

export function Panel({
  title,
  sub,
  right,
  className = '',
  bodyClassName = '',
  children,
}: {
  title: string
  sub?: string
  right?: ReactNode
  className?: string
  bodyClassName?: string
  children: ReactNode
}) {
  return (
    <div className={`panel ${className}`}>
      <div className="panel-title">
        <span>
          {title}
          {sub ? <span className="sub"> {sub}</span> : null}
        </span>
        {right}
      </div>
      <div className={`panel-body ${bodyClassName}`}>{children}</div>
    </div>
  )
}

export function Tag({ children, accent = false }: { children: ReactNode; accent?: boolean }) {
  return <span className={`tag ${accent ? 'accent' : ''}`}>{children}</span>
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="stat">
      <div className="value">{value}</div>
      <div className="label">{label}</div>
    </div>
  )
}

/** Monospace block with a one-click copy affordance. */
export function DataBlock({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  const copy = () => {
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1400)
      },
      () => setCopied(false),
    )
  }

  return (
    <div className="stack sm">
      {label ? (
        <div className="row spread">
          <span className="field-label" style={{ margin: 0 }}>
            {label}
          </span>
          <button className="btn ghost small" onClick={copy} type="button">
            {copied ? 'copied' : 'copy'}
          </button>
        </div>
      ) : null}
      <div className="mono-block selectable">{text}</div>
    </div>
  )
}

export function Divider() {
  return <hr className="rule" />
}

export function SectionHeading({ children }: { children: ReactNode }) {
  return <div className="section-heading">{children}</div>
}
