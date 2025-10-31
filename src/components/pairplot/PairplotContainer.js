import "./Pairplot.css";
import { useEffect, useRef } from "react";

import PairplotD3 from "./Pairplot-d3";

function PairplotContainer({
  pairplotData,
  selectedFeatures,
  colorFeature,
  selectedIds,
  pairplotControllerMethods,
  mainScatterplotX,
  mainScatterplotY,
}) {
  useEffect(() => {}, []);

  const divContainerRef = useRef(null);
  const pairplotD3Ref = useRef(null);

  const getChartSize = function () {
    let width;
    let height;
    if (divContainerRef.current !== undefined) {
      width = divContainerRef.current.offsetWidth;
      height = divContainerRef.current.offsetHeight - 4;
    }
    return { width: width, height: height };
  };

  // refs used by rendering / resize observer to always get latest values

  useEffect(() => {
    const pairplotD3 = new PairplotD3(divContainerRef.current);
    pairplotD3.create({ size: getChartSize() });
    // ensure initial svg sizing matches container
    pairplotD3.resize({ size: getChartSize() });
    pairplotD3Ref.current = pairplotD3;

    // observe container resize and adapt svg/viewBox + re-render when necessary
    let ro;
    try {
      ro = new ResizeObserver(() => {
        const s = getChartSize();
        pairplotD3.resize({ size: s });

        // if we already have data, re-render so pairplot uses new dimensions
        if (pairplotDataRef.current && pairplotDataRef.current.length > 0) {
          pairplotD3.renderPairplot({
            data: pairplotDataRef.current,
            features: selectedFeaturesRef.current || [],
            colorFeature: colorFeatureRef.current,
            selectedIds: new Set(),
            activeX: mainScatterplotX,
            activeY: mainScatterplotY,
          });
        }
      });

      if (divContainerRef.current) ro.observe(divContainerRef.current);
    } catch (e) {
      // ResizeObserver may not be available in old browsers; ignore if it fails
    }

    return () => {
      if (ro) ro.disconnect();
      const pairplotD3 = pairplotD3Ref.current;
      pairplotD3.clear();
    };
  }, []);

  const pairplotDataRef = useRef(pairplotData);
  const selectedFeaturesRef = useRef(selectedFeatures);
  const colorFeatureRef = useRef(colorFeature);

  // update on data / selection / color changes
  useEffect(() => {
    const handleBrush = function (selectedIdsSet) {
      if (
        pairplotControllerMethods &&
        pairplotControllerMethods.updateSelectedIds
      ) {
        pairplotControllerMethods.updateSelectedIds(selectedIdsSet);
      }
    };

    const handleHover = function (itemData) {
      if (pairplotControllerMethods && pairplotControllerMethods.handleHover) {
        pairplotControllerMethods.handleHover(itemData);
      }
    };

    const dataChanged = pairplotDataRef.current !== pairplotData;
    const featuresChanged =
      JSON.stringify(selectedFeaturesRef.current) !==
      JSON.stringify(selectedFeatures);
    const colorChanged = colorFeatureRef.current !== colorFeature;

    if (
      (dataChanged || featuresChanged || colorChanged) &&
      pairplotData &&
      pairplotData.length > 0
    ) {
      const pairplotD3 = pairplotD3Ref.current;
      pairplotD3.onBrushCallback = handleBrush;
      pairplotD3.onHoverCallback = handleHover;
      pairplotD3.onColorSelect = (feature) => {
        if (
          pairplotControllerMethods &&
          pairplotControllerMethods.updateColorFeature
        ) {
          pairplotControllerMethods.updateColorFeature(feature);
        }
      };
      pairplotD3.onCellClick = (x, y) => {
        if (
          pairplotControllerMethods &&
          pairplotControllerMethods.setMainScatterAxes
        ) {
          pairplotControllerMethods.setMainScatterAxes(x, y);
        }
      };

      pairplotD3.renderPairplot({
        data: pairplotData,
        features: selectedFeatures || [],
        colorFeature: colorFeature,
        selectedIds: selectedIds || new Set(),
        activeX: mainScatterplotX,
        activeY: mainScatterplotY,
      });

      pairplotDataRef.current = pairplotData;
      selectedFeaturesRef.current = selectedFeatures;
      colorFeatureRef.current = colorFeature;
    }
  }, [
    pairplotData,
    selectedFeatures,
    colorFeature,
    pairplotControllerMethods,
    selectedIds,
  ]);

  // Handle selection updates
  useEffect(() => {
    const pairplotD3 = pairplotD3Ref.current;
    if (pairplotD3 && selectedIds) {
      pairplotD3.highlightSelectedItems(selectedIds);
    }
  }, [selectedIds]);

  return <div ref={divContainerRef} className="pairplotDivContainer"></div>;
}

export default PairplotContainer;
