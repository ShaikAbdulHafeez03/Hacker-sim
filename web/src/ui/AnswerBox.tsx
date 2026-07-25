import { useState, type FormEvent } from 'react'

export const looseNormalise = (value: string): string =>
  value.toUpperCase().replace(/[^A-Z0-9]/g, '')

export const wordNormalise = (value: string): string =>
  value.trim().toUpperCase().replace(/\s+/g, ' ')

export interface AnswerBoxProps {
  label?: string
  placeholder?: string
  answer?: string | string[]
  /** Overrides `answer` when provided. */
  check?: (raw: string) => boolean
  normalise?: (value: string) => string
  onSolved: () => void
  onFailed: (value: string) => void
  buttonLabel?: string
  multiline?: boolean
  disabled?: boolean
  autoFocus?: boolean
}

export function AnswerBox({
  label = 'decrypted payload',
  placeholder = 'enter answer…',
  answer,
  check,
  normalise = looseNormalise,
  onSolved,
  onFailed,
  buttonLabel = 'transmit',
  multiline = false,
  disabled = false,
  autoFocus = true,
}: AnswerBoxProps) {
  const [value, setValue] = useState('')
  const [shake, setShake] = useState(0)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (disabled || !value.trim()) return

    const accepted = check
      ? check(value)
      : (Array.isArray(answer) ? answer : answer !== undefined ? [answer] : []).some(
          (candidate) => normalise(candidate) === normalise(value),
        )

    if (accepted) {
      onSolved()
    } else {
      onFailed(value)
      setShake((n) => n + 1)
      setValue('')
    }
  }

  return (
    <form onSubmit={submit} className="stack sm">
      <label className="field-label" htmlFor="answer-input">
        {label}
      </label>
      <div className="field-row" key={shake} style={shake ? { animation: 'shake 320ms' } : undefined}>
        {multiline ? (
          <textarea
            id="answer-input"
            className="textarea grow"
            placeholder={placeholder}
            value={value}
            disabled={disabled}
            autoFocus={autoFocus}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e)
            }}
          />
        ) : (
          <input
            id="answer-input"
            className="input grow"
            placeholder={placeholder}
            value={value}
            disabled={disabled}
            autoFocus={autoFocus}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => setValue(e.target.value)}
          />
        )}
        <button className="btn primary" type="submit" disabled={disabled || !value.trim()}>
          {buttonLabel}
        </button>
      </div>
    </form>
  )
}
