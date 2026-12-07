import define1 from "./b2bbebd2f186ed03@1846.js";
import define2 from "./0db39cdd632c588d@274.js";
import define3 from "./9113f265bcb4226d@1317.js";
import define4 from "./9ac406907b45efa2@569.js";
import define5 from "./e76d2c695f356743@796.js";

function _1(md){return(
md`# Parallel sets`
)}

function _navioVariables(Inputs,dimensions,defaultDimensions){return(
Inputs.select(dimensions, {
  multiple: true,
  value: defaultDimensions,
  label: "Navio View (CTRL+Click)",
  format: d => window.tc ? window.tc(d) : d
})
)}

function _navioVariables3(html,defaultDimensions,dimensions,Event)
{
  const container = html`<div style="display:flex; flex-wrap:wrap; gap:4px;">`;

  // Restore from global if available, otherwise use defaults
  const savedNav = window._savedNavioVariables3;
  const initial = savedNav ? savedNav.filter(d => dimensions.includes(d)) : defaultDimensions;
  let selected = new Set(initial.length ? initial : defaultDimensions);

  function render() {
    container.innerHTML = "";

    for (const d of dimensions) {
      const active = selected.has(d);

      const pill = html`<button style="
        padding:3px 8px;
        border-radius:12px;
        border:1px solid #ccc;
        cursor:pointer;
        font-size:11px;
        background:${active ? "#4c78a8" : "#f5f5f5"};
        color:${active ? "white" : "#333"};
        line-height:1.2;
      ">${d}</button>`;

      pill.onclick = () => {
        if (selected.has(d)) selected.delete(d);
        else selected.add(d);

        render();
        container.value = Array.from(selected);
        window._savedNavioVariables3 = container.value;
        container.dispatchEvent(new Event("input"));
      };

      container.appendChild(pill);
    }
  }

  render();
  container.value = Array.from(selected);
  return container;
}


function _parallelsetDataFiltered(navio,filteredBase,navioVariables){return(
navio(filteredBase, {
  attribs: navioVariables,
  height: 300,
  y0: 120
})
)}

function _estratoRange(interval){return(
interval([0, 6], {
  step: 1,
  value: [1, 6],
  label: "Estrato "
})
)}


function _nConfigs(Inputs){return(
Inputs.radio([1, 2, 3], {
  label: "Número de variables a particionar",
  value: 1
})
)}

function _11(html,$0,nConfigs,$1,$2){return(
html`
<div style="display:flex; flex-direction:column; gap:20px;">
  ${$0}
  ${nConfigs >= 2 ? $1 : ""}
  ${nConfigs >= 3 ? $2 : ""}
</div>
`
)}

function _myHeight(slider){return(
slider({
  min: 1,
  max: 950,
  title: "Altura"
})
)}

function _tension(slider){return(
slider({
  min: 0.01,
  max: 1,
  title: "Tensión"
})
)}

function _attributesSelected(catCols,multiAutoSelect)
{
  // Use a global to persist selection across re-renders (more reliable than this?.value
  // which can be lost when catCols recomputes on every filter change or partition update).
  const previous = window._savedAttributesSelected || this?.value || [];

  const options = catCols;

  // keep only still-valid selections
  const value = previous.filter((d) => options.includes(d));

  // fallback if nothing remains
  const finalValue = value.length ? value : ['GRUPO_FACULT', 'ESTATUS_ESTUDIANTE'].filter(d => options.includes(d));
  window._savedAttributesSelected = finalValue;

  const widget = multiAutoSelect({
    options,
    value: finalValue,
    label: "Atributos a visualizar"
  });

  // Keep global in sync whenever the user manually changes the selection
  widget.addEventListener('input', () => {
    window._savedAttributesSelected = Array.isArray(widget.value) ? widget.value : [];
  });

  return widget;
}


function _periodo(interval){return(
interval([201500, 202520], {
  step: 20,
  value: [201501, 202520],
  label: "Periodo "
})
)}

