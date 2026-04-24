export const APP_COLORS = {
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

export const DEFAULT_CHART_COLORS = ['#6c5ce7', '#00d68f', '#ffaa00', '#0095ff', '#e94560'];

export function getAppColor(appName) {
  return APP_COLORS[appName.toLowerCase()] || '#6c5ce7';
}

export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return '0s';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

export function formatTimeOfDay(seconds) {
  if (!seconds && seconds !== 0) return '00:00';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}
