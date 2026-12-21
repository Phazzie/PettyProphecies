import type React from "react"

interface ErrorAnnouncerProps {
  errors: Record<string, string>
}

export const ErrorAnnouncer: React.FC<ErrorAnnouncerProps> = ({ errors }) => {
  const announcement = Object.values(errors).filter(Boolean).join(". ")

  return (
    <div aria-live="polite" className="sr-only" role="status">
      {announcement}
    </div>
  )
}