function _chart(html,width,myHeight,style,parsets,attributesSelected,tension,d3,quartiledData)
{
  const svg = html`<svg width=${width} height=${myHeight}>
    <style>${style}</style>
  </svg>`;

  const _tc = (v) => window.tc ? window.tc(v) : v;
  const _tv = (v) => window.tv ? window.tv(v) : v;

  const chart = parsets()
    .height(myHeight)
    .dimensions(attributesSelected)
    .tension(tension)
    .dimensionFormat((name) => _tc(name))
    .categoryTooltip((d) => {
      const label = _tc(d.dimension.name);
      const value = _tv(d.name);
      const comma = d3.format(",");
      const pct = d3.format(".1%");
      return `<b>${label}:</b> ${value}<br>${comma(d.count)} (${pct(d.count / d.dimension.count)})`;
    })
    .tooltip((d) => {
      var count = d.count, path = [];
      var node = d;
      while (node.parent) {
        if (node.name) path.unshift(_tv(node.name));
        node = node.parent;
      }
      const comma = d3.format(",");
      const pct = d3.format(".1%");
      return path.join(" → ") + "<br>" + comma(count) + " (" + pct(count / node.count) + ")";
    });

  const vis = d3
    .select(svg)
    .append("svg")
    .attr("width", chart.width())
    .attr("height", chart.height())
    .datum(quartiledData)
    .call(chart);

  const color = d3.scaleOrdinal(d3.schemeTableau10.concat(d3.schemeSet3));

  // color level-1 boxes only
  vis
    .selectAll(".category rect")
    .style("fill", (d) =>
      d.dimension === attributesSelected[0] ? color(d.name) : "#ddd"
    );

  // color ribbons by FIRST dimension
  vis.selectAll(".ribbon path").attr("fill", (d) => color(d.major));

  return svg;
}


function _17(md){return(
md`mostrar graduados de la misma carrera y de otra carrera
agregar porcentaje relativo
trasnferencia de programas, con activos en el programa o en otro programa`
)}

function _catCols(quartiledData){return(
Object.keys(quartiledData[0]).filter((col) => {
  if (col === "selected") return false;
  if (col.startsWith("__") || col.startsWith(".") || col === "seqId") return false;
  const uniqueValues = new Set(quartiledData.map((d) => d[col]).filter((v) => v != null));
  return uniqueValues.size <= 150;
})
)}

function _defaultDimensions(){return(
[
  "ESTATUS_ESTUDIANTE",
  "ESTRATO_SOCIAL",
  "GRUPO_FACULT",
  "TIPO_ADMISION",
  "PRIMER_PERIODO",
  "CAT_CIUDADES"
]
)}

function _config1(configForm){return(
configForm("Variable 1")
)}

function _config2(configForm){return(
configForm("Variable 2")
)}

function _config3(configForm){return(
configForm("Variable 3")
)}

function _quartiledData(configsData,parallelsetDataFiltered,computeNTiles,d3)
{
  const configs = (configsData || []).filter(Boolean);

  let result = parallelsetDataFiltered.map((d) => ({ ...d }));

  for (const cfg of configs) {
    const { variable, ntiles, groupVar, cutValue } = cfg;
    if (!variable) continue;

    if (ntiles === "cut") {
      if (cutValue == null || isNaN(+cutValue)) continue;
      const v = +cutValue;
      const colName = `${variable}_cut${v}`;
      result = result.map((d) => ({
        ...d,
        [colName]: isNaN(+d[variable]) ? null : +d[variable] >= v ? `>= ${v}` : `< ${v}`
      }));
      continue;
    }

    const colName = ntiles === 4 ? `${variable}_Q4` : `${variable}_D10`;

    function safeScale(dataSubset) {
      const numericValues = dataSubset
        .map((d) => +d[variable])
        .filter((v) => !isNaN(v));

      if (numericValues.length < ntiles) return null;

      return computeNTiles(dataSubset, variable, ntiles);
    }

    if (groupVar === "(Sin grupo)") {
      const scale = safeScale(result);

      result = result.map((d) => ({
        ...d,
        [colName]:
          !scale || isNaN(+d[variable]) ? null : scale(+d[variable])
      }));
    } else {
      const grouped = d3.group(result, (d) => d[groupVar]);

      let updated = [];

      for (const [group, values] of grouped) {
        const scale = safeScale(values);

        updated = updated.concat(
          values.map((d) => ({
            ...d,
            [colName]:
              !scale || isNaN(+d[variable]) ? null : scale(+d[variable])
          }))
        );
      }

      result = updated;
    }
  }

  return result;
}


