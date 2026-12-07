import define1 from "./e93997d5089d7165@2303.js";
import define2 from "./1371b3b2446a73b4@335.js";
import define3 from "./9ac406907b45efa2@569.js";

function _1(md){return(
md`# Parallel Sets

A visualization technique for multidimensional categorical data [created by Robert Kosara and Caroline Ziemkiewicz](http://eagereyes.org/parallel-sets) and then [adapted to D3 by Jason Davies](https://www.jasondavies.com/parallel-sets/). This notebook illustrates my upgrade of the [d3.parsets library to d3 7](https://github.com/jasondavies/d3-parsets/pull/19)
`
)}

function _data(dataInput,d3){return(
dataInput({
  initialValue: d3.csv(
    "https://gist.githubusercontent.com/john-guerra/f8f073b92b8aedf962ba99ccd36c4205/raw/fc79f3f889e81eae0d1d85654ad69057072ae392/titanic.csv"
  )
})
)}

function _myHeight(slider){return(
slider({
  min: 1,
  max: 950,
  title: "Height"
})
)}

function _tension(slider){return(
slider({
  min:0.01,
  max:1,
  title:"Tension"
})
)}

function _attributesSelected(multiAutoSelect,dimensions){return(
multiAutoSelect({
  options: dimensions,
  value: dimensions.slice(0, 4),
  label: "Atributos a visualizar"
})
)}

function _chart(html,width,myHeight,style,parsets,attributesSelected,tension,d3,data)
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
    .datum(data)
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


function _7(md){return(
md`## The data`
)}

function _8(data){return(
data
)}

function _dimensions(data){return(
Object.keys(data[0])
)}

function _10(md){return(
md`## The code`
)}

