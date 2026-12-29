import type { ComponentType, ReactNode, SVGProps } from 'react'

const tones = { accent: 'bg-accent/12 text-accent', water: 'bg-water/12 text-water' }

/** Como `CardTitle`, para las tarjetas a media anchura de Inicio. */
export function CompactTitle({
  tone,
  Icon,
  as: Tag = 'h2',
  children,
}: {
  tone: keyof typeof tones
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  as?: 'h2' | 'p'
  children: ReactNode
}) {
  return (
    <Tag className="flex min-h-6 min-w-0 items-center gap-1.5 text-xs font-bold leading-tight min-[380px]:text-sm">
      <span aria-hidden className={`flex size-6 shrink-0 items-center justify-center rounded-md ${tones[tone]}`}>
        <Icon className="size-3.5" />
      </span>
      {children}
    </Tag>
  )
}
