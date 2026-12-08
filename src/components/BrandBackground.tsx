import type { CSSProperties, ReactNode } from 'react';
import { ShieldMark } from './ShieldMark';
import './BrandBackground.css';

interface Particle {
  x: number;
  y: number;
  size: number;
  delay: number;
  duration: number;
}

/** Posições fixas (pseudoaleatórias e determinísticas) para as partículas. */
function makeParticles(count: number): Particle[] {
  let seed = 7;
  const next = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: count }, () => ({
    x: Math.round(next() * 1000) / 10,
    y: Math.round(next() * 1000) / 10,
    size: 1 + Math.round(next() * 25) / 10,
    delay: Math.round(next() * 120) / 10,
    duration: 9 + Math.round(next() * 90) / 10,
  }));
}

const PARTICLES = makeParticles(42);

interface Props {
  children: ReactNode;
  /** Classe extra no contêiner que rola (o fundo fica fixo atrás). */
  className?: string;
}

/**
 * Fundo da marca para as páginas públicas (início e login): obsidiana com
 * brilho violeta, partículas discretas e o 盾 como marca d'água.
 */
export function BrandBackground({ children, className }: Props) {
  return (
    <div className={className ? `brand-page ${className}` : 'brand-page'}>
      <div className="brand-bg" aria-hidden="true">
        <div className="brand-glow" />
        <div className="brand-grid" />
        <div className="brand-watermark">
          <ShieldMark size={100} />
        </div>
        <div className="brand-particles">
          {PARTICLES.map((p, i) => (
            <span
              key={i}
              style={
                {
                  '--x': `${p.x}%`,
                  '--y': `${p.y}%`,
                  '--size': `${p.size}px`,
                  '--delay': `${p.delay}s`,
                  '--duration': `${p.duration}s`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      </div>
      <div className="brand-content">{children}</div>
    </div>
  );
}
