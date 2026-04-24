import ReactECharts from 'echarts-for-react';

const APP_COLORS = {
  'google chrome': '#4285f4',
  '微信': '#07c160',
  '终端': '#e94560',
  'wps office': '#ff8800',
  '豆包': '#9b59b6',
  '企业微信': '#00bcd4',
  'safari': '#00d68f',
  'sourcetree': '#3498db',
  'intellij idea': '#e74c3c',
  'docker': '#2496ed',
  'postman': '#ff6c37',
  'code': '#007acc',
  '活动监视器': '#ff9800',
  '预览': '#9b59b6',
  '访达': '#4285f4',
};

const DEFAULT_COLORS = ['#6c5ce7', '#00d68f', '#ffaa00', '#0095ff', '#e94560'];

function formatTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function getTotalDuration(data) {
  return data.reduce((sum, item) => sum + (item.duration || 0), 0);
}

export default function AppDonutChart({ data = [] }) {
  const topApps = data.slice(0, 5);
  const totalSeconds = getTotalDuration(topApps);
  const totalOthers = getTotalDuration(data.slice(5));

  const chartData = topApps.map(app => ({
    name: app.app,
    value: app.duration || 0,
    itemStyle: {
      color: APP_COLORS[app.app.toLowerCase()] || DEFAULT_COLORS[topApps.indexOf(app) % DEFAULT_COLORS.length],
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

  return <ReactECharts option={option} style={{ height: '280px' }} opts={{ renderer: 'svg' }} />;
}
