import { useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import { api } from '../../api';

export default function MiniHeatmap({ onDateSelect, selectedDate }) {
  const [heatmapData, setHeatmapData] = useState([]);

  useEffect(() => {
    loadHeatmapData();
  }, []);

  const loadHeatmapData = async () => {
    try {
      const dates = await api.getActivityDates();
      const recentDates = dates.slice(-7);
      const results = await Promise.all(
        recentDates.map(async date => {
          try {
            const stats = await api.getActivityStats(date);
            return [date, stats.total || stats.totalCount || 0];
          } catch {
            return [date, 0];
          }
        })
      );
      setHeatmapData(results);
    } catch (error) {
      console.error('Failed to load heatmap data:', error);
    }
  };

  const getVirtaulData = () => {
    return heatmapData.map(item => [item[0], item[1]]);
  };

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: '#1a1d29',
      borderColor: '#2a2e3d',
      textStyle: {
        color: '#e4e6eb',
      },
      formatter: (params) => {
        return `${params.value[0]}<br/>活动: ${params.value[1]} 次`;
      },
    },
    calendar: {
      top: '10',
      left: '20',
      right: '20',
      bottom: '20',
      range: heatmapData.length > 0 ? [heatmapData[0][0], heatmapData[heatmapData.length - 1][0]] : [],
      cellSize: ['auto', 20],
      splitLine: {
        show: false,
      },
      itemStyle: {
        borderWidth: 2,
        borderColor: '#1a1d29',
      },
      yearLabel: {
        show: false,
      },
      monthLabel: {
        show: false,
      },
      dayLabel: {
        show: false,
      },
    },
    visualMap: {
      min: 0,
      max: Math.max(...heatmapData.map(d => d[1]), 1),
      type: 'piecewise',
      show: false,
      pieces: [
        { min: 0, max: 0, color: '#2a2e3d' },
        { min: 1, max: 10, color: '#6c5ce7' },
        { min: 11, max: 50, color: '#8b7cf5' },
        { min: 51, max: 100, color: '#e94560' },
        { min: 101, color: '#ff6b81' },
      ],
    },
    series: [
      {
        type: 'heatmap',
        coordinateSystem: 'calendar',
        data: getVirtaulData(),
        itemStyle: {
          borderRadius: 4,
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(233, 69, 96, 0.5)',
          },
        },
      },
    ],
  };

  const onEvents = {
    click: (params) => {
      if (params.componentType === 'series' && onDateSelect) {
        onDateSelect(params.value[0]);
      }
    },
  };

  if (heatmapData.length === 0) {
    return <div style={{ textAlign: 'center', padding: '16px 0', color: '#8a8f98', fontSize: 13 }}>加载中...</div>;
  }

  return (
    <div style={{ position: 'relative' }}>
      <ReactECharts
        option={option}
        onEvents={onEvents}
        style={{ height: '120px' }}
        opts={{ renderer: 'svg' }}
        lazyUpdate
      />
      {selectedDate && (
        <div style={{ textAlign: 'center', fontSize: 12, color: '#8a8f98', marginTop: 8 }}>
          {selectedDate}
        </div>
      )}
    </div>
  );
}
