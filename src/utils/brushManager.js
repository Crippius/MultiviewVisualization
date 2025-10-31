import * as d3 from "d3";

class BrushManager {
  constructor() {
    this.activeBrush = null;
    this.activeBrushId = null;
    this.brushes = {};
  }

  registerBrush(id, brush, brushG) {
    this.brushes[id] = { brush, brushG };
  }

  setActiveBrush(id) {
    if (this.activeBrushId && this.activeBrushId !== id) {
      this.clearBrush(this.activeBrushId);
    }

    this.activeBrushId = id;
    this.activeBrush = this.brushes[id]?.brush || null;
  }

  clearBrush(id) {
    const brushEntry = this.brushes[id];
    if (brushEntry && brushEntry.brushG) {
      d3.select(brushEntry.brushG).call(brushEntry.brush.move, null);
    }
  }

  clearAllBrushes() {
    Object.keys(this.brushes).forEach((id) => {
      this.clearBrush(id);
    });
    this.activeBrushId = null;
    this.activeBrush = null;
  }

  getBrush(id) {
    return this.brushes[id]?.brush || null;
  }
}

const globalBrushManager = new BrushManager();

export default globalBrushManager;