function _parsets(d3)
{
  d3.parsets = function () {
    var event = d3.dispatch("sortDimensions", "sortCategories"),
      dimensions_ = autoDimensions,
      dimensionFormat = String,
      tooltip_ = defaultTooltip,
      categoryTooltip = defaultCategoryTooltip,
      value_,
      spacing = 20,
      width,
      height,
      tension = 1,
      tension0,
      duration = 500;

    // https://stackoverflow.com/questions/47844765/d3-rebind-in-d3-v4
    // Copies a variable number of methods from source to target.
    d3.rebind = function (target, source) {
      var i = 1,
        n = arguments.length,
        method;
      while (++i < n)
        target[(method = arguments[i])] = d3_rebind(
          target,
          source,
          source[method]
        );
      return target;
    };

    // Method is assumed to be a standard D3 getter-setter:
    // If passed with no arguments, gets the value.
    // If passed with arguments, sets the value and returns the target.
    function d3_rebind(target, source, method) {
      return function () {
        var value = method.apply(source, arguments);
        return value === source ? target : value;
      };
    }

    function d3_functor(v) {
      return typeof v === "function"
        ? v
        : function () {
            return v;
          };
    }

    function parsets(selection) {
      selection.each(function (data, i) {
        var currentData = data;
        var g = d3.select(this),
          ordinal = d3.scaleOrdinal(),
          dragging = false,
          dimensionNames = dimensions_.call(this, data, i),
          dimensions = [],
          tree = {
            children: {},
            count: 0
          },
          nodes,
          total,
          ribbon,
          ribbonEnter;
        d3.select(window).on("mousemove.parsets." + ++parsetsId, unhighlight);
        if (tension0 == null) tension0 = tension;
        g.selectAll(".ribbon, .ribbon-mouse")
          .data(["ribbon", "ribbon-mouse"], String)
          .enter()
          .append("g")
          .attr("class", String);
        updateDimensions();
        if (tension != tension0) {
          var t = d3.transition(g);
          if (t.tween) t.tween("ribbon", tensionTween);
          else tensionTween()(1);
        }

        function tensionTween() {
          var i = d3.interpolateNumber(tension0, tension);
          return function (t) {
            tension0 = i(t);
            ribbon.merge(ribbonEnter).attr("d", ribbonPath);
          };
        }

        function updateDimensions() {
          // Cache existing bound dimensions to preserve sort order.
          var dimension = g.selectAll("g.dimension"),
            cache = {};
          dimension.each(function (d) {
            cache[d.name] = d;
          });
          dimensionNames.forEach(function (d) {
            if (!cache.hasOwnProperty(d)) {
              cache[d] = {
                name: d,
                categories: []
              };
            }
            dimensions.push(cache[d]);
          });
          function swap(i, j) {
            let temp = dimensions[i];
            dimensions[i] = dimensions[j];
            dimensions[j] = temp;

            nodes = layout(tree, dimensions, ordinal);
            updateRibbons();
            updateCategories(g.selectAll("g.dimension"));
          }
          // Populate tree with existing nodes.
          g.select(".ribbon")
            .selectAll("path")
            .each(function (d) {
              var path = d.path.split("\0"),
                node = tree,
                n = path.length - 1;
              for (var i = 0; i < n; i++) {
                var p = path[i];
                node = node.children.hasOwnProperty(p)
                  ? node.children[p]
                  : (node.children[p] = {
                      children: {},
                      count: 0
                    });
              }
              node.children[d.name] = d;
            });
          tree = buildTree(tree, data, dimensions.map(dimensionName), value_);
          cache = dimensions.map(function (d) {
            var t = {};
            d.categories.forEach(function (c) {
              t[c.name] = c;
            });
            return t;
          });
          (function categories(d, i) {
            if (!d.children) return;
            var dim = dimensions[i],
              t = cache[i];
            for (var k in d.children) {
              if (!t.hasOwnProperty(k)) {
                dim.categories.push(
                  (t[k] = {
                    name: k
                  })
                );
              }
              categories(d.children[k], i + 1);
            }
          })(tree, 0);
          const domain = dimensions[0].categories
            .map((d) => d.name)
            .slice()
            .sort(d3.ascending);

          ordinal.domain(domain).range(d3.range(domain.length));
          nodes = layout(tree, dimensions, ordinal);
          total = getTotal(dimensions);
          dimensions.forEach(function (d) {
            d.count = total;
          });
          dimension = dimension.data(dimensions, dimensionName);
          var dEnter = dimension
            .enter()
            .append("g")
            .attr("class", "dimension")
            .attr("transform", function (d) {
              return "translate(0," + d.y + ")";
            })
            .on("mousedown.parsets", cancelEvent);
          dimension.merge(dEnter).each(function (d) {
            d.y0 = d.y;
            d.categories.forEach(function (d) {
              d.x0 = d.x;
            });
          });
          dEnter
            .append("rect")
            .attr("width", width)
            .attr("y", -45)
            .attr("height", 45);
          var textEnter = dEnter
            .append("text")
            .attr("class", "dimension")
            .attr("transform", "translate(0,-25)");
          textEnter
            .append("tspan")
            .attr("class", "name")
            .text(dimensionFormatName);
          textEnter
            .append("tspan")
            .attr("class", "sort alpha")
            .attr("dx", "2em")
            .text("alpha »")
            .on("mousedown.parsets", cancelEvent);
          textEnter
            .append("tspan")
            .attr("class", "sort size")
            .attr("dx", "2em")
            .text("size »")
            .on("mousedown.parsets", cancelEvent);
          dimension.merge(dEnter).call(
            d3
              .drag()
              // .subject(identity)
              .on("start", function (evt, d) {
                dragging = true;
                d.y0 = d.y;
              })
              .on("drag", function (evt, d) {
                const newY = d3.pointer(evt, this.parentNode)[1];

                d.y = newY;

                d3.select(this).attr("transform", "translate(0," + d.y + ")");

                // Smoothly interpolate ribbons
                const r = ribbon.filter(
                  (r) => r.source.dimension === d || r.target.dimension === d
                );

                r.each(function (rib) {
                  rib.source.dimension.y0 = rib.source.dimension.y;
                  rib.target.dimension.y0 = rib.target.dimension.y;
                });

                r.attr("d", ribbonPath);
              })
              .on("end", function (evt, d) {
                dragging = false;
                unhighlight();
                var y0 = 45,
                  dy = (height - y0 - 2) / (dimensions.length - 1);
                dimensions.forEach(function (d, i) {
                  d.y = y0 + i * dy;
                });
                transition(d3.select(this))
                  .attr("transform", "translate(0," + d.y + ")")
                  .tween("ribbon", ribbonTweenY);
                if (typeof window._onParsetsDimensionReorder === 'function')
                  window._onParsetsDimensionReorder(dimensions.map(function(d) { return d.name; }));
              })
          );
          dimension
            .merge(dEnter)
            .select("text")
            .select("tspan.sort.alpha")
            .on(
              "click.parsets",
              sortBy(
                "alpha",
                function (a, b) {
                  return a.name < b.name ? 1 : -1;
                },
                dimension
              )
            );
          dimension
            .merge(dEnter)
            .select("text")
            .select("tspan.sort.size")
            .on(
              "click.parsets",
              sortBy(
                "size",
                function (a, b) {
                  return a.count - b.count;
                },
                dimension
              )
            );
          dimension
            .merge(dEnter)
            .transition()
            .duration(duration)
            .attr("transform", function (d) {
              return "translate(0," + d.y + ")";
            })
            .tween("ribbon", ribbonTweenY);
          dimension.exit().remove();
          updateCategories(dimension.merge(dEnter));
          updateRibbons();
        }

        function sortBy(type, f, dimensionSelection) {
          return function (evt, d) {
            var direction = (this.__direction = -(this.__direction || 1));
            d3.select(this).text(direction > 0 ? type + " »" : "« " + type); // Sort categories
            d.categories.sort(function (a, b) {
              return direction * f(a, b);
            });
            // Recompute layout (DO NOT rebuild tree)
            nodes = layout(tree, dimensions, ordinal);
            // Update categories correctly (scope to chart g, not whole document)
            updateCategories(g.selectAll("g.dimension"));
            // Update ribbons
            updateRibbons();
            event.call("sortCategories");
          };
        }

        function updateRibbons() {
          ribbon = g
            .select(".ribbon")
            .selectAll("path")
            .data(nodes, function (d) {
              return d.path;
            });
          ribbonEnter = ribbon
            .enter()
            .append("path")
            .each(function (d) {
              d.source.x0 = d.source.x;
              d.target.x0 = d.target.x;
            });
          ribbonEnter
            .merge(ribbon)
            .attr("class", function (d) {
              return "category-" + d.major;
            })
            .attr("d", ribbonPath);
          ribbonEnter.merge(ribbon).sort(function (a, b) {
            return b.count - a.count;
          });
          ribbon.exit().remove();
          var mouse = g
            .select(".ribbon-mouse")
            .selectAll("path")
            .data(nodes, function (d) {
              return d.path;
            });
          var mouseEnter = mouse.enter().append("path");
          mouseEnter.merge(mouse).on("mousemove.parsets", function (evt, r) {
            ribbon.classed("active", false);
            if (dragging) return;
            var thisMajor = r.major;

            var parentTotal = 0;

            nodes.forEach(function (n) {
              if (n.source.node === r.source.node) {
                parentTotal += n.count;
              }
            });
            var targetNode = r.target.node;
            var isLastLevel =
              dimensions.indexOf(r.target.dimension) === dimensions.length - 1;
            highlight((r = r.node), true);
            var html = tooltip_.call(this, r);
            if (parentTotal > 0) {
              html +=
                "<br><span style='opacity:0.7'>% Rel → " +
                percent(r.count / parentTotal) +
                "</span>";
            }
            // When hovering a ribbon that ends at the last dimension,
            // also show the aggregated count for all same-color ribbons
            // that flow into the same final category.
            if (isLastLevel) {
              var sameColorCount = 0;
              nodes.forEach(function (n) {
                if (n.major === thisMajor && n.target.node === targetNode) {
                  sameColorCount += n.count;
                }
              });
              if (sameColorCount > 0) {
                html +=
                  "<br><span style='opacity:0.7'>% Color → " +
                  comma(sameColorCount) +
                  " (" +
                  percent(sameColorCount / total) +
                  ")</span>";
              }
            }
            showTooltip(evt, html);
            evt.stopPropagation();
          });
          mouseEnter.merge(mouse).on("click.parsets", function (_evt, r) {
            if (typeof window._onParsetsFlowClick === 'function') {
              var path = r.path.split('\0').filter(Boolean);
              window._onParsetsFlowClick({ path: path, count: r.count, major: r.major,
                source: r.source.dimension.name, target: r.target.dimension.name });
            }
          });
          mouse
            .merge(mouseEnter)
            .sort(function (a, b) {
              return b.count - a.count;
            })
            .attr("d", ribbonPathStatic);
          mouse.exit().remove();
        }
        // Animates the x-coordinates only of the relevant ribbon paths.
        function ribbonTweenX(d) {
          var nodes = [d],
            r = ribbon.merge(ribbonEnter).filter(function (r) {
              var s, t;
              if (r.source.node === d) nodes.push((s = r.source));
              if (r.target.node === d) nodes.push((t = r.target));
              return s || t;
            }),
            i = nodes.map(function (d) {
              return d3.interpolateNumber(d.x0, d.x);
            }),
            n = nodes.length;
          return function (t) {
            for (var j = 0; j < n; j++) nodes[j].x0 = i[j](t);
            r.attr("d", ribbonPath);
          };
        }
        // Animates the y-coordinates only of the relevant ribbon paths.
        function ribbonTweenY(d) {
          var r = ribbon.merge(ribbonEnter).filter(function (r) {
              return (
                r.source.dimension.name == d.name ||
                r.target.dimension.name == d.name
              );
            }),
            i = d3.interpolateNumber(d.y0, d.y);
          return function (t) {
            d.y0 = i(t);
            r.attr("d", ribbonPath);
          };
        }
        function highlight(d, ancestors) {
          if (dragging || !d) return;

          var highlight = [];

          (function recurse(d) {
            if (!d) return;

            highlight.push(d);

            if (!d.children) return;

            for (var k in d.children) {
              recurse(d.children[k]);
            }
          })(d);

          highlight.shift();

          if (ancestors) {
            while (d) {
              highlight.push(d);
              d = d.parent;
            }
          }

          ribbon
            .filter(function (r) {
              var active = highlight.indexOf(r.node) >= 0;
              if (active) this.parentNode.appendChild(this);
              return active;
            })
            .classed("active", true);
        }
        // Unhighlight all nodes.
        function unhighlight() {
          if (dragging) return;
          if (ribbon) ribbon.classed("active", false);
          hideTooltip();
        }

        function updateCategories(g) {
          var category = g.selectAll("g.category").data(
            function (d) {
              return d.categories;
            },
            function (d) {
              return d.name;
            }
          );
          var categoryEnter = category
            .enter()
            .append("g")
            .attr("class", "category");
          categoryEnter.merge(category).attr("transform", function (d) {
            return "translate(" + d.x + ")";
          });
          category.exit().remove();
          category
            .merge(categoryEnter)
            .on("mousemove.parsets", function (evt, d) {
              if (ribbon) ribbon.classed("active", false);
              if (dragging) return;
              d.nodes.forEach(function (d) {
                highlight(d);
              });
              showTooltip(evt, categoryTooltip.call(this, d));
              evt.stopPropagation();
            })
            .on("mouseout.parsets", unhighlight)
            .on("click.parsets", function (_evt, d) {
              if (typeof window._onParsetsCategoryClick === 'function')
                window._onParsetsCategoryClick({ dimension: d.dimension.name, category: d.name, count: d.count });
            })
            .on("mousedown.parsets", cancelEvent)
            .call(
              d3
                .drag()
                .on("start", function (evt, d) {
                  dragging = true;
                  d.x0 = d.x;
                })
                .on("drag", function (evt, d) {
                  const pointerX = d3.pointer(evt, g.node())[0];
                  d.x = pointerX - d.dx / 2;
                  const categories = d.dimension.categories;
                  const oldIndex = categories.indexOf(d);
                  categories.splice(oldIndex, 1);
                  let newIndex = categories.findIndex(
                    (c) => pointerX < c.x + c.dx / 2
                  );
                  if (newIndex === -1) newIndex = categories.length;
                  categories.splice(newIndex, 0, d);
                  // IMPORTANT: visually reposition categories during drag
                  updateCategories(g);
                })
                .on("end", function (evt, d) {
                  dragging = false;
                  // Only recompute expensive layout here
                  nodes = layout(tree, dimensions, ordinal);
                  updateRibbons();
                  updateCategories(g);
                  highlight(d.node);
                  event.call("sortCategories");
                  if (typeof window._onParsetsCategoryReorder === 'function')
                    window._onParsetsCategoryReorder(d.dimension.name, d.dimension.categories.map(function(c) { return c.name; }));
                })
            );
          category
            .merge(categoryEnter)
            .transition()
            .duration(duration)
            .attr("transform", function (d) {
              return "translate(" + d.x + ")";
            })
            .tween("ribbon", ribbonTweenX);
          categoryEnter
            .append("rect")
            .attr("width", function (d) {
              return d.dx;
            })
            .attr("y", -20)
            .attr("height", 20);
          categoryEnter.append("line").style("stroke-width", 2);
          categoryEnter.append("text").attr("dy", "-.3em");
          category
            .merge(categoryEnter)
            .select("rect")
            .attr("width", function (d) {
              return d.dx;
            })
            .attr("class", function (d) {
              return (
                "category-" +
                (d.dimension === dimensions[0] ? ordinal(d.name) : "background")
              );
            });
          category
            .merge(categoryEnter)
            .select("line")
            .attr("x2", function (d) {
              return d.dx;
            });
          category
            .merge(categoryEnter)
            .select("text")
            .text(
              truncateText(
                function (d) {
                  return d.name;
                },
                function (d) {
                  return d.dx;
                }
              )
            );
        }
      });
    }

    parsets.dimensionFormat = function (_) {
      if (!arguments.length) return dimensionFormat;
      dimensionFormat = _;
      return parsets;
    };

    parsets.dimensions = function (_) {
      if (!arguments.length) return dimensions_;
      dimensions_ = d3_functor(_);
      return parsets;
    };

    parsets.value = function (_) {
      if (!arguments.length) return value_;
      value_ = d3_functor(_);
      return parsets;
    };

    parsets.width = function (_) {
      if (!arguments.length) return width;
      width = +_;
      return parsets;
    };

    parsets.height = function (_) {
      if (!arguments.length) return height;
      height = +_;
      return parsets;
    };

    parsets.spacing = function (_) {
      if (!arguments.length) return spacing;
      spacing = +_;
      return parsets;
    };

    parsets.tension = function (_) {
      if (!arguments.length) return tension;
      tension = +_;
      return parsets;
    };

    parsets.duration = function (_) {
      if (!arguments.length) return duration;
      duration = +_;
      return parsets;
    };

    parsets.tooltip = function (_) {
      if (!arguments.length) return tooltip;
      tooltip_ = _ == null ? defaultTooltip : _;
      return parsets;
    };

    parsets.categoryTooltip = function (_) {
      if (!arguments.length) return categoryTooltip;
      categoryTooltip = _ == null ? defaultCategoryTooltip : _;
      return parsets;
    };

    var body = d3.select("body");
    var tooltip = body
      .append("div")
      .style("display", "none")
      .attr("class", "parsets tooltip");

    return d3.rebind(parsets, event, "on").value(1).width(1100).height(600);

    function dimensionFormatName(d, i) {
      return dimensionFormat.call(this, d.name, i);
    }

    function showTooltip(evt, html) {
      tooltip
        .style("display", null)
        .style("left", evt.pageX + 15 + "px")
        .style("top", evt.pageY + 12 + "px")
        .html(html);
    }

    function hideTooltip() {
      tooltip.style("display", "none");
    }

    function transition(g) {
      return duration ? g.transition().duration(duration).ease(parsetsEase) : g;
    }

    function layout(tree, dimensions, ordinal) {
      var nodes = [],
        nd = dimensions.length,
        y0 = 45,
        dy = (height - y0 - 2) / (nd - 1);
      dimensions.forEach(function (d, i) {
        d.categories.forEach(function (c) {
          c.dimension = d;
          c.count = 0;
          c.nodes = [];
        });
        d.y = y0 + i * dy;
      });

      // Compute per-category counts.
      var total = (function rollup(d, i) {
        if (!d.children) return d.count;
        var dim = dimensions[i],
          total = 0;
        dim.categories.forEach(function (c) {
          var child = d.children[c.name];
          if (!child) return;
          c.nodes.push(child);
          var count = rollup(child, i + 1);
          c.count += count;
          total += count;
        });
        return total;
      })(tree, 0);

      // Stack the counts.
      dimensions.forEach(function (d) {
        d.categories = d.categories.filter(function (d) {
          return d.count;
        });
        var x = 0,
          p = spacing / (d.categories.length - 1);
        d.categories.forEach(function (c) {
          c.x = x;
          c.dx = (c.count / total) * (width - spacing);
          c.in = { dx: 0 };
          c.out = { dx: 0 };
          x += c.dx + p;
        });
      });

      var dim = dimensions[0];
      dim.categories.forEach(function (c) {
        var k = c.name;
        if (tree.children.hasOwnProperty(k)) {
          recurse(c, { node: tree.children[k], path: k }, 1, ordinal(k));
        }
      });

      function recurse(p, d, depth, major) {
        var node = d.node,
          dimension = dimensions[depth];
        dimension.categories.forEach(function (c) {
          var k = c.name;
          if (!node.children.hasOwnProperty(k)) return;
          var child = node.children[k];
          child.path = d.path + "\0" + k;
          var target = child.target || { node: c, dimension: dimension };
          target.x = c.in.dx;
          target.dx = (child.count / total) * (width - spacing);
          c.in.dx += target.dx;
          var source = child.source || {
            node: p,
            dimension: dimensions[depth - 1]
          };
          source.x = p.out.dx;
          source.dx = target.dx;
          p.out.dx += source.dx;

          child.node = child;
          child.source = source;
          child.target = target;
          child.major = major;
          nodes.push(child);
          if (depth + 1 < dimensions.length)
            recurse(c, child, depth + 1, major);
        });
      }
      return nodes;
    }

    // Dynamic path string for transitions.
    function ribbonPath(d) {
      var s = d.source,
        t = d.target;
      return ribbonPathString(
        s.node.x0 + s.x0,
        s.dimension.y0,
        s.dx,
        t.node.x0 + t.x0,
        t.dimension.y0,
        t.dx,
        tension0
      );
    }

    // Static path string for mouse handlers.
    function ribbonPathStatic(d) {
      var s = d.source,
        t = d.target;
      return ribbonPathString(
        s.node.x + s.x,
        s.dimension.y,
        s.dx,
        t.node.x + t.x,
        t.dimension.y,
        t.dx,
        tension
      );
    }

    function ribbonPathString(sx, sy, sdx, tx, ty, tdx, tension) {
      var m0, m1;
      return (
        tension === 1
          ? ["M", [sx, sy], "L", [tx, ty], "h", tdx, "L", [sx + sdx, sy], "Z"]
          : [
              "M",
              [sx, sy],
              "C",
              [sx, (m0 = tension * sy + (1 - tension) * ty)],
              " ",
              [tx, (m1 = tension * ty + (1 - tension) * sy)],
              " ",
              [tx, ty],
              "h",
              tdx,
              "C",
              [tx + tdx, m1],
              " ",
              [sx + sdx, m0],
              " ",
              [sx + sdx, sy],
              "Z"
            ]
      ).join("");
    }

    function compareY(a, b) {
      (a = height * a.y), (b = height * b.y);
      return a < b
        ? -1
        : a > b
        ? 1
        : a >= b
        ? 0
        : a <= a
        ? -1
        : b <= b
        ? 1
        : NaN;
    }
  };
  d3.parsets.tree = buildTree;

  function autoDimensions(d) {
    return d.length ? d3.keys(d[0]).sort() : [];
  }

  function cancelEvent(event) {
    event.stopPropagation();
    event.preventDefault();
  }

  function dimensionName(d) {
    return d.name;
  }

  function getTotal(dimensions) {
    return dimensions[0].categories.reduce(function (a, d) {
      return a + d.count;
    }, 0);
  }

  // Canvas used as fallback text measurer when SVG element not yet laid out.
  var _measureCanvas = null;
  function _measureText(str, el) {
    var len = el.getComputedTextLength();
    if (len > 0) return len;
    if (!_measureCanvas) _measureCanvas = document.createElement("canvas");
    var ctx = _measureCanvas.getContext("2d");
    var st = window.getComputedStyle(el);
    ctx.font = (st.fontStyle !== "normal" ? st.fontStyle + " " : "") +
               (st.fontWeight !== "normal" ? st.fontWeight + " " : "") +
               st.fontSize + " " + st.fontFamily;
    return ctx.measureText(str).width;
  }

  // Given a text function and width function, truncates the text if necessary to
  // fit within the given width.
  function truncateText(text, width) {
    return function (d, i) {
      var t = (this.textContent = text(d, i)),
        w = width(d, i);
      if (_measureText(t, this) <= w) return t;
      var lo = 0, hi = t.length + 1;
      while (lo < hi) {
        var mid = (lo + hi) >> 1;
        this.textContent = t.substr(0, mid) + "…";
        if (_measureText(this.textContent, this) < w) lo = mid + 1;
        else hi = mid;
      }
      return lo > 1 ? t.substr(0, lo - 2) + "…" : "…";
    };
  }

  var percent = d3.format(".2%"),
    comma = d3.format(",d"),
    parsetsEase = d3.easeElastic,
    parsetsId = 0;

  // Construct tree of all category counts for a given ordered list of
  // dimensions.  Similar to d3.nest, except we also set the parent.
  function buildTree(root, data, dimensions, value) {
    zeroCounts(root);
    var n = data.length,
      nd = dimensions.length;
    for (var i = 0; i < n; i++) {
      var d = data[i],
        v = +value(d, i),
        node = root;
      for (var j = 0; j < nd; j++) {
        var dimension = dimensions[j],
          category = d[dimension],
          children = node.children;
        node.count += v;
        node = children.hasOwnProperty(category)
          ? children[category]
          : (children[category] = {
              children: j === nd - 1 ? null : {},
              count: 0,
              parent: node,
              dimension: dimension,
              name: category
            });
      }
      node.count += v;
    }
    return root;
  }

  function zeroCounts(d) {
    d.count = 0;
    if (d.children) {
      for (var k in d.children) zeroCounts(d.children[k]);
    }
  }

  function identity(d) {
    return d;
  }

  function translateY(d) {
    return "translate(0," + d.y + ")";
  }

  function defaultTooltip(d) {
    var count = d.count,
      path = [];
    while (d.parent) {
      if (d.name) path.unshift(d.name);
      d = d.parent;
    }
    return (
      path.join(" → ") +
      "<br>" +
      comma(count) +
      " (" +
      percent(count / d.count) +
      ")"
    );
  }

  function defaultCategoryTooltip(d) {
    return (
      d.name +
      "<br>" +
      comma(d.count) +
      " (" +
      percent(d.count / d.dimension.count) +
      ")"
    );
  }

  return d3.parsets;
}


