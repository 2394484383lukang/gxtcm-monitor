const express = require('express');
const { queryActivities, getScanCache, summarizeActivities } = require('../db');
const { localDateString } = require('../db');

function createOverviewRouter() {
  const router = express.Router();
  router.get('/overview', (req, res) => {
    try {
      const today = localDateString(new Date());
      const activities = queryActivities({ date: today });
      const { active, afk, lock, appTimes } = summarizeActivities(activities);
      const screens = getScanCache('screens')?.data || [];
      const peers = getScanCache('peers')?.data || [];
      const apps = getScanCache('software')?.data || [];
      const topApps = Object.entries(appTimes).sort(([, a], [, b]) => b - a).slice(0, 5).map(([app, duration]) => ({ app, duration: Math.round(duration) }));
      const alerts = [];
      const seen = new Set();
      for (const activity of activities) {
        const title = (activity.title || '').toLowerCase();
        for (const [keyword, label] of [['ssh', 'SSH 连接'], ['remote', '远程访问'], ['memory', '高内存']]) {
          if (title.includes(keyword) && !seen.has(`${keyword}:${activity.time}`)) {
            seen.add(`${keyword}:${activity.time}`);
            alerts.push({ type: keyword === 'memory' ? 'info' : 'warning', text: `${label}: ${activity.title}`, time: activity.time });
          }
        }
      }
      if (peers.length) alerts.push({ type: 'info', text: `局域网发现 ${peers.length} 台设备`, time: '' });
      if (apps.length) alerts.push({ type: 'info', text: `已记录 ${apps.length} 个已安装应用`, time: '' });
      const times = activities.map(item => item.time).filter(Boolean).sort();
      return res.json({ todayActivityCount: activities.length, activeTime: Math.round(active), afkTime: Math.round(afk), lockTime: Math.round(lock), screenCount: screens.filter(screen => screen.date === today).length, deviceCount: peers.length, appCount: apps.length, topApps, alerts: alerts.slice(0, 10), lastUpdate: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }), timeRange: times.length ? { start: times[0], end: times[times.length - 1] } : null });
    } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  return router;
}
module.exports = { createOverviewRouter };
