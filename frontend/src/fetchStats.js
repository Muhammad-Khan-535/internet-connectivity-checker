export const fetchStats = async (alias) => {
  try {
    const response = await fetch(
      `http://localhost:5000/api/stats/${encodeURIComponent(alias)}`,
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    if (data.success && data.stats) {
      // Map backend fields to frontend expected keys (ms as numbers)
      return {
        totalTimeConnected: data.stats.total_time_connected || 0,
        totalTimeDisconnected: data.stats.total_time_disconnected || 0,
        totalTests: data.stats.total_tests || 0,
        successfulTests: data.stats.successful_tests || 0,
        lastStatus: data.stats.last_status,
        lastStatusTime: data.stats.last_status_time
          ? new Date(data.stats.last_status_time)
          : null,
      };
    }
    return null;
  } catch (error) {
    console.error(`Failed to fetch stats for ${alias}:`, error);
    return null;
  }
};
