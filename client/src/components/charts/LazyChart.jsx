import { useRef, useState, useEffect } from 'react';
import ReactEChartsCore from 'echarts-for-react/esm/core';
import * as echarts from 'echarts/core';
import { BarChart, PieChart, HeatmapChart } from 'echarts/charts';
import { TooltipComponent, GridComponent, LegendComponent, CalendarComponent, VisualMapComponent, GraphicComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

echarts.use([BarChart, PieChart, HeatmapChart, TooltipComponent, GridComponent, LegendComponent, CalendarComponent, VisualMapComponent, GraphicComponent, SVGRenderer]);

export default function LazyChart({ option, style, opts, onEvents, ...rest }) {
  const containerRef = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return undefined;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setVisible(true); }, { threshold: 0 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={containerRef} style={style}>{visible && <ReactEChartsCore echarts={echarts} option={option} style={{ height: '100%', width: '100%' }} opts={opts} onEvents={onEvents} {...rest} />}</div>;
}
