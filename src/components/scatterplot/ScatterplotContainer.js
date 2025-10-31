import "./Scatterplot.css";
import { useEffect, useRef } from "react";

import ScatterplotD3 from "./Scatterplot-d3";

function ScatterplotContainer({
  scatterplotData,
  xAttribute,
  yAttribute,
  selectedIds,
  colorFeature,
  scatterplotControllerMethods,
}) {
  useEffect(() => {}, []);

  const divContainerRef = useRef(null);
  const scatterplotD3Ref = useRef(null);

  const getChartSize = function () {
    let width;
    let height;
    if (divContainerRef.current !== undefined) {
      width = divContainerRef.current.offsetWidth;
      height = divContainerRef.current.offsetHeight - 4;
    }
    return { width: width, height: height };
  };

  useEffect(() => {
    const scatterplotD3 = new ScatterplotD3(divContainerRef.current);
    scatterplotD3.create({ size: getChartSize() });
    scatterplotD3Ref.current = scatterplotD3;
    return () => {
      const scatterplotD3 = scatterplotD3Ref.current;
      scatterplotD3.clear();
    };
  }, []);

  const scatterplotDataRef = useRef(scatterplotData);
  const xAttributeRef = useRef(xAttribute);
  const yAttributeRef = useRef(yAttribute);
  const colorFeatureRef = useRef(colorFeature);

  // update render when data / axes / color change
  useEffect(() => {
    const handleBrush = function (selectedIdsSet) {
      if (
        scatterplotControllerMethods &&
        scatterplotControllerMethods.updateSelectedIds
      ) {
        scatterplotControllerMethods.updateSelectedIds(selectedIdsSet);
      }
    };

    const handleOnClick = function (itemData) {
      if (scatterplotControllerMethods.updateSelectedItems) {
        scatterplotControllerMethods.updateSelectedItems([itemData]);
      }
    };

    const dataChanged = scatterplotDataRef.current !== scatterplotData;
    const xChanged = xAttributeRef.current !== xAttribute;
    const yChanged = yAttributeRef.current !== yAttribute;
    const colorChanged = colorFeatureRef.current !== colorFeature;

    if (
      (dataChanged || xChanged || yChanged || colorChanged) &&
      scatterplotData &&
      scatterplotData.length > 0
    ) {
      const scatterplotD3 = scatterplotD3Ref.current;
      scatterplotD3.onBrushCallback = handleBrush;
      scatterplotD3.renderScatterplot({
        data: scatterplotData,
        xAttribute: xAttribute,
        yAttribute: yAttribute,
        colorFeature: colorFeature,
        selectedIds: selectedIds || new Set(),
      });

      scatterplotDataRef.current = scatterplotData;
      xAttributeRef.current = xAttribute;
      yAttributeRef.current = yAttribute;
      colorFeatureRef.current = colorFeature;
    }
  }, [
    scatterplotData,
    xAttribute,
    yAttribute,
    colorFeature,
    scatterplotControllerMethods,
    selectedIds,
  ]);

  useEffect(() => {
    const scatterplotD3 = scatterplotD3Ref.current;
    if (scatterplotD3 && selectedIds) {
      scatterplotD3.highlightSelectedItems(selectedIds);
    }
  }, [selectedIds]);
  return <div ref={divContainerRef} className="scatterplotDivContainer"></div>;
}

export default ScatterplotContainer;
