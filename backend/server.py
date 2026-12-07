from flask import Flask, jsonify, request
from flask_cors import CORS
import pandas as pd
import pyarrow.parquet as pq
import os
from pathlib import Path
import json
from functools import lru_cache
import socket
import secrets
import string
from datetime import datetime, timedelta, timezone

app = Flask(__name__)
CORS(app)

# Cache for loaded data
data_tables = {}

# ── Session storage ──
SESSIONS_FILE = Path(__file__).parent / 'data' / 'sessions.json'

# ── Interaction log ──
INTERACTIONS_DIR = Path(__file__).parent / 'data' / 'interactions'
_server_ips = set()   # populated at startup; used to flag own-machine events

def _ip_to_filename(ip: str) -> Path:
    """Convert an IP address to a safe filename, e.g. 192.168.1.25 → interactions_192.168.1.25.jsonl"""
    safe = ip.replace(':', '_')   # handle IPv6 colons
    return INTERACTIONS_DIR / f'interactions_{safe}.jsonl'

def _append_interaction(entry: dict):
    INTERACTIONS_DIR.mkdir(exist_ok=True)
    path = _ip_to_filename(entry['ip'])
    with open(path, 'a', encoding='utf-8') as f:
        f.write(json.dumps(entry, ensure_ascii=False) + '\n')

def _load_sessions():
    if SESSIONS_FILE.exists():
        with open(SESSIONS_FILE, 'r') as f:
            return json.load(f)
    return {}

SESSION_TTL_DAYS = 90  # sessions not accessed in this many days are purged

def _purge_expired(sessions: dict) -> dict:
    cutoff = datetime.now(timezone.utc) - timedelta(days=SESSION_TTL_DAYS)
    kept = {}
    for sid, entry in sessions.items():
        # Use last_accessed if present, otherwise fall back to created
        ts_str = entry.get('last_accessed') or entry.get('created')
        try:
            ts = datetime.fromisoformat(ts_str)
            if ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)
            if ts >= cutoff:
                kept[sid] = entry
        except (TypeError, ValueError):
            kept[sid] = entry  # keep entries with unparseable timestamps
    removed = len(sessions) - len(kept)
    if removed:
        print(f"🗑️  Purged {removed} session(s) not accessed in {SESSION_TTL_DAYS}+ days")
    return kept

def _save_sessions(sessions):
    sessions = _purge_expired(sessions)
    SESSIONS_FILE.parent.mkdir(exist_ok=True)
    with open(SESSIONS_FILE, 'w') as f:
        json.dump(sessions, f)

def _generate_id():
    chars = string.ascii_letters + string.digits
    return ''.join(secrets.choice(chars) for _ in range(6))

def get_network_ip():
    """Get the network IP address"""
    try:
        # Connect to a dummy address to get local IP
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except:
        return "localhost"

def load_parquet_files():
    """Load all parquet files from data directory"""
    data_dir = Path(__file__).parent / 'data'
    data_dir.mkdir(exist_ok=True)
    
    parquet_files = list(data_dir.glob('*.parquet'))
    
    if not parquet_files:
        print(f"⚠️  No parquet files found in: {data_dir}")
        print("   Please add your .parquet files to this directory")
        return []
    
    loaded_tables = []
    for file in parquet_files:
        table_name = file.stem
        try:
            print(f"📄 Loading {file.name}...")
            df = pd.read_parquet(file)
            data_tables[table_name] = df
            loaded_tables.append(table_name)
            print(f"✅ Loaded {table_name}: {len(df)} rows, {len(df.columns)} columns")
        except Exception as e:
            print(f"❌ Error loading {file.name}: {e}")
    
    return loaded_tables

# Root route for health check
@app.route('/')
def root():
    """Root endpoint - shows server status"""
    return jsonify({
        'status': 'Server running',
        'message': 'Python Flask Backend API is working',
        'timestamp': datetime.now().isoformat(),
        'loaded_tables': list(data_tables.keys()),
        'total_tables': len(data_tables),
        'endpoints': [
            'GET  /health - Health check',
            'GET  /api/tables - List available tables',
            'POST /api/query - Query data',
            'POST /api/aggregate - Aggregate data',
            'GET  /api/summary/<table> - Table summary',
            'POST /api/sessions - Save dashboard session',
            'GET  /api/sessions/<id> - Load dashboard session',
        ]
    })

