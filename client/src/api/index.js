import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const getDashboardSummary   = ()       => api.get('/dashboard/summary').then(r => r.data)
export const getBatches            = (params) => api.get('/batches', { params }).then(r => r.data)
export const getBatchDetail        = (id)     => api.get(`/batches/${id}`).then(r => r.data)
export const getTherapyAreas       = ()       => api.get('/therapy-areas').then(r => r.data)
export const getStockists          = ()       => api.get('/stockists').then(r => r.data)
export const getStockistDetail     = (id)     => api.get(`/stockists/${id}`).then(r => r.data)
export const getStockistsGeo       = ()       => api.get('/stockists/geo').then(r => r.data)
export const getRegionsSummary     = ()       => api.get('/regions/summary').then(r => r.data)
export const getExpiryTimeline     = ()       => api.get('/charts/expiry-timeline').then(r => r.data)
export const getTherapyRisk        = ()       => api.get('/charts/therapy-risk').then(r => r.data)
export const getRegionHeatmap      = ()       => api.get('/charts/region-heatmap').then(r => r.data)
export const sendAiMessage         = (msg, history) =>
  api.post('/ai/query', { message: msg, history }).then(r => r.data)
export const getRedistribution     = ()       => api.get('/redistribution/recommendations').then(r => r.data)
export const postRedistAction      = (body)   => api.post('/redistribution/action', body).then(r => r.data)
