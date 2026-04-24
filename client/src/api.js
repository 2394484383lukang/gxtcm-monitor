const API_BASE = '/api';

async function fetchAPI(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

export const api = {
  // Overview
  getOverview: () => fetchAPI('/overview'),

  // Activities
  getActivities: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchAPI(`/activities?${query}`);
  },
  getActivityDates: () => fetchAPI('/activities/dates'),
  getActivityApps: (date = '') => fetchAPI(`/activities/apps?date=${date}`),
  getActivityStats: (date = '') => fetchAPI(`/activities/stats?date=${date}`),

  // Software
  getSoftware: () => fetchAPI('/software'),

  // Network/Security
  getPeers: () => fetchAPI('/peers'),
  getSecurity: () => fetchAPI('/security'),
  getResource: () => fetchAPI('/resource'),

  // Screens
  getScreens: (date = '') => fetchAPI(`/screens?date=${date}`),
  getScreenDates: () => fetchAPI('/screens/dates'),
  getScreenFile: (path) => {
    const encoded = encodeURIComponent(path);
    return `/api/screen-file?path=${encoded}`;
  },

  // Events
  getEvents: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetchAPI(`/events?${query}`);
  },

  // Images
  getImage: (id) => `/api/image/${id}`,
};
