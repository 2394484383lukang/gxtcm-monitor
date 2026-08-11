import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, PieChart, HeatmapChart } from 'echarts/charts';
import {
  TooltipComponent,
  GridComponent,
  LegendComponent,
  CalendarComponent,
  VisualMapComponent,
  GraphicComponent,
} from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

const DEFAULT_OPTIONS = {};

echarts.use([
  BarChart,
  PieChart,
  HeatmapChart,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  CalendarComponent,
  VisualMapComponent,
  GraphicComponent,
  SVGRenderer,
]);

export default function LazyChart({
  option,
  style,
  opts = DEFAULT_OPTIONS,
  onEvents = {},
  theme,
  notMerge = false,
  lazyUpdate = false,
  replaceMerge,
  showLoading = false,
  loadingOption,
  autoResize = true,
  ...divProps
}) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return undefined;

    if (typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = containerRef.current;
    if (!visible || !element) return undefined;

    const chart = echarts.init(element, theme, opts);
    chartRef.current = chart;

    let resizeObserver;
    const resize = () => {
      if (!chart.isDisposed()) chart.resize();
    };

    if (autoResize && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(element);
    } else if (autoResize) {
      window.addEventListener('resize', resize);
    }

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      chart.dispose();
      if (chartRef.current === chart) chartRef.current = null;
    };
  }, [visible, theme, opts, autoResize]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !option) return;
    chart.setOption(option, { notMerge, lazyUpdate, replaceMerge });
  }, [option, notMerge, lazyUpdate, replaceMerge, visible, theme, opts]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return undefined;

    const handlers = Object.entries(onEvents).filter(([, handler]) => typeof handler === 'function');
    handlers.forEach(([eventName, handler]) => chart.on(eventName, handler));

    return () => {
      handlers.forEach(([eventName, handler]) => {
        if (!chart.isDisposed()) chart.off(eventName, handler);
      });
    };
  }, [onEvents, visible, theme, opts]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    if (showLoading) chart.showLoading(loadingOption);
    else chart.hideLoading();
  }, [showLoading, loadingOption, visible, theme, opts]);

  return <div ref={containerRef} style={style} {...divProps} />;
}
