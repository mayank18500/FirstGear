import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const fetchHealthStatus = async () => {
  try {
    const response = await api.get('/health');
    return {
      ok: true,
      httpStatus: response.status,
      payload: response.data,
    };
  } catch (error) {
    // 503 still returns a structured health payload from the API when DB is disconnected
    if (error.response && error.response.data) {
      return {
        ok: false,
        httpStatus: error.response.status,
        payload: error.response.data,
      };
    }

    throw error;
  }
};

export default api;
