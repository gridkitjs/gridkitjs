# @gridkitjs/export-xlsx

## 0.1.12

### Patch Changes

- Updated dependencies [42c1007]
- Updated dependencies [42c1007]
- Updated dependencies [42c1007]
  - @gridkitjs/core@0.23.0

## 0.1.11

### Patch Changes

- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
- Updated dependencies [23624f1]
  - @gridkitjs/core@0.22.0

## 0.1.10

### Patch Changes

- Updated dependencies [af55bad]
  - @gridkitjs/core@0.21.1

## 0.1.9

### Patch Changes

- Updated dependencies [dd9aed0]
- Updated dependencies [6655cb6]
- Updated dependencies [734f5a7]
- Updated dependencies [6c1d644]
- Updated dependencies [6c1d644]
- Updated dependencies [6c1d644]
- Updated dependencies [6c1d644]
- Updated dependencies [6655cb6]
- Updated dependencies [6655cb6]
- Updated dependencies [f179192]
  - @gridkitjs/core@0.21.0

## 0.1.8

### Patch Changes

- Updated dependencies [bfca9ed]
- Updated dependencies [c5d32e7]
- Updated dependencies [b292ac6]
- Updated dependencies [bfca9ed]
  - @gridkitjs/core@0.20.0

## 0.1.7

### Patch Changes

- Updated dependencies [42c8dc2]
- Updated dependencies [e4bb289]
- Updated dependencies [42c8dc2]
- Updated dependencies [42c8dc2]
- Updated dependencies [a39e9d6]
- Updated dependencies [abcf889]
- Updated dependencies [abcf889]
  - @gridkitjs/core@0.19.0

## 0.1.6

### Patch Changes

- f4b7ff4: The packages declare `"sideEffects": false`, so a bundler drops the modules an app imports nothing from. None of them does work at import.
- Updated dependencies [5450e0c]
- Updated dependencies [f4b7ff4]
- Updated dependencies [6302ace]
- Updated dependencies [e4196d1]
- Updated dependencies [f7250e8]
- Updated dependencies [f4b7ff4]
- Updated dependencies [5450e0c]
- Updated dependencies [9499370]
- Updated dependencies [f4b7ff4]
  - @gridkitjs/core@0.18.0

## 0.1.5

### Patch Changes

- Updated dependencies [f0a8a8a]
- Updated dependencies [53d54fd]
- Updated dependencies [0784333]
- Updated dependencies [a2bfcd7]
- Updated dependencies [77b851d]
- Updated dependencies [9c1c06b]
  - @gridkitjs/core@0.17.0

## 0.1.4

### Patch Changes

- Updated dependencies [071c1b7]
- Updated dependencies [04748e4]
- Updated dependencies [0e66a82]
- Updated dependencies [04748e4]
- Updated dependencies [071c1b7]
- Updated dependencies [071c1b7]
  - @gridkitjs/core@0.16.0

## 0.1.3

### Patch Changes

- Updated dependencies [8ac72f8]
- Updated dependencies [9d549d2]
- Updated dependencies [2de78a3]
- Updated dependencies [479e045]
  - @gridkitjs/core@0.15.0

## 0.1.2

### Patch Changes

- Updated dependencies [2980dcf]
  - @gridkitjs/core@0.14.1

## 0.1.1

### Patch Changes

- Updated dependencies [2ac1c45]
- Updated dependencies [6a4c6c2]
- Updated dependencies [6a4c6c2]
  - @gridkitjs/core@0.14.0

## 0.1.0

### Minor Changes

- a46fa8c: First release of `@gridkitjs/export-xlsx`: `xlsxWriter(options?)`, an export
  writer that saves what a grid shows as an Excel workbook. Numbers, dates and
  booleans are stored typed, in a format read from each column's `type` and
  `format`; the header row is bold, frozen and printed on every page; column
  widths follow the grid's; group headers are bold, with their rows outlined
  beneath them; summary rows and the grand total are bold. Register it through
  the grid's `exportWriters` and the `export.xlsx` command appears:

  ```tsx
  import { xlsxWriter } from "@gridkitjs/export-xlsx";

  <DataGrid exportWriters={[xlsxWriter({ sheetName: "Orders" })]} />;
  ```

  Options: `sheetName`, `headerRows` (title lines above the header) and
  `values: "typed" | "text"`.

### Patch Changes

- bd78d43: The package manifests and READMEs now point at the repository's current home, `github.com/gridkitjs/gridkitjs`.
- Updated dependencies [7fc1b14]
- Updated dependencies [7fc1b14]
- Updated dependencies [ebac1dd]
- Updated dependencies [7fc1b14]
- Updated dependencies [812d0b6]
- Updated dependencies [812d0b6]
- Updated dependencies [812d0b6]
- Updated dependencies [7fc1b14]
- Updated dependencies [0119cd3]
- Updated dependencies [812d0b6]
- Updated dependencies [ebac1dd]
- Updated dependencies [7fc1b14]
- Updated dependencies [7fc1b14]
- Updated dependencies [0119cd3]
- Updated dependencies [0119cd3]
- Updated dependencies [610d28a]
- Updated dependencies [a5ace0c]
- Updated dependencies [a5ace0c]
- Updated dependencies [a5ace0c]
- Updated dependencies [1026158]
- Updated dependencies [1026158]
- Updated dependencies [a5ace0c]
- Updated dependencies [098fd6e]
- Updated dependencies [610d28a]
- Updated dependencies [a5ace0c]
- Updated dependencies [a5ace0c]
- Updated dependencies [bd78d43]
  - @gridkitjs/core@0.13.0
