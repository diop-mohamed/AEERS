type LogoProps = {
  className?: string
  imageClassName?: string
  alt?: string
}

export default function Logo({ className = '', imageClassName = '', alt = 'Logo AEERS' }: LogoProps) {
  return <span className={`brand-mark ${className}`}>
    <img className={`brand-mark__image ${imageClassName}`} src="/logo-aeers/logo-aeers.png" alt={alt} />
  </span>
}