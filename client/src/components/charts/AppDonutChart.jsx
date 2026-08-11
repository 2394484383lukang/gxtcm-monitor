import { APP_COLORS, DEFAULT_CHART_COLORS } from '../../constants';
import LazyChart from './LazyChart';

const SVG_RENDERER_OPTIONS = { renderer: 'svg' };

function formatTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export default function AppDonutChart({ data = [] }) {
  const topApps = data.slice(0, 5);
  const totalSeconds = data.reduce((sum, item) => sum + (item.duration || 0), 0);
  const totalOthers = data.slice(5).reduce((sum, item) => sum + (item.duration || 0), 0);

  const chartData = topApps.map((app, index) => ({
    name: app.app,
    value: app.duration || 0,
    itemStyle: {
      color: APP_COLORS[app.app.toLowerCase()] || DEFAULT_CHART_COLORS[index % DEFAULT_CHART_COLORS.length],
    },
  }));

  if (data.length > 5 && totalOthers > 0) {
    chartData.push({
      name: '其他',
      value: totalOthers,
      itemStyle: {
        color: '#8a8f98',
      },
    });
  }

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
        return `${params.name}<br/>时长: ${formatTime(params.value)}`;
      },
    },
    legend: {
      orient: 'horizontal',
      bottom: '0%',
      left: 'center',
      textStyle: {
        color: '#8a8f98',
        fontSize: 12,
      },
      itemWidth: 12,
      itemHeight: 12,
      icon: 'circle',
    },
    series: [
      {
        type: 'pie',
        radius: ['50%', '70%'],
        center: ['50%', '45%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#1a1d29',
          borderWidth: 2,
        },
        label: {
          show: false,
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 14,
            fontWeight: 'bold',
            color: '#e4e6eb',
          },
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)',
          },
        },
        labelLine: {
          show: false,
        },
        data: chartData,
      },
    ],
    graphic: [
      {
        type: 'text',
        left: 'center',
        top: '42%',
        style: {
          text: formatTime(totalSeconds),
          textAlign: 'center',
          fill: '#e4e6eb',
          fontSize: 24,
          fontWeight: 'bold',
        },
      },
      {
        type: 'text',
        left: 'center',
        top: '50%',
        style: {
          text: '总时长',
          textAlign: 'center',
          fill: '#8a8f98',
          fontSize: 12,
        },
      },
    ],
  };

  return <LazyChart option={option} style={{ height: '320px' }} opts={SVG_RENDERER_OPTIONS} />;
}
