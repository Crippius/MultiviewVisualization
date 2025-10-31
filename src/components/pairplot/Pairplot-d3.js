import * as d3 from "d3";
import globalBrushManager from "../../utils/brushManager";

class PairplotD3 {
  margin = { top: 40, right: 20, bottom: 40, left: 60 };
  size;
  height;
  width;
  matSvg;

  cellSize = 180;
  cellPadding = 15;
  circleRadius = 2.5;
  defaultOpacity = 0.5;
  highlightOpacity = 1;
  transitionDuration = 500;

  data;
  features;
  colorFeature;
  colorScale;
  scalesX = {};
  scalesY = {};
  brushes = {};

  // Callbacks
  onBrushCallback;
  onHoverCallback;
  onCellClick;
  onColorSelect;

  // Internal flags to distinguish brushing from clicking
  _isBrushing = false;
  _lastBrushEnd = 0;
  _activeCellKey = null;
  _lastSelectedIds = new Set();

  constructor(el) {
    this.el = el;
  }

  create = function (config) {
    this.size = { width: config.size.width, height: config.size.height };

    this.width = this.size.width - this.margin.left - this.margin.right;
    this.height = this.size.height - this.margin.top - this.margin.bottom;

    // initialize svg container
    const svgW = this.width + this.margin.left + this.margin.right;
    const svgH = this.height + this.margin.top + this.margin.bottom;
    this.svg = d3
      .select(this.el)
      .append("svg")
      .attr("viewBox", `0 0 ${svgW} ${svgH}`)
      .attr("preserveAspectRatio", "none")
      .style("width", "100%")
      .style("height", "100%");

    this.matSvg = this.svg
      .append("g")
      .attr("class", "pairplotG")
      .attr(
        "transform",
        "translate(" + this.margin.left + "," + this.margin.top + ")"
      );
  };

  resize = function (config) {
    if (!config || !config.size) return;
    this.size = { width: config.size.width, height: config.size.height };
    this.width = this.size.width - this.margin.left - this.margin.right;
    this.height = this.size.height - this.margin.top - this.margin.bottom;

    const svgW = this.width + this.margin.left + this.margin.right;
    const svgH = this.height + this.margin.top + this.margin.bottom;

    try {
      if (this.svg) {
        this.svg.attr("viewBox", `0 0 ${svgW} ${svgH}`);
      }
    } catch (e) {
      // ignore
    }
  };

  isDiscrete(feature, data) {
    const uniqueValues = new Set(data.map((d) => d[feature]));
    return uniqueValues.size <= 10; // treat as discrete if 10 or fewer unique values
  }

  // Create scale for a feature
  createScale(feature, data, range) {
    const isDisc = this.isDiscrete(feature, data);

    if (isDisc) {
      // Use point scale for discrete values
      const uniqueValues = Array.from(
        new Set(data.map((d) => d[feature]))
      ).sort();
      return d3.scalePoint().domain(uniqueValues).range(range).padding(0.5);
    } else {
      // Use linear scale for continuous values
      const vals = data.map((d) => this.scaleValue(feature, d[feature]));
      let extent = d3.extent(vals);
      // Always start axes at 0
      if (!extent || extent.length !== 2) extent = [0, 0];
      extent[0] = 0;
      return d3.scaleLinear().domain(extent).range(range).nice();
    }
  }

  scaleValue(attr, val) {
    if (val == null || val === "") return val;
    if (attr === "area") return +val / 1000; // k
    if (attr === "price") return +val / 1000000; // M
    return +val;
  }

  getAxisLabel(attr) {
    if (attr === "area") return "Area (k)";
    if (attr === "price") return "Price (M)";
    return attr.charAt(0).toUpperCase() + attr.slice(1);
  }

  getTickFormat(feature) {
    if (feature === "area") return (d) => d3.format(",.0f")(d) + "k";
    if (feature === "price") return (d) => d3.format(",.0f")(d) + "M";
    return null;
  }

  // Create color scale based on color feature
  createColorScale(colorFeature, data) {
    const isDisc = this.isDiscrete(colorFeature, data);

    if (isDisc) {
      const uniqueValues = Array.from(
        new Set(data.map((d) => d[colorFeature]))
      ).sort();
      if (uniqueValues.length === 1) {
        const c = "#1f78b4";
        return () => c;
      }
      const interp = d3.interpolateViridis;
      return (val) => {
        const idx = uniqueValues.indexOf(val);
        if (idx === -1) return interp(0);
        const t = uniqueValues.length > 1 ? idx / (uniqueValues.length - 1) : 0;
        return interp(t);
      };
    }
    const extent = d3.extent(data, (d) => d[colorFeature]);
    return d3
      .scaleSequential()
      .domain(extent)
      .interpolator(d3.interpolateViridis);
  }

