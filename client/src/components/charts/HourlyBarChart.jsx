import LazyChart from './LazyChart';

const SVG_RENDERER_OPTIONS = { renderer: 'svg' };

export default function HourlyBarChart({ data = [] }) {
  const currentHour = new Date().getHours();

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#1a1d29',
      borderColor: '#2a2e3d',
      textStyle: {
        color: '#e4e6eb',
      },
      formatter: (params) => {
        const param = params[0];
        return `${param.name}:00<br/>活动次数: ${param.value}`;
      },
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, '0')}:00`),
      axisLine: {
        lineStyle: {
          color: '#2a2e3d',
        },
      },
      axisLabel: {
        color: '#8a8f98',
        interval: 2,
      },
    },
    yAxis: {
      type: 'value',
      axisLine: {
        lineStyle: {
          color: '#2a2e3d',
        },
      },
      axisLabel: {
        color: '#8a8f98',
      },
      splitLine: {
        lineStyle: {
          color: '#2a2e3d',
          type: 'dashed',
        },
      },
    },
    series: [
      {
        type: 'bar',
        data: data.map((item, index) => ({
          value: item.count,
          itemStyle: {
            color: index === currentHour
              ? '#e94560'
              : '#6c5ce7',
            borderRadius: [4, 4, 0, 0],
          },
        })),
        barWidth: '60%',
        emphasis: {
          itemStyle: {
            color: '#e94560',
          },
        },
      },
    ],
  };

  return <LazyChart option={option} style={{ height: '320px' }} opts={SVG_RENDERER_OPTIONS} />;
}
