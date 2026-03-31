let model = window.KKT.defaultModel();
const DEFAULT_VARIABLE_NAMES = ["x", "y", "z", "a", "b", "c", "d", "e", "f", "g"];
model.varValues = { x: 0, y: 0 };
let lastSolution = null;
let currentView = "2d";

const inputRoot = document.getElementById("input-root");
const stepsRoot = document.getElementById("steps-root");
const loadingEl = document.getElementById("loading");
const plot2d = document.getElementById("plot-2d");
const plot3d = document.getElementById("plot-3d");
const graphNote = document.getElementById("graph-note");

function cleanVarName(v, fallback) {
  const out = (v || "").trim().replace(/[^a-zA-Z0-9_]/g, "");
  return out || fallback;
}

function rerenderForm() {
  window.KKTUI.renderInputForm(inputRoot, model, {
    onVarCount: (count) => {
      const next = DEFAULT_VARIABLE_NAMES.slice(0, count);
      const nextValues = {};
      next.forEach((v) => {
        nextValues[v] = model.varValues[v] ?? 0;
      });
      model = { ...model, varCount: count, variables: next, varValues: nextValues };
      rerenderForm();
    },
    onMode: (mode) => {
      model = { ...model, mode };
    },
    onVariableName: (idx, value) => {
      const vars = [...model.variables];
      const oldName = vars[idx];
      const newName = cleanVarName(value, DEFAULT_VARIABLE_NAMES[idx]);
      vars[idx] = newName;
      const nextValues = { ...model.varValues, [newName]: model.varValues[oldName] ?? 0 };
      if (oldName !== newName) delete nextValues[oldName];
      model = { ...model, variables: vars, varValues: nextValues };
      rerenderForm();
    },
    onVariableValue: (idx, value) => {
      const v = model.variables[idx];
      const n = Number(value);
      model = {
        ...model,
        varValues: {
          ...model.varValues,
          [v]: Number.isFinite(n) ? n : 0,
        },
      };
    },
    onObjective: (objective) => {
      model = { ...model, objective };
    },
    onAddConstraint: () => {
      model = {
        ...model,
        constraints: [
          ...model.constraints,
          { lhs: model.variables.join(" + "), relation: "<=", rhs: "3" },
        ],
      };
      rerenderForm();
    },
    onRemoveConstraint: (idx) => {
      model = { ...model, constraints: model.constraints.filter((_, i) => i !== idx) };
      rerenderForm();
    },
    onConstraintChange: (idx, key, val) => {
      const constraints = model.constraints.map((c, i) => (i === idx ? { ...c, [key]: val } : c));
      model = { ...model, constraints };
    },
  });
}

function setLoading(flag) {
  loadingEl.classList.toggle("hidden", !flag);
}

function updateView() {
  const is2D = model.varCount === 2;
  const is3DOnly = model.varCount === 3;
  const canPlot = is2D || is3DOnly;
  document.querySelectorAll(".toggle-btn").forEach((btn) => {
    if (btn.dataset.view === "2d" && !is2D) {
      btn.classList.remove("active");
      return;
    }
    if (btn.dataset.view === "3d" && !canPlot) {
      btn.classList.remove("active");
      return;
    }
    btn.classList.toggle("active", btn.dataset.view === currentView);
  });

  if (is3DOnly) currentView = "3d";
  if (!canPlot) {
    plot2d.classList.add("hidden");
    plot3d.classList.add("hidden");
    return;
  }
  plot2d.classList.toggle("hidden", currentView !== "2d");
  plot3d.classList.toggle("hidden", currentView !== "3d");
}

function solveAndVisualize() {
  setLoading(true);
  stepsRoot.innerHTML = "";
  setTimeout(() => {
    try {
      const result = window.KKT.solveKKT(model);
      if (!result.ok) {
        stepsRoot.innerHTML = `<div class="step-card show">${result.message}</div>`;
        graphNote.textContent = "No graph generated due to solve failure.";
        lastSolution = null;
        return;
      }
      lastSolution = result.best.point;
      window.KKTUI.renderSteps(stepsRoot, result.stepData);

      graphNote.textContent =
        model.varCount === 2
          ? "2D feasible region + 3D objective surface available."
          : model.varCount === 3
            ? "3D feasible set sampling is shown for three-variable models."
            : "Graphing supports only 2 or 3 variables. Solver still works for up to 10 variables.";

      if (model.varCount === 2 || model.varCount === 3) {
        window.KKTVisualization.draw3D(model, lastSolution, plot3d);
      } else {
        plot2d.innerHTML = "";
        plot3d.innerHTML = "";
      }
      if (model.varCount === 2) window.KKTVisualization.draw2D(model, lastSolution, plot2d);
      updateView();
    } catch (err) {
      stepsRoot.innerHTML = `<div class="step-card show">Error: ${err.message}</div>`;
    } finally {
      setLoading(false);
    }
  }, 350);
}

function resetAll() {
  model = window.KKT.defaultModel();
  model.varValues = { x: 0, y: 0 };
  lastSolution = null;
  stepsRoot.innerHTML = "";
  graphNote.textContent = "Run solve to generate plots.";
  plot2d.innerHTML = "";
  plot3d.innerHTML = "";
  currentView = "2d";
  rerenderForm();
  updateView();
}

document.getElementById("solve-btn").addEventListener("click", solveAndVisualize);
document.getElementById("reset-btn").addEventListener("click", resetAll);
document.querySelectorAll(".toggle-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentView = btn.dataset.view;
    updateView();
  });
});

rerenderForm();
updateView();