function _computeNTiles(d3){return(
function computeNTiles(data, variable, n) {
  const values = data
    .map((d) => +d[variable])
    .filter((v) => !isNaN(v))
    .sort(d3.ascending);

  if (values.length < n) return null;

  const scale = d3.scaleQuantile().domain(values).range(d3.range(n));

  const thresholds = scale.quantiles();
  const bounds = [values[0], ...thresholds, values[values.length - 1]];

  const prefix = n === 4 ? "Q" : "D";

  const labels = d3.range(n).map((i) => {
    const lower = d3.format(".2f")(bounds[i]);
    const upper = d3.format(".2f")(bounds[i + 1]);
    const num = n > 4 ? String(i + 1).padStart(2, '0') : String(i + 1);
    return `${prefix}${num} (${lower} – ${upper})`;
  });

  scale.range(labels);

  return scale;
}
)}

function _configForm(parallelsetDataPlain,Inputs){return(
(title) => {
  const numericColumns = Object.keys(parallelsetDataPlain[0]).filter((key) => {
    const sample = parallelsetDataPlain
      .map((d) => +d[key])
      .filter((v) => !isNaN(v));
    return sample.length > 0;
  });

  const categoricalColumns = Object.keys(parallelsetDataPlain[0]).filter(
    (key) => {
      const values = parallelsetDataPlain.map((d) => d[key]);

      const numericValues = values.map((v) => +v).filter((v) => !isNaN(v));
      const uniqueValues = new Set(values.filter((v) => v != null));

      const isMostlyNumeric = numericValues.length > values.length * 0.8;
      const hasFewUniques = uniqueValues.size < 20;

      return !isMostlyNumeric || hasFewUniques;
    }
  );

  const variable = Inputs.select([null, ...numericColumns], {
    label: "Variable",
    value: null,
    format: (d) => d ?? "Seleccionar variable…"
  });

  const ntiles = Inputs.radio([4, 10, "cut"], {
    label: "Tipo",
    value: null,
    format: (d) => d === 4 ? "Cuartiles (4)" : d === 10 ? "Deciles (10)" : "Valor umbral"
  });

  const cutValue = Inputs.number({
    label: "Umbral",
    placeholder: "ej: 3.5",
    step: "any"
  });

  const groupVar = Inputs.select([null, ...categoricalColumns], {
    label: "Agrupar por",
    value: null,
    format: (d) => d ?? "Sin agrupación"
  });

  return Inputs.form({
    variable,
    ntiles,
    cutValue,
    groupVar
  });
}
)}

function _filteredBase(parallelsetDataPlain){return(
parallelsetDataPlain
)}

function _dimensions(parallelsetDataPlain){return(
Object.keys(parallelsetDataPlain[0]).sort()
)}

function _parallelsetDataPlain(data){return(
data.map((d) => ({ ...d }))
)}

function _data(parallelsetData){return(
parallelsetData
)}

