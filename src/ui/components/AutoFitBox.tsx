import React, { useLayoutEffect, useRef, useState } from 'react';

interface AutoFitBoxProps {
  children: React.ReactNode;
  /** Re-run measurement whenever this key changes (e.g. questionId + language). */
  fitKey: string;
  className?: string;
  minFontPx?: number;
  maxFontPx?: number;
}

/**
 * Automatically shrinks font size smoothly so long K3 statements (tables, logs,
 * state transition diagrams) always fit inside the available single-screen area
 * with zero vertical or horizontal scrolling.
 */
export const AutoFitBox: React.FC<AutoFitBoxProps> = ({
  children,
  fitKey,
  className = '',
  minFontPx = 10,
  maxFontPx = 15,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fontPx, setFontPx] = useState(maxFontPx);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    const fit = () => {
      const availableH = container.clientHeight;
      if (availableH <= 0) return;

      let size = maxFontPx;
      content.style.fontSize = `${size}px`;
      content.style.lineHeight = `${Math.round(size * 1.3)}px`;

      while (size > minFontPx && content.scrollHeight > availableH) {
        size -= 0.5;
        content.style.fontSize = `${size}px`;
        content.style.lineHeight = `${Math.round(size * 1.28)}px`;
      }
      setFontPx(size);
    };

    fit();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(fit);
      observer.observe(container);
      return () => observer.disconnect();
    }
    return undefined;
  }, [fitKey, minFontPx, maxFontPx]);

  return (
    <div ref={containerRef} className={`min-h-0 flex-1 overflow-hidden flex flex-col justify-center ${className}`}>
      <div
        ref={contentRef}
        style={{ fontSize: `${fontPx}px`, lineHeight: `${Math.round(fontPx * 1.28)}px` }}
        className="w-full"
      >
        {children}
      </div>
    </div>
  );
};
