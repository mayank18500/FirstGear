import { useCallback, useEffect, useState } from 'react';
import { fetchHealthStatus } from '../services/api';

export function useHealthCheck() {
  const [health, setHealth] = useState(null);
  const [httpStatus, setHttpStatus] = useState(null);
  const [timestamp, setTimestamp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchHealthStatus();
      setHttpStatus(result.httpStatus);
      setHealth(result.payload?.data || null);
      setTimestamp(result.payload?.timestamp || null);

      if (!result.ok && result.payload?.message) {
        setError(result.payload.message);
      }
    } catch (err) {
      setHealth(null);
      setHttpStatus(null);
      setTimestamp(null);
      setError(
        err.message === 'Network Error'
          ? 'Cannot reach the FirstGear backend API. Ensure the server is running on port 5000.'
          : err.message || 'Failed to check backend status.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    health,
    httpStatus,
    timestamp,
    loading,
    error,
    refresh,
  };
}
