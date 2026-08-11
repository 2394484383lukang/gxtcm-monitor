const API_BASE = '/api';

function withQuery(endpoint, params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  });
  const suffix = query.toString();
  return suffix ? `${endpoint}?${suffix}` : endpoint;
}

async function fetchAPI(endpoint, options = {}) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: { Accept: 'application/json', ...(options.headers || {}) },
  });
  if (!response.ok) {
    const error = new Error(`API error: ${response.status} ${response.statusText}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export const api = {
  getOverview: options => fetchAPI('/overview', options),
  getHealth: options => fetchAPI('/health', options),
  getActivities: (params = {}, options) => fetchAPI(withQuery('/activities', params), options),
  getActivityDates: options => fetchAPI('/activities/dates', options),
  getActivityApps: (date = '', options) => fetchAPI(withQuery('/activities/apps', { date }), options),
  getActivityStats: (date = '', options) => fetchAPI(withQuery('/activities/stats', { date }), options),
  getActivityHourly: (date = '', options) => fetchAPI(withQuery('/activities/hourly', { date }), options),
  getActivityHeatmap: (params = {}, options) => fetchAPI(withQuery('/activities/heatmap', params), options),
  getSoftware: options => fetchAPI('/software', options),
  getPeers: options => fetchAPI('/peers', options),
  getSecurity: options => fetchAPI('/security', options),
  getResource: options => fetchAPI('/resource', options),
  getChanges: (params = {}, options) => fetchAPI(withQuery('/changes', params), options),
  getScreens: (date = '', options) => fetchAPI(withQuery('/screens', { date }), options),
  getScreenDates: options => fetchAPI('/screens/dates', options),
  getScreenFile: filePath => `/api/screen-file?path=${encodeURIComponent(filePath)}`,
  getEvents: (params = {}, options) => fetchAPI(withQuery('/events', params), options),
  getImage: id => `/api/image/${id}`,
};

export { fetchAPI, withQuery };
