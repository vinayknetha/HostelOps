import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';

let mermaidInitialized = false;

function initMermaid(isDark: boolean) {
  mermaid.initialize({
    startOnLoad: false,
    theme: isDark ? 'dark' : 'default',
    securityLevel: 'loose',
    flowchart: {
      useMaxWidth: true,
      htmlLabels: true,
      curve: 'basis',
    },
  });
  mermaidInitialized = true;
}

interface MermaidDiagramProps {
  chart: string;
  className?: string;
}

const MermaidDiagram: React.FC<MermaidDiagramProps> = ({ chart, className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const idRef = useRef(`mermaid-${Math.random().toString(36).slice(2, 9)}`);

  useEffect(() => {
    const render = async () => {
      if (!containerRef.current) return;
      const isDark = document.documentElement.classList.contains('dark');
      if (!mermaidInitialized) initMermaid(isDark);

      try {
        // Re-init with current theme
        mermaid.initialize({
          startOnLoad: false,
          theme: isDark ? 'dark' : 'default',
          securityLevel: 'loose',
          flowchart: { useMaxWidth: true, htmlLabels: true, curve: 'basis' },
        });

        const { svg } = await mermaid.render(idRef.current, chart.trim());
        containerRef.current.innerHTML = svg;
        setError(null);
      } catch (err) {
        console.error('Mermaid render error:', err);
        setError(err instanceof Error ? err.message : 'Failed to render diagram');
        // Clean up any error elements mermaid may have left
        const errorEl = document.getElementById(`d${idRef.current}`);
        if (errorEl) errorEl.remove();
      }
    };

    render();
  }, [chart]);

  if (error) {
    return (
      <div className={`p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-600 dark:text-red-400 ${className || ''}`}>
        Failed to render diagram: {error}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`overflow-x-auto [&>svg]:mx-auto ${className || ''}`}
    />
  );
};

export default MermaidDiagram;
