import "./Controls.css";
import { useEffect, useMemo } from "react";
import * as d3 from "d3";
import { ALL_FEATURES } from "../../utils/dataProcessing";

function ControlsContainer({
  colorFeature,
  selectedFeatures,
  mainScatterplotX,
  mainScatterplotY,
  selectedCount,
  totalCount,
  controlsControllerMethods,
  data,
}) {
  useEffect(() => {}, []);

  // Toggle feature selection
  const handleFeatureToggle = (feature) => {
    const currentFeatures = selectedFeatures || [];

    if (currentFeatures.includes(feature)) {
      // Keep at least 2 features
      if (currentFeatures.length > 2) {
        const newFeatures = currentFeatures.filter((f) => f !== feature);
        controlsControllerMethods.updateSelectedFeatures(newFeatures);
      }
    } else {
      // Allow adding up to all features
      const newFeatures = [...currentFeatures, feature];
      controlsControllerMethods.updateSelectedFeatures(newFeatures);
    }
  };

  const legend = useMemo(() => {
    if (!data || data.length === 0 || !colorFeature) return null;
    const scaleValue = (attr, val) => {
      if (val == null || val === "") return val;
      if (attr === "area") return +val / 1000;
      if (attr === "price") return +val / 1000000;
      return +val;
    };
    const formatTick = (feature, v) => {
      if (feature === "area") return d3.format(",.0f")(v) + "k";
      if (feature === "price") return d3.format(",.0f")(v) + "M";
      return d3.format(",.0f")(v);
    };
    const rawValues = data.map((d) => d[colorFeature]);
    const values = rawValues.map((v) => scaleValue(colorFeature, v));
    const unique = Array.from(new Set(values)).sort((a, b) => a - b);
    const isDisc = unique.length <= 10;
    const gradId = `legend-${colorFeature}`;
    const extentVals = d3.extent(values.map((v) => +v));
    const interp = d3.interpolateViridis;
    const stops = d3
      .range(0, 1.001, 0.01)
      .map((t) => ({ offset: t, color: interp(t) }));
    const totalW = 760;
    const pad = 12;
    const innerW = totalW - pad * 2;
    const rectH = 28;
    const rectY = 8;
    const ticks = isDisc ? unique : [extentVals[0], extentVals[1]];
    return (
      <svg
        className="legendSvg"
        width="100%"
        height="96"
        viewBox={`0 0 ${totalW} 96`}
        preserveAspectRatio="xMinYMid"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" x2="100%">
            {stops.map((s, i) => (
              <stop
                key={i}
                offset={`${Math.round(s.offset * 100)}%`}
                stopColor={s.color}
              />
            ))}
          </linearGradient>
        </defs>
        <g>
          <rect
            x={pad}
            y={rectY}
            width={innerW}
            height={rectH}
            fill={`url(#${gradId})`}
            stroke="#ccc"
            rx="4"
            ry="4"
          />
          {ticks.map((t, i) => {
            const denom = extentVals[1] - extentVals[0] || 1;
            const x = pad + ((+t - extentVals[0]) / denom) * innerW;
            return (
              <g key={i}>
                <line
                  x1={x}
                  x2={x}
                  y1={rectY + rectH + 6}
                  y2={rectY + rectH + 16}
                  stroke="#333"
                />
                <text
                  x={x}
                  y={rectY + rectH + 32}
                  fontSize="12"
                  textAnchor="middle"
                  className="legendText"
                >
                  {formatTick(colorFeature, t)}
                </text>
              </g>
            );
          })}
          <text
            x={totalW / 2}
            y={rectY + rectH + 48}
            fontSize="13"
            textAnchor="middle"
            className="legendVarName"
          >
            {String(colorFeature)}
          </text>
        </g>
      </svg>
    );
  }, [data, colorFeature]);

  return (
    <div className="controlsContainer">
      <div className="controlsSection">
        <h3>Pairplot Features</h3>
        <div className="chipsContainer">
          {ALL_FEATURES.map((feature) => {
            const isActive =
              selectedFeatures && selectedFeatures.includes(feature);
            const isDisabled =
              isActive && selectedFeatures && selectedFeatures.length <= 2;
            return (
              <button
                key={feature}
                type="button"
                className={`chip ${isActive ? "active" : ""}`}
                onClick={() => handleFeatureToggle(feature)}
                disabled={isDisabled}
                title={isDisabled ? "At least 2 features required" : feature}
              >
                {feature}
              </button>
            );
          })}
        </div>
        {legend ? <div className="legendContainer">{legend}</div> : null}
      </div>
    </div>
  );
}

export default ControlsContainer;
