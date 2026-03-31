# KKT Solver Mini Project

A web-based **Karush-Kuhn-Tucker (KKT) Solver** for constrained optimization, built as an Engineering Mathematics mini project.  
The app lets you define nonlinear objective functions and constraints, solves using KKT conditions, and visualizes feasible regions/solutions for 2D and 3D cases.

## Features

- Build optimization models with up to **10 editable variables**: `x, y, z, a, b, c, d, e, f, g`
- Support for objective modes: **Minimize** and **Maximize**
- Constraint relations: `<=`, `>=`, `=`
- Step-by-step KKT output:
  - Lagrangian
  - Stationarity conditions
  - KKT feasibility and complementary slackness checks
  - Final solution and objective value
- Visualization support:
  - **2-variable models:** 2D feasible region + 3D objective surface
  - **3-variable models:** 3D feasible set sampling
- Improved unsolved-case diagnostics with likely reasons when no valid KKT candidate is found
- Dark, clean UI tuned for readability

## Tech Stack

- HTML, CSS, JavaScript
- [Nerdamer](https://github.com/jiggzson/nerdamer) for symbolic algebra and equation solving
- [Plotly.js](https://plotly.com/javascript/) for interactive plots
- [KaTeX](https://katex.org/) for mathematical rendering

## Run Locally

1. Clone the repository:
   ```bash
   git clone https://github.com/aarush2405/KKT-Solver-Mini-Project.git
   ```
2. Open the project folder.
3. Run `index.html` in a browser (or use a simple local server).

## Project Structure

- `index.html` - app shell and script/style includes
- `styles.css` - theme and layout styles
- `src/app.js` - app state and UI interactions
- `src/ui.js` - dynamic form + steps rendering
- `src/kkt.js` - KKT solving logic and diagnostics
- `src/visualization.js` - 2D/3D plotting logic

## Notes

- Graphing is available only for 2 or 3 variables.
- Solver logic still works for higher dimensions (up to 10 variables), but plotting is disabled beyond 3 variables.
