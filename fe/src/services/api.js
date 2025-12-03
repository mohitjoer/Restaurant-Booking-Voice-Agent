import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
});

export const livekitAPI = {
  getToken: async (roomName, participantName) => {
    const response = await api.post('/livekit/token', { roomName, participantName });
    return response.data;
  },
};

export const agentAPI = {
  getGreeting: async (participantId) => {
    const response = await api.get(`/agent/greeting/${participantId}`);
    return response.data;
  },

  transcribe: async (formData) => {
    const response = await api.post('/agent/transcribe', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  interact: async (payload) => {
    const response = await api.post('/agent/interact', payload);
    return response.data;
  },

  cleanup: async (participantId) => {
    const response = await api.delete(`/agent/cleanup/${participantId}`);
    return response.data;
  },
};

export const bookingAPI = {
  create: async (bookingData) => {
    const response = await api.post('/bookings', bookingData);
    return response.data;
  },

  getAll: async (filters = {}) => {
    const response = await api.get('/bookings', { params: filters });
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/bookings/${id}`);
    return response.data;
  },

  update: async (id, data) => {
    const response = await api.put(`/bookings/${id}`, data);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/bookings/${id}`);
    return response.data;
  },
};

export const weatherAPI = {
  get: async (location) => {
    const response = await api.get('/weather', { params: { location } });
    return response.data;
  },

  getForecast: async (date, location) => {
    const response = await api.get('/weather/forecast', { params: { date, location } });
    return response.data;
  },
};

export default api;