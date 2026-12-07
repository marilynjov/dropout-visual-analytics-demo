import define1 from "./0db39cdd632c588d@256.js";
import define2 from "./9113f265bcb4226d@1256.js";
import define3 from "./9ac406907b45efa2@569.js";
import define4 from "./e76d2c695f356743@796.js";

function _1(md){return(
md`# Parallel sets`
)}

function _navioVariables(Inputs,dimensions,defaultDimensions){return(
Inputs.select(dimensions, {
  multiple: true,
  value: defaultDimensions,
  label: "Navio View (CTRL+Click)(CMD+Click)"
})
)}

function _parallelsetDataFiltered(navio,parallelsetDataPlain,navioVariables){return(
navio(parallelsetDataPlain, {
  attribs: navioVariables
})
)}

function _nConfigs(Inputs){return(
Inputs.radio([1, 2, 3], {
  label: "Número de variables a particionar",
  value: 1
})
)}

function _5(html,$0,nConfigs,$1,$2){return(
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

function _attributesSelected(multiAutoSelect,catCols){return(
multiAutoSelect({
  options: catCols,
  value: catCols.slice(0, 4),
  label: "Atributos a visualizar"
})
)}

function _chart(html,width,myHeight,style,parsets,attributesSelected,tension,d3,quartiledData)
{
  const svg = html`<svg width=${width} height=${myHeight}>
    <style>${style}</style>
  </svg>`;

  const chart = parsets()
    .height(myHeight)
    .dimensions(attributesSelected)
    .tension(tension);

  const vis = d3
    .select(svg)
    .append("svg")
    .attr("width", chart.width())
    .attr("height", chart.height())
    .datum(quartiledData)
    .call(chart);

  return svg;
}


function _catCols(quartiledData){return(
Object.keys(quartiledData[0]).filter((col) => {
  const uniqueValues = new Set(quartiledData.map((d) => d[col]));
  return uniqueValues.size <= 300; // threshold you choose
})
)}

function _defaultDimensions(){return(
[
  "ESTATUS_ESTUDIANTE",
  "ESTRATO_SOCIAL",
  "GRUPO_FACULT",
  "TIPO_ADMISION",
  "PGA",
  "PORCENTAJE_CREDITOS_APROBADOS",
  "grupo_porcentaje",
  "grupo_pga",
  "grupo_semestre",
  "TOTAL_SEMESTRES",
  "PRIMER_PERIODO_HISTORIAL",
  "ULTIMO_PERIODO_HISTORIAL",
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

function _configForm(parallelsetDataFiltered,Inputs){return(
(title) => {
  const numericColumns = Object.keys(parallelsetDataFiltered[0]).filter(
    (key) => {
      const sample = parallelsetDataFiltered
        .map((d) => +d[key])
        .filter((v) => !isNaN(v));
      return sample.length > 0;
    }
  );

  const categoricalColumns = Object.keys(parallelsetDataFiltered[0]).filter(
    (key) => {
      const values = parallelsetDataFiltered.map((d) => d[key]);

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

function _computeNTiles(d3){return(
function computeNTiles(data, variable, n) {
  const values = data
    .map((d) => (d[variable] == null || d[variable] === "" ? NaN : +d[variable]))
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
    return `${prefix}${i + 10} (${lower} – ${upper})`;
  });

  scale.range(labels);

  return scale;
}
)}

function _quartiledData(config1,nConfigs,config2,config3,parallelsetDataFiltered,computeNTiles,d3)
{
  const configs = [
    config1,
    nConfigs >= 2 ? config2 : null,
    nConfigs >= 3 ? config3 : null
  ].filter(Boolean);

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
        [colName]: isNaN((d[variable] == null || d[variable] === "" ? NaN : +d[variable])) ? null : (d[variable] == null || d[variable] === "" ? NaN : +d[variable]) >= v ? `>= ${v}` : `< ${v}`
      }));
      continue;
    }

    const colName = ntiles === 4 ? `${variable}_Q4` : `${variable}_D10`;

    function safeScale(dataSubset) {
      const numericValues = dataSubset
        .map((d) => (d[variable] == null || d[variable] === "" ? NaN : +d[variable]))
        .filter((v) => !isNaN(v));

      if (numericValues.length < ntiles) return null;

      return computeNTiles(dataSubset, variable, ntiles);
    }

    if (groupVar === "(Sin grupo)") {
      const scale = safeScale(result);

      result = result.map((d) => ({
        ...d,
        [colName]:
          !scale || isNaN((d[variable] == null || d[variable] === "" ? NaN : +d[variable])) ? null : scale((d[variable] == null || d[variable] === "" ? NaN : +d[variable]))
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
              !scale || isNaN((d[variable] == null || d[variable] === "" ? NaN : +d[variable])) ? null : scale((d[variable] == null || d[variable] === "" ? NaN : +d[variable]))
          }))
        );
      }

      result = updated;
    }
  }

  return result;
}


function _dimensions(parallelsetDataPlain){return(
Object.keys(parallelsetDataPlain[0])
)}

function _facultades(parallelsetData){return(
[
  ...new Set(
    parallelsetData.map((facultad) => facultad.CODIGO_FACULTAD_PROGRAMA_1)
  )
]
)}

function _parallelsetDataPlain(data){return(
data.map((d) => ({ ...d }))
)}

function _data(parallelsetData){return(
parallelsetData
)}

function _parallelsetData(quartiled_periods){return(
quartiled_periods
)}

export default function define(runtime, observer) {
  const main = runtime.module();
  main.variable(observer()).define(["md"], _1);
  main.variable(observer("viewof navioVariables")).define("viewof navioVariables", ["Inputs","dimensions","defaultDimensions"], _navioVariables);
  main.variable(observer("navioVariables")).define("navioVariables", ["Generators", "viewof navioVariables"], (G, _) => G.input(_));
  main.variable(observer("viewof parallelsetDataFiltered")).define("viewof parallelsetDataFiltered", ["navio","parallelsetDataPlain","navioVariables"], _parallelsetDataFiltered);
  main.variable(observer("parallelsetDataFiltered")).define("parallelsetDataFiltered", ["Generators", "viewof parallelsetDataFiltered"], (G, _) => G.input(_));
  main.variable(observer("viewof nConfigs")).define("viewof nConfigs", ["Inputs"], _nConfigs);
  main.variable(observer("nConfigs")).define("nConfigs", ["Generators", "viewof nConfigs"], (G, _) => G.input(_));
  main.variable(observer()).define(["html","viewof config1","nConfigs","viewof config2","viewof config3"], _5);
  main.variable(observer("viewof myHeight")).define("viewof myHeight", ["slider"], _myHeight);
  main.variable(observer("myHeight")).define("myHeight", ["Generators", "viewof myHeight"], (G, _) => G.input(_));
  main.variable(observer("viewof tension")).define("viewof tension", ["slider"], _tension);
  main.variable(observer("tension")).define("tension", ["Generators", "viewof tension"], (G, _) => G.input(_));
  main.variable(observer("viewof attributesSelected")).define("viewof attributesSelected", ["multiAutoSelect","catCols"], _attributesSelected);
  main.variable(observer("attributesSelected")).define("attributesSelected", ["Generators", "viewof attributesSelected"], (G, _) => G.input(_));
  main.variable(observer("chart")).define("chart", ["html","width","myHeight","style","parsets","attributesSelected","tension","d3","quartiledData"], _chart);
  main.variable(observer("catCols")).define("catCols", ["quartiledData"], _catCols);
  main.variable(observer("defaultDimensions")).define("defaultDimensions", _defaultDimensions);
  main.variable(observer("viewof config1")).define("viewof config1", ["configForm"], _config1);
  main.variable(observer("config1")).define("config1", ["Generators", "viewof config1"], (G, _) => G.input(_));
  main.variable(observer("viewof config2")).define("viewof config2", ["configForm"], _config2);
  main.variable(observer("config2")).define("config2", ["Generators", "viewof config2"], (G, _) => G.input(_));
  main.variable(observer("viewof config3")).define("viewof config3", ["configForm"], _config3);
  main.variable(observer("config3")).define("config3", ["Generators", "viewof config3"], (G, _) => G.input(_));
  main.variable(observer("configForm")).define("configForm", ["parallelsetDataFiltered","Inputs"], _configForm);
  main.variable(observer("computeNTiles")).define("computeNTiles", ["d3"], _computeNTiles);
  main.variable(observer("quartiledData")).define("quartiledData", ["config1","nConfigs","config2","config3","parallelsetDataFiltered","computeNTiles","d3"], _quartiledData);
  main.variable(observer("dimensions")).define("dimensions", ["parallelsetDataPlain"], _dimensions);
  main.variable(observer("facultades")).define("facultades", ["parallelsetData"], _facultades);
  main.variable(observer("parallelsetDataPlain")).define("parallelsetDataPlain", ["data"], _parallelsetDataPlain);
  main.variable(observer("data")).define("data", ["parallelsetData"], _data);
  main.variable(observer("parallelsetData")).define("parallelsetData", ["quartiled_periods"], _parallelsetData);
  const child1 = runtime.module(define1);
  main.import("parsets", child1);
  const child2 = runtime.module(define1);
  main.import("style", child2);
  const child3 = runtime.module(define1);
  main.import("slider", child3);
  const child5 = runtime.module(define2);
  main.import("quartiled_periods", child5);
  const child6 = runtime.module(define3);
  main.import("multiAutoSelect", child6);
  const child7 = runtime.module(define4);
  main.import("navio", child7);
  return main;
}
