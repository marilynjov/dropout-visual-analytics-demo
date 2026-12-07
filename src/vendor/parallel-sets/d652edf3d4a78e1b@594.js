function _divIcfes(Inputs){return(
Inputs.range([0, 500], {
  value: 340,
  step: 10,
  label: "División ICFES"
})
)}

export default function define(runtime, observer) {
  const main = runtime.module();
  main.variable(observer("viewof divIcfes")).define("viewof divIcfes", ["Inputs"], _divIcfes);
  main.variable(observer("divIcfes")).define("divIcfes", ["Generators", "viewof divIcfes"], (G, _) => G.input(_));
  return main;
}
