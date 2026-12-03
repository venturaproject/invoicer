type CustomerAvatarProps = {
  logoDataUrl?: string
  alt?: string
  className: string
}

const defaultLogo = `${import.meta.env.BASE_URL}customer-default.svg`

export function CustomerAvatar({ logoDataUrl, alt = '', className }: CustomerAvatarProps) {
  return (
    <img
      src={logoDataUrl || defaultLogo}
      alt={alt}
      className={className}
      onError={(event) => {
        event.currentTarget.onerror = null
        event.currentTarget.src = defaultLogo
      }}
    />
  )
}
