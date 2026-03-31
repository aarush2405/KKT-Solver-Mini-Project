const TOL = 1e-6;

function sanitize(expr) {
  return (expr || "").replace(/\^/g, "**");
}

function latexify(expr) {
  return expr
    .replace(/\*\*/g, "^")
    .replace(/\*/g, " \\cdot ")
    .replace(/<=/g, "\\leq")
    .replace(/>=/g, "\\geq");
}

function parseNumeric(x) {
  const n = Number(x);
  return Number.isFinite(n) ? n : NaN;
}

function evalExpr(expr, scope) {
  const names = Object.keys(scope);
  const values = Object.values(scope);
  // eslint-disable-next-line no-new-func
  const fn = new Function(...names, `return (${sanitize(expr)});`);
  return Number(fn(...values));
}

function relationToCanonical(constraint) {
  const { lhs, relation, rhs } = constraint;
  if (relation === "<=") {
    return { expr: `(${lhs})-(${rhs})`, relation: "<=" };
  }
  if (relation === ">=") {
    return { expr: `(${rhs})-(${lhs})`, relation: "<=" };
  }
  return { expr: `(${lhs})-(${rhs})`, relation: "=" };
}

function combos(indices) {
  const all = [];
  const total = 1 << indices.length;
  // Enumerate all active-set combinations for inequality constraints.
  for (let mask = 0; mask < total; mask += 1) {
    const set = [];
    for (let i = 0; i < indices.length; i += 1) {
      if (mask & (1 << i)) set.push(indices[i]);
    }
    all.push(set);
  }
  return all;
}

function solveEquationSystem(equations, unknowns) {
  try {
    const eqSet = equations.map((eq) => `${eq}=0`);
    const solution = nerdamer.solveEquations(eqSet, unknowns);
    if (!Array.isArray(solution)) return null;
    const out = {};
    solution.forEach(([name, value]) => {
      const numeric = parseNumeric(nerdamer(value).evaluate().text());
      out[name] = numeric;
    });
    return out;
  } catch {
    return null;
  }
}

function checkCandidate(candidate, model, transformedObjective) {
  const scope = {};
  model.variables.forEach((v) => {
    scope[v] = candidate[v];
  });
  if (Object.values(scope).some((v) => !Number.isFinite(v))) return null;

  for (let i = 0; i < model.constraints.length; i += 1) {
    const c = relationToCanonical(model.constraints[i]);
    const val = evalExpr(c.expr, scope);
    if (c.relation === "<=" && val > 1e-5) return null;
    if (c.relation === "=" && Math.abs(val) > 1e-4) return null;
  }

  const objective = evalExpr(transformedObjective, scope);
  return { ...scope, objective };
}

