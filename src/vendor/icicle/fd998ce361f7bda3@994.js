import define1 from "./d33e95b3f266096a@337.js";
import define2 from "./9113f265bcb4226d@1256.js";
import define3 from "./cc6863a92d3c907e@240.js";
import define4 from "./e76d2c695f356743@796.js";

function _1(md){return(
md`# Icicle`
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

function _divPGA(Inputs){return(
Inputs.range([0, 5], {
  value: 3.8,
  step: 0.1,
  label: "División PGA"
})
)}

function _porcentajeCred(Inputs){return(
Inputs.range([0, 1], {
  value: 0.64,
  step: 0.05,
  label: "Porcentaje créditos aprobados"
})
)}

function _cantSemestres(Inputs){return(
Inputs.range([0, 20], {
  value: 12,
  step: 1,
  label: "Cantidad semestres"
})
)}

function _nConfigs(Inputs){return(
Inputs.radio([1, 2, 3], {
  label: "Número de variables a particionar",
  value: 1
})
)}

function _8(html,$0,nConfigs,$1,$2){return(
html`
<div style="display:flex; flex-direction:column; gap:20px;">
  ${$0}
  ${nConfigs >= 2 ? $1 : ""}
  ${nConfigs >= 3 ? $2 : ""}
</div>
`
)}

function _9(html,$0){return(
html`
<style>
.level-order-container {
  max-width: 270px;
}

.level-order-container div[class*="selected"] {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
</style>

<div class="level-order-container">
  ${$0}
</div>
`
)}

function _swatch(modeInterpolators,selectedColorMode,d3,ramp)
{
  const interpolator = modeInterpolators[selectedColorMode];
  const scale = d3.scaleSequential(interpolator).domain([0, 1]);
  return ramp(scale);
}


function _myBandHeight(){return(Math.round(800/7))}

function _sortAlpha() { return false; }

function _icicle(d3,data,nodeMetricsCalculator,colorModeCalculators,colorModeInterpolators,$0,colorModeConfig,myBandHeight,sortAlpha)
{
  const width = 1100;
  const bandHeight = myBandHeight;
  const SIDE_PREVIEW_WIDTH = 8;

  let depthOffset = 0;
  let currentColorMode = ($0 && $0.value) || "rank";

  const hierarchy = d3
    .hierarchy({ name: (typeof window.tv === 'function' ? window.tv("Total Pregrado") : "Total Pregrado"), children: data })
    .sum((d) => d.value || 0)
    .sort(sortAlpha
      ? (a, b) => b.height - a.height || d3.ascending(a.data.name, b.data.name)
      : (a, b) => b.height - a.height || b.value - a.value);

  const height = (hierarchy.height + 1) * bandHeight;
  const root = d3.partition().size([width, height])(hierarchy);
  const maxDepth = root.leaves()[0].depth;

  // Get metrics calculator
  const { getMetrics } = nodeMetricsCalculator;
  const metricsGetter = (d) => getMetrics(d, hierarchy);

  // Calculate all color modes WITH interpolators
  const colorModes = {
    rank: colorModeCalculators.calculateRankColors(
      root,
      maxDepth,
      colorModeInterpolators.rank
    ),
    risk: colorModeCalculators.calculateRiskColors(
      root,
      maxDepth,
      metricsGetter,
      colorModeInterpolators.risk
    ),
    success: colorModeCalculators.calculateSuccessColors(
      root,
      maxDepth,
      metricsGetter,
      colorModeInterpolators.success
    ),
    fragmentation: colorModeCalculators.calculateFragmentationColors(
      root,
      maxDepth,
      bandHeight,
      metricsGetter,
      colorModeInterpolators.fragmentation
    ),
    hotspot: colorModeCalculators.calculateHotspotColors(
      root,
      maxDepth,
      bandHeight,
      metricsGetter,
      colorModeInterpolators.hotspot
    ),
    outlier: colorModeCalculators.calculateOutlierColors(
      root,
      maxDepth,
      metricsGetter,
      colorModeInterpolators.outlier
    ),
    deviation: colorModeCalculators.calculateDeviationColors(
      root,
      maxDepth,
      colorModeInterpolators.deviation
    ),
    deviationGlobal: colorModeCalculators.calculateDeviationGlobalColors(
      root,
      maxDepth,
      colorModeInterpolators.deviationGlobal
    ),
    retention: colorModeCalculators.calculateRetentionColors(
      root,
      maxDepth,
      colorModeInterpolators.retention
    )
  };

  // Simplified color function using continuous scales
  function nodeColor(d) {
    if (!d.depth) return "#ccc";

    const modeData = colorModes[currentColorMode];
    if (!modeData || !modeData.scales) return "#ccc";

    const depthScale = modeData.scales[d.depth];
    if (!depthScale) return "#ccc";

    const value = depthScale.getValue(d);
    if (value === undefined || value === null) return "#ccc";

    return depthScale.scale(value);
  }

  function textColor(d) {
    const c = d3.color(nodeColor(d));
    if (!c) return "#222";
    const toLinear = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = 0.2126 * toLinear(c.r) + 0.7152 * toLinear(c.g) + 0.0722 * toLinear(c.b);
    return lum > 0.35 ? "#222" : "#fff";
  }

  // Container
  const container = d3
    .create("div")
    .style("position", "relative")
    .style("width", `${width}px`);

  // Color Mode Selector
  const controlsContainer = container
    .append("div")
    .style("display", "flex")
    .style("flex-direction", "column")
    .style("gap", "10px")
    .style("background", "rgba(255, 255, 255, 0.95)")
    .style("padding", "12px 15px")
    .style("border-radius", "4px")
    .style("box-shadow", "0 2px 4px rgba(0,0,0,0.1)")
    .style("margin-bottom", "10px");

  const selectorRow = controlsContainer
    .append("div")
    .style("display", "flex")
    .style("gap", "10px")
    .style("align-items", "center");

  const colorByLabel = selectorRow
    .append("label")
    .text(window.t ? window.t('color_by') : "Color by:")
    .style("font-weight", "bold")
    .style("font-size", "12px");
  window._colorByLabel = colorByLabel.node();

  const colorModeSelect = selectorRow
    .append("select")
    .style("padding", "5px 10px")
    .style("border-radius", "4px")
    .style("border", "1px solid #ccc")
    .style("font-size", "12px")
    .style("cursor", "pointer")
    .style("flex", "1")
    .on("change", function () {
      currentColorMode = this.value;
      $0.value = this.value;
      updateColors();
      updateExplanation(this.value);
    });

  colorModeSelect
    .selectAll("option")
    .data(colorModeConfig)
    .join("option")
    .attr("value", (d) => d.value)
    .text((d) => (window._colorModeLabels && window._colorModeLabels[d.value]) || d.label);
  // Re-apply i18n after render (icicle renders async, after applyI18n may have already run)
  if (typeof window.applyI18n === 'function') window.applyI18n();

  colorModeSelect.property("value", currentColorMode);

  // Explanation box
  const explanationDiv = controlsContainer
    .append("div")
    .style("font-size", "11px")
    .style("color", "#555")
    .style("background", "#f9f9f9")
    .style("padding", "8px")
    .style("border-radius", "3px")
    .style("border-left", "3px solid #2196F3")
    .style("line-height", "1.4");

  function updateExplanation(mode) {
    const translated = window._colorModeExplanations?.[mode];
    const config = colorModeConfig.find((c) => c.value === mode);
    explanationDiv.html(translated || (config ? config.explanation : ""));
  }
  window._updateColorModeExplanation = updateExplanation;

  updateExplanation(currentColorMode);

  // Breadcrumb
  const breadcrumbContainer = container
    .append("div")
    .attr("class", "breadcrumb")
    .style("display", "flex")
    .style("align-items", "center")
    .style("gap", "5px")
    .style("background", "rgba(255, 255, 255, 0.95)")
    .style("padding", "10px 15px")
    .style("border-radius", "4px")
    .style("box-shadow", "0 2px 4px rgba(0,0,0,0.1)")
    .style("margin-bottom", "10px")
    .style("overflow-x", "auto");

  // HTML tooltip div
  const tooltipDiv = container
    .append("div")
    .style("position", "absolute")
    .style("pointer-events", "none")
    .style("background", "rgba(0,0,0,0.82)")
    .style("color", "#fff")
    .style("padding", "7px 10px")
    .style("border-radius", "5px")
    .style("font-size", "12px")
    .style("line-height", "1.5")
    .style("max-width", "300px")
    .style("white-space", "pre-wrap")
    .style("z-index", "9999")
    .style("display", "none");

  // SVG
  const svg = container
    .append("svg")
    .attr("viewBox", [0, 0, width, height])
    .attr("width", width)
    .attr("height", height)
    .style("display", "block")
    .style("max-width", "100%")
    .style("height", "auto")
    .style("font", "10px sans-serif");

  function rectWidth(d) {
    return d.x1 - d.x0 - 1;
  }

  function rectHeight() {
    return bandHeight - 1;
  }

  function yFromDepth(d) {
    return (d.depth - depthOffset) * bandHeight;
  }

  const cell = svg
    .selectAll("g")
    .data(root.descendants())
    .join("g")
    .attr("transform", (d) => `translate(${d.x0},${yFromDepth(d)})`);

  const rect = cell
    .append("rect")
    .attr("width", rectWidth)
    .attr("height", rectHeight)
    .attr("fill-opacity", 0.8)
    .attr("fill", nodeColor)
    .style("cursor", "pointer")
    .on("click", clicked)
    .on("mousemove", function(event, d) {
      const contRect = container.node().getBoundingClientRect();
      const x = event.clientX - contRect.left + 12;
      const y = event.clientY - contRect.top - 10;
      tooltipDiv
        .style("display", "block")
        .style("left", x + "px")
        .style("top", y + "px")
        .text(tooltipText(d));
    })
    .on("mouseleave", function() {
      tooltipDiv.style("display", "none");
    });

  // Clip paths
  const defs = svg.append("defs");

  // Initial clip paths - use FULL width, not rectWidth
  cell.each(function (d, i) {
    d.clipId = `clip-${i}`;

    defs
      .append("clipPath")
      .attr("id", d.clipId)
      .append("rect")
      .attr("x", 0)
      .attr("width", rectWidth(d))
      .attr("height", bandHeight);
  });

  const textGroup = cell
    .append("g")
    .attr("clip-path", (d) => `url(#${d.clipId})`);

  const text = textGroup
    .append("text")
    .style("user-select", "none")
    .attr("pointer-events", "none")
    .style("font-size", "10px")
    .attr("fill", (d) => textColor(d))
    .attr("fill-opacity", (d) => +labelVisible(d));

  // Initial text positioning - use x=4 for horizontal (not x=0)
  text.each(function (d) {
    const w = d.x1 - d.x0;
    const h = bandHeight;

    if (w > h) {
      d3.select(this)
        .attr("x", 0)
        .attr("y", h / 2)
        .attr("dy", "0.35em")
        .attr("text-anchor", "start");
    } else {
      d3.select(this)
        .attr("transform", `translate(${w / 2},10) rotate(90)`)
        .attr("dy", "0.35em")
        .attr("text-anchor", "start");
    }
  });

  // Label content
  const format = d3.format(",d");
  const formatPct = d3.format(".1%");

  text.append("tspan").style("font-weight", "bold").text((d) => d.data.name);
  text
    .append("tspan")
    .attr("fill-opacity", (d) => labelVisible(d) * 0.6)
    .style("font-size", "12px")
    .text((d) => ` ${format(d.value)}`);
  text
    .append("tspan")
    .attr("fill-opacity", (d) => labelVisible(d) * 0.5)
    .style("font-size", "12px")
    .text((d) => (d.parent ? ` (${formatPct(d.value / d.parent.value)})` : ""));

  // Tooltip
  function tooltipText(d) {
    const pct = d.parent ? ` (${formatPct(d.value / d.parent.value)})` : "";
    const metrics = metricsGetter(d);
    let metricsText = "";
    if (metrics && currentColorMode !== "deviation" && currentColorMode !== "deviationGlobal") {
      metricsText = `\nDropout: ${formatPct(
        metrics.dropoutRate
      )}\nGraduation: ${formatPct(metrics.graduationRate)}`;
    }
    let deviationText = "";
    if ((currentColorMode === "deviation" || currentColorMode === "deviationGlobal") && d.depth > 0 && d.parent) {
      const devData = colorModes[currentColorMode];
      const localProportion = d.value / d.parent.value;
      const globalProportion = devData?.globalByDepthName?.get(d.depth)?.get(d.data.name) ?? null;
      if (globalProportion !== null) {
        const deviation = localProportion - globalProportion;
        const sign = deviation >= 0 ? "+" : "";
        deviationText = `\n── Global comparison ──\n Global: ${formatPct(globalProportion)} Local: ${formatPct(localProportion)} \nDeviation: ${sign}${formatPct(deviation)} (${deviation >= 0 ? "over-represented" : "under-represented"})`;
      }
    }
    return `${d
      .ancestors()
      .map((d) => d.data.name)
      .reverse()
      .join("/")}\n${format(d.value)}${pct}${metricsText}${deviationText}`;
  }

  // Update breadcrumb
  function updateBreadcrumb(node) {
    const ancestors = node.ancestors().reverse();
    breadcrumbContainer.selectAll("*").remove();

    ancestors.forEach((d, i) => {
      if (i > 0) {
        breadcrumbContainer
          .append("span")
          .text("›")
          .style("color", "#999")
          .style("margin", "0 5px");
      }

      breadcrumbContainer
        .append("span")
        .text(d.data.name)
        .style("cursor", i < ancestors.length - 1 ? "pointer" : "default")
        .style("color", i < ancestors.length - 1 ? "#2196F3" : "#333")
        .style("font-weight", i === ancestors.length - 1 ? "bold" : "normal")
        .style(
          "text-decoration",
          i < ancestors.length - 1 ? "underline" : "none"
        )
        .on("click", function () {
          if (i < ancestors.length - 1) {
            clicked(null, d);
          }
        });
    });
  }

  function isDescendant(node, ancestor) {
    let current = node;
    while (current) {
      if (current === ancestor) return true;
      current = current.parent;
    }
    return false;
  }

  function updateColors() {
    rect.transition().duration(500).attr("fill", nodeColor);
    text.transition().duration(500).attr("fill", (d) => textColor(d));
  }

  function clicked(event, p) {
    depthOffset = p.depth;

    const leftPreviewData = (SIDE_PREVIEW_WIDTH / width) * (root.x1 - root.x0);
    const rightPreviewData = (SIDE_PREVIEW_WIDTH / width) * (root.x1 - root.x0);

    let viewX0 = p.x0 - leftPreviewData;
    let viewX1 = p.x1 + rightPreviewData;

    const viewWidth = viewX1 - viewX0;

    root.each((d) => {
      d.target = {
        x0: ((d.x0 - viewX0) / viewWidth) * width,
        x1: ((d.x1 - viewX0) / viewWidth) * width,
        y0: yFromDepth(d),
        y1: yFromDepth(d) + bandHeight
      };
    });

    const t = cell
      .transition()
      .duration(750)
      .attr("transform", (d) => `translate(${d.target.x0},${d.target.y0})`);

    rect
      .transition(t)
      .attr("width", (d) => rectWidth(d.target))
      .attr("height", rectHeight)
      .attr("fill", nodeColor)
      .attr("fill-opacity", 0.85)
      .style("cursor", "pointer");

    // Blur non-focused cells instead of desaturating them
    cell.transition(t).style("filter", (d) =>
      (d === p || isDescendant(d, p)) ? null : "blur(1.5px)"
    );

    text.transition(t).attr("fill", (d) => textColor(d));

    cell.each(function (d) {
      const clipWidth = rectWidth(d.target);

      defs
        .select(`#${d.clipId} rect`)
        .transition()
        .duration(750)
        .attr("x", 0)
        .attr("width", rectWidth(d.target) + 5)
        .attr("height", bandHeight);
    });

    // TEXT TRANSITION
    text.attr("transform", null).attr("x", null).attr("y", null);

    text.transition(t).each(function (d) {
      const w = d.target.x1 - d.target.x0;
      const h = bandHeight;

      const sel = d3.select(this);

      if (w > h) {
        sel
          .attr("x", 0)
          .attr("y", h / 2)
          .attr("dy", "0.35em")
          .attr("text-anchor", "start");
      } else {
        sel
          .attr("transform", `translate(${w / 2},10) rotate(90)`)
          .attr("dy", "0.35em")
          .attr("text-anchor", "start");
      }
    });

    text
      .selectAll("tspan")
      .transition(t)
      .attr("fill-opacity", function (d, i) {
        if (!labelVisible(d.target)) return 0;
        if (i === 0) return 1; // name
        if (i === 1) return 0.7; // value
        return 0.6; // percent
      });

    updateBreadcrumb(p);
    if (typeof window._onIcicleNodeClick === 'function') {
      const path = p.ancestors().reverse().slice(1).map(d => d.data.name);
      window._onIcicleNodeClick({ path, depth: p.depth, name: p.data.name, count: p.value });
    }
  }

  function labelVisible(d) {
    const node = d.target || d;
    const w = node.x1 - node.x0;
    const h = bandHeight;
    return w > h ? w > 30 && h > 12 : h > 30 && w > 12;
  }

  // Initialize
  updateBreadcrumb(root);

  return container.node();
}


function _12(swatches,colors){return(
swatches(colors)
)}

function _13(colors){return(
colors
)}

function _14(ramp,d3){return(
ramp(d3.interpolateRdYlBu)
)}

function _levelOrder(MultiAutoSelect,levelOptions){return(
MultiAutoSelect(levelOptions, {
  label: "Agrupar por",
  value: [
    "TIPO_ADMISION",
    "GRUPO_PUNTAJE",
    "ESTATUS_ESTUDIANTE"
  ]
})
)}

function _selectedColorMode(){return(
"rank"
)}

function _colorModeInterpolators(d3){return(
{
  rank: d3.scaleSequential(["lightgray", "teal"]),
  risk: d3.scaleSequential(["pink", "red"]),
  success: d3.scaleSequential(
    d3.piecewise(d3.interpolateRgb, ["#e88080", "lightgray", "#52b788"])
  ),
  fragmentation: d3.scaleSequential(["lightgray", "darkorange"]),
  hotspot: d3.scaleSequential(["lightgray", "purple"]),
  outlier: d3.scaleSequential(["lightblue", "darkblue"]),
  deviation: d3.scaleSequential(d3.interpolateRdYlBu),
  deviationGlobal: d3.scaleSequential(d3.interpolateRdYlBu),
  retention: d3.scaleSequential(d3.interpolateRdYlGn)
}
)}

function _modeInterpolators(colorModeInterpolators){return(
{
  rank: colorModeInterpolators.rank,
  risk: colorModeInterpolators.risk,
  success: colorModeInterpolators.success,
  fragmentation: colorModeInterpolators.fragmentation,
  hotspot: colorModeInterpolators.hotspot,
  outlier: colorModeInterpolators.outlier,
  deviation: colorModeInterpolators.deviation,
  deviationGlobal: colorModeInterpolators.deviationGlobal,
  retention: colorModeInterpolators.retention
}
)}

function _colorContinuo(d3,root){return(
d3
  .scaleSequential(d3.interpolateBlues)
  .domain(d3.extent(root.leaves(), (d) => d.data.value))
)}

function _colorCategorico(d3,colors){return(
d3.scaleOrdinal(colors)
)}

function _colors(){return(
[
  // Reds
  "#d53e4f",
  "#e95c63",
  "#f46d75",

  // Oranges
  "#f46d43",
  "#f88c51",
  "#fdae61",

  // Yellows
  "#ffd166",
  "#ffe08a",
  "#fff1b6",

  // Yellow-greens
  "#d9ef8b",
  "#bfe17d",
  "#a6d96a",

  // Greens
  "#7bc87c",
  "#4daf6b",
  "#2ca25f",

  // Teals
  "#1fb9a8",
  "#17becf",
  "#0fa3b1",

  // Blue-teals
  "#2c7fb8",
  "#3288bd",
  "#3f95d1",

  // Blues
  "#4e79c5",
  "#5a8bd6",
  "#6ba3e6",

  // Purples
  "#7b6bd6",
  "#9467bd",
  "#a178d4",

  // Pinks
  "#c06cbe",
  "#e377c2",
  "#f19cd8"
]
)}

function _root(d3,data,width)
{
  const hierarchy = d3
    .hierarchy({ name: (typeof window.tv === 'function' ? window.tv("Total Pregrado") : "Total Pregrado"), children: data })
    .sum((d) => d.value || 0)
    .sort((a, b) => b.height - a.height || b.value - a.value);
  const root = d3.partition().size([width, 600])(hierarchy);
  const maxDepth = root.leaves()[0].depth;

  return root;
}


function _23(colorCategorico){return(
colorCategorico("John")
)}

function _data(levelOrder,d3,quartiledData)
{
  const levelGetters = {
    NIVEL_PROGRAMA: (d) => d.NIVEL_PROGRAMA_1,
    TIPO_ADMISION: (d) => d.TIPO_ADMISION,
    CODIGO_FACULTAD_PROGRAMA: (d) => d.CODIGO_FACULTAD_PROGRAMA_1,
    CODIGO_PROGRAMA: (d) => d.PROGRAMA_PRINCIPAL,
    ESTATUS_ESTUDIANTE: (d) => d.ESTATUS_ESTUDIANTE,
    ESTRATO_SOCIAL: (d) => d.ESTRATO_SOCIAL,
    GRUPO_SEMESTRE: (d) => d.grupo_semestre,
    GRUPO_PUNTAJE: (d) => d.grupo_puntaje,
    INCOMPLETOS_TOTALES: (d) => d.INCOMPLETOS_TOTALES_ACUMULADOS,
    PRUEBAS_ACADEMICAS: (d) => d.PRUEBAS_ACADEMICAS_ACUMULADAS,
    SUSPENSIONES: (d) => d.SUSPENSIONES_ACUMULADAS,
    CUARTIL_PGA: (d) => d.quartile_pga,
    TOTAL_SEMESTRES: (d) => d.TOTAL_SEMESTRES == null ? null : String(+d.TOTAL_SEMESTRES).padStart(2, '0')
  };

  const levelsWithStatus = levelOrder.includes("ESTATUS_ESTUDIANTE")
    ? levelOrder
    : [...levelOrder, "ESTATUS_ESTUDIANTE"];

  function buildTree(items, levels, depth = 0) {
    if (depth >= levels.length) {
      return [];
    }

    const getter = levelGetters[levels[depth]] || ((d) => d[levels[depth]]);
    const grouped = d3.group(items, getter);

    return Array.from(grouped, ([key, group]) => {
      const node = {
        name: (typeof window.tv === 'function' ? window.tv(String(key ?? "Unknown")) : String(key ?? "Unknown")),
        _graduates: group.filter(d => d.ESTATUS_ESTUDIANTE === "GRADUADO").length,
        _dropouts: group.filter(d => d.ESTATUS_ESTUDIANTE === "DESERTOR").length,
        _active: group.filter(d => d.ESTATUS_ESTUDIANTE === "ACTIVO").length,
        _total: group.length,
        _retained: group.filter(d => d.PROGRAMA_ORIGEN && d.PROGRAMA_PRINCIPAL && d.PROGRAMA_ORIGEN === d.PROGRAMA_PRINCIPAL).length
      };

      if (depth < levels.length - 1) {
        node.children = buildTree(group, levels, depth + 1);
      } else {
        node.value = group.length;
      }

      return node;
    });
  }

  return buildTree(quartiledData, levelOrder);
}


function _config1(configForm){return(
configForm("Variable 1")
)}

function _config2(configForm){return(
configForm("Variable 2")
)}

function _config3(configForm){return(
configForm("Variable 3")
)}

function _defaultDimensions(){return(
[
  "ESTATUS_ESTUDIANTE",
  "ESTRATO_SOCIAL",
  "GRUPO_FACULT",
  "TIPO_ADMISION",
  "PGA",
  "PORCENTAJE_CREDITOS_APROBADOS",
  "grupo_semestre",
  "TOTAL_SEMESTRES",
  "PRIMER_PERIODO_HISTORIAL",
  "ULTIMO_PERIODO_HISTORIAL",
  "CAT_CIUDADES"
]
)}

function _dimensions(parallelsetDataPlain){return(
Object.keys(parallelsetDataPlain[0]).filter(k => k !== "selected")
)}

function _parallelsetDataPlain(parallelsetData){return(
parallelsetData.map((d) => ({ ...d }))
)}

function _levelOptions(baseLevelFields,ntileVariables){return(
[...baseLevelFields, ...ntileVariables]
)}

function _ntileVariables(configsData){return(
(configsData || [])
  .filter((d) => d && d.variable)
  .map((d) => d.ntiles === "cut"
    ? `${d.variable}_cut${d.cutValue}`
    : d.ntiles === 4 ? `${d.variable}_Q4` : `${d.variable}_D10`)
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
    const num = n > 4 ? String(i + 1).padStart(2, '0') : String(i + 1);
    return `${prefix}${num} (${lower} – ${upper})`;
  });

  scale.range(labels);

  return scale;
}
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


function _baseLevelFields(){return(
[
  "NIVEL_PROGRAMA",
  "GRUPO_SEMESTRE",
  "ESTATUS_ESTUDIANTE",
  "ESTRATO_SOCIAL",
  "TIPO_ADMISION",
  "CODIGO_FACULTAD_PROGRAMA",
  "CODIGO_PROGRAMA",
  "GRUPO_PUNTAJE",
  "INCOMPLETOS_TOTALES",
  "PRUEBAS_ACADEMICAS",
  "SUSPENSIONES",
  "CUARTIL_PGA",
  "PRIMER_PERIODO",
  "ULTIMO_PERIODO",
  "PREV_PROGRAM",
  "DOUBLE_PROGRAM"
]
)}

function _nodeMetricsCalculator()
{
  function attachMetrics(hierarchyRoot) {
    hierarchyRoot.each((d) => {
      if (d.depth === 0) return;
      const descendants = d.descendants();
      d.data._graduates = descendants
        .filter((n) => n.data.name?.includes("GRADUADO"))
        .reduce((sum, n) => sum + n.value, 0);
      d.data._dropouts = descendants
        .filter((n) => n.data.name?.includes("DESERTOR"))
        .reduce((sum, n) => sum + n.value, 0);
      d.data._active = descendants
        .filter((n) => n.data.name?.includes("ACTIVO"))
        .reduce((sum, n) => sum + n.value, 0);
    });
  }

  function getMetrics(node, hierarchy) {
    if (!node || node.depth === 0) return null;

    const descendants = node.descendants();
    const total = node.value;

    // Safety check for division by zero
    if (!total || total === 0) return null;

    // Calculate rates — prefer pre-attached counts from buildTree so metrics
    // work even when STUDENT_STATUS is not a level in the hierarchy.
    const graduates = node.data._graduates != null
      ? node.data._graduates
      : descendants.filter(n => n.data.name?.includes("GRADUADO")).reduce((sum, n) => sum + n.value, 0);
    const dropouts = node.data._dropouts != null
      ? node.data._dropouts
      : descendants.filter(n => n.data.name?.includes("DESERTOR")).reduce((sum, n) => sum + n.value, 0);
    const active = node.data._active != null
      ? node.data._active
      : descendants.filter(n => n.data.name?.includes("ACTIVO")).reduce((sum, n) => sum + n.value, 0);

    // Extract indicators from path
    const path = node
      .ancestors()
      .map((d) => d.data.name)
      .join("/");

    const gpaScore = path.includes("mayor a 3.8")
      ? 0.9
      : path.includes("menor a 3.8")
      ? 0.3
      : 0.5;
    const creditScore = path.includes("% mayor a 0.8")
      ? 0.9
      : path.includes("% menor a 0.8")
      ? 0.3
      : 0.5;
    const timeScore = path.includes("Sem menor a 12")
      ? 0.8
      : path.includes("Sem mayor a 12")
      ? 0.2
      : 0.5;

    return {
      graduationRate: graduates / total,
      dropoutRate: dropouts / total,
      activeRate: active / total,
      gpaScore,
      creditScore,
      timeScore,
      total,
      path
    };
  }

  return { getMetrics, attachMetrics };
}


function _colorModeCalculators(d3)
{
  function calculateRankColors(root, maxDepth, interpolator) {
    if (!root?.descendants) {
      console.error("Invalid root:", root);
      return { scales: {} };
    }

    const scales = {};

    d3.range(0, maxDepth + 1).forEach((depth) => {
      const nodesAtDepth = root.descendants().filter((d) => d.depth === depth);

      if (nodesAtDepth.length === 0) return;

      const values = nodesAtDepth.map((d) => d.value);
      const maxValue = d3.max(values);
      const minValue = d3.min(values);

      scales[depth] = {
        scale: d3
          .scaleSequential()
          .domain([minValue, maxValue])
          .interpolator(interpolator),
        getValue: (d) => d.value
      };
    });

    return { scales };
  }

  function calculateRiskColors(root, maxDepth, getMetrics, interpolator) {
    if (!root?.descendants) {
      console.error("Invalid root:", root);
      return { scales: {}, riskProfiles: new Map() };
    }

    if (typeof getMetrics !== "function") {
      console.error("getMetrics is not a function:", getMetrics);
      return { scales: {}, riskProfiles: new Map() };
    }

    const riskProfiles = new Map();

    root.descendants().forEach((d) => {
      const metrics = getMetrics(d);

      if (!metrics) return;

      const { dropoutRate, graduationRate, gpaScore, creditScore, timeScore } =
        metrics;

      if (
        [dropoutRate, graduationRate, gpaScore, creditScore, timeScore].some(
          (v) => typeof v !== "number"
        )
      )
        return;

      const riskScore =
        dropoutRate * 0.35 +
        (1 - graduationRate) * 0.25 +
        (1 - gpaScore) * 0.2 +
        (1 - creditScore) * 0.1 +
        (1 - timeScore) * 0.1;

      riskProfiles.set(d, { score: riskScore, metrics });
    });

    // Create scales for each depth level
    const scales = {};
    d3.range(0, maxDepth + 1).forEach((depth) => {
      const nodesAtDepth = root.descendants().filter((d) => d.depth === depth);
      const nodesWithRisk = nodesAtDepth.filter((n) => riskProfiles.has(n));

      if (nodesWithRisk.length === 0) return;

      const riskScores = nodesWithRisk.map((n) => riskProfiles.get(n).score);
      const maxRisk = d3.max(riskScores);
      const minRisk = d3.min(riskScores);

      scales[depth] = {
        scale: d3
          .scaleSequential()
          .domain([minRisk, maxRisk])
          .interpolator(interpolator),
        getValue: (d) => riskProfiles.get(d)?.score
      };
    });

    return { scales, riskProfiles };
  }

  function calculateSuccessColors(root, maxDepth, getMetrics, interpolator) {
    if (!root?.descendants) {
      console.error("Invalid root:", root);
      return { scales: {}, successProfiles: new Map() };
    }

    if (typeof getMetrics !== "function") {
      console.error("getMetrics is not a function:", getMetrics);
      return { scales: {}, successProfiles: new Map() };
    }

    const successProfiles = new Map();

    root.descendants().forEach((d) => {
      const metrics = getMetrics(d);
      if (!metrics) return;

      const { dropoutRate, graduationRate, gpaScore, creditScore, timeScore } =
        metrics;

      if (
        [dropoutRate, graduationRate, gpaScore, creditScore, timeScore].some(
          (v) => typeof v !== "number"
        )
      )
        return;

      const successScore =
        graduationRate * 0.4 +
        (1 - dropoutRate) * 0.3 +
        gpaScore * 0.15 +
        creditScore * 0.1 +
        timeScore * 0.05;

      successProfiles.set(d, successScore);
    });

    const scales = {};
    d3.range(0, maxDepth + 1).forEach((depth) => {
      const nodesAtDepth = root.descendants().filter((d) => d.depth === depth);
      const nodesWithSuccess = nodesAtDepth.filter((n) =>
        successProfiles.has(n)
      );

      if (nodesWithSuccess.length === 0) return;

      const successScores = nodesWithSuccess.map((n) => successProfiles.get(n));
      const maxSuccess = d3.max(successScores);
      const minSuccess = d3.min(successScores);

      scales[depth] = {
        scale: d3
          .scaleSequential()
          .domain([minSuccess, maxSuccess])
          .interpolator(interpolator),
        getValue: (d) => successProfiles.get(d)
      };
    });

    return { scales, successProfiles };
  }

  function calculateFragmentationColors(
    root,
    maxDepth,
    bandHeight,
    getMetrics,
    interpolator
  ) {
    if (!root?.descendants) {
      console.error("Invalid root:", root);
      return { scales: {}, densityScores: new Map(), quadtree: null };
    }

    if (typeof getMetrics !== "function") {
      console.error("getMetrics is not a function:", getMetrics);
      return { scales: {}, densityScores: new Map(), quadtree: null };
    }

    const spatialData = root.descendants().map((d) => ({
      node: d,
      x: (d.x0 + d.x1) / 2,
      y: d.depth * bandHeight + bandHeight / 2,
      metrics: getMetrics(d)
    }));

    const quadtree = d3
      .quadtree()
      .x((d) => d.x)
      .y((d) => d.y)
      .addAll(spatialData);

    const densityScores = new Map();
    const searchRadius = 150;

    spatialData.forEach((item) => {
      let nearbyCount = 0;

      quadtree.visit((node, x0, y0, x1, y1) => {
        if (!node.length) {
          const dx = node.data.x - item.x;
          const dy = node.data.y - item.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < searchRadius && distance > 0) {
            nearbyCount++;
          }
        }
        return (
          x0 > item.x + searchRadius ||
          x1 < item.x - searchRadius ||
          y0 > item.y + searchRadius ||
          y1 < item.y - searchRadius
        );
      });

      densityScores.set(item.node, nearbyCount);
    });

    const scales = {};
    d3.range(0, maxDepth + 1).forEach((depth) => {
      const nodesAtDepth = root.descendants().filter((d) => d.depth === depth);
      const nodesWithDensity = nodesAtDepth.filter((n) => densityScores.has(n));

      if (nodesWithDensity.length === 0) return;

      const densities = nodesWithDensity.map((n) => densityScores.get(n));
      const maxDensity = d3.max(densities);
      const minDensity = d3.min(densities);

      scales[depth] = {
        scale: d3
          .scaleSequential()
          .domain([minDensity, maxDensity])
          .interpolator(interpolator),
        getValue: (d) => densityScores.get(d)
      };
    });

    return { scales, densityScores, quadtree };
  }

  function calculateHotspotColors(
    root,
    maxDepth,
    bandHeight,
    getMetrics,
    interpolator
  ) {
    if (!root?.descendants) {
      console.error("Invalid root:", root);
      return { scales: {}, hotspotScores: new Map(), quadtree: null };
    }

    if (typeof getMetrics !== "function") {
      console.error("getMetrics is not a function:", getMetrics);
      return { scales: {}, hotspotScores: new Map(), quadtree: null };
    }

    const spatialData = root.descendants().map((d) => ({
      node: d,
      x: (d.x0 + d.x1) / 2,
      y: d.depth * bandHeight + bandHeight / 2,
      metrics: getMetrics(d)
    }));

    const quadtree = d3
      .quadtree()
      .x((d) => d.x)
      .y((d) => d.y)
      .addAll(spatialData);

    const hotspotScores = new Map();
    const searchRadius = 150;

    spatialData.forEach((item) => {
      let nearbyCount = 0;
      let nearbyDropoutSum = 0;

      quadtree.visit((node, x0, y0, x1, y1) => {
        if (!node.length) {
          const dx = node.data.x - item.x;
          const dy = node.data.y - item.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < searchRadius && distance > 0) {
            nearbyCount++;
            if (node.data.metrics) {
              nearbyDropoutSum += node.data.metrics.dropoutRate;
            }
          }
        }
        return (
          x0 > item.x + searchRadius ||
          x1 < item.x - searchRadius ||
          y0 > item.y + searchRadius ||
          y1 < item.y - searchRadius
        );
      });

      const avgDropout = nearbyCount > 0 ? nearbyDropoutSum / nearbyCount : 0;
      hotspotScores.set(item.node, avgDropout);
    });

    const scales = {};
    d3.range(0, maxDepth + 1).forEach((depth) => {
      const nodesAtDepth = root.descendants().filter((d) => d.depth === depth);
      const nodesWithHotspot = nodesAtDepth.filter((n) => hotspotScores.has(n));

      if (nodesWithHotspot.length === 0) return;

      const hotspots = nodesWithHotspot.map((n) => hotspotScores.get(n));
      const maxHotspot = d3.max(hotspots);
      const minHotspot = d3.min(hotspots);

      scales[depth] = {
        scale: d3
          .scaleSequential()
          .domain([minHotspot, maxHotspot])
          .interpolator(interpolator),
        getValue: (d) => hotspotScores.get(d)
      };
    });

    return { scales, hotspotScores, quadtree };
  }

  function calculateOutlierColors(root, maxDepth, getMetrics, interpolator) {
    if (!root?.descendants) {
      console.error("Invalid root:", root);
      return { scales: {}, outlierScores: new Map() };
    }

    if (typeof getMetrics !== "function") {
      console.error("getMetrics is not a function:", getMetrics);
      return { scales: {}, outlierScores: new Map() };
    }

    // Compute global mean and stdDev of dropout rates at each depth
    const globalStats = {};
    d3.range(1, maxDepth + 1).forEach((depth) => {
      const nodesAtDepth = root.descendants().filter(
        (d) => d.depth === depth && getMetrics(d)
      );
      const rates = nodesAtDepth.map((d) => getMetrics(d).dropoutRate);
      if (rates.length === 0) return;
      const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
      const variance =
        rates.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / rates.length;
      globalStats[depth] = { mean, stdDev: Math.sqrt(variance) };
    });

    // Score each node: how many global stdDevs away from the depth mean
    const outlierScores = new Map();
    root.descendants().forEach((d) => {
      if (d.depth === 0) return;
      const stats = globalStats[d.depth];
      if (!stats) return;
      const metrics = getMetrics(d);
      if (!metrics) return;
      const zScore =
        stats.stdDev > 0
          ? Math.abs(metrics.dropoutRate - stats.mean) / stats.stdDev
          : 0;
      outlierScores.set(d, zScore);
    });

    const scales = {};
    d3.range(1, maxDepth + 1).forEach((depth) => {
      const nodesWithScore = root
        .descendants()
        .filter((d) => d.depth === depth && outlierScores.has(d));
      if (nodesWithScore.length === 0) return;
      const scores = nodesWithScore.map((n) => outlierScores.get(n));
      scales[depth] = {
        scale: d3
          .scaleSequential()
          .domain([0, d3.max(scores)])
          .interpolator(interpolator),
        getValue: (d) => outlierScores.get(d)
      };
    });

    return { scales, outlierScores };
  }

  function calculateDeviationColors(root, maxDepth, interpolator) {
    const deviationScores = new Map();
    const globalByDepthName = d3.rollup(
      root.descendants().filter((d) => d.depth > 0),
      (nodes) => d3.sum(nodes, (d) => d.value) / root.value, // global rate
      (d) => d.depth,
      (d) => d.data.name
    );

    root.descendants().forEach((d) => {
      if (d.depth === 0 || !d.parent) return;

      const localProportion = d.value / d.parent.value;
      const globalProportion =
        globalByDepthName.get(d.depth)?.get(d.data.name) ?? 0;

      // deviation: positive = over-represented, negative = under-represented
      const deviation = localProportion - globalProportion;
      deviationScores.set(d, deviation);
    });

    const scales = {};
    d3.range(1, maxDepth + 1).forEach((depth) => {
      const nodesAtDepth = root.descendants().filter((d) => d.depth === depth);
      const nodesWithDeviation = nodesAtDepth.filter((n) =>
        deviationScores.has(n)
      );
      if (nodesWithDeviation.length === 0) return;

      const deviations = nodesWithDeviation.map((n) => deviationScores.get(n));
      const maxAbs = d3.max(deviations.map(Math.abs));

      scales[depth] = {
        scale: d3
          .scaleSequential()
          .domain([-maxAbs, maxAbs])
          .interpolator(interpolator),
        getValue: (d) => deviationScores.get(d)
      };
    });

    return { scales, deviationScores, globalByDepthName };
  }

  function calculateDeviationGlobalColors(root, maxDepth, interpolator) {
    const deviationScores = new Map();
    const globalByDepthName = d3.rollup(
      root.descendants().filter((d) => d.depth > 0),
      (nodes) => d3.sum(nodes, (d) => d.value) / root.value,
      (d) => d.depth,
      (d) => d.data.name
    );

    root.descendants().forEach((d) => {
      if (d.depth === 0 || !d.parent) return;
      const localProportion = d.value / d.parent.value;
      const globalProportion = globalByDepthName.get(d.depth)?.get(d.data.name) ?? 0;
      deviationScores.set(d, localProportion - globalProportion);
    });

    const allDeviations = [...deviationScores.values()];
    const maxAbs = d3.max(allDeviations.map(Math.abs));
    const sharedScale = d3.scaleSequential().domain([-maxAbs, maxAbs]).interpolator(interpolator);

    const scales = {};
    d3.range(1, maxDepth + 1).forEach((depth) => {
      const nodesAtDepth = root.descendants().filter((d) => d.depth === depth && deviationScores.has(d));
      if (nodesAtDepth.length === 0) return;
      scales[depth] = {
        scale: sharedScale,
        getValue: (d) => deviationScores.get(d)
      };
    });

    return { scales, deviationScores, globalByDepthName };
  }

  function calculateRetentionColors(root, maxDepth, interpolator) {
    if (!root?.descendants) return { scales: {} };

    const retentionRates = new Map();
    root.descendants().forEach(d => {
      if (d.depth === 0) return;
      const total = d.data._total;
      if (!total) return;
      retentionRates.set(d, d.data._retained / total);
    });

    const scales = {};
    d3.range(1, maxDepth + 1).forEach(depth => {
      const nodesAtDepth = root.descendants().filter(d => d.depth === depth && retentionRates.has(d));
      if (nodesAtDepth.length === 0) return;
      const rates = nodesAtDepth.map(d => retentionRates.get(d));
      const avg = d3.mean(rates);
      const maxDev = d3.max(rates.map(r => Math.abs(r - avg))) || 1;
      scales[depth] = {
        scale: d3.scaleSequential().domain([avg - maxDev, avg + maxDev]).interpolator(interpolator),
        getValue: d => retentionRates.get(d)
      };
    });

    return { scales, retentionRates };
  }

  return {
    calculateRankColors,
    calculateRiskColors,
    calculateSuccessColors,
    calculateFragmentationColors,
    calculateHotspotColors,
    calculateOutlierColors,
    calculateDeviationColors,
    calculateDeviationGlobalColors,
    calculateRetentionColors
  };
}


