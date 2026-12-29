import type { ComponentType, ReactNode, SVGProps } from 'react'

const tones = {
  accent: 'bg-accent/12 text-accent',
  water: 'bg-water/12 text-water',
  sleep: 'bg-sleep/12 text-sleep',
  pill: 'bg-pill/12 text-pill',
}

/** Título de tarjeta con el icono y el color de su dato (agua, sueño…). */
export function CardTitle({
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
    <Tag className="flex items-center gap-2 text-base font-bold">
      <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>
        <Icon className="size-[18px]" />
      </span>
      {children}
    </Tag>
  )
}
