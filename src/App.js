import "./App.css";
import { useState, useEffect } from "react";
import { loadHousingData } from "./utils/dataProcessing";
import ScatterplotContainer from "./components/scatterplot/ScatterplotContainer";
import PairplotContainer from "./components/pairplot/PairplotContainer";
import ControlsContainer from "./components/controls/ControlsContainer";

function App() {
  const [data, setData] = useState([]);

  // Shared selection state
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Color feature for both visualizations
  const [colorFeature, setColorFeature] = useState("bedrooms");

  // Features selected for pairplot matrix
  const [selectedFeatures, setSelectedFeatures] = useState([
    "price",
    "area",
    "bedrooms",
  ]);

  // Main scatterplot axes
  const [mainScatterplotX, setMainScatterplotX] = useState("area");
  const [mainScatterplotY, setMainScatterplotY] = useState("price");

  useEffect(() => {}, []);

  useEffect(() => {
    loadHousingData((processedData) => {
      setData(processedData);
    });
  }, []);

  // Controller methods for Controls component
  const controlsControllerMethods = {
    updateColorFeature: (feature) => setColorFeature(feature),
    updateSelectedFeatures: (features) => setSelectedFeatures(features),
    updateMainScatterplotX: (feature) => setMainScatterplotX(feature),
    updateMainScatterplotY: (feature) => setMainScatterplotY(feature),
  };

  // Controller methods for Pairplot component
  const pairplotControllerMethods = {
    updateSelectedIds: (idsSet) => setSelectedIds(idsSet),
    handleHover: (itemData) => {},
    setMainScatterAxes: (xFeature, yFeature) => {
      setMainScatterplotX(xFeature);
      setMainScatterplotY(yFeature);
    },
    updateColorFeature: (feature) => setColorFeature(feature),
  };

  // Controller methods for Scatterplot component
  const scatterplotControllerMethods = {
    updateSelectedIds: (idsSet) => setSelectedIds(idsSet),
    updateSelectedItems: (items) => {
      const idsSet = new Set(items.map((item) => item.id));
      setSelectedIds(idsSet);
    },
  };

  return (
    <div className="App">
      <ControlsContainer
        colorFeature={colorFeature}
        selectedFeatures={selectedFeatures}
        data={data}
        mainScatterplotX={mainScatterplotX}
        mainScatterplotY={mainScatterplotY}
        selectedCount={selectedIds.size}
        totalCount={data.length}
        controlsControllerMethods={controlsControllerMethods}
      />

      <div id={"MultiviewContainer"} className={"row"}>
        <div className="col2">
          <h2>Main Scatterplot</h2>
          <ScatterplotContainer
            scatterplotData={data}
            xAttribute={mainScatterplotX}
            yAttribute={mainScatterplotY}
            selectedIds={selectedIds}
            colorFeature={colorFeature}
            scatterplotControllerMethods={scatterplotControllerMethods}
          />
        </div>
        <div className="col2">
          <h2>Pairplot Matrix</h2>
          <PairplotContainer
            pairplotData={data}
            selectedFeatures={selectedFeatures}
            colorFeature={colorFeature}
            selectedIds={selectedIds}
            pairplotControllerMethods={pairplotControllerMethods}
            mainScatterplotX={mainScatterplotX}
            mainScatterplotY={mainScatterplotY}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