export default function define(runtime, observer) {
  const main = runtime.module();
  main.variable(observer()).define(["md"], _1);
  main.variable(observer("viewof navioVariables")).define("viewof navioVariables", ["Inputs","dimensions","defaultDimensions"], _navioVariables);
  main.variable(observer("navioVariables")).define("navioVariables", ["Generators", "viewof navioVariables"], (G, _) => G.input(_));
  main.variable(observer("viewof navioVariables3")).define("viewof navioVariables3", ["html","defaultDimensions","dimensions","Event"], _navioVariables3);
  main.variable(observer("navioVariables3")).define("navioVariables3", ["Generators", "viewof navioVariables3"], (G, _) => G.input(_));
  main.variable(observer("viewof parallelsetDataFiltered")).define("viewof parallelsetDataFiltered", ["navio","filteredBase","navioVariables"], _parallelsetDataFiltered);
  main.variable(observer("parallelsetDataFiltered")).define("parallelsetDataFiltered", ["Generators", "viewof parallelsetDataFiltered"], (G, _) => G.input(_));
  main.variable(observer("viewof estratoRange")).define("viewof estratoRange", ["interval"], _estratoRange);
  main.variable(observer("estratoRange")).define("estratoRange", ["Generators", "viewof estratoRange"], (G, _) => G.input(_));
  main.variable(observer("viewof nConfigs")).define("viewof nConfigs", ["Inputs"], _nConfigs);
  main.variable(observer("nConfigs")).define("nConfigs", ["Generators", "viewof nConfigs"], (G, _) => G.input(_));
  main.variable(observer()).define(["html","viewof config1","nConfigs","viewof config2","viewof config3"], _11);
  main.variable(observer("viewof myHeight")).define("viewof myHeight", ["slider"], _myHeight);
  main.variable(observer("myHeight")).define("myHeight", ["Generators", "viewof myHeight"], (G, _) => G.input(_));
  main.variable(observer("viewof tension")).define("viewof tension", ["slider"], _tension);
  main.variable(observer("tension")).define("tension", ["Generators", "viewof tension"], (G, _) => G.input(_));
  main.variable(observer("viewof attributesSelected")).define("viewof attributesSelected", ["catCols","multiAutoSelect"], _attributesSelected);
  main.variable(observer("attributesSelected")).define("attributesSelected", ["Generators", "viewof attributesSelected"], (G, _) => G.input(_));
  main.variable(observer("viewof periodo")).define("viewof periodo", ["interval"], _periodo);
  main.variable(observer("periodo")).define("periodo", ["Generators", "viewof periodo"], (G, _) => G.input(_));
  main.variable(observer("chart")).define("chart", ["html","width","myHeight","style","parsets","attributesSelected","tension","d3","quartiledData"], _chart);
  main.variable(observer()).define(["md"], _17);
  main.variable(observer("catCols")).define("catCols", ["quartiledData"], _catCols);
  main.variable(observer("defaultDimensions")).define("defaultDimensions", _defaultDimensions);
  main.variable(observer("viewof config1")).define("viewof config1", ["configForm"], _config1);
  main.variable(observer("config1")).define("config1", ["Generators", "viewof config1"], (G, _) => G.input(_));
  main.variable(observer("viewof config2")).define("viewof config2", ["configForm"], _config2);
  main.variable(observer("config2")).define("config2", ["Generators", "viewof config2"], (G, _) => G.input(_));
  main.variable(observer("viewof config3")).define("viewof config3", ["configForm"], _config3);
  main.variable(observer("config3")).define("config3", ["Generators", "viewof config3"], (G, _) => G.input(_));
  main.define("initial configsData", [], () => [{ variable: null, ntiles: 4, groupVar: "(Sin grupo)" }]);
  main.variable(observer("mutable configsData")).define("mutable configsData", ["Mutable", "initial configsData"], (M, _) => new M(_));
  main.variable(observer("configsData")).define("configsData", ["mutable configsData"], _ => _.generator);
  main.variable(observer("quartiledData")).define("quartiledData", ["configsData","parallelsetDataFiltered","computeNTiles","d3"], _quartiledData);
  main.variable(observer("computeNTiles")).define("computeNTiles", ["d3"], _computeNTiles);
  main.variable(observer("configForm")).define("configForm", ["parallelsetDataPlain","Inputs"], _configForm);
  main.variable(observer("filteredBase")).define("filteredBase", ["parallelsetDataPlain"], _filteredBase);
  main.variable(observer("dimensions")).define("dimensions", ["parallelsetDataPlain"], _dimensions);
  main.variable(observer("parallelsetDataPlain")).define("parallelsetDataPlain", ["data"], _parallelsetDataPlain);
  main.variable(observer("data")).define("data", ["parallelsetData"], _data);
  const child1 = runtime.module(define1);
  main.import("interval", child1);
  const child2 = runtime.module(define2);
  main.import("parsets", child2);
  const child3 = runtime.module(define2);
  main.import("style", child3);
  const child4 = runtime.module(define2);
  main.import("slider", child4);
  const child5 = runtime.module(define3);
  main.import("parallelsetData", child5);
  const child6 = runtime.module(define4);
  main.import("multiAutoSelect", child6);
  const child7 = runtime.module(define5);
  main.import("navio", child7);
  return main;
}
