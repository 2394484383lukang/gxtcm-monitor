import { useRef, useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';

export default function LazyChart({ option, style, opts, onEvents, ...rest }) {
  const containerRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} style={style}>
      {visible && (
        <ReactECharts
          option={option}
          style={{ height: '100%', width: '100%' }}
          opts={opts}
          onEvents={onEvents}
          {...rest}
        />
      )}
    </div>
  );
}
