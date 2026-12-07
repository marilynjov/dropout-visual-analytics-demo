// Dynamically determine backend URL
const BACKEND_URL = (() => {
  // In development
  if (window.location.hostname === 'localhost') {
    return 'http://localhost:3001';
  }
  // In production - backend runs on same host, different port
  return `http://${window.location.hostname}:3001`;
})();

export class DataAPI {
  constructor() {
    this.cache = new Map();
  }
  
  async query(sql, filters = null) {
    const cacheKey = JSON.stringify({ sql, filters });
    
    const response = await fetch(`${BACKEND_URL}/api/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, filters, cacheKey })
    });
    
    if (!response.ok) throw new Error('Query failed');
    return response.json();
  }
  
  async aggregate({ table, groupBy, measures, filters }) {
    const response = await fetch(`${BACKEND_URL}/api/aggregate`, {
      method: 'POST', 
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ table, groupBy, measures, filters })
    });
    
    if (!response.ok) throw new Error('Aggregation failed');
    return response.json();
  }
}

export const api = new DataAPI();