function _colorModeConfig(){return(
[
  {
    value: "rank",
    label: "Group size",
    explanation: `<b>Group size:</b> Colors show which paths have more or fewer students.<br>
      • <span style="color:teal">◼ Teal</span> = Largest groups<br>
      • <span style="color:gray">◼ Mid gray</span> = Medium groups<br>
      • <span style="color:lightgray; background:#555; padding: 0 3px">◼ Light gray</span> = Small groups`
  },
  {
    value: "risk",
    label: "Risk profiles",
    explanation: `<b>Risk profiles:</b> Groups paths with similar dropout and performance patterns. Colors act as a risk thermometer.<br>
      • Weighs: dropout (35%), non-graduation (25%), low GPA (20%), few credits (10%), extended time (10%)<br>
      • <span style="color:red">◼ Red</span> = HIGH risk<br>
      • <span style="color:hotpink">◼ Hot pink</span> = Moderate risk<br>
      • <span style="color:pink">◼ Light pink</span> = Low risk`
  },
  {
    value: "success",
    label: "Success profiles",
    explanation: `<b>Success profiles:</b> Groups paths with similar successful graduation patterns.<br>
      • Focuses on: graduation (40%), retention (30%), good GPA (15%), credits (10%), time (5%)<br>
      • <span style="color:lightgreen">◼ Light green</span> = Higher success<br>
      • <span style="color:hotpink">◼ Hot pink</span> = Moderate success<br>
      • <span style="color:pink">◼ Light pink</span> = Lower success`
  },
  {
    value: "hotspot",
    label: "Dropout hotspots",
    explanation: `<b>Hotspots:</b> Identifies "hot spots" where high dropout rates concentrate.<br>
      • <span style="color:purple">◼ Purple</span> = CRITICAL zone (high dropout concentration, urgent intervention)<br>
      • <span style="color:#7b3fa0">◼ Mid purple</span> = Caution zone<br>
      • <span style="color:lightgray; background:#555; padding: 0 3px">◼ Light gray</span> = Safe zone`
  },
  {
    value: "outlier",
    label: "Outlier cases",
    explanation: `<b>Outlier cases:</b> Each block is compared against <i>all blocks at the same depth</i> — e.g. a GPA block in semester 7 is compared to GPA blocks across all semesters.<br>
      • <span style="color:darkblue">◼ Dark blue</span> = Dropout rate far above the global average at this level (stands out)<br>
      • <span style="color:#4a90d9">◼ Mid blue</span> = Moderately above average<br>
      • <span style="color:lightblue">◼ Light blue</span> = Close to the average dropout rate at this level ✓<br>
      • Example: If GPA &lt; 3.8 blocks average 40% dropout across all semesters, a block with 70% dropout appears dark blue`
  },
  {
    value: "fragmentation",
    label: "Fragmentation",
    explanation: `<b>Fragmentation:</b> Shows how spatially dispersed a group's students are across the icicle layout using spatial density.<br>
    • <span style="color:darkorange">◼ Orange</span> = High fragmentation (students scattered across many paths)<br>
    • <span style="color:lightgray; background:#555; padding: 0 3px">◼ Light gray</span> = Low fragmentation (students concentrated in few paths)`
  },
  {
    value: "deviation",
    label: "Per level proportion deviation",
    explanation: `<b>Per level proportion deviation:</b> Shows whether a subgroup over- or under-represents a category relative to its global proportion. Each level has its own independent color scale, so the same color intensity at different levels does not imply the same deviation magnitude.<br>
    • <span style="color:#4575b4">◼ Blue</span> = Over-represented (e.g. ACTIVE is 58.8% here vs 52.3% globally)<br>
    • <span style="color:#ffffbf; background:#999; padding: 0 3px">◼ Yellow</span> = Equal to the global proportion (no deviation)<br>
    • <span style="color:#d73027">◼ Red</span> = Under-represented (e.g. ACTIVE is 48.7% here vs 52.3% globally)`
  },
  {
    value: "deviationGlobal",
    label: "Global proportion deviation (shared scale)",
    explanation: `<b>Global proportion deviation (shared scale):</b> Same as Per level proportion deviation but uses a single color scale across all levels, so colors are directly comparable between levels.<br>
    • <span style="color:#4575b4">◼ Blue</span> = Over-represented<br>
    • <span style="color:#ffffbf; background:#999; padding: 0 3px">◼ Yellow</span> = Equal to the global proportion (no deviation)<br>
    • <span style="color:#d73027">◼ Red</span> = Under-represented`
  },
  {
    value: "retention",
    label: "Program retention",
    explanation: `<b>Program retention:</b> Shows what proportion of students in each group kept their original program (PROGRAMA_ORIGEN = PROGRAMA_PRINCIPAL), relative to the average retention rate at that level.<br>
    • <span style="color:#1a9641">◼ Green</span> = Above average retention (program keeps its students)<br>
    • <span style="color:#ffffbf; background:#999; padding: 0 3px">◼ Yellow</span> = Around average<br>
    • <span style="color:#d7191c">◼ Red</span> = Below average retention (students tend to switch programs)`
  }

]
)}

