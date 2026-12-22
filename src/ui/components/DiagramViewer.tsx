import React from 'react';
import { BUNDLED_DIAGRAMS } from '../../assets/diagrams';

interface DiagramViewerProps {
  mediaKey: string | null;
  alt: string;
}

/**
 * Renders local bundled SVG diagrams (zero CDN) sized fluidly to fit inside zero-scroll cards.
 */
export const DiagramViewer: React.FC<DiagramViewerProps> = ({ mediaKey, alt }) => {
  if (!mediaKey) return null;
  const src = BUNDLED_DIAGRAMS[mediaKey];
  if (!src) return null;

  return (
    <div className="w-full rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface-lowest)] p-1.5 flex items-center justify-center">
      <img
        src={src}
        alt={alt}
        className="max-h-[130px] w-auto max-w-full object-contain"
        draggable={false}
      />
    </div>
  );
};