function _style(html){return(
html`<style>
#chart-container .dimension { cursor: ns-resize; }
#chart-container .dimension tspan.name {
  font-size: 1.4em;
  fill: #444;
  font-weight: 600;
  font-family: 'Inter', system-ui, sans-serif;
  letter-spacing: 0.02em;
}
#chart-container .dimension tspan.sort { fill: #aaa; cursor: pointer; opacity: 0; font-size: 0.75em; }
#chart-container .dimension tspan.sort:hover { fill: #555; }
#chart-container .dimension:hover tspan.name { fill: #111; }
#chart-container .dimension:hover tspan.sort { opacity: 1; }

#chart-container .dimension line { stroke: #ccc; stroke-width: 1px; }
#chart-container .dimension rect { stroke: none; fill-opacity: 0; }
#chart-container .dimension > rect, #chart-container .category-background { fill: #fff; }
#chart-container .dimension > rect { display: none; }

#chart-container .category { cursor: ew-resize; }
/* Rounded feel via opacity shift instead of hard fill */
#chart-container .category rect {
  rx: 3;
  ry: 3;
  transition: fill-opacity 0.15s ease;
}
#chart-container .category:hover rect { fill-opacity: .25; }
#chart-container .dimension:hover > rect { fill-opacity: .15; }

#chart-container .category text {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 0.9em;
  font-weight: 430;
  fill: #333;
  letter-spacing: 0.01em;
}

#chart-container .ribbon path {
  stroke-opacity: 0;
  fill-opacity: .28;
  transition: fill-opacity 0.2s ease;
}
#chart-container .ribbon path.active { fill-opacity: .75; }
#chart-container .ribbon-mouse path { fill-opacity: 0; stroke-opacity: 0; }

.parsets.tooltip {
  background: rgba(25, 25, 35, 0.82);
  color: #f0f0f0;
  position: absolute;
  padding: 8px 12px;
  border-radius: 6px;
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 12px;
  line-height: 1.5;
  pointer-events: none;
  box-shadow: 0 4px 16px rgba(0,0,0,0.25);
  border: 1px solid rgba(255,255,255,0.08);
  max-width: 220px;
}
</style>`
)}

