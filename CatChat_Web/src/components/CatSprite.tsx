import { useMemo } from 'react'
import { CAT_SPRITES, SPRITE_COLORS, getCatColor } from '../data/mockData'

interface CatSpriteProps {
  catId?: string
  color?: string
  size?: number
  className?: string
}

export default function CatSprite({ catId, color, size = 4, className = '' }: CatSpriteProps) {
  const colorKey = color || (catId ? getCatColor(catId) : 'orange')
  const palette = SPRITE_COLORS[colorKey] || SPRITE_COLORS.orange
  const sprite = CAT_SPRITES.orange // same shape, different colors

  const boxShadow = useMemo(() => {
    const shadows: string[] = []
    sprite.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell && palette[cell]) {
          shadows.push(`${x * size}px ${y * size}px 0 0 ${palette[cell]}`)
        }
      })
    })
    return shadows.join(',')
  }, [colorKey, size])

  const width = sprite[0].length * size
  const height = sprite.length * size

  return (
    <div
      className={className}
      style={{
        width: width,
        height: height,
        position: 'relative',
        imageRendering: 'pixelated',
      }}
    >
      <div
        style={{
          width: size,
          height: size,
          boxShadow,
          position: 'absolute',
          top: 0,
          left: 0,
        }}
      />
    </div>
  )
}
