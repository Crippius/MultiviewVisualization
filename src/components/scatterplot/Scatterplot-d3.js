import * as d3 from "d3";
import globalBrushManager from "../../utils/brushManager";

class ScatterplotD3 {
  margin = { top: 100, right: 10, bottom: 50, left: 100 };
  size;
  height;
  width;
  matSvg;

  defaultOpacity = 0.7;
  highlightOpacity = 0.9;
  transitionDuration = 1000;

  circleRadius = 5;
  xScale;
  yScale;
  colorScale;
  brush;
  data;
  colorFeature;
  onBrushCallback;

  constructor(el) {
    this.el = el;
  }

  // Check if a feature is discrete/categorical
  isDiscrete(feature, data) {
    if (!feature || !data || data.length === 0) return false;
    const uniqueValues = new Set(data.map((d) => d[feature]));
    return uniqueValues.size <= 10; // treat as discrete if 10 or fewer unique values
  }

  // Add jitter for discrete values to create beeswarm effect
  addJitter(value, isDiscrete, bandwidth) {
    if (isDiscrete) {
      const jitter = (Math.random() - 0.5) * bandwidth * 0.6;
      return jitter;
    }
    return 0;
  }

  // Create color scale based on color feature
  createColorScale(colorFeature, data) {
    if (!colorFeature || !data || data.length === 0) {
      return d3.scaleOrdinal().range(["steelblue"]);
    }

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

  scaleValue(attr, val) {
    if (val == null || val === "") return val;
    if (attr === "area") return +val / 1000; // k
    if (attr === "price") return +val / 1000000; // M
    return Math.round(+val);
  }

  create = function (config) {
    this.size = { width: config.size.width, height: config.size.height };

    this.width = this.size.width - this.margin.left - this.margin.right;
    this.height = this.size.height - this.margin.top - this.margin.bottom;

    this.matSvg = d3
      .select(this.el)
      .append("svg")
      .attr("width", this.width + this.margin.left + this.margin.right)
      .attr("height", this.height + this.margin.top + this.margin.bottom)
      .append("g")
      .attr("class", "matSvgG")
      .attr(
        "transform",
        "translate(" + this.margin.left + "," + this.margin.top + ")"
      );
    this.xScale = d3.scaleLinear().range([0, this.width]);
    this.yScale = d3.scaleLinear().range([this.height, 0]);

    this.matSvg
      .append("g")
      .attr("class", "xAxisG")
      .attr("transform", "translate(0," + this.height + ")");
    this.matSvg.append("g").attr("class", "yAxisG");

    // X axis
    this.matSvg
      .append("text")
      .attr("class", "xAxisLabel")
      .attr("x", this.width / 2)
      .attr("y", this.height + 40)
      .attr("text-anchor", "middle")
      .attr("font-size", "1.2em")
      .text("Area (k)");

    // Y axis
    this.matSvg
      .append("text")
      .attr("class", "yAxisLabel")
      .attr("x", -this.height / 2)
      .attr("y", -60)
      .attr("transform", "rotate(-90)")
      .attr("text-anchor", "middle")
      .attr("font-size", "1.2em")
      .text("Price (M)");

    const brushG = this.matSvg.append("g").attr("class", "brush").node();

    this.brush = d3
      .brush()
      .extent([
        [0, 0],
        [this.width, this.height],
      ])
      .on("start brush end", this.brushed.bind(this));

    globalBrushManager.registerBrush("scatterplot-main", this.brush, brushG);
  };

  brushed(event) {
    if (event.type === "start") {
      globalBrushManager.setActiveBrush("scatterplot-main");
    }

    if (!event.selection) {
      if (this.onBrushCallback) {
        this.onBrushCallback(new Set());
      }
      return;
    }
    const [[x0, y0], [x1, y1]] = event.selection;

    const selectedIds = new Set(
      this.data
        .filter((d) => {
          const xVal = this.xAttr ? d[this.xAttr] : d.x;
          const yVal = this.yAttr ? d[this.yAttr] : d.y;
          const x =
            this.xScale(this.scaleValue(this.xAttr, xVal)) + (d._jitterX || 0);
          const y =
            this.yScale(this.scaleValue(this.yAttr, yVal)) + (d._jitterY || 0);
          return x >= x0 && x <= x1 && y >= y0 && y <= y1;
        })
        .map((d) => d.id)
    );

    if (this.onBrushCallback) {
      this.onBrushCallback(selectedIds);
    }
  }

  changeBorderAndOpacity(selection, selected) {
    selection.style("opacity", selected ? 1 : this.defaultOpacity);

    selection
      .select(".markerCircle")
      .attr("stroke-width", selected ? 2 : 0)
      .attr("r", selected ? this.circleRadius * 1.8 : this.circleRadius);
  }

  updateMarkers(selection, xAttribute, yAttribute) {
    selection
      .transition()
      .duration(this.transitionDuration)
      .attr("transform", (item) => {
        const xPos = this.xScale(this.scaleValue(xAttribute, item[xAttribute]));
        const yPos = this.yScale(this.scaleValue(yAttribute, item[yAttribute]));
        return "translate(" + xPos + "," + yPos + ")";
      });
    this.changeBorderAndOpacity(selection, false);
  }

  highlightSelectedItems(selectedIds) {
    this.matSvg.selectAll(".markerG").each((d, i, nodes) => {
      const node = d3.select(nodes[i]);
      const isSelected = selectedIds && selectedIds.has(d.id);
      this.changeBorderAndOpacity(node, isSelected);
    });
  }

  updateAxis = function (visData, xAttribute, yAttribute) {
    const xVals = visData.map((item) =>
      this.scaleValue(xAttribute, item[xAttribute])
    );
    const yVals = visData.map((item) =>
      this.scaleValue(yAttribute, item[yAttribute])
    );
    const minXAxis = d3.min(xVals);
    const maxXAxis = d3.max(xVals);
    const minYAxis = d3.min(yVals);
    const maxYAxis = d3.max(yVals);

    const xDomain = [minXAxis, maxXAxis];
    const yDomain = [minYAxis, maxYAxis];
    // Always start continuous axes from 0
    if (xDomain[0] == null) xDomain[0] = 0;
    if (yDomain[0] == null) yDomain[0] = 0;
    xDomain[0] = 0;
    yDomain[0] = 0;

    this.xScale.domain(xDomain);
    this.yScale.domain(yDomain);

    const xFmt = this.getTickFormat(xAttribute);
    const yFmt = this.getTickFormat(yAttribute);
    this.matSvg
      .select(".xAxisG")
      .transition()
      .duration(500)
      .call(d3.axisBottom(this.xScale).tickFormat(xFmt));
    this.matSvg
      .select(".yAxisG")
      .transition()
      .duration(500)
      .call(d3.axisLeft(this.yScale).tickFormat(yFmt));
  };

  renderScatterplot = function (config) {
    this.data = config.data;

    const xAttr = config.xAttribute || "x";
    const yAttr = config.yAttribute || "y";
    const colorFeat = config.colorFeature || "bedrooms";

    this.xAttr = xAttr;
    this.yAttr = yAttr;
    this.colorFeature = colorFeat;

    const xIsDiscrete = this.isDiscrete(xAttr, config.data);
    const yIsDiscrete = this.isDiscrete(yAttr, config.data);
    this.xIsDiscrete = xIsDiscrete;
    this.yIsDiscrete = yIsDiscrete;
    this.colorScale = this.createColorScale(colorFeat, config.data);

    const xVals = config.data.map((d) => this.scaleValue(xAttr, d[xAttr]));
    const yVals = config.data.map((d) => this.scaleValue(yAttr, d[yAttr]));
    const xExtent = d3.extent(xVals);
    const yExtent = d3.extent(yVals);

    if (!xExtent || xExtent.length !== 2) {
      xExtent[0] = 0;
      xExtent[1] = 0;
    }
    if (!yExtent || yExtent.length !== 2) {
      yExtent[0] = 0;
      yExtent[1] = 0;
    }
    xExtent[0] = 0;
    yExtent[0] = 0;

    this.xScale.domain(xExtent);
    this.yScale.domain(yExtent);

    // Calculate jitter bandwidth for discrete axes
    this.xJitterBandwidth = xIsDiscrete ? Math.min(this.width / 20, 30) : 0;
    this.yJitterBandwidth = yIsDiscrete ? Math.min(this.height / 20, 30) : 0;

    // update axes with tick formatting
    d3.select(this.el)
      .select(".xAxisG")
      .call(d3.axisBottom(this.xScale).tickFormat(this.getTickFormat(xAttr)));
    d3.select(this.el)
      .select(".yAxisG")
      .call(d3.axisLeft(this.yScale).tickFormat(this.getTickFormat(yAttr)));

    // Update axis labels
    d3.select(this.el).select(".xAxisLabel").text(this.getAxisLabel(xAttr));
    d3.select(this.el).select(".yAxisLabel").text(this.getAxisLabel(yAttr));

    // attach brush to the matSvg group (ensures coordinate space matches scales)
    this.matSvg.select(".brush").call(this.brush);

    // Data join on marker groups using explicit join enter/update/exit
    const markers = this.matSvg
      .selectAll(".markerG")
      .data(config.data, (d) => d.id)
      .join(
        (enter) => {
          const g = enter
            .append("g")
            .attr("class", "markerG")
            .each((d) => {
              // Store jitter values on data for consistency
              d._jitterX = this.addJitter(
                d[xAttr],
                xIsDiscrete,
                this.xJitterBandwidth
              );
              d._jitterY = this.addJitter(
                d[yAttr],
                yIsDiscrete,
                this.yJitterBandwidth
              );
            })
            .attr("transform", (d) => {
              const xPos =
                this.xScale(this.scaleValue(xAttr, d[xAttr])) + d._jitterX;
              const yPos =
                this.yScale(this.scaleValue(yAttr, d[yAttr])) + d._jitterY;
              return `translate(${xPos},${yPos})`;
            });

          g.append("circle")
            .attr("class", "markerCircle")
            .attr("r", this.circleRadius)
            .attr("opacity", this.defaultOpacity);

          // invisible larger hit area for easier brushing
          g.append("circle")
            .attr("class", "markerHit")
            .attr("r", this.circleRadius * 2)
            .attr("fill", "transparent");

          return g;
        },
        (update) => {
          // update jitter
          update.each((d) => {
            if (!d._jitterX || !d._jitterY) {
              d._jitterX = this.addJitter(
                d[xAttr],
                xIsDiscrete,
                this.xJitterBandwidth
              );
              d._jitterY = this.addJitter(
                d[yAttr],
                yIsDiscrete,
                this.yJitterBandwidth
              );
            }
          });
          return update;
        },
        (exit) => exit.remove()
      );

    this.updateMarkersWithJitter(markers, xAttr, yAttr);

    markers
      .select(".markerCircle")
      .attr("fill", (d) => this.colorScale(d[this.colorFeature]));

    markers.each((d, i, nodes) => {
      const node = d3.select(nodes[i]);
      const isSelected = config.selectedIds && config.selectedIds.has(d.id);
      this.changeBorderAndOpacity(node, isSelected);
      node.select(".markerCircle").attr("stroke", isSelected ? "#000" : "none");
    });
  };

  updateMarkersWithJitter(selection, xAttribute, yAttribute) {
    // transform selection with jitter
    selection
      .transition()
      .duration(this.transitionDuration)
      .attr("transform", (item) => {
        const xPos =
          this.xScale(this.scaleValue(xAttribute, item[xAttribute])) +
          (item._jitterX || 0);
        const yPos =
          this.yScale(this.scaleValue(yAttribute, item[yAttribute])) +
          (item._jitterY || 0);
        return "translate(" + xPos + "," + yPos + ")";
      });
    this.changeBorderAndOpacity(selection, false);
  }

  getAxisLabel(attr) {
    if (attr === "area") return "Area (k sq ft)";
    if (attr === "price") return "Price (M)";
    return attr.charAt(0).toUpperCase() + attr.slice(1);
  }

  getTickFormat(feature) {
    if (feature === "area") return (d) => d3.format(",.0f")(d) + "k";
    if (feature === "price") return (d) => d3.format(",.0f")(d) + "M";
    return d3.format(",.0f");
  }

  clear = function () {
    d3.select(this.el).selectAll("*").remove();
  };
}
export default ScatterplotD3;
