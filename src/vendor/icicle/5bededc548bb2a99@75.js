function _1(md){return(
md`# Input Number

A number input that works better on mobile. Uses [ReactiveWidgets.org](ReactiveWidgets.org)`
)}

function _val(InputNumber){return(
InputNumber([0,10], {label: "Label: "})
)}

function _3(val){return(
val
)}

function _InputNumber(htl,isMobile,ReactiveWidget){return(
function InputNumber(
  range = [0, 10],
  {
    step = 1,
    value = 0,
    label = "",
    pattern = "[0-9]*.?[0-9]{0,2}",
    format = (_) => parseFloat(_).toFixed(2),
    inputStyle = "margin-left: 5px;"
  } = {}
) {
  const [min, max] = range;
  const input = htl.html`<input 
    type=${isMobile() ? "text" : "number"}
    style=${inputStyle}
    inputmode="decimal" 
    pattern="${pattern}" 
    placeholder="${min}"
    min=${min} 
    max=${max} 
    step=${step}
    value=${value}
    name="min"></input>`;

  const widget = ReactiveWidget(htl.html`<label>${label}${input}</label>`, {
    value,
    showValue
  });

  function showValue() {
    console.log("🔢 input show Value", widget.value, input.value);
    // input.value = format(widget.value);
  }

  input.addEventListener("blur", function (evt) {
    evt.stopPropagation();
    evt.preventDefault();
    // console.log("input blur", input.value, widget.value);
    // Only format if there's a value and it's a valid number
    if (this.value !== undefined && !isNaN(parseFloat(this.value))) {
      this.value = format(this.value);
    }
  });

  input.addEventListener("input", (evt) => {
    console.log("input", input.value);
    if (input.value !== undefined && !isNaN(parseFloat(input.value))) {
      console.log("✅ input setting", input.value);
      evt.stopPropagation();
      widget.setValue(+input.value);
    }
  });

  return widget;
}
)}

function _ReactiveWidget(require){return(
require("reactive-widget-helper")
)}

function _isMobile(){return(
() => /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
)}

export default function define(runtime, observer) {
  const main = runtime.module();
  main.variable(observer()).define(["md"], _1);
  main.variable(observer("viewof val")).define("viewof val", ["InputNumber"], _val);
  main.variable(observer("val")).define("val", ["Generators", "viewof val"], (G, _) => G.input(_));
  main.variable(observer()).define(["val"], _3);
  main.variable(observer("InputNumber")).define("InputNumber", ["htl","isMobile","ReactiveWidget"], _InputNumber);
  main.variable(observer("ReactiveWidget")).define("ReactiveWidget", ["require"], _ReactiveWidget);
  main.variable(observer("isMobile")).define("isMobile", _isMobile);
  return main;
}
