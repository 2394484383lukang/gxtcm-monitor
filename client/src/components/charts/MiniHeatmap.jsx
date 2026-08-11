import { useMemo } from 'react';
import LazyChart from './LazyChart';

const SVG_RENDERER_OPTIONS = { renderer: 'svg' };
import useApiRequest from '../../hooks/useApiRequest';
import { api } from '../../api';

export default function MiniHeatmap({ onDateSelect, selectedDate }) {
  const { data: heatmapData = [], loading } = useApiRequest(
    ({ signal }) => api.getActivityHeatmap({ days: 90 }, { signal }),
    { initialData: [] }
  );
  const chartData = useMemo(() => heatmapData.map(item => [item.date, item.count]), [heatmapData]);
  const range = useMemo(() => {
    if (!chartData.length) return [];
    const dates = chartData.map(item => item[0]).sort();
    return [dates[0], dates[dates.length - 1]];
  }, [chartData]);
  const maxCount = Math.max(...chartData.map(item => item[1]), 1);
  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item', backgroundColor: '#1a1d29', borderColor: '#2a2e3d', textStyle: { color: '#e4e6eb' },
      formatter: params => `${params.value[0]}<br/>活动: ${params.value[1]} 次`,
    },
    calendar: { top: 10, left: 20, right: 20, bottom: 20, range, cellSize: ['auto', 20], splitLine: { show: false }, itemStyle: { borderWidth: 2, borderColor: '#1a1d29' }, yearLabel: { show: false }, monthLabel: { show: false }, dayLabel: { show: false } },
    visualMap: { min: 0, max: maxCount, type: 'piecewise', show: false, pieces: [{ min: 0, max: 0, color: '#2a2e3d' }, { min: 1, max: 10, color: '#6c5ce7' }, { min: 11, max: 50, color: '#8b7cf5' }, { min: 51, max: 100, color: '#e94560' }, { min: 101, color: '#ff6b81' }] },
    series: [{ type: 'heatmap', coordinateSystem: 'calendar', data: chartData, itemStyle: { borderRadius: 4 }, emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(233, 69, 96, 0.5)' } } }],
  };
  const onEvents = { click: params => { if (params.componentType === 'series' && onDateSelect) onDateSelect(params.value[0]); } };
  if (loading && !chartData.length) return <div style={{ textAlign: 'center', padding: '16px 0', color: '#8a8f98', fontSize: 13 }}>加载中...</div>;
  if (!chartData.length) return <div style={{ textAlign: 'center', padding: '16px 0', color: '#8a8f98', fontSize: 13 }}>暂无活动数据</div>;
  return <div style={{ position: 'relative' }}><LazyChart option={option} onEvents={onEvents} style={{ height: '120px' }} opts={SVG_RENDERER_OPTIONS} />{selectedDate && <div style={{ textAlign: 'center', fontSize: 12, color: '#8a8f98', marginTop: 8 }}>{selectedDate}</div>}</div>;
}