  // Add jitter for discrete values to create beeswarm effect
  addJitter(value, scale, feature) {
    const isDisc = this.featureIsDiscrete
      ? !!this.featureIsDiscrete[feature]
      : this.isDiscrete(feature, this.data);
    if (isDisc) {
      const bandwidth = scale.step ? scale.step() : 20;
      const jitter = (Math.random() - 0.5) * bandwidth * 0.4;
      return scale(value) + jitter;
    }
    // For continuous axes, apply unit scaling before mapping through the scale
    return scale(this.scaleValue(feature, value));
  }

  // Brushing handler for a specific cell
  brushed(event, xFeature, yFeature, brushKey) {
    if (event.type === "start") {
      this._isBrushing = true;
      globalBrushManager.setActiveBrush(`pairplot-${brushKey}`);
    } else if (event.type === "end") {
      this._isBrushing = false;
      this._lastBrushEnd = Date.now();
    }

    const selection = event.selection;

    if (!selection) {
      if (this.onBrushCallback) {
        this.onBrushCallback(new Set());
      }
      return;
    }

    const [[x0, y0], [x1, y1]] = selection;
    const cellSelector = `.cell-${brushKey}`;
    const cell = this.matSvg.select(cellSelector);
    const selectedIds = new Set();
    if (!cell.empty()) {
      const nodes = cell.selectAll(".pairplotPoint").nodes();
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const cx = +node.getAttribute("cx");
        const cy = +node.getAttribute("cy");
        if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1) {
          const d = node.__data__;
          if (d && d.id !== undefined) selectedIds.add(d.id);
        }
      }
    }

    if (this.onBrushCallback) {
      this.onBrushCallback(selectedIds);
    }
  }

  // Activate visual highlight
  setActiveCell(cellKey) {
    try {
      // remove from all
      d3.select(this.el).selectAll(".cell").classed("cell--active", false);
      if (cellKey) {
        d3.select(this.el)
          .select(`.cell-${cellKey}`)
          .classed("cell--active", true);
        this._activeCellKey = cellKey;
      } else {
        this._activeCellKey = null;
      }
    } catch (e) {
      // ignore
    }
  }

  // Separate visual highlight used for color-selection
  setColorActiveCell(cellKey) {
    try {
      d3.select(this.el).selectAll(".cell").classed("cell--colorActive", false);
      if (cellKey) {
        d3.select(this.el)
          .select(`.cell-${cellKey}`)
          .classed("cell--colorActive", true);
        this._colorActiveCellKey = cellKey;
      } else {
        this._colorActiveCellKey = null;
      }
    } catch (e) {
      // ignore
    }
  }

  // Update highlighting based on selected IDs
  highlightSelectedItems(selectedIds) {
    const container = d3.select(this.el);

    if (!selectedIds || selectedIds.size === 0) {
      container.classed("pairplot-has-selection", false);
      if (this._lastSelectedIds && this._lastSelectedIds.size > 0) {
        this._lastSelectedIds.forEach((id) => {
          this.matSvg
            .selectAll(`.pairplotPoint[data-pp-id='${id}']`)
            .classed("selected", false);
        });
      }
      this._lastSelectedIds = new Set();
      return;
    }

    container.classed("pairplot-has-selection", true);

    const newSet = selectedIds;
    const prev = this._lastSelectedIds || new Set();

    // remove selected class for ids no longer selected
    prev.forEach((id) => {
      if (!newSet.has(id)) {
        this.matSvg
          .selectAll(`.pairplotPoint[data-pp-id='${id}']`)
          .classed("selected", false);
      }
    });

    // add selected class for newly selected ids
    newSet.forEach((id) => {
      if (!prev.has(id)) {
        this.matSvg
          .selectAll(`.pairplotPoint[data-pp-id='${id}']`)
          .classed("selected", true);
      }
    });

    this._lastSelectedIds = new Set(newSet);
  }

  renderPairplot = function (config) {
    this.data = config.data;
    this.features = config.features;
    this.colorFeature = config.colorFeature;

    const n = this.features.length;

    const availableWidth = this.width;
    const availableHeight = this.height;
    this.cellSize = Math.min(
      (availableWidth - (n - 1) * this.cellPadding) / n,
      (availableHeight - (n - 1) * this.cellPadding) / n
    );
    if (this.cellSize < 40) this.cellSize = 40;

    // Separate X and Y scales for each feature.
    this.scalesX = {};
    this.scalesY = {};
    this.features.forEach((feature) => {
      this.scalesX[feature] = this.createScale(feature, this.data, [
        5,
        this.cellSize - 5,
      ]);
      this.scalesY[feature] = this.createScale(feature, this.data, [
        this.cellSize - 5,
        5,
      ]);
    });

    this.featureIsDiscrete = {};
    this.features.forEach((f) => {
      this.featureIsDiscrete[f] = this.isDiscrete(f, this.data);
    });

    // Create color scale
    this.colorScale = this.createColorScale(this.colorFeature, this.data);

    // Clear previous content
    this.matSvg.selectAll("*").remove();

    // Create grid of subplots
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const xFeature = this.features[col];
        const yFeature = this.features[row];

        const cellX = col * (this.cellSize + this.cellPadding);
        const cellY = row * (this.cellSize + this.cellPadding);

        // Create cell group
        const cellGroup = this.matSvg
          .append("g")
          .attr("class", `cell cell-${row}-${col}`)
          .attr("transform", `translate(${cellX}, ${cellY})`);

        // Add background
        cellGroup
          .append("rect")
          .attr("class", "cellBackground")
          .attr("width", this.cellSize)
          .attr("height", this.cellSize)
          .attr("fill", "white")
          .attr("stroke", "#ddd")
          .attr("stroke-width", 1);

        // Diagonal cells
        if (row === col) {
          const label = cellGroup
            .append("text")
            .attr("x", this.cellSize / 2)
            .attr("y", this.cellSize / 2)
            .attr("text-anchor", "middle")
            .attr("dominant-baseline", "middle")
            .attr("font-size", "12px")
            .attr("class", "colorFeatureLabel")
            .style("cursor", "pointer")
            .text(this.getAxisLabel(xFeature))
            .on("click", (event) => {
              try {
                const feature = xFeature;
                this.colorFeature = feature;
                this.colorScale = this.createColorScale(
                  this.colorFeature,
                  this.data
                );

                this.matSvg
                  .selectAll(".pairplotPoint")
                  .transition()
                  .duration(300)
                  .attr("fill", (d) => this.colorScale(d[this.colorFeature]));

                const cellKey = `${row}-${col}`;
                this.setColorActiveCell(cellKey);

                if (this.onColorSelect) this.onColorSelect(feature);
              } catch (e) {
                // ignore
              }
            });

          cellGroup.select(".cellBackground").on("click", (event) => {
            try {
              const feature = xFeature;
              this.colorFeature = feature;
              this.colorScale = this.createColorScale(
                this.colorFeature,
                this.data
              );

              this.matSvg
                .selectAll(".pairplotPoint")
                .transition()
                .duration(300)
                .attr("fill", (d) => this.colorScale(d[this.colorFeature]));

              const cellKey = `${row}-${col}`;
              this.setColorActiveCell(cellKey);

              if (this.onColorSelect) this.onColorSelect(feature);
            } catch (e) {
              // ignore
            }
          });

          const diagXScale = this.scalesX[xFeature];
          const diagYScale = this.scalesY[yFeature];
          if (row === 0) {
            const yFmt = this.getTickFormat(yFeature);
            cellGroup
              .append("g")
              .attr("class", "yAxis")
              .call(
                d3.axisLeft(diagYScale).ticks(3).tickSize(3).tickFormat(yFmt)
              )
              .selectAll("text")
              .style("font-size", "8px");
          }
          if (row === n - 1) {
            const xFmt = this.getTickFormat(xFeature);
            cellGroup
              .append("g")
              .attr("class", "xAxis")
              .attr("transform", `translate(0, ${this.cellSize})`)
              .call(
                d3.axisBottom(diagXScale).ticks(3).tickSize(3).tickFormat(xFmt)
              )
              .selectAll("text")
              .style("font-size", "8px");
          }

          continue;
        }

        const xScale = this.scalesX[xFeature];
        const yScale = this.scalesY[yFeature];

        // Add axes
        if (row === n - 1) {
          const xFmt = this.getTickFormat(xFeature);
          cellGroup
            .append("g")
            .attr("class", "xAxis")
            .attr("transform", `translate(0, ${this.cellSize})`)
            .call(d3.axisBottom(xScale).ticks(3).tickSize(3).tickFormat(xFmt))
            .selectAll("text")
            .style("font-size", "8px");
        }

        if (col === 0) {
          const yFmt = this.getTickFormat(yFeature);
          cellGroup
            .append("g")
            .attr("class", "yAxis")
            .call(d3.axisLeft(yScale).ticks(3).tickSize(3).tickFormat(yFmt))
            .selectAll("text")
            .style("font-size", "8px");
        }

        // Add points
        const pointsGroup = cellGroup.append("g").attr("class", "pointsGroup");

        // Explicit enter / update / exit join for pairplot points
        pointsGroup
          .selectAll(".pairplotPoint")
          .data(this.data, (d) => d.id)
          .join(
            (enter) => {
              const e = enter
                .append("circle")
                .attr("class", "pairplotPoint")
                .attr("r", this.circleRadius)
                .attr("stroke", "none")
                .attr("data-pp-id", (d) => d.id);

              e.attr("cx", (d) => this.addJitter(d[xFeature], xScale, xFeature))
                .attr("cy", (d) =>
                  this.addJitter(d[yFeature], yScale, yFeature)
                )
                .attr("fill", (d) => this.colorScale(d[this.colorFeature]));

              e.on("mouseenter", (event, d) => {
                if (
                  config &&
                  config.controllerMethods &&
                  config.controllerMethods.handleHover
                ) {
                  config.controllerMethods.handleHover(d);
                } else if (this.onHoverCallback) {
                  this.onHoverCallback(d);
                }
              }).on("mouseleave", () => {
                if (
                  config &&
                  config.controllerMethods &&
                  config.controllerMethods.handleHover
                ) {
                  config.controllerMethods.handleHover(null);
                } else if (this.onHoverCallback) {
                  this.onHoverCallback(null);
                }
              });

              return e;
            },
            (update) => {
              return update
                .attr("fill", (d) => this.colorScale(d[this.colorFeature]))
                .transition()
                .duration(this.transitionDuration)
                .attr("cx", (d) =>
                  this.addJitter(d[xFeature], xScale, xFeature)
                )
                .attr("cy", (d) =>
                  this.addJitter(d[yFeature], yScale, yFeature)
                );
            },
            (exit) => exit.remove()
          );

        const brushKey = `pairplot-${row}-${col}`;
        const brush = d3
          .brush()
          .extent([
            [0, 0],
            [this.cellSize, this.cellSize],
          ])
          .on("start brush end", (event) =>
            this.brushed(event, xFeature, yFeature, `${row}-${col}`)
          );

        const brushG = cellGroup.append("g").attr("class", "brush").node();
        d3.select(brushG).call(brush);

        this.brushes[`${row}-${col}`] = brush;
        globalBrushManager.registerBrush(brushKey, brush, brushG);

        const cellKey = `${row}-${col}`;
        const clickHandler = (event) => {
          try {
            const isModifier = !!(event.shiftKey || event.ctrlKey);
            if (!isModifier) {
              if (this._isBrushing) return;
              if (this._lastBrushEnd && Date.now() - this._lastBrushEnd < 250)
                return;
            }
            if (this.onCellClick) this.onCellClick(xFeature, yFeature);
            this.setActiveCell(cellKey);
          } catch (e) {
            // ignore
          }
        };

        cellGroup.on("click", clickHandler);
        pointsGroup.on("click", clickHandler);
        d3.select(brushG).on("click", clickHandler);
        cellGroup.select(".cellBackground").on("click", clickHandler);
      }
    }

    if (config.selectedIds) {
      this.highlightSelectedItems(config.selectedIds);
    }

    if (config.activeX && config.activeY) {
      const ix = this.features.indexOf(config.activeX);
      const iy = this.features.indexOf(config.activeY);
      if (ix !== -1 && iy !== -1) {
        const activeKey = `${iy}-${ix}`;
        this.setActiveCell(activeKey);
      } else {
        this.setActiveCell(null);
      }
    } else {
      this.setActiveCell(null);
    }

    if (this.colorFeature) {
      const colorIdx = this.features.indexOf(this.colorFeature);
      if (colorIdx !== -1) {
        const colorCellKey = `${colorIdx}-${colorIdx}`;
        this.setColorActiveCell(colorCellKey);
      } else {
        this.setColorActiveCell(null);
      }
    } else {
      this.setColorActiveCell(null);
    }
  };

  clear = function () {
    d3.select(this.el).selectAll("*").remove();
  };
}

export default PairplotD3;
