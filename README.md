# Union by Numbers — the United States in figures

Entry for the make.fun bounty **“Make the best national statistics site”**
(`best-national-statistics-site-20261126-0539`).

An independent, offline-first atlas of American statistics: population, GDP,
income, unemployment, life expectancy and poverty for all 50 states and the
District of Columbia, from the U.S. Census Bureau, the Bureau of Economic
Analysis, the Bureau of Labor Statistics and the CDC.

## What it is

- **Overview** — national headline figures, a tile-grid map of the country
  colourable by any measure, national GDP / jobs trend charts, largest states
  and fastest growers.
- **States** — a sortable, searchable table of all 51 jurisdictions.
- **State profiles** — every metric for one state, ranked, with bars against
  the national figure.
- **Compare** — any two or three states side by side, table and charts.
- **Rankings** — top ten on every measure.
- **Sources & methods** — the exact release behind every number.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

The site is static files under `app/` with no build step and no network
requests; it works from `app/index.html` in a desktop browser and on a phone.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `app/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

## License

MIT — see `LICENSE`.
