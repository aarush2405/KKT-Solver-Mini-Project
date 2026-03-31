function renderMath(el, latexText) {
  el.innerHTML = "";
  try {
    katex.render(latexText, el, { throwOnError: false, displayMode: true });
  } catch {
    el.textContent = latexText;
  }
}

function inputField(label, value, onInput, placeholder = "") {
  const wrap = document.createElement("div");
  wrap.className = "field";
  const l = document.createElement("label");
  l.textContent = label;
  const input = document.createElement("input");
  input.value = value;
  input.placeholder = placeholder;
  input.addEventListener("input", (e) => onInput(e.target.value));
  wrap.append(l, input);
  return wrap;
}

function renderInputForm(root, model, handlers) {
  const defaultVariableNames = ["x", "y", "z", "a", "b", "c", "d", "e", "f", "g"];
  root.innerHTML = "";

  const topGrid = document.createElement("div");
  topGrid.className = "grid two";

  const varCountField = document.createElement("div");
  varCountField.className = "field";
  varCountField.innerHTML = "<label>Number of Variables</label>";
  const varSelect = document.createElement("select");
  defaultVariableNames.map((_, idx) => String(idx + 1)).forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v;
    opt.selected = Number(v) === model.varCount;
    varSelect.appendChild(opt);
  });
  varSelect.addEventListener("change", (e) => handlers.onVarCount(Number(e.target.value)));
  varCountField.appendChild(varSelect);

  const modeField = document.createElement("div");
  modeField.className = "field";
  modeField.innerHTML = "<label>Objective Type</label>";
  const modeSelect = document.createElement("select");
  ["min", "max"].forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m;
    opt.textContent = m === "min" ? "Minimize" : "Maximize";
    opt.selected = model.mode === m;
    modeSelect.appendChild(opt);
  });
  modeSelect.addEventListener("change", (e) => handlers.onMode(e.target.value));
  modeField.appendChild(modeSelect);

  topGrid.append(varCountField, modeField);
  root.appendChild(topGrid);

  const varGrid = document.createElement("div");
  varGrid.className = "grid variable-grid";
  model.variables.forEach((v, idx) => {
    const row = document.createElement("div");
    row.className = "constraint-row";
    row.style.gridTemplateColumns = "1fr 1fr";
    const nameInput = document.createElement("input");
    nameInput.value = v;
    nameInput.placeholder = `name (e.g. ${defaultVariableNames[idx]})`;
    nameInput.addEventListener("input", (e) => handlers.onVariableName(idx, e.target.value || v));
    const valueInput = document.createElement("input");
    valueInput.value = String(model.varValues[v] ?? 0);
    valueInput.placeholder = "value";
    valueInput.addEventListener("input", (e) => handlers.onVariableValue(idx, e.target.value));
    row.append(nameInput, valueInput);
    varGrid.appendChild(row);
  });
  root.appendChild(varGrid);

  root.appendChild(
    inputField(
      "Objective function f(x)",
      model.objective,
      handlers.onObjective,
      `${model.variables.join("^2 + ")}^2`
    )
  );

  const constraintHead = document.createElement("div");
  constraintHead.className = "panel-header";
  const h3 = document.createElement("h3");
  h3.textContent = "Constraints";
  h3.style.margin = "16px 0 10px";
  h3.style.fontSize = "1rem";
  const addBtn = document.createElement("button");
  addBtn.className = "btn btn-ghost";
  addBtn.textContent = "+ Add Constraint";
  addBtn.addEventListener("click", handlers.onAddConstraint);
  constraintHead.append(h3, addBtn);
  root.appendChild(constraintHead);

  const rows = document.createElement("div");
  rows.className = "grid";
  model.constraints.forEach((c, idx) => {
    const row = document.createElement("div");
    row.className = "constraint-row";
    const lhs = document.createElement("input");
    lhs.value = c.lhs;
    lhs.placeholder = "lhs expression";
    lhs.addEventListener("input", (e) => handlers.onConstraintChange(idx, "lhs", e.target.value));

    const relation = document.createElement("select");
    ["<=", ">=", "="].forEach((r) => {
      const opt = document.createElement("option");
      opt.value = r;
      opt.textContent = r;
      opt.selected = c.relation === r;
      relation.appendChild(opt);
    });
    relation.addEventListener("change", (e) =>
      handlers.onConstraintChange(idx, "relation", e.target.value)
    );

    const rhs = document.createElement("input");
    rhs.value = c.rhs;
    rhs.placeholder = "rhs expression";
    rhs.addEventListener("input", (e) => handlers.onConstraintChange(idx, "rhs", e.target.value));

    const remove = document.createElement("button");
    remove.className = "mini-btn";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => handlers.onRemoveConstraint(idx));
    row.append(lhs, relation, rhs, remove);
    rows.appendChild(row);
  });
  root.appendChild(rows);
}

function renderSteps(root, stepData) {
  root.innerHTML = "";
  const cards = [
    { title: "1) Lagrangian", items: [stepData.lagrangian] },
    { title: "2) Stationarity", items: stepData.derivatives },
    { title: "3) KKT Conditions", items: stepData.conditions },
    {
      title: "4) Final Solution",
      items: [...stepData.solution.point, ...stepData.solution.multipliers, stepData.solution.objective],
    },
  ];

  cards.forEach((card, idx) => {
    const cardEl = document.createElement("article");
    cardEl.className = "step-card";
    const h = document.createElement("h3");
    h.className = "step-title";
    h.textContent = card.title;
    cardEl.appendChild(h);
    card.items.forEach((item) => {
      const m = document.createElement("div");
      m.className = "math";
      renderMath(m, item);
      cardEl.appendChild(m);
    });
    root.appendChild(cardEl);
    setTimeout(() => cardEl.classList.add("show"), idx * 170);
  });
}

window.KKTUI = {
  renderMath,
  renderInputForm,
  renderSteps,
};