function solveKKT(model) {
  const transformedObjective =
    model.mode === "max" ? `-1*(${model.objective})` : model.objective;
  const ineqIdx = [];
  const eqIdx = [];
  const canonical = model.constraints.map((c, i) => {
    const c0 = relationToCanonical(c);
    if (c0.relation === "<=") ineqIdx.push(i);
    else eqIdx.push(i);
    return c0;
  });
  const activeSets = combos(ineqIdx);
  const candidates = [];
  const failureStats = {
    underdeterminedSystem: 0,
    symbolicSolveFailed: 0,
    dualInfeasible: 0,
    primalInfeasible: 0,
    complementarySlacknessFailed: 0,
  };
  const stationarityDerivatives = model.variables.map((v) =>
    nerdamer.diff(transformedObjective, v).toString()
  );

  activeSets.forEach((active) => {
    // For each active-set, solve stationarity + active constraints = 0.
    const activeEq = [...eqIdx, ...active];
    const multipliers = activeEq.map((idx) => `lambda_${idx + 1}`);
    const lagrangian =
      transformedObjective +
      activeEq.map((idx) => ` + lambda_${idx + 1}*(${canonical[idx].expr})`).join("");

    const equations = [];
    model.variables.forEach((v) => {
      equations.push(nerdamer.diff(lagrangian, v).toString());
    });
    activeEq.forEach((idx) => equations.push(canonical[idx].expr));

    const unknowns = [...model.variables, ...multipliers];
    if (equations.length !== unknowns.length) {
      failureStats.underdeterminedSystem += 1;
      return;
    }
    const raw = solveEquationSystem(equations, unknowns);
    if (!raw) {
      failureStats.symbolicSolveFailed += 1;
      return;
    }

    eqIdx.forEach((idx) => {
      raw[`lambda_${idx + 1}`] = raw[`lambda_${idx + 1}`] ?? 0;
    });
    ineqIdx.forEach((idx) => {
      if (!active.includes(idx)) raw[`lambda_${idx + 1}`] = 0;
    });

    const dualOk = ineqIdx.every((idx) => (raw[`lambda_${idx + 1}`] ?? 0) >= -1e-6);
    if (!dualOk) {
      failureStats.dualInfeasible += 1;
      return;
    }

    const checked = checkCandidate(raw, model, transformedObjective);
    if (!checked) {
      failureStats.primalInfeasible += 1;
      return;
    }

    const primalValues = canonical.map((c) => evalExpr(c.expr, checked));
    const complementaryOk = ineqIdx.every((idx) => {
      const lambda = raw[`lambda_${idx + 1}`] ?? 0;
      return Math.abs(lambda * primalValues[idx]) < 1e-4;
    });
    if (!complementaryOk) {
      failureStats.complementarySlacknessFailed += 1;
      return;
    }
    candidates.push({ point: checked, multipliers: raw, lagrangian, equations, active });
  });

  if (!candidates.length) {
    const reasonMessages = [];
    if (failureStats.underdeterminedSystem > 0) {
      reasonMessages.push(
        "system size mismatch between equations and unknowns for some active sets"
      );
    }
    if (failureStats.symbolicSolveFailed > 0) {
      reasonMessages.push("symbolic equation solver could not find numeric roots");
    }
    if (failureStats.dualInfeasible > 0) {
      reasonMessages.push("dual feasibility violated (some inequality multipliers became negative)");
    }
    if (failureStats.primalInfeasible > 0) {
      reasonMessages.push("primal feasibility violated (candidate points did not satisfy constraints)");
    }
    if (failureStats.complementarySlacknessFailed > 0) {
      reasonMessages.push("complementary slackness conditions were not satisfied");
    }
    const reasonText = reasonMessages.length
      ? `Likely reasons: ${reasonMessages.join("; ")}.`
      : "No active-set candidate produced a valid KKT point.";
    return {
      ok: false,
      message:
        `No valid KKT candidate found. ${reasonText} Try simpler algebraic expressions (polynomials/linear constraints) or a different model.`,
    };
  }

  candidates.sort((a, b) => a.point.objective - b.point.objective);
  const best = candidates[0];
  const displayObjective =
    model.mode === "max" ? -best.point.objective : best.point.objective;

  const stepData = {
    lagrangian:
      "L = " +
      transformedObjective.replace(/\*\*/g, "^") +
      canonical
        .map((c, idx) => ` + \\lambda_{${idx + 1}}\\left(${latexify(c.expr)}\\right)`)
        .join(""),
    derivatives: model.variables.map(
      (v, i) =>
        `\\frac{\\partial L}{\\partial ${v}} = ${latexify(
          stationarityDerivatives[i]
        )} + ${canonical
          .map((c, idx) => `\\lambda_{${idx + 1}}\\frac{\\partial g_${idx + 1}}{\\partial ${v}}`)
          .join(" + ")} = 0`
    ),
    conditions: [
      ...canonical.map((c, idx) => `g_${idx + 1}(x) = ${latexify(c.expr)} ${c.relation} 0`),
      ...ineqIdx.map((idx) => `\\lambda_{${idx + 1}} \\ge 0`),
      ...ineqIdx.map(
        (idx) => `\\lambda_{${idx + 1}} g_${idx + 1}(x) = ${(best.multipliers[`lambda_${idx + 1}`] ?? 0).toFixed(4)}`
      ),
    ],
    solution: {
      point: model.variables.map((v) => `${v} = ${best.point[v].toFixed(5)}`),
      multipliers: canonical.map(
        (_, idx) => `\\lambda_{${idx + 1}} = ${(best.multipliers[`lambda_${idx + 1}`] ?? 0).toFixed(5)}`
      ),
      objective: `f^* = ${displayObjective.toFixed(6)}`,
    },
  };

  return {
    ok: true,
    canonical,
    transformedObjective,
    best,
    candidates,
    stepData,
  };
}

function evalObjective(model, point) {
  return evalExpr(model.objective, point);
}

function evaluateConstraintCanonical(constraint, point) {
  return evalExpr(relationToCanonical(constraint).expr, point);
}

function defaultModel() {
  return {
    mode: "min",
    varCount: 2,
    variables: ["x", "y"],
    varValues: { x: 0, y: 0 },
    objective: "x^2 + y^2",
    constraints: [
      { lhs: "x + y", relation: ">=", rhs: "1" },
      { lhs: "x", relation: ">=", rhs: "0" },
      { lhs: "y", relation: ">=", rhs: "0" },
    ],
  };
}

window.KKT = {
  solveKKT,
  evalObjective,
  evaluateConstraintCanonical,
  defaultModel,
  TOL,
};