function _d3(require){return(
require("d3@7")
)}

export default function define(runtime, observer) {
  const main = runtime.module();
  main.variable(observer()).define(["md"], _1);
  main.variable(observer("viewof data")).define("viewof data", ["dataInput","d3"], _data);
  main.variable(observer("data")).define("data", ["Generators", "viewof data"], (G, _) => G.input(_));
  main.variable(observer("viewof myHeight")).define("viewof myHeight", ["slider"], _myHeight);
  main.variable(observer("myHeight")).define("myHeight", ["Generators", "viewof myHeight"], (G, _) => G.input(_));
  main.variable(observer("viewof tension")).define("viewof tension", ["slider"], _tension);
  main.variable(observer("tension")).define("tension", ["Generators", "viewof tension"], (G, _) => G.input(_));
  main.variable(observer("viewof attributesSelected")).define("viewof attributesSelected", ["multiAutoSelect","dimensions"], _attributesSelected);
  main.variable(observer("attributesSelected")).define("attributesSelected", ["Generators", "viewof attributesSelected"], (G, _) => G.input(_));
  main.variable(observer("chart")).define("chart", ["html","width","myHeight","style","parsets","attributesSelected","tension","d3","data"], _chart);
  main.variable(observer()).define(["md"], _7);
  main.variable(observer()).define(["data"], _8);
  main.variable(observer("dimensions")).define("dimensions", ["data"], _dimensions);
  main.variable(observer()).define(["md"], _10);
  main.variable(observer("parsets")).define("parsets", ["d3"], _parsets);
  main.variable(observer("style")).define("style", ["html"], _style);
  main.variable(observer("d3")).define("d3", ["require"], _d3);
  const child1 = runtime.module(define1);
  main.import("slider", child1);
  const child2 = runtime.module(define2);
  main.import("dataInput", child2);
  const child3 = runtime.module(define3);
  main.import("multiAutoSelect", child3);
  return main;
}
