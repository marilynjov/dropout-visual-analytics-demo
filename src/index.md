---
title: Student Dropout Dashboard
---

# Student Dropout Analysis

```js
const tables = await fetch("http://localhost:3001/api/tables")
  .then(r => r.json())
  .catch(() => []);
```

```js
display(html`<ul>${tables.map(t => html`<li><strong>${t.name}</strong> — ${t.rowCount.toLocaleString()} rows</li>`)}</ul>`);
```