function _colorModesData(d3,data,nodeMetricsCalculator,colorModeCalculators,colorModeInterpolators)
{
  const hierarchy = d3
    .hierarchy({ name: (typeof window.tv === 'function' ? window.tv("Total Pregrado") : "Total Pregrado"), children: data })
    .sum((d) => d.value || 0)
    .sort((a, b) => b.height - a.height || b.value - a.value);
  const root = d3.partition().size([1100, 800])(hierarchy);
  const maxDepth = root.leaves()[0].depth;
  const bandHeight = 800 / 7;

  // Get metrics calculator
  const { getMetrics } = nodeMetricsCalculator;
  const metricsGetter = (d) => getMetrics(d, hierarchy);

  // Calculate all color modes WITH interpolators
  const modes = {
    rank: colorModeCalculators.calculateRankColors(
      root,
      maxDepth,
      colorModeInterpolators.rank
    ),
    risk: colorModeCalculators.calculateRiskColors(
      root,
      maxDepth,
      metricsGetter,
      colorModeInterpolators.risk
    ),
    success: colorModeCalculators.calculateSuccessColors(
      root,
      maxDepth,
      metricsGetter,
      colorModeInterpolators.success
    ),
    fragmentation: colorModeCalculators.calculateFragmentationColors(
      root,
      maxDepth,
      bandHeight,
      metricsGetter,
      colorModeInterpolators.fragmentation
    ),
    hotspot: colorModeCalculators.calculateHotspotColors(
      root,
      maxDepth,
      bandHeight,
      metricsGetter,
      colorModeInterpolators.hotspot
    ),
    outlier: colorModeCalculators.calculateOutlierColors(
      root,
      maxDepth,
      metricsGetter,
      colorModeInterpolators.outlier
    ),
    deviation: colorModeCalculators.calculateDeviationColors(
      root,
      maxDepth,
      colorModeInterpolators.deviation
    ),
    deviationGlobal: colorModeCalculators.calculateDeviationGlobalColors(
      root,
      maxDepth,
      colorModeInterpolators.deviationGlobal
    ),
    retention: colorModeCalculators.calculateRetentionColors(
      root,
      maxDepth,
      colorModeInterpolators.retention
    )
  };

  return { modes, root, hierarchy, maxDepth };
}


