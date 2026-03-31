function range(start, end, n) {
  const out = [];
  const step = (end - start) / (n - 1);
  for (let i = 0; i < n; i += 1) out.push(start + i * step);
  return out;
}

function linearCoefficients(expr, vars) {
  const base = {};
  vars.forEach((v) => {
    base[v] = 0;
  });
  const c0 = Number(nerdamer(expr, base).evaluate().text());
  const coefs = vars.map((v) => {
    const scope = { ...base, [v]: 1 };
    const c1 = Number(nerdamer(expr, scope).evaluate().text());
    return c1 - c0;
  });
  return { c0, coefs };
}

function feasible(point, model) {
  for (const c of model.constraints) {
    const lhs = Number(nerdamer(c.lhs, point).evaluate().text());
    const rhs = Number(nerdamer(c.rhs, point).evaluate().text());
    if (c.relation === "<=" && lhs - rhs > 1e-5) return false;
    if (c.relation === ">=" && rhs - lhs > 1e-5) return false;
    if (c.relation === "=" && Math.abs(lhs - rhs) > 1e-5) return false;
  }
  return true;
}

function draw2D(model, solution, plotId) {
  const [xv, yv] = model.variables;
  const xs = range(-5, 5, 140);
  const ys = range(-5, 5, 140);
  const heat = ys.map((y) =>
    // Build a binary feasible mask to softly shade the admissible region.
    xs.map((x) => (feasible({ [xv]: x, [yv]: y }, model) ? 1 : 0))
  );

  const traces = [
    {
      x: xs,
      y: ys,
      z: heat,
      type: "heatmap",
      colorscale: [
        [0, "rgba(255,255,255,0)"],
        [1, "rgba(109,182,255,0.28)"],
      ],
      showscale: false,
      hoverinfo: "skip",
    },
  ];

  model.constraints.forEach((c, idx) => {
    const expr = `(${c.lhs})-(${c.rhs})`;
    const { c0, coefs } = linearCoefficients(expr, [xv, yv]);
    const [a, b] = coefs;
    if (Math.abs(b) < 1e-8) return;
    const lineY = xs.map((x) => -(a * x + c0) / b);
    traces.push({
      x: xs,
      y: lineY,
      mode: "lines",
      type: "scatter",
      line: { width: 2.2 },
      name: `c${idx + 1}`,
    });
  });

  if (solution) {
    traces.push({
      x: [solution[model.variables[0]]],
      y: [solution[model.variables[1]]],
      mode: "markers",
      type: "scatter",
      marker: { size: 11, color: "#ff5d7c", line: { width: 2, color: "white" } },
      name: "Optimal point",
    });
  }

  Plotly.newPlot(
    plotId,
    traces,
    {
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(255,255,255,0.72)",
      margin: { l: 42, r: 18, t: 24, b: 42 },
      xaxis: { title: xv, zerolinecolor: "#dbe2ff", gridcolor: "#ecf0ff" },
      yaxis: { title: yv, zerolinecolor: "#dbe2ff", gridcolor: "#ecf0ff" },
      legend: { orientation: "h", x: 0, y: 1.12 },
    },
    { responsive: true, displaylogo: false }
  );
}

function draw3D(model, solution, plotId) {
  if (model.varCount === 2) {
    const [xv, yv] = model.variables;
    const xs = range(-5, 5, 45);
    const ys = range(-5, 5, 45);
    const zs = ys.map((y) =>
      xs.map((x) => {
        const p = { [xv]: x, [yv]: y };
        return window.KKT.evalObjective(model, p);
      })
    );
    const traces = [
      {
        x: xs,
        y: ys,
        z: zs,
        type: "surface",
        opacity: 0.86,
        colorscale: "Viridis",
        showscale: false,
        name: "Objective surface",
      },
    ];
    if (solution) {
      traces.push({
        x: [solution[xv]],
        y: [solution[yv]],
        z: [window.KKT.evalObjective(model, solution)],
        type: "scatter3d",
        mode: "markers",
        marker: { size: 5, color: "#ff5d7c" },
        name: "Optimal point",
      });
    }
    Plotly.newPlot(
      plotId,
      traces,
      {
        paper_bgcolor: "rgba(0,0,0,0)",
        margin: { l: 0, r: 0, t: 10, b: 0 },
        scene: {
          xaxis: { title: xv },
          yaxis: { title: yv },
          zaxis: { title: "f(x,y)" },
          camera: { eye: { x: 1.4, y: 1.3, z: 1.2 } },
        },
      },
      { responsive: true, displaylogo: false }
    );
    return;
  }

  const [xv, yv, zv] = model.variables;
  const feasiblePoints = [];
  // Random feasible-point sampling gives a robust 3D view across model forms.
  for (let i = 0; i < 1800; i += 1) {
    const p = {
      [xv]: -4 + Math.random() * 8,
      [yv]: -4 + Math.random() * 8,
      [zv]: -4 + Math.random() * 8,
    };
    if (feasible(p, model)) feasiblePoints.push(p);
  }

  const traces = [
    {
      x: feasiblePoints.map((p) => p[xv]),
      y: feasiblePoints.map((p) => p[yv]),
      z: feasiblePoints.map((p) => p[zv]),
      type: "scatter3d",
      mode: "markers",
      marker: { size: 2.8, color: "rgba(85,98,255,0.42)" },
      name: "Feasible set sample",
    },
  ];

  if (solution) {
    traces.push({
      x: [solution[xv]],
      y: [solution[yv]],
      z: [solution[zv]],
      type: "scatter3d",
      mode: "markers",
      marker: { size: 6, color: "#ff5d7c" },
      name: "Optimal point",
    });
  }

  Plotly.newPlot(
    plotId,
    traces,
    {
      paper_bgcolor: "rgba(0,0,0,0)",
      margin: { l: 0, r: 0, t: 8, b: 0 },
      scene: {
        xaxis: { title: xv },
        yaxis: { title: yv },
        zaxis: { title: zv },
        camera: { eye: { x: 1.55, y: 1.2, z: 1.3 } },
      },
    },
    { responsive: true, displaylogo: false }
  );
}

window.KKTVisualization = {
  draw2D,
  draw3D,
};