@app.route('/health')
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'tables_loaded': len(data_tables),
        'available_tables': list(data_tables.keys()),
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/tables')
def get_tables():
    """Get list of available tables"""
    tables = []
    for name, df in data_tables.items():
        tables.append({
            'name': name,
            'rowCount': len(df),
            'columns': df.columns.tolist(),
            'dtypes': df.dtypes.astype(str).to_dict()
        })
    return jsonify(tables)

@app.route('/api/query', methods=['POST'])
def query_data():
    """Query data with filters"""
    try:
        body = request.get_json()
        if not body:
            return jsonify({'error': 'No JSON data provided'}), 400
        
        table = body.get('table')
        filters = body.get('filters', {})
        limit = body.get('limit', 1000)
        offset = body.get('offset', 0)
        
        if not table:
            return jsonify({'error': 'Table name is required'}), 400
        
        if table not in data_tables:
            return jsonify({
                'error': f"Table '{table}' not found",
                'available_tables': list(data_tables.keys())
            }), 404
        
        df = data_tables[table].copy()
        print(f"🔍 Querying table '{table}' with filters: {filters}")
        
        # Apply filters
        for key, value in filters.items():
            if key not in df.columns:
                continue
                
            if value is None or value == []:
                continue
                
            if isinstance(value, list) and len(value) > 0:
                df = df[df[key].isin(value)]
            elif isinstance(value, dict) and 'min' in value and 'max' in value:
                df = df[(df[key] >= value['min']) & (df[key] <= value['max'])]
            elif value is not None:
                df = df[df[key] == value]
        
        # Apply pagination
        total = len(df)
        df_paginated = df.iloc[offset:offset + limit]

        # Convert to records, handling NaN and NaT values
        # Convert datetime columns to strings first
        df_paginated = df_paginated.copy()
        for col in df_paginated.select_dtypes(include=['datetime64']).columns:
            df_paginated[col] = df_paginated[col].astype(str).replace('NaT', '')

        records = df_paginated.fillna('').to_dict('records')
        
        result = {
            'data': records,
            'total': total,
            'limit': limit,
            'offset': offset,
            'filtered_count': len(df),
            'original_count': len(data_tables[table])
        }
        
        print(f"✅ Returned {len(records)} records out of {total} filtered")
        return jsonify(result)
        
    except Exception as e:
        print(f"❌ Query error: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/aggregate', methods=['POST'])
def aggregate_data():
    """Aggregate data"""
    try:
        body = request.get_json()
        table = body.get('table')
        group_by = body.get('groupBy', [])
        measures = body.get('measures', [{'type': 'count'}])
        filters = body.get('filters', {})
        
        if table not in data_tables:
            return jsonify({'error': f"Table '{table}' not found"}), 404
        
        df = data_tables[table].copy()
        print(f"📊 Aggregating table '{table}' - GroupBy: {group_by}, Measures: {measures}")
        
        # Apply filters first
        for key, value in filters.items():
            if key not in df.columns or value is None or value == []:
                continue
                
            if isinstance(value, list) and len(value) > 0:
                df = df[df[key].isin(value)]
        
        # Perform aggregation
        if group_by:
            # Group by specified columns
            agg_dict = {}
            for measure in measures:
                if measure['type'] == 'count':
                    agg_dict['count'] = 'size'
                elif measure['type'] in ['sum', 'mean', 'min', 'max'] and 'column' in measure:
                    col = measure['column']
                    if col in df.columns:
                        name = measure.get('name', f"{measure['type']}_{col}")
                        agg_dict[name] = pd.NamedAgg(column=col, aggfunc=measure['type'])
            
            if agg_dict:
                result = df.groupby(group_by).agg(**agg_dict).reset_index()
            else:
                result = df.groupby(group_by).size().reset_index(name='count')
        else:
            # No grouping - overall aggregation
            agg_result = {'count': len(df)}
            for measure in measures:
                if measure['type'] != 'count' and 'column' in measure:
                    col = measure['column']
                    if col in df.columns and df[col].dtype in ['int64', 'float64']:
                        name = measure.get('name', f"{measure['type']}_{col}")
                        agg_result[name] = getattr(df[col], measure['type'])()
            
            result = pd.DataFrame([agg_result])

        # Handle datetime columns in aggregation results
        for col in result.select_dtypes(include=['datetime64']).columns:
            result[col] = result[col].astype(str).replace('NaT', '')

        records = result.fillna(0).to_dict('records')
        print(f"✅ Aggregation complete: {len(records)} groups")
        return jsonify(records)
        
    except Exception as e:
        print(f"❌ Aggregation error: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/summary/<table>')
def table_summary(table):
    """Get summary statistics for a table"""
    if table not in data_tables:
        return jsonify({'error': f"Table '{table}' not found"}), 404
    
    df = data_tables[table]
    
    summary = {
        'table_name': table,
        'row_count': len(df),
        'column_count': len(df.columns),
        'columns': []
    }
    
    for col in df.columns:
        col_info = {
            'name': col,
            'dtype': str(df[col].dtype),
            'null_count': df[col].isnull().sum(),
            'unique_count': df[col].nunique()
        }
        
        if df[col].dtype in ['int64', 'float64']:
            col_info.update({
                'min': float(df[col].min()) if not pd.isna(df[col].min()) else None,
                'max': float(df[col].max()) if not pd.isna(df[col].max()) else None,
                'mean': float(df[col].mean()) if not pd.isna(df[col].mean()) else None
            })
        elif df[col].dtype == 'object':
            # Show top 5 most common values for string columns
            top_values = df[col].value_counts().head(5).to_dict()
            col_info['top_values'] = top_values
            
        summary['columns'].append(col_info)
    
    return jsonify(summary)

@app.route('/api/sessions', methods=['POST'])
def create_session():
    """Save a dashboard session (filter state + snapshots). Returns a short shareable ID."""
    try:
        body = request.get_json()
        if not body:
            return jsonify({'error': 'No data provided'}), 400
        sessions = _load_sessions()
        session_id = _generate_id()
        while session_id in sessions:
            session_id = _generate_id()
        sessions[session_id] = {
            'created': datetime.now().isoformat(),
            'data': body
        }
        _save_sessions(sessions)
        print(f"💾 Session saved: {session_id}")
        return jsonify({'id': session_id})
    except Exception as e:
        print(f"❌ Session save error: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/sessions/<session_id>', methods=['GET'])
def get_session(session_id):
    """Load a previously saved dashboard session by its short ID."""
    try:
        sessions = _load_sessions()
        if session_id not in sessions:
            return jsonify({'error': 'Session not found'}), 404
        # Refresh last_accessed so active sessions are never purged
        sessions[session_id]['last_accessed'] = datetime.now().isoformat()
        _save_sessions(sessions)
        print(f"📂 Session loaded: {session_id}")
        return jsonify(sessions[session_id]['data'])
    except Exception as e:
        print(f"❌ Session load error: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/log', methods=['POST'])
def log_interaction():
    """Record a single user interaction event."""
    try:
        body = request.get_json(silent=True) or {}
        ip = request.headers.get('X-Forwarded-For', request.remote_addr).split(',')[0].strip()
        entry = {
            'timestamp': datetime.now().isoformat(timespec='milliseconds'),
            'ip': ip,
            'self': ip in _server_ips or ip in ('127.0.0.1', '::1'),
            'userAgent': request.headers.get('User-Agent', ''),
            'sessionId': body.get('sessionId'),
            'event': body.get('event', 'unknown'),
            'details': body.get('details', {}),
        }
        _append_interaction(entry)
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/log/machines', methods=['GET'])
def list_machines():
    """List all machines that have interaction logs."""
    if not INTERACTIONS_DIR.exists():
        return jsonify([])
    machines = []
    for f in sorted(INTERACTIONS_DIR.glob('interactions_*.jsonl')):
        ip = f.stem.replace('interactions_', '').replace('_', ':') if '::' in f.stem else \
             f.stem.replace('interactions_', '')
        line_count = sum(1 for _ in f.open(encoding='utf-8') if _.strip())
        machines.append({
            'ip': ip,
            'file': f.name,
            'events': line_count,
            'self': ip in _server_ips or ip in ('127.0.0.1', '::1'),
        })
    return jsonify(machines)

@app.route('/api/log', methods=['GET'])
def get_interactions():
    """
    Retrieve logged interactions.
    Optional query params:
      ?limit=N            (default 2000, max 10000)
      ?event=filter_change
      ?ip=192.168.1.25    (single machine; omit for all machines)
      ?self=true|false
      ?since=2026-03-24T00:00:00
    """
    try:
        limit     = min(int(request.args.get('limit', 2000)), 10000)
        ev_filter = request.args.get('event')
        ip_filter = request.args.get('ip')
        self_flag = request.args.get('self')
        since     = request.args.get('since')

        # Determine which files to read
        if not INTERACTIONS_DIR.exists():
            return jsonify([])
        if ip_filter:
            files = [_ip_to_filename(ip_filter)]
            files = [f for f in files if f.exists()]
        else:
            files = sorted(INTERACTIONS_DIR.glob('interactions_*.jsonl'))

        entries = []
        for path in files:
            with open(path, 'r', encoding='utf-8') as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        e = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    if ev_filter and e.get('event') != ev_filter:
                        continue
                    if self_flag == 'true'  and not e.get('self'):
                        continue
                    if self_flag == 'false' and e.get('self'):
                        continue
                    if since and e.get('timestamp', '') < since:
                        continue
                    entries.append(e)

        # Sort all entries by timestamp, return most-recent first, capped at limit
        entries.sort(key=lambda e: e.get('timestamp', ''))
        return jsonify(entries[-limit:][::-1])
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.errorhandler(404)
def not_found(error):
    return jsonify({
        'error': 'Endpoint not found',
        'available_endpoints': [
            'GET  / - Server status',
            'GET  /health - Health check',
            'GET  /api/tables - List tables',
            'POST /api/query - Query data', 
            'POST /api/aggregate - Aggregate data'
        ]
    }), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({
        'error': 'Internal server error',
        'message': str(error)
    }), 500

if __name__ == '__main__':
    print("🚀 Starting Python Flask backend server...\n")

    # Collect own IPs so interactions from this machine are flagged self=true
    _server_ips.update(['127.0.0.1', '::1', 'localhost', get_network_ip()])
    try:
        import socket as _s
        _server_ips.update(_s.gethostbyname_ex(_s.gethostname())[2])
    except Exception:
        pass
    print(f"🔍 Logging own IPs as self: {_server_ips}")

    # Load parquet files
    loaded_tables = load_parquet_files()
    
    # Get network info
    network_ip = get_network_ip()
    port = int(os.environ.get('PORT', 3001))
    
    print("\n✅ Backend server starting!")
    print("\n📍 Access URLs:")
    print(f"   Local:    http://localhost:{port}")
    print(f"   Local:    http://127.0.0.1:{port}")
    print(f"   Network:  http://{network_ip}:{port}")
    
    print("\n📊 Data Status:")
    if loaded_tables:
        print(f"   Loaded tables: {', '.join(loaded_tables)}")
        for table in loaded_tables:
            rows = len(data_tables[table])
            cols = len(data_tables[table].columns) 
            print(f"   - {table}: {rows:,} rows × {cols} columns")
    else:
        print("   ⚠️  No data loaded - add .parquet files to backend/data/")
    
    print(f"\n🔗 Test endpoints:")
    print(f"   curl http://localhost:{port}/health")
    print(f"   curl http://{network_ip}:{port}/api/tables")
    
    print("\n🔥 Ready to handle requests!")
    
    # Start the server (threaded=True handles concurrent users without queuing)
    app.run(
        host='0.0.0.0',  # Listen on all interfaces
        port=port,
        debug=True,
        use_reloader=False,  # Disable reloader to prevent double loading
        threaded=True,
    )