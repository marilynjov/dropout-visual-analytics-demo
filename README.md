# Dropout Visual Analytics (demo)

A coordinated visual analytics tool for exploring student dropout: a parallel sets diagram and an icicle chart, linked by shared filters, with seven colour modes on the icicle.

> **All data in this repository is synthetic.** The 12,000 students, their schools and identifiers are invented by [scripts/generate_demo_data.py](scripts/generate_demo_data.py); no real student records are included. See [Demo data](#demo-data).

## Running the demo

Requirements: [Node.js](https://nodejs.org) 18 or newer, and an internet connection (the page loads DuckDB-WASM and D3 from a CDN).

```bash
git clone https://github.com/marilynjov/dropout-visual-analytics-demo.git
cd dropout-visual-analytics-demo
npm run viz
```

This serves the dashboard and opens **http://localhost:3002** in your browser. All data is processed in the browser, so the first load takes a few seconds.

On Windows, run `npx http-server src/vendor -p 3002` instead of `npm run viz`, then open http://localhost:3002.

The interface is in Spanish by default; the button at the bottom left switches to English.

### Optional: backend for short share links

The dashboard works fully without a backend. Without it, **Share** encodes the current view in a long link, without the saved-view thumbnails. With the small Flask backend running, Share produces short links that keep the thumbnails. To start it (Python 3.9 or newer), run in a second terminal:

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
python server.py
```

The server runs at http://localhost:3001. It also logs interactions locally in `backend/data/`.

## What the dashboard shows

![Dashboard overview: filters at the top, parallel sets of faculty group against student status below](docs/images/overview.png)

### Parallel sets

Follow students across any combination of variables. Here, more than half of the students in the lowest credit-approval band (< 50%) end up as dropouts, while the ≥ 80% band flows mostly to graduated and active.

![Parallel sets of credit-approval band against student status](docs/images/parallel-sets.png)

### Icicle with colour modes

The same hierarchy as an icicle chart. Colour modes highlight different questions. "Per-level proportion deviation" compares each group with its parent: blue means a status is over-represented, red under-represented, yellow as expected. Dropouts in the < 50% band stand out in dark blue.

![Icicle chart of credit-approval band and student status, coloured by per-level proportion deviation](docs/images/icicle-deviation.png)

### The seven colour modes

Each mode recolours the same icicle to answer a different question. Below, every panel shows the same view: Saber 11 score decile → student status, for dropouts and graduates.

![The icicle in each of its seven colour modes, applied to the same view](docs/images/icicle-color-modes.png)

| # | Mode | Question it answers | How to read the colours |
| - | ---- | ------------------- | ----------------------- |
| 1 | Group size | Which paths hold the most students? | Teal = largest groups, grey = smallest |
| 2 | Risk profiles | Which paths combine several risk signals? | Red = high risk, pink = low. Weighs dropout (35%), non-graduation (25%), low GPA (20%), few credits (10%) and extended time (10%) |
| 3 | Success profiles | Which paths lead to successful graduation? | Green = more success, red = less. Weighs graduation (40%), retention (30%), good GPA (15%), credits (10%) and time (5%) |
| 4 | Critical dropout zones | Where does dropout concentrate? | Purple = critical zone, grey = safe zone |
| 5 | Atypical cases | Which blocks have unusual dropout compared with all blocks at the same level? | Dark blue = far above the level's average dropout rate, light blue = close to it |
| 6 | Per-level proportion deviation | Is a category over- or under-represented in this group compared with its parent group? | Blue = over-represented, red = under-represented, yellow = as expected. Each level has its own scale |
| 7 | Global proportion deviation | The same comparison, on one scale for the whole chart | As in mode 6, but colours are comparable across levels |

In the deviation modes, hovering a block shows the exact local and global percentages.

### More than two levels

Both views accept any number of variables, in any order; each added variable becomes a new axis in the parallel sets and a new level in the icicle. Here, three levels for dropouts and graduates: credit-approval band → school group (the school's median Saber 11 score below or above 340) → student status.

![Parallel sets with three axes: approval band, school group and student status](docs/images/three-levels-parallel-sets.png)

![Icicle with three levels, coloured by per-level proportion deviation](docs/images/three-levels-icicle.png)

In the icicle, each level is compared with its own parent. Among students below 50% approval, dropout is over-represented (blue) in both school groups. Students with no recorded school appear as a small extra category ("null" in the parallel sets, "Unknown" in the icicle).

## Demo data

The data files in `src/vendor/parallel-sets/files/` and `src/vendor/icicle/files/` are synthetic: 12,000 invented students after the dashboard's filters, cohorts 2015–2025, 15% dropout. They use the same file names and columns as the original institutional data, so the dashboard runs on them unchanged.

The data contains deliberate patterns so that every view has something to find, for example dropout concentrated in the first semesters, a link between credit completion and dropout, and lower dropout at higher Saber 11 scores. They resemble the kind of findings discussed in the paper, but the numbers are invented and should not be read as results.

To regenerate the data (needs Python with numpy, pandas and pyarrow, e.g. the backend's virtual environment):

```bash
python scripts/generate_demo_data.py --students 12000 --dropout 0.15 --seed 209
```

The same seed always produces identical files.

## Repository contents

```
src/vendor/          the dashboard (index.html) and its two chart modules, with the synthetic data in */files/
scripts/             the synthetic data generator
backend/             optional Flask server for shared links
docs/images/         screenshots used in this README
```

## Licence

MIT, see [LICENSE](LICENSE). The synthetic data in this repository may be reused freely.