function _riskProfilesTable(colorModesData)
{
  const profiles = colorModesData.modes.risk.riskProfiles;
  const data = [];

  profiles.forEach((value, node) => {
    data.push({
      path: node
        .ancestors()
        .map((d) => d.data.name)
        .reverse()
        .join(" > "),
      riskScore: value.score.toFixed(3),
      dropoutRate: value.metrics.dropoutRate.toFixed(3),
      graduationRate: value.metrics.graduationRate.toFixed(3),
      studentCount: node.value
    });
  });

  return data.sort((a, b) => b.riskScore - a.riskScore);
}


function _swatches(html){return(
function swatches(colors) {
  return html`${colors.map(
    (c) => `<div title="${c}" style="
  display: inline-block;
  margin-right: 3px;
  width: 33px;
  height: 33px;
  background: ${c};
"></div>`
  )}`;
}
)}

function _ramp(DOM){return(
function ramp(color, n = 512) {
  const canvas = DOM.canvas(n, 1);
  const context = canvas.getContext("2d");
  canvas.style.margin = "0";
  canvas.style.width = "100%";
  canvas.style.height = "40px";
  canvas.style.imageRendering = "pixelated";
  for (let i = 0; i < n; ++i) {
    context.fillStyle = color(i / (n - 1));
    context.fillRect(i, 0, 1, 1);
  }
  return canvas;
}
)}

function _44(parallelsetDataFiltered){return(
parallelsetDataFiltered.length
)}

function _45(divPGA){return(
divPGA
)}

function _46(porcentajeCred){return(
porcentajeCred
)}

function _47(cantSemestres){return(
cantSemestres
)}

function _48(divIcfes){return(
divIcfes
)}

function _admisionClasifCol(parallelsetData){return(
parallelsetData
)}

function _currentZoomPath(){return(
null
)}

function _MultiAutoSelect(require){return(
require("multi-auto-select")
)}

export default function define(runtime, observer) {
  const main = runtime.module();
  main.variable(observer()).define(["md"], _1);
  main.variable(observer("viewof navioVariables")).define("viewof navioVariables", ["Inputs","dimensions","defaultDimensions"], _navioVariables);
  main.variable(observer("navioVariables")).define("navioVariables", ["Generators", "viewof navioVariables"], (G, _) => G.input(_));
  main.variable(observer("viewof parallelsetDataFiltered")).define("viewof parallelsetDataFiltered", ["navio","parallelsetDataPlain","navioVariables"], _parallelsetDataFiltered);
  main.variable(observer("parallelsetDataFiltered")).define("parallelsetDataFiltered", ["Generators", "viewof parallelsetDataFiltered"], (G, _) => G.input(_));
  main.variable(observer("viewof divPGA")).define("viewof divPGA", ["Inputs"], _divPGA);
  main.variable(observer("divPGA")).define("divPGA", ["Generators", "viewof divPGA"], (G, _) => G.input(_));
  main.variable(observer("viewof porcentajeCred")).define("viewof porcentajeCred", ["Inputs"], _porcentajeCred);
  main.variable(observer("porcentajeCred")).define("porcentajeCred", ["Generators", "viewof porcentajeCred"], (G, _) => G.input(_));
  main.variable(observer("viewof cantSemestres")).define("viewof cantSemestres", ["Inputs"], _cantSemestres);
  main.variable(observer("cantSemestres")).define("cantSemestres", ["Generators", "viewof cantSemestres"], (G, _) => G.input(_));
  main.variable(observer("viewof nConfigs")).define("viewof nConfigs", ["Inputs"], _nConfigs);
  main.variable(observer("nConfigs")).define("nConfigs", ["Generators", "viewof nConfigs"], (G, _) => G.input(_));
  main.variable(observer()).define(["html","viewof config1","nConfigs","viewof config2","viewof config3"], _8);
  main.variable(observer()).define(["html","viewof levelOrder"], _9);
  main.variable(observer("viewof swatch")).define("viewof swatch", ["modeInterpolators","selectedColorMode","d3","ramp"], _swatch);
  main.variable(observer("swatch")).define("swatch", ["Generators", "viewof swatch"], (G, _) => G.input(_));
  main.variable(observer("myBandHeight")).define("myBandHeight", _myBandHeight);
  main.variable(observer("sortAlpha")).define("sortAlpha", [], _sortAlpha);
  main.variable(observer("icicle")).define("icicle", ["d3","data","nodeMetricsCalculator","colorModeCalculators","colorModeInterpolators","mutable selectedColorMode","colorModeConfig","myBandHeight","sortAlpha"], _icicle);
  main.variable(observer()).define(["swatches","colors"], _12);
  main.variable(observer()).define(["colors"], _13);
  main.variable(observer()).define(["ramp","d3"], _14);
  main.variable(observer("viewof levelOrder")).define("viewof levelOrder", ["MultiAutoSelect","levelOptions"], _levelOrder);
  main.variable(observer("levelOrder")).define("levelOrder", ["Generators", "viewof levelOrder"], (G, _) => G.input(_));
  main.define("initial selectedColorMode", _selectedColorMode);
  main.variable(observer("mutable selectedColorMode")).define("mutable selectedColorMode", ["Mutable", "initial selectedColorMode"], (M, _) => new M(_));
  main.variable(observer("selectedColorMode")).define("selectedColorMode", ["mutable selectedColorMode"], _ => _.generator);
  main.variable(observer("colorModeInterpolators")).define("colorModeInterpolators", ["d3"], _colorModeInterpolators);
  main.variable(observer("modeInterpolators")).define("modeInterpolators", ["colorModeInterpolators"], _modeInterpolators);
  main.variable(observer("colorContinuo")).define("colorContinuo", ["d3","root"], _colorContinuo);
  main.variable(observer("colorCategorico")).define("colorCategorico", ["d3","colors"], _colorCategorico);
  main.variable(observer("colors")).define("colors", _colors);
  main.variable(observer("root")).define("root", ["d3","data","width"], _root);
  main.variable(observer()).define(["colorCategorico"], _23);
  main.variable(observer("data")).define("data", ["levelOrder","d3","quartiledData"], _data);
  main.variable(observer("viewof config1")).define("viewof config1", ["configForm"], _config1);
  main.variable(observer("config1")).define("config1", ["Generators", "viewof config1"], (G, _) => G.input(_));
  main.variable(observer("viewof config2")).define("viewof config2", ["configForm"], _config2);
  main.variable(observer("config2")).define("config2", ["Generators", "viewof config2"], (G, _) => G.input(_));
  main.variable(observer("viewof config3")).define("viewof config3", ["configForm"], _config3);
  main.variable(observer("config3")).define("config3", ["Generators", "viewof config3"], (G, _) => G.input(_));
  main.variable(observer("defaultDimensions")).define("defaultDimensions", _defaultDimensions);
  main.variable(observer("dimensions")).define("dimensions", ["parallelsetDataPlain"], _dimensions);
  main.variable(observer("parallelsetDataPlain")).define("parallelsetDataPlain", ["parallelsetData"], _parallelsetDataPlain);
  main.variable(observer("levelOptions")).define("levelOptions", ["baseLevelFields","ntileVariables"], _levelOptions);
  main.define("initial configsData", [], () => [{ variable: null, ntiles: 4, groupVar: "(No grouping)" }]);
  main.variable(observer("mutable configsData")).define("mutable configsData", ["Mutable", "initial configsData"], (M, _) => new M(_));
  main.variable(observer("configsData")).define("configsData", ["mutable configsData"], _ => _.generator);
  main.variable(observer("ntileVariables")).define("ntileVariables", ["configsData"], _ntileVariables);
  main.variable(observer("computeNTiles")).define("computeNTiles", ["d3"], _computeNTiles);
  main.variable(observer("quartiledData")).define("quartiledData", ["configsData","parallelsetDataFiltered","computeNTiles","d3"], _quartiledData);
  main.variable(observer("baseLevelFields")).define("baseLevelFields", _baseLevelFields);
  main.variable(observer("nodeMetricsCalculator")).define("nodeMetricsCalculator", _nodeMetricsCalculator);
  main.variable(observer("colorModeCalculators")).define("colorModeCalculators", ["d3"], _colorModeCalculators);
  main.variable(observer("colorModeConfig")).define("colorModeConfig", _colorModeConfig);
  main.variable(observer("colorModesData")).define("colorModesData", ["d3","data","nodeMetricsCalculator","colorModeCalculators","colorModeInterpolators"], _colorModesData);
  main.variable(observer("riskProfilesTable")).define("riskProfilesTable", ["colorModesData"], _riskProfilesTable);
  main.variable(observer("swatches")).define("swatches", ["html"], _swatches);
  main.variable(observer("ramp")).define("ramp", ["DOM"], _ramp);
  main.variable(observer()).define(["parallelsetDataFiltered"], _44);
  main.variable(observer()).define(["divPGA"], _45);
  main.variable(observer()).define(["porcentajeCred"], _46);
  main.variable(observer()).define(["cantSemestres"], _47);
  main.variable(observer()).define(["divIcfes"], _48);
  main.variable(observer("admisionClasifCol")).define("admisionClasifCol", ["parallelsetData"], _admisionClasifCol);
  const child1 = runtime.module(define1);
  main.import("configForm", child1);
  main.define("initial currentZoomPath", _currentZoomPath);
  main.variable(observer("mutable currentZoomPath")).define("mutable currentZoomPath", ["Mutable", "initial currentZoomPath"], (M, _) => new M(_));
  main.variable(observer("currentZoomPath")).define("currentZoomPath", ["mutable currentZoomPath"], _ => _.generator);
  const child2 = runtime.module(define2);
  main.import("divIcfes", child2);
  main.variable(observer("MultiAutoSelect")).define("MultiAutoSelect", ["require"], _MultiAutoSelect);
  const child3 = runtime.module(define3);
  main.import("vl", child3);
  const child4 = runtime.module(define2);
  main.import("parallelsetData", child4);
  const child5 = runtime.module(define4);
  main.import("navio", child5);
  return main;
}
