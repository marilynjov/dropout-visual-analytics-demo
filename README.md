# Dropout Dashboard (demo)

Student dropout analysis dashboard. The frontend runs entirely in the browser (DuckDB-WASM, no build step needed) and the backend provides session sharing and interaction logging.

> **All data in this repository is synthetic.** The students, schools and identifiers are invented by [scripts/generate_demo_data.py](scripts/generate_demo_data.py); no real student records are included. See [Demo data](#demo-data) below.

![Dashboard overview: filters at the top, parallel sets of faculty group against student status below](docs/images/overview.png)

### Parallel sets

Follow students across any combination of variables. Here, more than half of the students in the lowest credit-approval band (< 50%) end up as dropouts, while the ≥ 80% band flows mostly to graduated and active.

![Parallel sets of credit-approval band against student status](docs/images/parallel-sets.png)

### Icicle with colour modes

The same hierarchy as an icicle chart. Colour modes highlight different questions. "Per-level proportion deviation" compares each group with its parent: blue means a status is over-represented, red under-represented, yellow as expected. Dropouts in the < 50% band stand out in dark blue.

![Icicle chart of credit-approval band and student status, coloured by per-level proportion deviation](docs/images/icicle-deviation.png)

The interface is available in English and Spanish (button at the bottom left).

---

## Architecture

```
Frontend :3002  (static files via http-server)
Backend  :3001  (Flask — sessions, logging)
```

Both servers run independently. The frontend works without the backend; the backend is only needed for saving/loading shared sessions and logging interactions.

---

## Setup

### Backend (Python/Flask)

Requires Python 3.9+.

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
python server.py
```

On startup the server prints its URLs:

```
📍 Access URLs:
   Local:    http://localhost:3001
   Network:  http://192.168.x.x:3001
```

### Frontend

From the project root (separate terminal):

```bash
npm install
npm run viz
```

This kills any existing process on port 3002, starts `http-server` on `src/vendor/`, and opens **http://localhost:3002/custom.html** automatically.

---

## Demo data

The data files in `src/vendor/parallel-sets/files/` and `src/vendor/icicle/files/` are synthetic: 12,000 invented students after the dashboard's filters, cohorts 2015–2025, 15% dropout. They use the same file names and columns as the original data, so the dashboard runs on them unchanged.

### Regenerating the data

```bash
backend/venv/bin/python scripts/generate_demo_data.py
```

This overwrites the files in both `files/` folders. Options: `--students` (default 12000), `--dropout` (default 0.15), `--seed` (default 2026, same seed gives identical files) and `--out` (default `src/vendor/`). It needs numpy, pandas and pyarrow, which the backend venv already has.

The data has deliberate patterns so every feature has something to find, for example dropout concentrated in the first semesters, a GPA threshold around 3.5, low strata protected by internal scholarships, an extreme-dropout program (EDIR) and a fragmented faculty (EDUC). The full list is at the top of the script.

---

## Network access (same Wi-Fi)

The backend binds to `0.0.0.0`, so anyone on the same network reaches it via the **Network** URL printed on startup.

For the frontend, share your machine's IP on port 3002:

```
http://192.168.x.x:3002/custom.html
```

> Make sure your firewall allows inbound connections on ports 3001 and 3002.

---

## Production deployment

Run the backend with gunicorn instead of the dev server:

```bash
cd backend
source venv/bin/activate
gunicorn -w 4 -b 0.0.0.0:3001 server:app
```

Serve the frontend as static files from `src/vendor/` using nginx or any static file server.

**Do not deploy:**
- `backend/venv/` — recreate with `pip install -r requirements.txt`
- `node_modules/` — not needed for production
- `dist/` — unused
- `.DS_Store` files

---

## API reference

Base URL: `http://localhost:3001`

| Endpoint | Method | Description |
| -------- | ------ | ----------- |
| `/health` | GET | Server status and loaded tables |
| `/api/tables` | GET | List all tables |
| `/api/query` | POST | Filter and paginate rows |
| `/api/aggregate` | POST | GroupBy aggregation |
| `/api/summary/<table>` | GET | Column statistics |
| `/api/sessions` | POST | Save dashboard state, returns short ID |
| `/api/sessions/<id>` | GET | Load dashboard state by ID |
| `/api/log` | POST | Record a user interaction event |
| `/api/log` | GET | Retrieve logged interactions |
| `/api/log/machines` | GET | List machines with interaction logs |

---

## Project structure

```
backend/
  data/
    sessions.json         ← saved dashboard sessions
    interactions/         ← per-IP interaction logs (.jsonl)
  server.py               ← Flask API
  requirements.txt
scripts/
  generate_demo_data.py   ← builds the synthetic data
src/
  vendor/
    custom.html           ← main dashboard entry point
    icicle/               ← icicle chart notebook
      files/              ← synthetic data
    parallel-sets/        ← parallel sets notebook
      files/              ← synthetic data
package.json
```

## Commands

| Location | Command | Description |
| -------- | ------- | ----------- |
| `backend/` | `python server.py` | Start backend at :3001 |
| `backend/` | `PORT=4000 python server.py` | Custom port |
| root | `npm run viz` | Start frontend at :3002, opens custom.html |
| root | `backend/venv/bin/python scripts/generate_demo_data.py` | Regenerate the synthetic data |
